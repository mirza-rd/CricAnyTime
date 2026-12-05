import { describe, expect, it } from 'vitest';
import worker from '../src/index';

const env = { ALLOWED_ORIGINS: 'https://mirza-rd.github.io,http://localhost:5173' };
const ctx = { waitUntil() {}, passThroughOnException() {} } as unknown as ExecutionContext;
const call = (path: string, origin?: string) =>
  worker.fetch(new Request(`https://proxy.test${path}`, { headers: origin ? { Origin: origin } : {} }), env, ctx);

describe('proxy', () => {
  it('answers health checks with CORS for the site', async () => {
    const r = await call('/health', 'https://mirza-rd.github.io');
    expect(r.status).toBe(200);
    expect(r.headers.get('Access-Control-Allow-Origin')).toBe('https://mirza-rd.github.io');
  });

  it('refuses other websites', async () => {
    const r = await call('/match?source=cricinfo&series=1&match=2', 'https://evil.example');
    expect(r.status).toBe(403);
  });

  it('validates parameters', async () => {
    const r = await call('/match?source=cricinfo&series=abc&match=2', 'http://localhost:5173');
    expect(r.status).toBe(400);
  });
});
