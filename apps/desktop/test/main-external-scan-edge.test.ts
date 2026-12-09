// Guest-session scan edge cases over a temp "projects" folder (never the real ~/.claude): the cap, the time window edge,
// cwd found only in the tail of a big transcript, links, side files, and values that must not become a path.
import { mkdir, mkdtemp, symlink, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ACTIVE_WINDOW_MS,
  claudeProjectsDir,
  cwdFromLines,
  MAX_GUESTS,
  PEEK_BYTES,
  scanExternalSessions,
  toGuest,
} from '../src/main/external/scan.js';

const NOW = Date.parse('2025-06-01T12:00:00Z');
const id = (i: number): string => `${String(i).padStart(8, '0')}-0000-4000-8000-000000000000`;
const line = (o: object): string => `${JSON.stringify(o)}\n`;

async function transcript(root: string, folder: string, sid: string, body: string, ageMs: number): Promise<string> {
  const dir = join(root, folder);
  await mkdir(dir, { recursive: true });
  const file = join(dir, `${sid}.jsonl`);
  await writeFile(file, body);
  const t = (NOW - ageMs) / 1000;
  await utimes(file, t, t);
  return file;
}
const tmpRoot = (): Promise<string> => mkdtemp(join(tmpdir(), 'agentlounge-scan-'));
const scan = (root: string, extra: Partial<Parameters<typeof scanExternalSessions>[0]> = {}) =>
  scanExternalSessions({ root, now: NOW, isOwn: () => false, ...extra });

describe('scanExternalSessions edges', () => {
  it('at most MAX_GUESTS, newest first', async () => {
    const root = await tmpRoot();
    for (let i = 0; i < MAX_GUESTS + 3; i++)
      await transcript(root, '-p', id(i), line({ cwd: `/p/${i}` }), (i + 1) * 1000);
    const out = await scan(root);
    expect(out).toHaveLength(MAX_GUESTS);
    expect(out.map((g) => g.id)).toEqual(Array.from({ length: MAX_GUESTS }, (_, i) => id(i)));
  });

  it('the active window is inclusive at its edge and a custom max/activeMs is honoured', async () => {
    const root = await tmpRoot();
    await transcript(root, '-p', id(1), line({ cwd: '/a' }), ACTIVE_WINDOW_MS);
    await transcript(root, '-p', id(2), line({ cwd: '/b' }), ACTIVE_WINDOW_MS + 1000);
    expect((await scan(root)).map((g) => g.id)).toEqual([id(1)]);
    expect(await scan(root, { activeMs: 10 })).toEqual([]);
    await transcript(root, '-p', id(3), line({ cwd: '/c' }), 0);
    expect((await scan(root, { max: 1 })).map((g) => g.id)).toEqual([id(3)]);
  });

  it('a transcript bigger than PEEK_BYTES whose cwd is only near the end is still found', async () => {
    const root = await tmpRoot();
    const filler = line({ type: 'x', pad: 'p'.repeat(1000) }).repeat(Math.ceil((PEEK_BYTES * 2) / 1000));
    await transcript(root, '-folder', id(1), filler + line({ cwd: '/deep/project' }), 0);
    const [g] = await scan(root);
    expect(g).toMatchObject({ projectPath: '/deep/project', name: 'project' });
  });

  it('a cwd only in the middle of a big transcript is not read: the folder name stands in', async () => {
    const root = await tmpRoot();
    const filler = line({ pad: 'p'.repeat(1000) }).repeat(Math.ceil((PEEK_BYTES * 2) / 1000));
    await transcript(root, '-home-x-proj', id(1), filler + line({ cwd: '/mid' }) + filler, 0);
    const [g] = await scan(root);
    expect(g).toMatchObject({ projectPath: '-home-x-proj', name: '-home-x-proj' });
  });

  it('side files, non-uuid names, links and folders named *.jsonl are skipped; top-level files are ignored', async () => {
    const root = await tmpRoot();
    const real = await transcript(root, '-p', id(1), line({ cwd: '/a' }), 0);
    const dir = join(root, '-p');
    await writeFile(join(dir, 'agent-1234.jsonl'), line({ cwd: '/x' }));
    await writeFile(join(dir, 'notes.txt'), 'x');
    await symlink(real, join(dir, `${id(2)}.jsonl`));
    await mkdir(join(dir, `${id(3)}.jsonl`));
    await writeFile(join(root, `${id(4)}.jsonl`), line({ cwd: '/top' }));
    expect((await scan(root)).map((g) => g.id)).toEqual([id(1)]);
  });

  it('the same id in two folders appears once (the newest copy)', async () => {
    const root = await tmpRoot();
    await transcript(root, '-old', id(1), line({ cwd: '/old' }), 5000);
    await transcript(root, '-new', id(1), line({ cwd: '/new' }), 1000);
    const out = await scan(root);
    expect(out).toHaveLength(1);
    expect(out[0]!.projectPath).toBe('/new');
  });

  it('isOwn is asked before any file is opened, and the cache is filled only with found cwds', async () => {
    const root = await tmpRoot();
    await transcript(root, '-p', id(1), line({ cwd: '/a' }), 0);
    await transcript(root, '-q', id(2), line({ nothing: true }), 0);
    const cache = new Map<string, string>();
    const asked: string[] = [];
    const out = await scan(root, {
      cwdCache: cache,
      isOwn: (s) => {
        asked.push(s);
        return false;
      },
    });
    expect(asked.sort()).toEqual([id(1), id(2)]);
    expect(out).toHaveLength(2);
    expect([...cache]).toEqual([[id(1), '/a']]);
  });

  it('a root that is a file, not a folder, gives no guests', async () => {
    const root = await tmpRoot();
    const file = join(root, 'f');
    await writeFile(file, 'x');
    expect(await scan(file)).toEqual([]);
  });
});

describe('cwdFromLines and toGuest edges', () => {
  it('relative paths, control characters, paths over 4096 and nested cwd are not taken', () => {
    expect(cwdFromLines(line({ cwd: 'rel/path' }))).toBeUndefined();
    expect(cwdFromLines(line({ cwd: '/a\nb' }))).toBeUndefined();
    expect(cwdFromLines(line({ cwd: '/a\u0007b' }))).toBeUndefined();
    expect(cwdFromLines(line({ cwd: `/${'a'.repeat(4096)}` }))).toBeUndefined();
    expect(cwdFromLines(line({ message: { cwd: '/nested' } }))).toBeUndefined();
    expect(cwdFromLines(line({ cwd: 42 }))).toBeUndefined();
    expect(cwdFromLines(`${line({ cwd: 'rel' })}${line({ cwd: '/ok' })}`)).toBe('/ok');
  });

  it('toGuest: the name is the last folder; a root path keeps "/" as the name', () => {
    expect(toGuest(id(1), '-f', NOW, '/a/b/c')).toMatchObject({ name: 'c', projectPath: '/a/b/c' });
    expect(toGuest(id(1), '-f', NOW, '/')).toMatchObject({ name: '/', projectPath: '/' });
    expect(toGuest(id(1), '-f', NOW, undefined)).toMatchObject({ name: '-f', projectPath: '-f' });
    expect(toGuest(id(1), '-f', NOW, '/x')!.lastActiveAt).toBe(new Date(NOW).toISOString());
  });

  it('toGuest returns null for an id the shared schema refuses', () => {
    expect(toGuest('not-a-uuid', '-f', NOW, '/x')).toBeNull();
  });

  it('claudeProjectsDir ignores a relative or empty CLAUDE_CONFIG_DIR', () => {
    expect(claudeProjectsDir({ CLAUDE_CONFIG_DIR: 'rel/dir' }, '/users/u')).toBe(
      join('/users/u', '.claude', 'projects'),
    );
    expect(claudeProjectsDir({ CLAUDE_CONFIG_DIR: '' }, '/users/u')).toBe(join('/users/u', '.claude', 'projects'));
    expect(claudeProjectsDir({ CLAUDE_CONFIG_DIR: '/cfg' }, '/users/u')).toBe(join('/cfg', 'projects'));
  });
});
