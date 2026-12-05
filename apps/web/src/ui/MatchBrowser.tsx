import { useEffect, useState } from 'react';
import { BANGLADESH_TEAM_ID, breakReason, sortMatches, type MatchSummary } from '@cricanytime/shared';
import { describeError, extensionSource } from '../data/source';

const FAVOURITES = [BANGLADESH_TEAM_ID];
const FAVOURITE_SCHEDULES = ['bangladesh-25'];
const REFRESH_MS = 30_000;

const timeFmt = new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

function countdown(iso: string | null, now: number) {
  if (!iso) return '';
  const ms = Date.parse(iso) - now;
  if (ms <= 0) return 'starting soon';
  const h = Math.floor(ms / 3_600_000);
  const d = Math.floor(h / 24);
  return d >= 1 ? `in ${d}d ${h % 24}h` : `in ${h}h ${Math.floor((ms % 3_600_000) / 60_000)}m`;
}

export function MatchBrowser({ onOpen }: { onOpen: (m: MatchSummary) => void }) {
  const [list, setList] = useState<MatchSummary[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(Date.now());

  async function load() {
    setLoading(true);
    try {
      const [live, ...schedules] = await Promise.all([
        extensionSource.listMatches(),
        ...FAVOURITE_SCHEDULES.map((t) => extensionSource.teamSchedule(t).catch(() => [])),
      ]);
      const byId = new Map<string, MatchSummary>();
      for (const m of [...schedules.flat(), ...live]) byId.set(m.matchId, m); // live page wins
      setList(sortMatches([...byId.values()], FAVOURITES));
      setError(null);
    } catch (e) {
      setError(describeError(e));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    const a = setInterval(load, REFRESH_MS);
    const b = setInterval(() => setNow(Date.now()), 30_000);
    return () => {
      clearInterval(a);
      clearInterval(b);
    };
  }, []);

  const live = list.filter((m) => m.state === 'LIVE');
  const nextFav = list
    .filter((m) => m.state === 'PRE' && m.startTime && m.teams.some((t) => FAVOURITES.includes(t.id)))
    .sort((a, b) => (a.startTime ?? '').localeCompare(b.startTime ?? ''))[0];

  return (
    <div className="browser">
      <div className="tabs">
        <span className="live-title">
          <span className="dot" /> Live now ({live.length})
        </span>
        <span className="source">Source: Cricinfo</span>
      </div>

      {error && (
        <div className="notice">
          {error} <button onClick={load}>Retry</button>
        </div>
      )}
      {loading && !list.length && <div className="notice">Finding live matches…</div>}
      {!loading && !error && !live.length && (
        <div className="notice">
          No matches are live right now.
          {nextFav?.startTime && (
            <>
              {' '}Bangladesh are next on {timeFmt.format(new Date(nextFav.startTime))} ({countdown(nextFav.startTime, now)}).
            </>
          )}
        </div>
      )}

      <div className="cards">
        {live.map((m) => (
          <MatchCard key={m.matchId} m={m} onOpen={onOpen} fav={m.teams.some((t) => FAVOURITES.includes(t.id))} />
        ))}
      </div>
    </div>
  );
}

function MatchCard({ m, onOpen, fav }: { m: MatchSummary; onOpen: (m: MatchSummary) => void; fav: boolean }) {
  const live = m.state === 'LIVE';
  const pause = breakReason(m.state, m.statusText);
  return (
    <button className={`card ${live ? 'live' : 'locked'} ${fav ? 'fav' : ''}`} onClick={() => live && onOpen(m)} disabled={!live}>
      <div className="card-top">
        {live ? (
          <span className={`badge ${pause ? 'amber' : 'red'}`}>{pause ? pause.toUpperCase() : 'LIVE'}</span>
        ) : null}
        <span className="fmt">{m.format === 'TEST' ? 'Test' : m.format}</span>
        {!m.fullCoverage && <span className="low">low detail</span>}
      </div>
      {m.teams.map((t) => (
        <div className="team" key={t.id}>
          <span className="swatch" style={{ background: t.color ?? '#888' }} />
          <span className="name">{t.name}</span>
          <span className="tscore">{t.score ?? ''}</span>
        </div>
      ))}
      <div className="status">{m.statusText}</div>
      <div className="series">{m.seriesName}</div>
    </button>
  );
}
