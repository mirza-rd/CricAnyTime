/** Where a match came from and how to find it again. */
export type SourceId = 'cricinfo' | 'cricbuzz';

export interface MatchRef {
  source: SourceId;
  matchId: string;
  seriesId?: string;
}

export type MatchFormat = 'T20' | 'ODI' | 'TEST' | 'OTHER';
export type MatchState = 'PRE' | 'LIVE' | 'POST' | 'UNKNOWN';

/** How sure we are about a ball's direction. */
export type Confidence = 'high' | 'medium' | 'low';

export interface ShotDirection {
  /** Degrees from the batter: 0 = straight back past the bowler, positive = off side. */
  angleDeg: number | null;
  /** 0..1 of the boundary distance (1 = reached the rope). */
  distance: number | null;
  airborne: boolean;
  /** Fielding position named in commentary, e.g. "long-on". */
  position: string | null;
  confidence: Confidence;
  /** Raw source data kept for calibration. */
  raw?: { wagonX: number; wagonY: number; wagonZone: number } | null;
}

export type ExtraType = 'wide' | 'noball' | 'bye' | 'legbye' | 'penalty';

export type DismissalKind =
  | 'caught'
  | 'bowled'
  | 'lbw'
  | 'run out'
  | 'stumped'
  | 'hit wicket'
  | 'other';

export interface BallEvent {
  id: string;
  innings: number;
  /** 0-based completed overs before this ball, as printed: 19.6 means over 20, ball 6. */
  overLabel: string;
  over: number;
  ball: number;
  batterId: string | null;
  nonStrikerId: string | null;
  bowlerId: string | null;
  /** "Bowler to Batter" as shown by the source. */
  title: string;
  runs: number;
  batRuns: number;
  extras: { type: ExtraType; runs: number }[];
  isFour: boolean;
  isSix: boolean;
  wicket: null | { kind: DismissalKind; outPlayerId: string | null; text: string | null; fielder: string | null };
  direction: ShotDirection;
  delivery: { line: string | null; length: string | null; shot: string | null; controlled: boolean | null };
  text: string;
  scoreAfter: { runs: number; wickets: number };
  ts: string | null;
}

export interface TeamInfo {
  id: string;
  name: string;
  abbr: string;
  score: string | null;
}

export interface MatchSnapshot {
  ref: MatchRef;
  title: string;
  format: MatchFormat;
  state: MatchState;
  statusText: string;
  floodlit: 'day' | 'night' | 'daynight' | null;
  ballsPerOver: number;
  ground: { name: string | null; town: string | null };
  teams: TeamInfo[];
  innings: { number: number; team: string | null; runs: number; wickets: number; overs: number }[];
  /** Most recent balls, newest first, as the source gives them. */
  recentBalls: BallEvent[];
  fetchedAt: string;
}
