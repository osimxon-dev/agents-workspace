// Local control API for the `agentlounge` terminal CLI (docs/reports/cli-plan.md).
// 127.0.0.1 only, its own token (never the hook token: workers can read that one) and NO route that answers a permission
// request: permission decisions stay in the app window. The port and token are written to <userData>/cli.json (0600).
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { mkdir, rename, writeFile } from 'node:fs/promises';
import { readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import type { AgentSession } from '@agentlounge/shared';
import { AgentError, type AgentManager } from './agents/manager.js';

export const CONTROL_API_VERSION = 1;
export const CONTROL_FILE = 'cli.json';
/** Every message that comes in through this API starts with this, so nobody can pass it off as the owner's own words. */
export const CLI_PREFIX = '[from CLI] ';
export const MAX_BODY = 64 * 1024;
export const MAX_TEXT = 8000;
export const MAX_NAME = 60;
export const RATE_LIMIT = 30;
export const RATE_WINDOW_MS = 60_000;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface ControlDeps {
  manager: Pick<AgentManager, 'list' | 'spawn' | 'sendChat' | 'pendingPermissionEvents'>;
  /** Brings the main window to the front. */
  focusWindow: () => void;
  /** Only ever receives method, route template and status code. */
  log: { info(area: string, msg: string): void };
  version: string;
  now?: () => number;
}

export interface ControlServer {
  readonly port: number;
  readonly token: string;
  close(): Promise<void>;
}

export interface ControlFile {
  apiVersion: number;
  port: number;
  token: string;
  pid: number;
  version: string;
}

function bearerOk(header: string | undefined, token: string): boolean {
  const m = /^Bearer (.+)$/.exec(header ?? '');
  if (!m?.[1]) return false;
  const a = Buffer.from(m[1]);
  const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}

function readBody(req: IncomingMessage): Promise<string | null> {
  return new Promise((resolve) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => {
      size += c.length;
      if (size > MAX_BODY) {
        resolve(null);
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', () => resolve(null));
  });
}

function send(res: ServerResponse, status: number, body: unknown): void {
  if (res.headersSent) return;
  res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify(body));
}
const fail = (res: ServerResponse, status: number, code: string, message: string, reason?: string): void =>
  send(res, status, { error: { code, message, ...(reason ? { reason } : {}) } });

const summary = (a: AgentSession): Record<string, unknown> => ({
  id: a.id,
  name: a.name,
  role: a.role,
  status: a.status,
  projectPath: a.projectPath,
  isCoordinator: a.isCoordinator,
  startedAt: a.startedAt,
});

/** Parses a JSON object body and rejects unknown keys, so a field like `mode` can never slip through. */
function parseObject(raw: string, allowed: readonly string[]): Record<string, unknown> | null {
  try {
    const v: unknown = JSON.parse(raw);
    if (v === null || typeof v !== 'object' || Array.isArray(v)) return null;
    const o = v as Record<string, unknown>;
    return Object.keys(o).every((k) => allowed.includes(k)) ? o : null;
  } catch {
    return null;
  }
}

const isRunning = (a: AgentSession): boolean => a.status !== 'exited' && a.status !== 'error';

export async function startControlServer(deps: ControlDeps): Promise<ControlServer> {
  const token = randomBytes(24).toString('hex');
  const now = deps.now ?? Date.now;
  const startedAt = now();
  let port = 0;
  let recent: number[] = [];
  /** At most RATE_LIMIT changing requests (add, send) per minute. */
  const limited = (): boolean => {
    const t = now();
    recent = recent.filter((x) => t - x < RATE_WINDOW_MS);
    if (recent.length >= RATE_LIMIT) return true;
    recent.push(t);
    return false;
  };

  const handle = async (req: IncomingMessage, res: ServerResponse, route: { name: string }): Promise<void> => {
    const method = req.method ?? '';
    const path = (req.url ?? '').split('?')[0] ?? '';
    if (req.headers.host !== `127.0.0.1:${port}`) return fail(res, 403, 'forbidden', 'bad host');
    if (req.headers.origin !== undefined) return fail(res, 403, 'forbidden', 'browser requests are not allowed');
    if (!bearerOk(req.headers.authorization, token)) return fail(res, 401, 'unauthorized', 'missing or wrong token');
    const m = deps.manager;

    if (method === 'GET' && path === '/v1/status') {
      route.name = '/v1/status';
      const agents = m.list();
      const byStatus: Record<string, number> = {};
      for (const a of agents) byStatus[a.status] = (byStatus[a.status] ?? 0) + 1;
      return send(res, 200, {
        apiVersion: CONTROL_API_VERSION,
        version: deps.version,
        pid: process.pid,
        uptimeSeconds: Math.max(0, Math.round((now() - startedAt) / 1000)),
        workers: { total: agents.length, running: agents.filter(isRunning).length, byStatus },
        pendingPermissions: m.pendingPermissionEvents().length,
      });
    }
    if (method === 'GET' && path === '/v1/agents') {
      route.name = '/v1/agents';
      return send(res, 200, { agents: m.list().map(summary) });
    }
    if (method === 'POST' && path === '/v1/focus') {
      route.name = '/v1/focus';
      deps.focusWindow();
      return send(res, 200, {});
    }
    const sendMatch = /^\/v1\/agents\/([^/]+)\/send$/.exec(path);
    const isAdd = method === 'POST' && path === '/v1/agents';
    if (method === 'POST' && (isAdd || sendMatch)) {
      route.name = isAdd ? '/v1/agents' : '/v1/agents/:id/send';
      if (!/^application\/json(;|$)/i.test(req.headers['content-type'] ?? ''))
        return fail(res, 415, 'validation', 'content-type must be application/json');
      const raw = await readBody(req);
      if (raw === null) return fail(res, 413, 'validation', 'request body too large');
      if (limited()) return fail(res, 429, 'rate_limited', `at most ${RATE_LIMIT} requests per minute`);
      try {
        if (isAdd) {
          const body = parseObject(raw, ['projectPath', 'name']);
          const projectPath = body?.['projectPath'];
          const name = body?.['name'];
          if (
            !body ||
            typeof projectPath !== 'string' ||
            !projectPath ||
            projectPath.length > 4096 ||
            (name !== undefined && (typeof name !== 'string' || !name.trim() || name.length > MAX_NAME))
          )
            return fail(res, 400, 'validation', 'expected {projectPath, name?}');
          const agent = await m.spawn({ projectPath, ...(typeof name === 'string' ? { name } : {}) });
          return send(res, 200, { agent: summary(agent) });
        }
        const id = sendMatch?.[1] ?? '';
        const body = parseObject(raw, ['text']);
        const text = body?.['text'];
        if (!UUID.test(id)) return fail(res, 400, 'validation', 'bad worker id');
        if (!body || typeof text !== 'string' || !text.trim() || text.length > MAX_TEXT)
          return fail(res, 400, 'validation', `expected {text} with 1..${MAX_TEXT} characters`);
        const target = m.list().find((a) => a.id === id);
        if (!target) return fail(res, 404, 'not_found', 'no such worker', 'agent_gone');
        if (!isRunning(target)) return fail(res, 409, 'conflict', 'that worker is not running', 'agent_stopped');
        m.sendChat(`${CLI_PREFIX}${text}`, id, 'chat');
        return send(res, 200, { id });
      } catch (e) {
        if (e instanceof AgentError) {
          const status =
            e.code === 'not_found' ? 404 : e.code === 'validation' ? 400 : e.code === 'conflict' ? 409 : 500;
          return fail(res, status, e.code, e.message, e.reason);
        }
        return fail(res, 500, 'internal', 'internal error');
      }
    }
    route.name = 'unknown';
    return fail(res, 404, 'not_found', 'no such route');
  };

  const server: Server = createServer((req, res) => {
    const route = { name: 'unknown' };
    res.on('finish', () => {
      // Method, route template and status only: no ids, paths, message text or tokens.
      deps.log.info('control', `${req.method ?? '?'} ${route.name} ${res.statusCode}`);
    });
    void handle(req, res, route).catch(() => fail(res, 500, 'internal', 'internal error'));
  });
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  port = (server.address() as AddressInfo).port;
  return {
    port,
    token,
    close: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections();
      }),
  };
}

/** Writes <dir>/cli.json atomically with mode 0600 (temporary file, then rename). */
export async function writeControlFile(dir: string, info: ControlFile): Promise<string> {
  await mkdir(dir, { recursive: true });
  const file = join(dir, CONTROL_FILE);
  const tmp = `${file}.${process.pid}.tmp`;
  await writeFile(tmp, JSON.stringify(info), { mode: 0o600 });
  await rename(tmp, file);
  return file;
}

/** Removes cli.json, but only if it still holds our token (another instance may have written its own). */
export function removeControlFile(dir: string, token: string): void {
  const file = join(dir, CONTROL_FILE);
  try {
    const cur = JSON.parse(readFileSync(file, 'utf8')) as Partial<ControlFile>;
    if (cur.token === token) rmSync(file, { force: true });
  } catch {
    /* gone or unreadable: nothing to remove */
  }
}
