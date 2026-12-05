import { useEffect, useRef, useState } from 'react';
import { parseMatchLink, snapshotFromFixture, type BallEvent, type MatchSnapshot } from '@cricanytime/shared';
import fixture from '../../../fixtures/cricinfo/1557460-ilt20-sw-vs-dv-last20.json';
import { Stage } from './stage/Stage';

const PROXY_URL = import.meta.env.VITE_PROXY_URL as string | undefined;
const POLL_MS = 8000;

export function App() {
  const host = useRef<HTMLDivElement>(null);
  const stage = useRef<Stage | null>(null);
  const [link, setLink] = useState('');
  const [snap, setSnap] = useState<MatchSnapshot | null>(null);
  const [current, setCurrent] = useState<BallEvent | null>(null);
  const [message, setMessage] = useState('Paste a Cricinfo match link, or press Demo.');
  const queue = useRef<BallEvent[]>([]);
  const seen = useRef(new Set<string>());
  const playing = useRef(false);

  useEffect(() => {
    const s = new Stage();
    stage.current = s;
    void s.init(host.current!);
    return () => s.app.destroy(true);
  }, []);

  async function drain() {
    if (playing.current) return;
    playing.current = true;
    while (queue.current.length) {
      const ev = queue.current.shift()!;
      setCurrent(ev);
      await stage.current?.play(ev);
      await new Promise((r) => setTimeout(r, queue.current.length > 3 ? 400 : 1500));
    }
    playing.current = false;
  }

  function ingest(s: MatchSnapshot) {
    setSnap(s);
    const fresh = [...s.recentBalls].reverse().filter((b) => !seen.current.has(b.id));
    fresh.forEach((b) => seen.current.add(b.id));
    queue.current.push(...fresh);
    void drain();
  }

  function demo() {
    seen.current.clear();
    queue.current = [];
    setMessage('Demo: last 20 balls of a recorded T20.');
    ingest(snapshotFromFixture(fixture));
  }

  async function goLive() {
    const parsed = parseMatchLink(link);
    if (!parsed.ok) return setMessage(parsed.error);
    if (parsed.ref.source !== 'cricinfo') return setMessage('Cricbuzz support is coming in a later step.');
    if (!PROXY_URL) return setMessage('Live mode needs the proxy URL (VITE_PROXY_URL). Use Demo for now.');
    seen.current.clear();
    const poll = async () => {
      try {
        const r = await fetch(`${PROXY_URL}/match?source=cricinfo&series=${parsed.ref.seriesId}&match=${parsed.ref.matchId}`);
        if (!r.ok) throw new Error(`proxy ${r.status}`);
        const s = (await r.json()) as MatchSnapshot;
        setMessage(s.state === 'LIVE' ? 'LIVE' : s.statusText);
        ingest(s);
        if (s.state === 'LIVE') setTimeout(poll, POLL_MS);
      } catch (e) {
        setMessage(`Feed delayed (${(e as Error).message}). Retrying in 30 s.`);
        setTimeout(poll, 30000);
      }
    };
    void poll();
  }

  const batting = snap?.innings.at(-1);
  return (
    <div className="app">
      <header className="bar">
        <strong className="logo">CricAnytime</strong>
        <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="Paste a Cricinfo match link" />
        <button className="go" onClick={goLive}>Go Live</button>
        <button onClick={demo}>Demo</button>
      </header>
      {snap && (
        <div className="score">
          <span>{snap.teams.map((t) => `${t.abbr} ${t.score ?? ''}`).join('  v  ')}</span>
          {batting && <span>{current ? `Over ${current.overLabel}` : ''} · {current?.scoreAfter.runs ?? batting.runs}/{current?.scoreAfter.wickets ?? batting.wickets}</span>}
        </div>
      )}
      <div className="ground" ref={host} />
      <footer className="ticker">
        {current ? (
          <>
            <b>{current.title}</b>: {current.runs} {current.isFour ? 'FOUR' : current.isSix ? 'SIX' : ''} {current.wicket ? `OUT (${current.wicket.text})` : ''}
            <div className="text">{current.text}</div>
          </>
        ) : (
          message
        )}
      </footer>
    </div>
  );
}
