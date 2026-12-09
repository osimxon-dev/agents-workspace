import { join, resolve as resolvePath } from 'node:path';
import { API_VERSION, api, readControlFile } from './client.js';
import { CliError, EXIT } from './errors.js';
import { uptime, workersTable } from './format.js';
import { resolveWorker } from './resolve.js';
import type { Env, StatusInfo, Worker } from './types.js';

export const MAX_TEXT = 8000;
export const MAX_NAME = 60;

export interface Opts {
  json: boolean;
  name?: string;
}

export async function list(e: Env, o: Opts): Promise<void> {
  const { agents } = await api<{ agents: Worker[] }>(e, 'GET', '/v1/agents');
  if (o.json) return e.out(JSON.stringify(agents, null, 2));
  if (agents.length === 0) return e.out('No workers. Add one: agentlounge add <folder>');
  for (const line of workersTable(agents, e.home)) e.out(line);
  e.out(
    `${agents.length} workers (${agents.filter((w) => w.status !== 'exited' && w.status !== 'error').length} running)`,
  );
}

export async function add(e: Env, folder: string | undefined, o: Opts): Promise<void> {
  if (!folder) throw new CliError(EXIT.usage, 'usage: agentlounge add <folder> [--name <name>]');
  if (o.name !== undefined && (!o.name.trim() || o.name.length > MAX_NAME))
    throw new CliError(EXIT.usage, `--name must be 1..${MAX_NAME} characters`);
  const projectPath = resolvePath(e.cwd, folder);
  const { agent } = await api<{ agent: Worker }>(e, 'POST', '/v1/agents', {
    projectPath,
    ...(o.name !== undefined ? { name: o.name } : {}),
  });
  e.out(`Added ${agent.name} (${agent.id.slice(0, 8)}) in ${agent.projectPath}`);
}

export async function sendMessage(e: Env, who: string | undefined, text: string | undefined): Promise<void> {
  if (!who || text === undefined) throw new CliError(EXIT.usage, 'usage: agentlounge send <worker> "<text>"');
  if (!text.trim()) throw new CliError(EXIT.usage, 'the message is empty');
  if (text.length > MAX_TEXT) throw new CliError(EXIT.usage, `the message is longer than ${MAX_TEXT} characters`);
  readControlFile(e); // fail with "not running" before anything else
  const { agents } = await api<{ agents: Worker[] }>(e, 'GET', '/v1/agents');
  const w = resolveWorker(who, agents);
  await api(e, 'POST', `/v1/agents/${w.id}/send`, { text });
  e.out(`Sent to ${w.name} (${w.id.slice(0, 8)}).`);
}

export async function status(e: Env, o: Opts): Promise<void> {
  const s = await api<StatusInfo>(e, 'GET', '/v1/status');
  if (s.apiVersion !== API_VERSION)
    throw new CliError(
      EXIT.error,
      `the app speaks API ${s.apiVersion}, this CLI speaks ${API_VERSION}. Update the older one.`,
    );
  if (o.json) return e.out(JSON.stringify(s, null, 2));
  e.out(`AgentLounge ${s.version} (pid ${s.pid}), up ${uptime(s.uptimeSeconds)}`);
  const parts = Object.entries(s.workers.byStatus)
    .filter(([k]) => k !== 'exited' && k !== 'error')
    .map(([k, n]) => `${n} ${k}`);
  e.out(
    `Workers: ${s.workers.total} total, ${s.workers.running} running${parts.length ? ` (${parts.join(', ')})` : ''}`,
  );
  const p = s.pendingPermissions;
  e.out(`Waiting for your answer in the app: ${p} permission request${p === 1 ? '' : 's'}`);
}

function appCandidates(e: Env): string[] {
  const out: string[] = [];
  if (e.platform === 'linux') {
    out.push('/opt/AgentLounge/agentlounge');
    const dir = join(e.home, 'Applications');
    for (const f of e.listDir(dir)) if (/^AgentLounge.*\.AppImage$/i.test(f)) out.push(join(dir, f));
  } else if (e.platform === 'darwin') {
    out.push('/Applications/AgentLounge.app', join(e.home, 'Applications', 'AgentLounge.app'));
  } else if (e.platform === 'win32') {
    const base = e.env['LOCALAPPDATA'] ?? join(e.home, 'AppData', 'Local');
    out.push(join(base, 'Programs', 'AgentLounge', 'AgentLounge.exe'));
  }
  return out;
}

export async function open(e: Env): Promise<void> {
  let running: { pid: number } | null = null;
  try {
    running = readControlFile(e);
  } catch (err) {
    if (!(err instanceof CliError) || err.exit !== EXIT.notRunning) throw err;
  }
  if (running) {
    await api(e, 'POST', '/v1/focus', {});
    e.out(`AgentLounge is already running (pid ${running.pid}). Brought its window to the front.`);
    return;
  }
  const override = e.env['AGENTLOUNGE_APP'];
  const app = override || appCandidates(e).find((p) => e.exists(p));
  if (!app || !e.exists(app))
    throw new CliError(EXIT.error, 'AgentLounge app not found. Install it (docs/install.md) or set AGENTLOUNGE_APP.');
  const pid = app.endsWith('.app') ? e.launch('open', ['-a', app]) : e.launch(app, []);
  e.out(`Started AgentLounge${pid ? ` (pid ${pid})` : ''}.`);
}
