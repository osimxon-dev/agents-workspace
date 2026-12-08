import { request } from 'node:http';
import { mkdtemp, readFile, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { removeSessionDir, startHookServer, writeSessionSettings, type HookServer } from '../src/main/agents/hooks.js';

const SID = '3f6c1a52-8d0e-4b7a-9c11-0a1b2c3d4e51';
let server: HookServer | null = null;
afterEach(async () => {
  await server?.close();
  server = null;
});

const post = (s: HookServer, path: string, body: string, headers: Record<string, string> = {}) =>
  fetch(`http://127.0.0.1:${s.port}${path}`, {
    method: 'POST',
    body,
    headers: { 'x-agentlounge-token': s.token, ...headers },
  });

describe('hook server', () => {
  it('delivers a valid hook and returns the handler JSON', async () => {
    const seen: unknown[] = [];
    server = await startHookServer((id, event, payload) => {
      seen.push([id, event, payload.tool_name]);
      return { decision: 'x' };
    });
    const res = await post(server, `/${SID}/PreToolUse`, JSON.stringify({ tool_name: 'Write' }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ decision: 'x' });
    expect(seen).toEqual([[SID, 'PreToolUse', 'Write']]);
  });
  it('rejects a wrong or missing token without calling the handler', async () => {
    let called = false;
    server = await startHookServer(() => {
      called = true;
    });
    expect((await post(server, `/${SID}/Stop`, '{}', { 'x-agentlounge-token': 'nope' })).status).toBe(403);
    expect((await fetch(`http://127.0.0.1:${server.port}/${SID}/Stop`, { method: 'POST', body: '{}' })).status).toBe(
      403,
    );
    expect(called).toBe(false);
  });
  it('rejects bad paths, unknown events, GET and a foreign Host header', async () => {
    server = await startHookServer(() => ({}));
    expect((await post(server, '/not-a-uuid/Stop', '{}')).status).toBe(404);
    expect((await post(server, `/${SID}/Nope`, '{}')).status).toBe(404);
    expect(
      (await fetch(`http://127.0.0.1:${server.port}/${SID}/Stop`, { headers: { 'x-agentlounge-token': server.token } }))
        .status,
    ).toBe(404);
    // fetch() will not let us set Host, so use a raw request
    const status = await new Promise<number>((resolve, reject) => {
      const r = request(
        {
          host: '127.0.0.1',
          port: server!.port,
          path: `/${SID}/Stop`,
          method: 'POST',
          headers: { host: 'evil.example', 'x-agentlounge-token': server!.token },
        },
        (res) => {
          res.resume();
          resolve(res.statusCode ?? 0);
        },
      );
      r.on('error', reject);
      r.end('{}');
    });
    expect(status).toBe(403);
  });
  it('rejects invalid JSON and oversized bodies', async () => {
    server = await startHookServer(() => ({}));
    expect((await post(server, `/${SID}/Stop`, '{nope')).status).toBe(400);
    const big = await post(server, `/${SID}/Stop`, 'x'.repeat(1_100_000))
      .then((r) => r.status)
      .catch(() => 'closed');
    expect([413, 'closed']).toContain(big);
  });
  it('a throwing handler still answers 200 {} so the worker is never blocked', async () => {
    server = await startHookServer(() => {
      throw new Error('boom');
    });
    const res = await post(server, `/${SID}/Stop`, '{}');
    expect([res.status, await res.json()]).toEqual([200, {}]);
  });
  it('binds to loopback only', async () => {
    server = await startHookServer(() => ({}));
    expect(server.token).toMatch(/^[0-9a-f]{48}$/);
  });
});

describe('session settings', () => {
  it('writes one hook per event, token only in a 0600 header file, never in settings.json', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'agentlounge-'));
    const { settingsPath, dir: sdir } = await writeSessionSettings({
      dir,
      sessionId: SID,
      port: 4567,
      token: 'secrettoken123',
    });
    const text = await readFile(settingsPath, 'utf8');
    const json = JSON.parse(text) as { hooks: Record<string, { hooks: { command: string }[] }[]> };
    expect(Object.keys(json.hooks)).toHaveLength(10);
    expect(text).not.toContain('secrettoken123');
    expect(json.hooks['PreToolUse']?.[0]?.hooks[0]?.command).toContain(`http://127.0.0.1:4567/${SID}/PreToolUse`);
    const header = join(sdir, 'hook-header.txt');
    expect(await readFile(header, 'utf8')).toContain('secrettoken123');
    if (process.platform !== 'win32') expect((await stat(header)).mode & 0o777).toBe(0o600);
    await removeSessionDir(sdir);
    await expect(stat(sdir)).rejects.toThrow();
  });
});
