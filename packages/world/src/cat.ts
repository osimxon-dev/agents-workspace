// The office cat: wanders the corridor, hops when poked, and keeps away from people. Pure state: no canvas, no clock
// of its own, no Math.random (the random source is injected), so the path can be tested.
import { DESK_W, WALL_H, type Dir, type Layout, type Pt, type Zone } from './layout.js';
import { seeded } from './breaks.js';

export const CAT_W = 11;
export const CAT_H = 9;
/** Walking speed, logical pixels per second (slower than a person). */
export const CAT_SPEED = 13;
/** A person closer than this makes the cat stop or hop away. */
export const CAT_SHY = 14;
export const HOP_MS = 520;
export const HOP_H = 7;
export const HEART_MS = 1800;

export type CatMode = 'sit' | 'walk' | 'hop';

export interface CatPose {
  x: number;
  y: number;
  /** Height above the floor while hopping. */
  lift: number;
  mode: CatMode;
  dir: Dir;
  /** Walk animation frame, 0 or 1. */
  frame: number;
  /** A heart shows above the cat after a poke. */
  heart: boolean;
}

export const dist = (a: Pt, b: Pt): number => Math.hypot(a.x - b.x, a.y - b.y);

/** Where the cat may stand (its feet): the corridor between the desks and the room walls. Null when it does not fit. */
export function catArea(L: Layout): Zone | null {
  let right = 0;
  for (const s of L.slots) right = Math.max(right, s.ox + DESK_W);
  const x0 = Math.max(right + CAT_W / 2 + 1, L.lane - 22);
  const x1 = Math.max(x0, L.lane + 3 - CAT_W / 2);
  const y0 = WALL_H + 16;
  const y1 = L.lh - 16;
  if (y1 - y0 < 24 || L.lw < x1) return null;
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

export const isBlocked = (p: Pt, people: readonly Pt[], r = CAT_SHY): boolean => people.some((q) => dist(p, q) < r);

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** A random spot in the area, at least 20 px away from `from` when the area is tall enough. */
export function pickTarget(a: Zone, from: Pt, rng: () => number): Pt {
  const minStep = Math.min(20, a.h * 0.4);
  let p = { x: a.x + rng() * a.w, y: a.y + rng() * a.h };
  for (let i = 0; i < 5 && dist(p, from) < minStep; i++) p = { x: a.x + rng() * a.w, y: a.y + rng() * a.h };
  return p;
}

/** The sampled point of the area that is farthest from every person (ties go to the one nearest `from`). */
export function safestPoint(a: Zone, people: readonly Pt[], from: Pt): Pt {
  let best = from;
  let bestScore = -1;
  for (let i = 0; i <= 10; i++) {
    for (const fx of [0, 1]) {
      const p = { x: a.x + a.w * fx, y: a.y + (a.h * i) / 10 };
      const near = people.length ? Math.min(...people.map((q) => dist(p, q))) : 99;
      const score = Math.min(near, 60) - dist(p, from) / 1000;
      if (score > bestScore) {
        bestScore = score;
        best = p;
      }
    }
  }
  return best;
}

export function stepToward(from: Pt, to: Pt, d: number): Pt & { arrived: boolean } {
  const len = dist(from, to);
  if (len <= d) return { x: to.x, y: to.y, arrived: true };
  return { x: from.x + ((to.x - from.x) * d) / len, y: from.y + ((to.y - from.y) * d) / len, arrived: false };
}

export const dirOf = (from: Pt, to: Pt, keep: Dir): Dir =>
  to.x < from.x - 0.4 ? 'W' : to.x > from.x + 0.4 ? 'E' : keep;

/** Height of a hop at progress 0..1 (a parabola: 0 at both ends). */
export const hopLift = (f: number): number => HOP_H * 4 * clamp(f, 0, 1) * (1 - clamp(f, 0, 1));

export class Cat {
  private x = 0;
  private y = 0;
  private dir: Dir = 'E';
  private mode: CatMode = 'sit';
  private placed = false;
  private last = 0;
  private until = 0;
  private target: Pt | null = null;
  private from: Pt = { x: 0, y: 0 };
  private to: Pt = { x: 0, y: 0 };
  private hopAt = 0;
  private heartAt = -HEART_MS;
  private walked = 0;
  private still = false;

  constructor(private readonly rng: () => number = seeded(7)) {}

  private rest(now: number): number {
    return now + 2500 + this.rng() * 5000;
  }

  private hop(now: number, to: Pt): void {
    this.mode = 'hop';
    this.from = { x: this.x, y: this.y };
    this.to = to;
    this.hopAt = now;
    this.dir = dirOf(this.from, to, this.dir);
  }

  /** Moves the cat to `now`. `people` are the feet of everyone walking about; `still` is reduced motion. */
  update(now: number, area: Zone | null, people: readonly Pt[], still: boolean): void {
    this.still = still;
    if (!area) {
      this.placed = false;
      return;
    }
    const dt = clamp((now - this.last) / 1000, 0, 0.1);
    this.last = now;
    if (!this.placed) {
      this.x = area.x + area.w / 2;
      this.y = area.y + area.h * 0.75;
      this.mode = 'sit';
      this.until = this.rest(now);
      this.placed = true;
    }
    this.x = clamp(this.x, area.x, area.x + area.w);
    this.y = clamp(this.y, area.y, area.y + area.h);
    const here = { x: this.x, y: this.y };
    if (still) {
      // No walking and no hopping: if someone steps next to the cat, it simply sits somewhere else.
      this.mode = 'sit';
      if (isBlocked(here, people)) {
        const p = safestPoint(area, people, here);
        this.x = p.x;
        this.y = p.y;
      }
      return;
    }
    if (this.mode === 'hop') {
      if (now - this.hopAt >= HOP_MS) {
        this.x = this.to.x;
        this.y = this.to.y;
        this.mode = 'sit';
        this.until = this.rest(now);
      }
      return;
    }
    if (isBlocked(here, people)) {
      const p = safestPoint(area, people, here);
      if (dist(p, here) > 1) this.hop(now, p);
      return;
    }
    if (this.mode === 'sit' && now >= this.until) {
      this.target = pickTarget(area, here, this.rng);
      this.mode = 'walk';
    }
    if (this.mode === 'walk' && this.target) {
      const next = stepToward(here, this.target, CAT_SPEED * dt);
      if (isBlocked(next, people)) {
        this.mode = 'sit';
        this.until = now + 700;
        return;
      }
      this.dir = dirOf(here, next, this.dir);
      this.walked += dist(here, next);
      this.x = next.x;
      this.y = next.y;
      if (next.arrived) {
        this.mode = 'sit';
        this.target = null;
        this.until = this.rest(now);
      }
    }
  }

  /** A click on the cat: it hops on the spot and a heart shows. Under reduced motion only the heart shows. */
  poke(now: number): void {
    this.heartAt = now;
    if (!this.still && this.placed && this.mode !== 'hop') this.hop(now, { x: this.x, y: this.y });
  }

  /** Is the point (in logical pixels) on the cat? */
  contains(lx: number, ly: number): boolean {
    if (!this.placed) return false;
    return lx >= this.x - CAT_W / 2 - 1 && lx <= this.x + CAT_W / 2 + 1 && ly >= this.y - CAT_H - 2 && ly <= this.y + 2;
  }

  pose(now: number): CatPose {
    let { x, y } = this;
    let lift = 0;
    if (this.mode === 'hop') {
      const f = clamp((now - this.hopAt) / HOP_MS, 0, 1);
      x = this.from.x + (this.to.x - this.from.x) * f;
      y = this.from.y + (this.to.y - this.from.y) * f;
      lift = hopLift(f);
    }
    return {
      x,
      y,
      lift,
      mode: this.mode,
      dir: this.dir,
      frame: Math.floor(this.walked / 3) % 2,
      heart: now - this.heartAt < HEART_MS && now >= this.heartAt,
    };
  }
}
