// Additional admin modules. Mounted inside admin.routes.js, which already applies
// requireAuth + requireAdmin to everything here.
import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../config/database.js';
import { requirePermission } from '../middleware/requirePermission.js';
import { normalizeCouponCode } from '../services/pricing.js';

const router = Router();

async function log(db, req, action, entityType, entityId, details = {}) {
  await db.execute(
    'INSERT INTO admin_activity_logs (user_id, action, entity_type, entity_id, ip_address, details) VALUES (?,?,?,?,?,?)',
    [req.user.sub, action, entityType, entityId ?? null, req.ip, JSON.stringify(details)]
  );
}
const requireSuperAdmin = (req, res, next) =>
  req.user?.role === 'super_admin' ? next() : res.status(403).json({ message: 'Super administrator access required' });

// CSV cells beginning with = + - @ are executed as formulas by Excel; neutralise them.
function csvCell(value) {
  if (value === null || value === undefined) return '';
  let s = value instanceof Date ? value.toISOString() : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
const toCsv = (columns, rows) => '﻿' + [columns.join(','), ...rows.map(r => columns.map(c => csvCell(r[c])).join(','))].join('\r\n');
const dateRange = (q) => {
  const ok = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || ''));
  const to = ok(q.to) ? q.to : new Date().toISOString().slice(0, 10);
  const from = ok(q.from) ? q.from : new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10);
  return { from, to };
};

/* ------------------------------------------------------------------ Orders */
router.get('/orders/:id(\\d+)', requirePermission('orders.view'), async (req, res, next) => {
  try {
    const [[order]] = await pool.execute(
      `SELECT o.*, u.email customer_email FROM orders o LEFT JOIN users u ON u.id=o.user_id WHERE o.id=?`, [req.params.id]);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    const [items] = await pool.execute('SELECT product_id,product_name,sku,unit_price,quantity,line_total FROM order_items WHERE order_id=? ORDER BY id', [order.id]);
    const [payments] = await pool.execute('SELECT provider,provider_transaction_id,amount,payment_status,paid_at,created_at FROM payments WHERE order_id=? ORDER BY id DESC', [order.id]);
    const [shipments] = await pool.execute('SELECT courier_name,tracking_number,consignment_id,shipment_status,shipped_at,delivered_at FROM shipments WHERE order_id=? ORDER BY id DESC', [order.id]);
    const [events] = await pool.execute('SELECT status,note,source,created_at FROM order_tracking_events WHERE order_id=? ORDER BY created_at DESC,id DESC', [order.id]);
    res.json({ order, items, payments, shipments, events });
  } catch (e) { next(e); }
});

/* ----------------------------------------------------------------- Reports */
router.get('/reports/sales', requirePermission('reports.view'), async (req, res, next) => {
  try {
    const { from, to } = dateRange(req.query);
    const live = "o.order_status NOT IN ('cancelled','refunded')";
    const range = 'o.created_at >= ? AND o.created_at < DATE_ADD(?, INTERVAL 1 DAY)';
    const [[totals]] = await pool.execute(`SELECT COUNT(*) orders, COALESCE(SUM(o.grand_total),0) revenue, COALESCE(SUM(o.discount_amount),0) discounts, COALESCE(SUM(o.shipping_fee),0) shipping, COALESCE(AVG(o.grand_total),0) avg_order_value FROM orders o WHERE ${live} AND ${range}`, [from, to]);
    const [[cancelled]] = await pool.execute(`SELECT COUNT(*) n FROM orders o WHERE o.order_status IN ('cancelled','refunded') AND ${range}`, [from, to]);
    const [daily] = await pool.execute(`SELECT DATE(o.created_at) day, COUNT(*) orders, SUM(o.grand_total) revenue FROM orders o WHERE ${live} AND ${range} GROUP BY DATE(o.created_at) ORDER BY day`, [from, to]);
    const [byPayment] = await pool.execute(`SELECT COALESCE(p.provider,'cash_on_delivery') provider, COUNT(*) orders, SUM(o.grand_total) revenue FROM orders o LEFT JOIN payments p ON p.order_id=o.id WHERE ${live} AND ${range} GROUP BY provider`, [from, to]);
    const [topProducts] = await pool.execute(`SELECT oi.product_name, SUM(oi.quantity) units, SUM(oi.line_total) revenue FROM order_items oi JOIN orders o ON o.id=oi.order_id WHERE ${live} AND ${range} GROUP BY oi.product_id,oi.product_name ORDER BY revenue DESC LIMIT 10`, [from, to]);
    const [byDistrict] = await pool.execute(`SELECT JSON_UNQUOTE(JSON_EXTRACT(o.shipping_address,'$.district')) district, COUNT(*) orders, SUM(o.grand_total) revenue FROM orders o WHERE ${live} AND ${range} GROUP BY district ORDER BY orders DESC LIMIT 10`, [from, to]);
    res.json({ range: { from, to }, totals: { ...totals, cancelled_orders: cancelled.n }, daily, byPayment, topProducts, byDistrict });
  } catch (e) { next(e); }
});

router.get('/reports/orders.csv', requirePermission('reports.view'), async (req, res, next) => {
  try {
    const { from, to } = dateRange(req.query);
    const [rows] = await pool.execute(
      `SELECT o.order_number, o.created_at, o.customer_name, o.customer_phone, o.order_status, COALESCE(p.provider,'') payment_method, COALESCE(p.payment_status,'') payment_status,
              o.subtotal, o.discount_amount, o.coupon_code, o.shipping_fee, o.grand_total,
              JSON_UNQUOTE(JSON_EXTRACT(o.shipping_address,'$.district')) district, s.courier_name, s.tracking_number
       FROM orders o LEFT JOIN payments p ON p.id=(SELECT MAX(id) FROM payments WHERE order_id=o.id) LEFT JOIN shipments s ON s.id=(SELECT MAX(id) FROM shipments WHERE order_id=o.id)
       WHERE o.created_at >= ? AND o.created_at < DATE_ADD(?, INTERVAL 1 DAY) ORDER BY o.created_at DESC LIMIT 20000`, [from, to]);
    const cols = ['order_number', 'created_at', 'customer_name', 'customer_phone', 'order_status', 'payment_method', 'payment_status', 'subtotal', 'discount_amount', 'coupon_code', 'shipping_fee', 'grand_total', 'district', 'courier_name', 'tracking_number'];
    await log(pool, req, 'report.orders_exported', 'report', null, { from, to, rows: rows.length });
    res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="orders_${from}_${to}.csv"` }).send(toCsv(cols, rows));
  } catch (e) { next(e); }
});

/* ----------------------------------------------------------------- Coupons */
const couponSchema = z.object({
  code: z.string().trim().min(3).max(50).regex(/^[A-Za-z0-9_-]+$/, 'Letters, numbers, - and _ only'),
  description: z.string().trim().max(255).nullable().optional(),
  discount_type: z.enum(['fixed', 'percentage']),
  discount_value: z.coerce.number().positive(),
  minimum_order: z.coerce.number().min(0).default(0),
  max_discount: z.coerce.number().positive().nullable().optional(),
  usage_limit: z.coerce.number().int().positive().nullable().optional(),
  per_user_limit: z.coerce.number().int().min(0).default(1),
  starts_at: z.string().nullable().optional(),
  expires_at: z.string().nullable().optional(),
  is_active: z.coerce.boolean().default(true)
}).refine(c => c.discount_type !== 'percentage' || c.discount_value <= 100, { message: 'Percentage cannot exceed 100', path: ['discount_value'] });
const toDate = (v) => (v ? v.replace('T', ' ').slice(0, 19) : null);

router.get('/coupons', requirePermission('coupons.view'), async (_req, res, next) => {
  try { const [coupons] = await pool.query('SELECT * FROM coupons ORDER BY id DESC'); res.json({ coupons }); } catch (e) { next(e); }
});
async function saveCoupon(req, res, next, id) {
  const parsed = couponSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid coupon', errors: parsed.error.flatten().fieldErrors });
  const c = parsed.data; const code = normalizeCouponCode(c.code);
  const v = [code, c.description || null, c.discount_type, c.discount_value, c.minimum_order, c.max_discount ?? null, c.usage_limit ?? null, c.per_user_limit, toDate(c.starts_at), toDate(c.expires_at), c.is_active ? 1 : 0];
  try {
    if (id) {
      const [r] = await pool.execute('UPDATE coupons SET code=?,description=?,discount_type=?,discount_value=?,minimum_order=?,max_discount=?,usage_limit=?,per_user_limit=?,starts_at=?,expires_at=?,is_active=? WHERE id=?', [...v, id]);
      if (!r.affectedRows) return res.status(404).json({ message: 'Coupon not found' });
      await log(pool, req, 'coupon.updated', 'coupon', id, { code }); return res.json({ message: 'Coupon updated' });
    }
    const [r] = await pool.execute('INSERT INTO coupons(code,description,discount_type,discount_value,minimum_order,max_discount,usage_limit,per_user_limit,starts_at,expires_at,is_active) VALUES(?,?,?,?,?,?,?,?,?,?,?)', v);
    await log(pool, req, 'coupon.created', 'coupon', r.insertId, { code }); res.status(201).json({ message: 'Coupon created', id: r.insertId });
  } catch (e) { if (e.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'Coupon code already exists' }); next(e); }
}
router.post('/coupons', requirePermission('coupons.manage'), (req, res, next) => saveCoupon(req, res, next, null));
router.put('/coupons/:id(\\d+)', requirePermission('coupons.manage'), (req, res, next) => saveCoupon(req, res, next, Number(req.params.id)));
router.patch('/coupons/:id(\\d+)/active', requirePermission('coupons.manage'), async (req, res, next) => {
  try { const active = req.body?.is_active ? 1 : 0; const [r] = await pool.execute('UPDATE coupons SET is_active=? WHERE id=?', [active, req.params.id]); if (!r.affectedRows) return res.status(404).json({ message: 'Coupon not found' }); await log(pool, req, active ? 'coupon.enabled' : 'coupon.disabled', 'coupon', req.params.id); res.json({ message: 'Coupon updated' }); } catch (e) { next(e); }
});

/* --------------------------------------------------------------- Inventory */
router.get('/inventory', requirePermission('inventory.view'), async (req, res, next) => {
  try {
    const q = `%${String(req.query.q || '').slice(0, 100)}%`; const low = req.query.low === '1';
    const [products] = await pool.execute(`SELECT id,name,sku,stock_quantity,status FROM products WHERE (name LIKE ? OR sku LIKE ?) ${low ? 'AND stock_quantity <= 5' : ''} AND status <> 'archived' ORDER BY stock_quantity ASC, name LIMIT 200`, [q, q]);
    res.json({ products });
  } catch (e) { next(e); }
});
router.get('/inventory/movements', requirePermission('inventory.view'), async (req, res, next) => {
  try {
    const pid = Number(req.query.product_id) || null;
    const [movements] = await pool.execute(`SELECT m.id,m.product_id,p.name product_name,p.sku,m.movement_type,m.quantity_change,m.quantity_after,m.note,m.created_at,u.full_name changed_by_name FROM inventory_movements m JOIN products p ON p.id=m.product_id LEFT JOIN users u ON u.id=m.changed_by ${pid ? 'WHERE m.product_id=?' : ''} ORDER BY m.created_at DESC,m.id DESC LIMIT 100`, pid ? [pid] : []);
    res.json({ movements });
  } catch (e) { next(e); }
});
const adjustSchema = z.object({ change: z.coerce.number().int().min(-100000).max(100000).refine(n => n !== 0, 'Change cannot be zero'), movement_type: z.enum(['adjustment', 'restock']).default('adjustment'), note: z.string().trim().max(500).optional().or(z.literal('')) });
router.post('/inventory/:productId(\\d+)/adjust', requirePermission('inventory.manage'), async (req, res, next) => {
  const parsed = adjustSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid stock adjustment' });
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[p]] = await conn.execute('SELECT id,name,stock_quantity FROM products WHERE id=? FOR UPDATE', [req.params.productId]);
    if (!p) { await conn.rollback(); return res.status(404).json({ message: 'Product not found' }); }
    const after = p.stock_quantity + parsed.data.change;
    if (after < 0) { await conn.rollback(); return res.status(409).json({ message: `Stock cannot go below zero (current: ${p.stock_quantity})` }); }
    await conn.execute('UPDATE products SET stock_quantity=? WHERE id=?', [after, p.id]);
    await conn.execute('INSERT INTO inventory_movements(product_id,changed_by,movement_type,quantity_change,quantity_after,note) VALUES(?,?,?,?,?,?)', [p.id, req.user.sub, parsed.data.movement_type, parsed.data.change, after, parsed.data.note || null]);
    await log(conn, req, 'inventory.adjusted', 'product', p.id, { change: parsed.data.change, after });
    await conn.commit(); res.json({ message: 'Stock updated', stock_quantity: after });
  } catch (e) { await conn.rollback(); next(e); } finally { conn.release(); }
});

/* --------------------------------------------------------------- Customers */
router.get('/customers/:id(\\d+)', requirePermission('customers.view'), async (req, res, next) => {
  try {
    const [[customer]] = await pool.execute("SELECT id,full_name,email,phone,status,email_verified_at,created_at FROM users WHERE id=? AND role='customer'", [req.params.id]);
    if (!customer) return res.status(404).json({ message: 'Customer not found' });
    const [orders] = await pool.execute('SELECT id,order_number,grand_total,order_status,created_at FROM orders WHERE user_id=? ORDER BY created_at DESC LIMIT 50', [customer.id]);
    const [addresses] = await pool.execute('SELECT recipient_name,phone,division,district,upazila,address_line,is_default FROM customer_addresses WHERE user_id=? ORDER BY is_default DESC,id DESC', [customer.id]);
    res.json({ customer, orders, addresses });
  } catch (e) { next(e); }
});
router.patch('/customers/:id(\\d+)/status', requirePermission('customers.manage'), async (req, res, next) => {
  const parsed = z.object({ status: z.enum(['active', 'suspended']) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Status must be active or suspended' });
  try {
    const [r] = await pool.execute("UPDATE users SET status=? WHERE id=? AND role='customer'", [parsed.data.status, req.params.id]);
    if (!r.affectedRows) return res.status(404).json({ message: 'Customer not found' });
    await log(pool, req, `customer.${parsed.data.status}`, 'user', req.params.id); res.json({ message: `Customer ${parsed.data.status}` });
  } catch (e) { next(e); }
});

/* ----------------------------------------------------------------- Reviews */
router.get('/reviews', requirePermission('reviews.manage'), async (_req, res, next) => {
  try { const [reviews] = await pool.query('SELECT r.id,r.rating,r.title,r.body,r.is_visible,r.created_at,p.name product_name,u.full_name author FROM product_reviews r JOIN products p ON p.id=r.product_id JOIN users u ON u.id=r.user_id ORDER BY r.created_at DESC LIMIT 200'); res.json({ reviews }); } catch (e) { next(e); }
});
router.patch('/reviews/:id(\\d+)', requirePermission('reviews.manage'), async (req, res, next) => {
  try { const v = req.body?.is_visible ? 1 : 0; const [r] = await pool.execute('UPDATE product_reviews SET is_visible=? WHERE id=?', [v, req.params.id]); if (!r.affectedRows) return res.status(404).json({ message: 'Review not found' }); await log(pool, req, v ? 'review.shown' : 'review.hidden', 'review', req.params.id); res.json({ message: 'Review updated' }); } catch (e) { next(e); }
});

/* ------------------------------------------------- Staff (super admin only) */
router.get('/staff', requireSuperAdmin, async (_req, res, next) => {
  try {
    const [staff] = await pool.query("SELECT u.id,u.full_name,u.email,u.role,u.status,GROUP_CONCAT(r.role_key) role_keys FROM users u LEFT JOIN user_roles ur ON ur.user_id=u.id LEFT JOIN admin_roles r ON r.id=ur.role_id WHERE u.role IN ('admin','super_admin') GROUP BY u.id ORDER BY u.id");
    const [roles] = await pool.query('SELECT id,role_key,role_name FROM admin_roles ORDER BY id');
    res.json({ staff, roles });
  } catch (e) { next(e); }
});
const staffSchema = z.object({ email: z.string().trim().email(), role_ids: z.array(z.coerce.number().int().positive()).max(20) });
router.put('/staff', requireSuperAdmin, async (req, res, next) => {
  const parsed = staffSchema.safeParse(req.body); if (!parsed.success) return res.status(400).json({ message: 'Valid email and role list are required' });
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[u]] = await conn.execute('SELECT id,role FROM users WHERE email=? FOR UPDATE', [parsed.data.email.toLowerCase()]);
    if (!u) { await conn.rollback(); return res.status(404).json({ message: 'No registered account with this email. Ask them to register first.' }); }
    if (u.role === 'super_admin') { await conn.rollback(); return res.status(409).json({ message: 'Super admin accounts cannot be changed here' }); }
    if (u.role !== 'admin') await conn.execute("UPDATE users SET role='admin' WHERE id=?", [u.id]);
    await conn.execute('DELETE FROM user_roles WHERE user_id=?', [u.id]);
    for (const roleId of parsed.data.role_ids) await conn.execute('INSERT IGNORE INTO user_roles(user_id,role_id) VALUES(?,?)', [u.id, roleId]);
    await log(conn, req, 'staff.roles_set', 'user', u.id, { role_ids: parsed.data.role_ids });
    await conn.commit(); res.json({ message: 'Staff access saved' });
  } catch (e) { await conn.rollback(); next(e); } finally { conn.release(); }
});
router.delete('/staff/:id(\\d+)', requireSuperAdmin, async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[u]] = await conn.execute('SELECT id,role FROM users WHERE id=? FOR UPDATE', [req.params.id]);
    if (!u || u.role !== 'admin') { await conn.rollback(); return res.status(404).json({ message: 'Staff member not found (super admins cannot be removed here)' }); }
    await conn.execute("UPDATE users SET role='customer' WHERE id=?", [u.id]);
    await conn.execute('DELETE FROM user_roles WHERE user_id=?', [u.id]);
    await log(conn, req, 'staff.removed', 'user', u.id);
    await conn.commit(); res.json({ message: 'Staff access removed' });
  } catch (e) { await conn.rollback(); next(e); } finally { conn.release(); }
});

export default router;
