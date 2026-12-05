import type { MatchFormat, MatchState } from './types';

/** One card in the match browser. Built from Cricinfo's /live-cricket-score or a team schedule page. */
export interface MatchSummary {
  source: 'cricinfo';
  matchId: string;
  seriesId: string;
  title: string;
  seriesName: string;
  format: MatchFormat;
  state: MatchState;
  statusText: string;
  startTime: string | null;
  international: boolean;
  /** Cricinfo marks matches with full ball-by-ball coverage as 'Y'. */
  fullCoverage: boolean;
  teams: { id: string; name: string; abbr: string; color: string | null; score: string | null }[];
}

const FORMATS: Record<string, MatchFormat> = { T20: 'T20', T20I: 'T20', ODI: 'ODI', TEST: 'TEST' };
const STATES: Record<string, MatchState> = { PRE: 'PRE', LIVE: 'LIVE', POST: 'POST' };

export function summaryFromCricinfo(m: any): MatchSummary {
  return {
    source: 'cricinfo',
    matchId: String(m.objectId),
    seriesId: String(m.series?.objectId ?? ''),
    title: m.title ?? '',
    seriesName: m.series?.longName ?? m.series?.name ?? '',
    format: FORMATS[m.format] ?? 'OTHER',
    state: STATES[m.state] ?? 'UNKNOWN',
    statusText: m.statusText ?? '',
    startTime: m.startTime ?? m.startDate ?? null,
    international: !!m.internationalClassId,
    fullCoverage: m.coverage === 'Y',
    teams: (m.teams ?? []).map((t: any) => ({
      id: String(t.team?.objectId ?? ''),
      name: t.team?.longName ?? t.team?.name ?? '',
      abbr: t.team?.abbreviation ?? '',
      color: t.team?.primaryColor ?? null,
      score: t.score ?? null,
    })),
  };
}

/** Matches from a Cricinfo page's __NEXT_DATA__ (live scores page or team schedule page). */
export function matchListFromNextData(nextData: any): MatchSummary[] {
  const raw = nextData?.props?.appPageProps?.data?.content?.matches;
  const flat: any[] = Array.isArray(raw) ? raw.flat(2) : Object.values(raw ?? {}).flat(2);
  return flat.filter((m) => m && m.objectId).map(summaryFromCricinfo);
}

const BREAK_WORDS = /\b(lunch|tea|drinks|stumps|innings break|rain|bad light|wet outfield|delayed|interrupted|strategic timeout|dinner)\b/i;

/** Is a live match currently paused? Returns the reason to show, or null when play is on. */
export function breakReason(state: MatchState, statusText: string): string | null {
  if (state !== 'LIVE') return null;
  const m = statusText.match(BREAK_WORDS);
  return m ? m[1].replace(/^\w/, (c) => c.toUpperCase()) : null;
}

/** Order for the browser: live first, favourite teams first, then internationals and coverage. */
export function sortMatches(list: MatchSummary[], favouriteTeamIds: string[] = []): MatchSummary[] {
  const rank = (m: MatchSummary) =>
    (m.state === 'LIVE' ? 0 : m.state === 'PRE' ? 100 : 200) +
    (m.teams.some((t) => favouriteTeamIds.includes(t.id)) ? 0 : 10) +
    (m.international ? 0 : 3) +
    (m.fullCoverage ? 0 : 1);
  return [...list].sort((a, b) => rank(a) - rank(b) || (a.startTime ?? '').localeCompare(b.startTime ?? ''));
}

export const BANGLADESH_TEAM_ID = '25';
