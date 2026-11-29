// Email (SMTP via nodemailer) + SMS (provider adapter). Both are OFF until configured in .env.
// Nothing here may ever throw into an order/auth flow: every public function swallows and logs errors.
import { env } from '../config/env.js';
import { pool } from '../config/database.js';
import { loadStoreSettings } from './pricing.js';

export const emailEnabled = () => Boolean(env.SMTP_HOST && env.MAIL_FROM);
export const smsEnabled = () => Boolean(env.SMS_PROVIDER && (env.SMS_API_KEY || env.SMS_PROVIDER === 'custom'));

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const taka = (n) => `৳${Number(n || 0).toLocaleString('en-BD')}`;

// 01XXXXXXXXX / +8801XXXXXXXXX / 8801XXXXXXXXX -> 8801XXXXXXXXX (null if not a BD mobile number)
export function normalizeBdPhone(raw) {
  const d = String(raw || '').replace(/[^\d]/g, '');
  if (/^8801[3-9]\d{8}$/.test(d)) return d;
  if (/^01[3-9]\d{8}$/.test(d)) return `88${d}`;
  return null;
}

let transport;
async function getTransport() {
  if (transport) return transport;
  const { default: nodemailer } = await import('nodemailer');
  transport = nodemailer.createTransport({
    host: env.SMTP_HOST, port: env.SMTP_PORT, secure: env.SMTP_SECURE === 'true',
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined
  });
  return transport;
}
export const _setTransportForTests = (t) => { transport = t; };

async function log(entry) {
  try {
    await pool.execute('INSERT INTO notifications_log(order_id,user_id,channel,event,recipient,status,error_message) VALUES(?,?,?,?,?,?,?)',
      [entry.orderId || null, entry.userId || null, entry.channel, entry.event, String(entry.recipient).slice(0, 190), entry.status, entry.error ? String(entry.error).slice(0, 500) : null]);
  } catch (e) { console.error('notifications_log write failed:', e.message); }
}

export async function sendEmail({ to, subject, html, text, event, orderId, userId }) {
  if (!to) return { status: 'skipped' };
  if (!emailEnabled()) { await log({ orderId, userId, channel: 'email', event, recipient: to, status: 'skipped', error: 'Email not configured' }); return { status: 'skipped' }; }
  try {
    await (await getTransport()).sendMail({ from: env.MAIL_FROM, to, subject, html, text });
    await log({ orderId, userId, channel: 'email', event, recipient: to, status: 'sent' });
    return { status: 'sent' };
  } catch (e) {
    console.error(`Email "${event}" failed:`, e.message);
    await log({ orderId, userId, channel: 'email', event, recipient: to, status: 'failed', error: e.message });
    return { status: 'failed' };
  }
}

// NOTE: provider endpoints below follow each provider's public docs at the time of writing; confirm the
// exact URL/fields in your provider dashboard and use SMS_PROVIDER=custom + SMS_API_URL if yours differs.
async function postSms(to, message) {
  const p = env.SMS_PROVIDER;
  let res;
  if (p === 'bulksmsbd') {
    const url = env.SMS_API_URL || 'http://bulksmsbd.net/api/smsapi';
    res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ api_key: env.SMS_API_KEY, senderid: env.SMS_SENDER_ID, number: to, message }) });
  } else if (p === 'greenweb') {
    const url = env.SMS_API_URL || 'https://api.greenweb.com.bd/api.php';
    res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ token: env.SMS_API_KEY, to, message }) });
  } else if (p === 'alphasms') {
    const url = env.SMS_API_URL || 'https://api.sms.net.bd/sendsms';
    res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ api_key: env.SMS_API_KEY, msg: message, to, sender_id: env.SMS_SENDER_ID || undefined }) });
  } else if (p === 'custom' && env.SMS_API_URL) {
    res = await fetch(env.SMS_API_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ api_key: env.SMS_API_KEY, sender_id: env.SMS_SENDER_ID, to, message }) });
  } else throw new Error('SMS provider is not fully configured');
  if (!res.ok) throw new Error(`SMS provider HTTP ${res.status}`);
  return res;
}

export async function sendSms({ to, message, event, orderId, userId }) {
  const number = normalizeBdPhone(to);
  if (!number) return { status: 'skipped' };
  if (!smsEnabled()) { await log({ orderId, userId, channel: 'sms', event, recipient: number, status: 'skipped', error: 'SMS not configured' }); return { status: 'skipped' }; }
  try { await postSms(number, message); await log({ orderId, userId, channel: 'sms', event, recipient: number, status: 'sent' }); return { status: 'sent' }; }
  catch (e) { console.error(`SMS "${event}" failed:`, e.message); await log({ orderId, userId, channel: 'sms', event, recipient: number, status: 'failed', error: e.message }); return { status: 'failed' }; }
}

const layout = (store, title, body) => `<!doctype html><html><body style="margin:0;background:#f4f2ec;font-family:Arial,Helvetica,sans-serif;color:#1d2b24"><div style="max-width:560px;margin:0 auto;padding:24px"><div style="background:#fff;border-radius:14px;padding:28px;border:1px solid #e8e4da"><h2 style="margin:0 0 4px;color:#173329">${esc(store)}</h2><h3 style="margin:18px 0 10px">${esc(title)}</h3>${body}</div><p style="font-size:12px;color:#777b70;text-align:center;margin-top:14px">${esc(store)}</p></div></body></html>`;

export async function sendPasswordResetEmail({ user, link }) {
  const store = (await loadStoreSettings(pool).catch(() => ({}))).store_name || 'Sagor Ventures';
  const mins = env.PASSWORD_RESET_TTL_MIN;
  const html = layout(store, 'পাসওয়ার্ড রিসেট / Reset your password',
    `<p>Hi ${esc(user.full_name)},</p><p>আপনার পাসওয়ার্ড রিসেট করতে নিচের বাটনে ক্লিক করুন। লিংকটি ${mins} মিনিট পর্যন্ত কার্যকর থাকবে।<br>Click below to choose a new password. This link works for ${mins} minutes.</p><p><a href="${esc(link)}" style="display:inline-block;background:#173329;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none">Reset password</a></p><p style="font-size:12px;color:#777b70">আপনি অনুরোধ না করলে এই ইমেইল উপেক্ষা করুন। If you did not request this, ignore this email.</p>`);
  return sendEmail({ to: user.email, subject: `${store}: Reset your password`, html, text: `Reset your password (valid ${mins} min): ${link}`, event: 'password_reset', userId: user.id });
}

const STATUS_COPY = {
  placed: { subject: 'Order received', bn: 'আপনার অর্ডার পাওয়া গেছে', en: 'We received your order' },
  confirmed: { subject: 'Order confirmed', bn: 'আপনার অর্ডার কনফার্ম হয়েছে', en: 'Your order is confirmed' },
  shipped: { subject: 'Order shipped', bn: 'আপনার অর্ডার কুরিয়ারে পাঠানো হয়েছে', en: 'Your order is on its way' },
  delivered: { subject: 'Order delivered', bn: 'আপনার অর্ডার ডেলিভারি হয়েছে', en: 'Your order was delivered' },
  cancelled: { subject: 'Order cancelled', bn: 'আপনার অর্ডার বাতিল হয়েছে', en: 'Your order was cancelled' }
};
export const NOTIFY_EVENTS = Object.keys(STATUS_COPY);

export async function notifyOrderEvent(orderId, event) {
  try {
    const copy = STATUS_COPY[event]; if (!copy) return;
    if (!emailEnabled() && !smsEnabled()) return;
    const [[order]] = await pool.execute('SELECT o.id,o.order_number,o.user_id,o.customer_name,o.customer_phone,o.grand_total,o.shipping_fee,o.discount_amount,u.email FROM orders o LEFT JOIN users u ON u.id=o.user_id WHERE o.id=?', [orderId]);
    if (!order) return;
    const [items] = await pool.execute('SELECT product_name,quantity,line_total FROM order_items WHERE order_id=?', [orderId]);
    const [[ship]] = await pool.execute('SELECT courier_name,tracking_number FROM shipments WHERE order_id=? ORDER BY id DESC LIMIT 1', [orderId]).catch(() => [[null]]);
    const [[pay]] = await pool.execute('SELECT provider,payment_status FROM payments WHERE order_id=? ORDER BY id DESC LIMIT 1', [orderId]).catch(() => [[null]]);
    const store = (await loadStoreSettings(pool).catch(() => ({}))).store_name || 'Sagor Ventures';
    const rows = items.map((i) => `<tr><td style="padding:6px 0">${esc(i.product_name)} × ${i.quantity}</td><td style="padding:6px 0;text-align:right">${taka(i.line_total)}</td></tr>`).join('');
    const track = event === 'shipped' && ship?.tracking_number ? `<p>Courier: ${esc(ship.courier_name || '')} · Tracking: <b>${esc(ship.tracking_number)}</b></p>` : '';
    const payNote = event === 'placed' ? `<p>Payment: ${pay?.provider === 'sslcommerz' ? 'Online payment' : 'Cash on Delivery'}</p>` : '';
    const html = layout(store, `${copy.bn} / ${copy.en}`,
      `<p>Hi ${esc(order.customer_name)}, order <b>#${esc(order.order_number)}</b></p><table style="width:100%;border-collapse:collapse;font-size:14px">${rows}<tr><td style="padding:8px 0;border-top:1px solid #e8e4da"><b>Total</b></td><td style="padding:8px 0;border-top:1px solid #e8e4da;text-align:right"><b>${taka(order.grand_total)}</b></td></tr></table>${payNote}${track}`);
    const smsText = `${store}: ${copy.bn}। Order #${order.order_number}, মোট ${taka(order.grand_total)}.${event === 'shipped' && ship?.tracking_number ? ` Tracking: ${ship.tracking_number}` : ''}`;
    await Promise.all([
      sendEmail({ to: order.email, subject: `${store}: ${copy.subject} #${order.order_number}`, html, text: smsText, event: `order_${event}`, orderId: order.id, userId: order.user_id }),
      sendSms({ to: order.customer_phone, message: smsText, event: `order_${event}`, orderId: order.id, userId: order.user_id })
    ]);
  } catch (e) { console.error('notifyOrderEvent failed:', e.message); }
}

// Fire-and-forget wrapper for route handlers.
export const notifyOrderLater = (orderId, event) => { setImmediate(() => { notifyOrderEvent(orderId, event); }); };
