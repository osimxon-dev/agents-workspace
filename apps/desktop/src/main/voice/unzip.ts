// A strict zip reader for the speech model download. The zip is checked against a pinned sha256 BEFORE it gets here, so
// this is defence in depth: it refuses everything a model archive has no reason to contain (path tricks, links, zip64,
// encryption, huge or lying sizes) and writes only inside the folder it is given.
// Self-contained on purpose (node: imports only, no TypeScript-only syntax): scripts/fetch-libvosk.mjs runs this file
// directly with Node's type stripping.
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, open, rename, rm } from 'node:fs/promises';
import { dirname, join, resolve, sep } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { Transform } from 'node:stream';
import { constants, createInflateRaw, crc32 } from 'node:zlib';

export class ZipError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = 'ZipError';
    this.code = code;
  }
}

export interface ZipLimits {
  /** The one top-level folder every entry must live in (`vosk-model-small-uz-0.22`). Empty: no folder rule. */
  topDir: string;
  maxEntries: number;
  /** Sum of the unpacked sizes. */
  maxTotalBytes: number;
  /** Biggest single file. */
  maxFileBytes: number;
  /** A file bigger than 64 KB that is more than this many times its packed size is refused. */
  maxRatio: number;
}

export interface ZipEntry {
  name: string;
  dir: boolean;
  method: number;
  crc: number;
  compSize: number;
  size: number;
  offset: number;
}

const EOCD = 0x06054b50;
const CEN = 0x02014b50;
const LOC = 0x04034b50;
const bad = (code: string, message: string): ZipError => new ZipError(code, message);

/** Reads and validates the central directory. Throws ZipError on anything unusual; returns the entries when all is fine. */
export async function listZip(file: string, limits: ZipLimits): Promise<ZipEntry[]> {
  const fh = await open(file, 'r');
  try {
    const { size } = await fh.stat();
    if (size < 22) throw bad('format', 'not a zip file');
    const tailLen = Math.min(size, 22 + 65535);
    const tail = Buffer.alloc(tailLen);
    await fh.read(tail, 0, tailLen, size - tailLen);
    let e = -1;
    for (let i = tailLen - 22; i >= 0; i--)
      if (tail.readUInt32LE(i) === EOCD) {
        e = i;
        break;
      }
    if (e < 0) throw bad('format', 'zip end record not found');
    const disk = tail.readUInt16LE(e + 4);
    const cdDisk = tail.readUInt16LE(e + 6);
    const count = tail.readUInt16LE(e + 10);
    const cdSize = tail.readUInt32LE(e + 12);
    const cdOffset = tail.readUInt32LE(e + 16);
    if (disk !== 0 || cdDisk !== 0) throw bad('format', 'multi-part zip');
    if (count === 0xffff || cdSize === 0xffffffff || cdOffset === 0xffffffff)
      throw bad('zip64', 'zip64 is not accepted');
    if (count > limits.maxEntries) throw bad('too_many', `more than ${limits.maxEntries} entries`);
    if (cdOffset + cdSize > size || cdSize > 1_000_000) throw bad('format', 'bad central directory');
    const cd = Buffer.alloc(cdSize);
    await fh.read(cd, 0, cdSize, cdOffset);

    const out: ZipEntry[] = [];
    const seen = new Set<string>();
    let total = 0;
    let p = 0;
    for (let n = 0; n < count; n++) {
      if (p + 46 > cd.length || cd.readUInt32LE(p) !== CEN) throw bad('format', 'bad central directory entry');
      const madeBy = cd.readUInt16LE(p + 4);
      const flags = cd.readUInt16LE(p + 8);
      const method = cd.readUInt16LE(p + 10);
      const crc = cd.readUInt32LE(p + 16);
      const compSize = cd.readUInt32LE(p + 20);
      const usize = cd.readUInt32LE(p + 24);
      const nameLen = cd.readUInt16LE(p + 28);
      const extraLen = cd.readUInt16LE(p + 30);
      const commentLen = cd.readUInt16LE(p + 32);
      const diskStart = cd.readUInt16LE(p + 34);
      const ext = cd.readUInt32LE(p + 38);
      const offset = cd.readUInt32LE(p + 42);
      if (p + 46 + nameLen + extraLen + commentLen > cd.length) throw bad('format', 'bad central directory entry');
      const rawName = cd.subarray(p + 46, p + 46 + nameLen);
      p += 46 + nameLen + extraLen + commentLen;
      if (flags & 1 || flags & 0x40) throw bad('encrypted', 'encrypted entries are not accepted');
      if (diskStart !== 0) throw bad('format', 'multi-part zip');
      if (compSize === 0xffffffff || usize === 0xffffffff || offset === 0xffffffff)
        throw bad('zip64', 'zip64 is not accepted');
      if (method !== 0 && method !== 8) throw bad('method', `unsupported compression method ${method}`);
      if (rawName.includes(0)) throw bad('path', 'NUL in a file name');
      const name = new TextDecoder('utf-8', { fatal: true }).decode(rawName);
      const dir = name.endsWith('/');
      // The Unix file type lives in the high 16 bits of the external attributes (host system 3). Only plain files and folders pass.
      if (madeBy >> 8 === 3) {
        const type = (ext >>> 16) & 0o170000;
        if (type !== 0 && type !== 0o100000 && type !== 0o040000) throw bad('special', `special file: ${name}`);
      }
      checkName(name, limits.topDir);
      const key = name.replace(/\/$/, '').toLowerCase();
      if (seen.has(key)) throw bad('duplicate', `duplicate entry: ${name}`);
      seen.add(key);
      if (!dir) {
        if (usize > limits.maxFileBytes) throw bad('too_big', `file too big: ${name}`);
        if (usize > 65536 && compSize > 0 && usize / compSize > limits.maxRatio)
          throw bad('ratio', `suspicious compression ratio: ${name}`);
        if (compSize > size) throw bad('format', 'bad entry size');
        total += usize;
        if (total > limits.maxTotalBytes) throw bad('too_big', 'unpacked size over the limit');
      } else if (usize !== 0) throw bad('format', 'folder with data');
      out.push({ name, dir, method, crc, compSize, size: usize, offset });
    }
    return out;
  } finally {
    await fh.close();
  }
}

function checkName(name: string, topDir: string): void {
  if (!name || name.startsWith('/') || name.includes('\\') || /^[A-Za-z]:/.test(name))
    throw bad('path', `bad path: ${name}`);
  const parts = name.replace(/\/$/, '').split('/');
  for (const part of parts) if (part === '' || part === '.' || part === '..') throw bad('path', `bad path: ${name}`);
  if (topDir && parts[0] !== topDir) throw bad('top_dir', `entry outside ${topDir}/: ${name}`);
}

/** Counts what really comes out of the inflater and stops at the declared size, whatever the headers claim. */
function limiter(declared: number, state: { crc: number; written: number }): Transform {
  return new Transform({
    transform(chunk: Buffer, _enc, cb) {
      state.written += chunk.length;
      if (state.written > declared) return cb(bad('lying_size', 'an entry is bigger than its header says'));
      state.crc = crc32(chunk, state.crc);
      cb(null, chunk);
    },
  });
}

/**
 * Unpacks into `outDir` (created; the caller deletes it on error). Returns the relative names written.
 * Nothing outside `outDir` is touched.
 */
export async function extractZip(
  file: string,
  outDir: string,
  limits: ZipLimits,
  signal?: AbortSignal,
): Promise<string[]> {
  const entries = await listZip(file, limits);
  const root = resolve(outDir);
  await mkdir(root, { recursive: true, mode: 0o700 });
  const written: string[] = [];
  const fh = await open(file, 'r');
  try {
    for (const entry of entries) {
      if (signal?.aborted) throw bad('aborted', 'aborted');
      const target = resolve(root, entry.name);
      if (target !== root && !target.startsWith(root + sep))
        throw bad('path', `path escapes the folder: ${entry.name}`);
      if (entry.dir) {
        await mkdir(target, { recursive: true, mode: 0o700 });
        continue;
      }
      await mkdir(dirname(target), { recursive: true, mode: 0o700 });
      const head = Buffer.alloc(30);
      await fh.read(head, 0, 30, entry.offset);
      if (head.readUInt32LE(0) !== LOC) throw bad('format', 'bad local header');
      const dataStart = entry.offset + 30 + head.readUInt16LE(26) + head.readUInt16LE(28);
      const state = { crc: 0, written: 0 };
      const sink = createWriteStream(target, { mode: 0o600, flags: 'wx' });
      if (entry.compSize === 0) {
        sink.end();
        await new Promise<void>((r) => sink.once('close', () => r()));
      } else {
        const src = createReadStream(file, { start: dataStart, end: dataStart + entry.compSize - 1 });
        const opts = signal ? { signal } : {};
        if (entry.method === 8)
          await pipeline(
            src,
            createInflateRaw({ finishFlush: constants.Z_SYNC_FLUSH }),
            limiter(entry.size, state),
            sink,
            opts,
          );
        else await pipeline(src, limiter(entry.size, state), sink, opts);
      }
      if (state.written !== entry.size) throw bad('size', `size mismatch: ${entry.name}`);
      if (state.crc >>> 0 !== entry.crc >>> 0) throw bad('crc', `checksum mismatch: ${entry.name}`);
      written.push(entry.name);
    }
  } finally {
    await fh.close();
  }
  return written;
}

/** Extracts a single named file from a zip to `dest` (used by scripts/fetch-libvosk.mjs). */
export async function extractOne(file: string, entryName: string, dest: string, limits: ZipLimits): Promise<void> {
  const listed = (await listZip(file, limits)).filter((e) => e.name === entryName && !e.dir);
  if (listed.length !== 1) throw bad('missing', `entry not found: ${entryName}`);
  const dir = join(dirname(dest), `.unzip-${process.pid}`);
  try {
    await extractZip(file, dir, limits);
    await mkdir(dirname(dest), { recursive: true });
    await rename(join(dir, entryName), dest);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
