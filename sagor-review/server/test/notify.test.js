// Unit tests for the Part 05 features: phone normalisation, notification gating, password reset, product slug API.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

Object.assign(process.env, { NODE_ENV: 'test', DB_HOST: 'x', DB_USER: 'x', DB_PASSWORD: '', DB_NAME: 'x', JWT_SECRET: 'a'.repeat(40), SMTP_HOST: 'smtp.test', MAIL_FROM: 'Shop <n@shop.test>', CLIENT_ORIGIN: 'http://localhost:5173' });
const { default: app } = await import('../src/app.js');
const { pool } = await import('../src/config/database.js');
const notify = await import('../src/services/notify.js');

const logs = []; const sent = []; const calls = [];
let handlers = [];
const route = (re, fn) => handlers.unshift([re, fn]);
pool.execute = async (sql, params) => { calls.push({ sql, params }); if (/INSERT INTO notifications_log/.test(sql)) { logs.push(params); return [{ insertId: 1 }]; } for (const [re, fn] of handlers) if (re.test(sql)) return fn(sql, params); return [[], []]; };
pool.query = pool.execute;
const conn = { execute: (s, p) => pool.execute(s, p), beginTransaction: async () => {}, commit: async () => {}, rollback: async () => {}, release() {} };
pool.getConnection = async () => conn;
notify._setTransportForTests({ sendMail: async (m) => { sent.push(m); } });

const server = app.listen(0); const base = `http://127.0.0.1:${server.address().port}/api`;
test.after(() => server.close());
const post = (path, body) => fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

test('normalizeBdPhone accepts BD mobiles in common formats only', () => {
  assert.equal(notify.normalizeBdPhone('01712345678'), '8801712345678');
  assert.equal(notify.normalizeBdPhone('+8801712345678'), '8801712345678');
  assert.equal(notify.normalizeBdPhone('017-1234 5678'), '8801712345678');
  assert.equal(notify.normalizeBdPhone('12345'), null);
  assert.equal(notify.normalizeBdPhone('01212345678'), null);
});

test('SMS stays off without provider config and is logged as skipped', async () => {
  logs.length = 0;
  assert.equal(notify.smsEnabled(), false);
  const r = await notify.sendSms({ to: '01712345678', message: 'hi', event: 'order_placed', orderId: 5 });
  assert.equal(r.status, 'skipped');
  assert.equal(logs[0][3], 'order_placed'); assert.equal(logs[0][5], 'skipped');
});

test('forgot-password gives the same reply for unknown and known accounts; only known gets an email', async () => {
  sent.length = 0;
  route(/FROM users WHERE email = \?/, (_s, p) => (p[0] === 'known@shop.test' ? [[{ id: 9, full_name: 'Rafi', email: 'known@shop.test', status: 'active', role: 'customer' }]] : [[]]));
  const a = await post('/auth/forgot-password', { email: 'nobody@shop.test' });
  const b = await post('/auth/forgot-password', { email: 'known@shop.test' });
  assert.equal(a.status, 200); assert.equal(b.status, 200);
  assert.deepEqual(await a.json(), await b.json());
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(sent.length, 1); assert.equal(sent[0].to, 'known@shop.test');
  assert.match(sent[0].html, /reset-password\?token=[0-9a-f]{64}/);
  const ins = calls.find((c) => /INSERT INTO password_resets/.test(c.sql));
  const token = /token=([0-9a-f]{64})/.exec(sent[0].html)[1];
  assert.equal(ins.params[1], crypto.createHash('sha256').update(token).digest('hex')); // only the hash is stored
});

test('admin accounts cannot use self-service reset', async () => {
  sent.length = 0;
  route(/FROM users WHERE email = \?/, () => [[{ id: 1, full_name: 'A', email: 'admin@shop.test', status: 'active', role: 'admin' }]]);
  assert.equal((await post('/auth/forgot-password', { email: 'admin@shop.test' })).status, 200);
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(sent.length, 0);
});

test('reset-password rejects bad/expired token and short password', async () => {
  route(/FROM password_resets WHERE token_hash/, () => [[]]);
  assert.equal((await post('/auth/reset-password', { token: 'x'.repeat(64), password: 'newpassword1' })).status, 400);
  assert.equal((await post('/auth/reset-password', { token: 'x'.repeat(64), password: 'short' })).status, 400);
});

test('reset-password with a valid token updates the password and burns the token', async () => {
  calls.length = 0;
  route(/FROM password_resets WHERE token_hash/, () => [[{ id: 3, user_id: 9 }]]);
  const r = await post('/auth/reset-password', { token: 'a'.repeat(64), password: 'newpassword1' });
  assert.equal(r.status, 200);
  assert.ok(calls.some((c) => /UPDATE users SET password_hash/.test(c.sql)));
  assert.ok(calls.some((c) => /UPDATE password_resets SET used_at/.test(c.sql)));
});

test('order notification sends email to the customer when configured', async () => {
  sent.length = 0; logs.length = 0;
  route(/FROM orders o LEFT JOIN users/, () => [[{ id: 5, order_number: 'SV1', user_id: 9, customer_name: 'Rafi', customer_phone: '01712345678', grand_total: 1500, email: 'known@shop.test' }]]);
  route(/FROM order_items/, () => [[{ product_name: 'Panjabi', quantity: 1, line_total: 1500 }]]);
  await notify.notifyOrderEvent(5, 'placed');
  assert.equal(sent.length, 1); assert.match(sent[0].subject, /Order received #SV1/);
  assert.ok(logs.some((l) => l[2] === 'email' && l[5] === 'sent'));
  assert.ok(logs.some((l) => l[2] === 'sms' && l[5] === 'skipped'));
});

test('product slug endpoint returns product, images, reviews and related; 404 when missing', async () => {
  route(/WHERE p\.slug=\?/, (_s, p) => (p[0] === 'panjabi' ? [[{ id: 2, name: 'Panjabi', slug: 'panjabi', category_id: 4 }]] : [[]]));
  route(/FROM product_images WHERE product_id/, () => [[{ id: 1, image_url: 'https://x/y.jpg' }]]);
  route(/p\.category_id=\? AND p\.id<>\?/, () => [[{ id: 3, name: 'Other' }]]);
  const ok = await fetch(base + '/products/slug/panjabi'); const d = await ok.json();
  assert.equal(ok.status, 200); assert.equal(d.images.length, 1); assert.equal(d.related.length, 1);
  assert.equal((await fetch(base + '/products/slug/nope')).status, 404);
});
