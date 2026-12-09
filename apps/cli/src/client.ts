import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CliError, EXIT } from './errors.js';
import type { Env } from './types.js';

export const API_VERSION = 1;

interface ControlFile {
  apiVersion: number;
  port: number;
  token: string;
  pid: number;
  version: string;
}

/** The app's profile folder (Electron `userData`). AGENTLOUNGE_USER_DATA overrides it, like in the app. */
export function userDataDir(e: Pick<Env, 'env' | 'platform' | 'home'>): string {
  const override = e.env['AGENTLOUNGE_USER_DATA'];
  if (override) return override;
  if (e.platform === 'darwin') return join(e.home, 'Library', 'Application Support', 'AgentLounge');
  if (e.platform === 'win32') return join(e.env['APPDATA'] ?? join(e.home, 'AppData', 'Roaming'), 'AgentLounge');
  return join(e.env['XDG_CONFIG_HOME'] || join(e.home, '.config'), 'AgentLounge');
}

const NOT_RUNNING = 'AgentLounge is not running. Start it: agentlounge open';

/** The running app's port and token, or exit 3 when the file is missing, unreadable or left over from a dead process. */
export function readControlFile(e: Env): ControlFile {
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(join(userDataDir(e), 'cli.json'), 'utf8'));
  } catch {
    throw new CliError(EXIT.notRunning, NOT_RUNNING);
  }
  const f = parsed as Partial<ControlFile> | null;
  if (!f || typeof f.port !== 'number' || typeof f.token !== 'string' || typeof f.pid !== 'number')
    throw new CliError(EXIT.notRunning, NOT_RUNNING);
  if (!e.isAlive(f.pid)) throw new CliError(EXIT.notRunning, NOT_RUNNING);
  return f as ControlFile;
}

/** Maps an app error answer to a message and an exit code. */
function fromApi(status: number, body: unknown): CliError {
  const er = (body as { error?: { code?: string; message?: string; reason?: string } } | null)?.error;
  const message = er?.message ?? `the app answered ${status}`;
  const reason = er?.reason;
  if (reason === 'folder_not_found' || er?.code === 'validation') return new CliError(EXIT.usage, message);
  if (reason === 'agent_gone') return new CliError(EXIT.notFound, message);
  if (status === 409 || status === 429) return new CliError(EXIT.refused, message);
  if (status === 401 || status === 403)
    return new CliError(EXIT.error, 'the app refused the token. Restart AgentLounge and try again.');
  return new CliError(EXIT.error, message);
}

export async function api<T>(e: Env, method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
  const f = readControlFile(e);
  let res: Response;
  try {
    res = await fetch(`http://127.0.0.1:${f.port}${path}`, {
      method,
      headers: {
        authorization: `Bearer ${f.token}`,
        ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new CliError(EXIT.notRunning, NOT_RUNNING);
  }
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    /* not JSON */
  }
  if (!res.ok) throw fromApi(res.status, data);
  return data as T;
}
