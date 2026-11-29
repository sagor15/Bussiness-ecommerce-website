import { notifyOrderLater } from '../services/notify.js';
import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../config/database.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { requirePermission } from '../middleware/requirePermission.js';
import { releaseOrderResources } from '../services/orderStock.js';
import extraRoutes from './adminExtra.routes.js';

const router = Router();
router.use(requireAuth, requireAdmin);

async function logActivity(connection, req, action, entityType, entityId, details = {}) {
  await connection.execute(
    'INSERT INTO admin_activity_logs (user_id, action, entity_type, entity_id, ip_address, details) VALUES (?,?,?,?,?,?)',
    [req.user.sub, action, entityType, entityId ?? null, req.ip, JSON.stringify(details)]
  );
}

router.get('/dashboard', requirePermission('dashboard.view'), async (_req, res, next) => {
  try {
    const [[sales]] = await pool.query(`SELECT COALESCE(SUM(grand_total),0) total_sales, COUNT(*) total_orders FROM orders WHERE order_status NOT IN ('cancelled','refunded')`);
    const [[customers]] = await pool.query("SELECT COUNT(*) total_customers FROM users WHERE role='customer'");
    const [[products]] = await pool.query("SELECT COUNT(*) total_products, SUM(status='published') published_products, SUM(stock_quantity <= 5 AND status='published') low_stock FROM products");
    const [recentOrders] = await pool.query('SELECT id,order_number,customer_name,grand_total,order_status,created_at FROM orders ORDER BY created_at DESC LIMIT 8');
    const [topProducts] = await pool.query(`SELECT product_id, product_name, SUM(quantity) units_sold, SUM(line_total) revenue FROM order_items GROUP BY product_id,product_name ORDER BY units_sold DESC LIMIT 5`);
    const [dailySales] = await pool.query(`SELECT DATE(created_at) day, SUM(grand_total) revenue, COUNT(*) orders_count FROM orders WHERE created_at >= CURRENT_DATE - INTERVAL 29 DAY AND order_status NOT IN ('cancelled','refunded') GROUP BY DATE(created_at) ORDER BY day`);
    const [ordersByStatus] = await pool.query('SELECT order_status status, COUNT(*) count FROM orders GROUP BY order_status');
    const [lowStockProducts] = await pool.query("SELECT id,name,sku,stock_quantity FROM products WHERE status='published' AND stock_quantity <= 5 ORDER BY stock_quantity,name LIMIT 8");
    res.json({ stats: { ...sales, ...customers, ...products }, recentOrders, topProducts, dailySales, ordersByStatus, lowStockProducts });
  } catch (error) { next(error); }
});

const categorySchema = z.object({ name: z.string().trim().min(2).max(120), slug: z.string().trim().min(2).max(140).regex(/^[a-z0-9-]+$/), parent_id: z.coerce.number().int().positive().nullable().optional(), description: z.string().max(2000).nullable().optional(), is_active: z.coerce.boolean().default(true), sort_order: z.coerce.number().int().default(0) });
router.get('/categories', requirePermission('categories.view'), async (_req,res,next) => { try { const [categories]=await pool.query('SELECT c.*, p.name parent_name, (SELECT COUNT(*) FROM products x WHERE x.category_id=c.id AND x.status<>\'archived\') product_count FROM categories c LEFT JOIN categories p ON p.id=c.parent_id ORDER BY c.sort_order,c.name'); res.json({categories}); } catch(e){next(e);} });
router.post('/categories', requirePermission('categories.manage'), async (req,res,next) => {
  const parsed=categorySchema.safeParse(req.body); if(!parsed.success)return res.status(400).json({message:'Invalid category',errors:parsed.error.flatten().fieldErrors});
  const c=parsed.data; const conn=await pool.getConnection();
  try { await conn.beginTransaction(); const [r]=await conn.execute('INSERT INTO categories(parent_id,name,slug,description,is_active,sort_order) VALUES(?,?,?,?,?,?)',[c.parent_id||null,c.name,c.slug,c.description||null,c.is_active,c.sort_order]); await logActivity(conn,req,'category.created','category',r.insertId,{name:c.name}); await conn.commit(); res.status(201).json({id:r.insertId,message:'Category created'}); }
  catch(e){await conn.rollback(); if(e.code==='ER_DUP_ENTRY')return res.status(409).json({message:'Category slug already exists'}); next(e);} finally{conn.release();}
});
router.put('/categories/:id', requirePermission('categories.manage'), async(req,res,next)=>{
  const parsed=categorySchema.safeParse(req.body); if(!parsed.success)return res.status(400).json({message:'Invalid category',errors:parsed.error.flatten().fieldErrors}); const c=parsed.data;
  if(c.parent_id && Number(c.parent_id)===Number(req.params.id)) return res.status(400).json({message:'A category cannot be its own parent'});
  try {const [r]=await pool.execute('UPDATE categories SET parent_id=?,name=?,slug=?,description=?,is_active=?,sort_order=? WHERE id=?',[c.parent_id||null,c.name,c.slug,c.description||null,c.is_active,c.sort_order,req.params.id]); if(!r.affectedRows)return res.status(404).json({message:'Category not found'}); await pool.execute('INSERT INTO admin_activity_logs(user_id,action,entity_type,entity_id,ip_address,details) VALUES(?,?,?,?,?,?)',[req.user.sub,'category.updated','category',req.params.id,req.ip,JSON.stringify({name:c.name})]); res.json({message:'Category updated'});}catch(e){if(e.code==='ER_DUP_ENTRY')return res.status(409).json({message:'Category slug already exists'});next(e);}
});
router.delete('/categories/:id', requirePermission('categories.manage'), async(req,res,next)=>{const conn=await pool.getConnection();try{await conn.beginTransaction();const [[category]]=await conn.execute('SELECT id,name FROM categories WHERE id=? FOR UPDATE',[req.params.id]);if(!category){await conn.rollback();return res.status(404).json({message:'Category not found'});}await conn.execute('DELETE FROM categories WHERE id=?',[req.params.id]);await logActivity(conn,req,'category.deleted','category',req.params.id,{name:category.name});await conn.commit();res.json({message:'Category deleted'});}catch(e){await conn.rollback();next(e);}finally{conn.release();}});

router.get('/orders', requirePermission('orders.view'), async(req,res,next)=>{try{const page=Math.max(1,Number(req.query.page)||1),limit=Math.min(100,Math.max(1,Number(req.query.limit)||20)),offset=(page-1)*limit;const status=String(req.query.status||'');const q=String(req.query.q||'').trim().slice(0,100);const conds=[];const params=[];if(status){conds.push('o.order_status=?');params.push(status);}if(q){conds.push('(o.order_number LIKE ? OR o.customer_name LIKE ? OR o.customer_phone LIKE ?)');params.push(`%${q}%`,`%${q}%`,`%${q}%`);}const where=conds.length?`WHERE ${conds.join(' AND ')}`:'';const [orders]=await pool.execute(`SELECT o.id,o.order_number,o.customer_name,o.customer_phone,o.grand_total,o.discount_amount,o.coupon_code,o.order_status,o.created_at, p.payment_status,p.provider,s.courier_name,s.tracking_number,s.consignment_id,s.shipment_status FROM orders o LEFT JOIN payments p ON p.id=(SELECT MAX(id) FROM payments WHERE order_id=o.id) LEFT JOIN shipments s ON s.id=(SELECT MAX(id) FROM shipments WHERE order_id=o.id) ${where} ORDER BY o.created_at DESC LIMIT ${limit} OFFSET ${offset}`,params);const [[count]]=await pool.execute(`SELECT COUNT(*) total FROM orders o ${where}`,params);res.json({orders,pagination:{page,limit,total:count.total,pages:Math.ceil(count.total/limit)}});}catch(e){next(e);}});
const orderStatusSchema=z.object({status:z.enum(['confirmed','processing','shipped','delivered','cancelled','refunded'])});
router.patch('/orders/:id/status', requirePermission('orders.manage'), async(req,res,next)=>{const parsed=orderStatusSchema.safeParse(req.body);if(!parsed.success)return res.status(400).json({message:'Invalid order status'});const conn=await pool.getConnection();try{await conn.beginTransaction();const [[order]]=await conn.execute('SELECT id,order_status FROM orders WHERE id=? FOR UPDATE',[req.params.id]);if(!order){await conn.rollback();return res.status(404).json({message:'Order not found'});}const nextStatus=parsed.data.status;const allowed={pending:['confirmed','cancelled'],confirmed:['processing','cancelled'],processing:['shipped','cancelled'],shipped:['delivered'],delivered:['refunded'],cancelled:[],refunded:[]};if(!allowed[order.order_status]?.includes(nextStatus)){await conn.rollback();return res.status(409).json({message:`Cannot move order from ${order.order_status} to ${nextStatus}`});}if(nextStatus==='cancelled'){const [[payment]]=await conn.execute("SELECT payment_status FROM payments WHERE order_id=? ORDER BY id DESC LIMIT 1",[req.params.id]);if(payment?.payment_status==='paid'){await conn.rollback();return res.status(409).json({message:'This order has already been paid online. Process the refund before cancelling it.'});}await releaseOrderResources(conn,req.params.id,{userId:req.user.sub,note:'Admin cancelled order'});}await conn.execute('UPDATE orders SET order_status=? WHERE id=?',[nextStatus,req.params.id]);await conn.execute("INSERT INTO order_tracking_events(order_id,status,note,source) VALUES(?,?,?,'admin')",[req.params.id,nextStatus,`Order status changed from ${order.order_status} to ${nextStatus}`]);await logActivity(conn,req,'order.status_changed','order',req.params.id,{from:order.order_status,to:nextStatus});await conn.commit();notifyOrderLater(req.params.id,nextStatus);res.json({message:'Order status updated',status:nextStatus});}catch(e){await conn.rollback();next(e);}finally{conn.release();}});

router.get('/customers', requirePermission('customers.view'), async(req,res,next)=>{try{const q=`%${String(req.query.q||'').slice(0,100)}%`;const [customers]=await pool.execute(`SELECT u.id,u.full_name,u.email,u.phone,u.status,u.created_at,COUNT(o.id) order_count,COALESCE(SUM(o.grand_total),0) lifetime_value FROM users u LEFT JOIN orders o ON o.user_id=u.id WHERE u.role='customer' AND (u.full_name LIKE ? OR u.email LIKE ? OR u.phone LIKE ?) GROUP BY u.id ORDER BY u.created_at DESC LIMIT 100`,[q,q,q]);res.json({customers});}catch(e){next(e);}});


const settingsSchema = z.object({store_name:z.string().trim().min(2).max(120),support_email:z.string().trim().email().max(190).or(z.literal('')),support_phone:z.string().trim().max(30),address:z.string().trim().max(500),currency:z.enum(['BDT','USD']),delivery_fee:z.coerce.number().min(0).max(100000),free_delivery_threshold:z.coerce.number().min(0).max(10000000),maintenance_mode:z.coerce.boolean()});
router.get('/settings', requirePermission('settings.manage'), async(_req,res,next)=>{try{const [[row]]=await pool.execute("SELECT setting_value FROM store_settings WHERE setting_key='store_profile'");res.json({settings:row?.setting_value || {store_name:'Sagor Ventures',support_email:'',support_phone:'',address:'',currency:'BDT',delivery_fee:0,free_delivery_threshold:3000,maintenance_mode:false}});}catch(e){next(e);}});
router.put('/settings', requirePermission('settings.manage'), async(req,res,next)=>{const parsed=settingsSchema.safeParse(req.body);if(!parsed.success)return res.status(400).json({message:'Invalid settings',errors:parsed.error.flatten().fieldErrors});try{const [[existing]]=await pool.execute("SELECT setting_value FROM store_settings WHERE setting_key='store_profile'");const merged={...parsed.data,theme:existing?.setting_value?.theme||'forest'};await pool.execute("INSERT INTO store_settings(setting_key,setting_value) VALUES('store_profile',?) ON DUPLICATE KEY UPDATE setting_value=VALUES(setting_value)",[JSON.stringify(merged)]);await pool.execute('INSERT INTO admin_activity_logs(user_id,action,entity_type,details,ip_address) VALUES(?,?,?,?,?)',[req.user.sub,'settings.updated','store',JSON.stringify({store_name:parsed.data.store_name}),req.ip]);res.json({message:'Store settings saved',settings:merged});}catch(e){next(e);}});


const themeSchema = z.object({ theme: z.enum(['forest','ocean','royal','sunset']), admin_password: z.string().min(1).max(200) });
router.put('/settings/theme', requirePermission('settings.manage'), async (req,res,next)=>{
  const parsed=themeSchema.safeParse(req.body);
  if(!parsed.success) return res.status(400).json({message:'Theme and separate admin password are required'});
  const expected=process.env.ADMIN_THEME_PASSWORD || '';
  if(!expected) return res.status(503).json({message:'Set ADMIN_THEME_PASSWORD in server/.env before changing themes'});
  const supplied=parsed.data.admin_password;
  const crypto=await import('node:crypto');
  const a=Buffer.from(supplied); const b=Buffer.from(expected);
  if(a.length!==b.length || !crypto.timingSafeEqual(a,b)) return res.status(403).json({message:'Separate theme admin password is incorrect'});
  try {
    const [[row]]=await pool.execute("SELECT setting_value FROM store_settings WHERE setting_key='store_profile'");
    const current=row?.setting_value || {store_name:'Sagor Ventures',support_email:'',support_phone:'',address:'',currency:'BDT',delivery_fee:0,free_delivery_threshold:3000,maintenance_mode:false};
    const updated={...current,theme:parsed.data.theme};
    await pool.execute("INSERT INTO store_settings(setting_key,setting_value) VALUES('store_profile',?) ON DUPLICATE KEY UPDATE setting_value=VALUES(setting_value)",[JSON.stringify(updated)]);
    await pool.execute('INSERT INTO admin_activity_logs(user_id,action,entity_type,details,ip_address) VALUES(?,?,?,?,?)',[req.user.sub,'settings.theme_changed','store',JSON.stringify({theme:parsed.data.theme}),req.ip]);
    res.json({message:'Theme updated',theme:parsed.data.theme});
  } catch(e){next(e);}
});

router.get('/activity', requirePermission('activity.view'), async(_req,res,next)=>{try{const [logs]=await pool.query(`SELECT l.id,l.action,l.entity_type,l.entity_id,l.ip_address,l.details,l.created_at,u.full_name actor FROM admin_activity_logs l LEFT JOIN users u ON u.id=l.user_id ORDER BY l.created_at DESC LIMIT 100`);res.json({logs});}catch(e){next(e);}});
router.use(extraRoutes);
export default router;
