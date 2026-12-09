// Pixel art for the office cat, drawn with rectangles. Original; no image files. Faces east; west is the mirror image.
import { CAT_W, type CatPose } from './cat.js';

const COLORS: Record<string, string> = {
  o: '#c8843c', // fur
  d: '#7a4a1e', // stripes, paws
  b: '#f1d9a8', // chest
  e: '#1b1b1b', // eye
  n: '#e58a8a', // nose
};

const SIT = [
  '.o..o......',
  '.oooo......',
  '.oeoeo.....',
  '.oonoo.....',
  '..oooo.....',
  '.ooooooo...',
  '.obbooood..',
  '.obbooood..',
  '.ddddddd.d.',
];
const WALK_A = ['......o.o...', '......ooo...', '..ooooeoo...', '.dooooonoo..', '.oooooooo...', '.d.d..d.d...'];
const WALK_B = ['......o.o...', '......ooo...', '..ooooeoo...', 'dooooooon...', '.oooooooo...', '..d.dd.d....'];
const HOP = ['......o.o...', '......ooo...', '.dooooeoo...', 'dooooooon...', '..oooooo....', '...d..d.....'];
const HEART = ['.r.r.', 'rrrrr', 'rrrrr', '.rrr.', '..r..'];

function blit(
  c: CanvasRenderingContext2D,
  rows: readonly string[],
  x: number,
  y: number,
  flip: boolean,
  w: number,
): void {
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      const col = row[i] === 'r' ? '#e0556a' : COLORS[row[i]!];
      if (!col) continue;
      c.fillStyle = col;
      c.fillRect(Math.round(flip ? x + w - 1 - i : x + i), Math.round(y + j), 1, 1);
    }
  });
}

/** Draws the cat with its feet at (pose.x, pose.y) in logical pixels. */
export function drawCat(c: CanvasRenderingContext2D, pose: CatPose): void {
  const rows = pose.mode === 'sit' ? SIT : pose.mode === 'hop' ? HOP : pose.frame === 0 ? WALK_A : WALK_B;
  const w = rows[0]!.length;
  const flip = pose.dir === 'W';
  c.fillStyle = 'rgba(0,0,0,0.28)'; // shadow stays on the floor while the cat is in the air
  c.fillRect(Math.round(pose.x - CAT_W / 2 + 1), Math.round(pose.y - 1), CAT_W - 2, 2);
  blit(c, rows, pose.x - w / 2, pose.y - rows.length - pose.lift + 1, flip, w);
  if (pose.heart) blit(c, HEART, pose.x - 2, pose.y - rows.length - 8 - pose.lift, false, 5);
}
