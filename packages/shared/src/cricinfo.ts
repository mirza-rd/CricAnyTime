import type { BallEvent, DismissalKind, MatchFormat, MatchSnapshot, MatchState } from './types';
import { directionFromText } from './textDirection';

/**
 * Cricinfo adapter.
 *
 * Data comes from the public match commentary page, which embeds the match state and the latest
 * 20 balls as JSON in a <script id="__NEXT_DATA__"> tag. See docs/data-spike.md.
 */

export function cricinfoCommentaryUrl(seriesId: string, matchId: string): string {
  // Cricinfo resolves the page from the trailing ids; the slugs can be anything.
  return `https://www.cricinfo.com/series/s-${seriesId}/m-${matchId}/ball-by-ball-commentary`;
}

export function extractNextData(html: string): unknown {
  const m = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (!m) throw new Error('Cricinfo page did not contain match data (__NEXT_DATA__ missing).');
  return JSON.parse(m[1]);
}

/* Loose shapes of the fields we read. Everything is optional because the source is undocumented. */
interface RawBall {
  id?: number;
  inningNumber?: number;
  oversActual?: number;
  overNumber?: number;
  ballNumber?: number;
  totalRuns?: number;
  batsmanRuns?: number;
  isFour?: boolean;
  isSix?: boolean;
  isWicket?: boolean;
  dismissalType?: number | null;
  byes?: number;
  legbyes?: number;
  wides?: number;
  noballs?: number;
  penalties?: number;
  wagonX?: number;
  wagonY?: number;
  wagonZone?: number;
  pitchLine?: string | null;
  pitchLength?: string | null;
  shotType?: string | null;
  shotControl?: number | null;
  timestamp?: string | null;
  modified?: string | null;
  batsmanPlayerId?: number | null;
  nonStrikerPlayerId?: number | null;
  bowlerPlayerId?: number | null;
  outPlayerId?: number | null;
  totalInningRuns?: number;
  totalInningWickets?: number;
  title?: string;
  dismissalText?: { short?: string; long?: string; fielderText?: string } | null;
  commentTextItems?: { html?: string }[] | null;
  /** Present in recorded fixtures, which store the text already flattened. */
  commentText?: string;
}

const str = (v: unknown) => (v === null || v === undefined ? null : String(v));
const stripHtml = (s: string) => s.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

function dismissalKind(short: string | undefined): DismissalKind {
  const s = (short ?? '').toLowerCase();
  if (s.includes('caught')) return 'caught';
  if (s.includes('bowled')) return 'bowled';
  if (s.includes('lbw')) return 'lbw';
  if (s.includes('run out')) return 'run out';
  if (s.includes('stumped')) return 'stumped';
  if (s.includes('hit wicket')) return 'hit wicket';
  return 'other';
}

export function normaliseBall(b: RawBall): BallEvent {
  const text = b.commentText ?? stripHtml((b.commentTextItems ?? []).map((t) => t.html ?? '').join(' '));
  const hasWagon = !!b.wagonZone && !!(b.wagonX || b.wagonY);
  const fromText = directionFromText(text);

  const extras: BallEvent['extras'] = [];
  if (b.wides) extras.push({ type: 'wide', runs: b.wides });
  if (b.noballs) extras.push({ type: 'noball', runs: b.noballs });
  if (b.byes) extras.push({ type: 'bye', runs: b.byes });
  if (b.legbyes) extras.push({ type: 'legbye', runs: b.legbyes });
  if (b.penalties) extras.push({ type: 'penalty', runs: b.penalties });

  return {
    id: String(b.id),
    innings: b.inningNumber ?? 1,
    overLabel: b.oversActual !== undefined ? b.oversActual.toFixed(1) : '',
    over: b.overNumber ?? 0,
    ball: b.ballNumber ?? 0,
    batterId: str(b.batsmanPlayerId),
    nonStrikerId: str(b.nonStrikerPlayerId),
    bowlerId: str(b.bowlerPlayerId),
    title: b.title ?? '',
    runs: b.totalRuns ?? 0,
    batRuns: b.batsmanRuns ?? 0,
    extras,
    isFour: !!b.isFour,
    isSix: !!b.isSix,
    wicket: b.isWicket
      ? {
          kind: dismissalKind(b.dismissalText?.short),
          outPlayerId: str(b.outPlayerId),
          text: b.dismissalText?.long ?? null,
          fielder: b.dismissalText?.fielderText?.replace(/^c\s+/, '') ?? null,
        }
      : null,
    direction: {
      // Wagon-wheel x/y needs calibrating to angles (see docs/data-spike.md); until then use text.
      angleDeg: fromText?.angleDeg ?? null,
      distance: b.isFour || b.isSix ? 1 : (fromText?.distance ?? null),
      airborne: !!b.isSix || (fromText?.airborne ?? false),
      position: fromText?.position ?? null,
      confidence: hasWagon ? 'high' : fromText ? 'medium' : 'low',
      raw: hasWagon ? { wagonX: b.wagonX!, wagonY: b.wagonY!, wagonZone: b.wagonZone! } : null,
    },
    delivery: {
      line: b.pitchLine ?? null,
      length: b.pitchLength ?? null,
      shot: b.shotType ?? null,
      controlled: b.shotControl === undefined || b.shotControl === null ? null : b.shotControl === 1,
    },
    text,
    scoreAfter: { runs: b.totalInningRuns ?? 0, wickets: b.totalInningWickets ?? 0 },
    ts: b.timestamp ?? b.modified ?? null,
  };
}

const FORMATS: Record<string, MatchFormat> = { T20: 'T20', T20I: 'T20', ODI: 'ODI', TEST: 'TEST' };
const STATES: Record<string, MatchState> = { PRE: 'PRE', LIVE: 'LIVE', POST: 'POST' };

/** Build a snapshot from the page's __NEXT_DATA__ object. */
export function snapshotFromNextData(nextData: any, fetchedAt = new Date().toISOString()): MatchSnapshot {
  return snapshotFromPageData(nextData?.props?.appPageProps?.data, fetchedAt);
}

/** Build a snapshot from the page data object (`props.appPageProps.data`), as the extension returns it. */
export function snapshotFromPageData(data: any, fetchedAt = new Date().toISOString()): MatchSnapshot {
  const match = data?.match;
  if (!match) throw new Error('Cricinfo data did not include a match.');
  const balls: RawBall[] = data?.content?.recentBallCommentary?.ballComments ?? [];

  return {
    ref: { source: 'cricinfo', matchId: String(match.objectId), seriesId: String(match.series?.objectId ?? '') },
    title: match.title ?? '',
    format: FORMATS[match.format] ?? 'OTHER',
    state: STATES[match.state] ?? 'UNKNOWN',
    statusText: match.statusText ?? '',
    floodlit: match.floodlit ?? null,
    ballsPerOver: match.ballsPerOver ?? 6,
    ground: { name: match.ground?.name ?? null, town: match.ground?.town?.name ?? null },
    teams: (match.teams ?? []).map((t: any) => ({
      id: String(t.team?.objectId ?? ''),
      name: t.team?.name ?? '',
      abbr: t.team?.abbreviation ?? '',
      score: t.score ?? null,
    })),
    innings: (data?.content?.innings ?? []).map((i: any) => ({
      number: i.inningNumber,
      team: i.team?.abbreviation ?? null,
      runs: i.runs ?? 0,
      wickets: i.wickets ?? 0,
      overs: i.overs ?? 0,
    })),
    recentBalls: balls.map(normaliseBall),
    fetchedAt,
  };
}

/** Build a snapshot from a recorded fixture file (see fixtures/cricinfo). */
export function snapshotFromFixture(fx: any): MatchSnapshot {
  const m = fx.match;
  return {
    ref: { source: 'cricinfo', matchId: String(m.objectId), seriesId: String(m.seriesId) },
    title: m.title,
    format: FORMATS[m.format] ?? 'OTHER',
    state: STATES[m.state] ?? 'UNKNOWN',
    statusText: m.statusText,
    floodlit: m.floodlit ?? null,
    ballsPerOver: m.ballsPerOver ?? 6,
    ground: { name: m.ground?.name ?? null, town: m.ground?.town ?? null },
    teams: m.teams.map((t: any) => ({ id: String(t.id), name: t.name, abbr: t.abbr, score: t.score })),
    innings: fx.innings.map((i: any) => ({ number: i.inningNumber, team: i.team, runs: i.runs, wickets: i.wickets, overs: i.overs })),
    recentBalls: fx.balls.map(normaliseBall),
    fetchedAt: 'fixture',
  };
}
