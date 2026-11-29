import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  PORT: z.coerce.number().int().positive().default(5000),
  CLIENT_ORIGIN: z.string().url().default('http://localhost:5173'),
  DB_HOST: z.string().min(1),
  DB_PORT: z.coerce.number().int().positive().default(3306),
  DB_USER: z.string().min(1),
  DB_PASSWORD: z.string(),
  DB_NAME: z.string().min(1),
  DB_CONNECTION_LIMIT: z.coerce.number().int().positive().default(10),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must contain at least 32 characters'),
  JWT_EXPIRES_IN: z.string().default('1d'),
  GOOGLE_CLIENT_ID: z.string().optional().default(''),
  ADMIN_THEME_PASSWORD: z.string().optional().default(''),
  PUBLIC_API_URL: z.string().url().optional().default('http://localhost:5000'),
  SSL_COMMERZ_STORE_ID: z.string().optional().default(''),
  SSL_COMMERZ_STORE_PASSWORD: z.string().optional().default(''),
  SSL_COMMERZ_SANDBOX: z.enum(['true','false']).default('true'),
  STEADFAST_API_KEY: z.string().optional().default(''),
  STEADFAST_SECRET_KEY: z.string().optional().default(''),
  // Email (any SMTP provider: Gmail app password, Brevo, Resend SMTP, ...). Empty SMTP_HOST = email off.
  SMTP_HOST: z.string().optional().default(''),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_SECURE: z.enum(['true','false']).default('false'),
  SMTP_USER: z.string().optional().default(''),
  SMTP_PASS: z.string().optional().default(''),
  MAIL_FROM: z.string().optional().default(''),
  // SMS (provider-agnostic). Empty SMS_PROVIDER = SMS off. Supported: bulksmsbd, greenweb, alphasms, custom
  SMS_PROVIDER: z.enum(['', 'bulksmsbd', 'greenweb', 'alphasms', 'custom']).optional().default(''),
  SMS_API_KEY: z.string().optional().default(''),
  SMS_SENDER_ID: z.string().optional().default(''),
  SMS_API_URL: z.string().optional().default(''),
  PASSWORD_RESET_TTL_MIN: z.coerce.number().int().min(5).max(180).default(30),
  // Image uploads: local disk by default; set all three CLOUDINARY_* to store on Cloudinary instead.
  CLOUDINARY_CLOUD_NAME: z.string().optional().default(''),
  CLOUDINARY_API_KEY: z.string().optional().default(''),
  CLOUDINARY_API_SECRET: z.string().optional().default(''),
  UPLOAD_MAX_MB: z.coerce.number().min(1).max(20).default(5),
  // Unpaid online-payment orders are auto-cancelled (stock released) after this many minutes. 0 = off.
  PENDING_PAYMENT_EXPIRE_MIN: z.coerce.number().int().min(0).max(1440).default(30)
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}
export const env = parsed.data;
