import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../config/database.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { requirePermission } from '../middleware/requirePermission.js';
const router = Router();
const productSchema = z.object({
  name: z.string().trim().min(2).max(200), slug: z.string().trim().min(2).max(220), sku: z.string().trim().min(1).max(80),
  category_id: z.coerce.number().int().positive().nullable().optional(), short_description: z.string().max(500).optional().nullable(),
  description: z.string().optional().nullable(), price: z.coerce.number().positive(), compare_at_price: z.coerce.number().positive().nullable().optional(),
  stock_quantity: z.coerce.number().int().min(0).default(0), status: z.enum(['draft','pending','published','archived']).default('draft'),
  is_featured: z.coerce.boolean().default(false), image_url: z.string().url().max(1000).optional().nullable()
});
const selectSql = `SELECT p.id,p.name,p.slug,p.sku,p.short_description,p.description,p.price,p.compare_at_price,p.stock_quantity,p.status,p.is_featured,p.category_id,c.name AS category_name, (SELECT ROUND(AVG(r.rating),1) FROM product_reviews r WHERE r.product_id=p.id AND r.is_visible=1) AS avg_rating, (SELECT COUNT(*) FROM product_reviews r WHERE r.product_id=p.id AND r.is_visible=1) AS review_count, (SELECT pi.image_url FROM product_images pi WHERE pi.product_id=p.id ORDER BY pi.sort_order,pi.id LIMIT 1) AS image_url FROM products p LEFT JOIN categories c ON c.id=p.category_id`;
router.get('/', async (req,res,next) => {
  try {
    const { q='', category='', limit='48', page='1' } = req.query;
    const safeLimit = Math.min(100, Math.max(1, Number(limit)||48)); const offset = (Math.max(1,Number(page)||1)-1)*safeLimit;
    const where = ["p.status='published'"]; const params=[];
    if (q) { where.push('(p.name LIKE ? OR p.short_description LIKE ?)'); params.push(`%${q}%`,`%${q}%`); }
    if (category) { where.push('c.slug=?'); params.push(category); }
    const [rows] = await pool.execute(`${selectSql} WHERE ${where.join(' AND ')} ORDER BY p.is_featured DESC,p.created_at DESC LIMIT ${safeLimit} OFFSET ${offset}`,params);
    res.json({ products: rows, page: Math.max(1,Number(page)||1), limit: safeLimit });
  } catch(e){next(e)}
});
router.get('/:id/reviews', async (req,res,next)=>{try{const [reviews]=await pool.execute('SELECT r.id,r.rating,r.title,r.body,r.created_at,u.full_name author FROM product_reviews r JOIN users u ON u.id=r.user_id WHERE r.product_id=? AND r.is_visible=1 ORDER BY r.created_at DESC LIMIT 50',[req.params.id]);res.json({reviews})}catch(e){next(e)}});
router.get('/categories', async (_req,res,next)=>{try{const [rows]=await pool.execute('SELECT id,name,slug FROM categories WHERE is_active=1 ORDER BY sort_order,name');res.json({categories:rows})}catch(e){next(e)}});
router.get('/admin/all', requireAuth, requireAdmin, requirePermission('products.manage'), async (_req,res,next)=>{try{const [rows]=await pool.execute(`${selectSql} ORDER BY p.created_at DESC`);res.json({products:rows})}catch(e){next(e)}});
router.post('/', requireAuth, requireAdmin, requirePermission('products.manage'), async (req,res,next)=>{
  try { const parsed=productSchema.safeParse(req.body); if(!parsed.success)return res.status(400).json({message:'Invalid product data',errors:parsed.error.flatten().fieldErrors});
    const p=parsed.data; const [result]=await pool.execute('INSERT INTO products (category_id,name,slug,sku,short_description,description,price,compare_at_price,stock_quantity,status,is_featured) VALUES (?,?,?,?,?,?,?,?,?,?,?)',[p.category_id||null,p.name,p.slug,p.sku,p.short_description||null,p.description||null,p.price,p.compare_at_price||null,p.stock_quantity,p.status,p.is_featured]);
    if(p.image_url) await pool.execute('INSERT INTO product_images (product_id,image_url,alt_text) VALUES (?,?,?)',[result.insertId,p.image_url,p.name]);
    await pool.execute('INSERT INTO admin_activity_logs(user_id,action,entity_type,entity_id,ip_address,details) VALUES(?,?,?,?,?,?)',[req.user.sub,'product.created','product',result.insertId,req.ip,JSON.stringify({name:p.name})]);
    res.status(201).json({message:'Product created',id:result.insertId});
  } catch(e){ if(e.code==='ER_DUP_ENTRY')return res.status(409).json({message:'Product slug or SKU already exists'}); next(e); }
});
router.put('/:id', requireAuth, requireAdmin, requirePermission('products.manage'), async (req,res,next)=>{
  try {const parsed=productSchema.safeParse(req.body);if(!parsed.success)return res.status(400).json({message:'Invalid product data',errors:parsed.error.flatten().fieldErrors});const p=parsed.data;
    const [r]=await pool.execute('UPDATE products SET category_id=?,name=?,slug=?,sku=?,short_description=?,description=?,price=?,compare_at_price=?,stock_quantity=?,status=?,is_featured=? WHERE id=?',[p.category_id||null,p.name,p.slug,p.sku,p.short_description||null,p.description||null,p.price,p.compare_at_price||null,p.stock_quantity,p.status,p.is_featured,req.params.id]);
    if(!r.affectedRows)return res.status(404).json({message:'Product not found'});
    if(p.image_url){const [imgs]=await pool.execute('SELECT id FROM product_images WHERE product_id=? ORDER BY id LIMIT 1',[req.params.id]);if(imgs.length)await pool.execute('UPDATE product_images SET image_url=?,alt_text=? WHERE id=?',[p.image_url,p.name,imgs[0].id]);else await pool.execute('INSERT INTO product_images(product_id,image_url,alt_text) VALUES(?,?,?)',[req.params.id,p.image_url,p.name]);}
    await pool.execute('INSERT INTO admin_activity_logs(user_id,action,entity_type,entity_id,ip_address,details) VALUES(?,?,?,?,?,?)',[req.user.sub,'product.updated','product',req.params.id,req.ip,JSON.stringify({name:p.name})]);
    res.json({message:'Product updated'});
  }catch(e){if(e.code==='ER_DUP_ENTRY')return res.status(409).json({message:'Product slug or SKU already exists'});next(e)}
});
router.delete('/:id', requireAuth, requireAdmin, requirePermission('products.manage'), async(req,res,next)=>{try{const [r]=await pool.execute("UPDATE products SET status='archived' WHERE id=?",[req.params.id]);if(!r.affectedRows)return res.status(404).json({message:'Product not found'});await pool.execute('INSERT INTO admin_activity_logs(user_id,action,entity_type,entity_id,ip_address,details) VALUES(?,?,?,?,?,?)',[req.user.sub,'product.archived','product',req.params.id,req.ip,JSON.stringify({})]);res.json({message:'Product archived'})}catch(e){next(e)}});
export default router;
