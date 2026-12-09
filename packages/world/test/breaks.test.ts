import { describe, expect, it } from 'vitest';
import { agentStatus } from '@agentlounge/shared';
import { BREAK_AFTER_MS, Breaks, WALK_SPEED, seeded, type Seat } from '../src/breaks.js';
import { placeFor } from '../src/behavior.js';
import { computeLayout, routeLength, routeToSpot } from '../src/layout.js';

const L = computeLayout(1440, 900, 3);
const seat = (id: string, slot: number, status: Seat['status'], extra: Partial<Seat> = {}): Seat => ({
  id,
  slot,
  status,
  ready: true,
  ...extra,
});
const zero = (): number => 0;

describe('placeFor: the real status decides where a worker is', () => {
  it('only idle leaves the desk, and exited goes to the door', () => {
    for (const s of agentStatus.options) {
      const place = placeFor(s);
      expect(place, s).toBe(s === 'idle' ? 'break' : s === 'exited' ? 'door' : 'desk');
    }
    // working and waiting for the user (permission, question, error) all stay at the desk
    for (const s of [
      'thinking',
      'typing',
      'reading',
      'running',
      'waiting_permission',
      'waiting_input',
      'error',
    ] as const)
      expect(placeFor(s)).toBe('desk');
  });
});

describe('Breaks', () => {
  it('keeps an idle worker at the desk until the delay has passed, then sends them out', () => {
    const b = new Breaks({ rng: zero });
    b.update(L, [seat('a', 0, 'idle')], 1000);
    expect(b.placement('a', L, 0, 1000)).toBeNull();
    b.update(L, [seat('a', 0, 'idle')], 1000 + BREAK_AFTER_MS - 1);
    expect(b.placement('a', L, 0, 1000 + BREAK_AFTER_MS - 1)).toBeNull();
    const t = 1000 + BREAK_AFTER_MS;
    b.update(L, [seat('a', 0, 'idle')], t);
    const w = b.placement('a', L, 0, t)!;
    expect(w.moving).toBe(true);
    // it starts at the seat
    expect(w.x).toBe(L.slots[0]!.seatX);
  });

  it('walks along the route and arrives at the spot', () => {
    const b = new Breaks({ rng: zero });
    b.update(L, [seat('a', 0, 'idle')], 0);
    b.update(L, [seat('a', 0, 'idle')], BREAK_AFTER_MS);
    const away = b.placement('a', L, 0, BREAK_AFTER_MS)!;
    const spot = L.spots[away.spot]!;
    const len = routeLength(routeToSpot(L, L.slots[0]!, spot));
    const arrive = BREAK_AFTER_MS + (len / WALK_SPEED) * 1000 + 50;
    b.update(L, [seat('a', 0, 'idle')], arrive);
    const there = b.placement('a', L, 0, arrive)!;
    expect(there).toMatchObject({ x: spot.x, y: spot.y, moving: false, dir: spot.dir });
  });

  it('sends the worker back to the desk at the first non-idle status, then home is the desk again', () => {
    const b = new Breaks({ rng: zero });
    b.update(L, [seat('a', 0, 'idle')], 0);
    b.update(L, [seat('a', 0, 'idle')], BREAK_AFTER_MS);
    b.update(L, [seat('a', 0, 'idle')], BREAK_AFTER_MS + 60_000);
    expect(b.placement('a', L, 0, BREAK_AFTER_MS + 60_000)!.moving).toBe(false);
    for (const status of agentStatus.options.filter((s) => s !== 'idle' && s !== 'exited')) {
      const c = new Breaks({ rng: zero });
      c.update(L, [seat('a', 0, 'idle')], 0);
      c.update(L, [seat('a', 0, 'idle')], BREAK_AFTER_MS);
      c.update(L, [seat('a', 0, 'idle')], BREAK_AFTER_MS + 60_000);
      const t = BREAK_AFTER_MS + 61_000;
      c.update(L, [seat('a', 0, status)], t);
      const back = c.placement('a', L, 0, t)!;
      expect(back.moving, status).toBe(true); // walking back
      c.update(L, [seat('a', 0, status)], t + 60_000);
      expect(c.placement('a', L, 0, t + 60_000), status).toBeNull(); // at the desk
    }
  });

  it('a worker that is not idle never leaves the desk', () => {
    const b = new Breaks({ rng: zero });
    for (const s of agentStatus.options.filter((x) => x !== 'idle')) {
      b.update(L, [seat('a', 0, s)], 0);
      b.update(L, [seat('a', 0, s)], 10 * BREAK_AFTER_MS);
      expect(b.placement('a', L, 0, 10 * BREAK_AFTER_MS), s).toBeNull();
    }
  });

  it('never repeats the previous spot, even when the random source always returns 0', () => {
    const b = new Breaks({ rng: zero });
    const seq: number[] = [];
    let now = 0;
    for (let i = 0; i < 8; i++) {
      b.update(L, [seat('a', 0, 'idle')], now);
      now += BREAK_AFTER_MS;
      b.update(L, [seat('a', 0, 'idle')], now);
      seq.push(b.spotOf('a')!);
      now += 60_000; // arrives
      b.update(L, [seat('a', 0, 'idle')], now);
      now += 1000;
      b.update(L, [seat('a', 0, 'typing')], now); // new task
      now += 60_000; // home
      b.update(L, [seat('a', 0, 'typing')], now);
      b.update(L, [seat('a', 0, 'idle')], now);
    }
    expect(seq).toHaveLength(8);
    for (let i = 1; i < seq.length; i++) expect(seq[i]).not.toBe(seq[i - 1]);
  });

  it('is repeatable: the same seed gives the same choices', () => {
    const run = (seed: number): number[] => {
      const b = new Breaks({ rng: seeded(seed) });
      const out: number[] = [];
      for (let i = 0; i < 6; i++) {
        const id = `w${i}`;
        out.push(b.pick(id, L.spots)!);
      }
      return out;
    };
    expect(run(7)).toEqual(run(7));
    expect(run(7)).not.toEqual(run(8));
  });

  it('two workers never take the same spot', () => {
    const b = new Breaks({ rng: zero });
    const seats = [seat('a', 0, 'idle'), seat('b', 1, 'idle'), seat('c', 2, 'idle')];
    b.update(L, seats, 0);
    b.update(L, seats, BREAK_AFTER_MS);
    const spots = ['a', 'b', 'c'].map((id) => b.spotOf(id));
    expect(spots.every((s) => s !== null)).toBe(true);
    expect(new Set(spots).size).toBe(3);
  });

  it('stays home when every spot is taken', () => {
    const b = new Breaks({ rng: zero });
    const many = Array.from({ length: L.spots.length + 1 }, (_, i) => seat(`w${i}`, i % L.slots.length, 'idle'));
    b.update(L, many, 0);
    b.update(L, many, BREAK_AFTER_MS);
    const out = many.filter((m) => b.spotOf(m.id) !== null);
    expect(out).toHaveLength(L.spots.length);
    expect(new Set(out.map((m) => b.spotOf(m.id))).size).toBe(L.spots.length);
  });

  it('does not send a worker who is not ready (guest, still walking in, leaving)', () => {
    const b = new Breaks({ rng: zero });
    b.update(L, [seat('g', 0, 'idle', { ready: false })], 0);
    b.update(L, [seat('g', 0, 'idle', { ready: false })], 10 * BREAK_AFTER_MS);
    expect(b.placement('g', L, 0, 10 * BREAK_AFTER_MS)).toBeNull();
  });

  it('with reduced motion the worker is at the spot at once and back at the desk at once', () => {
    const b = new Breaks({ rng: zero, walk: false });
    b.update(L, [seat('a', 0, 'idle')], 0);
    b.update(L, [seat('a', 0, 'idle')], BREAK_AFTER_MS);
    expect(b.placement('a', L, 0, BREAK_AFTER_MS)!.moving).toBe(false);
    b.update(L, [seat('a', 0, 'running')], BREAK_AFTER_MS + 1);
    expect(b.placement('a', L, 0, BREAK_AFTER_MS + 1)).toBeNull();
  });

  it('a worker whose session ends on a break leaves through that room and its door', () => {
    const b = new Breaks({ rng: zero });
    b.update(L, [seat('a', 0, 'idle')], 0);
    b.update(L, [seat('a', 0, 'idle')], BREAK_AFTER_MS);
    b.update(L, [seat('a', 0, 'idle', { ready: false, leaving: true })], BREAK_AFTER_MS + 100);
    const r = b.exitRoute('a', L)!;
    expect(r[0]).toMatchObject({ x: L.spots[b.spotOf('a')!]!.x });
    expect(r.at(-1)).toEqual(L.door);
    // forgotten once the scene drops the worker
    b.update(L, [], BREAK_AFTER_MS + 5000);
    expect(b.exitRoute('a', L)).toBeNull();
  });

  it('counts who is in which room once they have arrived', () => {
    const b = new Breaks({ rng: zero });
    const seats = [seat('a', 0, 'idle'), seat('b', 1, 'idle')];
    b.update(L, seats, 0);
    b.update(L, seats, BREAK_AFTER_MS);
    expect(b.inRoom(L).size).toBe(0); // still walking
    b.update(L, seats, BREAK_AFTER_MS + 120_000);
    const rooms = b.inRoom(L);
    expect([...rooms.values()].flat().sort()).toEqual(['a', 'b']);
  });
});
