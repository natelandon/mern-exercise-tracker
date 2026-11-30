import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    // Each test file starts its own in-memory mongod; give the first binary download room.
    hookTimeout: 120_000,
    testTimeout: 20_000,
  },
});
