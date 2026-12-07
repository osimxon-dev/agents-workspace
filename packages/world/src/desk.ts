// One workstation in local 40x40 coordinates, the person seated on the left facing right (towards the monitor).
import { behaviorFor, monitorOn } from './behavior.js';
import { drawFrame, type Character } from './sprites.js';
import { px, hash, drawHead, type Ctx, type Look, type RoleMark } from './people.js';
import type { AgentSession } from '@agentlounge/shared';
import { PAL, type Col } from './palette.js';

const CODE: Col[] = ['green', 'teal', 'yellow', 'pink', 'sky', 'orange'];

function screen(c: Ctx, status: string | undefined, now: number, still: boolean, seed: number): void {
  const x = 23,
    y = 12,
    w = 11,
    h = 10;
  const t = still ? 0 : Math.floor(now / 260);
  const line = (row: number, len: number, col: Col): void => px(c, col, x + 1, y + 1 + row * 2, len, 1);
  switch (status) {
    case 'typing': {
      px(c, 'ink', x, y, w, h);
      for (let r = 0; r < 4; r++) {
        const k = hash(`${seed}:${r + t}`);
        line(r, 2 + (k % 7), CODE[k % CODE.length]!);
      }
      px(c, 'white', x + 1 + (hash(`${seed}:${3 + t}`) % 7) + 2, y + 7, still || t % 2 ? 1 : 0, 1);
      break;
    }
    case 'running': {
      px(c, 'ink', x, y, w, h);
      px(c, 'green', x + 1, y + 1, 1, 1);
      px(c, 'green', x + 2, y + 2, 1, 1);
      px(c, 'green', x + 1, y + 3, 1, 1);
      for (let r = 0; r < 3; r++) {
        const k = hash(`${seed}:r${r + t}`);
        px(c, r === 1 ? 'white' : 'green', x + 4, y + 1 + r * 2 + 1, 2 + (k % 5), 1);
      }
      px(c, 'green', x + 1, y + 8, t % 2 === 0 ? 2 : 0, 1);
      break;
    }
    case 'reading': {
      px(c, 'paper', x, y, w, h);
      for (let r = 0; r < 4; r++) {
        const k = hash(`${seed}:p${(r + t) % 8}`);
        px(c, 'metal', x + 1, y + 1 + r * 2, 4 + (k % 5), 1);
      }
      px(c, 'wallHi', x + w - 1, y + (t % 8), 1, 2);
      break;
    }
    case 'thinking': {
      px(c, 'ink', x, y, w, h);
      for (let i = 0; i < 3; i++) if (still || (t + i) % 3 !== 0) px(c, 'teal', x + 2 + i * 3, y + 4, 2, 2);
      break;
    }
    case 'waiting_permission': {
      px(c, 'ink', x, y, w, h);
      px(c, 'paper', x + 1, y + 2, 9, 6);
      px(c, 'red', x + 1, y + 2, 9, 1);
      px(c, 'ink', x + 2, y + 4, 6, 1);
      px(c, 'green', x + 2, y + 6, 3, 1);
      px(c, 'red', x + 6, y + 6, 3, 1);
      break;
    }
    case 'waiting_input': {
      px(c, 'ink', x, y, w, h);
      px(c, 'yellow', x + 4, y + 2, 3, 1);
      px(c, 'yellow', x + 6, y + 3, 1, 2);
      px(c, 'yellow', x + 5, y + 5, 1, 1);
      px(c, 'yellow', x + 5, y + 7, 1, 1);
      break;
    }
    case 'error': {
      px(c, 'ink', x, y, w, h);
      for (let i = 0; i < 6; i++) {
        px(c, 'red', x + 2 + i, y + 2 + i);
        px(c, 'red', x + 7 - i, y + 2 + i);
      }
      break;
    }
    case 'starting':
    case 'idle': {
      // Monitor off: a dead dark glass and a dim standby light.
      px(c, 'ink', x, y, w, h);
      px(c, 'void2', x + 1, y + 1, 2, 1);
      px(c, 'wallHi', x + w - 2, y + h - 2);
      break;
    }
    default: {
      px(c, 'ink', x, y, w, h);
      px(c, 'wallLo', x + 1, y + 1, 3, 1);
    }
  }
}

export interface DeskArgs {
  agent?: AgentSession;
  look?: Look;
  /** Layered sprite character. When present it replaces the code-drawn person. */
  character?: Character;
  mark?: RoleMark;
  seated: boolean;
  now: number;
  still: boolean;
  /** Pose fields derived from the real status. */
}

export function drawDesk(c: Ctx, a: DeskArgs): void {
  const { agent, look, character, mark = 'none', seated, now, still } = a;
  const status = agent?.status;
  const seed = agent ? hash(agent.id) : 1;
  const beh = status ? behaviorFor(status) : undefined;
  const lit = status !== undefined && monitorOn(status);
  const tone = {
    skin: character?.skin ?? (look ? PAL[look.skin] : '#c98f64'),
    sleeve: character?.sleeve ?? (look ? PAL[look.top] : '#888'),
    pants: character?.pants ?? (look ? PAL[look.pants] : '#333'),
  };
  const fill = (css: string, x: number, y: number, w = 1, h = 1): void => {
    c.fillStyle = css;
    c.fillRect(Math.round(x), Math.round(y), w, h);
  };
  // shadow on the floor, to the lower right
  for (let x = 14; x < 41; x++) if ((x & 1) === 0) px(c, 'floorDk', x, 39);
  for (let x = 15; x < 40; x++) if ((x & 1) === 1) px(c, 'floorDk', x, 40);
  // chair
  px(c, 'void2', 2, 18, 2, 14);
  px(c, 'metal', 2, 18, 1, 1);
  px(c, 'void2', 3, 30, 10, 2);
  px(c, 'metal', 4, 30, 8, 1);
  px(c, 'metal', 7, 32, 2, 4);
  px(c, 'void2', 4, 36, 8, 1);
  px(c, 'ink', 4, 37, 1, 1);
  px(c, 'ink', 11, 37, 1, 1);

  // timing for poses
  const breathe = still ? 0 : now % 2200 < 1100 ? 0 : 1;
  const stretchT = still ? 99999 : (now + (seed % 9000)) % 9000;
  const stretching = status === 'idle' && stretchT < 1500;
  const wave = still ? 0 : Math.floor(now / 380) % 2;
  const typeFrame = still ? 0 : Math.floor(now / (status === 'running' ? 110 : 170)) % 2;

  if (seated && agent && look) {
    let hx = 0,
      hy = 0;
    if (status === 'reading') {
      hx = 1;
      hy = 1;
    } else if (status === 'error') {
      hy = 2;
    } else if (status === 'idle' || status === 'starting') hy = stretching ? -1 : breathe;
    else if (status === 'thinking') {
      hy = -1;
    }
    // legs and shoes (the desk covers part of them)
    fill(tone.pants, 6, 28, 11, 3);
    fill(tone.pants, 14, 31, 3, 6);
    px(c, 'ink', 13, 37, 5, 2);
    if (character) {
      // Layered sprite: torso (rows 17-26) stays put, head (rows 0-16) follows the pose offsets. Frames 0/2 swing the arm while typing.
      const f = still ? 0 : status === 'typing' || status === 'running' ? typeFrame * 2 : 0;
      drawFrame(c, character, 'E', f, -7, 5, 17, 10);
      drawFrame(c, character, 'E', f, -7 + hx, 5 + hy, 0, 17);
    } else {
      // torso
      px(c, look.top, 5, 18, 6, 11);
      px(c, 'ink', 5, 28, 6, 1);
      if (mark === 'hoodie') {
        px(c, 'void2', 5, 18, 6, 1);
        px(c, 'ink', 8, 19, 1, 3);
      }
      px(c, look.skin, 8, 16 + hy, 2, 3); // neck
      drawHead(c, look, mark, 5 + hx, 9 + hy, 'E');
    }
    if (mark === 'pointer') {
      px(c, 'woodHi', 0, 14, 1, 24);
      px(c, 'red', 0, 13, 1, 1);
    } // pointer leaning on the chair
  }

  // desk
  px(c, 'woodHi', 15, 27, 22, 1);
  px(c, 'wood', 15, 28, 22, 3);
  px(c, 'woodDk', 15, 31, 22, 5);
  px(c, 'wood', 15, 31, 22, 1);
  px(c, 'metal', 24, 33, 3, 1);
  px(c, 'woodDk', 16, 36, 2, 3);
  px(c, 'woodDk', 34, 36, 2, 3);
  // lamp (left), light falls to the lower right
  px(c, 'metal', 16, 26, 3, 1);
  px(c, 'metal', 17, 19, 1, 7);
  px(c, 'metal', 17, 18, 5, 1);
  const lampOn = lit;
  px(c, lampOn ? 'yellow' : 'wallHi', 20, 19, 2, 1);
  if (lampOn)
    for (let i = 0; i < 6; i++) {
      px(c, 'yellow', 20 + i, 20 + i + (i > 3 ? 0 : 0));
      if (i < 4) px(c, 'yellow', 22 + i * 2, 27, 1, 1);
    }
  // monitor and keyboard
  px(c, 'metal', 27, 26, 6, 1);
  px(c, 'metal', 29, 24, 2, 2);
  px(c, 'ink', 22, 11, 13, 13);
  px(c, 'wallHi', 22, 11, 13, 1);
  screen(c, status, now, still, seed);
  if (lit) for (let x = 23; x < 34; x += 2) px(c, status === 'error' ? 'red' : 'teal', x, 27); // monitor light on the desk
  px(c, 'void2', 20, 27, 9, 2);
  for (let x = 21; x < 29; x += 2) px(c, 'metal', x, 27);
  // desk objects: notebook, mug
  px(c, 'paper', 30, 29, 5, 2);
  px(c, 'red', 30, 29, 1, 2);
  px(c, 'white', 36, 24, 2, 3);
  px(c, 'wood', 36, 24, 2, 1);
  if (!still && lit) px(c, 'sky', 36, 22 - (Math.floor(now / 500) % 2));
  // floor plant beside the desk
  px(c, 'woodDk', 37, 34, 4, 5);
  px(c, 'wood', 37, 34, 4, 1);
  px(c, 'pink', 36, 27, 3, 7);
  px(c, 'orange', 39, 25, 3, 8);
  px(c, 'pink', 38, 29, 2, 5);
  px(c, 'red', 37, 28, 1, 2); // coral

  if (seated && agent && look && beh) {
    // arms and hands, drawn after the desk so they rest on it
    const sleeve = tone.sleeve;
    const stretch = stretching;
    if (status === 'waiting_permission') {
      fill(sleeve, 8, 19, 2, 2);
      fill(sleeve, 9, 11 + wave, 2, 8);
      fill(tone.skin, 9 + wave, 8 + wave, 3, 3);
    } else if (status === 'thinking' || status === 'waiting_input') {
      fill(sleeve, 8, 20, 2, 4);
      fill(sleeve, 10, 15, 2, 6);
      fill(tone.skin, 11, 12, 2, 3);
    } else if (stretch) {
      fill(sleeve, 8, 12, 2, 8);
      fill(tone.skin, 8, 9, 2, 3);
      fill(sleeve, 6, 12, 2, 8);
      fill(tone.skin, 6, 9, 2, 3);
    } else if (status === 'error') {
      fill(sleeve, 8, 20, 2, 6);
      fill(tone.skin, 9, 26, 3, 1);
    } else {
      const up = status === 'typing' || status === 'running' ? typeFrame : 0;
      fill(sleeve, 8, 20, 2, 4); // upper arm
      fill(sleeve, 9, 24 - up * 0, 10, 2); // forearm toward the keyboard
      fill(tone.skin, 19, 25 + (up ? 0 : 1), 2, 2);
      if (status === 'typing' || status === 'running') fill(tone.skin, 21, 26 + (up ? 1 : 0), 1, 1);
    }
    if (mark === 'lens' && (status === 'reading' || status === 'thinking' || status === 'idle')) {
      px(c, 'woodDk', 23, 18, 1, 5);
      px(c, 'metal', 21, 14, 4, 1);
      px(c, 'metal', 21, 17, 4, 1);
      px(c, 'metal', 21, 14, 1, 4);
      px(c, 'metal', 24, 14, 1, 4);
      px(c, 'sky', 22, 15, 2, 2);
    }
  }
}
