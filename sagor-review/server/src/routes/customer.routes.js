import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { pool } from '../config/database.js';
import { requireAuth, requireActiveUser } from '../middleware/auth.js';
import { env } from '../config/env.js';
import { notifyOrderLater } from '../services/notify.js';
import { loadStoreSettings, computeShipping, computeDiscount, normalizeCouponCode, round2 } from '../services/pricing.js';
import { releaseOrderResources } from '../services/orderStock.js';

const router = Router();
router.use(requireAuth, requireActiveUser);
const qtySchema = z.object({ quantity: z.coerce.number().int().min(0).max(99) });
const addSchema = z.object({ product_id: z.coerce.number().int().positive(), quantity: z.coerce.number().int().min(1).max(99).default(1) });
const checkoutSchema = z.object({ payment_method: z.enum(['cash_on_delivery','sslcommerz']).default('cash_on_delivery'), customer_name: z.string().trim().min(2).max(120), customer_phone: z.string().trim().min(6).max(30), division: z.string().trim().min(2).max(100), district: z.string().trim().min(2).max(100), upazila: z.string().trim().min(2).max(100), address_line: z.string().trim().min(5).max(500), coupon_code: z.string().trim().max(50).optional().or(z.literal('')) });
async function getOrCreateCart(conn, userId) {
  const [[cart]] = await conn.execute('SELECT id FROM carts WHERE user_id=? LIMIT 1', [userId]);
  if (cart) return cart.id;
  const [result] = await conn.execute('INSERT INTO carts(user_id) VALUES(?)', [userId]);
  return result.insertId;
}

// Looks up a coupon (optionally locking the row) and applies the per-customer limit.
async function resolveCoupon(db, code, userId, subtotal, { lock = false } = {}) {
  const normalized = normalizeCouponCode(code);
  if (!normalized) return { ok: true, discount: 0, coupon: null };
  const [[coupon]] = await db.execute(`SELECT * FROM coupons WHERE code=? LIMIT 1${lock ? ' FOR UPDATE' : ''}`, [normalized]);
  const result = computeDiscount(coupon, subtotal);
  if (!result.ok) return { ...result, coupon: null };
  const [[used]] = await db.execute('SELECT COUNT(*) n FROM coupon_redemptions WHERE coupon_id=? AND user_id=?', [coupon.id, userId]);
  if (Number(coupon.per_user_limit) > 0 && used.n >= Number(coupon.per_user_limit)) return { ok: false, discount: 0, reason: 'You have already used this coupon', coupon: null };
  return { ok: true, discount: result.discount, coupon };
}

router.get('/orders', async (req,res,next) => {
  try {
    const [orders] = await pool.execute(`SELECT id,order_number,subtotal,shipping_fee,discount_amount,coupon_code,grand_total,currency,order_status,created_at, (order_status='pending' AND created_at >= DATE_SUB(NOW(), INTERVAL 2 HOUR) AND NOT EXISTS (SELECT 1 FROM payments pp WHERE pp.order_id=orders.id AND pp.payment_status='pending')) AS can_cancel, GREATEST(0, 120 - TIMESTAMPDIFF(MINUTE, created_at, NOW())) AS cancel_minutes_left FROM orders WHERE user_id=? ORDER BY created_at DESC`, [req.user.sub]);
    for (const order of orders) {
      const [items] = await pool.execute(`SELECT product_id,product_name,sku,unit_price,quantity,line_total FROM order_items WHERE order_id=? ORDER BY id`, [order.id]);
      const [[shipment]] = await pool.execute(`SELECT id,courier_name,tracking_number,consignment_id,shipment_status,shipped_at,delivered_at FROM shipments WHERE order_id=? ORDER BY id DESC LIMIT 1`, [order.id]);
      const [tracking] = await pool.execute(`SELECT status,note,created_at FROM order_tracking_events WHERE order_id=? ORDER BY created_at DESC, id DESC LIMIT 20`, [order.id]);
      const [[payment]] = await pool.execute(`SELECT provider,payment_status,paid_at FROM payments WHERE order_id=? ORDER BY id DESC LIMIT 1`, [order.id]);
      order.items = items; order.shipment = shipment || null; order.tracking = tracking; order.payment = payment || null;
    }
    res.json({ orders });
  } catch(e) { next(e); }
});

// Customers may cancel their own pending order for two hours after placement.
// The order row is locked so cancellation cannot race with admin status updates.
router.patch('/orders/:id/cancel', async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[order]] = await conn.execute(
      `SELECT id, order_number, order_status,
              (created_at >= DATE_SUB(NOW(), INTERVAL 2 HOUR)) AS within_window
       FROM orders WHERE id=? AND user_id=? FOR UPDATE`,
      [req.params.id, req.user.sub]
    );
    if (!order) {
      await conn.rollback();
      return res.status(404).json({ message: 'Order not found' });
    }
    if (order.order_status !== 'pending' || !order.within_window) {
      await conn.rollback();
      return res.status(409).json({ message: 'This order can no longer be cancelled. Cancellation is available only for pending orders within 2 hours.' });
    }
    await releaseOrderResources(conn, order.id, { userId: req.user.sub, note: `Customer cancelled ${order.order_number}` });
    await conn.execute("UPDATE orders SET order_status='cancelled' WHERE id=?", [order.id]);
    await conn.execute("INSERT INTO order_tracking_events(order_id,status,note,source) VALUES(?,'cancelled','Cancelled by customer','customer')", [order.id]);
    await conn.commit();
    res.json({ message: 'Order cancelled successfully', order_number: order.order_number, status: 'cancelled' });
  } catch (e) {
    await conn.rollback();
    next(e);
  } finally {
    conn.release();
  }
});

router.get('/cart', async (req,res,next) => {
  try {
    const [items] = await pool.execute(`SELECT ci.id,ci.product_id,ci.quantity,p.name,p.price,
      (SELECT image_url FROM product_images pi WHERE pi.product_id=p.id ORDER BY pi.sort_order,pi.id LIMIT 1) image_url
      FROM carts c JOIN cart_items ci ON ci.cart_id=c.id JOIN products p ON p.id=ci.product_id
      WHERE c.user_id=? ORDER BY ci.created_at DESC`, [req.user.sub]);
    res.json({ items });
  } catch(e){next(e);}
});
router.post('/cart/items', async(req,res,next)=>{
  const parsed=addSchema.safeParse(req.body); if(!parsed.success)return res.status(400).json({message:'Valid product and quantity are required'});
  const conn=await pool.getConnection();
  try { await conn.beginTransaction();
    const [[product]]=await conn.execute("SELECT id,stock_quantity,status FROM products WHERE id=? FOR UPDATE",[parsed.data.product_id]);
    if(!product || product.status!=='published'){await conn.rollback();return res.status(404).json({message:'Product is not available'});}
    const cartId=await getOrCreateCart(conn,req.user.sub);
    const [[existing]]=await conn.execute('SELECT quantity FROM cart_items WHERE cart_id=? AND product_id=? FOR UPDATE',[cartId,product.id]);
    const nextQty=(existing?.quantity||0)+parsed.data.quantity;
    if(nextQty>product.stock_quantity){await conn.rollback();return res.status(409).json({message:'Not enough stock available'});}
    await conn.execute(`INSERT INTO cart_items(cart_id,product_id,quantity) VALUES(?,?,?) ON DUPLICATE KEY UPDATE quantity=VALUES(quantity)`,[cartId,product.id,nextQty]);
    await conn.commit();res.status(201).json({message:'Added to cart'});
  } catch(e){await conn.rollback();next(e);} finally{conn.release();}
});
router.patch('/cart/items/:productId',async(req,res,next)=>{
  const parsed=qtySchema.safeParse(req.body);if(!parsed.success)return res.status(400).json({message:'Quantity must be between 0 and 99'});
  try {
    const [[cart]]=await pool.execute('SELECT id FROM carts WHERE user_id=?',[req.user.sub]);if(!cart)return res.status(404).json({message:'Cart not found'});
    if(parsed.data.quantity===0) await pool.execute('DELETE FROM cart_items WHERE cart_id=? AND product_id=?',[cart.id,req.params.productId]);
    else {const [[p]]=await pool.execute("SELECT stock_quantity,status FROM products WHERE id=?",[req.params.productId]);if(!p||p.status!=='published')return res.status(404).json({message:'Product unavailable'});if(parsed.data.quantity>p.stock_quantity)return res.status(409).json({message:'Not enough stock available'});const [r]=await pool.execute('UPDATE cart_items SET quantity=? WHERE cart_id=? AND product_id=?',[parsed.data.quantity,cart.id,req.params.productId]);if(!r.affectedRows)return res.status(404).json({message:'Cart item not found'});}
    res.json({message:'Cart updated'});
  }catch(e){next(e);}
});
// ---- Checkout preview (cart total, delivery fee from store settings, coupon) ----
async function cartSubtotal(db, userId) {
  const [[row]] = await db.execute(`SELECT COALESCE(SUM(ci.quantity*p.price),0) subtotal FROM carts c JOIN cart_items ci ON ci.cart_id=c.id JOIN products p ON p.id=ci.product_id WHERE c.user_id=?`, [userId]);
  return Number(row.subtotal);
}
router.post('/checkout/preview', async (req, res, next) => {
  try {
    const settings = await loadStoreSettings(pool);
    const subtotal = round2(await cartSubtotal(pool, req.user.sub));
    const shipping = subtotal > 0 ? computeShipping(subtotal, settings) : 0;
    const code = normalizeCouponCode(req.body?.coupon_code);
    let discount = 0, coupon_error = null, coupon_code = null;
    if (code) {
      const r = await resolveCoupon(pool, code, req.user.sub, subtotal);
      if (r.ok) { discount = r.discount; coupon_code = code; } else coupon_error = r.reason;
    }
    res.json({ subtotal, shipping_fee: shipping, discount_amount: discount, coupon_code, coupon_error, total: round2(subtotal - discount + shipping), free_delivery_threshold: Number(settings.free_delivery_threshold || 0) });
  } catch (e) { next(e); }
});

// ---- Orders ----
async function launchSslCommerz({ orderId, orderNumber, total, userId, customerName, customerPhone, attempt }) {
  const { startSslCommerzPayment } = await import('../services/sslcommerz.js');
  const [[u]] = await pool.execute('SELECT email FROM users WHERE id=?', [userId]);
  const session = await startSslCommerzPayment({ orderId, orderNumber, total, attempt, customer: { name: customerName, phone: customerPhone, email: u?.email || '' } });
  await pool.execute("UPDATE payments SET provider_transaction_id=?, payment_status='pending' WHERE order_id=? AND provider='sslcommerz'", [session.tran_id, orderId]);
  return session;
}

router.post('/orders',async(req,res,next)=>{
  const parsed=checkoutSchema.safeParse(req.body);if(!parsed.success)return res.status(400).json({message:'Please complete all delivery details'});
  if(parsed.data.payment_method==='sslcommerz' && (!env.SSL_COMMERZ_STORE_ID || !env.SSL_COMMERZ_STORE_PASSWORD)) return res.status(503).json({message:'Online payment is not configured yet. Please choose Cash on Delivery or contact the store.'});
  const conn=await pool.getConnection();
  try {await conn.beginTransaction();
    if((await loadStoreSettings(conn)).maintenance_mode){await conn.rollback();return res.status(503).json({message:'The store is in maintenance mode. Please try again later.'});}
    const [[cart]]=await conn.execute('SELECT id FROM carts WHERE user_id=? FOR UPDATE',[req.user.sub]);if(!cart){await conn.rollback();return res.status(400).json({message:'Your cart is empty'});}
    const [items]=await conn.execute(`SELECT ci.product_id,ci.quantity,p.name,p.sku,p.price,p.vendor_id,p.stock_quantity,p.status FROM cart_items ci JOIN products p ON p.id=ci.product_id WHERE ci.cart_id=? FOR UPDATE`,[cart.id]);
    if(!items.length){await conn.rollback();return res.status(400).json({message:'Your cart is empty'});}
    for(const item of items){if(item.status!=='published'||item.stock_quantity<item.quantity){await conn.rollback();return res.status(409).json({message:`Insufficient stock for ${item.name}`});}}
    const settings=await loadStoreSettings(conn);
    const subtotal=round2(items.reduce((s,i)=>s+Number(i.price)*i.quantity,0));
    const shipping=computeShipping(subtotal,settings);
    const couponResult=await resolveCoupon(conn,parsed.data.coupon_code,req.user.sub,subtotal,{lock:true});
    if(!couponResult.ok){await conn.rollback();return res.status(400).json({message:couponResult.reason});}
    const discount=couponResult.discount; const couponCode=couponResult.coupon?.code||null;
    const total=round2(subtotal-discount+shipping);
    if(parsed.data.payment_method==='sslcommerz'&&(total<10||total>500000)){await conn.rollback();return res.status(400).json({message:'SSLCOMMERZ online payment supports orders from ৳10 to ৳500,000. Choose Cash on Delivery or adjust your cart.'});}
    const orderNumber=`SV${Date.now()}${Math.floor(Math.random()*90+10)}`;
    const address={division:parsed.data.division,district:parsed.data.district,upazila:parsed.data.upazila,address_line:parsed.data.address_line};
    const [order]=await conn.execute(`INSERT INTO orders(order_number,user_id,customer_name,customer_phone,shipping_address,subtotal,shipping_fee,discount_amount,coupon_code,grand_total,currency,order_status) VALUES(?,?,?,?,?,?,?,?,?,?,'BDT','pending')`,[orderNumber,req.user.sub,parsed.data.customer_name,parsed.data.customer_phone,JSON.stringify(address),subtotal,shipping,discount,couponCode,total]);
    for(const item of items){
      await conn.execute('INSERT INTO order_items(order_id,product_id,vendor_id,product_name,sku,unit_price,quantity,line_total) VALUES(?,?,?,?,?,?,?,?)',[order.insertId,item.product_id,item.vendor_id,item.name,item.sku,item.price,item.quantity,Number(item.price)*item.quantity]);
      await conn.execute('UPDATE products SET stock_quantity=stock_quantity-? WHERE id=?',[item.quantity,item.product_id]);
      await conn.execute("INSERT INTO inventory_movements(product_id,changed_by,movement_type,quantity_change,quantity_after,note) VALUES(?,?,'order',?,?,?)",[item.product_id,req.user.sub,-item.quantity,item.stock_quantity-item.quantity,`Order ${orderNumber}`]);
    }
    if(couponResult.coupon){
      await conn.execute('UPDATE coupons SET used_count=used_count+1 WHERE id=?',[couponResult.coupon.id]);
      await conn.execute('INSERT INTO coupon_redemptions(coupon_id,user_id,order_id,discount_amount) VALUES(?,?,?,?)',[couponResult.coupon.id,req.user.sub,order.insertId,discount]);
    }
    await conn.execute("INSERT INTO payments(order_id,provider,amount,currency,payment_status) VALUES(?,?,?,'BDT',?)",[order.insertId,parsed.data.payment_method,total,parsed.data.payment_method==='sslcommerz'?'pending':'unpaid']);
    await conn.execute("INSERT INTO order_tracking_events(order_id,status,note,source) VALUES(?,'pending','Order placed','customer')",[order.insertId]);
    await conn.execute('DELETE FROM cart_items WHERE cart_id=?',[cart.id]);await conn.commit();
    notifyOrderLater(order.insertId,'placed');
    if(parsed.data.payment_method==='sslcommerz'){
      try { const session=await launchSslCommerz({orderId:order.insertId,orderNumber,total,userId:req.user.sub,customerName:parsed.data.customer_name,customerPhone:parsed.data.customer_phone});
        return res.status(201).json({order_number:orderNumber,order_id:order.insertId,total,discount_amount:discount,shipping_fee:shipping,payment_url:session.GatewayPageURL,payment_method:'sslcommerz',message:'Redirecting to secure payment'});
      } catch(gatewayError){ await pool.execute("UPDATE payments SET payment_status='failed' WHERE order_id=? AND provider='sslcommerz'",[order.insertId]); return res.status(502).json({message:'Order created but payment session could not be started. Please retry payment from your orders.',order_number:orderNumber,order_id:order.insertId}); }
    }
    res.status(201).json({order_number:orderNumber,order_id:order.insertId,total,discount_amount:discount,shipping_fee:shipping,payment_method:'cash_on_delivery',message:'Order placed'});
  }catch(e){await conn.rollback();next(e);}finally{conn.release();}
});

// Retry online payment for an unpaid pending order (used by the "Pay now" button).
router.post('/orders/:id/pay', async (req, res, next) => {
  try {
    if (!env.SSL_COMMERZ_STORE_ID || !env.SSL_COMMERZ_STORE_PASSWORD) return res.status(503).json({ message: 'Online payment is not configured yet.' });
    const [[order]] = await pool.execute(`SELECT o.id,o.order_number,o.order_status,o.grand_total,o.customer_name,o.customer_phone,p.provider,p.payment_status FROM orders o JOIN payments p ON p.order_id=o.id WHERE o.id=? AND o.user_id=? ORDER BY p.id DESC LIMIT 1`, [req.params.id, req.user.sub]);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (order.provider !== 'sslcommerz' || order.payment_status === 'paid' || order.order_status !== 'pending') return res.status(409).json({ message: 'This order is not waiting for online payment' });
    const session = await launchSslCommerz({ orderId: order.id, orderNumber: order.order_number, total: order.grand_total, userId: req.user.sub, customerName: order.customer_name, customerPhone: order.customer_phone, attempt: Date.now() });
    res.json({ payment_url: session.GatewayPageURL });
  } catch (e) { if (/SSLCOMMERZ/i.test(e.message)) return res.status(502).json({ message: 'Payment session could not be started. Please try again shortly.' }); next(e); }
});

// ---- Customer profile & password ----
router.get('/profile', async (req, res, next) => {
  try { const [[u]] = await pool.execute('SELECT id,full_name,email,phone,profile_picture_url,created_at FROM users WHERE id=?', [req.user.sub]); res.json({ profile: u }); } catch (e) { next(e); }
});
const profileSchema = z.object({ full_name: z.string().trim().min(2).max(120), phone: z.string().trim().max(30).optional().or(z.literal('')) });
router.put('/profile', async (req, res, next) => {
  const parsed = profileSchema.safeParse(req.body); if (!parsed.success) return res.status(400).json({ message: 'Enter your name (2+ characters) and a valid phone' });
  try {
    await pool.execute('UPDATE users SET full_name=?, phone=? WHERE id=?', [parsed.data.full_name, parsed.data.phone || null, req.user.sub]);
    res.json({ message: 'Profile updated', user: { name: parsed.data.full_name } });
  } catch (e) { if (e.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'This phone number is already used by another account' }); next(e); }
});
const passwordSchema = z.object({ current_password: z.string().min(1).max(128), new_password: z.string().min(8).max(128) });
router.post('/password', async (req, res, next) => {
  const parsed = passwordSchema.safeParse(req.body); if (!parsed.success) return res.status(400).json({ message: 'New password must be at least 8 characters' });
  try {
    const [[u]] = await pool.execute('SELECT password_hash FROM users WHERE id=?', [req.user.sub]);
    if (!u || !await bcrypt.compare(parsed.data.current_password, u.password_hash)) return res.status(403).json({ message: 'Current password is incorrect' });
    await pool.execute('UPDATE users SET password_hash=? WHERE id=?', [await bcrypt.hash(parsed.data.new_password, 12), req.user.sub]);
    res.json({ message: 'Password changed' });
  } catch (e) { next(e); }
});

// ---- Address book (uses the existing customer_addresses table) ----
const addressSchema = z.object({ recipient_name: z.string().trim().min(2).max(120), phone: z.string().trim().min(6).max(30), division: z.string().trim().min(2).max(100), district: z.string().trim().min(2).max(100), upazila: z.string().trim().min(2).max(100), address_line: z.string().trim().min(5).max(500), postal_code: z.string().trim().max(20).optional().or(z.literal('')), is_default: z.coerce.boolean().optional() });
router.get('/addresses', async (req, res, next) => { try { const [addresses] = await pool.execute('SELECT * FROM customer_addresses WHERE user_id=? ORDER BY is_default DESC,id DESC', [req.user.sub]); res.json({ addresses }); } catch (e) { next(e); } });
async function saveAddress(req, res, next, id) {
  const parsed = addressSchema.safeParse(req.body); if (!parsed.success) return res.status(400).json({ message: 'Please complete all address fields', errors: parsed.error.flatten().fieldErrors });
  const a = parsed.data; const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[count]] = await conn.execute('SELECT COUNT(*) n FROM customer_addresses WHERE user_id=?', [req.user.sub]);
    const makeDefault = a.is_default === true || (!id && count.n === 0);
    if (makeDefault) await conn.execute('UPDATE customer_addresses SET is_default=0 WHERE user_id=?', [req.user.sub]);
    if (id) {
      const [r] = await conn.execute('UPDATE customer_addresses SET recipient_name=?,phone=?,division=?,district=?,upazila=?,address_line=?,postal_code=?,is_default=IF(?,1,is_default) WHERE id=? AND user_id=?', [a.recipient_name, a.phone, a.division, a.district, a.upazila, a.address_line, a.postal_code || null, makeDefault ? 1 : 0, id, req.user.sub]);
      if (!r.affectedRows) { await conn.rollback(); return res.status(404).json({ message: 'Address not found' }); }
      await conn.commit(); return res.json({ message: 'Address updated' });
    }
    if (count.n >= 10) { await conn.rollback(); return res.status(409).json({ message: 'You can save up to 10 addresses' }); }
    const [r] = await conn.execute('INSERT INTO customer_addresses(user_id,recipient_name,phone,division,district,upazila,address_line,postal_code,is_default) VALUES(?,?,?,?,?,?,?,?,?)', [req.user.sub, a.recipient_name, a.phone, a.division, a.district, a.upazila, a.address_line, a.postal_code || null, makeDefault ? 1 : 0]);
    await conn.commit(); res.status(201).json({ message: 'Address saved', id: r.insertId });
  } catch (e) { await conn.rollback(); next(e); } finally { conn.release(); }
}
router.post('/addresses', (req, res, next) => saveAddress(req, res, next, null));
router.put('/addresses/:id', (req, res, next) => saveAddress(req, res, next, Number(req.params.id)));
router.delete('/addresses/:id', async (req, res, next) => { try { const [r] = await pool.execute('DELETE FROM customer_addresses WHERE id=? AND user_id=?', [req.params.id, req.user.sub]); if (!r.affectedRows) return res.status(404).json({ message: 'Address not found' }); res.json({ message: 'Address deleted' }); } catch (e) { next(e); } });

// ---- Wishlist (synced to the account) ----
router.get('/wishlist', async (req, res, next) => {
  try { const [items] = await pool.execute(`SELECT p.id,p.name,p.price,p.stock_quantity,(SELECT image_url FROM product_images pi WHERE pi.product_id=p.id ORDER BY pi.sort_order,pi.id LIMIT 1) image_url FROM wishlist_items w JOIN products p ON p.id=w.product_id WHERE w.user_id=? AND p.status='published' ORDER BY w.created_at DESC`, [req.user.sub]); res.json({ items }); } catch (e) { next(e); }
});
router.put('/wishlist/:productId', async (req, res, next) => {
  try { const [[p]] = await pool.execute("SELECT id FROM products WHERE id=? AND status='published'", [req.params.productId]); if (!p) return res.status(404).json({ message: 'Product is not available' }); await pool.execute('INSERT IGNORE INTO wishlist_items(user_id,product_id) VALUES(?,?)', [req.user.sub, p.id]); res.json({ message: 'Saved to wishlist' }); } catch (e) { next(e); }
});
router.delete('/wishlist/:productId', async (req, res, next) => { try { await pool.execute('DELETE FROM wishlist_items WHERE user_id=? AND product_id=?', [req.user.sub, req.params.productId]); res.json({ message: 'Removed from wishlist' }); } catch (e) { next(e); } });

// ---- Reviews (only customers who received the product) ----
const reviewSchema = z.object({ product_id: z.coerce.number().int().positive(), rating: z.coerce.number().int().min(1).max(5), title: z.string().trim().max(120).optional().or(z.literal('')), body: z.string().trim().max(2000).optional().or(z.literal('')) });
router.post('/reviews', async (req, res, next) => {
  const parsed = reviewSchema.safeParse(req.body); if (!parsed.success) return res.status(400).json({ message: 'Rating must be between 1 and 5' });
  const r = parsed.data;
  try {
    const [[bought]] = await pool.execute(`SELECT 1 ok FROM order_items oi JOIN orders o ON o.id=oi.order_id WHERE o.user_id=? AND oi.product_id=? AND o.order_status='delivered' LIMIT 1`, [req.user.sub, r.product_id]);
    if (!bought) return res.status(403).json({ message: 'You can review a product after it has been delivered to you' });
    await pool.execute(`INSERT INTO product_reviews(product_id,user_id,rating,title,body) VALUES(?,?,?,?,?) ON DUPLICATE KEY UPDATE rating=VALUES(rating),title=VALUES(title),body=VALUES(body)`, [r.product_id, req.user.sub, r.rating, r.title || null, r.body || null]);
    res.status(201).json({ message: 'Thanks for your review' });
  } catch (e) { next(e); }
});
export default router;
