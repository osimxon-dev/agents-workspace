// Sub-agents drawn as small copies of their worker in front of its desk, after the office itself is drawn.
// At most SUBAGENTS_SHOWN stand there; the rest are a "+N" tag. Hover or click shows the description.
import {
  PAL,
  Wardrobe,
  characterFor,
  drawFrame,
  lookFor,
  type AssetPack,
  type Layout,
  type Scene,
} from '@agentlounge/world';
import type { SubAgent } from '@agentlounge/shared';
import { visibleSubagents } from '../agents/subagents';

/** One thing under the pointer: a sub-agent, or the "+N" tag standing for the hidden ones. CSS pixels. */
export interface SubagentHit {
  x: number;
  y: number;
  w: number;
  h: number;
  parentId: string;
  items: readonly SubAgent[];
  more: boolean;
}

export interface PaintOptions {
  subagents: ReadonlyMap<string, readonly SubAgent[]>;
  assets: AssetPack | null;
  reducedMotion: boolean;
  font: string;
}

/** Logical pixels between two small characters, and where the first one stands (feet) relative to the desk. */
const STEP = 6;
const FIRST_X = 23;
const FEET_Y = 40;

/**
 * Keeps the same looks as OfficeRenderer. Its Wardrobe is private and hands out looks in the order it first meets
 * each worker (slot order, only once the art is loaded), so asking in that same order gives the same answers.
 */
export function createSubagentPainter(): {
  paint(c: CanvasRenderingContext2D, scene: Scene, L: Layout, now: number, o: PaintOptions): SubagentHit[];
} {
  const wardrobe = new Wardrobe();
  return {
    paint(c, scene, L, now, o) {
      const people = scene.list();
      if (o.assets) for (const p of people) wardrobe.get(p.agent.id, p.agent.role);
      const hits: SubagentHit[] = [];
      if (o.subagents.size === 0) return hits;
      const sk = Math.max(1, Math.round(L.k / 2)); // device pixels per art pixel: about half the worker's size
      const css = L.k / L.dpr;
      c.save();
      c.imageSmoothingEnabled = false;
      for (const p of people) {
        const list = o.subagents.get(p.agent.id);
        const s = L.slots[p.slot];
        if (!list?.length || !s || p.leavingAt !== undefined || scene.progress(p, now) < 1) continue;
        const { shown, hidden } = visibleSubagents(list);
        shown.forEach((sub, i) => {
          const fx = s.ox + FIRST_X + i * STEP;
          const fy = s.oy + FEET_Y;
          const frame = o.reducedMotion || sub.status !== 'running' ? 0 : Math.floor(now / 160 + i * 2);
          c.globalAlpha = sub.status === 'starting' ? 0.55 : 1;
          c.setTransform(sk, 0, 0, sk, Math.round(fx * L.k), Math.round(fy * L.k));
          if (o.assets)
            drawFrame(c, characterFor(o.assets, wardrobe.get(p.agent.id, p.agent.role)), 'S', frame, -16, -31);
          else drawMini(c, p.agent.id, frame);
          const h = (31 * sk) / L.k; // art height in logical pixels
          hits.push({
            x: (fx - STEP / 2) * css,
            y: (fy - h) * css,
            w: STEP * css,
            h: h * css,
            parentId: p.agent.id,
            items: [sub],
            more: false,
          });
        });
        c.globalAlpha = 1;
        if (hidden.length > 0)
          hits.push(drawMore(c, L, s.ox + FIRST_X + shown.length * STEP, s.oy, hidden, o.font, p.agent.id));
      }
      c.restore();
      return hits;
    },
  };
}

/** The "+N" tag after the last small character (text at screen resolution, like the names). */
function drawMore(
  c: CanvasRenderingContext2D,
  L: Layout,
  lx: number,
  oy: number,
  hidden: readonly SubAgent[],
  font: string,
  parentId: string,
): SubagentHit {
  c.setTransform(1, 0, 0, 1, 0, 0);
  const fs = Math.max(9 * L.dpr, Math.round(L.k * 2.6));
  c.font = `${fs}px ${font}`;
  c.textBaseline = 'bottom';
  c.textAlign = 'left';
  const text = `+${hidden.length}`;
  const x = (lx - STEP / 2) * L.k;
  const y = (oy + FEET_Y) * L.k;
  c.fillStyle = PAL.ink;
  c.fillText(text, x + 1, y + 1);
  c.fillStyle = PAL.yellow;
  c.fillText(text, x, y);
  const w = c.measureText(text).width;
  return { x: x / L.dpr, y: (y - fs) / L.dpr, w: w / L.dpr, h: fs / L.dpr, parentId, items: hidden, more: true };
}

/** Without the art: a tiny figure in the worker's own colours (hair, skin, top, trousers). Feet at (0, 0). */
function drawMini(c: CanvasRenderingContext2D, id: string, frame: number): void {
  const look = lookFor(id);
  const bob = frame % 2;
  const box = (k: keyof typeof PAL, x: number, y: number, w: number, h: number): void => {
    c.fillStyle = PAL[k];
    c.fillRect(x, y - bob, w, h);
  };
  // head (hair on top), body with arms, two legs: each part outlined in ink so it reads as a person, not a block
  box('ink', -4, -25, 8, 9);
  box(look.hair, -3, -24, 6, 3);
  box(look.skin, -3, -21, 6, 4);
  box('ink', -5, -16, 10, 9);
  box(look.top, -4, -15, 8, 7);
  box(look.skin, -5, -10, 1, 2);
  box(look.skin, 4, -10, 1, 2);
  box('ink', -4, -7, 3, 7);
  box('ink', 1, -7, 3, 7);
  box(look.pants, -3, -7, 1, 6);
  box(look.pants, 2, -7, 1, 6);
}

/** The topmost thing under a CSS-pixel point, or null. */
export function subagentAt(hits: readonly SubagentHit[], x: number, y: number): SubagentHit | null {
  for (let i = hits.length - 1; i >= 0; i--) {
    const h = hits[i]!;
    if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) return h;
  }
  return null;
}
