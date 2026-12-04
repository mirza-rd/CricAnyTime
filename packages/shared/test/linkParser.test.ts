import { describe, expect, it } from 'vitest';
import { parseMatchLink } from '../src/linkParser';

describe('parseMatchLink', () => {
  it('reads Cricinfo commentary links', () => {
    const r = parseMatchLink('https://www.cricinfo.com/series/international-league-t20-2026-27-1557442/sharjah-warriorz-vs-desert-vipers-18th-match-1557460/ball-by-ball-commentary');
    expect(r).toEqual({ ok: true, ref: { source: 'cricinfo', seriesId: '1557442', matchId: '1557460' } });
  });

  it('reads espncricinfo.com live score links with tracking params', () => {
    const r = parseMatchLink('www.espncricinfo.com/series/sheffield-shield-2026-27-1544841/new-south-wales-vs-western-australia-16th-match-1544879/live-cricket-score?utm_source=x#top');
    expect(r).toEqual({ ok: true, ref: { source: 'cricinfo', seriesId: '1544841', matchId: '1544879' } });
  });

  it('reads ESPN regional mirror links', () => {
    const r = parseMatchLink('https://www.espn.in/cricket/series/8048/commentary/829755');
    expect(r).toEqual({ ok: true, ref: { source: 'cricinfo', seriesId: '8048', matchId: '829755' } });
  });

  it('reads Bangladesh match links (live score, commentary and scorecard pages)', () => {
    for (const page of ['live-cricket-score', 'ball-by-ball-commentary', 'full-scorecard']) {
      const r = parseMatchLink(`https://www.espncricinfo.com/series/bangladesh-in-south-africa-2026-27-1525637/south-africa-vs-bangladesh-3rd-odi-1525666/${page}`);
      expect(r).toEqual({ ok: true, ref: { source: 'cricinfo', seriesId: '1525637', matchId: '1525666' } });
    }
    const home = parseMatchLink('https://www.cricinfo.com/series/west-indies-in-bangladesh-2026-27-1553291/bangladesh-vs-west-indies-2nd-test-1553296/ball-by-ball-commentary');
    expect(home).toEqual({ ok: true, ref: { source: 'cricinfo', seriesId: '1553291', matchId: '1553296' } });
  });

  it('reads Cricbuzz links', () => {
    const r = parseMatchLink('https://m.cricbuzz.com/live-cricket-scores/86529/ind-vs-aus-1st-test');
    expect(r).toEqual({ ok: true, ref: { source: 'cricbuzz', matchId: '86529' } });
  });

  it('rejects other sites and junk', () => {
    expect(parseMatchLink('https://example.com/match/1').ok).toBe(false);
    expect(parseMatchLink('').ok).toBe(false);
    expect(parseMatchLink('https://www.cricinfo.com/live-cricket-score').ok).toBe(false);
  });
});
