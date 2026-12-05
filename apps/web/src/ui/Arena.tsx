import { useEffect, useRef, useState } from 'react';
import { breakReason, type BallEvent, type MatchSnapshot } from '@cricanytime/shared';
import { Stage } from '../stage/Stage';
import { describeError, extensionSource, practiceSnapshot } from '../data/source';

const POLL_MS = 10_000;
const FRESH_MS = 60_000; // on opening, only balls from the last minute are acted out
const STALE_MS = 180_000;

export interface ArenaTarget {
  seriesId: string;
  matchId: string;
  label: string;
}

interface Props {
  target: ArenaTarget | 'practice';
  onBack: () => void;
  onFlick?: (dir: 1 | -1) => void;
}

export function Arena({ target, onBack, onFlick }: Props) {
  const practice = target === 'practice';
  const host = useRef<HTMLDivElement>(null);
  const stage = useRef<Stage | null>(null);
  const queue = useRef<BallEvent[]>([]);
  const seen = useRef(new Set<string>());
  const playing = useRef(false);
  const lastOver = useRef<string | null>(null);
  const comboRef = useRef<{ batter: string | null; n: number }>({ batter: null, n: 0 });

  const [snap, setSnap] = useState<MatchSnapshot | null>(null);
  const [current, setCurrent] = useState<BallEvent | null>(null);
  const [roundCard, setRoundCard] = useState<string | null>(null);
  const [combo, setCombo] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [lastNewAt, setLastNewAt] = useState<number>(Date.now());
  const [now, setNow] = useState(Date.now());
  const [over, setOver] = useState(false); // match finished while watching

  useEffect(() => {
    const s = new Stage();
    stage.current = s;
    void s.init(host.current!);
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearInterval(tick);
      s.app.destroy(true);
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') onFlick?.(1);
      if (e.key === 'ArrowLeft') onFlick?.(-1);
      if (e.key === 'Escape') onBack();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onFlick, onBack]);

  async function drain() {
    if (playing.current) return;
    playing.current = true;
    while (queue.current.length) {
      const ev = queue.current.shift()!;
      const overKey = `${ev.innings}-${ev.over}`;
      if (lastOver.current && overKey !== lastOver.current) {
        setRoundCard(`OVER ${ev.over}`);
        await wait(1100);
        setRoundCard(null);
      }
      lastOver.current = overKey;

      const c = comboRef.current;
      if ((ev.isFour || ev.isSix) && ev.batterId === c.batter) c.n += 1;
      else c.n = ev.isFour || ev.isSix ? 1 : 0;
      c.batter = ev.batterId;
      setCombo(c.n);

      setCurrent(ev);
      await stage.current?.play(ev);
      await wait(queue.current.length > 3 ? 300 : 1400);
    }
    playing.current = false;
  }

  useEffect(() => {
    let stopped = false;
    let timer: number | undefined;
    let first = true;

    const ingest = (s: MatchSnapshot) => {
      setSnap(s);
      const oldestFirst = [...s.recentBalls].reverse();
      const fresh = oldestFirst.filter((b) => !seen.current.has(b.id));
      fresh.forEach((b) => seen.current.add(b.id));
      let toPlay = fresh;
      if (first && !practice) {
        // Opening a live match: never act out old balls as if they were happening now.
        toPlay = fresh.filter((b) => b.ts && Date.now() - Date.parse(b.ts) < FRESH_MS);
        const latest = s.recentBalls[0];
        if (latest) {
          setCurrent(latest);
          lastOver.current = `${latest.innings}-${latest.over}`;
        }
      }
      first = false;
      if (toPlay.length) {
        setLastNewAt(Date.now());
        queue.current.push(...toPlay);
        void drain();
      }
    };

    const poll = async () => {
      if (stopped) return;
      try {
        const s = practice ? await practiceSnapshot() : await extensionSource.getMatch(target.seriesId, target.matchId);
        if (stopped) return;
        setError(null);
        ingest(s);
        if (practice) return;
        if (s.state === 'LIVE') timer = window.setTimeout(poll, POLL_MS);
        else setOver(true);
      } catch (e) {
        setError(describeError(e));
        timer = window.setTimeout(poll, 30_000);
      }
    };
    void poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [practice, practice ? '' : target.matchId]);

  const pause = snap ? breakReason(snap.state, snap.statusText) : null;
  const stale = snap?.state === 'LIVE' && !pause && now - lastNewAt > STALE_MS;
  const [bowler, batter] = (current?.title ?? ' to ').split(' to ');
  // Balls of the current over, up to the one being shown (never ahead of the animation).
  const oldestFirst = snap ? [...snap.recentBalls].reverse() : [];
  const upto = current ? oldestFirst.findIndex((b) => b.id === current.id) : -1;
  const overBalls = current ? oldestFirst.slice(0, upto + 1).filter((b) => b.innings === current.innings && b.over === current.over) : [];
  const ago = Math.max(0, Math.round((now - lastNewAt) / 1000));
  const notLive = !practice && snap && snap.state !== 'LIVE';

  return (
    <div className="arena">
      <div className="hud-top">
        <button className="back" onClick={onBack}>◀ Matches</button>
        {practice ? (
          <span className="badge grey">PRACTICE · NOT LIVE</span>
        ) : snap?.state === 'LIVE' ? (
          <span className={`badge ${pause || stale ? 'amber' : 'red'}`}>
            {pause ? pause.toUpperCase() : stale ? 'WAITING FOR DATA' : 'LIVE'} · {ago}s ago
          </span>
        ) : null}
        <span className="score-line">
          {snap?.teams.map((t) => `${t.abbr} ${t.score ?? ''}`).join('  v  ')}
        </span>
        {onFlick && (
          <span className="flick">
            <button onClick={() => onFlick(-1)}>◀</button>
            <button onClick={() => onFlick(1)}>▶</button>
          </span>
        )}
      </div>

      <div className="faceoff">
        <div className="fighter left">
          <span className="role">BOWLER</span>
          <strong>{bowler || '…'}</strong>
        </div>
        <div className="vs">VS</div>
        <div className="fighter right">
          <span className="role">BATTER</span>
          <strong>{batter || '…'}</strong>
        </div>
      </div>

      <div className="ground" ref={host}>
        {roundCard && <div className="round-card">{roundCard}<small>ROUND START</small></div>}
        {combo >= 2 && <div className="combo">{combo} HIT COMBO!</div>}
        {pause && !notLive && <div className="pause-card">{pause}<small>Play resumes soon</small></div>}
        {(over || notLive) && snap && (
          <div className="over-card">
            MATCH OVER
            <small>{snap.statusText}</small>
            <button onClick={onBack}>Back to live matches</button>
          </div>
        )}
      </div>

      <div className="over-strip">
        {current && <span className="over-label">Over {current.over}</span>}
        {overBalls.map((b) => (
          <span key={b.id} className={`chip ${b.wicket ? 'w' : b.isSix ? 's6' : b.isFour ? 's4' : b.runs ? 'r' : 'd'}`}>
            {b.wicket ? 'W' : b.extras.some((x) => x.type === 'wide') ? 'wd' : b.runs || '•'}
          </span>
        ))}
        {current && <span className="tally">{current.scoreAfter.runs}/{current.scoreAfter.wickets}</span>}
      </div>

      <footer className="ticker">
        {error ? (
          <span className="err">{error}</span>
        ) : current ? (
          <>
            <b>{current.overLabel}</b> {current.title}: {current.wicket ? `OUT, ${current.wicket.text ?? ''}` : current.isSix ? 'SIX' : current.isFour ? 'FOUR' : `${current.runs} run${current.runs === 1 ? '' : 's'}`}
            <div className="text">{current.text}</div>
          </>
        ) : (
          'Connecting to the match…'
        )}
      </footer>
    </div>
  );
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
