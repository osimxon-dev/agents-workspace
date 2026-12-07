import { spawn } from 'node:child_process';
import { mkdtemp, mkdir, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { type AgentEvent } from '@agentlounge/shared';
import { expect } from 'vitest';
import { registerAgentIpc } from '../src/main/agents/ipc.js';
import { AgentManager } from '../src/main/agents/manager.js';
import { SqliteStore } from '../src/main/store.js';
import { fakeSpawner, type FakePty } from './fakes.js';

export const MCP = new URL('../resources/team-mcp.cjs', import.meta.url).pathname;
export const own = { senderFrame: { url: 'file:///app/index.html' } };
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- IPC replies differ per channel; tests read the fields they asked for
export type Res = { ok: boolean; data?: any; error?: { code: string; message: string } };
export const cleanups: (() => Promise<void> | void)[] = [];
export async function runCleanups(): Promise<void> {
  for (const c of cleanups.splice(0).reverse()) await c();
}
export const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
export const FAST = { typingQuietMs: 60, readySettleMs: 20, enterDelayMs: 10, turnTimeoutMs: 400, nudgeMinMs: 0 };

export async function setup(
  db?: string,
  extra: {
    timing?: Partial<typeof FAST & { startupPromptMs: number }>;
    maxWorkers?: number;
    permissionWaitMs?: number;
    gitCheck?: (cwd: string) => Promise<boolean>;
  } = {},
) {
  const root = await mkdtemp(join(tmpdir(), 'agentlounge-chat-'));
  const proj = join(root, 'proj');
  await mkdir(proj);
  const store = new SqliteStore(db ?? join(root, 'agentlounge.db'));
  const sp = fakeSpawner();
  const events: AgentEvent[] = [];
  const manager = new AgentManager({
    dataDir: join(root, 's'),
    spawnPty: sp.spawn,
    store,
    emit: (e) => events.push(e),
    env: { PATH: '/bin' },
    transcriptExists: async () => true,
    teamMcpPath: MCP,
    mcpCommand: process.execPath,
    timing: { ...FAST, ...extra.timing },
    ...(extra.maxWorkers ? { maxWorkers: extra.maxWorkers } : {}),
    ...(extra.permissionWaitMs ? { permissionWaitMs: extra.permissionWaitMs } : {}),
    ...(extra.gitCheck ? { gitCheck: extra.gitCheck } : {}),
  });
  await manager.start();
  const handlers = new Map<string, (e: unknown, i: unknown) => Promise<Res>>();
  registerAgentIpc(
    {
      handle: (c, l) => {
        handlers.set(c, l as never);
      },
    },
    manager,
    { store, doctor: async () => [{ id: 'claude_installed', ok: true, detail: 'fake' }] },
  );
  const call = (c: string, i: unknown = {}): Promise<Res> => handlers.get(`agentlounge:${c}`)!(own, i);
  cleanups.push(async () => {
    await manager.dispose();
    try {
      store.close();
    } catch {
      /* closed by the test */
    }
  });
  /** Posts a hook like the curl in the session's settings file does. */
  const hook = async (pty: FakePty, id: string, event: string, payload: object = {}): Promise<unknown> => {
    const settings = JSON.parse(await readFile(pty.args[pty.args.indexOf('--settings') + 1]!, 'utf8')) as {
      hooks: Record<string, { hooks: { command: string }[] }[]>;
      statusLine: { command: string };
    };
    const cmd = event === 'StatusLine' ? settings.statusLine.command : settings.hooks[event]![0]!.hooks[0]!.command;
    const url = /(http:\/\/127\.0\.0\.1:\d+\/\S+?)(?: \|\||\s>|$)/.exec(cmd)![1]!;
    const token = (await readFile(/-H @"([^"]+)"/.exec(cmd)![1]!, 'utf8')).split(': ')[1]!.trim();
    expect(url).toContain(id);
    const res = await fetch(url, {
      method: 'POST',
      body: JSON.stringify(payload),
      headers: { 'x-agentlounge-token': token },
    });
    return (await res.json()) as unknown;
  };
  /** Minimal MCP client over stdio against the real resources/team-mcp.cjs, configured from the agent's own --mcp-config file. */
  const mcp = async (pty: FakePty) => {
    const cfg = JSON.parse(await readFile(pty.args[pty.args.indexOf('--mcp-config') + 1]!, 'utf8')).mcpServers.team as {
      command: string;
      args: string[];
      env: Record<string, string>;
    };
    return mcpClient(cfg.command, cfg.args, { ...process.env, ...cfg.env });
  };
  return { root, proj, store, sp, events, manager, call, hook, mcp };
}

export function mcpClient(cmd: string, args: string[], env: NodeJS.ProcessEnv) {
  const child = spawn(cmd, args, { env, stdio: ['pipe', 'pipe', 'inherit'] });
  let buf = '';
  let next = 1;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- JSON-RPC replies from the MCP server are untyped
  const waiting = new Map<number, (m: any) => void>();
  child.stdout.on('data', (d: Buffer) => {
    buf += d.toString();
    for (let i = buf.indexOf('\n'); i >= 0; i = buf.indexOf('\n')) {
      const line = buf.slice(0, i);
      buf = buf.slice(i + 1);
      const m = JSON.parse(line);
      waiting.get(m.id)?.(m);
    }
  });
  cleanups.push(() => {
    child.kill();
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- JSON-RPC replies from the MCP server are untyped
  const rpc = (method: string, params: object = {}): Promise<any> =>
    new Promise((resolve) => {
      const id = next++;
      waiting.set(id, resolve);
      child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
    });
  const tool = async (name: string, args: object = {}): Promise<{ text: string; isError: boolean }> => {
    const r = await rpc('tools/call', { name, arguments: args });
    return { text: r.result.content[0].text, isError: !!r.result.isError };
  };
  return { rpc, tool };
}

/** Brings a fake worker to "idle and ready": SessionStart then Stop. */
export async function idle(t: Awaited<ReturnType<typeof setup>>, pty: FakePty, id: string): Promise<void> {
  await t.hook(pty, id, 'SessionStart');
  await t.hook(pty, id, 'Stop');
  await wait(FAST.readySettleMs + 10);
}
export const nudges = (pty: FakePty): string[] => pty.written.filter((w) => w.startsWith('[AgentLounge]'));
