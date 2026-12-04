import { describe, expect, it } from 'vitest';
import fx from '../../../fixtures/cricinfo/1557460-ilt20-sw-vs-dv-last20.json';
import { extractNextData, snapshotFromFixture, snapshotFromNextData } from '../src/cricinfo';
import { directionFromText } from '../src/textDirection';

describe('cricinfo fixture', () => {
  const snap = snapshotFromFixture(fx);

  it('reads match info', () => {
    expect(snap.format).toBe('T20');
    expect(snap.state).toBe('POST');
    expect(snap.teams.map((t) => t.abbr)).toEqual(['DV', 'SW']);
    expect(snap.recentBalls).toHaveLength(20);
  });

  it('normalises a boundary with wagon-wheel data', () => {
    const last = snap.recentBalls[0];
    expect(last.overLabel).toBe('19.6');
    expect(last.isFour).toBe(true);
    expect(last.runs).toBe(4);
    expect(last.direction.confidence).toBe('high');
    expect(last.direction.raw).toEqual({ wagonX: 328, wagonY: 263, wagonZone: 3 });
    expect(last.direction.position).toBe('cover');
    expect(last.delivery.shot).toBe('SLOG_SHOT');
  });

  it('normalises a caught wicket', () => {
    const w = snap.recentBalls.find((b) => b.overLabel === '17.3')!;
    expect(w.wicket).toMatchObject({ kind: 'caught', fielder: 'Hetmyer', outPlayerId: '52319' });
    expect(w.direction.position).toBe('long-on');
  });

  it('marks balls without wagon data as lower confidence', () => {
    const b = snap.recentBalls.find((x) => x.overLabel === '19.2')!;
    expect(b.direction.raw).toBeNull();
    expect(b.direction.confidence).not.toBe('high');
  });
});

describe('extractNextData', () => {
  it('reads the embedded JSON from page HTML', () => {
    const html = `<html><script id="__NEXT_DATA__" type="application/json">${JSON.stringify({
      props: { appPageProps: { data: { match: { objectId: 1, series: { objectId: 2 }, format: 'ODI', state: 'LIVE', teams: [] }, content: { recentBallCommentary: { ballComments: [] } } } } },
    })}</script></html>`;
    const snap = snapshotFromNextData(extractNextData(html));
    expect(snap.ref).toEqual({ source: 'cricinfo', matchId: '1', seriesId: '2' });
    expect(snap.state).toBe('LIVE');
  });

  it('throws a clear error when the data is missing', () => {
    expect(() => extractNextData('<html></html>')).toThrow(/__NEXT_DATA__/);
  });
});

describe('directionFromText', () => {
  it('mirrors for left-handers', () => {
    expect(directionFromText('driven through cover')!.angleDeg).toBe(70);
    expect(directionFromText('driven through cover', true)!.angleDeg).toBe(-70);
  });
  it('detects lofted shots', () => {
    expect(directionFromText('lofted over long-on')!.airborne).toBe(true);
  });
});
