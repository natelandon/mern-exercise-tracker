import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { loadConfig, type AppConfig } from '../src/config.js';
import { connectDb, disconnectDb } from '../src/db.js';

export async function startDb() {
  const mongod = await MongoMemoryServer.create();
  await connectDb(mongod.getUri('splits-test'));
  // Build the unique indexes before tests rely on them.
  await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
  return {
    async clear() {
      await Promise.all(Object.values(mongoose.connection.collections).map((c) => c.deleteMany({})));
    },
    async stop() {
      await disconnectDb();
      await mongod.stop();
    },
  };
}

export function testApp(overrides: Partial<AppConfig> = {}, logger = { error: () => {} }) {
  const config = { ...loadConfig({ NODE_ENV: 'test' }), ...overrides };
  return createApp({ config, logger });
}

export const isoDay = (daysAgo = 0) => {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  return new Date(d.getTime() - daysAgo * 86_400_000).toISOString().slice(0, 10);
};
