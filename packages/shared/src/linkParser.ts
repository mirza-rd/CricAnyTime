import type { MatchRef } from './types';

export type ParseResult = { ok: true; ref: MatchRef } | { ok: false; error: string };

export const SUPPORTED_SITES = ['espncricinfo.com', 'cricinfo.com', 'cricbuzz.com'];

/**
 * Turn a pasted match link into a MatchRef.
 * Matches on the numeric ids at the end of path segments, not on slugs, because slugs change.
 */
export function parseMatchLink(input: string): ParseResult {
  const raw = input.trim();
  if (!raw) return { ok: false, error: 'Paste a match link first.' };

  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return { ok: false, error: 'That does not look like a link.' };
  }

  const host = url.hostname.toLowerCase().replace(/^(www|m)\./, '');
  const segments = url.pathname.split('/').filter(Boolean);

  if (host === 'espncricinfo.com' || host === 'cricinfo.com' || host.endsWith('.espncricinfo.com')) {
    // /series/<series-slug>-<seriesId>/<match-slug>-<matchId>/<page>
    const i = segments.indexOf('series');
    if (i >= 0 && segments.length > i + 2) {
      const seriesId = trailingId(segments[i + 1]);
      const matchId = trailingId(segments[i + 2]);
      if (seriesId && matchId) return { ok: true, ref: { source: 'cricinfo', seriesId, matchId } };
    }
    return { ok: false, error: 'Open the match on Cricinfo and copy the link from its live score or commentary page.' };
  }

  if (/^espn\.(com|in|co\.uk)$/.test(host) || host.endsWith('.espn.com')) {
    // /cricket/series/<seriesId>/commentary/<matchId>
    const i = segments.indexOf('series');
    if (i >= 0 && /^\d+$/.test(segments[i + 1] ?? '') && /^\d+$/.test(segments[i + 3] ?? '')) {
      return { ok: true, ref: { source: 'cricinfo', seriesId: segments[i + 1], matchId: segments[i + 3] } };
    }
    return { ok: false, error: 'This ESPN link does not point to a single match.' };
  }

  if (host === 'cricbuzz.com') {
    // /live-cricket-scores/<matchId>/<slug>, /cricket-scores/<id>/..., /live-cricket-full-commentary/<id>/...
    const id = segments.find((s, idx) => idx > 0 && /^\d+$/.test(s));
    if (id) return { ok: true, ref: { source: 'cricbuzz', matchId: id } };
    return { ok: false, error: 'This Cricbuzz link does not point to a single match.' };
  }

  return { ok: false, error: `Links from ${host} are not supported yet. Try ${SUPPORTED_SITES.join(', ')}.` };
}

function trailingId(segment: string | undefined): string | null {
  const m = segment?.match(/(?:^|-)(\d{4,})$/);
  return m ? m[1] : null;
}
