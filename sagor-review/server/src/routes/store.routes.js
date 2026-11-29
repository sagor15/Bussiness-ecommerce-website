import { Router } from 'express';
import { pool } from '../config/database.js';
import { loadStoreSettings } from '../services/pricing.js';
const router=Router();
router.get('/theme',async(_req,res,next)=>{try{const [[row]]=await pool.execute("SELECT setting_value FROM store_settings WHERE setting_key='store_profile'");res.json({theme:row?.setting_value?.theme || 'forest'});}catch(e){next(e);}});
// Public, non-sensitive storefront settings (delivery fee, free-delivery threshold, contact info).
router.get('/settings',async(_req,res,next)=>{try{const s=await loadStoreSettings(pool);res.json({settings:{store_name:s.store_name,support_email:s.support_email,support_phone:s.support_phone,address:s.address,currency:s.currency,delivery_fee:Number(s.delivery_fee),free_delivery_threshold:Number(s.free_delivery_threshold),maintenance_mode:Boolean(s.maintenance_mode)}});}catch(e){next(e);}});
export default router;
