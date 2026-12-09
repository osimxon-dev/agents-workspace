import { describe, expect, it } from 'vitest';
import {
  computeLayout,
  routeLength,
  routeSpotToExit,
  routeToSpot,
  walkAlong,
  type Layout,
  type Pt,
  type Zone,
} from '../src/layout.js';

const SIZES: [number, number, number][] = [
  [1440, 900, 3],
  [1440, 848, 6],
  [1280, 800, 4],
  [1100, 700, 3],
  [900, 600, 6],
  [375, 800, 3],
  [375, 640, 2],
];

const inside = (p: Pt, L: Layout): boolean => p.x >= 0 && p.y >= 0 && p.x <= L.lw && p.y <= L.lh;

/** True when the axis-aligned segment a-b touches the inside of rectangle r. */
function crosses(a: Pt, b: Pt, r: Zone): boolean {
  const x0 = Math.min(a.x, b.x),
    x1 = Math.max(a.x, b.x),
    y0 = Math.min(a.y, b.y),
    y1 = Math.max(a.y, b.y);
  return x1 >= r.x && x0 < r.x + r.w && y1 >= r.y && y0 < r.y + r.h;
}

describe('three rooms', () => {
  it.each(SIZES)('at %ix%i the kitchen and lounge sit in the common zone, one above the other', (w, h, n) => {
    const L = computeLayout(w, h, n);
    const { kitchen, lounge } = L.rooms;
    for (const r of [kitchen, lounge]) {
      expect(r.w).toBeGreaterThan(0);
      expect(r.h).toBeGreaterThan(20);
      expect(r.x).toBeGreaterThan(L.lane);
      expect(r.x + r.w).toBeLessThanOrEqual(L.lw);
      expect(r.y + r.h).toBeLessThanOrEqual(L.lh);
    }
    expect(kitchen.y + kitchen.h).toBeLessThanOrEqual(lounge.y);
    // the desks stay in the work room, left of the corridor
    expect(Math.max(...L.slots.map((s) => s.x + s.w))).toBeLessThan(L.lane);
  });

  it.each(SIZES)('at %ix%i every door, spot and prop is inside the canvas and in its own room', (w, h, n) => {
    const L = computeLayout(w, h, n);
    for (const d of Object.values(L.doors)) expect(inside(d, L)).toBe(true);
    expect(L.spots.length).toBeGreaterThanOrEqual(4);
    for (const s of L.spots) {
      const r = L.rooms[s.room];
      expect(inside(s, L)).toBe(true);
      expect(s.x).toBeGreaterThanOrEqual(r.x);
      expect(s.x).toBeLessThanOrEqual(r.x + r.w);
      expect(s.y).toBeGreaterThanOrEqual(r.y);
      expect(s.y).toBeLessThanOrEqual(r.y + r.h);
    }
    const kinds = new Set(L.spots.map((s) => s.room));
    expect(kinds).toEqual(new Set(['kitchen', 'lounge']));
    for (const p of Object.values(L.props)) expect(inside({ x: p.x + p.w, y: p.y + p.h }, L)).toBe(true);
  });

  it.each(SIZES)('at %ix%i the walls leave one door gap per room and routes only pass through the gaps', (w, h, n) => {
    const L = computeLayout(w, h, n);
    expect(L.walls.length).toBeGreaterThanOrEqual(4);
    for (const d of Object.values(L.doors)) expect(L.walls.some((r) => crosses(d, d, r))).toBe(false);
    for (const slot of L.slots) {
      for (const spot of L.spots) {
        for (const r of [routeToSpot(L, slot, spot), routeSpotToExit(L, spot)]) {
          for (let i = 1; i < r.length; i++) {
            const a = r[i - 1]!,
              b = r[i]!;
            expect(a.x === b.x || a.y === b.y).toBe(true); // axis-aligned: walkAlong measures Manhattan length
            for (const wall of L.walls) expect(crosses(a, b, wall), JSON.stringify({ a, b, wall })).toBe(false);
          }
          expect(walkAlong(r, routeLength(r) + 1).done).toBe(true);
        }
      }
    }
  });

  it('a route to a spot starts at the seat and ends on the spot', () => {
    const L = computeLayout(1440, 900, 3);
    const s = L.slots[0]!;
    const spot = L.spots[0]!;
    const r = routeToSpot(L, s, spot);
    expect(r[0]).toEqual({ x: s.seatX, y: s.seatY });
    expect(r[r.length - 1]).toEqual({ x: spot.x, y: spot.y });
    expect(routeSpotToExit(L, spot).at(-1)).toEqual(L.door);
  });

  it('does not throw on a tiny canvas', () => {
    expect(() => computeLayout(50, 50, 1)).not.toThrow();
  });
});
