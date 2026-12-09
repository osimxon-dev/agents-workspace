// Idle workers go on a break. Pure: no canvas, no clock of its own, and no Math.random (the random source is injected).
// The only input is the real AgentStatus (through behavior.ts placeFor); nothing here invents a status.
import { placeFor } from './behavior.js';
import {
  routeLength,
  routeSpotToExit,
  routeToSpot,
  walkAlong,
  type Dir,
  type Layout,
  type Pt,
  type Spot,
} from './layout.js';
import { hash } from './people.js';

/** Idle this long at the desk before heading out for a break. */
export const BREAK_AFTER_MS = 6000;
/** Walking speed, logical pixels per second. */
export const WALK_SPEED = 60;

/** A small seeded random source (mulberry32). Same seed, same sequence. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Seat {
  id: string;
  slot: number;
  status: Parameters<typeof placeFor>[0];
  /** Seated at the desk and not walking in or out. Guests and newcomers are never ready. */
  ready: boolean;
  /** The session ended: the state is frozen so the scene can walk the worker out of the room they are in. */
  leaving?: boolean;
}

export interface Away {
  /** Index into Layout.spots. */
  spot: number;
  x: number;
  y: number;
  dir: Dir;
  sit: boolean;
  /** Walking (out or back) rather than standing at the spot. */
  moving: boolean;
  frame: number;
}

type Phase = 'out' | 'there' | 'back';
interface State {
  idleSince: number | null;
  phase: Phase | null;
  spot: number;
  last: number;
  t0: number;
  /** Distance already walked along the route when the current phase began (for turning round mid-walk). */
  from: number;
}

export interface BreakOptions {
  idleMs?: number;
  /** Random source in [0,1). Defaults to a seeded one, so a run is repeatable. */
  rng?: () => number;
  /** False (reduced motion): arrive at once, no walking. */
  walk?: boolean;
}

export class Breaks {
  private st = new Map<string, State>();
  private idleMs: number;
  private rng: () => number;
  private walk: boolean;
  constructor(o: BreakOptions = {}) {
    this.idleMs = o.idleMs ?? BREAK_AFTER_MS;
    this.rng = o.rng ?? seeded(0x0ff1ce);
    this.walk = o.walk ?? true;
  }

  setWalk(walk: boolean): void {
    this.walk = walk;
  }

  private occupied(except: string): Set<number> {
    const s = new Set<number>();
    for (const [id, st] of this.st) if (id !== except && st.phase !== null) s.add(st.spot);
    return s;
  }

  /** Picks the next spot: not taken by anybody else and not the one this worker used last time. */
  pick(id: string, spots: readonly Spot[]): number | null {
    const st = this.st.get(id);
    const taken = this.occupied(id);
    let free = spots.map((_, i) => i).filter((i) => !taken.has(i));
    const fresh = free.filter((i) => i !== st?.last);
    if (fresh.length > 0) free = fresh;
    if (free.length === 0) return null;
    return free[Math.min(free.length - 1, Math.floor(this.rng() * free.length))]!;
  }

  private len(L: Layout, slot: number, spot: number): number {
    const s = L.slots[slot];
    const sp = L.spots[spot];
    return s && sp ? routeLength(routeToSpot(L, s, sp)) : 0;
  }

  /** Advances the state of every worker to `now`. Call once per frame, before reading `placement`. */
  update(L: Layout, seats: readonly Seat[], now: number): void {
    const live = new Set(seats.map((s) => s.id));
    for (const id of [...this.st.keys()]) if (!live.has(id)) this.st.delete(id);
    for (const seat of seats) {
      if (seat.leaving) continue;
      let st = this.st.get(seat.id);
      if (!st) {
        st = { idleSince: null, phase: null, spot: 0, last: -1, t0: 0, from: 0 };
        this.st.set(seat.id, st);
      }
      const wantsOut = seat.ready && placeFor(seat.status) === 'break';
      if (!wantsOut) {
        st.idleSince = null;
        if (st.phase === 'out' || st.phase === 'there') {
          const len = this.len(L, seat.slot, st.spot);
          const walked = st.phase === 'there' ? len : Math.min(len, ((now - st.t0) / 1000) * WALK_SPEED + st.from);
          // Not ready (new task, or walking out): go home. A worker that is leaving the office is drawn by the scene.
          st.phase = 'back';
          st.t0 = now;
          st.from = len - walked;
          if (!this.walk) st.from = len;
        }
      } else {
        st.idleSince ??= now;
        if (st.phase === null && now - st.idleSince >= this.idleMs) {
          const spot = this.pick(seat.id, L.spots);
          if (spot !== null) {
            st.spot = spot;
            st.last = spot;
            st.phase = 'out';
            st.t0 = now;
            st.from = 0;
          }
        }
      }
      if (st.phase === 'out') {
        const len = this.len(L, seat.slot, st.spot);
        if (!this.walk || ((now - st.t0) / 1000) * WALK_SPEED + st.from >= len) st.phase = 'there';
      } else if (st.phase === 'back') {
        const len = this.len(L, seat.slot, st.spot);
        if (!this.walk || ((now - st.t0) / 1000) * WALK_SPEED + st.from >= len) st.phase = null;
      }
    }
  }

  /** Where the worker is now when away from the desk, or null when at the desk. */
  placement(id: string, L: Layout, slot: number, now: number): Away | null {
    const st = this.st.get(id);
    const s = L.slots[slot];
    if (!st || st.phase === null || !s) return null;
    const spot = L.spots[st.spot];
    if (!spot) return null;
    if (st.phase === 'there')
      return { spot: st.spot, x: spot.x, y: spot.y, dir: spot.dir, sit: spot.sit, moving: false, frame: 0 };
    const out = routeToSpot(L, s, spot);
    const route = st.phase === 'out' ? out : [...out].reverse();
    const dist = ((now - st.t0) / 1000) * WALK_SPEED + st.from;
    const w = walkAlong(route, dist);
    return { spot: st.spot, x: w.x, y: w.y, dir: w.dir, sit: false, moving: !w.done, frame: Math.floor(dist / 3) };
  }

  /** The spot a worker is at or heading for (used to let them leave through the room's door). */
  spotOf(id: string): number | null {
    const st = this.st.get(id);
    return st && st.phase !== null ? st.spot : null;
  }

  /** The route a worker takes when the session ends while on a break: out of the room, down the corridor, through the door. */
  exitRoute(id: string, L: Layout): Pt[] | null {
    const i = this.spotOf(id);
    const spot = i === null ? undefined : L.spots[i];
    return spot ? routeSpotToExit(L, spot) : null;
  }

  /** How many workers are in each room right now (arrived only). */
  inRoom(L: Layout): Map<string, string[]> {
    const m = new Map<string, string[]>();
    for (const [id, st] of this.st) {
      if (st.phase !== 'there') continue;
      const room = L.spots[st.spot]?.room;
      if (room) m.set(room, [...(m.get(room) ?? []), id]);
    }
    return m;
  }

  /** A stable number for an id, so talking turns do not depend on map order. */
  static turn(id: string): number {
    return hash(id) % 2;
  }
}
