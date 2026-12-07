import { mkdtemp, readFile, writeFile, stat } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { agentCommands } from '@agentlounge/shared';
import { describe, expect, it } from 'vitest';
import { runDoctor, type DoctorDeps, type Exec } from '../src/main/doctor.js';
import { createLogger, redact } from '../src/main/log.js';

describe('error log (8.1-4)', () => {
  it('masks keys, tokens, emails, long secrets and the home folder', () => {
    const home = homedir();
    const out = redact(
      `failed at ${home}/proj/a.ts with sk-ant-api03-ABCDEFGH12345678 and Bearer abcdef1234567890 token=hunter2 x-agentlounge-token: ${'a'.repeat(48)} mail me@example.com ${'Z9_-'.repeat(12)}`,
    );
    expect(out).not.toContain('sk-ant');
    expect(out).not.toContain('abcdef1234567890');
    expect(out).not.toContain('hunter2');
    expect(out).not.toContain('me@example.com');
    expect(out).not.toContain('a'.repeat(48));
    expect(out).not.toContain('Z9_-Z9_-');
    expect(out).toContain('~/proj/a.ts');
  });
  it('writes one JSON line per event, truncates long text, rotates at 1 MB, and the file is private', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'agentlounge-log-'));
    const file = join(dir, 'logs', 'agentlounge.log');
    const log = createLogger(file, () => '2026-12-03T10:00:00.000Z');
    log.error('ipc', 'agent.spawn failed: project folder not found: demo');
    log.warn('team', 'x'.repeat(5000));
    const lines = (await readFile(file, 'utf8'))
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l) as { ts: string; level: string; area: string; msg: string });
    expect(lines).toHaveLength(2);
    expect(lines[0]).toEqual({
      ts: '2026-12-03T10:00:00.000Z',
      level: 'error',
      area: 'ipc',
      msg: 'agent.spawn failed: project folder not found: demo',
    });
    expect(lines[1]!.msg.length).toBeLessThanOrEqual(400);
    expect((await stat(file)).mode & 0o077).toBe(0);
    await writeFile(file, 'y'.repeat(1_000_001));
    log.info('app', 'after rotation');
    expect((await stat(`${file}.1`)).size).toBe(1_000_001);
    expect((await readFile(file, 'utf8')).trim().split('\n')).toHaveLength(1);
  });
  it('never throws, even when the folder cannot be written', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'agentlounge-log-'));
    await writeFile(join(dir, 'afile'), 'x');
    const log = createLogger(join(dir, 'afile', 'sub', 'agentlounge.log')); // a file where a folder should be
    expect(() => {
      log.error('x', 'y');
    }).not.toThrow();
  });
});

describe('first-open checks (8.1-5)', () => {
  const ok: Exec = async (file, args) => {
    if (file === 'claude' && args[0] === '--version') return { ok: true, stdout: '2.1.334 (Claude Code)\n' };
    if (file === 'claude' && args[0] === 'auth')
      return {
        ok: true,
        stdout: JSON.stringify({ loggedIn: true, authMethod: 'claude.ai', email: 'secret@example.com' }),
      };
    if (file === 'pnpm') return { ok: true, stdout: '12.25.1\n' };
    return { ok: false, stdout: '' };
  };
  const deps = (over: Partial<DoctorDeps> = {}): DoctorDeps => ({
    exec: ok,
    hookProbe: async () => true,
    ptyProbe: async () => true,
    readGlobalSettings: async () => null,
    ...over,
  });

  it('all good', async () => {
    const checks = await runDoctor(deps());
    expect(checks.map((c) => [c.id, c.ok])).toEqual([
      ['claude_installed', true],
      ['claude_logged_in', true],
      ['pnpm_installed', true],
      ['hooks_work', true],
      ['node_pty', true],
      ['global_hooks', true],
    ]);
    expect(checks[0]!.detail).toBe('2.1.334 (Claude Code)');
    expect(JSON.stringify(checks)).not.toContain('secret@example.com'); // the account e-mail is never copied
    expect(checks.every((c) => agentCommands['doctor.run'].output.safeParse({ checks: [c] }).success)).toBe(true);
  });
  it('claude missing: says so and does not claim login status', async () => {
    const checks = await runDoctor(deps({ exec: async () => ({ ok: false, stdout: '' }) }));
    const by = Object.fromEntries(checks.map((c) => [c.id, c]));
    expect(by['claude_installed']).toMatchObject({ ok: false });
    expect(by['claude_installed']!.detail).toContain('claude.com');
    expect(by['claude_logged_in']).toMatchObject({ ok: false });
    expect(by['pnpm_installed']).toMatchObject({ ok: false });
  });
  it('not logged in', async () => {
    const exec: Exec = async (f, a) =>
      f === 'claude' && a[0] === 'auth' ? { ok: false, stdout: JSON.stringify({ loggedIn: false }) } : ok(f, a, 1);
    const by = Object.fromEntries((await runDoctor(deps({ exec }))).map((c) => [c.id, c]));
    expect(by['claude_logged_in']).toMatchObject({ ok: false });
    expect(by['claude_logged_in']!.detail).toMatch(/sign in/);
    expect(by['claude_installed']!.ok).toBe(true);
  });
  it('pnpm via corepack is a hint, probes that fail or throw are reported, and global hooks are only counted', async () => {
    const exec: Exec = async (f, a, t) =>
      f === 'pnpm' ? { ok: false, stdout: '' } : f === 'corepack' ? { ok: true, stdout: '0.1' } : ok(f, a, t);
    const checks = await runDoctor(
      deps({
        exec,
        hookProbe: async () => {
          throw new Error('refused');
        },
        ptyProbe: async () => false,
        readGlobalSettings: async () =>
          JSON.stringify({ hooks: { PreToolUse: [{ hooks: [{ command: 'rm -rf / # SECRET' }] }], Stop: [] } }),
      }),
    );
    const by = Object.fromEntries(checks.map((c) => [c.id, c]));
    expect(by['pnpm_installed']!.detail).toContain('corepack enable');
    expect(by['hooks_work']).toMatchObject({ ok: false });
    expect(by['node_pty']).toMatchObject({ ok: false });
    expect(by['global_hooks']).toMatchObject({ ok: false });
    expect(by['global_hooks']!.detail).toContain('2 event type');
    expect(JSON.stringify(checks)).not.toContain('SECRET');
  });
  it('broken global settings file does not break the check', async () => {
    const by = Object.fromEntries(
      (await runDoctor(deps({ readGlobalSettings: async () => '{not json' }))).map((c) => [c.id, c]),
    );
    expect(by['global_hooks']!.ok).toBe(true);
  });
});

describe('doctor.run over IPC', () => {
  it('returns the checks from the doctor dependency', async () => {
    const { setup, runCleanups } = await import('./harness.js');
    const t = await setup();
    expect((await t.call('doctor.run', {})).data).toEqual({
      checks: [{ id: 'claude_installed', ok: true, detail: 'fake' }],
    });
    await runCleanups();
  });
});
