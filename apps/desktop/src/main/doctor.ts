// First-run and on-demand checks (doctor.run): is Claude Code installed and logged in, is pnpm there, do hooks and the pty work.
// Nothing is sent anywhere and no secrets are read: from Claude we only ask for its version and whether it is logged in.
import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

export interface DoctorCheck {
  id: 'claude_installed' | 'claude_logged_in' | 'pnpm_installed' | 'hooks_work' | 'node_pty' | 'global_hooks';
  ok: boolean;
  detail: string;
}
export type Exec = (file: string, args: string[], timeoutMs: number) => Promise<{ ok: boolean; stdout: string }>;

export interface DoctorDeps {
  exec: Exec;
  /** Posts a test event to our own hook server and says whether it was accepted. */
  hookProbe: () => Promise<boolean>;
  /** Starts a tiny process through node-pty and says whether it ran. */
  ptyProbe: () => Promise<boolean>;
  /** Contents of ~/.claude/settings.json, or null when absent. */
  readGlobalSettings: () => Promise<string | null>;
}

/** execFile without a shell, small timeout, output capped. */
export const realExec: Exec = (file, args, timeoutMs) =>
  new Promise((resolve) => {
    execFile(file, args, { timeout: timeoutMs, maxBuffer: 200_000, windowsHide: true }, (err, stdout) =>
      resolve({ ok: !err, stdout: String(stdout ?? '') }),
    );
  });

export const realReadGlobalSettings = async (): Promise<string | null> => {
  try {
    return await readFile(join(homedir(), '.claude', 'settings.json'), 'utf8');
  } catch {
    return null;
  }
};

export async function runDoctor(d: DoctorDeps): Promise<DoctorCheck[]> {
  const out: DoctorCheck[] = [];
  const version = await d.exec('claude', ['--version'], 8000);
  const v = version.stdout.trim().split('\n')[0] ?? '';
  // Exit 0 with no version line is not a working install: both checks below use this one answer, so they never disagree.
  const installed = version.ok && v !== '';
  out.push(
    installed
      ? { id: 'claude_installed', ok: true, detail: v }
      : {
          id: 'claude_installed',
          ok: false,
          detail: 'Claude Code was not found. Install it from https://claude.com/claude-code and run `claude` once.',
        },
  );

  if (!installed) {
    out.push({ id: 'claude_logged_in', ok: false, detail: 'Claude Code is not installed, so it cannot be logged in.' });
  } else {
    const auth = await d.exec('claude', ['auth', 'status'], 10_000);
    let loggedIn = false;
    let method = '';
    try {
      const j = JSON.parse(auth.stdout) as { loggedIn?: unknown; authMethod?: unknown };
      loggedIn = j.loggedIn === true;
      method = typeof j.authMethod === 'string' ? j.authMethod : '';
    } catch {
      /* not JSON */
    }
    out.push(
      loggedIn
        ? { id: 'claude_logged_in', ok: true, detail: method ? `Logged in (${method.slice(0, 40)})` : 'Logged in' }
        : {
            id: 'claude_logged_in',
            ok: false,
            detail: 'Claude Code is not logged in. Run `claude` in a terminal and sign in.',
          },
    );
  }

  const pnpm = await d.exec('pnpm', ['--version'], 8000);
  const corepack = pnpm.ok ? pnpm : await d.exec('corepack', ['--version'], 8000);
  out.push(
    pnpm.ok
      ? { id: 'pnpm_installed', ok: true, detail: `pnpm ${pnpm.stdout.trim().split('\n')[0] ?? ''}`.trim() }
      : {
          id: 'pnpm_installed',
          ok: false,
          detail: corepack.ok
            ? 'pnpm is not on PATH, but corepack is: run `corepack enable`. Only needed for development.'
            : 'pnpm was not found. Only needed to build AgentLounge from source.',
        },
  );

  out.push({ id: 'hooks_work', ok: await d.hookProbe().catch(() => false), detail: '' });
  out[out.length - 1]!.detail = out[out.length - 1]!.ok
    ? 'The local hook receiver answers.'
    : 'The local hook receiver did not answer: workers will not show live status.';
  const pty = await d.ptyProbe().catch(() => false);
  out.push({
    id: 'node_pty',
    ok: pty,
    detail: pty
      ? 'Terminals can be started.'
      : 'The terminal component (node-pty) could not start a process. Reinstall or rebuild it.',
  });

  const raw = await d.readGlobalSettings();
  let kinds = 0;
  if (raw) {
    try {
      const h = (JSON.parse(raw) as { hooks?: unknown }).hooks;
      kinds = h && typeof h === 'object' ? Object.keys(h).length : 0;
    } catch {
      /* unreadable settings: ignore */
    }
  }
  out.push(
    kinds === 0
      ? { id: 'global_hooks', ok: true, detail: 'No global Claude hooks.' }
      : {
          id: 'global_hooks',
          ok: false,
          detail: `Your global Claude settings (~/.claude/settings.json) define hooks for ${kinds} event type(s). Claude runs them inside every AgentLounge worker too, next to AgentLounge's own. What this can do: a hook that blocks or delays a tool (for example the first file write or shell command) makes a worker slower, its character may show extra typing/running steps, and a task can take longer or need a retry. AgentLounge still works and never changes or removes your hooks. What you can do: nothing, if your workers feel fine; or look through that file and pause the hooks that block tools while you use AgentLounge. (Only the number of event types was read, never their content.)`,
        },
  );
  return out;
}
