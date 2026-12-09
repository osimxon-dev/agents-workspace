// The team HTTP endpoint (127.0.0.1) with a recording TeamApi: per-session tokens, routing, Host guard, bodies and errors.
import { request } from 'node:http';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { startTeamServer, type TeamApi, type TeamServer } from '../src/main/agents/team.js';

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
let server: TeamServer;
let calls: [string, string, unknown][];
let logs: string[];
let failWith: unknown;

const api: TeamApi = {
  read: (id, b) => rec('read', id, b),
  post: (id, b) => rec('post', id, b),
  taskCreate: (id, b) => rec('taskCreate', id, b),
  taskClaim: (id, b) => rec('taskClaim', id, b),
  taskDone: (id, b) => rec('taskDone', id, b),
  claimTopic: (id, b) => rec('claimTopic', id, b),
};
function rec(fn: string, id: string, body: unknown): string {
  calls.push([fn, id, body]);
  if (failWith !== undefined) throw failWith;
  return `${fn}-ok`;
}

beforeEach(async () => {
  calls = [];
  logs = [];
  failWith = undefined;
  server = await startTeamServer(api, (m) => logs.push(m));
});
afterEach(async () => {
  await server.close();
});

function send(
  path: string,
  o: { token?: string; body?: string; method?: string; host?: string } = {},
): Promise<{ status: number; json: Record<string, unknown> }> {
  return new Promise((resolve, reject) => {
    const r = request(
      {
        host: '127.0.0.1',
        port: server.port,
        path,
        method: o.method ?? 'POST',
        headers: {
          ...(o.token !== undefined ? { 'x-agentlounge-token': o.token } : {}),
          ...(o.host ? { host: o.host } : {}),
        },
      },
      (res) => {
        let b = '';
        res.on('data', (c: Buffer) => (b += c.toString()));
        res.on('end', () => resolve({ status: res.statusCode ?? 0, json: b ? JSON.parse(b) : {} }));
      },
    );
    r.on('error', reject);
    r.end(o.body ?? '{}');
  });
}

describe('team server: tokens are per session', () => {
  it("a worker's token works only for its own session id; unregistered ids and no token are 403", async () => {
    const ta = server.register(A);
    const tb = server.register(B);
    expect(ta).toMatch(/^[0-9a-f]{48}$/);
    expect(ta).not.toBe(tb);
    expect((await send(`/${A}/read`, { token: ta })).status).toBe(200);
    expect((await send(`/${B}/read`, { token: ta })).status).toBe(403);
    expect((await send(`/${A}/read`)).status).toBe(403);
    expect((await send(`/${'4'.repeat(8)}-4444-4444-8444-${'4'.repeat(12)}/read`, { token: ta })).status).toBe(403);
    expect(calls).toEqual([['read', A, {}]]);
  });

  it('ids are compared in lower case both when registering and when calling', async () => {
    const t = server.register(A.toUpperCase());
    expect((await send(`/${A}/post`, { token: t })).status).toBe(200);
    expect((await send(`/${A.toUpperCase()}/post`, { token: t })).status).toBe(200);
    expect(calls.map(([, id]) => id)).toEqual([A, A]);
  });

  it('unregister revokes at once; registering again gives a new token and the old one stops working', async () => {
    const t1 = server.register(A);
    server.unregister(A.toUpperCase());
    expect((await send(`/${A}/read`, { token: t1 })).status).toBe(403);
    const t2 = server.register(A);
    expect(t2).not.toBe(t1);
    expect((await send(`/${A}/read`, { token: t1 })).status).toBe(403);
    expect((await send(`/${A}/read`, { token: t2 })).status).toBe(200);
  });

  it('a foreign Host header is refused even with a valid token', async () => {
    const t = server.register(A);
    for (const host of ['evil.example', `localhost:${server.port}`, '127.0.0.1'])
      expect((await send(`/${A}/read`, { token: t, host })).status, host).toBe(403);
    expect(calls).toEqual([]);
  });
});

describe('team server: routing and bodies', () => {
  it('each action maps to its API function; other paths and methods are 404', async () => {
    const t = server.register(A);
    for (const a of ['read', 'post', 'task_create', 'task_claim', 'task_done'])
      expect(await send(`/${A}/${a}`, { token: t })).toMatchObject({ status: 200 });
    expect(calls.map(([fn]) => fn)).toEqual(['read', 'post', 'taskCreate', 'taskClaim', 'taskDone']);
    calls = [];
    for (const [method, path] of [
      ['POST', `/${A}/taskCreate`],
      ['POST', `/${A}/read/`],
      ['POST', `/${A}/read?x`],
      ['POST', '/not-a-uuid/read'],
      ['GET', `/${A}/read`],
    ] as [string, string][])
      expect((await send(path, { token: t, method })).status, `${method} ${path}`).toBe(404);
    expect(calls).toEqual([]);
  });

  it('the reply is {text}; an empty body counts as {}', async () => {
    const t = server.register(A);
    expect(await send(`/${A}/read`, { token: t, body: '' })).toEqual({ status: 200, json: { text: 'read-ok' } });
    expect(calls[0]![2]).toEqual({});
  });

  it('bad JSON is 400 and is logged by error name only', async () => {
    const t = server.register(A);
    const r = await send(`/${A}/post`, { token: t, body: '{"text":"secret chat' });
    expect(r.status).toBe(400);
    expect(logs).toEqual(['team request failed: SyntaxError']);
    expect(logs.join()).not.toContain('secret');
  });

  it('an API refusal is 400 with its message, and is not logged (expected refusals are not errors)', async () => {
    const t = server.register(A);
    failWith = new Error('text is empty');
    expect(await send(`/${A}/post`, { token: t })).toEqual({ status: 400, json: { error: 'text is empty' } });
    failWith = 'not an Error';
    expect(await send(`/${A}/post`, { token: t })).toEqual({ status: 400, json: { error: 'bad request' } });
    expect(logs).toEqual(['team request failed: error']);
  });

  it('a body over 100 kB is cut off with 413 and never reaches the API', async () => {
    const t = server.register(A);
    const r = await send(`/${A}/post`, { token: t, body: JSON.stringify({ text: 'x'.repeat(150_000) }) }).catch(
      () => ({ status: 'closed', json: {} }) as const,
    );
    expect([413, 'closed']).toContain(r.status);
    expect(calls).toEqual([]);
  });

  it('a body just under 100 kB is accepted', async () => {
    const t = server.register(A);
    expect((await send(`/${A}/post`, { token: t, body: JSON.stringify({ text: 'x'.repeat(99_000) }) })).status).toBe(
      200,
    );
  });
});
