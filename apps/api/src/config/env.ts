import 'dotenv/config';
import { z } from 'zod';

const productionSecretPlaceholders = new Set([
  'development-only-portiq-secret-change-me-32',
  'replace-with-a-random-secret-at-least-32-characters',
]);

function normalizeMongoUri(uri: string): string {
  if (uri.startsWith('mongodb+srv://')) return `https://${uri.slice('mongodb+srv://'.length)}`;
  if (uri.startsWith('mongodb://')) return `https://${uri.slice('mongodb://'.length)}`;
  return uri;
}

function hasReplicaSet(uri: string): boolean {
  if (uri.startsWith('mongodb+srv://')) return true;
  try {
    return Boolean(new URL(normalizeMongoUri(uri)).searchParams.get('replicaSet'));
  } catch {
    return false;
  }
}

function hasTls(uri: string): boolean {
  try {
    const parsed = new URL(normalizeMongoUri(uri));
    if (uri.startsWith('mongodb+srv://')) {
      return parsed.searchParams.get('tls') !== 'false' && parsed.searchParams.get('ssl') !== 'false';
    }
    return parsed.searchParams.get('tls') === 'true' || parsed.searchParams.get('ssl') === 'true';
  } catch {
    return false;
  }
}

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  WEB_ORIGIN: z.string().url().default('http://localhost:5173'),
  MONGODB_URI: z.string().min(1).default('mongodb://127.0.0.1:27017/portiq?replicaSet=rs0'),
  ACCESS_TOKEN_SECRET: z.string().min(32).default('development-only-portiq-secret-change-me-32'),
  ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().min(300).max(3600).default(900),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(30),
  REFRESH_COOKIE_NAME: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/).default('portiq_refresh'),
  METRICS_ACCESS_TOKEN: z.string().min(32).optional(),
}).superRefine((values, context) => {
  let webOrigin: URL | undefined;
  try {
    webOrigin = new URL(values.WEB_ORIGIN);
  } catch {
    // The base URL schema reports malformed URLs.
  }

  if (webOrigin && (webOrigin.pathname !== '/' || webOrigin.search || webOrigin.hash)) {
    context.addIssue({ code: 'custom', path: ['WEB_ORIGIN'], message: 'WEB_ORIGIN must be an origin without a path, query or fragment' });
  }

  if (values.NODE_ENV === 'production') {
    if (!values.METRICS_ACCESS_TOKEN) {
      context.addIssue({ code: 'custom', path: ['METRICS_ACCESS_TOKEN'], message: 'A high-entropy METRICS_ACCESS_TOKEN is required in production' });
    }
    if (productionSecretPlaceholders.has(values.ACCESS_TOKEN_SECRET)) {
      context.addIssue({ code: 'custom', path: ['ACCESS_TOKEN_SECRET'], message: 'A unique production ACCESS_TOKEN_SECRET must be configured' });
    }
    if (webOrigin?.protocol !== 'https:') {
      context.addIssue({ code: 'custom', path: ['WEB_ORIGIN'], message: 'Production WEB_ORIGIN must use HTTPS' });
    }
    if (!hasReplicaSet(values.MONGODB_URI)) {
      context.addIssue({ code: 'custom', path: ['MONGODB_URI'], message: 'Production MongoDB must use a replica set or sharded cluster for transactional workflows' });
    }
    if (!hasTls(values.MONGODB_URI)) {
      context.addIssue({ code: 'custom', path: ['MONGODB_URI'], message: 'Production MongoDB connections must enable TLS (or use mongodb+srv)' });
    }
  }
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', z.treeifyError(parsed.error));
  process.exit(1);
}

export const env = parsed.data;
