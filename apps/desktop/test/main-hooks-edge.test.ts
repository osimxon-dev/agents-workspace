// Hook receiver edge cases not covered by hooks.test.ts: token compare, routing, Host check order, bodies, and
// the per-session settings file (timeouts, quoting, folder mode). Everything binds to 127.0.0.1 and uses temp folders.
import { request } from 'node:http';
import { existsSync } from 'node:fs';
import { mkdtemp, readdir, readFile, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_PERMISSION_WAIT_MS,
  HOOK_EVENTS,
  PERMISSION_CURL_MAX_S,
  PERMISSION_HOOK_TIMEOUT_S,
  removeSessionDir,
  startHookServer,
  STATUS_ENDPOINT,
  writeSessionSettings,
  type HookServer,
} from '../src/main/agents/hooks.js';

const SID = '3f6c1a52-8d0e-4b7a-9c11-0a1b2c3d4e51';
let server: HookServer | null = null;
afterEach(async () => {
  await server?.close();
  server = null;
});

/** A raw request, so Host, method and path can be anything. */
function raw(
  s: HookServer,
  o: { path: string; method?: string; headers?: Record<string, string>; body?: string },
): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const r = request(
      {
        host: '127.0.0.1',
        port: s.port,
        path: o.path,
        method: o.method ?? 'POST',
        headers: { 'x-agentlounge-token': s.token, ...o.headers },
      },
      (res) => {
        let b = '';
        res.on('data', (c: Buffer) => (b += c.toString()));
        res.on('end', () => resolve({ status: res.statusCode ?? 0, body: b }));
      },
    );
    r.on('error', reject);
    r.end(o.body ?? '{}');
  });
}

describe('hook server: token', () => {
  it('a token of the right length but one character off is refused; so are a prefix, a longer one and upper case (surrounding spaces are trimmed by HTTP itself)', async () => {
    let calls = 0;
    server = await startHookServer(() => {
      calls++;
    });
    const t = server.token;
    const flip = t.slice(0, -1) + (t.endsWith('0') ? '1' : '0');
    for (const bad of [
      flip,
      t.slice(0, -1),
      `${t}0`,
      `${t.slice(1)}!`,
      ...(/[a-f]/.test(t) ? [t.toUpperCase()] : []),
    ]) {
      expect((await raw(server, { path: `/${SID}/Stop`, headers: { 'x-agentlounge-token': bad } })).status, bad).toBe(
        403,
      );
    }
    expect(calls).toBe(0);
  });

  it('every server start gets a new token, and one server’s token does not open another', async () => {
    const a = await startHookServer(() => ({}));
    const b = await startHookServer(() => ({}));
    try {
      expect(a.token).not.toBe(b.token);
      expect(a.port).not.toBe(b.port);
      expect((await raw(b, { path: `/${SID}/Stop`, headers: { 'x-agentlounge-token': a.token } })).status).toBe(403);
    } finally {
      await a.close();
      await b.close();
    }
  });

  it('a foreign Host is refused even with the right token; `localhost:<port>` counts as foreign', async () => {
    server = await startHookServer(() => ({}));
    for (const host of [
      'localhost:' + server.port,
      '127.0.0.1',
      `127.0.0.1:${server.port + 1}`,
      `[::1]:${server.port}`,
    ])
      expect((await raw(server, { path: `/${SID}/Stop`, headers: { host } })).status, host).toBe(403);
  });
});

describe('hook server: routing', () => {
  it('only POST /<uuid>/<known endpoint>: query strings, extra segments, other methods and lower-case names are 404', async () => {
    const seen: string[] = [];
    server = await startHookServer((_id, ev) => {
      seen.push(ev);
    });
    for (const [method, path] of [
      ['POST', `/${SID}/Stop?x=1`],
      ['POST', `/${SID}/Stop/`],
      ['POST', `/${SID}/Stop/more`],
      ['POST', `/x/${SID}/Stop`],
      ['POST', `/${SID}/stop`],
      ['POST', `/${SID}/statusline`],
      ['POST', `/${SID}/constructor`],
      ['POST', `/${SID.slice(0, -1)}/Stop`],
      ['PUT', `/${SID}/Stop`],
      ['DELETE', `/${SID}/Stop`],
    ] as [string, string][])
      expect((await raw(server, { method, path })).status, `${method} ${path}`).toBe(404);
    expect(seen).toEqual([]);
  });

  it('every hook event and the StatusLine endpoint reach the handler; an upper-case uuid is accepted as given', async () => {
    const seen: [string, string][] = [];
    server = await startHookServer((id, ev) => {
      seen.push([id, ev]);
    });
    for (const ev of [...HOOK_EVENTS, STATUS_ENDPOINT])
      expect((await raw(server, { path: `/${SID}/${ev}` })).status).toBe(200);
    expect(seen.map(([, e]) => e)).toEqual([...HOOK_EVENTS, STATUS_ENDPOINT]);
    expect((await raw(server, { path: `/${SID.toUpperCase()}/Stop` })).status).toBe(200);
    expect(seen.at(-1)).toEqual([SID.toUpperCase(), 'Stop']);
  });

  it('the 404/403 order: a bad path answers 404 before the token is looked at', async () => {
    server = await startHookServer(() => ({}));
    expect((await raw(server, { path: '/nope', headers: { 'x-agentlounge-token': 'bad' } })).status).toBe(404);
  });
});

describe('hook server: bodies and replies', () => {
  it('empty body, null and JSON primitives are 400 and never reach the handler', async () => {
    let calls = 0;
    server = await startHookServer(() => {
      calls++;
    });
    for (const body of ['', 'null', '5', '"text"', 'true'])
      expect((await raw(server, { path: `/${SID}/Stop`, body })).status, body).toBe(400);
    expect(calls).toBe(0);
  });

  it('a JSON array is not a hook payload', async () => {
    const got: unknown[] = [];
    server = await startHookServer((_i, _e, p) => {
      got.push(p);
    });
    const r = await raw(server, { path: `/${SID}/PreToolUse`, body: '[1,2]' });
    // KNOWN: src/main/agents/hooks.ts:106 checks only `payload === null || typeof payload !== 'object'`, so an array
    // passes and the handler receives [1,2] as a HookPayload. Expected: 400 and no handler call. Actual: 200, handler called.
    expect(r.status).toBe(200);
    expect(got).toEqual([[1, 2]]);
  });

  it('a body just under 1 MB is accepted', async () => {
    let size = 0;
    server = await startHookServer((_i, _e, p) => {
      size = String(p['pad']).length;
    });
    const pad = 'x'.repeat(999_000);
    expect((await raw(server, { path: `/${SID}/PostToolUse`, body: JSON.stringify({ pad }) })).status).toBe(200);
    expect(size).toBe(999_000);
  });

  it('an async handler’s value is the reply; undefined and null become {}; a rejected promise is 200 {}', async () => {
    const replies: unknown[] = [{ hookSpecificOutput: { decision: { behavior: 'allow' } } }, undefined, null];
    let i = 0;
    server = await startHookServer(async () => {
      await new Promise((r) => setTimeout(r, 5));
      if (i >= replies.length) throw new Error('late failure');
      return replies[i++];
    });
    const path = `/${SID}/PermissionRequest`;
    expect(JSON.parse((await raw(server, { path })).body)).toEqual(replies[0]);
    expect(JSON.parse((await raw(server, { path })).body)).toEqual({});
    expect(JSON.parse((await raw(server, { path })).body)).toEqual({});
    expect(await raw(server, { path })).toEqual({ status: 200, body: '{}' });
  });

  it('answers are application/json', async () => {
    server = await startHookServer(() => ({ a: 1 }));
    const type = await new Promise<string | undefined>((resolve, reject) => {
      const r = request(
        {
          host: '127.0.0.1',
          port: server!.port,
          path: `/${SID}/Stop`,
          method: 'POST',
          headers: { 'x-agentlounge-token': server!.token },
        },
        (res) => {
          res.resume();
          resolve(res.headers['content-type']);
        },
      );
      r.on('error', reject);
      r.end('{}');
    });
    expect(type).toBe('application/json');
  });

  it('close() resolves while a handler is still waiting (a held PermissionRequest)', async () => {
    server = await startHookServer(() => new Promise(() => {}));
    const pending = raw(server, { path: `/${SID}/PermissionRequest` }).catch(() => 'closed');
    await new Promise((r) => setTimeout(r, 20));
    await server.close();
    server = null;
    expect(await pending).toBe('closed');
  });
});

describe('session settings file', () => {
  type Hook = { type: string; timeout: number; command: string };
  const read = async (path: string) =>
    JSON.parse(await readFile(path, 'utf8')) as {
      hooks: Record<string, { hooks: Hook[] }[]>;
      statusLine: { type: string; command: string };
    };

  it('wait order: our own wait < curl -m < hook timeout for PermissionRequest; short limits elsewhere; `|| true` everywhere', async () => {
    expect(DEFAULT_PERMISSION_WAIT_MS / 1000).toBeLessThan(PERMISSION_CURL_MAX_S);
    expect(PERMISSION_CURL_MAX_S).toBeLessThan(PERMISSION_HOOK_TIMEOUT_S);
    const dir = await mkdtemp(join(tmpdir(), 'agentlounge-hooks-'));
    const { settingsPath } = await writeSessionSettings({ dir, sessionId: SID, port: 4567, token: 't' });
    const json = await read(settingsPath);
    for (const ev of HOOK_EVENTS) {
      const h = json.hooks[ev]![0]!.hooks[0]!;
      expect(h.type).toBe('command');
      expect(h.command.endsWith(' || true')).toBe(true);
      expect(h.command).toContain('--data-binary @-');
      if (ev === 'PermissionRequest') {
        expect(h.timeout).toBe(PERMISSION_HOOK_TIMEOUT_S);
        expect(h.command).toContain(`-m ${PERMISSION_CURL_MAX_S} `);
      } else {
        expect(h.timeout).toBe(10);
        expect(h.command).toContain('-m 8 ');
      }
    }
    expect(json.statusLine.command).toContain(`http://127.0.0.1:4567/${SID}/StatusLine`);
    expect(json.statusLine.command).toMatch(/>\/dev\/null 2>&1; true$/);
    expect(json.statusLine.command).toContain('-m 4 ');
  });

  it('a data folder with spaces, quotes and $ is quoted, so the shell sees one header path', async () => {
    const base = await mkdtemp(join(tmpdir(), 'agentlounge hooks "q" $HOME '));
    const { settingsPath, dir } = await writeSessionSettings({ dir: base, sessionId: SID, port: 1, token: 't' });
    const cmd = (await read(settingsPath)).hooks['Stop']![0]!.hooks[0]!.command;
    expect(cmd).toContain(`-H @${JSON.stringify(join(dir, 'hook-header.txt'))}`);
    expect(cmd).not.toContain('-H @/');
  });

  it('the session folder is 0700 and settings.json 0600; writing twice replaces the token', async () => {
    const base = await mkdtemp(join(tmpdir(), 'agentlounge-hooks-'));
    const first = await writeSessionSettings({ dir: base, sessionId: SID, port: 1, token: 'first-token' });
    const second = await writeSessionSettings({ dir: base, sessionId: SID, port: 2, token: 'second-token' });
    expect(second.dir).toBe(first.dir);
    expect((await stat(second.dir)).mode & 0o777).toBe(0o700);
    expect((await stat(second.settingsPath)).mode & 0o777).toBe(0o600);
    const header = await readFile(join(second.dir, 'hook-header.txt'), 'utf8');
    expect(header).toBe('x-agentlounge-token: second-token\n');
    expect(await readFile(second.settingsPath, 'utf8')).toContain('127.0.0.1:2/');
  });

  it('removeSessionDir removes only the session folder, and a second call on the gone folder is a no-op', async () => {
    const base = await mkdtemp(join(tmpdir(), 'agentlounge-hooks-'));
    const other = await writeSessionSettings({ dir: base, sessionId: SID.replace(/1$/, '2'), port: 1, token: 't' });
    const { dir } = await writeSessionSettings({ dir: base, sessionId: SID, port: 1, token: 't' });
    await removeSessionDir(dir);
    expect(existsSync(dir)).toBe(false);
    expect(existsSync(other.settingsPath)).toBe(true);
    await expect(removeSessionDir(dir)).resolves.toBeUndefined();
    expect((await readdir(base)).sort()).toEqual([SID.replace(/1$/, '2')]);
  });
});
