// The room: wooden floor, wall with windows, shelves, posters and the task board, plus the aisle (meeting table, coffee corner, door mat).
import { type Col } from './palette.js';
import { px, hash, type Ctx } from './people.js';
import { WALL_H, type Layout } from './layout.js';

export interface BoardTask { id: string; title: string; status: string }
const NOTE: Record<string, Col> = {
  proposed: 'yellow', claimed: 'orange', running: 'sky', review: 'purple', done: 'green', failed: 'red', blocked: 'pink', cancelled: 'paper',
};
const BOOKS: Col[] = ['red', 'blue', 'green', 'yellow', 'purple', 'teal', 'orange', 'paper'];

function noise(x: number, y: number): number { return hash(`${x},${y}`) & 15; }

export function drawFloor(c: Ctx, L: Layout): void {
  const { lw, lh } = L;
  px(c, 'floor', 0, WALL_H, lw, lh - WALL_H);
  // Riveted steel plates, 16x16, with a grating strip every fourth row.
  for (let y = WALL_H; y < lh; y += 16) {
    px(c, 'floorDk', 0, y, lw, 1);
    const grate = (Math.floor((y - WALL_H) / 16) % 4) === 3;
    for (let x = 0; x < lw; x += 16) {
      px(c, 'floorDk', x, y, 1, Math.min(16, lh - y));
      px(c, 'floorHi', x + 2, y + 2); px(c, 'floorHi', x + 13, y + 2); px(c, 'floorHi', x + 2, y + 13); px(c, 'floorHi', x + 13, y + 13);
      if (grate) for (let g = 4; g < 13; g += 2) px(c, 'floorDk', x + 3, y + g, 10, 1);
      else if (noise(x, y) < 4) px(c, 'floorHi', x + 5, y + 6, 6, 1);
    }
  }
}

/** Warm window light: a soft dithered patch falling to the lower right (the single light direction). */
export function drawLight(c: Ctx, L: Layout): void {
  for (const wx of [Math.round(L.lw * 0.27), Math.round(L.lw * 0.73)]) {
    for (let yy = 0; yy < 46; yy++) {
      const y = WALL_H + yy;
      if (y >= L.lh) break;
      const sx = wx - 12 + Math.round(yy * 0.6);
      const w = 24 - Math.floor(yy / 4);
      if (w < 6) break;
      for (let xx = 0; xx < w; xx++) if (((xx + yy) & 1) === 0 && (xx > 1 && xx < w - 1)) px(c, 'rugB', sx + xx, y);
    }
  }
}

function porthole(c: Ctx, x: number, y: number, now: number, still: boolean): void {
  // brass ring, round water view (corners cut), a fish and rising bubbles
  px(c, 'woodDk', x + 3, y, 20, 24); px(c, 'woodDk', x, y + 3, 26, 18);
  px(c, 'woodHi', x + 4, y + 1, 18, 22); px(c, 'woodHi', x + 1, y + 4, 24, 16);
  px(c, 'blue', x + 4, y + 4, 18, 16); px(c, 'blue', x + 3, y + 6, 20, 12); px(c, 'blue', x + 6, y + 3, 14, 18);
  px(c, 'teal', x + 4, y + 11, 18, 9); px(c, 'teal', x + 3, y + 12, 20, 6); px(c, 'sky', x + 7, y + 4, 8, 1); px(c, 'sky', x + 5, y + 6, 1, 3);
  px(c, 'green', x + 7, y + 17, 2, 3); px(c, 'green', x + 17, y + 16, 2, 4); // weed
  const t = still ? 0 : now / 1000;
  const fx = x + 5 + Math.floor(((t * 4 + x) % 28) );
  if (fx < x + 21 && fx > x + 4) { px(c, 'orange', fx, y + 9, 3, 2); px(c, 'orange', fx - 1, y + 8, 1, 1); px(c, 'ink', fx + 2, y + 9); }
  for (let i = 0; i < 2; i++) { const by = y + 18 - Math.floor((t * 3 + i * 7 + x) % 14); if (by > y + 4) px(c, 'sky', x + 12 + i * 4, by); }
  px(c, 'woodDk', x + 12, y + 11, 2, 2); // bolts on the ring
  px(c, 'woodDk', x + 4, y + 4); px(c, 'woodDk', x + 21, y + 4); px(c, 'woodDk', x + 4, y + 19); px(c, 'woodDk', x + 21, y + 19);
}

const JARS: Col[] = ['green', 'teal', 'pink', 'orange', 'sky', 'purple'];
function shelf(c: Ctx, x: number, w: number): void {
  px(c, 'woodDk', x, 6, w, 34);
  for (let s = 0; s < 3; s++) {
    const y = 8 + s * 9;
    px(c, 'ink', x + 1, y, w - 2, 8);
    let jx = x + 2, i = s * 5 + x;
    while (jx < x + w - 4) {
      const k = hash(String(i));
      if (k % 6 !== 0) {
        const col = JARS[k % JARS.length]!;
        px(c, col, jx, y + 3, 3, 5); px(c, 'paper', jx, y + 2, 3, 1); px(c, 'white', jx, y + 3, 1, 4);
        if (k % 4 === 0) px(c, 'ink', jx + 1, y + 5, 1, 1);
      }
      jx += 4; i++;
    }
    px(c, 'woodHi', x + 1, y + 8, w - 2, 1);
  }
  px(c, 'woodHi', x, 6, w, 1);
}

function poster(c: Ctx, x: number, y: number, kind: 0 | 1): void {
  px(c, 'woodDk', x, y, 12, 16); px(c, 'ink', x + 1, y + 1, 10, 14);
  if (kind === 0) { // sonar
    px(c, 'rugB', x + 2, y + 3, 8, 8); px(c, 'ink', x + 3, y + 4, 6, 6); px(c, 'rugB', x + 5, y + 6, 2, 2); px(c, 'green', x + 6, y + 6, 3, 1); px(c, 'green', x + 8, y + 4, 1, 1);
    px(c, 'rugC', x + 2, y + 12, 8, 1);
  } else { // fish chart
    px(c, 'paper', x + 2, y + 2, 8, 12); px(c, 'orange', x + 3, y + 4, 4, 2); px(c, 'orange', x + 7, y + 4, 1, 2); px(c, 'teal', x + 3, y + 8, 5, 2); px(c, 'ink', x + 3, y + 11, 6, 1); px(c, 'metal', x + 3, y + 13, 3, 1);
  }
}

function board(c: Ctx, cx: number, tasks: readonly BoardTask[]): void {
  const x = cx - 28, y = 4, w = 56, h = 32;
  px(c, 'woodDk', x, y, w, h);
  px(c, 'wood', x + 2, y + 2, w - 4, h - 4);
  px(c, 'woodHi', x + 2, y + 2, w - 4, 1);
  for (let i = 0; i < 15; i++) {
    const col = i % 5, row = Math.floor(i / 5);
    const nx = x + 4 + col * 10, ny = y + 4 + row * 9;
    const t = tasks[i];
    if (!t) { if (i === 0 && tasks.length === 0) px(c, 'woodDk', nx + 2, ny + 2, 4, 1); continue; }
    px(c, NOTE[t.status] ?? 'yellow', nx, ny, 8, 7);
    px(c, 'ink', nx + 1, ny + 2, 5, 1); px(c, 'ink', nx + 1, ny + 4, 3, 1);
    px(c, 'red', nx + 3, ny, 2, 1); // pin
    if (t.status === 'done') px(c, 'white', nx + 6, ny + 5);
  }
}

export function drawWall(c: Ctx, L: Layout, tasks: readonly BoardTask[], now: number, still: boolean): void {
  const { lw } = L;
  px(c, 'wall', 0, 0, lw, WALL_H);
  for (let x = 0; x < lw; x += 20) { px(c, 'wallLo', x, 0, 1, 31); px(c, 'wallHi', x + 2, 4, 1, 1); px(c, 'wallHi', x + 2, 28, 1, 1); px(c, 'wallHi', x + 17, 4, 1, 1); px(c, 'wallHi', x + 17, 28, 1, 1); }
  px(c, 'metal', 0, 1, lw, 2); px(c, 'wallHi', 0, 1, lw, 1); px(c, 'ink', 0, 3, lw, 1); // pipe along the ceiling
  for (let x = 10; x < lw; x += 40) px(c, 'metal', x, 0, 2, 4);
  px(c, 'wallLo', 0, 31, lw, 9);
  px(c, 'wallHi', 0, 31, lw, 1);
  for (let x = 2; x < lw; x += 16) { px(c, 'wallHi', x, 33, 12, 1); px(c, 'wall', x, 34, 12, 4); px(c, 'yellow', x, 36, 4, 1); px(c, 'ink', x + 4, 36, 4, 1); px(c, 'yellow', x + 8, 36, 4, 1); } // hazard stripe
  px(c, 'ink', 0, 38, lw, 2);
  shelf(c, 4, 26); shelf(c, lw - 30, 26);
  const w1 = Math.round(L.lw * 0.27) - 13, w2 = Math.round(L.lw * 0.73) - 13;
  if (w1 - 30 >= 18) { poster(c, Math.round((30 + w1) / 2) - 6, 8, 0); poster(c, lw - Math.round((30 + w1) / 2) - 6, 8, 1); }
  porthole(c, w1, 5, now, still); porthole(c, w2, 5, now, still);
  if (L.mid - 28 > w1 + 26) board(c, Math.round(L.mid), tasks);
}

/** Meeting table, coffee corner and door mat in the aisle. */
export function drawAisle(c: Ctx, L: Layout, now: number, still: boolean): void {
  const m = Math.round(L.mid);
  const top = WALL_H + 5;
  const floorH = L.lh - WALL_H;
  // rug under the table
  const ry = top - 2, rh = Math.max(34, Math.round(floorH * 0.36));
  px(c, 'rugC', m - 28, ry, 56, rh);
  px(c, 'rugA', m - 26, ry + 2, 52, rh - 4);
  for (let y = ry + 3; y < ry + rh - 3; y++) for (let x = m - 25; x < m + 25; x++) if (((x + y) & 3) === 0) px(c, 'rugB', x, y);
  // meeting table
  const ty = ry + Math.round(rh / 2) - 7;
  for (const dx of [-12, 10]) { px(c, 'void2', m + dx, ty - 5, 7, 4); px(c, 'metal', m + dx, ty - 5, 7, 1); px(c, 'void2', m + dx, ty + 16, 7, 4); px(c, 'metal', m + dx, ty + 16, 7, 1); }
  px(c, 'floorDk', m - 17, ty + 17, 36, 2); // shadow to the lower right
  px(c, 'woodHi', m - 18, ty, 36, 14); px(c, 'wood', m - 18, ty + 11, 36, 3); px(c, 'woodDk', m - 18, ty + 14, 36, 2);
  px(c, 'wood', m - 18, ty, 36, 1);
  px(c, 'metal', m - 10, ty + 3, 8, 5); px(c, 'ink', m - 9, ty + 4, 6, 3); // laptop
  px(c, 'paper', m + 4, ty + 3, 6, 5); px(c, 'ink', m + 5, ty + 4, 4, 1); px(c, 'ink', m + 5, ty + 6, 3, 1); // papers
  px(c, 'white', m + 13, ty + 4, 2, 2); px(c, 'ink', m + 13, ty + 4, 2, 1);
  if (L.loungeY < 0) coffee(c, L, m, ry + rh, now, still);
  px(c, 'rugC', m - 11, L.lh - 5, 22, 4); px(c, 'rugA', m - 10, L.lh - 4, 20, 2); // door mat
}

function coffee(c: Ctx, L: Layout, m: number, below: number, now: number, still: boolean): void {
  const cy = below + Math.round((L.lh - 14 - below) * 0.35);
  px(c, 'floorDk', m - 14, cy + 15, 32, 2);
  px(c, 'woodHi', m - 16, cy + 4, 32, 4); px(c, 'wood', m - 16, cy + 8, 32, 6); px(c, 'woodDk', m - 16, cy + 14, 32, 1);
  px(c, 'void2', m - 14, cy + 9, 6, 4);
  px(c, 'metal', m - 12, cy - 7, 9, 11); px(c, 'ink', m - 11, cy - 5, 7, 4); px(c, 'red', m - 8, cy + 1); px(c, 'wallHi', m - 12, cy - 7, 9, 1);
  px(c, 'white', m - 9, cy + 2, 3, 2);
  const steam = still ? 0 : Math.floor(now / 400) % 3;
  px(c, 'sky', m - 8 + (steam === 1 ? 1 : 0), cy - 9 - steam, 1, 1); px(c, 'sky', m - 7 - (steam === 2 ? 1 : 0), cy - 10 - ((steam + 1) % 3), 1, 1);
  for (let i = 0; i < 3; i++) { px(c, 'white', m + 2 + i * 4, cy, 3, 4); px(c, 'wood', m + 3 + i * 4, cy + 1, 1, 1); }
  px(c, 'teal', m + 12, cy - 3, 3, 3); px(c, 'green', m + 11, cy - 6, 5, 3); px(c, 'woodDk', m + 12, cy, 3, 1); // little plant
}

function sofa(c: Ctx, x: number, y: number): void {
  px(c, 'floorDk', x + 1, y + 13, 30, 2); // shadow, lower right
  px(c, 'orange', x, y, 30, 6); px(c, 'yellow', x, y, 30, 1);              // back
  px(c, 'orange', x, y + 5, 4, 8); px(c, 'orange', x + 26, y + 5, 4, 8);    // arms
  px(c, 'red', x + 4, y + 6, 22, 6); px(c, 'orange', x + 4, y + 6, 22, 1); // seat cushions
  px(c, 'orange', x + 15, y + 6, 1, 6);
  px(c, 'sky', x + 5, y + 3, 4, 4); px(c, 'teal', x + 5, y + 6, 4, 1); // pillow
}

function floorLamp(c: Ctx, x: number, y: number, now: number, still: boolean): void {
  px(c, 'metal', x, y + 6, 1, 12); px(c, 'void2', x - 2, y + 18, 5, 1);
  px(c, 'pink', x - 2, y, 5, 6); px(c, 'white', x - 2, y, 5, 1); px(c, 'pink', x - 1, y + 6, 1, 3); px(c, 'pink', x + 1, y + 6, 1, 4); // jellyfish lamp
  if (!still && Math.floor(now / 3000) % 7 === 0) px(c, 'white', x, y + 2);
  // warm light on the floor: dither to the lower right
  for (let i = 0; i < 9; i++) for (let j = 0; j < 9 - i; j++) if (((i + j) & 1) === 0) px(c, 'floorHi', x + 2 + j, y + 19 + i);
}

/** Lounge band under the desks, mirrored left and right: sofas, floor lamps, plants; the coffee corner in the middle. */
export function drawLounge(c: Ctx, L: Layout, now: number, still: boolean): void {
  if (L.loungeY < 0) return;
  const y = L.loungeY + 4;
  const m = Math.round(L.mid);
  const lx = MARGIN_LOUNGE;
  px(c, 'rugC', lx - 2, y - 1, 46, 21); px(c, 'rugA', lx, y + 1, 42, 17); px(c, 'rugC', L.lw - lx - 44, y - 1, 46, 21); px(c, 'rugA', L.lw - lx - 42, y + 1, 42, 17);
  for (let yy = y + 2; yy < y + 17; yy++) for (let xx = 0; xx < 40; xx++) if (((xx + yy) & 3) === 0) { px(c, 'rugB', lx + 1 + xx, yy); px(c, 'rugB', L.lw - lx - 41 + xx, yy); }
  sofa(c, lx + 5, y + 2); sofa(c, L.lw - lx - 35, y + 2);
  floorLamp(c, lx + 44, y - 2, now, still); floorLamp(c, L.lw - lx - 46, y - 2, now, still);
  coffee(c, L, m, y - 6, now, still);
}
const MARGIN_LOUNGE = 6;
