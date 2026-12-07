// Draws the whole office on a small logical canvas, then scales it up by an integer with no smoothing.
import { behaviorFor, monitorOn, type Bubble } from './behavior.js';
import { computeLayout, routeLength, routeTo, walkAlong, WALL_H, type Layout } from './layout.js';
import { PAL } from './palette.js';
import { drawBand, drawFloor, drawLight, drawWall, drawZone, wallPlan, type BoardTask } from './room.js';
import { drawDesk } from './desk.js';
import { drawWalker, lookFor, px, roleMark, type Ctx } from './people.js';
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

  /** Light pools: lit monitors of working agents, windows, lamps. */
  private lights(L: Layout, scene: Scene, now: number, still: boolean): Glow[] {
    const g: Glow[] = [];
    const wp = wallPlan(L);
    g.push({ x: wp.porthole1 + 13, y: WALL_H + 6, r: 46, a: 0.55, tint: '80,170,200' });
    g.push({ x: wp.porthole2 + 13, y: WALL_H + 6, r: 46, a: 0.55, tint: '80,170,200' });
    g.push({ x: L.zone.x + L.zone.w / 2, y: WALL_H + 24, r: 38, a: 0.5 }); // meeting table lamp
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
    g.fillStyle = 'rgba(4,8,16,0.66)';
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
    vg.addColorStop(1, 'rgba(2,4,10,0.7)');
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

    drawFloor(c, L);
    drawLight(c, L);
    drawWall(c, L, o.tasks ?? [], now, still, pack);
    drawZone(c, L, now, still, pack);
    drawBand(c, L, now, still, pack);

    const byslot = new Map(scene.list().map((p) => [p.slot, p] as const));
    const bubbles: { kind: Bubble; x: number; y: number; frame: number }[] = [];
    const walkers: { p: Presence; x: number; y: number; dir: 'N' | 'S' | 'E' | 'W'; frame: number }[] = [];
    const marks: { x: number; y: number }[] = [];

    for (const s of L.slots) {
      const p = byslot.get(s.index);
      const t = p ? scene.progress(p, now) : 0;
      const seated = !!p && t >= 1 && p.leavingAt === undefined;
      c.save();
      c.translate(s.ox, s.oy);
      const look = p ? lookFor(p.agent.id) : undefined;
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
      if (p && !seated) {
        const fwd = routeTo(L, s);
        const len = routeLength(fwd);
        const leaving = p.leavingAt !== undefined;
        const route = leaving ? [...fwd].reverse() : fwd;
        const dist = (leaving ? 1 - t : t) * len;
        const w = walkAlong(route, dist);
        walkers.push({ p, x: w.x, y: w.y, dir: leaving && w.done ? 'S' : w.dir, frame: Math.floor(dist / 3) });
      }
    }
    walkers.sort((a, b) => a.y - b.y);
    this.walkGlows = walkers.map((w) => ({ x: w.x, y: w.y - 14, r: 24, a: 0.85 }));
    for (const w of walkers) {
      const frame = still ? 0 : w.frame;
      c.globalAlpha = o.guests?.has(w.p.agent.id) ? GUEST_ALPHA : 1;
      if (pack) drawSpriteWalker(c, pack, this.wardrobe.get(w.p.agent.id, w.p.agent.role), w.x, w.y, w.dir, frame);
      else drawWalker(c, lookFor(w.p.agent.id), roleMark(w.p.agent.role), w.x, w.y, w.dir, frame % 4);
    }
    c.globalAlpha = 1;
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
    for (const s of L.slots) {
      const p = byslot.get(s.index);
      if (!p || p.leavingAt !== undefined || scene.progress(p, now) < 1) continue;
      const lx = (s.ox + 24) * L.k;
      const ly = (s.oy + 42) * L.k;
      const guest = !!o.guests?.has(p.agent.id);
      main.fillStyle = PAL.ink;
      main.fillText(p.agent.name, lx + 1, ly + 1);
      main.fillStyle = guest ? PAL.paper : PAL.white;
      main.fillText(p.agent.name, lx, ly);
      const act = guest ? o.guestLabel : (p.agent.activity?.target ?? p.agent.activity?.tool);
      if (act) {
        main.fillStyle = guest ? PAL.orange : PAL.paper;
        let txt = act;
        const maxW = (s.w - 2) * L.k;
        while (txt.length > 3 && main.measureText(txt).width > maxW) txt = `…${txt.slice(-(txt.length - 2))}`;
        main.fillText(txt, lx, ly + fs + 2);
      }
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
