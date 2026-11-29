import { Router } from 'express';
import multer from 'multer';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { requirePermission } from '../middleware/requirePermission.js';
import { saveProductImage } from '../services/imageStore.js';
import { env } from '../config/env.js';
import { pool } from '../config/database.js';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: env.UPLOAD_MAX_MB * 1024 * 1024, files: 8 } });

// POST /api/admin/uploads/product-images  (multipart, field name "images", up to 8 files)
router.post('/product-images', requireAuth, requireAdmin, requirePermission('products.manage'), (req, res, next) => {
  upload.array('images', 8)(req, res, (err) => {
    if (err) return res.status(400).json({ message: err.code === 'LIMIT_FILE_SIZE' ? `Each image must be ${env.UPLOAD_MAX_MB} MB or smaller` : 'Upload failed' });
    next();
  });
}, async (req, res, next) => {
  try {
    if (!req.files?.length) return res.status(400).json({ message: 'Choose at least one image' });
    const urls = [];
    for (const f of req.files) urls.push(await saveProductImage(f.buffer));
    await pool.execute('INSERT INTO admin_activity_logs(user_id,action,entity_type,ip_address,details) VALUES(?,?,?,?,?)', [req.user.sub, 'product.images_uploaded', 'product', req.ip, JSON.stringify({ count: urls.length })]).catch(() => {});
    res.status(201).json({ urls });
  } catch (e) { if (e.status) return res.status(e.status).json({ message: e.message }); next(e); }
});
export default router;
