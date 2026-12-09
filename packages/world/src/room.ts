// The work room: floor, wall with windows, shelves, posters and the task board, the reading band, and the door mat. The kitchen and the lounge are in annex.ts.
import { type Col } from './palette.js';
import { px, hash, type Ctx } from './people.js';
import { WALL_H, type Layout } from './layout.js';
import type { AssetPack } from './sprites.js';
import { drawRoomsBack, type RoomFx } from './annex.js';

export interface BoardTask {
  id: string;
  title: string;
  status: string;
}
const NOTE: Record<string, Col> = {
  proposed: 'yellow',
  claimed: 'orange',
  running: 'sky',
  review: 'purple',
  done: 'green',
  failed: 'red',
  blocked: 'pink',
  cancelled: 'paper',
};

function noise(x: number, y: number): number {
  return hash(`${x},${y}`) & 15;
}

export function drawFloor(c: Ctx, L: Layout): void {
  const { lw, lh } = L;
  px(c, 'floor', 0, WALL_H, lw, lh - WALL_H);
  // Riveted steel plates, 16x16, with a grating strip every fourth row.
  for (let y = WALL_H; y < lh; y += 16) {
    px(c, 'floorDk', 0, y, lw, 1);
    const grate = Math.floor((y - WALL_H) / 16) % 4 === 3;
    for (let x = 0; x < lw; x += 16) {
      px(c, 'floorDk', x, y, 1, Math.min(16, lh - y));
      px(c, 'floorHi', x + 2, y + 2);
      px(c, 'floorHi', x + 13, y + 2);
      px(c, 'floorHi', x + 2, y + 13);
      px(c, 'floorHi', x + 13, y + 13);
      if (grate) for (let g = 4; g < 13; g += 2) px(c, 'floorDk', x + 3, y + g, 10, 1);
      else if (noise(x, y) < 4) px(c, 'floorHi', x + 5, y + 6, 6, 1);
    }
  }
}

export interface WallPlan {
  shelf: number;
  porthole1: number;
  board: number | null;
  porthole2: number;
  cork: number | null;
  poster: number | null;
}
/** Where the wall furniture goes. Asymmetric on purpose: shelf and board over the desks, porthole and cork board over the common zone. */
export function wallPlan(L: Layout): WallPlan {
  const zx = L.zone.x - 14; // start of the corridor
  const room = zx;
  const porthole1 = 38;
  const boardC = Math.round(room * 0.58);
  const board = boardC - 28 > porthole1 + 30 && boardC + 28 < zx - 4 ? boardC : null;
  const poster = board === null && room > 110 ? Math.round((porthole1 + 26 + zx) / 2) - 6 : null;
  const porthole2 = L.zone.x + 2;
  const cork = L.zone.w >= 76 ? L.zone.x + 30 : null;
  return { shelf: 4, porthole1, board, porthole2, cork, poster };
}

/** Light is handled by the atmosphere pass (draw.ts); this stays as a hook for a faint floor tint. */
export function drawLight(_c: Ctx, _L: Layout): void {
  /* intentionally empty */
}

function porthole(c: Ctx, x: number, y: number, now: number, still: boolean): void {
  // brass ring, round water view (corners cut), a fish and rising bubbles
  px(c, 'woodDk', x + 3, y, 20, 24);
  px(c, 'woodDk', x, y + 3, 26, 18);
  px(c, 'woodHi', x + 4, y + 1, 18, 22);
  px(c, 'woodHi', x + 1, y + 4, 24, 16);
  px(c, 'blue', x + 4, y + 4, 18, 16);
  px(c, 'blue', x + 3, y + 6, 20, 12);
  px(c, 'blue', x + 6, y + 3, 14, 18);
  px(c, 'teal', x + 4, y + 11, 18, 9);
  px(c, 'teal', x + 3, y + 12, 20, 6);
  px(c, 'sky', x + 7, y + 4, 8, 1);
  px(c, 'sky', x + 5, y + 6, 1, 3);
  px(c, 'green', x + 7, y + 17, 2, 3);
  px(c, 'green', x + 17, y + 16, 2, 4); // weed
  const t = still ? 0 : now / 1000;
  const fx = x + 5 + Math.floor((t * 4 + x) % 28);
  if (fx < x + 21 && fx > x + 4) {
    px(c, 'orange', fx, y + 9, 3, 2);
    px(c, 'orange', fx - 1, y + 8, 1, 1);
    px(c, 'ink', fx + 2, y + 9);
  }
  for (let i = 0; i < 2; i++) {
    const by = y + 18 - Math.floor((t * 3 + i * 7 + x) % 14);
    if (by > y + 4) px(c, 'sky', x + 12 + i * 4, by);
  }
  px(c, 'woodDk', x + 12, y + 11, 2, 2); // bolts on the ring
  px(c, 'woodDk', x + 4, y + 4);
  px(c, 'woodDk', x + 21, y + 4);
  px(c, 'woodDk', x + 4, y + 19);
  px(c, 'woodDk', x + 21, y + 19);
}

const JARS: Col[] = ['green', 'teal', 'pink', 'orange', 'sky', 'purple'];
function shelf(c: Ctx, x: number, w: number): void {
  px(c, 'woodDk', x, 6, w, 34);
  for (let s = 0; s < 3; s++) {
    const y = 8 + s * 9;
    px(c, 'ink', x + 1, y, w - 2, 8);
    let jx = x + 2,
      i = s * 5 + x;
    while (jx < x + w - 4) {
      const k = hash(String(i));
      if (k % 6 !== 0) {
        const col = JARS[k % JARS.length]!;
        px(c, col, jx, y + 3, 3, 5);
        px(c, 'paper', jx, y + 2, 3, 1);
        px(c, 'white', jx, y + 3, 1, 4);
        if (k % 4 === 0) px(c, 'ink', jx + 1, y + 5, 1, 1);
      }
      jx += 4;
      i++;
    }
    px(c, 'woodHi', x + 1, y + 8, w - 2, 1);
  }
  px(c, 'woodHi', x, 6, w, 1);
}

function poster(c: Ctx, x: number, y: number, kind: 0 | 1): void {
  px(c, 'woodDk', x, y, 12, 16);
  px(c, 'ink', x + 1, y + 1, 10, 14);
  if (kind === 0) {
    // sonar
    px(c, 'rugB', x + 2, y + 3, 8, 8);
    px(c, 'ink', x + 3, y + 4, 6, 6);
    px(c, 'rugB', x + 5, y + 6, 2, 2);
    px(c, 'green', x + 6, y + 6, 3, 1);
    px(c, 'green', x + 8, y + 4, 1, 1);
    px(c, 'rugC', x + 2, y + 12, 8, 1);
  } else {
    // fish chart
    px(c, 'paper', x + 2, y + 2, 8, 12);
    px(c, 'orange', x + 3, y + 4, 4, 2);
    px(c, 'orange', x + 7, y + 4, 1, 2);
    px(c, 'teal', x + 3, y + 8, 5, 2);
    px(c, 'ink', x + 3, y + 11, 6, 1);
    px(c, 'metal', x + 3, y + 13, 3, 1);
  }
}

function board(c: Ctx, cx: number, tasks: readonly BoardTask[]): void {
  const x = cx - 28,
    y = 4,
    w = 56,
    h = 32;
  px(c, 'woodDk', x, y, w, h);
  px(c, 'wood', x + 2, y + 2, w - 4, h - 4);
  px(c, 'woodHi', x + 2, y + 2, w - 4, 1);
  for (let i = 0; i < 15; i++) {
    const col = i % 5,
      row = Math.floor(i / 5);
    const nx = x + 4 + col * 10,
      ny = y + 4 + row * 9;
    const t = tasks[i];
    if (!t) {
      if (i === 0 && tasks.length === 0) px(c, 'woodDk', nx + 2, ny + 2, 4, 1);
      continue;
    }
    px(c, NOTE[t.status] ?? 'yellow', nx, ny, 8, 7);
    px(c, 'ink', nx + 1, ny + 2, 5, 1);
    px(c, 'ink', nx + 1, ny + 4, 3, 1);
    px(c, 'red', nx + 3, ny, 2, 1); // pin
    if (t.status === 'done') px(c, 'white', nx + 6, ny + 5);
  }
}

export function drawWall(
  c: Ctx,
  L: Layout,
  tasks: readonly BoardTask[],
  now: number,
  still: boolean,
  pack?: AssetPack,
): void {
  const { lw } = L;
  px(c, 'wall', 0, 0, lw, WALL_H);
  for (let x = 0; x < lw; x += 20) {
    px(c, 'wallLo', x, 0, 1, 31);
    px(c, 'wallHi', x + 2, 4, 1, 1);
    px(c, 'wallHi', x + 2, 28, 1, 1);
    px(c, 'wallHi', x + 17, 4, 1, 1);
    px(c, 'wallHi', x + 17, 28, 1, 1);
  }
  px(c, 'metal', 0, 1, lw, 2);
  px(c, 'wallHi', 0, 1, lw, 1);
  px(c, 'ink', 0, 3, lw, 1); // pipe along the ceiling
  for (let x = 10; x < lw; x += 40) px(c, 'metal', x, 0, 2, 4);
  px(c, 'wallLo', 0, 31, lw, 9);
  px(c, 'wallHi', 0, 31, lw, 1);
  for (let x = 2; x < lw; x += 16) {
    px(c, 'wallHi', x, 33, 12, 1);
    px(c, 'wall', x, 34, 12, 4);
    px(c, 'yellow', x, 36, 4, 1);
    px(c, 'ink', x + 4, 36, 4, 1);
    px(c, 'yellow', x + 8, 36, 4, 1);
  } // hazard stripe
  px(c, 'ink', 0, 38, lw, 2);
  const p = wallPlan(L);
  shelf(c, p.shelf, 26);
  if (p.poster !== null) poster(c, p.poster, 8, 0);
  porthole(c, p.porthole1, 5, now, still);
  porthole(c, p.porthole2, 5, now + 3000, still);
  if (p.board !== null) board(c, p.board, tasks);
  if (p.cork !== null) {
    if (pack?.props) {
      c.drawImage(pack.props, 96, 96, 46, 32, p.cork, 4, 46, 32);
      px(c, 'ink', p.cork + 46, 4, 1, 32);
    } else {
      px(c, 'woodDk', p.cork, 4, 46, 32);
      px(c, 'orange', p.cork + 2, 6, 42, 28);
      px(c, 'paper', p.cork + 6, 9, 10, 13);
      px(c, 'paper', p.cork + 22, 12, 12, 9);
    }
  }
}

/** Common zone: the kitchen on top, the lounge below, a wall with two door gaps on the corridor side (see annex.ts). */
export function drawZone(
  c: Ctx,
  L: Layout,
  now: number,
  still: boolean,
  _pack?: AssetPack,
  fx?: Partial<RoomFx>,
): void {
  drawRoomsBack(c, L, { now, still, coffeeAge: null, radioAge: null, tvOn: false, ...fx });
  px(c, 'rugC', L.lane - 11, L.lh - 5, 22, 4);
  px(c, 'rugA', L.lane - 10, L.lh - 4, 20, 2); // door mat
}

function sofa(c: Ctx, x: number, y: number): void {
  px(c, 'floorDk', x + 1, y + 13, 30, 2); // shadow, lower right
  px(c, 'orange', x, y, 30, 6);
  px(c, 'yellow', x, y, 30, 1); // back
  px(c, 'orange', x, y + 5, 4, 8);
  px(c, 'orange', x + 26, y + 5, 4, 8); // arms
  px(c, 'red', x + 4, y + 6, 22, 6);
  px(c, 'orange', x + 4, y + 6, 22, 1); // seat cushions
  px(c, 'orange', x + 15, y + 6, 1, 6);
  px(c, 'sky', x + 5, y + 3, 4, 4);
  px(c, 'teal', x + 5, y + 6, 4, 1); // pillow
}

function floorLamp(c: Ctx, x: number, y: number, now: number, still: boolean): void {
  px(c, 'metal', x, y + 6, 1, 12);
  px(c, 'void2', x - 2, y + 18, 5, 1);
  px(c, 'pink', x - 2, y, 5, 6);
  px(c, 'white', x - 2, y, 5, 1);
  px(c, 'pink', x - 1, y + 6, 1, 3);
  px(c, 'pink', x + 1, y + 6, 1, 4); // jellyfish lamp
  if (!still && Math.floor(now / 3000) % 7 === 0) px(c, 'white', x, y + 2);
  // warm light on the floor: dither to the lower right
  for (let i = 0; i < 9; i++)
    for (let j = 0; j < 9 - i; j++) if (((i + j) & 1) === 0) px(c, 'floorHi', x + 2 + j, y + 19 + i);
}

const rect = (
  c: Ctx,
  p: AssetPack | undefined,
  sx: number,
  sy: number,
  w: number,
  h: number,
  dx: number,
  dy: number,
): void => {
  if (p?.props) c.drawImage(p.props, sx, sy, w, h, dx, dy, w, h);
};
const shadow = (c: Ctx, x: number, y: number, w: number): void => {
  for (let i = 1; i < w - 1; i += 2) px(c, 'floorDk', x + i, y);
};

/** Reading corner under the desks: sofa and lamp (code), cabinet, plants, books, rack, bin (free tilemap). Irregular spacing, no mirror. */
export function drawBand(c: Ctx, L: Layout, now: number, still: boolean, pack?: AssetPack): void {
  const b = L.band;
  if (!b) return;
  const foot = b.y + Math.min(b.h - 5, 40);
  type Item = { w: number; draw: (x: number) => void };
  const items: Item[] = [
    {
      w: 52,
      draw: (x) => {
        // rug, sofa and a floor lamp
        px(c, 'rugB', x, foot - 20, 50, 20);
        px(c, 'rugA', x + 2, foot - 18, 46, 16);
        sofa(c, x + 4, foot - 17);
        floorLamp(c, x + 46, foot - 28, now, still);
      },
    },
    {
      w: 26,
      draw: (x) => {
        rect(c, pack, 35, 100, 26, 28, x, foot - 28);
        shadow(c, x + 3, foot, 20);
      },
    },
    {
      w: 32,
      draw: (x) => {
        rect(c, pack, 0, 0, 32, 30, x, foot - 30);
        shadow(c, x + 2, foot, 28);
      },
    },
    {
      w: 22,
      draw: (x) => {
        rect(c, pack, 38, 74, 22, 22, x, foot - 22);
        shadow(c, x + 2, foot, 18);
      },
    },
    {
      w: 31,
      draw: (x) => {
        rect(c, pack, 0, 98, 31, 30, x, foot - 30);
        shadow(c, x + 2, foot, 27);
      },
    },
    {
      w: 12,
      draw: (x) => {
        rect(c, pack, 82, 108, 12, 20, x, foot - 20);
        shadow(c, x, foot, 12);
      },
    },
    {
      w: 26,
      draw: (x) => {
        rect(c, pack, 35, 100, 26, 28, x, foot - 28);
        shadow(c, x + 3, foot, 20);
      },
    },
  ];
  const usable = pack?.props ? items : items.slice(0, 1);
  let x = b.x + 6;
  usable.forEach((it, i) => {
    if (x + it.w > b.x + b.w) return;
    it.draw(x);
    x += it.w + 5 + ((i * 7) % 9);
  });
}
