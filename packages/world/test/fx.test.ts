import { describe, expect, it } from 'vitest';
import { Effects, FX_MS, daylight } from '../src/fx.js';
import { SHIRTS, shirtFor } from '../src/tone.js';

describe('Effects', () => {
  it('plays a click effect for its length, then stops', () => {
    const f = new Effects();
    expect(f.age('coffee', 0)).toBeNull();
    f.poke('coffee', 100);
    expect(f.age('coffee', 600)).toBe(500);
    expect(f.age('coffee', 100 + FX_MS.coffee)).toBeNull();
  });
  it('the TV follows who is watching, and a click flips it', () => {
    const f = new Effects();
    expect(f.tvOn(false)).toBe(false);
    expect(f.tvOn(true)).toBe(true);
    f.poke('tv', 0, true); // on -> off
    expect(f.tvOn(true)).toBe(false);
    expect(f.tvOn(false)).toBe(false); // empty sofa forgets the click
    f.poke('tv', 1, false);
    expect(f.tvOn(false)).toBe(true);
  });
  it('celebration and alarm last a few seconds per worker', () => {
    const f = new Effects();
    f.celebrate('a', 0);
    f.alarm('b', 0);
    expect(f.celebrateAge('a', 1000)).toBe(1000);
    expect(f.celebrateAge('b', 1000)).toBeNull();
    expect(f.alarmAge('b', FX_MS.alarm)).toBeNull();
  });
});

describe('daylight and shirts', () => {
  it('is dark at night, bright at noon, and wraps around midnight', () => {
    expect(daylight(2)).toBe(0);
    expect(daylight(12)).toBe(1);
    expect(daylight(26)).toBe(daylight(2));
    expect(daylight(7)).toBeGreaterThan(0);
    expect(daylight(7)).toBeLessThan(1);
    expect(daylight(18.5)).toBeLessThan(daylight(16));
  });
  it('gives the same shirt for the same name, whatever the case', () => {
    expect(shirtFor('Ali')).toBe(shirtFor(' ali '));
    expect(SHIRTS).toContain(shirtFor('Vali'));
  });
});
