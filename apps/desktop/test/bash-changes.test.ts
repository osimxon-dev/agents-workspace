// Bash changes: files a worker changes through Bash (sed -i, rm, >, mv, git) are found by comparing `git status` before and
// after the command. Real git in a temporary repository, real sed/rm/mv between the hooks; no real claude.
import { execFileSync } from 'node:child_process';
import { chmod, mkdtemp, readFile, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AgentEvent } from '@agentlounge/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { ChangeTracker } from '../src/main/agents/changes.js';
import { SqliteStore } from '../src/main/store.js';
import type { FakePty } from './fakes.js';
import { cleanups, idle, runCleanups, setup } from './harness.js';

afterEach(runCleanups);

/** Git for the test itself, cut off from this machine's global and system config (hooks, signing, ...). */
const GIT_ENV = { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' };
const git = (cwd: string, ...args: string[]): string =>
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...args], {
    cwd,
    env: GIT_ENV,
  }).toString();
const sh = (cwd: string, file: string, ...args: string[]): void => {
  execFileSync(file, args, { cwd, env: GIT_ENV });
};

interface View {
  path: string;
  kind: string;
  diff: string;
  revertible: boolean;
  conflict: boolean;
  via?: string;
  reason?: string;
  note?: string;
}
type T = Awaited<ReturnType<typeof setup>>;
const of = <K extends AgentEvent['type']>(t: T, type: K): Extract<AgentEvent, { type: K }>[] =>
  t.events.filter((e): e is Extract<AgentEvent, { type: K }> => e.type === type);
const name = (p: string): string => p.split('/').pop()!;

async function office(opts: { repo: boolean; files?: Record<string, string>; workers?: number }) {
  const t = await setup();
  if (opts.repo) {
    git(t.proj, 'init', '-q');
    for (const [f, c] of Object.entries(opts.files ?? { 'keep.txt': 'keep\n' })) await writeFile(join(t.proj, f), c);
    git(t.proj, 'add', '-A');
    git(t.proj, 'commit', '-qm', 'init');
  }
  const ws = [];
  for (let i = 0; i < (opts.workers ?? 1); i++) {
    const w = await t.manager.spawn({ projectPath: t.proj, name: `W${i}` });
    const pty = t.sp.ptys[i]!;
    await idle(t, pty, w.id);
    ws.push({ w, pty });
  }
  let n = 0;
  /** What Claude does around a Bash call: PreToolUse, the command runs, PostToolUse. */
  const bash = async (pty: FakePty, id: string, run: () => void | Promise<void>): Promise<void> => {
    const tool = { tool_name: 'Bash', tool_input: { command: 'x' }, tool_use_id: `toolu_${++n}` };
    await t.hook(pty, id, 'PreToolUse', tool);
    await run();
    await t.hook(pty, id, 'PostToolUse', tool);
  };
  const list = async (sessionId?: string): Promise<View[]> =>
    ((await t.call('change.list', sessionId ? { sessionId } : {})).data as { changes: View[] }).changes;
  const p = (f: string): string => join(t.proj, f);
  return { t, ws, bash, list, p, w: ws[0]!.w, pty: ws[0]!.pty };
}

describe('Bash changes (git repository)', () => {
  it('sed -i on a clean file: listed as a Bash edit with a diff, and reverted from HEAD', async () => {
    const { t, w, pty, bash, list, p } = await office({ repo: true, files: { 'a.txt': 'hello\nworld\n' } });
    await bash(pty, w.id, () => sh(t.proj, 'sed', '-i', 's/hello/bye/', 'a.txt'));
    expect(of(t, 'file.changed').map((e) => [name(e.payload.path), e.payload.kind])).toEqual([['a.txt', 'edit']]);
    const [c] = await list();
    expect(c).toMatchObject({ kind: 'edit', via: 'bash', revertible: true, conflict: false });
    expect(c!.reason).toBeUndefined();
    expect(c!.diff).toContain('-hello');
    expect(c!.diff).toContain('+bye');
    expect((await t.call('change.revert', { sessionId: w.id, force: false })).data).toEqual({ conflicts: [] });
    expect(await readFile(p('a.txt'), 'utf8')).toBe('hello\nworld\n');
    expect(git(t.proj, 'status', '--porcelain')).toBe('');
    expect(await list()).toEqual([]);
  });

  it('rm: the file is listed as deleted and comes back on revert', async () => {
    const { t, w, pty, bash, list, p } = await office({ repo: true, files: { 'gone.txt': 'still here\n' } });
    await bash(pty, w.id, () => sh(t.proj, 'rm', 'gone.txt'));
    expect(of(t, 'file.changed').at(-1)!.payload.kind).toBe('delete');
    const [c] = await list();
    expect(c).toMatchObject({ kind: 'delete', via: 'bash', revertible: true });
    expect(c!.diff).toContain('-still here');
    await t.call('change.revert', { sessionId: w.id, force: false });
    expect(await readFile(p('gone.txt'), 'utf8')).toBe('still here\n');
  });

  it('> into a new file: listed as created, revert deletes it', async () => {
    const { t, w, pty, bash, list, p } = await office({ repo: true });
    await bash(pty, w.id, () => sh(t.proj, 'sh', '-c', 'mkdir -p out && echo fresh > out/new.txt'));
    const [c] = await list();
    expect(c).toMatchObject({ kind: 'create', via: 'bash', revertible: true });
    expect(name(c!.path)).toBe('new.txt');
    expect(c!.diff).toContain('+fresh');
    await t.call('change.revert', { sessionId: w.id, force: false });
    await expect(readFile(p('out/new.txt'))).rejects.toThrow();
  });

  it('a file that was already dirty is listed as not revertible and left alone; untouched dirty files are not listed', async () => {
    const { t, w, pty, bash, list, p } = await office({
      repo: true,
      files: { 'dirty.txt': 'one\n', 'other.txt': 'x\n' },
    });
    await writeFile(p('dirty.txt'), 'one\nuser line\n'); // the user's own uncommitted edit
    await writeFile(p('other.txt'), 'x\nuser\n'); // dirty, but the command does not touch it
    await bash(pty, w.id, () => sh(t.proj, 'sed', '-i', 's/one/ONE/', 'dirty.txt'));
    const changes = await list();
    expect(changes.map((c) => name(c.path))).toEqual(['dirty.txt']);
    expect(changes[0]).toMatchObject({ kind: 'edit', revertible: false, reason: 'dirty_before' });
    expect(changes[0]!.note).toMatch(/uncommitted changes/);
    const r = await t.call('change.revert', { sessionId: w.id, force: true });
    expect(r.data).toEqual({ conflicts: [p('dirty.txt')] });
    expect(await readFile(p('dirty.txt'), 'utf8')).toBe('ONE\nuser line\n'); // never touched
  });

  it('committing an already-dirty file is not a change of it', async () => {
    const { t, w, pty, bash, list, p } = await office({ repo: true, files: { 'c.txt': '1\n' } });
    await writeFile(p('c.txt'), '2\n');
    await bash(pty, w.id, () => {
      git(t.proj, 'commit', '-qam', 'save');
    });
    expect(await list()).toEqual([]);
  });

  it('HEAD moves in the command (edit + commit): content comes back from the pre-command HEAD', async () => {
    const { t, w, pty, bash, list, p } = await office({ repo: true, files: { 'h.txt': 'v1\n' } });
    await bash(pty, w.id, () => {
      sh(t.proj, 'sed', '-i', 's/v1/v2/', 'h.txt');
      git(t.proj, 'commit', '-qam', 'v2');
    });
    const [c] = await list();
    expect(c).toMatchObject({ kind: 'edit', revertible: true });
    expect(c!.diff).toContain('+v2');
    await t.call('change.revert', { sessionId: w.id, force: false });
    expect(await readFile(p('h.txt'), 'utf8')).toBe('v1\n');
  });

  it('mv: the old name is deleted and the new one created', async () => {
    const { t, w, pty, bash, list } = await office({ repo: true, files: { 'from.txt': 'm\n' } });
    await bash(pty, w.id, () => sh(t.proj, 'mv', 'from.txt', 'to.txt'));
    const byName = Object.fromEntries((await list()).map((c) => [name(c.path), c.kind]));
    expect(byName).toEqual({ 'from.txt': 'delete', 'to.txt': 'create' });
  });

  it('file names with spaces and quotes work (nothing goes through a shell)', async () => {
    const odd = `my "quoted" 'file' [1].txt`;
    const fresh = `new * "x".txt`;
    const { t, w, pty, bash, list, p } = await office({ repo: true, files: { [odd]: 'a\n' } });
    await bash(pty, w.id, async () => {
      sh(t.proj, 'sed', '-i', 's/a/b/', odd);
      await writeFile(p(fresh), 'n\n');
    });
    const byName = Object.fromEntries((await list()).map((c) => [name(c.path), c]));
    expect(byName[odd]).toMatchObject({ kind: 'edit', revertible: true });
    expect(byName[odd]!.diff).toContain('+b');
    expect(byName[fresh]).toMatchObject({ kind: 'create', revertible: true });
    expect((await t.call('change.revert', { sessionId: w.id, force: false })).data).toEqual({ conflicts: [] });
    expect(await readFile(p(odd), 'utf8')).toBe('a\n');
    await expect(readFile(p(fresh))).rejects.toThrow();
  });

  it('a Bash command without PostToolUse (failed) is compared when the worker stops', async () => {
    const { t, w, pty, list } = await office({ repo: true, files: { 'f.txt': 'f\n' } });
    await t.hook(pty, w.id, 'PreToolUse', { tool_name: 'Bash', tool_input: { command: 'x' }, tool_use_id: 'toolu_f' });
    sh(t.proj, 'sed', '-i', 's/f/g/', 'f.txt');
    expect(await list()).toEqual([]);
    await t.hook(pty, w.id, 'Stop', {});
    expect((await list()).map((c) => [name(c.path), c.kind])).toEqual([['f.txt', 'edit']]);
  });

  it('two workers busy in one folder at once: the change is marked uncertain, conflict.detected, revert needs force', async () => {
    const { t, ws, list, p } = await office({ repo: true, files: { 's.txt': 's\n' }, workers: 2 });
    const [a, b] = ws as [(typeof ws)[number], (typeof ws)[number]];
    const ta = { tool_name: 'Bash', tool_input: { command: 'x' }, tool_use_id: 'toolu_a' };
    const tb = { tool_name: 'Bash', tool_input: { command: 'y' }, tool_use_id: 'toolu_b' };
    await t.hook(a.pty, a.w.id, 'PreToolUse', ta);
    await t.hook(b.pty, b.w.id, 'PreToolUse', tb);
    sh(t.proj, 'sed', '-i', 's/s/S/', 's.txt'); // who did it? either could have
    await t.hook(b.pty, b.w.id, 'PostToolUse', tb);
    await t.hook(a.pty, a.w.id, 'PostToolUse', ta);
    const mine = await list(b.w.id);
    expect(mine[0]).toMatchObject({ conflict: true, reason: 'uncertain', revertible: true });
    expect(of(t, 'conflict.detected').at(-1)!.payload.sessionIds.sort()).toEqual([a.w.id, b.w.id].sort());
    expect((await t.call('change.revert', { sessionId: b.w.id, force: false })).data).toEqual({
      conflicts: [p('s.txt')],
    });
    expect(await readFile(p('s.txt'), 'utf8')).toBe('S\n');
    await t.call('change.revert', { sessionId: b.w.id, force: true });
    expect(await readFile(p('s.txt'), 'utf8')).toBe('s\n');
  });

  it('one worker alone, run after run: nothing is uncertain', async () => {
    const { t, ws, bash, list } = await office({ repo: true, files: { 'q.txt': 'q\n' }, workers: 2 });
    const [a, b] = ws as [(typeof ws)[number], (typeof ws)[number]];
    await bash(b.pty, b.w.id, () => sh(t.proj, 'true'));
    await bash(a.pty, a.w.id, () => sh(t.proj, 'sed', '-i', 's/q/Q/', 'q.txt'));
    expect((await list(a.w.id))[0]).toMatchObject({ conflict: false, revertible: true });
    expect(of(t, 'conflict.detected')).toEqual([]);
  });
});

describe('Bash changes: revert never destroys what the command did not make', () => {
  const revertAll = async (o: Awaited<ReturnType<typeof office>>): Promise<void> => {
    await o.t.call('change.revert', { sessionId: o.w.id, force: true });
  };

  it('a file that stops being ignored is not "new": revert does not delete it', async () => {
    const o = await office({ repo: true, files: { '.gitignore': '.env\nbuild/\n' } });
    await writeFile(o.p('.env'), 'SECRET=1\n');
    sh(o.t.proj, 'sh', '-c', 'mkdir build && echo old > build/out.txt');
    await o.bash(o.pty, o.w.id, () => sh(o.t.proj, 'sh', '-c', ': > .gitignore'));
    const byName = Object.fromEntries((await o.list()).map((c) => [name(c.path), c]));
    expect(byName['.env']?.revertible ?? false).toBe(false);
    expect(byName['out.txt']?.revertible ?? false).toBe(false);
    await revertAll(o);
    expect(await readFile(o.p('.env'), 'utf8')).toBe('SECRET=1\n');
    expect(await readFile(o.p('build/out.txt'), 'utf8')).toBe('old\n');
  });

  it('git rm --cached: the file stays on disk after revert', async () => {
    const o = await office({ repo: true, files: { 'k.txt': 'k\n' } });
    await o.bash(o.pty, o.w.id, () => {
      git(o.t.proj, 'rm', '-q', '--cached', 'k.txt');
    });
    await revertAll(o);
    expect(await readFile(o.p('k.txt'), 'utf8')).toBe('k\n');
  });

  it('symlinks and nested repositories are not listed: revert cannot reach their targets', async () => {
    const o = await office({ repo: true, files: { 'target.txt': 't\n' } });
    await o.bash(o.pty, o.w.id, () => sh(o.t.proj, 'sh', '-c', 'ln -s target.txt link && git init -q nested'));
    expect(await o.list()).toEqual([]);
    await revertAll(o);
    expect(await readFile(o.p('target.txt'), 'utf8')).toBe('t\n');
  });

  it('a deleted script comes back executable', async () => {
    const o = await office({ repo: true });
    await writeFile(o.p('run.sh'), '#!/bin/sh\n', { mode: 0o755 });
    git(o.t.proj, 'add', 'run.sh');
    git(o.t.proj, 'commit', '-qm', 'script');
    await o.bash(o.pty, o.w.id, () => sh(o.t.proj, 'rm', 'run.sh'));
    await o.list();
    await revertAll(o);
    expect((await stat(o.p('run.sh'))).mode & 0o111).not.toBe(0);
  });

  it('a command that never reported finishing is uncertain: a later user edit is not reverted without force', async () => {
    const o = await office({ repo: true, files: { 'u.txt': 'u\n' } });
    await o.t.hook(o.pty, o.w.id, 'PreToolUse', { tool_name: 'Bash', tool_input: {}, tool_use_id: 'toolu_denied' });
    await writeFile(o.p('u.txt'), 'the user typed this\n'); // the command was denied; the user edits
    await o.t.hook(o.pty, o.w.id, 'Stop', {});
    expect((await o.list())[0]).toMatchObject({ conflict: true, reason: 'uncertain' });
    await o.t.call('change.revert', { sessionId: o.w.id, force: false });
    expect(await readFile(o.p('u.txt'), 'utf8')).toBe('the user typed this\n');
  });
});

describe('Bash changes outside git, and when git is slow', () => {
  it('not a git repository: Bash is not tracked', async () => {
    const { t, w, pty, bash, list, p } = await office({ repo: false });
    await writeFile(p('plain.txt'), 'p\n');
    await bash(pty, w.id, () => sh(t.proj, 'sed', '-i', 's/p/P/', 'plain.txt'));
    expect(await list()).toEqual([]);
    expect(of(t, 'file.changed')).toEqual([]);
  });

  it('the panel says Bash changes are shown only in a git repository, in all three languages', async () => {
    const dir = new URL('../src/renderer/i18n/locales/', import.meta.url).pathname;
    const read = async (l: string): Promise<Record<string, string>> =>
      JSON.parse(await readFile(join(dir, `${l}.json`), 'utf8')) as Record<string, string>;
    expect((await read('en'))['changes.bash']).toMatch(/only in a git repository/);
    expect((await read('uz'))['changes.bash']).toMatch(/faqat git repoda/);
    expect((await read('ru'))['changes.bash']).toMatch(/только в git/);
  });

  it('git slower than the limit: that Bash command is skipped and logged, and the hook is not held up', async () => {
    const root = await mkdtemp(join(tmpdir(), 'agentlounge-slowgit-'));
    const slow = join(root, 'git');
    await writeFile(slow, '#!/bin/sh\nsleep 5\n');
    await chmod(slow, 0o755);
    const store = new SqliteStore(join(root, 'db'));
    cleanups.push(() => store.close());
    const logs: string[] = [];
    const tracker = new ChangeTracker(store, {
      dir: root,
      sessionOf: (id) => ({ id, projectPath: root }),
      gitBin: slow,
      bashTimeoutMs: 200,
      log: (m) => logs.push(m),
    });
    const t0 = Date.now();
    await tracker.before('s1', 'Bash', { command: 'x' }, 'toolu_1');
    const took = Date.now() - t0;
    expect(took).toBeLessThan(1500);
    expect(logs.join('\n')).toMatch(/bash tracking skipped: git did not answer in time/);
    expect(await tracker.after('s1', 'Bash', { command: 'x' }, 'toolu_1')).toEqual([]);
    expect(store.changesOf()).toEqual([]);
  });
});
