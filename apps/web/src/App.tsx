import { useCallback, useEffect, useState } from 'react';
import { BANGLADESH_TEAM_ID, parseMatchLink, sortMatches, type MatchSummary } from '@cricanytime/shared';
import { detectExtension, extensionSource } from './data/source';
import { MatchBrowser } from './ui/MatchBrowser';
import { Arena, type ArenaTarget } from './ui/Arena';
import { InstallExtension } from './ui/InstallExtension';

type Route = { view: 'browser' } | { view: 'arena'; target: ArenaTarget } | { view: 'practice' };

function readRoute(): Route {
  const h = location.hash.replace(/^#\/?/, '');
  const m = h.match(/^match\/cricinfo\/(\d+)\/(\d+)/);
  if (m) return { view: 'arena', target: { seriesId: m[1], matchId: m[2], label: '' } };
  if (h === 'practice') return { view: 'practice' };
  return { view: 'browser' };
}

export function App() {
  const [route, setRoute] = useState<Route>(readRoute);
  const [ext, setExt] = useState<'checking' | 'missing' | string>('checking');
  const [liveIds, setLiveIds] = useState<ArenaTarget[]>([]);
  const [link, setLink] = useState('');
  const [linkError, setLinkError] = useState<string | null>(null);

  useEffect(() => {
    const onHash = () => setRoute(readRoute());
    window.addEventListener('hashchange', onHash);
    void detectExtension().then((v) => setExt(v ?? 'missing'));
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const open = (t: { seriesId: string; matchId: string }) => (location.hash = `#/match/cricinfo/${t.seriesId}/${t.matchId}`);
  const back = useCallback(() => (location.hash = '#/'), []);

  const onOpen = (m: MatchSummary) => open(m);

  // Keep a list of live matches so the arena can flick between them like TV channels.
  useEffect(() => {
    if (ext === 'checking' || ext === 'missing') return;
    const load = () =>
      extensionSource
        .listMatches()
        .then((l) =>
          setLiveIds(
            sortMatches(l, [BANGLADESH_TEAM_ID])
              .filter((m) => m.state === 'LIVE')
              .map((m) => ({ seriesId: m.seriesId, matchId: m.matchId, label: m.title })),
          ),
        )
        .catch(() => {});
    void load();
    const t = setInterval(load, 60_000);
    return () => clearInterval(t);
  }, [ext]);

  const flick = useCallback(
    (dir: 1 | -1) => {
      if (route.view !== 'arena' || liveIds.length < 2) return;
      const i = liveIds.findIndex((t) => t.matchId === route.target.matchId);
      const next = liveIds[(i + dir + liveIds.length) % liveIds.length];
      open(next);
    },
    [route, liveIds],
  );

  function submitLink(e: React.FormEvent) {
    e.preventDefault();
    const r = parseMatchLink(link);
    if (!r.ok) return setLinkError(r.error);
    if (r.ref.source !== 'cricinfo' || !r.ref.seriesId) return setLinkError('Only Cricinfo links work for now.');
    setLinkError(null);
    setLink('');
    open({ seriesId: r.ref.seriesId, matchId: r.ref.matchId });
  }

  return (
    <div className="app">
      <header className="bar">
        <a className="logo" href="#/">CricAnytime</a>
        <form onSubmit={submitLink}>
          <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="…or paste a Cricinfo match link" />
          <button className="go">Go Live</button>
        </form>
      </header>
      {linkError && <div className="notice">{linkError}</div>}

      {route.view === 'practice' ? (
        <Arena target="practice" onBack={back} />
      ) : ext === 'checking' ? (
        <div className="notice">Starting…</div>
      ) : ext === 'missing' ? (
        <InstallExtension />
      ) : route.view === 'arena' ? (
        <Arena key={route.target.matchId} target={route.target} onBack={back} onFlick={liveIds.length > 1 ? flick : undefined} />
      ) : (
        <MatchBrowser onOpen={onOpen} />
      )}
    </div>
  );
}
