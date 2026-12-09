// The limit gauges (coffee mugs in the top bar): level per percent left, filled rows, what each mug shows, demo states.
import { afterEach, describe, expect, it } from 'vitest';
import { DICTS, getLocale, setLocale } from '../src/renderer/i18n';
import {
  LEVEL_MARK,
  LIMIT_CRITICAL_PCT,
  LIMIT_LOW_PCT,
  MUG_CELLS,
  limitLevel,
  limitMeters,
  mugCells,
} from '../src/renderer/agents/limits';
import { demoLimits } from '../src/renderer/ipc/demoBridge';

const before = getLocale();
afterEach(() => setLocale(before));
const now = new Date(2026, 11, 9, 10, 0, 0);

describe('limitLevel: boundaries', () => {
  it.each([
    [0, 'critical'],
    [10, 'critical'],
    [10.5, 'low'],
    [25, 'low'],
    [26, 'ok'],
    [50, 'ok'],
    [100, 'ok'],
  ] as const)('%s%% left is %s', (pct, level) => {
    expect(limitLevel(pct)).toBe(level);
  });

  it('null, undefined and broken numbers are unknown, never a guess', () => {
    expect(limitLevel(null)).toBe('unknown');
    expect(limitLevel(undefined)).toBe('unknown');
    expect(limitLevel(Number.NaN)).toBe('unknown');
    expect(limitLevel(Number.POSITIVE_INFINITY)).toBe('unknown');
  });

  it('thresholds are the documented ones', () => {
    expect([LIMIT_CRITICAL_PCT, LIMIT_LOW_PCT]).toEqual([10, 25]);
  });

  it('every level has its own mark, so colour is not the only sign', () => {
    expect(new Set(Object.values(LEVEL_MARK)).size).toBe(4);
  });
});

describe('mugCells', () => {
  it.each([
    [0, 0],
    [1, 1],
    [10, 1],
    [25, 2],
    [50, 4],
    [99, MUG_CELLS],
    [100, MUG_CELLS],
    [150, MUG_CELLS],
    [-5, 0],
  ])('%s%% fills %s rows', (pct, cells) => {
    expect(mugCells(pct)).toBe(cells);
  });
  it('unknown is an empty mug', () => {
    expect(mugCells(null)).toBe(0);
    expect(mugCells(undefined)).toBe(0);
  });
});

describe('limitMeters', () => {
  it('two windows: both mugs, rounded, with reset time and the "no guessing" note in the tooltip', () => {
    setLocale('en');
    const m = limitMeters(
      { fiveHour: { leftPct: 76.6, resetsAt: new Date(2026, 11, 9, 12, 30).toISOString() }, weekly: { leftPct: 8 } },
      8,
      now,
    );
    expect(m.map((x) => [x.id, x.pct, x.level, x.cells])).toEqual([
      ['fiveHour', 77, 'ok', 7],
      ['weekly', 8, 'critical', 1],
    ]);
    expect(m[0]!.tip).toBe('5 h: 77% left (plenty).\nResets: 12:30.\nAs reported by Claude. No number is guessed.');
    expect(m[1]!.tip).toContain('Claude did not report when it resets.');
    expect(m[1]!.levelText).toBe('very low');
  });

  it('a window Claude did not report is an unknown mug with the unknown hint', () => {
    setLocale('en');
    const m = limitMeters({ fiveHour: { leftPct: 20 } }, 20, now);
    expect(m.map((x) => [x.id, x.pct, x.level])).toEqual([
      ['fiveHour', 20, 'low'],
      ['weekly', undefined, 'unknown'],
    ]);
    expect(m[1]!.tip).toBe(`Week: unknown.\n${DICTS.en['limit.hintUnknown']}`);
  });

  it('only the older single number: one mug', () => {
    setLocale('en');
    const m = limitMeters(undefined, 62, now);
    expect(m).toHaveLength(1);
    expect(m[0]).toMatchObject({ id: 'any', pct: 62, level: 'ok', name: 'Limit' });
  });

  it('nothing reported: both mugs unknown, hintUnknown kept', () => {
    setLocale('en');
    const m = limitMeters(undefined, undefined, now);
    expect(m.map((x) => x.level)).toEqual(['unknown', 'unknown']);
    expect(m.every((x) => x.pct === undefined && x.cells === 0)).toBe(true);
    expect(m[0]!.tip).toContain(DICTS.en['limit.hintUnknown']);
  });

  it('uz and ru words', () => {
    setLocale('uz');
    expect(limitMeters({ weekly: { leftPct: 25 } }, 25, now)[1]).toMatchObject({ name: 'Hafta', levelText: 'kam' });
    setLocale('ru');
    expect(limitMeters(undefined, undefined, now)[0]).toMatchObject({ name: '5 ч', levelText: 'неизвестно' });
  });
});

describe('demo ?limit=<5h>,<week>', () => {
  it('parses both, one, or none', () => {
    const both = demoLimits('20,8');
    expect(both.limitLeftPct).toBe(8);
    expect(both.limits?.fiveHour?.leftPct).toBe(20);
    expect(both.limits?.weekly?.leftPct).toBe(8);
    expect(demoLimits('-,40')).toMatchObject({ limitLeftPct: 40, limits: { weekly: { leftPct: 40 } } });
    expect(demoLimits('-,40').limits?.fiveHour).toBeUndefined();
    expect(demoLimits('')).toEqual({});
    expect(demoLimits('x,200')).toEqual({});
  });
});
