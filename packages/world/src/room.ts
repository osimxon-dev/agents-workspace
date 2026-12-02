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
  const ph = 6; // plank height
  for (let r = 0, y = WALL_H; y < lh; r++, y += ph) {
    const off = (r * 13) % 26;
    for (let x = -off; x < lw; x += 26) {
      const x0 = Math.max(0, x);
      px(c, 'floorDk', x0, y, 1, Math.min(ph, lh - y)); // short vertical seam between boards
      if ((r + Math.floor((x + off) / 26)) % 4 === 0) px(c, 'floorHi', x0 + 2, y + 1, 5, 1); // a lighter board catches the light
    }
    px(c, 'floorDk', 0, y, lw, 1);
    for (let x = 0; x < lw; x += 3) if (noise(x, y) < 1) px(c, 'floorDk', x, y + 2 + (noise(y, x) % 3));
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
      for (let xx = 0; xx < w; xx++) if (((xx + yy) & 1) === 0 && (xx > 1 && xx < w - 1)) px(c, 'floorHi', sx + xx, y);
    }
  }
}

function window_(c: Ctx, x: number, y: number): void {
  px(c, 'woodHi', x, y, 26, 22);
  px(c, 'woodDk', x, y + 21, 26, 1);
  px(c, 'sky', x + 2, y + 2, 10, 17); px(c, 'sky', x + 14, y + 2, 10, 17);
  px(c, 'white', x + 2, y + 2, 4, 1); px(c, 'white', x + 2, y + 3, 1, 3); // glint at the light side
  px(c, 'blue', x + 2, y + 14, 22, 5); // far horizon
  px(c, 'teal', x + 2, y + 16, 22, 3);
  px(c, 'woodDk', x + 12, y + 2, 2, 17);
  px(c, 'woodHi', x - 1, y + 22, 28, 2); // sill
}

function shelf(c: Ctx, x: number, w: number): void {
  px(c, 'woodDk', x, 6, w, 34);
  for (let s = 0; s < 3; s++) {
    const y = 8 + s * 9;
    px(c, 'ink', x + 1, y, w - 2, 8);
    let bx = x + 2;
    let i = s * 7 + x;
    while (bx < x + w - 3) {
      const bw = 2 + (hash(String(i)) % 2);
      const bh = 5 + (hash(String(i + 99)) % 3);
      if (hash(String(i + 7)) % 9 !== 0) { px(c, BOOKS[hash(String(i)) % BOOKS.length]!, bx, y + 8 - bh, bw, bh); px(c, 'white', bx, y + 8 - bh, 1, 1); }
      bx += bw + (hash(String(i + 3)) % 9 === 0 ? 2 : 0);
      i++;
    }
    px(c, 'woodHi', x + 1, y + 8, w - 2, 1);
  }
  px(c, 'woodHi', x, 6, w, 1);
}

function poster(c: Ctx, x: number, y: number, kind: 0 | 1): void {
  px(c, 'white', x, y, 12, 16);
  px(c, 'ink', x, y, 12, 1); px(c, 'ink', x, y + 15, 12, 1); px(c, 'ink', x, y, 1, 16); px(c, 'ink', x + 11, y, 1, 16);
  if (kind === 0) { px(c, 'yellow', x + 7, y + 3, 3, 3); px(c, 'teal', x + 1, y + 10, 10, 5); px(c, 'green', x + 2, y + 8, 4, 2); px(c, 'green', x + 3, y + 7, 2, 1); }
  else { px(c, 'blue', x + 1, y + 1, 10, 7); px(c, 'red', x + 2, y + 3, 4, 4); px(c, 'pink', x + 6, y + 2, 4, 3); px(c, 'ink', x + 2, y + 11, 8, 1); px(c, 'metal', x + 2, y + 13, 5, 1); }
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

export function drawWall(c: Ctx, L: Layout, tasks: readonly BoardTask[]): void {
  const { lw } = L;
  px(c, 'wall', 0, 0, lw, WALL_H);
  for (let x = 6; x < lw; x += 12) { px(c, 'wallLo', x, 0, 1, 30); if (noise(x, 3) < 6) px(c, 'wallHi', x + 5, 4 + noise(x, 9), 1, 1); }
  px(c, 'wallHi', 0, 0, lw, 2);
  px(c, 'wallLo', 0, 31, lw, 9); // panelling
  px(c, 'wallHi', 0, 31, lw, 1);
  for (let x = 2; x < lw; x += 16) { px(c, 'wallHi', x, 33, 12, 1); px(c, 'wall', x, 34, 12, 4); }
  px(c, 'ink', 0, 38, lw, 2); // skirting
  shelf(c, 4, 26); shelf(c, lw - 30, 26);
  const w1 = Math.round(L.lw * 0.27) - 13, w2 = Math.round(L.lw * 0.73) - 13;
  if (w1 - 30 >= 18) { poster(c, Math.round((30 + w1) / 2) - 6, 8, 0); poster(c, lw - Math.round((30 + w1) / 2) - 6, 8, 1); }
  window_(c, w1, 6); window_(c, w2, 6);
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
  px(c, 'teal', x, y, 30, 6); px(c, 'green', x, y, 30, 1);              // back
  px(c, 'teal', x, y + 5, 4, 8); px(c, 'teal', x + 26, y + 5, 4, 8);    // arms
  px(c, 'green', x + 4, y + 6, 22, 6); px(c, 'sky', x + 4, y + 6, 22, 1); // seat cushions
  px(c, 'teal', x + 15, y + 6, 1, 6);
  px(c, 'yellow', x + 5, y + 3, 4, 4); px(c, 'orange', x + 5, y + 6, 4, 1); // pillow
}

function floorLamp(c: Ctx, x: number, y: number, now: number, still: boolean): void {
  px(c, 'metal', x, y + 6, 1, 12); px(c, 'void2', x - 2, y + 18, 5, 1);
  px(c, 'yellow', x - 2, y, 5, 6); px(c, 'paper', x - 2, y, 5, 1);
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
