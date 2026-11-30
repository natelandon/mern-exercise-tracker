import { z } from 'zod';

const EnvSchema = z.object({
  MONGODB_URI: z.string().min(1).default('mongodb://127.0.0.1:27017/splits'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  CORS_ORIGINS: z.string().default('http://localhost:5173'),
  TRUST_PROXY: z.coerce.number().int().min(0).max(10).default(0),
  RATE_LIMIT_PER_MINUTE: z.coerce.number().int().min(1).max(100_000).default(300),
  WRITE_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().min(1).max(100_000).default(60),
});

export interface AppConfig {
  mongodbUri: string;
  port: number;
  env: 'development' | 'production' | 'test';
  corsOrigins: string[];
  trustProxy: number;
  rateLimitPerMinute: number;
  writeRateLimitPerMinute: number;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = EnvSchema.safeParse(env);
  if (!parsed.success) {
    // Fail fast, but name only the bad keys: values may be credentials (e.g. MONGODB_URI).
    const keys = parsed.error.issues.map((i) => i.path.join('.')).join(', ');
    throw new Error(`Invalid environment configuration: ${keys}`);
  }
  const e = parsed.data;
  const corsOrigins = e.CORS_ORIGINS.split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  for (const origin of corsOrigins) {
    let url: URL;
    try {
      url = new URL(origin);
    } catch {
      throw new Error(`CORS_ORIGINS entry is not a URL: ${origin}`);
    }
    if (url.origin !== origin) throw new Error(`CORS_ORIGINS entry must be a bare origin: ${origin}`);
  }
  return {
    mongodbUri: e.MONGODB_URI,
    port: e.PORT,
    env: e.NODE_ENV,
    corsOrigins,
    trustProxy: e.TRUST_PROXY,
    rateLimitPerMinute: e.RATE_LIMIT_PER_MINUTE,
    writeRateLimitPerMinute: e.WRITE_RATE_LIMIT_PER_MINUTE,
  };
}
