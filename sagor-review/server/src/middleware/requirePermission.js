import { pool } from '../config/database.js';

// Super admins bypass granular permissions; all other admins need an explicit grant.
export function requirePermission(permissionKey) {
  return async (req, res, next) => {
    try {
      if (req.user?.role === 'super_admin') return next();
      if (req.user?.role !== 'admin') return res.status(403).json({ message: 'Administrator access required' });
      const [rows] = await pool.execute(
        `SELECT 1 FROM role_permissions rp
         JOIN user_roles ur ON ur.role_id = rp.role_id
         JOIN permissions p ON p.id = rp.permission_id
         WHERE ur.user_id = ? AND p.permission_key = ? LIMIT 1`,
        [req.user.sub, permissionKey]
      );
      if (!rows.length) return res.status(403).json({ message: `Missing permission: ${permissionKey}` });
      next();
    } catch (error) { next(error); }
  };
}
