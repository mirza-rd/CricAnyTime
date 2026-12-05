// CricAnytime Live Data: fetches public Cricinfo pages and returns the JSON they embed.
// Only three kinds of page are allowed, so this can never be used to fetch anything else.

const BASE = 'https://www.cricinfo.com';
const ID = /^\d{1,10}$/;
const TEAM = /^[a-z0-9-]{1,60}-\d{1,8}$/;

function urlFor(req) {
  if (req.kind === 'matches') return `${BASE}/live-cricket-score`;
  if (req.kind === 'schedule' && TEAM.test(req.team || '')) return `${BASE}/team/${req.team}/match-schedule-fixtures-and-results`;
  if (req.kind === 'match' && ID.test(req.seriesId || '') && ID.test(req.matchId || '')) {
    return `${BASE}/series/s-${req.seriesId}/m-${req.matchId}/ball-by-ball-commentary`;
  }
  return null;
}

function extract(html) {
  const m = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (!m) return null;
  const data = JSON.parse(m[1])?.props?.appPageProps?.data;
  if (!data) return null;
  // Keep only what the app reads, so messages stay small.
  const c = data.content || {};
  return {
    match: data.match || null,
    content: {
      matches: c.matches,
      innings: c.innings,
      recentBallCommentary: c.recentBallCommentary ? { ballComments: c.recentBallCommentary.ballComments } : undefined,
    },
  };
}

async function fetchDirect(url) {
  const r = await fetch(url, { credentials: 'include', headers: { Accept: 'text/html' } });
  if (!r.ok) throw new Error(`Cricinfo answered ${r.status}`);
  return r.text();
}

// Fallback: fetch from inside an open Cricinfo tab, exactly as the site itself would.
async function fetchViaTab(url) {
  const tabs = await chrome.tabs.query({ url: ['https://www.cricinfo.com/*', 'https://www.espncricinfo.com/*'] });
  if (!tabs.length) throw new Error('open_cricinfo_tab');
  const [res] = await chrome.scripting.executeScript({
    target: { tabId: tabs[0].id },
    func: async (u) => {
      const r = await fetch(u, { credentials: 'include' });
      return { status: r.status, html: r.ok ? await r.text() : '' };
    },
    args: [url.replace('https://www.cricinfo.com', new URL(tabs[0].url).origin)],
  });
  if (!res?.result || res.result.status !== 200) throw new Error(`Cricinfo tab answered ${res?.result?.status}`);
  return res.result.html;
}

async function handle(req) {
  const url = urlFor(req || {});
  if (!url) return { ok: false, error: 'bad_request' };
  let html;
  try {
    html = await fetchDirect(url);
  } catch (e) {
    try {
      html = await fetchViaTab(url);
    } catch (e2) {
      return { ok: false, error: e2.message === 'open_cricinfo_tab' ? 'open_cricinfo_tab' : String(e2.message || e.message) };
    }
  }
  const data = extract(html);
  return data ? { ok: true, data, fetchedAt: new Date().toISOString() } : { ok: false, error: 'no_match_data' };
}

chrome.runtime.onMessage.addListener((req, sender, sendResponse) => {
  handle(req).then(sendResponse);
  return true; // keep the channel open for the async answer
});
