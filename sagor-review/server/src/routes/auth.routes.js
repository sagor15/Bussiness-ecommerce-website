import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { pool } from '../config/database.js';
import { env } from '../config/env.js';
import { requireAuth } from '../middleware/auth.js';
import { OAuth2Client } from 'google-auth-library';
import crypto from 'node:crypto';
import { sendPasswordResetEmail } from '../services/notify.js';
const router = Router();
const loginSchema = z.object({ email: z.string().email(), password: z.string().min(1) });
const registerSchema = z.object({ full_name: z.string().trim().min(2).max(120), email: z.string().trim().email().max(190), phone: z.string().trim().max(30).optional().or(z.literal('')), password: z.string().min(8).max(128) });
router.post('/register', async (req, res, next) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: 'Name, valid email and password (at least 8 characters) are required', errors: parsed.error.flatten().fieldErrors });
    const { full_name, email, phone, password } = parsed.data;
    const [existing] = await pool.execute("SELECT id FROM users WHERE email=? OR (? <> '' AND phone=?) LIMIT 1", [email.toLowerCase(), phone || '', phone || '']);
    if (existing.length) return res.status(409).json({ message: 'Email or phone is already registered' });
    const hash = await bcrypt.hash(password, 12);
    const [result] = await pool.execute("INSERT INTO users(full_name,email,phone,password_hash,role,status) VALUES(?,?,?,?, 'customer','active')", [full_name, email.toLowerCase(), phone || null, hash]);
    const user = { id: result.insertId, name: full_name, email: email.toLowerCase(), role: 'customer' };
    const token = jwt.sign({ sub: String(user.id), email: user.email, role: user.role, name: user.name }, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN });
    res.status(201).json({ token, user });
  } catch (error) { if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'Email or phone is already registered' }); next(error); }
});
router.post('/login', async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: 'Enter a valid email and password' });
    const [rows] = await pool.execute('SELECT id, full_name, email, password_hash, role, status, profile_picture_url FROM users WHERE email = ? LIMIT 1', [parsed.data.email.toLowerCase()]);
    const user = rows[0];
    if (!user || user.status !== 'active' || !await bcrypt.compare(parsed.data.password, user.password_hash)) {
      return res.status(401).json({ message: 'Email or password is incorrect' });
    }
    const token = jwt.sign({ sub: String(user.id), email: user.email, role: user.role, name: user.full_name }, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN });
    res.json({ token, user: { id: user.id, name: user.full_name, email: user.email, role: user.role, picture: user.profile_picture_url || null } });
  } catch (error) { next(error); }
});

const googleClient = new OAuth2Client();
router.post('/google', async (req,res,next) => {
  try {
    if (!env.GOOGLE_CLIENT_ID) return res.status(503).json({message:'Google Login is not configured on the server'});
    const credential = z.string().min(20).safeParse(req.body?.credential);
    if (!credential.success) return res.status(400).json({message:'Google credential is required'});
    const ticket = await googleClient.verifyIdToken({idToken:credential.data,audience:env.GOOGLE_CLIENT_ID});
    const payload = ticket.getPayload();
    if (!payload?.sub || !payload.email || !payload.email_verified) return res.status(401).json({message:'Google account email is not verified'});
    const email = payload.email.toLowerCase();
    let [[user]] = await pool.execute('SELECT id,full_name,email,role,status,profile_picture_url FROM users WHERE email=? LIMIT 1',[email]);
    if (!user) {
      const randomPassword = await bcrypt.hash(`${payload.sub}:${Date.now()}:${Math.random()}`,12);
      const [created] = await pool.execute("INSERT INTO users(full_name,email,password_hash,role,status,email_verified_at,profile_picture_url) VALUES(?,?,?,'customer','active',NOW(),?)",[payload.name || email.split('@')[0],email,randomPassword,payload.picture || null]);
      user={id:created.insertId,full_name:payload.name || email.split('@')[0],email,role:'customer',status:'active'};
    }
    if (user.role !== 'customer') return res.status(403).json({message:'Google customer sign-in is only available for customer accounts'});
    if (user.status !== 'active') return res.status(403).json({message:'This account is not active'});
    if (payload.picture && payload.picture !== user.profile_picture_url) { await pool.execute('UPDATE users SET profile_picture_url=? WHERE id=?',[payload.picture,user.id]); user.profile_picture_url=payload.picture; }
    const token=jwt.sign({sub:String(user.id),email:user.email,role:user.role,name:user.full_name},env.JWT_SECRET,{expiresIn:env.JWT_EXPIRES_IN});
    res.json({token,user:{id:user.id,name:user.full_name,email:user.email,role:user.role,picture:user.profile_picture_url || payload.picture || null}});
  } catch(error) { if (error.message?.includes('Token used too late') || error.message?.includes('Invalid token')) return res.status(401).json({message:'Google sign-in token is invalid or expired'}); next(error); }
});

// ---- Forgot / reset password ----
const forgotSchema = z.object({ email: z.string().trim().email().max(190) });
const resetSchema = z.object({ token: z.string().min(40).max(200), password: z.string().min(8).max(128) });
const sha256 = (v) => crypto.createHash('sha256').update(v).digest('hex');
const FORGOT_REPLY = { message: 'If an account exists for that email, a password reset link has been sent.' };
router.post('/forgot-password', async (req, res, next) => {
  try {
    const parsed = forgotSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: 'Enter a valid email address' });
    const [rows] = await pool.execute('SELECT id, full_name, email, status, role FROM users WHERE email = ? LIMIT 1', [parsed.data.email.toLowerCase()]);
    const user = rows[0];
    // Same reply whether or not the account exists (no account enumeration). Admin accounts are excluded from self-service reset.
    if (user && user.status === 'active' && user.role === 'customer') {
      const token = crypto.randomBytes(32).toString('hex');
      await pool.execute('UPDATE password_resets SET used_at=NOW() WHERE user_id=? AND used_at IS NULL', [user.id]);
      await pool.execute('INSERT INTO password_resets(user_id,token_hash,expires_at,requested_ip) VALUES(?,?,DATE_ADD(NOW(), INTERVAL ? MINUTE),?)', [user.id, sha256(token), env.PASSWORD_RESET_TTL_MIN, String(req.ip || '').slice(0, 64)]);
      const link = `${env.CLIENT_ORIGIN.replace(/\/$/, '')}/reset-password?token=${token}`;
      sendPasswordResetEmail({ user, link }).catch((e) => console.error('reset email failed:', e.message));
    }
    res.json(FORGOT_REPLY);
  } catch (error) { next(error); }
});
router.post('/reset-password', async (req, res, next) => {
  try {
    const parsed = resetSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: 'Password must be at least 8 characters' });
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const [[row]] = await conn.execute('SELECT id, user_id FROM password_resets WHERE token_hash=? AND used_at IS NULL AND expires_at > NOW() LIMIT 1 FOR UPDATE', [sha256(parsed.data.token)]);
      if (!row) { await conn.rollback(); return res.status(400).json({ message: 'This reset link is invalid or has expired. Please request a new one.' }); }
      const hash = await bcrypt.hash(parsed.data.password, 12);
      await conn.execute("UPDATE users SET password_hash=?, email_verified_at=COALESCE(email_verified_at, NOW()) WHERE id=? AND role='customer'", [hash, row.user_id]);
      await conn.execute('UPDATE password_resets SET used_at=NOW() WHERE user_id=? AND used_at IS NULL', [row.user_id]);
      await conn.commit();
      res.json({ message: 'Password updated. You can now log in.' });
    } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }
  } catch (error) { next(error); }
});

router.get('/me', requireAuth, (req, res) => res.json({ user: req.user }));
export default router;
