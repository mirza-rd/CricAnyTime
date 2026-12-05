import { describe, expect, it } from 'vitest';
import { breakReason, matchListFromNextData, sortMatches, BANGLADESH_TEAM_ID } from '../src/matchList';

const m = (id: number, state: string, teams: [number, string][], extra: object = {}) => ({
  objectId: id,
  series: { objectId: 1, longName: 'Series' },
  title: 'Match',
  format: 'ODI',
  state,
  statusText: '',
  coverage: 'Y',
  internationalClassId: 2,
  teams: teams.map(([tid, abbr]) => ({ team: { objectId: tid, abbreviation: abbr, name: abbr, primaryColor: '#000' } })),
  ...extra,
});

describe('matchListFromNextData', () => {
  it('reads the live scores list', () => {
    const nd = { props: { appPageProps: { data: { content: { matches: [m(1, 'LIVE', [[3, 'SA'], [25, 'BAN']])] } } } } };
    const [s] = matchListFromNextData(nd);
    expect(s).toMatchObject({ matchId: '1', seriesId: '1', state: 'LIVE', format: 'ODI', international: true, fullCoverage: true });
    expect(s.teams[1]).toMatchObject({ id: '25', abbr: 'BAN', color: '#000' });
  });

  it('flattens grouped schedule lists', () => {
    const nd = { props: { appPageProps: { data: { content: { matches: { upcoming: [m(2, 'PRE', [])], done: [[m(3, 'POST', [])]] } } } } } };
    expect(matchListFromNextData(nd).map((x) => x.matchId)).toEqual(['2', '3']);
  });
});

describe('sortMatches', () => {
  it('puts live first and Bangladesh on top', () => {
    const nd = {
      props: { appPageProps: { data: { content: { matches: [
        m(1, 'PRE', [[25, 'BAN']]),
        m(2, 'LIVE', [[6, 'IND'], [7, 'PAK']]),
        m(3, 'LIVE', [[3, 'SA'], [25, 'BAN']]),
        m(4, 'POST', [[25, 'BAN']]),
      ] } } } },
    };
    expect(sortMatches(matchListFromNextData(nd), [BANGLADESH_TEAM_ID]).map((x) => x.matchId)).toEqual(['3', '2', '1', '4']);
  });
});

describe('breakReason', () => {
  it('spots breaks only in live matches', () => {
    expect(breakReason('LIVE', 'Lunch - Day 2')).toBe('Lunch');
    expect(breakReason('LIVE', 'Innings break: BAN need 280')).toBe('Innings break');
    expect(breakReason('LIVE', 'BAN need 40 runs in 30 balls')).toBeNull();
    expect(breakReason('POST', 'Stumps')).toBeNull();
  });
});
