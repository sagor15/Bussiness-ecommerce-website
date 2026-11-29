// Route smoke tests with the MySQL pool replaced by an in-memory stub (no database needed).
import test from 'node:test';
import assert from 'node:assert/strict';

Object.assign(process.env, { NODE_ENV: 'test', DB_HOST: 'x', DB_USER: 'x', DB_PASSWORD: '', DB_NAME: 'x', JWT_SECRET: 'a'.repeat(40) });
const { default: app } = await import('../src/app.js');
const { pool } = await import('../src/config/database.js');
const jwt = (await import('jsonwebtoken')).default;

let adminRow = { role: 'super_admin', status: 'active' };
let handlers = [];
const route = (re, fn) => handlers.unshift([re, fn]);
const run = async (sql, params) => { for (const [re, fn] of handlers) if (re.test(sql)) return fn(sql, params); return [[], []]; };
pool.execute = async (sql, params) => {
  if (/FROM users WHERE id=\? LIMIT 1/.test(sql) && /role, status/.test(sql)) return [[adminRow]];
  if (/SELECT status FROM users WHERE id=/.test(sql)) return [[{ status: 'active' }]];
  return run(sql, params);
};
pool.query = pool.execute;

const server = app.listen(0); const base = `http://127.0.0.1:${server.address().port}/api`;
test.after(() => server.close());
const token = (role, sub = '1') => jwt.sign({ sub, role, email: 'a@b.c', name: 'T' }, process.env.JWT_SECRET);
const call = (path, { tok, method = 'GET', body } = {}) => fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: `Bearer ${tok}` } : {}) }, body: body ? JSON.stringify(body) : undefined });

test('admin API requires auth and admin role', async () => {
  assert.equal((await call('/admin/coupons')).status, 401);
  assert.equal((await call('/admin/coupons', { tok: token('customer') })).status, 403);
});
test('demoted/suspended admin is blocked even with a valid token', async () => {
  adminRow = { role: 'customer', status: 'active' };
  assert.equal((await call('/admin/coupons', { tok: token('admin') })).status, 403);
  adminRow = { role: 'admin', status: 'suspended' };
  assert.equal((await call('/admin/coupons', { tok: token('admin') })).status, 403);
  adminRow = { role: 'super_admin', status: 'active' };
});
test('admin without a grant is refused new modules; super_admin passes', async () => {
  adminRow = { role: 'admin', status: 'active' };
  assert.equal((await call('/admin/coupons', { tok: token('admin', '7') })).status, 403);
  assert.equal((await call('/products/admin/all', { tok: token('admin', '7') })).status, 403);
  assert.equal((await call('/admin/settings', { tok: token('admin', '7') })).status, 403);
  adminRow = { role: 'super_admin', status: 'active' };
  route(/FROM coupons ORDER BY id/, () => [[{ id: 1, code: 'EID' }]]);
  const r = await call('/admin/coupons', { tok: token('super_admin') });
  assert.equal(r.status, 200); assert.equal((await r.json()).coupons[0].code, 'EID');
});
test('coupon validation rejects >100% and bad codes', async () => {
  const t = token('super_admin');
  assert.equal((await call('/admin/coupons', { tok: t, method: 'POST', body: { code: 'X Y', discount_type: 'fixed', discount_value: 10 } })).status, 400);
  assert.equal((await call('/admin/coupons', { tok: t, method: 'POST', body: { code: 'BIG', discount_type: 'percentage', discount_value: 150 } })).status, 400);
  route(/INSERT INTO coupons/, () => [{ insertId: 5 }]);
  const ok = await call('/admin/coupons', { tok: t, method: 'POST', body: { code: 'eid25', discount_type: 'percentage', discount_value: 25, minimum_order: 500 } });
  assert.equal(ok.status, 201);
});
test('orders CSV neutralises spreadsheet formulas', async () => {
  route(/FROM orders o LEFT JOIN payments p ON p.order_id=o.id LEFT JOIN shipments/, () => [[{ order_number: 'SV1', customer_name: '=HYPERLINK("http://x")', grand_total: 100 }]]);
  const r = await call('/admin/reports/orders.csv?from=2026-01-01&to=2026-01-31', { tok: token('super_admin') });
  assert.equal(r.status, 200); assert.match(r.headers.get('content-type'), /text\/csv/);
  const text = await r.text(); assert.ok(text.includes(`"'=HYPERLINK(""http://x"")"`), text);
});
test('stock adjustment cannot drive stock negative', async () => {
  const conn = { beginTransaction: async () => {}, rollback: async () => {}, commit: async () => {}, release: () => {}, execute: async (sql) => /FROM products WHERE id/.test(sql) ? [[{ id: 1, name: 'P', stock_quantity: 3 }]] : [{}] };
  pool.getConnection = async () => conn;
  const r = await call('/admin/inventory/1/adjust', { tok: token('super_admin'), method: 'POST', body: { change: -5 } });
  assert.equal(r.status, 409);
  assert.equal((await call('/admin/inventory/1/adjust', { tok: token('super_admin'), method: 'POST', body: { change: 0 } })).status, 400);
});
test('checkout preview: delivery fee from settings + coupon applied', async () => {
  route(/SUM\(ci\.quantity\*p\.price\)/, () => [[{ subtotal: '1000' }]]);
  route(/store_settings/, () => [[{ setting_value: { delivery_fee: 80, free_delivery_threshold: 3000 } }]]);
  route(/FROM coupons WHERE code/, () => [[{ id: 1, code: 'EID25', is_active: 1, discount_type: 'percentage', discount_value: 10, minimum_order: 0, usage_limit: null, used_count: 0, per_user_limit: 1, max_discount: null }]]);
  route(/FROM coupon_redemptions/, () => [[{ n: 0 }]]);
  const r = await call('/customer/checkout/preview', { tok: token('customer', '9'), method: 'POST', body: { coupon_code: 'eid25' } });
  const d = await r.json();
  assert.equal(r.status, 200); assert.deepEqual([d.subtotal, d.shipping_fee, d.discount_amount, d.total], [1000, 80, 100, 980]);
});
test('login endpoints are rate limited', async () => {
  let last; for (let i = 0; i < 25; i++) last = await call('/auth/login', { method: 'POST', body: { email: 'bad', password: 'x' } });
  assert.equal(last.status, 429);
});
