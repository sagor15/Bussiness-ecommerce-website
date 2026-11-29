// Part 06: image upload, product list filters/pagination, pending-payment expiry.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

Object.assign(process.env, { NODE_ENV: 'test', DB_HOST: 'x', DB_USER: 'x', DB_PASSWORD: '', DB_NAME: 'x', JWT_SECRET: 'a'.repeat(40), PUBLIC_API_URL: 'http://localhost:5000' });
const { default: app } = await import('../src/app.js');
const { pool } = await import('../src/config/database.js');
const { detectImageType, UPLOAD_ROOT } = await import('../src/services/imageStore.js');
const { expireUnpaidOnlineOrders } = await import('../src/services/orderExpiry.js');
const jwt = (await import('jsonwebtoken')).default;

const calls = []; let handlers = [];
const route = (re, fn) => handlers.unshift([re, fn]);
let adminRow = { role: 'super_admin', status: 'active' };
pool.execute = async (sql, params) => {
  calls.push({ sql, params });
  if (/FROM users WHERE id=\? LIMIT 1/.test(sql) && /role, status/.test(sql)) return [[adminRow]];
  for (const [re, fn] of handlers) if (re.test(sql)) return fn(sql, params);
  return [[], []];
};
pool.query = pool.execute;
const conn = { execute: (s, p) => pool.execute(s, p), beginTransaction: async () => {}, commit: async () => {}, rollback: async () => {}, release() {} };
pool.getConnection = async () => conn;

const server = app.listen(0); const base = `http://127.0.0.1:${server.address().port}`;
test.after(() => { server.close(); fs.rmSync(`${UPLOAD_ROOT}/products`, { recursive: true, force: true }); });
const tok = jwt.sign({ sub: '1', role: 'super_admin', email: 'a@b.c', name: 'A' }, process.env.JWT_SECRET);

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(40)]);
const upload = (buf, name = 'a.png', type = 'image/png') => { const f = new FormData(); f.append('images', new Blob([buf], { type }), name); return fetch(`${base}/api/admin/uploads/product-images`, { method: 'POST', headers: { Authorization: `Bearer ${tok}` }, body: f }); };

test('detectImageType trusts bytes, not names', () => {
  assert.equal(detectImageType(PNG).ext, 'png');
  assert.equal(detectImageType(Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(20)])).ext, 'jpg');
  assert.equal(detectImageType(Buffer.from('<svg onload=alert(1)></svg>   ')), null);
});

test('upload requires admin auth', async () => {
  const f = new FormData(); f.append('images', new Blob([PNG]), 'a.png');
  assert.equal((await fetch(`${base}/api/admin/uploads/product-images`, { method: 'POST', body: f })).status, 401);
});

test('upload stores a real image and serves it cross-origin; rejects fake images', async () => {
  const ok = await upload(PNG); const d = await ok.json();
  assert.equal(ok.status, 201); assert.match(d.urls[0], /^http:\/\/localhost:5000\/uploads\/products\/.+\.png$/);
  const file = await fetch(`${base}${new URL(d.urls[0]).pathname}`);
  assert.equal(file.status, 200); assert.equal(file.headers.get('cross-origin-resource-policy'), 'cross-origin');
  const bad = await upload(Buffer.from('<html><script>alert(1)</script></html>'), 'evil.png', 'image/png');
  assert.equal(bad.status, 400);
});

test('product list: filters, sort whitelist and pagination totals', async () => {
  route(/FROM products p LEFT JOIN categories c/, () => [[{ id: 1, name: 'A', slug: 'a' }]]);
  route(/SELECT COUNT\(\*\) total FROM products/, () => [[{ total: 25 }]]); // registered last = matched first
  calls.length = 0;
  const r = await fetch(`${base}/api/products?page=2&limit=12&sort=price_asc&in_stock=1&min_price=100&max_price=900&category=shirts`);
  const d = await r.json();
  assert.equal(d.total, 25); assert.equal(d.pages, 3); assert.equal(d.page, 2);
  const q = calls.find((c) => /ORDER BY/.test(c.sql));
  assert.match(q.sql, /p\.stock_quantity>0/); assert.match(q.sql, /ORDER BY p\.price ASC/); assert.match(q.sql, /LIMIT 12 OFFSET 12/);
  assert.deepEqual(q.params, ['shirts', 100, 900]);
  calls.length = 0; await fetch(`${base}/api/products?sort=price%3B%20DROP%20TABLE%20products`);
  assert.match(calls.find((c) => /ORDER BY/.test(c.sql)).sql, /ORDER BY p\.is_featured DESC/); // unknown sort falls back
});

test('product create accepts multiple images and rejects non-http URLs', async () => {
  calls.length = 0;
  const body = { name: 'Tee', slug: 'tee', sku: 'T1', price: 500, stock_quantity: 3, status: 'published', image_urls: ['https://x/1.jpg', 'https://x/2.jpg'] };
  route(/INSERT INTO products/, () => [{ insertId: 7 }]);
  const post = (b) => fetch(`${base}/api/products`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}` }, body: JSON.stringify(b) });
  assert.equal((await post(body)).status, 201);
  assert.equal(calls.filter((c) => /INSERT INTO product_images/.test(c.sql)).length, 2);
  assert.equal((await post({ ...body, image_urls: ['javascript:alert(1)'] })).status, 400);
});

test('auto-cancel releases stock for unpaid online orders and skips orders paid meanwhile', async () => {
  calls.length = 0; handlers = [];
  route(/o\.order_status='pending' AND p\.provider='sslcommerz'/, () => [[{ id: 11 }, { id: 12 }]]);
  route(/FROM orders WHERE id=\? FOR UPDATE/, (_s, p) => [[{ id: p[0], order_status: 'pending' }]]);
  route(/FROM payments WHERE order_id=\? ORDER BY id DESC LIMIT 1 FOR UPDATE/, (_s, p) => [[{ id: 1, payment_status: p[0] === 12 ? 'paid' : 'pending' }]]);
  route(/FROM order_items WHERE order_id=\?/, () => [[{ product_id: 5, quantity: 2 }]]);
  route(/SELECT stock_quantity FROM products/, () => [[{ stock_quantity: 10 }]]);
  const r = await expireUnpaidOnlineOrders({ minutes: 30 });
  assert.equal(r.cancelled, 1);
  assert.ok(calls.some((c) => /UPDATE products SET stock_quantity=stock_quantity\+/.test(c.sql) && c.params[1] === 5));
  assert.ok(calls.some((c) => /UPDATE orders SET order_status='cancelled'/.test(c.sql) && c.params[0] === 11));
  assert.ok(!calls.some((c) => /UPDATE orders SET order_status='cancelled'/.test(c.sql) && c.params[0] === 12));
  assert.equal((await expireUnpaidOnlineOrders({ minutes: 0 })).cancelled, 0);
});
