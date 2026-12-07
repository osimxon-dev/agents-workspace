// REAL `claude` check of the permissions center, change tracking and usage feed. Skipped unless AGENTLOUNGE_REAL=1 (it spends a little
// of the Claude limit: one session, three one-line prompts). node-pty must be built for plain Node: set AGENTLOUNGE_NODE_PTY to such a
// copy (for example spikes/claude-cli/node_modules/node-pty of a checkout where `npm i` was run).
//   AGENTLOUNGE_REAL=1 AGENTLOUNGE_NODE_PTY=/path/to/node-pty corepack pnpm exec vitest run test/real.test.ts
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { chmod, mkdtemp, readdir, readFile, realpath, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AgentEvent } from '@agentlounge/shared';
import { describe, expect, it } from 'vitest';
import { AgentManager } from '../src/main/agents/manager.js';
import type { SpawnPty } from '../src/main/agents/pty.js';
import { SqliteStore } from '../src/main/store.js';
import { applyLegacyEnv } from '../src/main/legacy.js';

applyLegacyEnv(process.env); // OLAM_REAL / OLAM_NODE_PTY still work for one more version

const real = process.env['AGENTLOUNGE_REAL'] === '1' && !!process.env['AGENTLOUNGE_NODE_PTY'];
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
// eslint-disable-next-line no-control-regex -- strips terminal escape sequences, which start with ESC and end with BEL
const strip = (s: string): string => s.replace(/\x1b\[[0-9;?]*[ -/]*[@-~]|\x1b\][^\x07]*\x07/g, '');

describe.skipIf(!real)('real claude: permissions, changes, usage', () => {
  it('allow, deny and timeout through the hook; the change list and revert; the status line feed', async () => {
    const pty = createRequire(import.meta.url)(process.env['AGENTLOUNGE_NODE_PTY']!) as typeof import('node-pty');
    const spawnPty: SpawnPty = (file, args, o) => {
      const p = pty.spawn(file, args, { name: 'xterm-256color', cols: o.cols, rows: o.rows, cwd: o.cwd, env: o.env });
      return {
        pid: p.pid,
        write: (d) => p.write(d),
        resize: (c, r) => p.resize(c, r),
        kill: () => p.kill(),
        onData: (cb) => {
          p.onData(cb);
        },
        onExit: (cb) => {
          p.onExit((e) => cb(e));
        },
      };
    };
    const root = await mkdtemp(join(tmpdir(), 'agentlounge-real-'));
    const proj = await realpath(await mkdtemp(join(root, 'p-')));
    execFileSync('git', ['init', '-q'], { cwd: proj });
    // This machine's Claude starts in "auto mode" (no permission prompts). The check needs the normal prompts, so the wrapper forces them.
    const bin = join(root, 'claude-default-mode.sh');
    await writeFile(bin, '#!/bin/sh\nexec claude --permission-mode default "$@"\n');
    await chmod(bin, 0o755);
    const events: (AgentEvent & { at: number })[] = [];
    const t0 = Date.now();
    let screen = '';
    let trusted = false;
    const hooks: string[] = [];
    const statusKeys = new Set<string>();
    const manager = new AgentManager({
      dataDir: join(root, 's'),
      spawnPty,
      store: new SqliteStore(join(root, 'agentlounge.db')),
      permissionWaitMs: 20_000,
      claudeBin: bin,
      emit: (e) => {
        events.push({ ...e, at: Date.now() - t0 } as never);
        if (e.type === 'terminal.data') screen = (screen + strip(e.payload.data)).slice(-4000);
      },
      onHookRaw: (_id, ev, payload) => {
        hooks.push(
          `${((Date.now() - t0) / 1000).toFixed(1)}s ${ev}${payload.tool_name ? `:${payload.tool_name}` : ''}`,
        );
        if (ev === 'StatusLine') for (const k of Object.keys(payload)) statusKeys.add(k);
      },
    });
    await manager.start();
    const w = await manager.spawn({ projectPath: proj, name: 'Real' });
    const until = async (what: string, ms: number, f: () => boolean): Promise<void> => {
      const end = Date.now() + ms;
      while (!f()) {
        if (!trusted && /trustthisfolder/i.test(screen.replace(/\s/g, ''))) {
          trusted = true;
          manager.input(w.id, '\x1b[B');
          setTimeout(() => manager.input(w.id, '\r'), 2000);
        } // the dialog starts on "No, exit": Down, then Enter = "Yes, I trust"
        if (Date.now() > end)
          throw new Error(
            `timeout waiting for ${what}\nhooks: ${hooks.join(', ')}\nscreen: ${screen.replace(/\s+/g, ' ').slice(-600)}`,
          );
        await sleep(200);
      }
    };
    const status = (): string => manager.list()[0]!.status;
    const say = (text: string): void => {
      manager.input(w.id, text);
      setTimeout(() => manager.input(w.id, '\r'), 400);
    };
    const asks = (): Extract<AgentEvent, { type: 'permission.requested' }>[] =>
      events.filter((e): e is never => e.type === 'permission.requested');
    try {
      await until('SessionStart', 60_000, () => hooks.some((h) => h.includes('SessionStart')));
      await sleep(2000);
      const idleAfter = async (n: number): Promise<void> => {
        await until('turn end', 120_000, () => hooks.filter((h) => h.includes(' Stop')).length >= n);
      };

      // 1. allow
      say('Create a file called allow.txt containing the word allow. Do nothing else.');
      await until('permission request 1', 120_000, () => asks().length >= 1);
      const first = asks()[0]!;
      const shown = status();
      expect(shown).toBe('waiting_permission');
      console.log(
        `REAL allow: request at ${events.find((e) => e.type === 'permission.requested')!.at} ms, summary="${first.payload.summary}", status=${shown}`,
      );
      manager.answerPermission(first.payload.requestId, true);
      await idleAfter(1);
      expect(existsSync(join(proj, 'allow.txt'))).toBe(true);

      // 2. deny
      say('Create a file called deny.txt containing the word deny. Do nothing else.');
      await until('permission request 2', 120_000, () => asks().length >= 2);
      manager.answerPermission(asks()[1]!.payload.requestId, false);
      await idleAfter(2);
      expect(existsSync(join(proj, 'deny.txt'))).toBe(false);

      // 3. timeout: nobody answers; after 20 s AgentLounge gives up and Claude must show its own prompt in the terminal
      say('Create a file called late.txt containing the word late. Do nothing else.');
      await until('permission request 3', 120_000, () => asks().length >= 3);
      await until('timeout', 40_000, () =>
        events.some((e) => e.type === 'permission.resolved' && e.payload.by === 'timeout'),
      );
      await sleep(3000);
      const terminalAsks = /Do you want|Yes|No/.test(screen);
      console.log(
        `REAL timeout: resolved by timeout, terminal shows its own prompt: ${terminalAsks}, late.txt exists: ${existsSync(join(proj, 'late.txt'))}`,
      );
      manager.input(w.id, '\x1b'); // refuse in the terminal (Escape)
      await sleep(2000);

      // changes: allow.txt was created by the worker
      const list = await manager.changeList(w.id);
      console.log(
        `REAL changes: git=${list.git} files=${list.changes.map((c) => `${c.path.split('/').pop()}:${c.kind}:revertible=${c.revertible}`).join(',')}`,
      );
      expect(list.git).toBe(true);
      expect(list.changes.map((c) => c.path.split('/').pop())).toContain('allow.txt');
      const r = await manager.changeRevert(w.id, undefined, false);
      expect(r.conflicts).toEqual([]);
      expect(existsSync(join(proj, 'allow.txt'))).toBe(false);

      // usage feed
      const usage = events.filter((e) => e.type === 'usage.updated');
      console.log(
        `REAL usage: ${usage.length} usage.updated events; status line fields seen: ${[...statusKeys].sort().join(',')}; last=${JSON.stringify(usage.at(-1)?.payload ?? null)}; contextLeftPct=${manager.list()[0]!.contextLeftPct ?? 'unknown'}`,
      );
      console.log(`REAL hooks: ${hooks.join(' | ')}`);
    } finally {
      await manager.dispose();
    }
  }, 600_000);

  it('3 real idle workers (no prompts, no limit spent): memory of the process trees, and a real SIGKILL of a worker that runs a task', async () => {
    const pty = createRequire(import.meta.url)(process.env['AGENTLOUNGE_NODE_PTY']!) as typeof import('node-pty');
    const screens = new Map<string, string>();
    const trusted = new Set<string>();
    const events: AgentEvent[] = [];
    const starts = new Set<string>();
    const spawnPty: SpawnPty = (file, args, o) => {
      const p = pty.spawn(file, args, { name: 'xterm-256color', cols: o.cols, rows: o.rows, cwd: o.cwd, env: o.env });
      return {
        pid: p.pid,
        write: (d) => p.write(d),
        resize: (c, r) => p.resize(c, r),
        kill: () => p.kill(),
        onData: (cb) => {
          p.onData(cb);
        },
        onExit: (cb) => {
          p.onExit((e) => cb(e));
        },
      };
    };
    const root = await mkdtemp(join(tmpdir(), 'agentlounge-real3-'));
    const proj = await realpath(await mkdtemp(join(root, 'p-')));
    const MCP = new URL('../resources/team-mcp.cjs', import.meta.url).pathname;
    const manager = new AgentManager({
      dataDir: join(root, 's'),
      spawnPty,
      store: new SqliteStore(join(root, 'agentlounge.db')),
      teamMcpPath: MCP,
      // nudges would start real model turns (and spend limit): hold them back for the whole test
      timing: { typingQuietMs: 3_600_000 },
      emit: (e) => {
        events.push(e);
        if (e.type === 'terminal.data')
          screens.set(e.payload.id, (screens.get(e.payload.id) ?? '') + strip(e.payload.data).slice(-3000));
      },
      onHookRaw: (id, ev) => {
        if (ev === 'SessionStart') starts.add(id);
      },
    });
    await manager.start();
    const rss = async (pid: number): Promise<number> => {
      // kB, whole process tree
      const parent = new Map<number, number>();
      const kb = new Map<number, number>();
      for (const d of await readdir('/proc')) {
        if (!/^\d+$/.test(d)) continue;
        try {
          const st = await readFile(`/proc/${d}/status`, 'utf8');
          parent.set(Number(d), Number(/PPid:\s+(\d+)/.exec(st)![1]));
          kb.set(Number(d), Number(/VmRSS:\s+(\d+)/.exec(st)?.[1] ?? 0));
        } catch {
          /* gone */
        }
      }
      const tree = new Set([pid]);
      for (let grew = true; grew;) {
        grew = false;
        for (const [c, p] of parent)
          if (tree.has(p) && !tree.has(c)) {
            tree.add(c);
            grew = true;
          }
      }
      return [...tree].reduce((n, x) => n + (kb.get(x) ?? 0), 0);
    };
    const post = async (id: string, action: string, body: object): Promise<string> => {
      const cfg = JSON.parse(await readFile(join(root, 's', id, 'mcp.json'), 'utf8')).mcpServers.team.env as Record<
        string,
        string
      >;
      const r = await fetch(`${cfg['AGENTLOUNGE_TEAM_URL']}/${action}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-agentlounge-token': cfg['AGENTLOUNGE_TEAM_TOKEN']! },
        body: JSON.stringify(body),
      });
      const j = (await r.json()) as { text?: string; error?: string };
      if (!r.ok) throw new Error(j.error);
      return j.text ?? '';
    };
    try {
      const ids: string[] = [];
      for (const [name, role] of [
        ['Cora', 'coordinator'],
        ['Wes', 'frontend'],
        ['Wen', 'tests'],
      ] as const) {
        const a = await manager.spawn({ projectPath: proj, name, role });
        ids.push(a.id);
        const end = Date.now() + 60_000;
        while (!starts.has(a.id)) {
          const sc = screens.get(a.id) ?? '';
          if (!trusted.has(a.id) && /trustthisfolder/i.test(sc.replace(/\s/g, ''))) {
            trusted.add(a.id);
            manager.input(a.id, '\x1b[B');
            setTimeout(() => manager.input(a.id, '\r'), 2000);
          }
          if (Date.now() > end) throw new Error(`${name} did not start`);
          await sleep(200);
        }
      }
      await sleep(4000); // let them settle
      const pids = ids.map(
        (id) => (manager as unknown as { live: Map<string, { pty: { pid: number } }> }).live.get(id)!.pty.pid,
      );
      const sizes = await Promise.all(pids.map(rss));
      const meminfo = await readFile('/proc/meminfo', 'utf8');
      console.log(
        `REAL3 idle RSS per worker tree (MB): ${sizes.map((k) => Math.round(k / 1024)).join(', ')}; total ${Math.round(sizes.reduce((a, b) => a + b, 0) / 1024)} MB; MemAvailable ${Math.round(Number(/MemAvailable:\s+(\d+)/.exec(meminfo)![1]) / 1024)} MB`,
      );

      // plan and claims go straight to the team server (what the MCP tools do), so no model turn is needed
      await post(ids[0]!, 'task_create', {
        tasks: [
          { key: 'a', title: 'A', brief: 'x', acceptance: 'y', assignee: 'Wes' },
          { key: 'b', title: 'B', brief: 'x', acceptance: 'y', assignee: 'Wen' },
        ],
      });
      const plan = [...events].reverse().find((e) => e.type === 'plan.updated') as Extract<
        AgentEvent,
        { type: 'plan.updated' }
      >;
      manager.approvePlan(plan.payload.id);
      await post(ids[1]!, 'task_claim', {});
      await post(ids[2]!, 'task_claim', {});
      const taskOf = (key: string) =>
        (
          [...events].reverse().find((e) => e.type === 'plan.updated') as Extract<AgentEvent, { type: 'plan.updated' }>
        ).payload.tasks.find((t) => t.key === key)!;
      expect(taskOf('a')).toMatchObject({ status: 'running', assigneeId: ids[1] });

      process.kill(pids[1]!, 'SIGKILL'); // the real worker process is killed
      const end = Date.now() + 15_000;
      while (taskOf('a').assigneeId === ids[1] && Date.now() < end) await sleep(100);
      console.log(
        `REAL3 after SIGKILL of Wes: task a is ${taskOf('a').status}, owner is Wen: ${taskOf('a').assigneeId === ids[2]}; chat: ${(events.filter((e) => e.type === 'chat.message').at(-1) as { payload: { from: string; text: string } }).payload.text}`,
      );
      expect(taskOf('a')).toMatchObject({ status: 'claimed', assigneeId: ids[2] });
      expect(manager.list().find((a) => a.id === ids[1])).toBeUndefined();
    } finally {
      await manager.dispose();
    }
  }, 300_000);
});
