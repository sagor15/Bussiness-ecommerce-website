import { notifyOrderLater } from '../services/notify.js';
import { Router } from 'express';
import { pool } from '../config/database.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { requirePermission } from '../middleware/requirePermission.js';
import { createSteadfastOrder, getSteadfastStatus } from '../services/steadfast.js';

const router = Router();
router.use(requireAuth, requireAdmin);

router.post('/orders/:id/steadfast', requirePermission('orders.manage'), async (req, res, next) => {
  try {
    const [[order]] = await pool.execute(
      `SELECT o.id,o.order_number,o.customer_name,o.customer_phone,o.shipping_address,o.grand_total,o.order_status,p.payment_status,p.provider FROM orders o LEFT JOIN payments p ON p.order_id=o.id WHERE o.id=? ORDER BY p.id DESC LIMIT 1`,
      [req.params.id]
    );
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (!['confirmed', 'processing'].includes(order.order_status)) return res.status(409).json({ message: 'Only confirmed or processing orders can be sent to courier' });
    const [[existing]] = await pool.execute('SELECT id FROM shipments WHERE order_id=? LIMIT 1', [order.id]);
    if (existing) return res.status(409).json({ message: 'A shipment is already registered for this order' });
    const [items] = await pool.execute('SELECT product_name,quantity FROM order_items WHERE order_id=?', [order.id]);
    const courier = await createSteadfastOrder({ ...order, cod_amount: order.payment_status === 'paid' ? 0 : order.grand_total, item_description: items.map(i => `${i.product_name} x${i.quantity}`).join(', ') });
    const consignment = courier.consignment || {};
    const cid = consignment.consignment_id || courier.consignment_id || courier.id;
    const tracking = consignment.tracking_code || courier.tracking_code || String(cid || '');
    await pool.execute(
      `INSERT INTO shipments(order_id,courier_name,tracking_number,consignment_id,shipment_status,shipped_at) VALUES(?,'Steadfast',?,?,'pending',NOW())`,
      [order.id, tracking, String(cid)]
    );
    const [shipUp] = await pool.execute("UPDATE orders SET order_status='shipped' WHERE id=? AND order_status IN ('confirmed','processing')", [order.id]);
    if (shipUp.affectedRows) notifyOrderLater(order.id, 'shipped');
    await pool.execute("INSERT INTO order_tracking_events(order_id,status,note,source) VALUES(?,'courier_booked',?,'steadfast')", [order.id, `Steadfast parcel booked. Consignment: ${cid}`]);
    res.status(201).json({ message: 'Steadfast shipment created', consignment_id: cid, tracking_number: tracking, courier });
  } catch (e) { next(e); }
});

router.post('/orders/:id/refresh', requirePermission('orders.manage'), async (req, res, next) => {
  try {
    const [[shipment]] = await pool.execute('SELECT id,order_id,consignment_id FROM shipments WHERE order_id=? ORDER BY id DESC LIMIT 1', [req.params.id]);
    if (!shipment?.consignment_id) return res.status(404).json({ message: 'No courier consignment found' });
    const live = await getSteadfastStatus(shipment.consignment_id);
    const raw = String(live.delivery_status || 'pending').toLowerCase();
    const map = { pending: 'pending', delivered: 'delivered', partial_delivered: 'in_transit', in_transit: 'in_transit', picked_up: 'picked_up', cancelled: 'returned', cancelled_return: 'returned', hold: 'in_transit' };
    const status = map[raw] || 'in_transit';
    await pool.execute("UPDATE shipments SET shipment_status=?,delivered_at=IF(?='delivered',COALESCE(delivered_at,NOW()),delivered_at) WHERE id=?", [status, status, shipment.id]);
    // Only record a timeline entry when the courier status actually changed (repeated refreshes used to add duplicates).
    const [[lastEvent]] = await pool.execute("SELECT status,note FROM order_tracking_events WHERE order_id=? AND source='steadfast' ORDER BY id DESC LIMIT 1", [shipment.order_id]);
    if (!lastEvent || lastEvent.status !== `courier_${status}` || lastEvent.note !== `Steadfast status: ${raw}`) {
      await pool.execute("INSERT INTO order_tracking_events(order_id,status,note,source) VALUES(?,?,?,'steadfast')", [shipment.order_id, `courier_${status}`, `Steadfast status: ${raw}`]);
    }
    if (status === 'delivered') { const [delUp] = await pool.execute("UPDATE orders SET order_status='delivered' WHERE id=? AND order_status='shipped'", [shipment.order_id]); if (delUp.affectedRows) notifyOrderLater(shipment.order_id, 'delivered'); }
    res.json({ message: 'Courier tracking refreshed', status, live });
  } catch (e) { next(e); }
});

router.get('/orders/:id/tracking', requirePermission('orders.view'), async (req, res, next) => {
  try {
    const [[order]] = await pool.execute('SELECT id,order_number,order_status FROM orders WHERE id=?', [req.params.id]);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    const [shipments] = await pool.execute('SELECT * FROM shipments WHERE order_id=? ORDER BY id DESC', [order.id]);
    const [events] = await pool.execute('SELECT status,note,source,created_at FROM order_tracking_events WHERE order_id=? ORDER BY created_at DESC', [order.id]);
    res.json({ order, shipments, events });
  } catch (e) { next(e); }
});
export default router;
