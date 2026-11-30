import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config.js';

describe('loadConfig', () => {
  it('uses safe local defaults', () => {
    const c = loadConfig({});
    expect(c).toMatchObject({ port: 4000, env: 'development', corsOrigins: ['http://localhost:5173'] });
  });

  it('parses a CORS allow-list', () => {
    expect(loadConfig({ CORS_ORIGINS: 'https://a.example, https://b.example' }).corsOrigins).toEqual([
      'https://a.example',
      'https://b.example',
    ]);
  });

  it('rejects origins with paths', () => {
    expect(() => loadConfig({ CORS_ORIGINS: 'https://a.example/app' })).toThrow(/bare origin/);
  });

  it('names bad keys without echoing secret values', () => {
    const run = () => loadConfig({ MONGODB_URI: '', PORT: 'abc' });
    expect(run).toThrow(/MONGODB_URI, PORT/);
    try {
      run();
    } catch (e) {
      expect(String(e)).not.toContain('abc');
    }
  });
});
