// Characters: 8 silhouettes (hair, hat, glasses, clothes) plus role marks. About 3 heads tall, 4 directions, 4-frame walk.
// Everything is drawn with 1-pixel rectangles from the 32-colour palette.
import { PAL, type Col } from './palette.js';
import type { Dir } from './layout.js';

export type Ctx = CanvasRenderingContext2D;
export const px = (c: Ctx, col: Col, x: number, y: number, w = 1, h = 1): void => {
  c.fillStyle = PAL[col];
  c.fillRect(Math.round(x), Math.round(y), w, h);
};

export type HairStyle = 'short' | 'long' | 'bun' | 'curly' | 'pony' | 'crop';
export type Hat = 'none' | 'beret' | 'cap' | 'beanie';
export interface Look {
  skin: Col;
  hair: Col;
  style: HairStyle;
  hat: Hat;
  hatCol: Col;
  glasses: boolean;
  top: Col;
  pants: Col;
}

export const SPRITE_KEYS = [
  'lead',
  'worker-1',
  'worker-2',
  'worker-3',
  'worker-4',
  'worker-5',
  'worker-6',
  'worker-7',
] as const;

export const LOOKS: readonly Look[] = [
  {
    skin: 'skin1',
    hair: 'hairDk',
    style: 'short',
    hat: 'none',
    hatCol: 'red',
    glasses: true,
    top: 'white',
    pants: 'void2',
  },
  {
    skin: 'skin2',
    hair: 'hairBr',
    style: 'long',
    hat: 'beret',
    hatCol: 'red',
    glasses: false,
    top: 'blue',
    pants: 'rugA',
  },
  {
    skin: 'skin3',
    hair: 'hairDk',
    style: 'curly',
    hat: 'none',
    hatCol: 'red',
    glasses: false,
    top: 'green',
    pants: 'wallHi',
  },
  {
    skin: 'skin1',
    hair: 'hairBl',
    style: 'bun',
    hat: 'none',
    hatCol: 'red',
    glasses: true,
    top: 'orange',
    pants: 'void2',
  },
  {
    skin: 'skin2',
    hair: 'hairDk',
    style: 'short',
    hat: 'cap',
    hatCol: 'blue',
    glasses: false,
    top: 'purple',
    pants: 'wallHi',
  },
  {
    skin: 'skin1',
    hair: 'hairBr',
    style: 'pony',
    hat: 'none',
    hatCol: 'red',
    glasses: false,
    top: 'pink',
    pants: 'rugA',
  },
  {
    skin: 'skin3',
    hair: 'hairDk',
    style: 'crop',
    hat: 'beanie',
    hatCol: 'yellow',
    glasses: false,
    top: 'teal',
    pants: 'void2',
  },
  {
    skin: 'skin2',
    hair: 'hairBl',
    style: 'long',
    hat: 'none',
    hatCol: 'red',
    glasses: true,
    top: 'red',
    pants: 'wallHi',
  },
];

export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
export function lookFor(spriteKey: string): Look {
  const i = (SPRITE_KEYS as readonly string[]).indexOf(spriteKey);
  return LOOKS[i >= 0 ? i : hash(spriteKey) % LOOKS.length]!;
}

export type RoleMark = 'pointer' | 'hoodie' | 'lens' | 'none';
export function roleMark(role: string): RoleMark {
  if (role === 'coordinator') return 'pointer';
  if (role === 'frontend' || role === 'backend' || role === 'dev') return 'hoodie';
  if (role === 'reviewer' || role === 'tests') return 'lens';
  return 'none';
}

export interface Pose {
  /** Head offset in pixels (breathing, tilt). */
  hx: number;
  hy: number;
  /** Arm mode for a seated person. */
  arm: 'type' | 'chin' | 'raise' | 'down' | 'stretch';
  armFrame: number;
}

/** Head 8x8 at (x,y). `dir` is the way the face points. */
export function drawHead(
  c: Ctx,
  look: Look,
  mark: RoleMark,
  x: number,
  y: number,
  dir: Dir,
  opts: { down?: boolean } = {},
): void {
  const { skin, hair, style, hat, hatCol } = look;
  const side = dir === 'E' || dir === 'W';
  const f = dir === 'W' ? -1 : 1;
  // Mirror helper for W by drawing E with x flipped around the head centre.
  const X = (dx: number, w = 1): number => (dir === 'W' ? x + 8 - dx - w : x + dx);
  const hood = mark === 'hoodie';
  px(c, skin, x + 1, y + 1, 6, 7);
  if (dir === 'N') {
    px(c, hair, x, y, 8, 8);
    px(c, skin, x + 2, y + 7, 4, 1);
  } else if (dir === 'S') {
    px(c, hair, x, y, 8, 3);
    px(c, hair, x, y + 3, 1, 3);
    px(c, hair, x + 7, y + 3, 1, 3);
    px(c, skin, x, y + 3, 1, 0);
    px(c, 'ink', x + 2, y + 4);
    px(c, 'ink', x + 5, y + 4);
    px(c, skin === 'skin3' ? 'red' : 'skin3', x + 3, y + 6, 2, 1);
    if (look.glasses) {
      px(c, 'metal', x + 1, y + 4, 3, 1);
      px(c, 'metal', x + 4, y + 4, 3, 1);
      px(c, 'ink', x + 2, y + 4);
      px(c, 'ink', x + 5, y + 4);
    }
  } else {
    // profile facing E (mirrored for W)
    px(c, hair, X(0, 5), y, 5, 8 - 2); // back of head
    px(c, hair, X(1, 7), y, 7, 2); // top
    px(c, skin, X(5, 2), y + 2, 2, 5); // face
    px(c, 'ink', X(5), y + 4);
    px(c, skin, X(7), y + 5); // nose
    px(c, skin === 'skin3' ? 'red' : 'skin3', X(5), y + 6);
    if (look.glasses) {
      px(c, 'metal', X(4, 3), y + 4);
      px(c, 'ink', X(5), y + 4);
    }
    void f;
  }
  // hair styles
  if (style === 'long') {
    if (dir === 'S' || dir === 'N') {
      px(c, hair, x, y + 3, 1, 5);
      px(c, hair, x + 7, y + 3, 1, 5);
    } else px(c, hair, X(0, 3), y + 6, 3, 3);
  } else if (style === 'bun') px(c, hair, dir === 'S' || dir === 'N' ? x + 3 : X(1, 3), y - 2, 3, 2);
  else if (style === 'curly') {
    px(c, hair, x - 1, y + 1, 1, 4);
    px(c, hair, x + 8, y + 1, 1, 4);
    px(c, hair, x + 1, y - 1, 6, 1);
  } else if (style === 'pony') px(c, hair, dir === 'E' ? x - 2 : dir === 'W' ? x + 8 : x + 7, y + 2, 2, 5);
  // hats
  if (hat === 'beret') {
    px(c, hatCol, x, y - 1, 8, 2);
    px(c, hatCol, x + 1, y - 2, 5, 1);
    px(c, hatCol, dir === 'W' ? x + 6 : x + 1, y - 3, 1, 1);
  } else if (hat === 'cap') {
    px(c, hatCol, x, y - 1, 8, 3);
    if (side) px(c, hatCol, dir === 'E' ? x + 8 : x - 2, y + 1, 2, 1);
    else px(c, hatCol, x + 1, y + 2, 6, 1);
  } else if (hat === 'beanie') {
    px(c, hatCol, x, y - 1, 8, 3);
    px(c, 'white', x + 3, y - 2, 2, 1);
  }
  // role marks on the head
  if (mark === 'hoodie') {
    px(c, 'void2', x - 1, y + 5, 1, 4);
    px(c, 'void2', x + 8, y + 5, 1, 4);
    // headphones
    px(c, 'ink', x, y - 1, 8, 1);
    px(c, 'metal', side ? (dir === 'E' ? x + 3 : x + 3) : x - 1, y + 3, 2, 3);
    if (!side) px(c, 'metal', x + 7, y + 3, 2, 3);
  }
  if (opts.down) px(c, 'ink', x + 2, y + 7, 4, 0);
  void hood;
}

/** Standing / walking figure. (x,y) is the foot centre. */
export function drawWalker(
  c: Ctx,
  look: Look,
  mark: RoleMark,
  x: number,
  y: number,
  dir: Dir,
  frame: number,
  shadow = true,
): void {
  const bob = frame % 2 === 1 ? 1 : 0;
  const fx = Math.round(x),
    top = Math.round(y) - 23 + bob;
  if (shadow) for (let i = -3; i <= 3; i++) if ((i & 1) === 0) px(c, 'floorDk', fx + i, Math.round(y), 1, 1);
  const shirt = mark === 'hoodie' ? look.top : look.top;
  const side = dir === 'E' || dir === 'W';
  const bx = fx - 4;
  if (!side) {
    // legs
    const l = frame === 0 ? 1 : frame === 2 ? -1 : 0;
    px(c, look.pants, bx + 1, top + 17, 3, 6 - (l > 0 ? 1 : 0));
    px(c, look.pants, bx + 4, top + 17, 3, 6 - (l < 0 ? 1 : 0));
    px(c, 'ink', bx + 1, top + 23 - (l > 0 ? 1 : 0), 3, 1);
    px(c, 'ink', bx + 4, top + 23 - (l < 0 ? 1 : 0), 3, 1);
    // torso and arms (swing)
    px(c, shirt, bx, top + 8, 8, 9);
    px(c, 'ink', bx + 1, top + 16, 6, 1);
    const sw = frame === 0 ? 1 : frame === 2 ? -1 : 0;
    px(c, shirt, bx - 1, top + 9 + sw, 1, 5);
    px(c, look.skin, bx - 1, top + 14 + sw, 1, 2);
    px(c, shirt, bx + 8, top + 9 - sw, 1, 5);
    px(c, look.skin, bx + 8, top + 14 - sw, 1, 2);
    if (dir === 'S' && mark === 'hoodie') {
      px(c, 'void2', bx + 2, top + 8, 4, 1);
      px(c, 'ink', bx + 3, top + 9, 1, 3);
      px(c, 'ink', bx + 4, top + 9, 1, 3);
    }
  } else {
    const f = dir === 'E' ? 1 : -1;
    const cx = fx;
    const a = frame === 0 ? 2 : frame === 2 ? -2 : 0;
    // two legs apart
    px(c, look.pants, cx - 1 + a * f, top + 17, 3, 6);
    px(c, look.pants, cx - 1 - a * f, top + 17, 3, 6);
    px(c, 'ink', cx - 1 + a * f + (f > 0 ? 1 : 0), top + 23, 3, 1);
    px(c, 'ink', cx - 1 - a * f + (f > 0 ? 1 : 0), top + 23, 3, 1);
    px(c, shirt, cx - 3, top + 8, 6, 9);
    px(c, 'ink', cx - 3, top + 16, 6, 1);
    px(c, shirt, cx - 1 - a * f, top + 9, 2, 5);
    px(c, look.skin, cx - 1 - a * f, top + 14, 2, 2);
  }
  drawHead(c, look, mark, fx - 4, top, dir);
  if (mark === 'pointer') {
    px(c, 'woodHi', fx + (dir === 'W' ? -9 : 6), top + 4, 1, 14);
    px(c, 'red', fx + (dir === 'W' ? -9 : 6), top + 3, 1, 1);
  }
  if (mark === 'lens') {
    const lx = fx + (dir === 'W' ? -8 : 5);
    px(c, 'metal', lx, top + 12, 3, 3);
    px(c, 'sky', lx + 1, top + 13);
    px(c, 'woodDk', lx + (dir === 'W' ? -1 : 3), top + 15, 1, 3);
  }
}
