// Vercel serverless entry point: every /api/* request is rewritten here (see vercel.json).
// The built client is served by Vercel's CDN, so no staticDir is passed.
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApp } from '../server/src/app.js';
import { loadConfig } from '../server/src/config.js';
import { connectDb } from '../server/src/db.js';

const config = loadConfig({
  NODE_ENV: 'production',
  // Vercel sits one proxy hop in front of the function; trust it so rate limiting keys on the real client IP.
  TRUST_PROXY: '1',
  ...process.env,
});

const app = createApp({ config });

// Reuse one MongoDB connection per warm function instance instead of reconnecting on every request.
// A small pool keeps many concurrent instances within Atlas connection limits.
let connection: Promise<unknown> | undefined;

function ensureConnected(): Promise<unknown> {
  connection ??= connectDb(config.mongodbUri, { maxPoolSize: 5 }).catch((err: unknown) => {
    connection = undefined; // let the next request retry
    // Log the failure type only: the error message can contain the connection string.
    console.error('[db] connection failed:', err instanceof Error ? err.name : 'unknown error');
    throw err;
  });
  return connection;
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  // If MongoDB is unreachable the app answers 503 from its readiness check, so swallow the error here.
  await ensureConnected().catch(() => {});
  app(req as Parameters<typeof app>[0], res as Parameters<typeof app>[1]);
}
