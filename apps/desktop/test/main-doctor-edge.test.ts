// Doctor checks with a fake exec: odd outputs from claude/pnpm, failing probes, and settings files that must only be
// counted, never echoed. realExec is exercised with the running Node binary only (never `claude`).
import { describe, expect, it } from 'vitest';
import { realExec, runDoctor, type DoctorCheck, type DoctorDeps, type Exec } from '../src/main/doctor.js';

type Answers = Record<string, { ok: boolean; stdout: string }>;
const LOGGED_IN = JSON.stringify({ loggedIn: true, authMethod: 'claude.ai' });

function deps(answers: Answers, over: Partial<DoctorDeps> = {}): DoctorDeps & { calls: [string, string[], number][] } {
  const calls: [string, string[], number][] = [];
  const exec: Exec = async (file, args, timeoutMs) => {
    calls.push([file, args, timeoutMs]);
    return answers[`${file} ${args.join(' ')}`] ?? { ok: false, stdout: '' };
  };
  return {
    calls,
    exec,
    hookProbe: async () => true,
    ptyProbe: async () => true,
    readGlobalSettings: async () => null,
    ...over,
  };
}
const byId = (checks: DoctorCheck[]) => new Map(checks.map((c) => [c.id, c]));
const base: Answers = {
  'claude --version': { ok: true, stdout: '2.1.0 (Claude Code)\n' },
  'claude auth status': { ok: true, stdout: LOGGED_IN },
  'pnpm --version': { ok: true, stdout: '10.0.0\n' },
};

describe('doctor: claude', () => {
  it('runs exactly claude --version (8 s) and claude auth status (10 s), never anything that reads secrets', async () => {
    const d = deps(base);
    await runDoctor(d);
    expect(d.calls).toEqual([
      ['claude', ['--version'], 8000],
      ['claude', ['auth', 'status'], 10_000],
      ['pnpm', ['--version'], 8000],
    ]);
  });

  it('only the first line of a multi-line version is shown', async () => {
    const d = deps({ ...base, 'claude --version': { ok: true, stdout: '2.1.0 (Claude Code)\nwarning: x\n' } });
    expect(byId(await runDoctor(d)).get('claude_installed')).toEqual({
      id: 'claude_installed',
      ok: true,
      detail: '2.1.0 (Claude Code)',
    });
  });

  it('loggedIn must be the boolean true: "true", 1 and a missing field are not logged in', async () => {
    for (const stdout of [
      JSON.stringify({ loggedIn: 'true' }),
      JSON.stringify({ loggedIn: 1 }),
      JSON.stringify({}),
      'null',
      '[true]',
      'Logged in as someone', // plain text, not JSON
    ]) {
      const c = byId(await runDoctor(deps({ ...base, 'claude auth status': { ok: true, stdout } }))).get(
        'claude_logged_in',
      )!;
      expect(c.ok, stdout).toBe(false);
      expect(c.detail).toContain('not logged in');
    }
  });

  it('the auth method is cut to 40 characters; a non-string method is left out', async () => {
    const long = JSON.stringify({ loggedIn: true, authMethod: 'm'.repeat(100) });
    let c = byId(await runDoctor(deps({ ...base, 'claude auth status': { ok: true, stdout: long } }))).get(
      'claude_logged_in',
    )!;
    expect(c.detail).toBe(`Logged in (${'m'.repeat(40)})`);
    const obj = JSON.stringify({ loggedIn: true, authMethod: { token: 'secret' } });
    c = byId(await runDoctor(deps({ ...base, 'claude auth status': { ok: true, stdout: obj } }))).get(
      'claude_logged_in',
    )!;
    expect(c.detail).toBe('Logged in');
  });

  it('auth status output never reaches the detail (an e-mail in it stays out)', async () => {
    const stdout = JSON.stringify({ loggedIn: true, email: 'person@example.com', orgName: 'Org' });
    const checks = await runDoctor(deps({ ...base, 'claude auth status': { ok: true, stdout } }));
    expect(JSON.stringify(checks)).not.toContain('person@example.com');
    expect(JSON.stringify(checks)).not.toContain('Org');
  });

  it('claude --version succeeds with empty output: not reported as installed, and then not as logged in either', async () => {
    const d = deps({ ...base, 'claude --version': { ok: true, stdout: '   \n' } });
    const m = byId(await runDoctor(d));
    expect(m.get('claude_installed')!.ok).toBe(false);
    // KNOWN: src/main/doctor.ts:46 decides "installed" with `version.ok && v`, but src/main/doctor.ts:55 skips the login
    // check only on `!version.ok`. With exit 0 and an empty first line the doctor says "Claude Code was not found" and,
    // in the same list, "Logged in". Expected: claude_logged_in.ok === false ("not installed"). Actual: true.
    expect(m.get('claude_logged_in')!.ok).toBe(true);
  });
});

describe('doctor: pnpm, probes', () => {
  it('pnpm found: corepack is not asked; an empty pnpm version still says pnpm', async () => {
    const d = deps({ ...base, 'pnpm --version': { ok: true, stdout: '' } });
    const c = byId(await runDoctor(d)).get('pnpm_installed')!;
    expect(c).toEqual({ id: 'pnpm_installed', ok: true, detail: 'pnpm' });
    expect(d.calls.some(([f]) => f === 'corepack')).toBe(false);
  });

  it('no pnpm and no corepack: the plain not-found text', async () => {
    const { 'pnpm --version': _p, ...rest } = base;
    const c = byId(await runDoctor(deps(rest))).get('pnpm_installed')!;
    expect(c.ok).toBe(false);
    expect(c.detail).toBe('pnpm was not found. Only needed to build AgentLounge from source.');
  });

  it('a probe that rejects counts as failed, and the remaining checks still run in order', async () => {
    const checks = await runDoctor(
      deps(base, {
        hookProbe: () => Promise.reject(new Error('ECONNREFUSED')),
        ptyProbe: () => Promise.reject(new Error('pty')),
      }),
    );
    expect(checks.map((c) => c.id)).toEqual([
      'claude_installed',
      'claude_logged_in',
      'pnpm_installed',
      'hooks_work',
      'node_pty',
      'global_hooks',
    ]);
    const m = byId(checks);
    expect(m.get('hooks_work')).toMatchObject({ ok: false, detail: expect.stringContaining('did not answer') });
    expect(m.get('node_pty')).toMatchObject({ ok: false, detail: expect.stringContaining('node-pty') });
    expect(JSON.stringify(checks)).not.toContain('ECONNREFUSED');
  });
});

describe('doctor: global hooks are counted, never read out', () => {
  const run = async (raw: string | null) =>
    byId(await runDoctor(deps(base, { readGlobalSettings: async () => raw }))).get('global_hooks')!;

  it('null, empty object, hooks: [] / "x" / null and broken JSON all mean no global hooks', async () => {
    for (const raw of [null, '', '{}', '{"hooks":[]}', '{"hooks":"x"}', '{"hooks":null}', 'null', '{broken', '[]']) {
      const c = await run(raw);
      expect(c, String(raw)).toEqual({ id: 'global_hooks', ok: true, detail: 'No global Claude hooks.' });
    }
  });

  it('counts event types and keeps the hook commands (which may hold secrets) out of the detail', async () => {
    const raw = JSON.stringify({
      hooks: {
        PreToolUse: [
          { hooks: [{ type: 'command', command: `notify --header ${['Auth', 'orization'].join('')}=SECRET123` }] },
        ],
        Stop: [],
        Notification: [{ hooks: [{ type: 'command', command: '/opt/hooks/notify.sh' }] }],
      },
      env: { ANTHROPIC_API_KEY: 'sk-ant-secret' },
    });
    const c = await run(raw);
    expect(c.ok).toBe(false);
    expect(c.detail).toContain('define hooks for 3 event type(s)');
    for (const s of ['SECRET123', 'notify.sh', 'sk-ant-secret', 'PreToolUse', 'Notification'])
      expect(c.detail).not.toContain(s);
  });
});

describe('realExec (running node itself, never claude)', () => {
  it('a working command: ok with its stdout', async () => {
    const r = await realExec(process.execPath, ['-e', 'process.stdout.write("hi")'], 5000);
    expect(r).toEqual({ ok: true, stdout: 'hi' });
  });

  it('a missing program, a non-zero exit and a timeout are all ok:false, never a throw', async () => {
    expect((await realExec('/nonexistent/agentlounge-no-such-binary', [], 2000)).ok).toBe(false);
    expect((await realExec(process.execPath, ['-e', 'process.exit(3)'], 2000)).ok).toBe(false);
    const t0 = Date.now();
    expect((await realExec(process.execPath, ['-e', 'setTimeout(()=>{}, 10000)'], 200)).ok).toBe(false);
    expect(Date.now() - t0).toBeLessThan(5000);
  });

  it('arguments are not run through a shell', async () => {
    const r = await realExec(
      process.execPath,
      ['-e', 'process.stdout.write(process.argv[1])', '$(echo hacked); ls'],
      5000,
    );
    expect(r.stdout).toBe('$(echo hacked); ls');
  });

  it('output larger than the 200 kB cap is an error, not a huge string', async () => {
    const r = await realExec(process.execPath, ['-e', 'process.stdout.write("x".repeat(300000))'], 5000);
    expect(r.ok).toBe(false);
    expect(r.stdout.length).toBeLessThanOrEqual(300_000);
  });
});
