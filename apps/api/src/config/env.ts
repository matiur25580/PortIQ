import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  WEB_ORIGIN: z.string().url().default('http://localhost:5173'),
  MONGODB_URI: z.string().min(1).default('mongodb://127.0.0.1:27017/portiq'),
  ACCESS_TOKEN_SECRET: z.string().min(32).default('development-only-portiq-secret-change-me-32'),
  ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().min(300).max(3600).default(900),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(30),
  REFRESH_COOKIE_NAME: z.string().min(1).default('portiq_refresh'),
}).superRefine((values, context) => {
  if (values.NODE_ENV === 'production' && values.ACCESS_TOKEN_SECRET === 'development-only-portiq-secret-change-me-32') {
    context.addIssue({ code: 'custom', path: ['ACCESS_TOKEN_SECRET'], message: 'A production ACCESS_TOKEN_SECRET must be configured' });
  }
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', z.treeifyError(parsed.error));
  process.exit(1);
}

export const env = parsed.data;
