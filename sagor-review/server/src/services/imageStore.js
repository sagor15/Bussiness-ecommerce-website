// Stores an uploaded product image and returns its public URL.
// Local disk (server/uploads/products, served at /uploads) by default; Cloudinary when CLOUDINARY_* are all set.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { env } from '../config/env.js';

export const UPLOAD_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../uploads');
export const cloudinaryEnabled = () => Boolean(env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET);

// Trust the file's bytes, not the client-supplied mimetype/extension.
export function detectImageType(buf) {
  if (!buf || buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { ext: 'jpg', mime: 'image/jpeg' };
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { ext: 'png', mime: 'image/png' };
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') return { ext: 'webp', mime: 'image/webp' };
  return null;
}

async function saveCloudinary(buffer, type) {
  const timestamp = Math.floor(Date.now() / 1000); const folder = 'sagor-ventures/products';
  const signature = crypto.createHash('sha1').update(`folder=${folder}&timestamp=${timestamp}${env.CLOUDINARY_API_SECRET}`).digest('hex');
  const form = new FormData();
  form.append('file', new Blob([buffer], { type: type.mime }), `upload.${type.ext}`);
  form.append('api_key', env.CLOUDINARY_API_KEY); form.append('timestamp', String(timestamp)); form.append('folder', folder); form.append('signature', signature);
  const res = await fetch(`https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/image/upload`, { method: 'POST', body: form });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.secure_url) throw new Error(`Cloudinary upload failed${data.error?.message ? `: ${data.error.message}` : ''}`);
  return data.secure_url;
}

export async function saveProductImage(buffer) {
  const type = detectImageType(buffer);
  if (!type) { const e = new Error('Only JPG, PNG or WebP images are allowed'); e.status = 400; throw e; }
  if (cloudinaryEnabled()) return saveCloudinary(buffer, type);
  const dir = path.join(UPLOAD_ROOT, 'products'); await fs.mkdir(dir, { recursive: true });
  const name = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${type.ext}`;
  await fs.writeFile(path.join(dir, name), buffer);
  return `${env.PUBLIC_API_URL.replace(/\/$/, '')}/uploads/products/${name}`;
}
