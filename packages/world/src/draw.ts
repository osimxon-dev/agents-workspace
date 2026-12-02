// Draws the whole office on a small logical canvas, then scales it up by an integer with no smoothing.
import type { AgentSession } from '@olam/shared';
import { behaviorFor, type Bubble } from './behavior.js';
import { computeLayout, routeLength, routeTo, walkAlong, type Layout } from './layout.js';
import { PAL } from './palette.js';
import { drawAisle, drawFloor, drawLight, drawLounge, drawWall, type BoardTask } from './room.js';
import { drawDesk } from './desk.js';
import { drawWalker, lookFor, px, roleMark, type Ctx } from './people.js';
import type { Presence, Scene } from './scene.js';

export { SPRITE_KEYS, hash } from './people.js';
export type { BoardTask } from './room.js';

export interface DrawOptions {
  reducedMotion: boolean;
  selectedId?: string | null;
  font: string;
  tasks?: readonly BoardTask[];
}

export function layoutFor(scene: Scene, width: number, height: number, dpr = 1): Layout {
  return computeLayout(width, height, scene.maxSlot() + 1, dpr);
}

function drawBubble(c: Ctx, kind: Bubble, x: number, y: number, frame: number): void {
  if (!kind) return;
  const w = 15, h = 10;
  const col = kind === 'error' ? 'red' : kind === 'permission' || kind === 'question' ? 'yellow' : 'white';
  px(c, 'ink', x, y, w, h); px(c, 'paper', x + 1, y + 1, w - 2, h - 2);
  px(c, 'ink', x + 2, y + h, 2, 1); px(c, 'ink', x + 1, y + h + 1, 1, 1);
  const cx = x + 7, cy = y + 4;
  if (kind === 'think') { for (let i = 0; i < 3; i++) px(c, frame % 4 === i + 1 ? 'metal' : 'ink', cx - 4 + i * 4, cy + 1, 2, 2); }
  else if (kind === 'command') { px(c, 'ink', cx - 4, cy - 2, 1, 1); px(c, 'ink', cx - 3, cy - 1, 1, 1); px(c, 'ink', cx - 4, cy, 1, 1); px(c, 'ink', cx - 1, cy + 1, 4, 1); }
  else if (kind === 'permission') { px(c, 'ink', cx - 3, cy - 1, 6, 4); px(c, 'yellow', cx - 2, cy, 4, 2); px(c, 'ink', cx - 2, cy - 3, 4, 1); px(c, 'ink', cx - 2, cy - 3, 1, 3); px(c, 'ink', cx + 1, cy - 3, 1, 3); }
  else if (kind === 'question') { px(c, 'ink', cx - 2, cy - 3, 4, 1); px(c, 'ink', cx + 1, cy - 2, 1, 2); px(c, 'ink', cx - 1, cy, 2, 1); px(c, 'ink', cx - 1, cy + 2, 1, 1); }
  else { for (let i = -2; i <= 2; i++) { px(c, 'red', cx + i, cy + i); px(c, 'red', cx + i, cy - i); } }
  void col;
}

function drawSelect(c: Ctx, x: number, y: number, w: number, h: number): void {
  for (const [cx, cy, dx, dy] of [[x, y, 1, 1], [x + w - 1, y, -1, 1], [x, y + h - 1, 1, -1], [x + w - 1, y + h - 1, -1, -1]] as const) {
    px(c, 'white', cx, cy, 4 * dx || 1, 1); px(c, 'white', cx, cy, 1, 4 * dy || 1);
    if (dx < 0) px(c, 'white', cx - 3, cy, 4, 1);
    if (dy < 0) px(c, 'white', cx, cy - 3, 1, 4);
  }
}

export class OfficeRenderer {
  private off: HTMLCanvasElement | null = null;

  render(main: CanvasRenderingContext2D, scene: Scene, L: Layout, now: number, o: DrawOptions): void {
    if (typeof document === 'undefined') return;
    const off = this.off ?? (this.off = document.createElement('canvas'));
    if (off.width !== L.lw || off.height !== L.lh) { off.width = L.lw; off.height = L.lh; }
    const c = off.getContext('2d');
    if (!c) return;
    c.imageSmoothingEnabled = false;
    const still = o.reducedMotion;

    drawFloor(c, L);
    drawLight(c, L);
    drawWall(c, L, o.tasks ?? [], now, still);
    drawAisle(c, L, now, still);
    drawLounge(c, L, now, still);

    const byslot = new Map(scene.list().map((p) => [p.slot, p] as const));
    const bubbles: { kind: Bubble; x: number; y: number; frame: number }[] = [];
    const walkers: { p: Presence; x: number; y: number; dir: 'N' | 'S' | 'E' | 'W'; frame: number }[] = [];

    for (const s of L.slots) {
      const p = byslot.get(s.index);
      const t = p ? scene.progress(p, now) : 0;
      const seated = !!p && t >= 1 && p.leavingAt === undefined;
      c.save();
      if (s.side === 'R') { c.translate(s.ox + 40, s.oy); c.scale(-1, 1); } else c.translate(s.ox, s.oy);
      drawDesk(c, {
        ...(p ? { agent: p.agent, look: lookFor(p.agent.spriteKey), mark: roleMark(p.agent.role) } : {}),
        seated, now, still,
      });
      c.restore();
      if (p && seated) {
        const b = behaviorFor(p.agent.status);
        if (b.bubble) bubbles.push({ kind: b.bubble, x: s.side === 'L' ? s.ox + 12 : s.ox + 40 - 12 - 15, y: s.oy - 2, frame: still ? 0 : Math.floor(now / 350) });
        if (o.selectedId === p.agent.id) drawSelect(c, s.ox - 2, s.oy - 3, 44, 44);
      }
      if (p && !seated) {
        const fwd = routeTo(L, s);
        const len = routeLength(fwd);
        const leaving = p.leavingAt !== undefined;
        const route = leaving ? [...fwd].reverse() : fwd;
        const dist = (leaving ? 1 - t : t) * len;
        const w = walkAlong(route, dist);
        walkers.push({ p, x: w.x, y: w.y, dir: leaving && w.done ? 'S' : w.dir, frame: Math.floor(dist / 3) % 4 });
      }
    }
    walkers.sort((a, b) => a.y - b.y);
    for (const w of walkers) drawWalker(c, lookFor(w.p.agent.spriteKey), roleMark(w.p.agent.role), w.x, w.y, w.dir, still ? 0 : w.frame);
    for (const b of bubbles) drawBubble(c, b.kind, b.x, b.y, b.frame);

    // Scale up with whole pixels; the floor covers the whole canvas.
    main.save();
    main.setTransform(1, 0, 0, 1, 0, 0);
    main.imageSmoothingEnabled = false;
    main.fillStyle = PAL.floor;
    main.fillRect(0, 0, main.canvas.width, main.canvas.height);
    main.drawImage(off, 0, 0, L.lw * L.k, L.lh * L.k);

    // Text labels are drawn at screen resolution so they stay sharp.
    const fs = Math.max(9 * L.dpr, Math.round(L.k * 2.6));
    main.font = `${fs}px ${o.font}`;
    main.textAlign = 'center'; main.textBaseline = 'top';
    for (const s of L.slots) {
      const p = byslot.get(s.index);
      if (!p || p.leavingAt !== undefined || scene.progress(p, now) < 1) continue;
      const lx = (s.ox + (s.side === 'L' ? 24 : 16)) * L.k;
      const ly = (s.oy + 42) * L.k;
      main.fillStyle = PAL.ink; main.fillText(p.agent.name, lx + 1, ly + 1);
      main.fillStyle = PAL.white; main.fillText(p.agent.name, lx, ly);
      const act = p.agent.activity?.target ?? p.agent.activity?.tool;
      if (act) {
        main.fillStyle = PAL.paper;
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
  const lx = (x * L.dpr) / L.k, ly = (y * L.dpr) / L.k;
  for (const p of scene.list()) {
    if (p.leavingAt !== undefined) continue;
    const s = L.slots[p.slot];
    if (s && lx >= s.x && lx <= s.x + s.w && ly >= s.y && ly <= s.y + s.h) return p.agent.id;
  }
  return null;
}
