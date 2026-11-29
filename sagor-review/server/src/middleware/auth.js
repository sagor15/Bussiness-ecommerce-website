import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { pool } from '../config/database.js';

export function requireAuth(req, res, next) {
  const token = req.headers.authorization?.startsWith('Bearer ')
    ? req.headers.authorization.slice(7) : null;
  if (!token) return res.status(401).json({ message: 'Authentication required' });
  try { req.user = jwt.verify(token, env.JWT_SECRET); next(); }
  catch { return res.status(401).json({ message: 'Invalid or expired token' }); }
}

// Re-checks the account in the database so a demoted or suspended admin loses access
// immediately instead of keeping a still-valid JWT until it expires.
export async function requireAdmin(req, res, next) {
  try {
    if (!['admin', 'super_admin'].includes(req.user?.role)) {
      return res.status(403).json({ message: 'Administrator access required' });
    }
    const [[row]] = await pool.execute('SELECT role, status FROM users WHERE id=? LIMIT 1', [req.user.sub]);
    if (!row || row.status !== 'active' || !['admin', 'super_admin'].includes(row.role)) {
      return res.status(403).json({ message: 'Administrator access required' });
    }
    req.user.role = row.role;
    next();
  } catch (error) { next(error); }
}

// Same idea for customer routes: block suspended accounts.
export async function requireActiveUser(req, res, next) {
  try {
    const [[row]] = await pool.execute('SELECT status FROM users WHERE id=? LIMIT 1', [req.user.sub]);
    if (!row || row.status !== 'active') return res.status(403).json({ message: 'This account is not active' });
    next();
  } catch (error) { next(error); }
}
