import { request } from 'node:http';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AgentSession } from '@agentlounge/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AgentError } from '../src/main/agents/manager.js';
import {
  CLI_PREFIX,
  CONTROL_FILE,
  RATE_LIMIT,
  RATE_WINDOW_MS,
  removeControlFile,
  startControlServer,
  writeControlFile,
  type ControlDeps,
  type ControlServer,
} from '../src/main/control.js';

const A = '3f6c1a52-8d0e-4b7a-9c11-0a1b2c3d4e51';
const B = '9a8b7c6d-1111-4222-8333-444455556666';
const session = (id: string, status: AgentSession['status'] = 'idle'): AgentSession => ({
  id,
  name: id === A ? 'Mira' : 'Bek',
  role: 'worker',
  projectPath: '/work/a',
  spriteKey: 'worker-1',
  status,
  isCoordinator: false,
  startedAt: '2026-12-09T10:00:00.000Z',
});

let server: ControlServer;
let tmp: string;
let agents: AgentSession[];
let chats: { text: string; to: string; mode?: string }[];
let spawned: unknown[];
let logs: string[];
let focused: number;
let clock: number;
let spawnError: Error | null;

async function start(): Promise<void> {
  const deps: ControlDeps = {
    manager: {
      list: () => agents,
      spawn: async (input) => {
        if (spawnError) throw spawnError;
        spawned.push(input);
        return session('aaaaaaaa-1111-4222-8333-444455556666', 'starting');
      },
      sendChat: (text, to, mode) => {
        chats.push({ text, to, mode });
        return { id: 'm', from: 'user', to, text, at: '2026-12-09T10:00:00.000Z' };
      },
      pendingPermissionEvents: () => [{} as never, {} as never],
    },
    focusWindow: () => {
      focused += 1;
    },
    log: { info: (_a, m) => logs.push(m) },
    version: '9.9.9',
    now: () => clock,
  };
  server = await startControlServer(deps);
}

beforeEach(async () => {
  tmp = await mkdtemp(join(tmpdir(), 'agentlounge-control-test-'));
  agents = [session(A), session(B, 'exited')];
  chats = [];
  spawned = [];
  logs = [];
  focused = 0;
  clock = 1_000_000;
  spawnError = null;
  await start();
});
afterEach(async () => {
  await server.close();
  await rm(tmp, { recursive: true, force: true });
});

interface Reply {
  status: number;
  body: { error?: { code: string; message: string; reason?: string } } & Record<string, unknown>;
}
/** Raw request, so Host, Origin and Content-Type can be set freely. */
function call(
  method: string,
  path: string,
  opts: { body?: string | object; headers?: Record<string, string>; token?: string | null } = {},
): Promise<Reply> {
  const raw =
    opts.body === undefined ? undefined : typeof opts.body === 'string' ? opts.body : JSON.stringify(opts.body);
  const headers: Record<string, string> = {
    host: `127.0.0.1:${server.port}`,
    ...(opts.token === null ? {} : { authorization: `Bearer ${opts.token ?? server.token}` }),
    ...(raw !== undefined ? { 'content-type': 'application/json' } : {}),
    ...opts.headers,
  };
  return new Promise((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port: server.port, method, path, headers }, (res) => {
      const chunks: Buffer[] = [];
      res.on('data', (c: Buffer) => chunks.push(c));
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve({ status: res.statusCode ?? 0, body: text ? JSON.parse(text) : {} });
      });
    });
    req.on('error', reject);
    req.end(raw);
  });
}

describe('guards', () => {
  it('rejects a missing or wrong token with 401', async () => {
    expect((await call('GET', '/v1/agents', { token: null })).status).toBe(401);
    expect((await call('GET', '/v1/agents', { token: 'nope' })).status).toBe(401);
    expect((await call('GET', '/v1/agents', { token: server.token.slice(0, -1) })).status).toBe(401);
  });
  it('rejects a wrong Host (DNS rebinding) with 403', async () => {
    expect((await call('GET', '/v1/agents', { headers: { host: 'evil.test' } })).status).toBe(403);
  });
  it('rejects any request that carries an Origin header (a web page) with 403', async () => {
    expect((await call('GET', '/v1/agents', { headers: { origin: 'https://evil.test' } })).status).toBe(403);
  });
  it('sets no CORS headers', async () => {
    const r = await new Promise<Record<string, unknown>>((resolve) => {
      const req = request(
        {
          host: '127.0.0.1',
          port: server.port,
          path: '/v1/agents',
          headers: { host: `127.0.0.1:${server.port}`, authorization: `Bearer ${server.token}` },
        },
        (res) => {
          res.resume();
          res.on('end', () => resolve(res.headers));
        },
      );
      req.end();
    });
    expect(Object.keys(r).filter((k) => k.startsWith('access-control'))).toEqual([]);
  });
  it('requires application/json on POST (415) and caps the body (413)', async () => {
    expect(
      (await call('POST', `/v1/agents/${A}/send`, { body: '{"text":"x"}', headers: { 'content-type': 'text/plain' } }))
        .status,
    ).toBe(415);
    const big = JSON.stringify({ text: 'x'.repeat(70 * 1024) });
    const r = await call('POST', `/v1/agents/${A}/send`, { body: big }).catch(() => ({ status: 413 }));
    expect(r.status).toBe(413);
    expect(chats).toEqual([]);
  });
  it('answers unknown routes with 404, and has no route to answer a permission request', async () => {
    for (const [m, p] of [
      ['GET', '/'],
      ['GET', '/v1/permissions'],
      ['POST', '/v1/permissions/abc/allow'],
      ['POST', '/v1/permission/answer'],
      ['POST', '/v1/approve'],
      ['POST', '/v1/plan/approve'],
      ['POST', '/v1/agents/' + A + '/kill'],
      ['DELETE', '/v1/agents/' + A],
    ] as const)
      expect((await call(m, p, { body: m === 'GET' ? undefined : { allow: true } })).status, `${m} ${p}`).toBe(404);
  });
});

describe('status and list', () => {
  it('reports counts, the app version and only the NUMBER of pending permissions', async () => {
    const r = await call('GET', '/v1/status');
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({
      apiVersion: 1,
      version: '9.9.9',
      workers: { total: 2, running: 1, byStatus: { idle: 1, exited: 1 } },
      pendingPermissions: 2,
    });
  });
  it('lists workers without secrets or terminal output', async () => {
    const r = await call('GET', '/v1/agents');
    expect((r.body['agents'] as { id: string }[]).map((a) => a.id)).toEqual([A, B]);
    expect(Object.keys((r.body['agents'] as object[])[0] as object).sort()).toEqual(
      ['id', 'isCoordinator', 'name', 'projectPath', 'role', 'startedAt', 'status'].sort(),
    );
  });
  it('focus asks the app to bring its window forward', async () => {
    expect((await call('POST', '/v1/focus', { body: {} })).status).toBe(200);
    expect(focused).toBe(1);
  });
});

describe('send', () => {
  it('marks the message "[from CLI]" and sends it as plain chat to that worker', async () => {
    const r = await call('POST', `/v1/agents/${A}/send`, { body: { text: 'run the tests' } });
    expect(r.status).toBe(200);
    expect(chats).toEqual([{ text: `${CLI_PREFIX}run the tests`, to: A, mode: 'chat' }]);
    expect(CLI_PREFIX).toBe('[from CLI] ');
  });
  it('cannot open a plan: mode and any extra field are refused', async () => {
    for (const body of [
      { text: 'x', mode: 'command' },
      { text: 'x', kind: 'command' },
      { text: 'x', from: 'user' },
    ]) {
      expect((await call('POST', `/v1/agents/${A}/send`, { body })).status).toBe(400);
    }
    expect(chats).toEqual([]);
  });
  it('validates text and id', async () => {
    expect((await call('POST', `/v1/agents/${A}/send`, { body: { text: '  ' } })).status).toBe(400);
    expect((await call('POST', `/v1/agents/${A}/send`, { body: { text: 'x'.repeat(8001) } })).status).toBe(400);
    expect((await call('POST', `/v1/agents/${A}/send`, { body: { text: 5 } })).status).toBe(400);
    expect((await call('POST', `/v1/agents/${A}/send`, { body: '[1]' })).status).toBe(400);
    expect((await call('POST', `/v1/agents/${A}/send`, { body: '{nope' })).status).toBe(400);
    expect((await call('POST', '/v1/agents/not-a-uuid/send', { body: { text: 'x' } })).status).toBe(400);
    expect(chats).toEqual([]);
  });
  it('404 for an unknown worker, 409 for one that is not running', async () => {
    const gone = await call('POST', '/v1/agents/11111111-1111-4111-8111-111111111111/send', { body: { text: 'x' } });
    expect(gone.status).toBe(404);
    expect(gone.body.error?.reason).toBe('agent_gone');
    expect((await call('POST', `/v1/agents/${B}/send`, { body: { text: 'x' } })).status).toBe(409);
    expect(chats).toEqual([]);
  });
});

describe('add', () => {
  it('starts a worker through the manager', async () => {
    const r = await call('POST', '/v1/agents', { body: { projectPath: '/work/api', name: 'Dilnoza' } });
    expect(r.status).toBe(200);
    expect(spawned).toEqual([{ projectPath: '/work/api', name: 'Dilnoza' }]);
    expect((r.body['agent'] as { status: string }).status).toBe('starting');
  });
  it('validates the body and refuses extra fields such as role or spriteKey', async () => {
    for (const body of [
      {},
      { projectPath: '' },
      { projectPath: '/x', role: 'coordinator' },
      { projectPath: '/x', name: ' ' },
    ])
      expect((await call('POST', '/v1/agents', { body })).status).toBe(400);
    expect(spawned).toEqual([]);
  });
  it('maps manager errors: missing folder 404, worker limit 409, anything else 500 without details', async () => {
    spawnError = new AgentError('not_found', 'project folder not found: x', 'folder_not_found');
    expect((await call('POST', '/v1/agents', { body: { projectPath: '/x' } })).body.error?.reason).toBe(
      'folder_not_found',
    );
    spawnError = new AgentError('conflict', 'at most 3 workers can run at once', 'too_many_workers');
    expect((await call('POST', '/v1/agents', { body: { projectPath: '/x' } })).status).toBe(409);
    spawnError = new Error('secret /home/x/stack');
    const r = await call('POST', '/v1/agents', { body: { projectPath: '/x' } });
    expect(r.status).toBe(500);
    expect(JSON.stringify(r.body)).not.toContain('secret');
  });
});

describe('rate limit', () => {
  it(`allows ${RATE_LIMIT} changing requests a minute, then 429, and recovers`, async () => {
    for (let i = 0; i < RATE_LIMIT; i++)
      expect((await call('POST', `/v1/agents/${A}/send`, { body: { text: 'x' } })).status).toBe(200);
    expect((await call('POST', `/v1/agents/${A}/send`, { body: { text: 'x' } })).status).toBe(429);
    expect((await call('POST', '/v1/agents', { body: { projectPath: '/x' } })).status).toBe(429);
    expect((await call('GET', '/v1/agents')).status).toBe(200); // reads are not limited
    clock += RATE_WINDOW_MS + 1;
    expect((await call('POST', `/v1/agents/${A}/send`, { body: { text: 'x' } })).status).toBe(200);
  });
});

describe('log', () => {
  it('has method, route template and status only: no token, text, id or path', async () => {
    await call('POST', `/v1/agents/${A}/send`, { body: { text: 'TOPSECRET-TEXT' } });
    await call('POST', '/v1/agents', { body: { projectPath: '/home/someone/private' } });
    await call('GET', '/v1/agents', { token: 'wrong-token-value' });
    await new Promise((r) => setTimeout(r, 20));
    expect(logs).toEqual(['POST /v1/agents/:id/send 200', 'POST /v1/agents 200', 'GET unknown 401']);
    const all = logs.join('\n');
    for (const bad of [server.token, 'TOPSECRET', A, '/home/', 'wrong-token']) expect(all).not.toContain(bad);
  });
});

describe('cli.json', () => {
  const info = () => ({ apiVersion: 1, port: server.port, token: server.token, pid: process.pid, version: '9.9.9' });
  it('is written atomically with mode 0600 and holds exactly the documented fields', async () => {
    const file = await writeControlFile(tmp, info());
    expect(file).toBe(join(tmp, CONTROL_FILE));
    if (process.platform !== 'win32') expect((await stat(file)).mode & 0o777).toBe(0o600);
    expect(Object.keys(JSON.parse(await readFile(file, 'utf8'))).sort()).toEqual([
      'apiVersion',
      'pid',
      'port',
      'token',
      'version',
    ]);
  });
  it('is removed on quit, but only when it still holds our token', async () => {
    const file = await writeControlFile(tmp, info());
    removeControlFile(tmp, 'someone-elses-token');
    await expect(stat(file)).resolves.toBeTruthy();
    removeControlFile(tmp, server.token);
    await expect(stat(file)).rejects.toThrow();
    removeControlFile(tmp, server.token); // already gone: no error
  });
  it('the token differs on every start and is 48 hex characters', async () => {
    const first = server.token;
    await server.close();
    await start();
    expect(server.token).not.toBe(first);
    expect(server.token).toMatch(/^[0-9a-f]{48}$/);
  });
});
