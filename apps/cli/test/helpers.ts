import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Env, Worker } from '../src/types.js';

export const TOKEN = 'test-token';
export type Handler = (req: IncomingMessage, body: string, res: ServerResponse) => void;

export interface Rig {
  dir: string;
  env: Env;
  out: string[];
  err: string[];
  calls: { method: string; url: string; auth: string | undefined; body: string }[];
  launched: { command: string; args: string[] }[];
  setHandler(h: Handler): void;
  writeControl(over?: Record<string, unknown>): Promise<void>;
  close(): Promise<void>;
}

export const worker = (id: string, name: string, status = 'idle', projectPath = '/work/a'): Worker => ({
  id,
  name,
  role: 'worker',
  status,
  projectPath,
  isCoordinator: false,
  startedAt: '2026-12-09T10:00:00.000Z',
});

export const json = (res: ServerResponse, status: number, body: unknown): void => {
  res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
};

/** A temporary profile folder, a fake app server and an Env that touches nothing outside the temp folder. */
export async function makeRig(over: Partial<Env> = {}): Promise<Rig> {
  const dir = await mkdtemp(join(tmpdir(), 'agentlounge-cli-test-'));
  const calls: Rig['calls'] = [];
  let handler: Handler = (_r, _b, res) => json(res, 404, {});
  const server: Server = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => chunks.push(c));
    req.on('end', () => {
      const body = Buffer.concat(chunks).toString('utf8');
      calls.push({ method: req.method ?? '', url: req.url ?? '', auth: req.headers.authorization, body });
      handler(req, body, res);
    });
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const port = (server.address() as AddressInfo).port;
  const out: string[] = [];
  const err: string[] = [];
  const launched: Rig['launched'] = [];
  const home = join(dir, 'home');
  await mkdir(home, { recursive: true });
  const env: Env = {
    env: { AGENTLOUNGE_USER_DATA: join(dir, 'data') },
    platform: 'linux',
    home,
    cwd: join(dir, 'cwd'),
    out: (l) => out.push(l),
    err: (l) => err.push(l),
    isAlive: () => true,
    exists: () => false,
    listDir: () => [],
    launch: (command, args) => {
      launched.push({ command, args });
      return 4242;
    },
    ...over,
  };
  return {
    dir,
    env,
    out,
    err,
    calls,
    launched,
    setHandler: (h) => {
      handler = h;
    },
    writeControl: async (o = {}) => {
      await mkdir(join(dir, 'data'), { recursive: true });
      await writeFile(
        join(dir, 'data', 'cli.json'),
        JSON.stringify({ apiVersion: 1, port, token: TOKEN, pid: 1234, version: '0.1.0', ...o }),
      );
    },
    close: async () => {
      await new Promise<void>((r) => {
        server.close(() => r());
        server.closeAllConnections();
      });
      await rm(dir, { recursive: true, force: true });
    },
  };
}
