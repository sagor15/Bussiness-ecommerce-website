import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { pool } from '../config/database.js';
import { env } from '../config/env.js';
import { requireAuth } from '../middleware/auth.js';
import { OAuth2Client } from 'google-auth-library';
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

router.get('/me', requireAuth, (req, res) => res.json({ user: req.user }));
export default router;
