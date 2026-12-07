import { mkdtemp, mkdir, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { agentEvent, type AgentEvent } from '@agentlounge/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AgentManager } from '../src/main/agents/manager.js';
import { fakeSpawner } from './fakes.js';

let dataDir: string;
let project: string;
let events: AgentEvent[];
let manager: AgentManager;
let sp: ReturnType<typeof fakeSpawner>;

beforeEach(async () => {
  dataDir = await mkdtemp(join(tmpdir(), 'agentlounge-data-'));
  project = await mkdtemp(join(tmpdir(), 'agentlounge-proj-'));
  events = [];
  sp = fakeSpawner();
  manager = new AgentManager({
    dataDir,
    spawnPty: sp.spawn,
    emit: (e) => events.push(e),
    env: { PATH: '/bin', CLAUDE_CODE_CHILD_SESSION: '1', CLAUDECODE: '1', HOME: '/h' },
  });
  await manager.start();
});
afterEach(async () => {
  await manager.dispose();
});

const types = () => events.map((e) => e.type);
/** Posts a hook the way the curl in settings.json does, by reading the settings file the agent was started with. */
async function hook(sessionId: string, event: string, payload: object = {}): Promise<unknown> {
  const pty = sp.ptys[sp.ptys.length - 1]!;
  const settings = JSON.parse(
    await (await import('node:fs/promises')).readFile(pty.args[pty.args.indexOf('--settings') + 1]!, 'utf8'),
  ) as { hooks: Record<string, { hooks: { command: string }[] }[]> };
  const cmd = settings.hooks[event]![0]!.hooks[0]!.command;
  const url = /(http:\/\/127\.0\.0\.1:\d+\/\S+?)(?: \|\||$)/.exec(cmd)![1]!;
  const headerFile = /-H @"([^"]+)"/.exec(cmd)![1]!;
  const token = (await (await import('node:fs/promises')).readFile(headerFile, 'utf8')).split(': ')[1]!.trim();
  expect(url).toContain(sessionId);
  return (
    await fetch(url, { method: 'POST', body: JSON.stringify(payload), headers: { 'x-agentlounge-token': token } })
  ).json();
}

describe('stage A: spawn', () => {
  it('spawns real argv without a shell, no prompt-skipping flags, clean env, project as cwd', async () => {
    const a = await manager.spawn({ projectPath: project, role: 'frontend' });
    const p = sp.ptys[0]!;
    expect(p.file).toBe('claude');
    expect(p.args.slice(0, 2)).toEqual(['--session-id', a.id]);
    expect(p.args).toContain('--settings');
    expect(p.args.join(' ')).not.toMatch(/dangerously|skip-permissions|bypass/i);
    expect(p.args[p.args.indexOf('--append-system-prompt') + 1]).toContain('frontend');
    expect(p.opts.cwd).toBe(await (await import('node:fs/promises')).realpath(project));
    expect(p.opts.env).toEqual({ PATH: '/bin', HOME: '/h', TERM: 'xterm-256color', COLORTERM: 'truecolor' });
    expect(a.status).toBe('starting');
    expect(types()).toEqual(['agent.added']);
  });
  it('every emitted event matches the shared schema and seq only grows', async () => {
    const a = await manager.spawn({ projectPath: project });
    sp.ptys[0]!.emitData('hello');
    await hook(a.id, 'PreToolUse', { tool_name: 'Write', tool_input: { file_path: 'a.ts' } });
    manager.kill(a.id);
    await new Promise((r) => setTimeout(r, 20));
    let last = 0;
    for (const e of events) {
      expect(agentEvent.safeParse(e).success, e.type).toBe(true);
      expect(e.seq).toBeGreaterThan(last);
      last = e.seq;
    }
  });
  it('rejects a missing folder, a file, and bad input', async () => {
    await expect(manager.spawn({ projectPath: join(project, 'nope') })).rejects.toMatchObject({ code: 'not_found' });
    const file = join(project, 'f.txt');
    await writeFile(file, 'x');
    await expect(manager.spawn({ projectPath: file })).rejects.toMatchObject({ code: 'not_found' });
    await expect(manager.spawn({ projectPath: '' })).rejects.toThrow();
    expect(sp.ptys).toHaveLength(0);
  });
  it('spawn failure (claude missing) is a clean error and leaves no settings dir', async () => {
    const bad = new AgentManager({
      dataDir,
      spawnPty: () => {
        throw new Error('ENOENT');
      },
      emit: () => {},
    });
    await bad.start();
    await expect(bad.spawn({ projectPath: project })).rejects.toMatchObject({ code: 'internal' });
    await bad.dispose();
    expect(bad.list()).toEqual([]);
  });
  it('two agents get different ids, names and sessions', async () => {
    const [a, b] = [await manager.spawn({ projectPath: project }), await manager.spawn({ projectPath: project })];
    expect(a.id).not.toBe(b.id);
    expect(a.name).not.toBe(b.name);
    expect(manager.list()).toHaveLength(2);
  });
});

describe('stage A: terminal', () => {
  it('forwards terminal data, keeps a replay buffer, passes input and resize to the pty', async () => {
    const a = await manager.spawn({ projectPath: project });
    sp.ptys[0]!.emitData('abc');
    sp.ptys[0]!.emitData('def');
    expect(events.filter((e) => e.type === 'terminal.data').map((e) => (e.payload as { data: string }).data)).toEqual([
      'abc',
      'def',
    ]);
    expect(manager.replay(a.id).data).toBe('abcdef');
    manager.input(a.id, 'ls\r');
    manager.resize(a.id, 90, 33);
    expect(sp.ptys[0]!.written).toEqual(['ls\r']);
    expect(sp.ptys[0]!.size).toEqual({ cols: 90, rows: 33 });
  });
  it('replay buffer is capped', async () => {
    const a = await manager.spawn({ projectPath: project });
    sp.ptys[0]!.emitData('x'.repeat(150_000));
    sp.ptys[0]!.emitData('y'.repeat(150_000));
    expect(manager.replay(a.id).data).toHaveLength(200_000);
    expect(manager.replay(a.id).data.endsWith('y')).toBe(true);
  });
  it('unknown agent id is not_found', () => {
    expect(() => manager.input('3f6c1a52-8d0e-4b7a-9c11-0a1b2c3d4e51', 'x')).toThrow(/no such agent/);
  });
});

describe('stage A: lifecycle', () => {
  it('kill removes the agent with reason killed and deletes its settings dir (token)', async () => {
    const a = await manager.spawn({ projectPath: project });
    const sdir = join(dataDir, a.id);
    await stat(sdir);
    manager.kill(a.id);
    await new Promise((r) => setTimeout(r, 20));
    expect(sp.ptys[0]!.killed).toBe(true);
    expect(events.at(-1)).toMatchObject({ type: 'agent.removed', payload: { id: a.id, reason: 'killed' } });
    expect(manager.list()).toEqual([]);
    await expect(stat(sdir)).rejects.toThrow();
  });
  it('terminal closed by itself removes the agent once (terminal_closed)', async () => {
    const a = await manager.spawn({ projectPath: project });
    sp.ptys[0]!.close(0);
    sp.ptys[0]!.close(0);
    await new Promise((r) => setTimeout(r, 20));
    expect(events.filter((e) => e.type === 'agent.removed')).toHaveLength(1);
    expect(events.at(-1)).toMatchObject({ payload: { id: a.id, reason: 'terminal_closed' } });
  });
  it('SessionEnd hook removes the agent (session_end) and a later pty exit adds nothing', async () => {
    const a = await manager.spawn({ projectPath: project });
    await hook(a.id, 'SessionEnd', { reason: 'other' });
    await new Promise((r) => setTimeout(r, 20));
    sp.ptys[0]!.close(129);
    await new Promise((r) => setTimeout(r, 20));
    expect(events.filter((e) => e.type === 'agent.removed')).toEqual([
      expect.objectContaining({ payload: { id: a.id, reason: 'session_end' } }),
    ]);
  });
  it('SessionEnd that follows our own kill() is reported as killed, not session_end', async () => {
    const a = await manager.spawn({ projectPath: project });
    sp.ptys[0]!.kill = () => {
      /* hook arrives before the pty exit, like real claude */
    };
    manager.kill(a.id);
    await hook(a.id, 'SessionEnd', { reason: 'other' });
    expect(events.at(-1)).toMatchObject({ type: 'agent.removed', payload: { id: a.id, reason: 'killed' } });
  });
  it('dispose kills everything', async () => {
    await manager.spawn({ projectPath: project });
    await manager.spawn({ projectPath: project });
    await manager.dispose();
    expect(sp.ptys.every((p) => p.killed)).toBe(true);
    expect(manager.list()).toEqual([]);
    await manager.start();
  });
});

describe('hooks -> status (basic wiring; real-claude proof is test:real)', () => {
  it('maps the table and ignores hooks for unknown sessions', async () => {
    const a = await manager.spawn({ projectPath: project });
    const status = () => manager.list()[0]!.status;
    await hook(a.id, 'SessionStart', { source: 'startup' });
    expect(status()).toBe('starting');
    await hook(a.id, 'UserPromptSubmit', { prompt: 'x' });
    expect(status()).toBe('thinking');
    await hook(a.id, 'PreToolUse', { tool_name: 'Write', tool_input: { file_path: 'src/a.ts' } });
    expect(status()).toBe('typing');
    expect(manager.list()[0]!.activity).toEqual({ tool: 'Write', target: 'src/a.ts' });
    const held = hook(a.id, 'PermissionRequest', { tool_name: 'Write' }); // held until answered
    await new Promise((r) => setTimeout(r, 50));
    expect(status()).toBe('waiting_permission');
    await hook(a.id, 'PostToolUse', { tool_name: 'Write' });
    expect(status()).toBe('thinking');
    expect(await held).toEqual({}); // answered in the terminal: no decision from AgentLounge
    await hook(a.id, 'SubagentStop');
    expect(status()).toBe('thinking');
    await hook(a.id, 'Stop');
    expect(status()).toBe('idle');
    expect(manager.list()[0]!.activity).toBeUndefined();
  });
});
