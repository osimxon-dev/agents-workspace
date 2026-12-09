// Test helper: builds small zip files (stored or deflated) with exactly the quirks a test needs.
import { createHash } from 'node:crypto';
import { crc32, deflateRawSync } from 'node:zlib';

export interface ZipSpec {
  name: string;
  data?: Buffer;
  /** Store (0) or deflate (8, default). */
  method?: 0 | 8;
  /** Unix mode in the external attributes (host system 3), e.g. 0o120777 for a symlink. */
  unixMode?: number;
  /** Header lies: the size the central directory claims. */
  claimSize?: number;
  claimCrc?: number;
  encrypted?: boolean;
}

const u16 = (n: number): Buffer => {
  const b = Buffer.alloc(2);
  b.writeUInt16LE(n);
  return b;
};
const u32 = (n: number): Buffer => {
  const b = Buffer.alloc(4);
  b.writeUInt32LE(n >>> 0);
  return b;
};

export function makeZip(entries: ZipSpec[]): Buffer {
  const locals: Buffer[] = [];
  const central: Buffer[] = [];
  let offset = 0;
  for (const e of entries) {
    const dir = e.name.endsWith('/');
    const raw = dir ? Buffer.alloc(0) : (e.data ?? Buffer.alloc(0));
    const method = dir ? 0 : (e.method ?? 8);
    const comp = method === 8 && raw.length > 0 ? deflateRawSync(raw) : raw;
    const name = Buffer.from(e.name, 'utf8');
    const crc = e.claimCrc ?? crc32(raw);
    const usize = e.claimSize ?? raw.length;
    const flags = e.encrypted ? 1 : 0;
    const local = Buffer.concat([
      u32(0x04034b50),
      u16(20),
      u16(flags),
      u16(method),
      u16(0),
      u16(0),
      u32(crc),
      u32(comp.length),
      u32(usize),
      u16(name.length),
      u16(0),
      name,
      comp,
    ]);
    const mode = e.unixMode ?? (dir ? 0o040755 : 0o100644);
    central.push(
      Buffer.concat([
        u32(0x02014b50),
        u16((3 << 8) | 20),
        u16(20),
        u16(flags),
        u16(method),
        u16(0),
        u16(0),
        u32(crc),
        u32(comp.length),
        u32(usize),
        u16(name.length),
        u16(0),
        u16(0),
        u16(0),
        u16(0),
        u32(mode << 16),
        u32(offset),
        name,
      ]),
    );
    locals.push(local);
    offset += local.length;
  }
  const cd = Buffer.concat(central);
  const end = Buffer.concat([
    u32(0x06054b50),
    u16(0),
    u16(0),
    u16(entries.length),
    u16(entries.length),
    u32(cd.length),
    u32(offset),
    u16(0),
  ]);
  return Buffer.concat([...locals, cd, end]);
}

export const sha256 = (b: Buffer): string => createHash('sha256').update(b).digest('hex');

/** A zip that looks like a (tiny) Vosk model: the folder layout the app checks for. */
export function fakeModelZip(name: string, extra: ZipSpec[] = []): Buffer {
  return makeZip([
    { name: `${name}/` },
    { name: `${name}/am/` },
    { name: `${name}/am/final.mdl`, data: Buffer.from('model-bytes'.repeat(50)) },
    { name: `${name}/conf/` },
    { name: `${name}/conf/model.conf`, data: Buffer.from('--sample-frequency=16000\n') },
    { name: `${name}/graph/` },
    { name: `${name}/graph/Gr.fst`, data: Buffer.from('graph') },
    { name: `${name}/ivector/` },
    { name: `${name}/ivector/final.ie`, data: Buffer.from('ivector') },
    ...extra,
  ]);
}
