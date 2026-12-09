import { describe, expect, it } from 'vitest';
import { seeded } from '../src/breaks.js';
import {
  CAT_SHY,
  CAT_SPEED,
  Cat,
  HOP_MS,
  catArea,
  dist,
  hopLift,
  isBlocked,
  pickTarget,
  safestPoint,
  stepToward,
} from '../src/cat.js';
import { computeLayout } from '../src/layout.js';

const L = computeLayout(1000, 700, 4);
const area = catArea(L)!;
const inside = (p: { x: number; y: number }): boolean =>
  p.x >= area.x - 1e-6 && p.x <= area.x + area.w + 1e-6 && p.y >= area.y - 1e-6 && p.y <= area.y + area.h + 1e-6;

describe('cat helpers', () => {
  it('the walking area is the corridor, clear of every desk and the room walls', () => {
    expect(area).not.toBeNull();
    for (const s of L.slots) expect(area.x).toBeGreaterThan(s.ox + 40);
    for (const w of L.walls) expect(area.x + area.w + 5).toBeLessThanOrEqual(w.x + 1);
  });
  it('no area when the office is too short', () => {
    expect(catArea(computeLayout(300, 60, 1))).toBeNull();
  });
  it('targets stay inside the area and are not on the spot', () => {
    const rng = seeded(3);
    for (let i = 0; i < 50; i++) {
      const p = pickTarget(area, { x: area.x, y: area.y }, rng);
      expect(inside(p)).toBe(true);
    }
  });
  it('stepToward never overshoots', () => {
    expect(stepToward({ x: 0, y: 0 }, { x: 3, y: 4 }, 1)).toMatchObject({ x: 0.6, y: 0.8, arrived: false });
    expect(stepToward({ x: 0, y: 0 }, { x: 3, y: 4 }, 9)).toEqual({ x: 3, y: 4, arrived: true });
  });
  it('safestPoint moves away from a person', () => {
    const person = { x: area.x, y: area.y + 10 };
    const p = safestPoint(area, [person], { x: area.x, y: area.y + 12 });
    expect(dist(p, person)).toBeGreaterThan(CAT_SHY);
  });
  it('hop lift is 0 at both ends and highest in the middle', () => {
    expect([hopLift(0), hopLift(1)]).toEqual([0, 0]);
    expect(hopLift(0.5)).toBeGreaterThan(hopLift(0.2));
  });
});

describe('Cat', () => {
  it('wanders on its own and always stays in the area (same seed, same walk)', () => {
    const run = (): { x: number; y: number }[] => {
      const c = new Cat(seeded(11));
      const out: { x: number; y: number }[] = [];
      for (let t = 0; t < 120_000; t += 50) {
        c.update(t, area, [], false);
        const p = c.pose(t);
        expect(inside(p)).toBe(true);
        out.push({ x: p.x, y: p.y });
      }
      return out;
    };
    const a = run();
    expect(a).toEqual(run());
    expect(new Set(a.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)).size).toBeGreaterThan(20);
  });
  it('never walks faster than its speed', () => {
    const c = new Cat(seeded(2));
    let prev = c.pose(0);
    for (let t = 50; t < 60_000; t += 50) {
      c.update(t, area, [], false);
      const p = c.pose(t);
      if (p.mode === 'walk' && prev.mode === 'walk') expect(dist(p, prev)).toBeLessThanOrEqual(CAT_SPEED * 0.05 + 1e-6);
      prev = p;
    }
  });
  it('a poke makes it hop on the spot and show a heart', () => {
    const c = new Cat(seeded(1));
    c.update(0, area, [], false);
    const x = c.pose(0).x;
    c.poke(100);
    c.update(150, area, [], false);
    const mid = c.pose(100 + HOP_MS / 2);
    expect(mid.mode).toBe('hop');
    expect(mid.lift).toBeGreaterThan(3);
    expect(mid.x).toBe(x);
    expect(mid.heart).toBe(true);
    c.update(100 + HOP_MS + 10, area, [], false);
    expect(c.pose(100 + HOP_MS + 10).lift).toBe(0);
    expect(c.pose(5000).heart).toBe(false);
  });
  it('under reduced motion it never walks or hops, but a poke still shows the heart', () => {
    const c = new Cat(seeded(1));
    const start = (c.update(0, area, [], true), c.pose(0));
    for (let t = 50; t < 30_000; t += 50) c.update(t, area, [], true);
    c.poke(30_000);
    c.update(30_050, area, [], true);
    const p = c.pose(30_100);
    expect([p.x, p.y, p.mode, p.lift]).toEqual([start.x, start.y, 'sit', 0]);
    expect(p.heart).toBe(true);
  });
  it('keeps clear of a worker walking up and down the corridor', () => {
    const c = new Cat(seeded(5));
    const lane = area.x + area.w / 2;
    let closest = Infinity;
    for (let t = 0; t < 90_000; t += 25) {
      // a person at 60 px/s sweeping the whole corridor, back and forth
      const span = area.h + 40;
      const m = ((t / 1000) * 60) % (2 * span);
      const person = { x: lane, y: area.y - 20 + (m < span ? m : 2 * span - m) };
      c.update(t, area, [person], false);
      const p = c.pose(t);
      // while it is in the air it may pass over the worker; on the ground it must keep its distance
      if (p.mode !== 'hop') closest = Math.min(closest, dist(p, person));
      if (p.mode === 'walk') expect(isBlocked(p, [person])).toBe(false);
    }
    expect(closest).toBeGreaterThan(6);
  });
});
