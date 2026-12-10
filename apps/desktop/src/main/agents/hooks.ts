// Local hook receiver. Every worker session gets a `--settings` file whose hooks POST the hook JSON to
// 127.0.0.1 with a secret token. Nothing leaves the machine and ~/.claude/settings.json is never touched.
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export const HOOK_EVENTS = [
  'SessionStart',
  'UserPromptSubmit',
  'PreToolUse',
  'PostToolUse',
  'PermissionRequest',
  'Notification',
  'Stop',
  'SubagentStart',
  'SubagentStop',
  'SessionEnd',
] as const;
export type HookEvent = (typeof HOOK_EVENTS)[number];
/** Not a hook but the same channel: Claude's status line command posts its JSON (context size, usage, rate limits) here. */
export const STATUS_ENDPOINT = 'StatusLine';
/** Seconds between status line runs of an idle worker (see `writeSessionSettings`). */
export const STATUS_REFRESH_S = 5;
export type Endpoint = HookEvent | typeof STATUS_ENDPOINT;
/**
 * How long a PermissionRequest hook may wait for the user (seconds). Order matters: our own wait (the manager's
 * `permissionWaitMs`, default 240 s) < curl `-m` < the hook `timeout`, so TeamHouse always answers (or gives up) first.
 */
export const PERMISSION_HOOK_TIMEOUT_S = 260;
export const PERMISSION_CURL_MAX_S = 250;
export const DEFAULT_PERMISSION_WAIT_MS = 240_000;

const MAX_BODY = 1_000_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type HookPayload = Record<string, unknown> & {
  tool_name?: string;
  tool_input?: Record<string, unknown>;
  notification_type?: string;
};
/** May return a JSON body (e.g. a PermissionRequest decision); the hook waits for it. */
export type HookHandler = (sessionId: string, event: Endpoint, payload: HookPayload) => unknown | Promise<unknown>;

export interface HookServer {
  readonly port: number;
  readonly token: string;
  close(): Promise<void>;
}

function tokenOk(given: string | undefined, token: string): boolean {
  if (!given) return false;
  const a = Buffer.from(given);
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

function reply(res: ServerResponse, status: number, body: unknown = {}): void {
  if (res.headersSent) return;
  res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
}

export async function startHookServer(handler: HookHandler): Promise<HookServer> {
  const token = randomBytes(24).toString('hex');
  let port = 0;
  const server: Server = createServer((req, res) => {
    void (async () => {
      // Path: /<session uuid>/<HookEvent>. Anything else is not ours.
      const m = /^\/([^/]+)\/([A-Za-z]+)$/.exec(req.url ?? '');
      const event = m?.[2] as Endpoint | undefined;
      if (
        req.method !== 'POST' ||
        !m ||
        !UUID.test(m[1] ?? '') ||
        !event ||
        (!(HOOK_EVENTS as readonly string[]).includes(event) && event !== STATUS_ENDPOINT)
      )
        return reply(res, 404);
      if (req.headers.host !== `127.0.0.1:${port}`) return reply(res, 403); // DNS-rebinding guard
      if (!tokenOk(req.headers['x-teamhouse-token'] as string | undefined, token)) return reply(res, 403);
      const raw = await readBody(req);
      if (raw === null) return reply(res, 413);
      let payload: HookPayload;
      try {
        payload = JSON.parse(raw) as HookPayload;
      } catch {
        return reply(res, 400);
      }
      if (payload === null || typeof payload !== 'object' || Array.isArray(payload)) return reply(res, 400);
      try {
        reply(res, 200, (await handler(m[1] as string, event, payload)) ?? {});
      } catch {
        reply(res, 200, {}); // a handler bug must never block the worker
      }
    })();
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

/** Writes the per-session `--settings` file (mode 0600) and returns its path and the dir to delete later. */
export async function writeSessionSettings(opts: {
  dir: string;
  sessionId: string;
  port: number;
  token: string;
}): Promise<{ settingsPath: string; dir: string }> {
  const dir = join(opts.dir, opts.sessionId);
  await mkdir(dir, { recursive: true, mode: 0o700 });
  // The token lives in a header file so it does not show up in `ps` output.
  const headerFile = join(dir, 'hook-header.txt');
  await writeFile(headerFile, `x-teamhouse-token: ${opts.token}\n`, { mode: 0o600 });
  const q = (s: string): string => JSON.stringify(s); // double-quoted, escapes safe for sh
  const hooks: Record<string, unknown> = {};
  const curl = (event: Endpoint, max: number): string =>
    `curl -s -m ${max} -H @${q(headerFile)} --data-binary @- http://127.0.0.1:${opts.port}/${opts.sessionId}/${event}`;
  for (const event of HOOK_EVENTS) {
    const wait = event === 'PermissionRequest'; // this one is held until the user answers
    hooks[event] = [
      {
        hooks: [
          {
            type: 'command',
            timeout: wait ? PERMISSION_HOOK_TIMEOUT_S : 10,
            // `|| true`: if the app is gone the worker must carry on with its own prompts.
            command: `${curl(event, wait ? PERMISSION_CURL_MAX_S : 8)} || true`,
          },
        ],
      },
    ];
  }
  // The status line is only a data feed for us: the reply is thrown away and nothing is printed. `refreshInterval`
  // re-runs it on a timer: Claude fetches the subscription limits about a second after start, after the first status
  // line, and otherwise runs the command only when a message changes, so an idle worker would never report them
  // (checked with claude 2.1.341: without it no `rate_limits` in an idle session, with it they arrive after ~4 s).
  const statusLine = {
    type: 'command',
    command: `${curl(STATUS_ENDPOINT, 4)} >/dev/null 2>&1; true`,
    refreshInterval: STATUS_REFRESH_S,
  };
  const settingsPath = join(dir, 'settings.json');
  await writeFile(settingsPath, JSON.stringify({ hooks, statusLine }, null, 2), { mode: 0o600 });
  return { settingsPath, dir };
}

export async function removeSessionDir(dir: string): Promise<void> {
  await rm(dir, { recursive: true, force: true });
}
