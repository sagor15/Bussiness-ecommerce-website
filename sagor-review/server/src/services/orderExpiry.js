// Auto-cancels online-payment orders that were never paid, so their stock and coupon go back to the shop.
// Only provider='sslcommerz' orders still 'pending' with an unpaid payment are touched; Cash on Delivery is never expired.
import { pool } from '../config/database.js';
import { env } from '../config/env.js';
import { releaseOrderResources } from './orderStock.js';
import { notifyOrderLater } from './notify.js';

export async function expireUnpaidOnlineOrders({ minutes = env.PENDING_PAYMENT_EXPIRE_MIN, limit = 50 } = {}) {
  if (!minutes || minutes <= 0) return { cancelled: 0 };
  const [candidates] = await pool.execute(
    `SELECT o.id FROM orders o JOIN payments p ON p.id=(SELECT MAX(id) FROM payments WHERE order_id=o.id)
     WHERE o.order_status='pending' AND p.provider='sslcommerz' AND p.payment_status IN ('unpaid','pending','failed')
     AND o.created_at < DATE_SUB(NOW(), INTERVAL ? MINUTE) ORDER BY o.created_at LIMIT ${Math.max(1, Math.min(200, Number(limit) || 50))}`, [minutes]);
  let cancelled = 0;
  for (const { id } of candidates) {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const [[order]] = await conn.execute('SELECT id,order_status FROM orders WHERE id=? FOR UPDATE', [id]);
      const [[pay]] = await conn.execute('SELECT id,payment_status FROM payments WHERE order_id=? ORDER BY id DESC LIMIT 1 FOR UPDATE', [id]);
      // Re-check under lock: a payment callback may have landed since the candidate query.
      if (!order || order.order_status !== 'pending' || !pay || pay.payment_status === 'paid') { await conn.rollback(); continue; }
      await releaseOrderResources(conn, id, { userId: null, note: `Auto-cancelled: payment not completed in ${minutes} min` });
      await conn.execute("UPDATE orders SET order_status='cancelled' WHERE id=?", [id]);
      await conn.execute("UPDATE payments SET payment_status='failed' WHERE id=? AND payment_status<>'paid'", [pay.id]);
      await conn.execute("INSERT INTO order_tracking_events(order_id,status,note,source) VALUES(?,'cancelled',?,'system')", [id, `Auto-cancelled: online payment not completed within ${minutes} minutes`]);
      await conn.commit(); cancelled++;
      notifyOrderLater(id, 'cancelled');
    } catch (e) { await conn.rollback().catch(() => {}); console.error(`Auto-cancel of order ${id} failed:`, e.message); }
    finally { conn.release(); }
  }
  return { cancelled };
}

export function startOrderExpiryJob() {
  if (!env.PENDING_PAYMENT_EXPIRE_MIN) { console.log('Pending-payment auto-cancel is off (PENDING_PAYMENT_EXPIRE_MIN=0)'); return null; }
  const run = () => expireUnpaidOnlineOrders().then((r) => { if (r.cancelled) console.log(`Auto-cancelled ${r.cancelled} unpaid online order(s)`); }).catch((e) => console.error('Order expiry job failed:', e.message));
  setTimeout(run, 15_000).unref();
  const timer = setInterval(run, 5 * 60 * 1000); timer.unref();
  return timer;
}
