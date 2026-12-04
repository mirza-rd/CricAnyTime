import { cricinfoCommentaryUrl, extractNextData, snapshotFromNextData } from '@cricanytime/shared';

/**
 * CricAnytime proxy.
 *
 *   GET /match?source=cricinfo&series=1557442&match=1557460  ->  MatchSnapshot JSON
 *
 * Fetches the public Cricinfo commentary page, reads the JSON it embeds, and returns a small
 * normalised snapshot with CORS headers for the CricAnytime site only.
 */
export interface Env {
  ALLOWED_ORIGINS: string;
}

const LIVE_CACHE_SECONDS = 5;
const DONE_CACHE_SECONDS = 3600;

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const origin = req.headers.get('Origin') ?? '';
    const allowed = env.ALLOWED_ORIGINS.split(',').map((s) => s.trim());
    const cors: Record<string, string> = allowed.includes(origin)
      ? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' }
      : {};

    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cors, 'Access-Control-Allow-Methods': 'GET' } });
    if (origin && !cors['Access-Control-Allow-Origin']) return json({ error: 'Origin not allowed' }, 403, cors);

    const url = new URL(req.url);
    if (url.pathname === '/health') return json({ ok: true }, 200, cors);
    if (url.pathname !== '/match') return json({ error: 'Not found' }, 404, cors);

    const source = url.searchParams.get('source');
    const series = url.searchParams.get('series') ?? '';
    const match = url.searchParams.get('match') ?? '';
    if (source !== 'cricinfo' || !/^\d+$/.test(series) || !/^\d+$/.test(match)) {
      return json({ error: 'Use ?source=cricinfo&series=<id>&match=<id>' }, 400, cors);
    }

    const cacheKey = new Request(`https://cache.cricanytime/match/${source}/${series}/${match}`);
    const cache = caches.default;
    const hit = await cache.match(cacheKey);
    if (hit) return withHeaders(hit, { ...cors, 'X-Cache': 'HIT' });

    const upstream = await fetch(cricinfoCommentaryUrl(series, match), {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml',
        'Accept-Language': 'en-GB,en;q=0.9',
      },
      redirect: 'follow',
    });
    if (!upstream.ok) {
      return json({ error: 'source_unavailable', upstreamStatus: upstream.status }, 502, { ...cors, 'Retry-After': '30' });
    }

    let body: string;
    try {
      const snap = snapshotFromNextData(extractNextData(await upstream.text()));
      body = JSON.stringify(snap);
      const ttl = snap.state === 'LIVE' ? LIVE_CACHE_SECONDS : DONE_CACHE_SECONDS;
      const res = new Response(body, { headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${ttl}` } });
      ctx.waitUntil(cache.put(cacheKey, res.clone()));
      return withHeaders(res, { ...cors, 'X-Cache': 'MISS' });
    } catch (e) {
      return json({ error: 'parse_failed', detail: (e as Error).message }, 502, cors);
    }
  },
};

function json(data: unknown, status: number, headers: Record<string, string>): Response {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', ...headers } });
}

function withHeaders(res: Response, headers: Record<string, string>): Response {
  const out = new Response(res.body, res);
  for (const [k, v] of Object.entries(headers)) out.headers.set(k, v);
  return out;
}
