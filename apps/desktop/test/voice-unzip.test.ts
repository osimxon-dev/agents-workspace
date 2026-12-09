// The strict zip reader used for the speech model download: a good archive unpacks, everything unusual is refused
// before or while unpacking, and nothing is ever written outside the target folder.
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { extractOne, extractZip, listZip, ZipError, type ZipLimits } from '../src/main/voice/unzip';
import { fakeModelZip, makeZip, type ZipSpec } from './voiceZip';

const limits: ZipLimits = {
  topDir: 'm',
  maxEntries: 64,
  maxTotalBytes: 1_000_000,
  maxFileBytes: 1_000_000,
  maxRatio: 20,
};
let dir = '';
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'voice-unzip-'));
});
afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

const put = async (specs: ZipSpec[] | Buffer): Promise<string> => {
  const f = join(dir, 'a.zip');
  await writeFile(f, Buffer.isBuffer(specs) ? specs : makeZip(specs));
  return f;
};
const codeOf = async (p: Promise<unknown>): Promise<string> => {
  try {
    await p;
  } catch (e) {
    if (e instanceof ZipError) return e.code;
    throw e;
  }
  return 'none';
};

describe('extractZip', () => {
  it('unpacks a model-shaped archive, files private (0600) and folders 0700', async () => {
    const f = await put(fakeModelZip('m'));
    const out = join(dir, 'out');
    const names = await extractZip(f, out, limits);
    expect(names).toContain('m/am/final.mdl');
    expect(readFileSync(join(out, 'm/conf/model.conf'), 'utf8')).toBe('--sample-frequency=16000\n');
    expect(readFileSync(join(out, 'm/am/final.mdl'), 'utf8').startsWith('model-bytes')).toBe(true);
    expect(statSync(join(out, 'm/am/final.mdl')).mode & 0o777).toBe(0o600);
    expect(statSync(join(out, 'm/am')).mode & 0o777).toBe(0o700);
  });

  it('handles stored (uncompressed) entries and an empty file', async () => {
    const f = await put([
      { name: 'm/' },
      { name: 'm/a.txt', data: Buffer.from('plain'), method: 0 },
      { name: 'm/empty', data: Buffer.alloc(0) },
    ]);
    await extractZip(f, join(dir, 'out'), limits);
    expect(readFileSync(join(dir, 'out/m/a.txt'), 'utf8')).toBe('plain');
    expect(readFileSync(join(dir, 'out/m/empty'))).toHaveLength(0);
  });

  it.each([
    ['a parent-folder path', [{ name: 'm/../../evil.txt', data: Buffer.from('x') }], 'path'],
    ['an absolute path', [{ name: '/etc/evil', data: Buffer.from('x') }], 'path'],
    ['a windows drive path', [{ name: 'C:evil', data: Buffer.from('x') }], 'path'],
    ['a backslash path', [{ name: 'm\\evil', data: Buffer.from('x') }], 'path'],
    ['a dot segment', [{ name: 'm/./x', data: Buffer.from('x') }], 'path'],
    ['an entry outside the one expected folder', [{ name: 'other/x', data: Buffer.from('x') }], 'top_dir'],
    ['a symlink', [{ name: 'm/link', data: Buffer.from('/etc/passwd'), unixMode: 0o120777 }], 'special'],
    ['a device file', [{ name: 'm/dev', data: Buffer.from(''), unixMode: 0o020666 }], 'special'],
    ['an encrypted entry', [{ name: 'm/x', data: Buffer.from('x'), encrypted: true }], 'encrypted'],
    [
      'a duplicate name (also with other letter case)',
      [
        { name: 'm/a', data: Buffer.from('1') },
        { name: 'm/A', data: Buffer.from('2') },
      ],
      'duplicate',
    ],
  ] as [string, ZipSpec[], string][])('refuses %s', async (_label, specs, code) => {
    const f = await put(specs);
    expect(await codeOf(extractZip(f, join(dir, 'out'), limits))).toBe(code);
    // nothing escaped the target folder
    expect(existsSync(join(dir, 'evil.txt'))).toBe(false);
    expect(existsSync(join(dir, '..', 'evil.txt'))).toBe(false);
  });

  it('refuses more entries than allowed', async () => {
    const many: ZipSpec[] = Array.from({ length: 5 }, (_, i) => ({ name: `m/f${i}`, data: Buffer.from('x') }));
    expect(await codeOf(listZip(await put(many), { ...limits, maxEntries: 4 }))).toBe('too_many');
  });

  it('refuses a total that is over the limit and a single file that is too big', async () => {
    const f = await put([
      { name: 'm/a', data: randomBytes(600_000) }, // random data does not compress: the ratio rule stays out of the way
      { name: 'm/b', data: randomBytes(600_000) },
    ]);
    expect(await codeOf(listZip(f, limits))).toBe('too_big');
    expect(await codeOf(listZip(f, { ...limits, maxTotalBytes: 10_000_000, maxFileBytes: 500_000 }))).toBe('too_big');
  });

  it('refuses a zip bomb by its compression ratio', async () => {
    const f = await put([{ name: 'm/bomb', data: Buffer.alloc(900_000, 0) }]); // ~1 KB packed
    expect(await codeOf(listZip(f, limits))).toBe('ratio');
  });

  it('stops a bomb whose header lies about the size (small claim, big real data)', async () => {
    const f = await put([{ name: 'm/bomb', data: Buffer.alloc(900_000, 0), claimSize: 100 }]);
    const out = join(dir, 'out');
    expect(await codeOf(extractZip(f, out, limits))).toBe('lying_size');
    const written = existsSync(join(out, 'm/bomb')) ? statSync(join(out, 'm/bomb')).size : 0;
    expect(written).toBeLessThanOrEqual(100); // it never wrote the 900 KB
  });

  it('refuses a wrong checksum and a size that does not match', async () => {
    const f = await put([{ name: 'm/a', data: Buffer.from('hello'), claimCrc: 12345 }]);
    expect(await codeOf(extractZip(f, join(dir, 'o1'), limits))).toBe('crc');
    const g = await put([{ name: 'm/a', data: Buffer.from('hello'), claimSize: 9 }]);
    expect(await codeOf(extractZip(g, join(dir, 'o2'), limits))).toBe('size');
  });

  it('refuses things that are not a plain zip', async () => {
    expect(await codeOf(listZip(await put(Buffer.from('not a zip at all, just text')), limits))).toBe('format');
    const z64 = makeZip([{ name: 'm/a', data: Buffer.from('x') }]);
    z64.writeUInt16LE(0xffff, z64.length - 22 + 10); // entry count marks zip64
    expect(await codeOf(listZip(await put(z64), limits))).toBe('zip64');
    const bad = makeZip([{ name: 'm/a', data: Buffer.from('x') }]);
    bad.writeUInt16LE(7, bad.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02])) + 10); // unknown compression method
    expect(await codeOf(listZip(await put(bad), limits))).toBe('method');
  });

  it('honours an abort signal', async () => {
    const f = await put(fakeModelZip('m'));
    const ac = new AbortController();
    ac.abort();
    expect(await codeOf(extractZip(f, join(dir, 'out'), limits, ac.signal))).toBe('aborted');
  });
});

describe('extractOne', () => {
  it('writes only the wanted file to the destination', async () => {
    const f = await put([
      { name: 'lib/' },
      { name: 'lib/libvosk.so', data: Buffer.from('ELF-ish') },
      { name: 'lib/vosk_api.h', data: Buffer.from('header') },
    ]);
    await mkdir(join(dir, 'dest'));
    const dest = join(dir, 'dest', 'libvosk.so');
    await extractOne(f, 'lib/libvosk.so', dest, { ...limits, topDir: 'lib' });
    expect(readFileSync(dest, 'utf8')).toBe('ELF-ish');
    expect(await readdir(join(dir, 'dest'))).toEqual(['libvosk.so']); // no leftovers
    expect(await codeOf(extractOne(f, 'lib/missing', join(dir, 'x'), { ...limits, topDir: 'lib' }))).toBe('missing');
  });
});
