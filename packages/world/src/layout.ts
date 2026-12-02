// One shared room, drawn on a small logical pixel grid and scaled by an integer. Symmetric about the vertical axis:
// desk blocks left and right, the aisle (meeting table, coffee corner, door) in the middle. The floor always fills the canvas.
export const CELL_W = 40;
export const CELL_H = 50;
export const WALL_H = 40;
export const AISLE_W = 60;
export const MARGIN = 4;
export const MIN_ROWS = 2;

export interface Slot {
  index: number;
  side: 'L' | 'R';
  /** Cell rectangle in logical pixels. */
  x: number; y: number; w: number; h: number;
  /** Where the 40x40 desk art starts (centred in the cell). */
  ox: number; oy: number;
  /** Seated feet position and the row corridor used to walk in, in logical pixels. */
  seatX: number; seatY: number; corridorY: number;
  /** Centre of the cell in CSS px (for hit testing). */
  cx: number; cy: number;
}

export interface Layout {
  /** CSS size of the canvas. */
  width: number; height: number; dpr: number;
  /** Device pixels per logical pixel (integer). */
  k: number;
  lw: number; lh: number;
  /** Centre line of the room (logical). */
  mid: number;
  perSide: number; rows: number;
  /** Top of the lounge band under the desks (logical), or -1 when there is no room for it. */
  loungeY: number;
  slots: Slot[];
  door: { x: number; y: number };
  /** x of the two walking lanes beside the aisle furniture. */
  laneL: number; laneR: number;
}

function fits(lw: number, lh: number, n: number): { perSide: number; rows: number } | null {
  const perSide = Math.floor((lw - AISLE_W - 2 * MARGIN) / (2 * CELL_W));
  if (perSide < 1) return null;
  const rows = Math.max(MIN_ROWS, Math.ceil(n / (2 * perSide)));
  return WALL_H + rows * CELL_H <= lh ? { perSide, rows } : null;
}

export function computeLayout(width: number, height: number, slotCount: number, dpr = 1): Layout {
  const devW = Math.max(1, Math.round(width * dpr));
  const devH = Math.max(1, Math.round(height * dpr));
  const n = Math.max(1, slotCount);
  let k = 1;
  let grid = { perSide: 1, rows: Math.max(MIN_ROWS, Math.ceil(n / 2)) };
  for (let c = 8; c >= 1; c--) {
    const f = fits(Math.ceil(devW / c), Math.ceil(devH / c), n);
    if (f) { k = c; grid = f; break; }
  }
  const lw = Math.ceil(devW / k);
  const lh = Math.ceil(devH / k);
  const mid = lw / 2;
  const regionW = (lw - AISLE_W) / 2 - MARGIN;
  const cellW = Math.max(CELL_W, Math.floor(regionW / grid.perSide));
  const slack = lh - WALL_H - 2 - grid.rows * CELL_H;
  const lounge = slack >= 40;
  const cellH = lounge ? Math.min(CELL_H + 18, Math.floor((lh - WALL_H - 2 - 42) / grid.rows)) : Math.max(CELL_H, Math.floor((lh - WALL_H - 2) / grid.rows));
  const loungeY = lounge ? lh - 42 : -1;
  const slots: Slot[] = [];
  const cols = grid.perSide * 2;
  for (let i = 0; i < cols * grid.rows; i++) {
    const c = i % cols;
    const r = Math.floor(i / cols);
    const side: 'L' | 'R' = c < grid.perSide ? 'L' : 'R';
    const x = side === 'L'
      ? MARGIN + c * cellW
      : lw - MARGIN - (cols - c) * cellW;
    const y = WALL_H + 2 + r * cellH;
    const ox = x + Math.floor((cellW - 40) / 2);
    const oy = y + 2;
    // Art is drawn mirrored on the right; the seat is at local x 9 (left) or 30 (right).
    const seatX = side === 'L' ? ox + 9 : ox + 30;
    slots.push({
      index: i, side, x, y, w: cellW, h: cellH, ox, oy,
      seatX, seatY: oy + 37, corridorY: oy + 41,
      cx: ((x + cellW / 2) * k) / dpr, cy: ((y + cellH / 2) * k) / dpr,
    });
  }
  return {
    width, height, dpr, k, lw, lh, mid, perSide: grid.perSide, rows: grid.rows, loungeY, slots,
    door: { x: mid, y: lh - 3 }, laneL: mid - 26, laneR: mid + 26,
  };
}

/** Keeps every agent in the slot it already has; new agents take the lowest free one. */
export function assignSlots(previous: ReadonlyMap<string, number>, ids: readonly string[]): Map<string, number> {
  const next = new Map<string, number>();
  const used = new Set<number>();
  for (const id of ids) {
    const slot = previous.get(id);
    if (slot !== undefined && !used.has(slot)) { next.set(id, slot); used.add(slot); }
  }
  let free = 0;
  for (const id of ids) {
    if (next.has(id)) continue;
    while (used.has(free)) free++;
    next.set(id, free);
    used.add(free);
  }
  return next;
}

export interface Pt { x: number; y: number }
export type Dir = 'N' | 'S' | 'E' | 'W';

/** Walking route from the door to a seat: along the bottom to the lane, up the lane, along the row corridor, then to the seat. */
export function routeTo(L: Layout, s: Slot): Pt[] {
  const lane = s.side === 'L' ? L.laneL : L.laneR;
  const bottom = L.lh - 6;
  return [
    L.door,
    { x: L.door.x, y: bottom },
    { x: lane, y: bottom },
    { x: lane, y: s.corridorY },
    { x: s.seatX, y: s.corridorY },
    { x: s.seatX, y: s.seatY },
  ];
}

export function routeLength(r: readonly Pt[]): number {
  let d = 0;
  for (let i = 1; i < r.length; i++) d += Math.abs(r[i]!.x - r[i - 1]!.x) + Math.abs(r[i]!.y - r[i - 1]!.y);
  return d;
}

/** Position and facing after walking `dist` logical pixels along the route (clamped to the ends). */
export function walkAlong(r: readonly Pt[], dist: number): { x: number; y: number; dir: Dir; done: boolean } {
  let left = Math.max(0, dist);
  let dir: Dir = 'N';
  for (let i = 1; i < r.length; i++) {
    const a = r[i - 1]!, b = r[i]!;
    const len = Math.abs(b.x - a.x) + Math.abs(b.y - a.y);
    if (len === 0) continue;
    dir = b.x > a.x ? 'E' : b.x < a.x ? 'W' : b.y > a.y ? 'S' : 'N';
    if (left <= len) {
      const f = left / len;
      return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, dir, done: false };
    }
    left -= len;
  }
  const last = r[r.length - 1]!;
  return { x: last.x, y: last.y, dir, done: true };
}
