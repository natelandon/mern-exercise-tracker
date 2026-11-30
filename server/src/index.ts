import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { connectDb, disconnectDb } from './db.js';

const config = loadConfig();
const here = path.dirname(fileURLToPath(import.meta.url));
const staticDir = path.resolve(here, '../../client/dist');

const app = createApp({ config, staticDir });

try {
  await connectDb(config.mongodbUri);
  console.log('[db] connected');
} catch {
  // The URI can contain credentials, so it is never logged.
  console.error('[db] could not connect to MongoDB. Is it running? (npm run db:up) Check MONGODB_URI.');
  process.exit(1);
}

const server = app.listen(config.port, () => {
  console.log(`[api] listening on http://localhost:${config.port}`);
});

const shutdown = (signal: string) => {
  console.log(`[api] ${signal} received, shutting down`);
  server.close(() => {
    void disconnectDb().finally(() => process.exit(0));
  });
  setTimeout(() => process.exit(1), 10_000).unref();
};
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
