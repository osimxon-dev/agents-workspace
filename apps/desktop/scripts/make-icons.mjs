// Draws the AgentLounge app icon (a small character at a desk with an amber monitor) and writes it as PNG files.
// Original pixel art on a 32x32 grid, no outside images. No npm packages: PNG is encoded here with node:zlib.
// Output: resources/icons/<N>x<N>.png for N in SIZES (electron-builder reads the size from the file name).
// Deterministic: same grid, fixed zlib settings, no timestamps or metadata chunks, so a re-run gives the same bytes.
// Usage: node scripts/make-icons.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

export const GRID = 32;
export const SIZES = [16, 32, 48, 64, 128, 256, 512];

// One character per cell. '.' is transparent.
export const PALETTE = {
  '.': [0, 0, 0, 0],
  K: [0x0b, 0x0b, 0x0b, 0xff], // tile background
  B: [0x2a, 0x2a, 0x2a, 0xff], // tile edge (dark tokens: border)
  M: [0x40, 0x40, 0x40, 0xff], // monitor frame and stand
  A: [0xe8, 0xb4, 0x54, 0xff], // amber accent (dark tokens: warning)
  a: [0x8a, 0x64, 0x20, 0xff], // dim amber: text lines on the screen
  D: [0x5d, 0x47, 0x30, 0xff], // desk top (dark tokens: worldDesk)
  d: [0x3a, 0x2c, 0x1e, 0xff], // desk edge and legs
  W: [0xd0, 0xd0, 0xd0, 0xff], // face and hand
  H: [0x76, 0x76, 0x76, 0xff], // hair and body (dark tokens: borderStrong)
  C: [0x22, 0x22, 0x22, 0xff], // chair
  E: [0x00, 0x00, 0x00, 0xff], // eye
};

// prettier-ignore
export const ART = [
  '....BBBBBBBBBBBBBBBBBBBBBBBB....',
  '..BBKKKKKKKKKKKKKKKKKKKKKKKKBB..',
  '.BKKKKKKKKKKKKKKKKKKKKKKKKKKKKB.',
  '.BKKKKKKKKKKKKKKKKKKKKKKKKKKKKB.',
  'BKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKB',
  'BKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKB',
  'BKKKKKKKKKKKKMMMMMMMMMMMMMMMKKKB',
  'BKKKKKKKKKKKKMAAAAAAAAAAAAAMKKKB',
  'BKKKKKKKKKKKKMAaaaaaaAAAAAAMKKKB',
  'BKKKKHHHHHKKKMAAAAAAAAAAAAAMKKKB',
  'BKKKHHHHHHHKKMAaaaaAaaaaAAAMKKKB',
  'BKKKHWWWWWHKKMAAAAAAAAAAAAAMKKKB',
  'BKKKHWWWEWAKKMAaaaaaaaaAAAAMKKKB',
  'BKKCKWWWWWAKKMAAAAAAAAAAAAAMKKKB',
  'BKKCKKWWWWKKKMAaaaAAAAAAAAAMKKKB',
  'BKKCKHHHHHHKKMAAAAAAAAAAAAAMKKKB',
  'BKKCHHHHHHHHKMMMMMMMMMMMMMMMKKKB',
  'BKKCHHHHHHHHKKKKKKKMMMKKKKKKKKKB',
  'BKKCHHHHHHHHHHWWKKKMMMKKKKKKKKKB',
  'BKKCHHHHHHHKKKKKKMMMMMMMKKKKKKKB',
  'BKKCDDDDDDDDDDDDDDDDDDDDDDDDDKKB',
  'BKKCddddddddddddddddddddddddDKKB',
  'BKKCHHHHHHKKKdKKKKKKKKKKKKKdKKKB',
  'BKKCCCCCHHKKKdKKKKKKKKKKKKKdKKKB',
  'BKKKKCKKHHKKKdKKKKKKKKKKKKKdKKKB',
  'BKKKKCKKHHKKKdKKKKKKKKKKKKKdKKKB',
  'BKKKCCCKHHHKKdKKKKKKKKKKKKKdKKKB',
  'BKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKB',
  '.BKKKKKKKKKKKKKKKKKKKKKKKKKKKKB.',
  '.BKKKKKKKKKKKKKKKKKKKKKKKKKKKKB.',
  '..BBKKKKKKKKKKKKKKKKKKKKKKKKBB..',
  '....BBBBBBBBBBBBBBBBBBBBBBBB....',
];

/** Throws when the grid is not GRID x GRID or uses a cell that has no colour. */
export function checkArt(art = ART) {
  if (art.length !== GRID) throw new Error(`art has ${art.length} rows, expected ${GRID}`);
  art.forEach((row, y) => {
    if (row.length !== GRID) throw new Error(`row ${y} has ${row.length} cells, expected ${GRID}`);
    for (const ch of row) if (!(ch in PALETTE)) throw new Error(`row ${y}: unknown cell '${ch}'`);
  });
}

/** RGBA pixels for a size x size image: nearest neighbour from the grid, no smoothing. */
export function render(size, art = ART) {
  const px = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    const gy = Math.floor(((y + 0.5) * GRID) / size);
    for (let x = 0; x < size; x++) {
      const gx = Math.floor(((x + 0.5) * GRID) / size);
      px.set(PALETTE[art[gy][gx]], (y * size + x) * 4);
    }
  }
  return px;
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

/** 8-bit RGBA PNG, filter 0 on every row, only IHDR/IDAT/IEND chunks (no time or text chunks). */
export function encodePng(size, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // colour type RGBA
  // bytes 10-12 stay 0: deflate, adaptive filtering, no interlace
  const stride = size * 4;
  const raw = Buffer.alloc((stride + 1) * size); // each row starts with filter byte 0
  for (let y = 0; y < size; y++) rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9, memLevel: 9, strategy: 0 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** PNG bytes for every size, keyed by file name. */
export function buildIcons() {
  checkArt();
  return SIZES.map((size) => ({ name: `${size}x${size}.png`, png: encodePng(size, render(size)) }));
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'resources', 'icons');
  mkdirSync(outDir, { recursive: true });
  for (const { name, png } of buildIcons()) {
    writeFileSync(join(outDir, name), png);
    console.log(`${name} ${png.length} bytes`);
  }
}
