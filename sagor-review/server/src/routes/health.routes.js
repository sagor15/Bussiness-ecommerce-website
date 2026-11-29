import { Router } from 'express';
import { pool } from '../config/database.js';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    await pool.query('SELECT 1');
    res.json({
      success: true,
      message: 'Sagor Ventures API is running',
      database: 'connected',
      timestamp: new Date().toISOString()
    });
  } catch (error) { next(error); }
});

export default router;
