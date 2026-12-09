// Draws the whole office on a small logical canvas, then scales it up by an integer with no smoothing.
import { behaviorFor, monitorOn, type Bubble } from './behavior.js';
import { Breaks, type Seat } from './breaks.js';
import { Effects, clockHour, daylight } from './fx.js';
import { Cat, catArea } from './cat.js';
import { drawCat } from './catDraw.js';
import { drawRoomsFront } from './annex.js';
import { shirtFor } from './tone.js';
import { computeLayout, routeLength, routeTo, walkAlong, WALL_H, type Layout, type PropName } from './layout.js';
import { PAL } from './palette.js';
import { drawBand, drawFloor, drawLight, drawWall, drawZone, wallPlan, type BoardTask } from './room.js';
import { drawDesk } from './desk.js';
import { drawWalker, hash, lookFor, px, roleMark, type Ctx, type Look } from './people.js';
import { characterFor, drawSpriteWalker, Wardrobe, type AssetPack } from './sprites.js';
import type { Presence, Scene } from './scene.js';

export { SPRITE_KEYS, hash } from './people.js';
export type { BoardTask } from './room.js';

export interface DrawOptions {
  reducedMotion: boolean;
  selectedId?: string | null;
  font: string;
  tasks?: readonly BoardTask[];
  /** Decoded free art. Without it the office is drawn with code-drawn people and furniture only. */
  assets?: AssetPack | null;
  /** Darkness and light pools. On by default. */
  atmosphere?: boolean;
  /** Ids of guests: terminal sessions AgentLounge only shows. Drawn see-through, with an "external" mark. */
  guests?: ReadonlySet<string>;
  /** The word under a guest's name ("external" in the user's language). */
  guestLabel?: string;
  /** Hour of the day, 0..24 (fractions allowed). The windows and lamps follow it. Defaults to the computer's clock. */
  hour?: number;
}

/** How opaque a guest is (the desk stays solid; only the person is see-through). */
export const GUEST_ALPHA = 0.5;

/** The "external" mark: a 9x9 orange tag with an arrow pointing out (↗), drawn above the dark so it always shows. */
function drawGuestMark(c: Ctx, x: number, y: number): void {
  px(c, 'ink', x, y, 9, 9);
  px(c, 'orange', x + 1, y + 1, 7, 7);
  for (let i = 0; i < 4; i++) px(c, 'ink', x + 2 + i, y + 6 - i); // shaft
  px(c, 'ink', x + 4, y + 2, 3, 1); // head
  px(c, 'ink', x + 6, y + 2, 1, 3);
}

/** The worker's look: a body from the id, a shirt colour from the name. */
function lookOf(a: { id: string; name: string }): Look {
  return { ...lookFor(a.id), top: shirtFor(a.name) };
}

/** The clickable furniture under a CSS-pixel point (coffee machine, TV, radio), or null. */
export function propAt(L: Layout, x: number, y: number): PropName | null {
  const lx = (x * L.dpr) / L.k,
    ly = (y * L.dpr) / L.k;
  for (const name of ['coffee', 'tv', 'radio'] as const) {
    const r = L.props[name];
    if (lx >= r.x && lx <= r.x + r.w && ly >= r.y && ly <= r.y + r.h) return name;
  }
  return null;
}

export function layoutFor(scene: Scene, width: number, height: number, dpr = 1): Layout {
  return computeLayout(width, height, scene.maxSlot() + 1, dpr);
}

function drawBubble(c: Ctx, kind: Bubble, x: number, y: number, frame: number): void {
  if (!kind) return;
  const w = 15,
    h = 10;
  const col = kind === 'error' ? 'red' : kind === 'permission' || kind === 'question' ? 'yellow' : 'white';
  px(c, 'ink', x, y, w, h);
  px(c, 'paper', x + 1, y + 1, w - 2, h - 2);
  px(c, 'ink', x + 2, y + h, 2, 1);
  px(c, 'ink', x + 1, y + h + 1, 1, 1);
  const cx = x + 7,
    cy = y + 4;
  if (kind === 'think') {
    for (let i = 0; i < 3; i++) px(c, frame % 4 === i + 1 ? 'metal' : 'ink', cx - 4 + i * 4, cy + 1, 2, 2);
  } else if (kind === 'chat') {
    for (let i = 0; i < 3; i++) px(c, frame % 3 === i ? 'metal' : 'ink', cx - 4 + i * 4, cy + 1, 2, 2);
  } else if (kind === 'command') {
    px(c, 'ink', cx - 4, cy - 2, 1, 1);
    px(c, 'ink', cx - 3, cy - 1, 1, 1);
    px(c, 'ink', cx - 4, cy, 1, 1);
    px(c, 'ink', cx - 1, cy + 1, 4, 1);
  } else if (kind === 'permission') {
    px(c, 'ink', cx - 3, cy - 1, 6, 4);
    px(c, 'yellow', cx - 2, cy, 4, 2);
    px(c, 'ink', cx - 2, cy - 3, 4, 1);
    px(c, 'ink', cx - 2, cy - 3, 1, 3);
    px(c, 'ink', cx + 1, cy - 3, 1, 3);
  } else if (kind === 'question') {
    px(c, 'ink', cx - 2, cy - 3, 4, 1);
    px(c, 'ink', cx + 1, cy - 2, 1, 2);
    px(c, 'ink', cx - 1, cy, 2, 1);
    px(c, 'ink', cx - 1, cy + 2, 1, 1);
  } else {
    for (let i = -2; i <= 2; i++) {
      px(c, 'red', cx + i, cy + i);
      px(c, 'red', cx + i, cy - i);
    }
  }
  void col;
}

function drawSelect(c: Ctx, x: number, y: number, w: number, h: number): void {
  for (const [cx, cy, dx, dy] of [
    [x, y, 1, 1],
    [x + w - 1, y, -1, 1],
    [x, y + h - 1, 1, -1],
    [x + w - 1, y + h - 1, -1, -1],
  ] as const) {
    px(c, 'white', cx, cy, 4 * dx || 1, 1);
    px(c, 'white', cx, cy, 1, 4 * dy || 1);
    if (dx < 0) px(c, 'white', cx - 3, cy, 4, 1);
    if (dy < 0) px(c, 'white', cx, cy - 3, 1, 4);
  }
}

interface Glow {
  x: number;
  y: number;
  r: number;
  /** 0..1 how much darkness it removes. */ a: number;
  tint?: string;
}

export class OfficeRenderer {
  private off: HTMLCanvasElement | null = null;
  private dark: HTMLCanvasElement | null = null;
  private wardrobe = new Wardrobe();
  private walkGlows: Glow[] = [];
  /** Click effects and celebrations. The renderer only reads them. */
  readonly fx = new Effects();
  private breaks = new Breaks();
  private cat = new Cat();
  private away: { id: string; x: number; y: number }[] = [];
  private day = 0;
  private tvLit = false;
  get tvOn(): boolean {
    return this.tvLit;
  }

  /** Light pools: lit monitors of working agents, windows, lamps. */
  private lights(L: Layout, scene: Scene, now: number, still: boolean): Glow[] {
    const g: Glow[] = [];
    const wp = wallPlan(L);
    const d = this.day;
    const win = d > 0.5 ? '255,226,150' : '80,170,200'; // sunlight by day, water glow at night
    g.push({ x: wp.porthole1 + 13, y: WALL_H + 6, r: 46, a: 0.4 + 0.5 * d, tint: win });
    g.push({ x: wp.porthole2 + 13, y: WALL_H + 6, r: 46, a: 0.4 + 0.5 * d, tint: win });
    const lamp = 0.45 + 0.35 * (1 - d); // the office lamps come on as the light goes
    const k = L.rooms.kitchen,
      lg = L.rooms.lounge;
    g.push({ x: k.x + k.w / 2, y: k.y + k.h * 0.55, r: 42, a: lamp, tint: '255,200,120' });
    g.push({ x: lg.x + lg.w / 2, y: lg.y + lg.h * 0.55, r: 44, a: lamp, tint: '240,170,200' });
    if (this.tvLit) g.push({ x: L.props.tv.x + 10, y: L.props.tv.y + 9, r: 36, a: 0.95, tint: '110,180,255' });
    g.push({ x: L.lane, y: L.lh - 6, r: 26, a: 0.7 }); // the door
    if (L.band) g.push({ x: L.band.x + 50, y: L.band.y + L.band.h - 22, r: 30, a: 0.6, tint: '240,150,170' }); // jellyfish lamp by the sofa
    g.push(...this.walkGlows);
    for (const p of scene.list()) {
      const s = L.slots[p.slot];
      if (!s || p.leavingAt !== undefined || scene.progress(p, now) < 1) continue;
      const on = monitorOn(p.agent.status);
      const flick = still ? 1 : 0.94 + 0.06 * Math.sin(now / 230 + p.slot * 2.1);
      if (on) {
        const tint =
          p.agent.status === 'error'
            ? '230,70,60'
            : p.agent.status === 'waiting_permission' || p.agent.status === 'waiting_input'
              ? '240,200,80'
              : '70,220,200';
        g.push({ x: s.ox + 24, y: s.oy + 22, r: 40, a: 0.98 * flick, tint });
      } else {
        g.push({ x: s.ox + 22, y: s.oy + 24, r: 17, a: 0.2 }); // a faint ambient halo: the desk is still visible
      }
    }
    return g;
  }

  /** Confetti and a check mark over a desk after a finished turn; a red pulse after an error. */
  private effectsAt(c: Ctx, id: string, ox: number, oy: number, now: number, still: boolean): void {
    const done = this.fx.celebrateAge(id, now);
    if (done !== null) {
      const t = still ? 1200 : done;
      const bits = ['yellow', 'pink', 'sky', 'green', 'orange', 'purple'] as const;
      const seed = hash(id);
      for (let i = 0; i < 18; i++) {
        const a = ((seed >> (i % 16)) & 7) / 8 + i / 18; // spread, stable per worker
        const vx = Math.cos(a * Math.PI * 2) * (8 + (i % 5) * 4);
        const vy = -18 - (i % 4) * 5;
        const sec = t / 1000;
        px(c, bits[i % bits.length]!, ox + 20 + vx * sec, oy + 2 + vy * sec + 22 * sec * sec, 2, 2);
      }
      // the check pops up over the desk
      const lift = still ? 0 : Math.min(4, Math.floor(done / 90));
      const x = ox + 14,
        y = oy - 8 - lift;
      px(c, 'ink', x, y, 13, 10);
      px(c, 'white', x + 1, y + 1, 11, 8);
      for (const [dx, dy] of [
        [3, 5],
        [4, 6],
        [5, 5],
        [6, 4],
        [7, 3],
        [8, 2],
      ] as const)
        px(c, 'green', x + dx, y + dy, 1, 2);
    }
    const bad = this.fx.alarmAge(id, now);
    if (bad !== null && (still || Math.floor(bad / 250) % 2 === 0)) {
      px(c, 'red', ox - 2, oy - 3, 44, 1);
      px(c, 'red', ox - 2, oy + 40, 44, 1);
      px(c, 'red', ox - 2, oy - 3, 1, 44);
      px(c, 'red', ox + 41, oy - 3, 1, 44);
    }
  }

  /** The room a worker is in or heading to on a break, or null at the desk. */
  roomOf(id: string, L: Layout): 'kitchen' | 'lounge' | null {
    const i = this.breaks.spotOf(id);
    return i === null ? null : (L.spots[i]?.room ?? null);
  }

  /** A click on the cat (CSS pixels): it hops and shows a heart. Returns whether the cat was hit. */
  pokeCatAt(L: Layout, x: number, y: number, now: number): boolean {
    if (!this.catAt(L, x, y)) return false;
    this.cat.poke(now);
    return true;
  }
  catAt(L: Layout, x: number, y: number): boolean {
    return this.cat.contains((x * L.dpr) / L.k, (y * L.dpr) / L.k);
  }
  /** The worker standing under a CSS-pixel point: on a break (their body), otherwise at the desk. */
  hit(scene: Scene, L: Layout, x: number, y: number): string | null {
    const lx = (x * L.dpr) / L.k,
      ly = (y * L.dpr) / L.k;
    for (const a of this.away) {
      if (lx >= a.x - 6 && lx <= a.x + 6 && ly >= a.y - 24 && ly <= a.y + 3) return a.id;
    }
    return hitTest(scene, L, x, y);
  }

  private atmosphere(c: CanvasRenderingContext2D, L: Layout, scene: Scene, now: number, still: boolean): void {
    const dark = this.dark ?? (this.dark = document.createElement('canvas'));
    if (dark.width !== L.lw || dark.height !== L.lh) {
      dark.width = L.lw;
      dark.height = L.lh;
    }
    const g = dark.getContext('2d');
    if (!g) return;
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, L.lw, L.lh);
    g.fillStyle = `rgba(4,8,16,${(0.66 - 0.5 * this.day).toFixed(3)})`;
    g.fillRect(0, 0, L.lw, L.lh);
    g.globalCompositeOperation = 'destination-out';
    const lights = this.lights(L, scene, now, still);
    for (const l of lights) {
      const rg = g.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r);
      rg.addColorStop(0, `rgba(0,0,0,${l.a})`);
      rg.addColorStop(0.55, `rgba(0,0,0,${l.a * 0.55})`);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg;
      g.fillRect(l.x - l.r, l.y - l.r, l.r * 2, l.r * 2);
    }
    // Vignette: the corners and edges sink into the dark.
    g.globalCompositeOperation = 'source-over';
    const R = Math.hypot(L.lw, L.lh) / 2;
    const vg = g.createRadialGradient(L.lw / 2, L.lh / 2, R * 0.45, L.lw / 2, L.lh / 2, R);
    vg.addColorStop(0, 'rgba(2,4,10,0)');
    vg.addColorStop(1, `rgba(2,4,10,${(0.7 - 0.35 * this.day).toFixed(3)})`);
    g.fillStyle = vg;
    g.fillRect(0, 0, L.lw, L.lh);
    c.drawImage(dark, 0, 0);
    // Coloured glow of the lit screens, added on top.
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (const l of lights) {
      if (!l.tint || l.a < 0.9) continue;
      const rg = c.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r * 0.7);
      rg.addColorStop(0, `rgba(${l.tint},0.22)`);
      rg.addColorStop(1, `rgba(${l.tint},0)`);
      c.fillStyle = rg;
      c.fillRect(l.x - l.r, l.y - l.r, l.r * 2, l.r * 2);
    }
    c.restore();
  }

  render(main: CanvasRenderingContext2D, scene: Scene, L: Layout, now: number, o: DrawOptions): void {
    if (typeof document === 'undefined') return;
    const off = this.off ?? (this.off = document.createElement('canvas'));
    if (off.width !== L.lw || off.height !== L.lh) {
      off.width = L.lw;
      off.height = L.lh;
    }
    const c = off.getContext('2d');
    if (!c) return;
    c.imageSmoothingEnabled = false;
    const still = o.reducedMotion;
    const pack = o.assets ?? undefined;

    this.day = daylight(o.hour ?? clockHour());
    this.breaks.setWalk(!still);
    const list = scene.list();
    this.breaks.update(
      L,
      list.map((p): Seat => {
        const leaving = p.leavingAt !== undefined;
        const ready = !leaving && !o.guests?.has(p.agent.id) && scene.progress(p, now) >= 1;
        return { id: p.agent.id, slot: p.slot, status: p.agent.status, leaving, ready };
      }),
      now,
    );
    const rooms = this.breaks.inRoom(L);
    const onSofa = [...rooms.values()].flat().some((id) => {
      const sp = L.spots[this.breaks.spotOf(id) ?? -1];
      return !!sp && sp.sit && sp.room === 'lounge';
    });
    this.tvLit = this.fx.tvOn(onSofa);

    drawFloor(c, L);
    drawLight(c, L);
    drawWall(c, L, o.tasks ?? [], now, still, pack);
    drawZone(c, L, now, still, pack, {
      coffeeAge: this.fx.age('coffee', now),
      radioAge: this.fx.age('radio', now),
      tvOn: this.tvLit,
    });
    drawBand(c, L, now, still, pack);

    const byslot = new Map(list.map((p) => [p.slot, p] as const));
    const bubbles: { kind: Bubble; x: number; y: number; frame: number }[] = [];
    const walkers: { p: Presence; x: number; y: number; dir: 'N' | 'S' | 'E' | 'W'; frame: number }[] = [];
    this.away = [];
    const marks: { x: number; y: number }[] = [];

    for (const s of L.slots) {
      const p = byslot.get(s.index);
      const t = p ? scene.progress(p, now) : 0;
      const away = p && t >= 1 && p.leavingAt === undefined ? this.breaks.placement(p.agent.id, L, p.slot, now) : null;
      const seated = !!p && t >= 1 && p.leavingAt === undefined && !away;
      c.save();
      c.translate(s.ox, s.oy);
      const look = p ? lookOf(p.agent) : undefined;
      const guest = !!p && !!o.guests?.has(p.agent.id);
      if (guest) {
        drawDesk(c, { seated: false, now, still }); // the empty desk, solid
        c.globalAlpha = GUEST_ALPHA; // then the guest over it: the desk lands on itself, the person shows through
      }
      drawDesk(c, {
        ...(p ? { agent: p.agent, mark: roleMark(p.agent.role) } : {}),
        ...(look ? { look } : {}),
        ...(p && pack ? { character: characterFor(pack, this.wardrobe.get(p.agent.id, p.agent.role)) } : {}),
        seated,
        now,
        still,
      });
      c.globalAlpha = 1;
      c.restore();
      if (guest && seated) marks.push({ x: s.ox, y: s.oy });
      if (p && seated) {
        const b = behaviorFor(p.agent.status);
        if (b.bubble)
          bubbles.push({ kind: b.bubble, x: s.ox + 8, y: s.oy - 6, frame: still ? 0 : Math.floor(now / 350) });
        if (o.selectedId === p.agent.id) drawSelect(c, s.ox - 2, s.oy - 3, 44, 44);
      }
      if (p && away) {
        walkers.push({ p, x: away.x, y: away.y, dir: away.dir, frame: away.frame });
        this.away.push({ id: p.agent.id, x: away.x, y: away.y });
      } else if (p && !seated) {
        const leaving = p.leavingAt !== undefined;
        const exit = leaving ? this.breaks.exitRoute(p.agent.id, L) : null;
        const fwd = exit ?? routeTo(L, s);
        const len = routeLength(fwd);
        const route = leaving && !exit ? [...fwd].reverse() : fwd;
        const dist = (leaving ? 1 - t : t) * len;
        const w = walkAlong(route, dist);
        walkers.push({ p, x: w.x, y: w.y, dir: leaving && w.done ? 'S' : w.dir, frame: Math.floor(dist / 3) });
        if (exit) this.away.push({ id: p.agent.id, x: w.x, y: w.y });
      }
      if (p && seated) this.effectsAt(c, p.agent.id, s.ox, s.oy, now, still);
    }
    walkers.sort((a, b) => a.y - b.y);
    this.walkGlows = walkers.map((w) => ({ x: w.x, y: w.y - 14, r: 24, a: 0.85 }));
    for (const w of walkers) {
      const frame = still ? 0 : w.frame;
      c.globalAlpha = o.guests?.has(w.p.agent.id) ? GUEST_ALPHA : 1;
      if (pack) drawSpriteWalker(c, pack, this.wardrobe.get(w.p.agent.id, w.p.agent.role), w.x, w.y, w.dir, frame);
      else drawWalker(c, lookOf(w.p.agent), roleMark(w.p.agent.role), w.x, w.y, w.dir, frame % 4);
    }
    c.globalAlpha = 1;
    // The cat keeps away from everyone who is on their feet.
    this.cat.update(
      now,
      catArea(L),
      walkers.map((w) => ({ x: w.x, y: w.y })),
      still,
    );
    drawCat(c, this.cat.pose(now));
    drawRoomsFront(c, L);
    for (const ids of rooms.values()) {
      // two or more workers in one room: they take turns "talking"
      if (ids.length < 2) continue;
      const sorted = [...ids].sort();
      const who = sorted[still ? 0 : Math.floor(now / 2400) % sorted.length];
      const a = this.away.find((w) => w.id === who);
      if (a) bubbles.push({ kind: 'chat', x: a.x - 7, y: a.y - 36, frame: still ? 0 : Math.floor(now / 400) });
    }
    for (const b of bubbles) drawBubble(c, b.kind, b.x, b.y, b.frame);
    if (o.atmosphere !== false) this.atmosphere(c, L, scene, now, still);
    for (const m of marks) drawGuestMark(c, m.x, m.y);

    // Scale up with whole pixels; the floor covers the whole canvas.
    main.save();
    main.setTransform(1, 0, 0, 1, 0, 0);
    main.imageSmoothingEnabled = false;
    main.fillStyle = PAL.floorDk;
    main.fillRect(0, 0, main.canvas.width, main.canvas.height);
    main.drawImage(off, 0, 0, L.lw * L.k, L.lh * L.k);

    // Text labels are drawn at screen resolution so they stay sharp.
    const fs = Math.max(9 * L.dpr, Math.round(L.k * 2.6));
    main.font = `${fs}px ${o.font}`;
    main.textAlign = 'center';
    main.textBaseline = 'top';
    const awayIds = new Set(this.away.map((a) => a.id));
    const dot = (name: string, cx: number, y: number): void => {
      // a small square in the worker's own shirt colour, left of the name
      main.fillStyle = PAL[shirtFor(name)];
      const d = Math.max(3, Math.round(fs * 0.55));
      main.fillRect(Math.round(cx - main.measureText(name).width / 2 - d - 2), Math.round(y + fs * 0.2), d, d);
    };
    for (const s of L.slots) {
      const p = byslot.get(s.index);
      if (!p || p.leavingAt !== undefined || scene.progress(p, now) < 1 || awayIds.has(p.agent.id)) continue;
      const lx = (s.ox + 24) * L.k;
      const ly = (s.oy + 42) * L.k;
      const guest = !!o.guests?.has(p.agent.id);
      main.fillStyle = PAL.ink;
      main.fillText(p.agent.name, lx + 1, ly + 1);
      main.fillStyle = guest ? PAL.paper : PAL.white;
      main.fillText(p.agent.name, lx, ly);
      if (!guest) dot(p.agent.name, lx, ly);
      const act = guest ? o.guestLabel : (p.agent.activity?.target ?? p.agent.activity?.tool);
      if (act) {
        main.fillStyle = guest ? PAL.orange : PAL.paper;
        let txt = act;
        const maxW = (s.w - 2) * L.k;
        while (txt.length > 3 && main.measureText(txt).width > maxW) txt = `…${txt.slice(-(txt.length - 2))}`;
        main.fillText(txt, lx, ly + fs + 2);
      }
    }
    // Workers on a break carry their name with them.
    for (const a of this.away) {
      const p = scene.get(a.id);
      if (!p) continue;
      const lx = a.x * L.k;
      const ly = (a.y + 2) * L.k;
      main.fillStyle = PAL.ink;
      main.fillText(p.agent.name, lx + 1, ly + 1);
      main.fillStyle = PAL.white;
      main.fillText(p.agent.name, lx, ly);
      dot(p.agent.name, lx, ly);
    }
    main.restore();
  }
}

/** Returns the id of the agent whose desk cell contains the CSS-pixel point. */
export function hitTest(scene: Scene, L: Layout, x: number, y: number): string | null {
  const lx = (x * L.dpr) / L.k,
    ly = (y * L.dpr) / L.k;
  for (const p of scene.list()) {
    if (p.leavingAt !== undefined) continue;
    const s = L.slots[p.slot];
    if (s && lx >= s.x && lx <= s.x + s.w && ly >= s.y && ly <= s.y + s.h) return p.agent.id;
  }
  return null;
}
