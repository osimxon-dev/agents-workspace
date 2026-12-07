import { describe, expect, it } from 'vitest';
import {
  CELL_H,
  CELL_W,
  DESK_W,
  MARGIN,
  MIN_ROWS,
  WALL_H,
  assignSlots,
  computeLayout,
  routeLength,
  routeTo,
  walkAlong,
} from '../src/layout.js';

describe('computeLayout', () => {
  it('handles HiDPI dpr scaling and preserves minimum integer scale k >= 1', () => {
    const lo = computeLayout(600, 400, 4, 1);
    const hi = computeLayout(600, 400, 4, 2);
    expect(hi.k).toBeGreaterThanOrEqual(lo.k);
    expect(hi.dpr).toBe(2);
    expect(lo.k).toBeGreaterThanOrEqual(1);
    expect(Number.isInteger(lo.k)).toBe(true);
    expect(Number.isInteger(hi.k)).toBe(true);
  });

  it('creates a reading band only when vertical space below rows is >= 44 logical px', () => {
    const tall = computeLayout(400, 800, 2);
    expect(tall.band).not.toBeNull();
    expect(tall.band!.h).toBeGreaterThanOrEqual(44);
    expect(tall.band!.x).toBe(MARGIN);

    const tight = computeLayout(1440, 900, 2);
    expect(tight.band).toBeNull();
  });

  it('respects geometry constants for slot sizing and falls back gracefully on tiny canvases', () => {
    const tiny = computeLayout(50, 50, 1);
    expect(tiny.k).toBe(1);
    expect(tiny.rows).toBeGreaterThanOrEqual(MIN_ROWS);
    expect(tiny.cols).toBe(1);
    expect(tiny.slots[0]!.w).toBeGreaterThanOrEqual(CELL_W);
    expect(tiny.slots[0]!.h).toBeGreaterThanOrEqual(CELL_H);
    expect(tiny.slots[0]!.y).toBe(WALL_H + 2);
    expect(DESK_W).toBeLessThanOrEqual(CELL_W);
  });
});

describe('assignSlots', () => {
  it('deduplicates conflicting previous slot assignments and preserves order', () => {
    const prev = new Map([
      ['a', 2],
      ['b', 2],
      ['c', 0],
    ]);
    const next = assignSlots(prev, ['a', 'b', 'c', 'd']);
    expect(next.get('a')).toBe(2);
    expect(next.get('c')).toBe(0);
    expect(next.get('b')).toBe(1);
    expect(next.get('d')).toBe(3);
  });

  it('returns empty map for empty id list', () => {
    expect(assignSlots(new Map([['a', 0]]), []).size).toBe(0);
  });
});

describe('routeTo, routeLength, and walkAlong', () => {
  it('computes exact Manhattan route length and clamps dist <= 0 and >= length', () => {
    const L = computeLayout(1280, 800, 4);
    const slot = L.slots[0]!;
    const route = routeTo(L, slot);
    const len = routeLength(route);
    expect(len).toBeGreaterThan(0);

    const start = walkAlong(route, -10);
    expect(start).toEqual({ x: L.door.x, y: L.door.y, dir: 'N', done: false });

    const mid = walkAlong(route, 5);
    expect(mid.x).toBe(L.door.x);
    expect(mid.y).toBe(L.door.y - 5);
    expect(mid.dir).toBe('N');
    expect(mid.done).toBe(false);

    const end = walkAlong(route, len + 100);
    expect(end).toEqual({ x: slot.seatX, y: slot.seatY, dir: 'N', done: true });
  });

  it('reports cardinal directions along synthetic horizontal and vertical segments', () => {
    const path = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
      { x: 0, y: 10 },
    ];
    expect(routeLength(path)).toBe(30);
    expect(walkAlong(path, 5)).toEqual({ x: 5, y: 0, dir: 'E', done: false });
    expect(walkAlong(path, 15)).toEqual({ x: 10, y: 5, dir: 'S', done: false });
    expect(walkAlong(path, 25)).toEqual({ x: 5, y: 10, dir: 'W', done: false });
    expect(walkAlong(path, 30)).toEqual({ x: 0, y: 10, dir: 'W', done: false });
    expect(walkAlong(path, 31)).toEqual({ x: 0, y: 10, dir: 'W', done: true });
  });
});
