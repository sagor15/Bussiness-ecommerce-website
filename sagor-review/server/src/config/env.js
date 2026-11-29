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
  STEADFAST_SECRET_KEY: z.string().optional().default('')
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}
export const env = parsed.data;
