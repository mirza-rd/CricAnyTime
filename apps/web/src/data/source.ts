import {
  matchListFromNextData,
  snapshotFromFixture,
  snapshotFromPageData,
  type MatchSnapshot,
  type MatchSummary,
} from '@cricanytime/shared';

/** Anything that can list matches and fetch a match snapshot. */
export interface DataSource {
  listMatches(): Promise<MatchSummary[]>;
  teamSchedule(teamSlug: string): Promise<MatchSummary[]>;
  getMatch(seriesId: string, matchId: string): Promise<MatchSnapshot>;
}

export class SourceError extends Error {
  constructor(public code: string) {
    super(code);
  }
}

/* ---------- Chrome extension bridge ---------- */

type Pending = { resolve: (v: any) => void; reject: (e: Error) => void; timer: number };
const pending = new Map<string, Pending>();
let extensionVersion: string | null = null;
const helloWaiters: ((v: string) => void)[] = [];

window.addEventListener('message', (e) => {
  if (e.source !== window) return;
  const msg = e.data;
  if (!msg || msg.source !== 'cricanytime-ext') return;
  if (msg.type === 'hello') {
    extensionVersion = msg.version;
    helloWaiters.splice(0).forEach((w) => w(msg.version));
  }
  if (msg.type === 'response') {
    const p = pending.get(msg.id);
    if (!p) return;
    pending.delete(msg.id);
    clearTimeout(p.timer);
    if (msg.res?.ok) p.resolve(msg.res.data);
    else p.reject(new SourceError(msg.res?.error ?? 'unknown'));
  }
});

/** Resolves with the extension's version, or null if it is not installed. */
export function detectExtension(timeoutMs = 1500): Promise<string | null> {
  if (extensionVersion) return Promise.resolve(extensionVersion);
  return new Promise((resolve) => {
    const t = setTimeout(() => resolve(null), timeoutMs);
    helloWaiters.push((v) => {
      clearTimeout(t);
      resolve(v);
    });
    window.postMessage({ source: 'cricanytime-app', type: 'ping' }, location.origin);
  });
}

function request(req: Record<string, string>, timeoutMs = 20000): Promise<any> {
  const id = Math.random().toString(36).slice(2);
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      pending.delete(id);
      reject(new SourceError('timeout'));
    }, timeoutMs);
    pending.set(id, { resolve, reject, timer });
    window.postMessage({ source: 'cricanytime-app', type: 'request', id, req }, location.origin);
  });
}

const wrap = (data: any) => ({ props: { appPageProps: { data } } });

export const extensionSource: DataSource = {
  async listMatches() {
    return matchListFromNextData(wrap(await request({ kind: 'matches' })));
  },
  async teamSchedule(team) {
    return matchListFromNextData(wrap(await request({ kind: 'schedule', team })));
  },
  async getMatch(seriesId, matchId) {
    return snapshotFromPageData(await request({ kind: 'match', seriesId, matchId }));
  },
};

/* ---------- Practice mode (recorded match, never presented as live) ---------- */

export async function practiceSnapshot(): Promise<MatchSnapshot> {
  const fx = await import('../../../../fixtures/cricinfo/1557460-ilt20-sw-vs-dv-last20.json');
  return snapshotFromFixture(fx.default);
}

export function describeError(e: unknown): string {
  const code = e instanceof SourceError ? e.code : String((e as Error)?.message ?? e);
  if (code === 'open_cricinfo_tab') return 'Cricinfo blocked the request. Open any Cricinfo page in another tab, then press Retry.';
  if (code === 'timeout') return 'The extension did not answer. Check it is switched on, then press Retry.';
  if (code === 'no_match_data') return 'Cricinfo sent a page without match data. Try again in a moment.';
  return `Could not reach Cricinfo (${code}).`;
}
