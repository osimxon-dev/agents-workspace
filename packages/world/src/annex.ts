// The kitchen and the lounge, drawn with code only (no images, no pack props). The work room stays in room.ts.
// Two layers: "back" (floors, walls, furniture) before the people, "front" (sofa back) after them so a seated worker
// is half behind it.
import { PAL, ROOM } from './palette.js';
import { DOOR_HALF, WALL_H, WALL_T, type Layout, type Zone } from './layout.js';
import type { Ctx } from './people.js';

export interface RoomFx {
  now: number;
  still: boolean;
  /** Milliseconds since a click on the coffee machine / radio, or null. */
  coffeeAge: number | null;
  radioAge: number | null;
  tvOn: boolean;
}

const fill = (c: Ctx, css: string, x: number, y: number, w = 1, h = 1): void => {
  if (w <= 0 || h <= 0) return;
  c.fillStyle = css;
  c.fillRect(Math.round(x), Math.round(y), w, h);
};

function checker(c: Ctx, r: Zone, a: string, b: string): void {
  fill(c, a, r.x, r.y, r.w, r.h);
  for (let y = 0; y < r.h; y += 4)
    for (let x = 0; x < r.w; x += 4)
      if (((x + y) / 4) % 2 === 0) fill(c, b, r.x + x, r.y + y, Math.min(4, r.w - x), Math.min(4, r.h - y));
}

/** Wall pieces and door frames. The gaps between the pieces are the doors. */
function walls(c: Ctx, L: Layout): void {
  for (const w of L.walls) {
    fill(c, ROOM.partition, w.x, w.y, w.w, w.h);
    if (w.w > w.h) {
      fill(c, ROOM.partitionHi, w.x, w.y, w.w, 1);
      fill(c, PAL.ink, w.x, w.y + w.h - 1, w.w, 1);
    } else {
      fill(c, ROOM.partitionHi, w.x, w.y, 1, w.h);
      fill(c, PAL.ink, w.x + w.w - 1, w.y, 1, w.h);
    }
  }
  for (const d of Object.values(L.doors)) {
    fill(c, ROOM.doorFrame, d.x - 1, d.y - DOOR_HALF - 1, WALL_T + 2, 2);
    fill(c, ROOM.doorFrame, d.x - 1, d.y + DOOR_HALF - 1, WALL_T + 2, 2);
    // a doormat in the gap, so the opening reads as a door
    fill(c, PAL.rugA, d.x - 2, d.y - DOOR_HALF + 2, 6, DOOR_HALF * 2 - 3);
    fill(c, PAL.rugB, d.x - 1, d.y - DOOR_HALF + 3, 1, DOOR_HALF * 2 - 5);
  }
}

function coffeeMachine(c: Ctx, L: Layout, fx: RoomFx): void {
  const p = L.props.coffee;
  const x = p.x + 1,
    top = p.y + 1;
  fill(c, PAL.metal, x, top, 10, 11);
  fill(c, PAL.wallHi, x, top, 10, 1);
  fill(c, PAL.ink, x + 1, top + 2, 8, 4);
  fill(c, fx.coffeeAge !== null ? ROOM.tvGlowC : PAL.orange, x + 2, top + 3, 3, 1);
  fill(c, fx.coffeeAge !== null ? PAL.green : PAL.red, x + 7, top + 3);
  fill(c, PAL.ink, x + 4, top + 7, 2, 2); // nozzle
  fill(c, PAL.void2, x + 1, top + 10, 8, 1); // drip tray
  const cupY = top + 8;
  fill(c, PAL.white, x + 11, cupY, 3, 3);
  fill(c, PAL.woodDk, x + 12, cupY + 1);
  if (fx.coffeeAge !== null) {
    fill(c, PAL.woodDk, x + 4, cupY, 2, 2); // coffee falls
    const t = fx.still ? 0 : Math.floor(fx.now / 220);
    for (let i = 0; i < 3; i++) {
      const rise = (t + i * 2) % 6;
      fill(c, ROOM.steam, x + 11 + ((i + t) % 2), cupY - 2 - rise, 1, 1);
    }
  } else if (!fx.still && Math.floor(fx.now / 1400) % 4 === 0) {
    fill(c, ROOM.steam, x + 12, cupY - 2); // a lazy wisp
  }
}

function fridge(c: Ctx, x: number, y: number): void {
  fill(c, PAL.floorDk, x + 1, y + 21, 10, 1);
  fill(c, ROOM.fridge, x, y, 10, 21);
  fill(c, ROOM.fridgeDk, x, y + 8, 10, 1);
  fill(c, ROOM.fridgeDk, x + 8, y + 2, 1, 4);
  fill(c, ROOM.fridgeDk, x + 8, y + 11, 1, 6);
  fill(c, PAL.white, x, y, 10, 1);
  fill(c, PAL.orange, x + 2, y + 3, 2, 2); // magnets
  fill(c, PAL.green, x + 5, y + 12, 2, 1);
}

function kitchen(c: Ctx, L: Layout, fx: RoomFx): void {
  const k = L.rooms.kitchen;
  const wx = L.walls[0]?.x ?? k.x - 3;
  const floor = { x: wx + WALL_T, y: WALL_H, w: L.lw - wx - WALL_T, h: k.y + k.h - WALL_H };
  checker(c, floor, ROOM.kitchenTile, ROOM.kitchenTileHi);
  // The wall behind the kitchen: a warm wash over the shared wall, then the counter on top of it.
  c.globalAlpha = 0.4; // not 0.5: that is GUEST_ALPHA, which tests use to spot guests
  fill(c, ROOM.kitchenWall, floor.x, 0, floor.w, WALL_H);
  c.globalAlpha = 1;
  fill(c, ROOM.kitchenWallHi, floor.x, WALL_H - 3, floor.w, 1);
  const right = k.x + k.w;
  fill(c, ROOM.counterHi, k.x, k.y, k.w, 6);
  fill(c, ROOM.counter, k.x, k.y + 6, k.w, 7);
  fill(c, PAL.woodDk, k.x, k.y + 13, k.w, 1);
  for (let x = k.x + 20; x < right - 12; x += 14) fill(c, PAL.woodDk, x, k.y + 6, 1, 7);
  coffeeMachine(c, L, fx);
  fridge(c, right - 11, k.y - 8);
  // round table with two stools
  const a = L.spots[1],
    b = L.spots[2];
  if (a && b) {
    const tx = Math.round((a.x + b.x) / 2),
      ty = a.y - 3;
    fill(c, PAL.floorDk, tx - 6, ty + 8, 14, 1);
    fill(c, PAL.woodDk, tx - 1, ty + 4, 3, 4);
    fill(c, PAL.woodHi, tx - 7, ty - 2, 14, 6);
    fill(c, PAL.wood, tx - 7, ty + 3, 14, 1);
    fill(c, PAL.white, tx - 3, ty - 1, 2, 2); // a mug
    fill(c, PAL.orange, tx + 2, ty, 3, 1);
    for (const s of [a, b]) {
      fill(c, PAL.void2, s.x - 3, s.y - 1, 6, 3);
      fill(c, PAL.metal, s.x - 3, s.y - 1, 6, 1);
    }
  }
}

function tv(c: Ctx, L: Layout, fx: RoomFx): void {
  const p = L.props.tv;
  fill(c, PAL.ink, p.x, p.y, p.w, p.h - 3);
  fill(c, PAL.metal, p.x, p.y, p.w, 1);
  const sx = p.x + 1,
    sy = p.y + 1,
    sw = p.w - 2,
    sh = p.h - 5;
  if (!fx.tvOn) {
    fill(c, PAL.void2, sx, sy, sw, sh);
    fill(c, PAL.wallLo, sx + 1, sy + 1, 4, 1); // a faint reflection
  } else {
    const t = fx.still ? 0 : Math.floor(fx.now / 700);
    const cols = [ROOM.tvGlowA, ROOM.tvGlowB, ROOM.tvGlowC, PAL.sky];
    for (let i = 0; i < 6; i++) fill(c, cols[(i + t) % cols.length]!, sx + i * 3, sy, 3, sh);
    fill(c, PAL.ink, sx, sy + sh - 3, sw, 3);
    fill(c, PAL.white, sx + 2 + (t % 8), sy + sh - 2, 3, 1); // a subtitle bar
  }
  fill(c, PAL.ink, p.x + p.w / 2 - 3, p.y + p.h - 3, 6, 1); // stand
  fill(c, PAL.metal, p.x + p.w / 2 - 5, p.y + p.h - 2, 10, 1);
}

function radio(c: Ctx, L: Layout, fx: RoomFx): void {
  const p = L.props.radio;
  fill(c, PAL.woodDk, p.x - 1, p.y + 7, p.w + 2, 1); // a little shelf
  fill(c, PAL.wood, p.x, p.y + 1, p.w, 6);
  fill(c, PAL.woodHi, p.x, p.y + 1, p.w, 1);
  fill(c, PAL.ink, p.x + 1, p.y + 2, 4, 4);
  fill(c, PAL.metal, p.x + 2, p.y + 3, 2, 2);
  fill(c, PAL.orange, p.x + 6, p.y + 3, 3, 1);
  fill(c, PAL.metal, p.x + 8, p.y - 3, 1, 4); // aerial
  if (fx.radioAge !== null) {
    const t = fx.still ? 3 : fx.now / 600;
    for (let i = 0; i < 3; i++) {
      const phase = (t + i * 1.7) % 5;
      const nx = p.x + 2 + i * 3 + Math.round(Math.sin(phase * 2) * 2);
      const ny = p.y - 3 - Math.round(phase * 3);
      fill(c, ROOM.note, nx, ny + 2, 2, 2); // note head
      fill(c, ROOM.note, nx + 1, ny - 1, 1, 3); // stem
    }
  }
}

function plant(c: Ctx, x: number, y: number): void {
  fill(c, PAL.floorDk, x + 1, y + 13, 8, 1);
  fill(c, PAL.woodDk, x + 1, y + 8, 7, 5);
  fill(c, PAL.wood, x + 1, y + 8, 7, 1);
  fill(c, PAL.green, x + 1, y + 2, 7, 6);
  fill(c, PAL.green, x + 3, y, 3, 3);
  fill(c, PAL.teal, x + 2, y + 3, 2, 3);
  fill(c, PAL.teal, x + 6, y + 4, 1, 3);
}

function bookcase(c: Ctx, x: number, y: number): void {
  fill(c, PAL.woodDk, x, y, 14, 22);
  fill(c, PAL.ink, x + 1, y + 1, 12, 20);
  const spines = [PAL.red, PAL.blue, PAL.yellow, PAL.green, PAL.purple, PAL.orange, PAL.pink];
  for (let s = 0; s < 3; s++) {
    const sy = y + 2 + s * 6;
    let bx = x + 2;
    for (let i = 0; bx < x + 12; i++) {
      const w = 1 + ((i + s) % 2);
      const lean = (i + s) % 3 === 0 ? 1 : 0;
      fill(c, spines[(i * 3 + s * 2) % spines.length]!, bx, sy + lean, w, 5 - lean);
      bx += w;
    }
    fill(c, PAL.wood, x + 1, sy + 5, 12, 1);
  }
}

function lounge(c: Ctx, L: Layout, fx: RoomFx): void {
  const r = L.rooms.lounge;
  const wx = L.walls[0]?.x ?? r.x - 3;
  const floor = { x: wx + WALL_T, y: r.y, w: L.lw - wx - WALL_T, h: r.h };
  fill(c, ROOM.loungeCarpet, floor.x, floor.y, floor.w, floor.h);
  for (let y = floor.y + 10; y < floor.y + floor.h; y += 4)
    for (let x = floor.x + (((y - floor.y) / 4) % 2) * 2; x < floor.x + floor.w; x += 4)
      fill(c, ROOM.loungeCarpetHi, x, y);
  // the wall behind the TV
  fill(c, ROOM.loungeWall, floor.x, r.y, floor.w, 10);
  fill(c, ROOM.loungeWallHi, floor.x, r.y + 9, floor.w, 1);
  for (let x = floor.x + 4; x < floor.x + floor.w; x += 8) fill(c, ROOM.loungeWallHi, x, r.y + 2, 1, 5);
  tv(c, L, fx);
  radio(c, L, fx);
  const s3 = L.spots[3],
    s4 = L.spots[4];
  if (s3 && s4) {
    const cx = Math.round((s3.x + s4.x) / 2);
    const y = s3.y;
    fill(c, PAL.rugB, cx - 20, y - 12, 40, 20); // rug
    fill(c, PAL.rugA, cx - 18, y - 10, 36, 16);
    fill(c, PAL.floorDk, cx - 14, y + 5, 30, 1);
    fill(c, ROOM.sofaDk, cx - 15, y - 9, 30, 12);
    fill(c, ROOM.sofa, cx - 12, y - 8, 24, 9); // seat
    fill(c, ROOM.sofaHi, cx - 12, y - 8, 24, 1);
    fill(c, ROOM.sofaDk, cx, y - 7, 1, 8);
    fill(c, ROOM.sofaHi, cx - 15, y - 9, 3, 1); // arms
    fill(c, ROOM.sofaHi, cx + 12, y - 9, 3, 1);
  }
  const bottom = r.y + r.h;
  plant(c, floor.x + 3, bottom - 16);
  if (r.w >= 40) bookcase(c, Math.min(r.x + r.w - 16, floor.x + 16), Math.max(r.y + 40, bottom - 26));
}

/** Everything that is behind the people. */
export function drawRoomsBack(c: Ctx, L: Layout, fx: RoomFx): void {
  kitchen(c, L, fx);
  lounge(c, L, fx);
  // the walls are drawn last so the floors end cleanly at them
  walls(c, L);
}

/** What stands in front of a seated worker: the back of the sofa. */
export function drawRoomsFront(c: Ctx, L: Layout): void {
  const s3 = L.spots[3],
    s4 = L.spots[4];
  if (!s3 || !s4) return;
  const cx = Math.round((s3.x + s4.x) / 2);
  const y = s3.y;
  fill(c, ROOM.sofaDk, cx - 15, y - 1, 30, 7);
  fill(c, ROOM.sofa, cx - 14, y, 28, 5);
  fill(c, ROOM.sofaHi, cx - 14, y, 28, 1);
  fill(c, ROOM.sofaDk, cx - 1, y + 1, 1, 4);
  fill(c, PAL.sky, cx - 11, y - 2, 3, 3); // a cushion
  fill(c, PAL.teal, cx - 11, y, 3, 1);
}
