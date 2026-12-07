// Terminal `claude` sessions (started outside AgentLounge), found through their transcript files in ~/.claude/projects.
// Read-only and stateless: every input is a parameter. Only metadata leaves this file (id, folder name, folder path, time
// of the last write). The only field ever read from a transcript is the top-level `cwd`; no message, tool result or title
// (Claude makes titles from the conversation) is kept or returned.
import { open, lstat, readdir } from 'node:fs/promises';
import { basename, isAbsolute, join } from 'node:path';
import { guestSession, type GuestSession } from '@agentlounge/shared';

/** A session counts as active when its transcript was written this recently. */
export const ACTIVE_WINDOW_MS = 10 * 60_000;
/** Most guests shown at once (the newest win), so a busy terminal day does not fill every desk. */
export const MAX_GUESTS = 8;
/** How much of a transcript is read, from the start and then from the end, to find its `cwd`. */
export const PEEK_BYTES = 64 * 1024;

export interface ScanOptions {
  /** The `projects` folder of Claude's config folder. A missing folder means no guests. */
  root: string;
  /** Clock in ms. */
  now: number;
  /** True for a session AgentLounge started itself (live or saved, ended ones too): never shown as a guest. */
  isOwn: (id: string) => boolean;
  activeMs?: number;
  max?: number;
  /** id -> `cwd` found earlier, so a transcript is opened once and not on every scan. Read and filled here. */
  cwdCache?: Map<string, string>;
}

/** `~/.claude/projects`, or `$CLAUDE_CONFIG_DIR/projects` when Claude is told to keep its files elsewhere. */
export function claudeProjectsDir(env: NodeJS.ProcessEnv, home: string): string {
  const dir = env['CLAUDE_CONFIG_DIR'];
  return join(dir && isAbsolute(dir) ? dir : join(home, '.claude'), 'projects');
}

// eslint-disable-next-line no-control-regex -- control characters are exactly what is refused here
const CONTROL = /[\u0000-\u001f\u007f]/;

/** The first usable top-level `cwd` in these transcript lines. Broken or cut lines are skipped, never thrown. */
export function cwdFromLines(text: string): string | undefined {
  for (const line of text.split('\n')) {
    if (!line.includes('"cwd"')) continue;
    let row: unknown;
    try {
      row = JSON.parse(line);
    } catch {
      continue; // broken line, or cut at the edge of the part that was read
    }
    if (!row || typeof row !== 'object' || Array.isArray(row)) continue;
    const cwd = (row as Record<string, unknown>)['cwd'];
    if (typeof cwd === 'string' && cwd.length <= 4096 && isAbsolute(cwd) && !CONTROL.test(cwd)) return cwd;
  }
  return undefined;
}

/** The guest record for one transcript. Without a `cwd`, the encoded folder name stands in (shown as is, not guessed). */
export function toGuest(id: string, folder: string, mtimeMs: number, cwd: string | undefined): GuestSession | null {
  const projectPath = cwd ?? folder;
  const name = (basename(projectPath) || projectPath).slice(0, 200);
  const parsed = guestSession.safeParse({ id, name, projectPath, lastActiveAt: new Date(mtimeMs).toISOString() });
  return parsed.success ? parsed.data : null;
}

async function readCwd(file: string, size: number): Promise<string | undefined> {
  const fh = await open(file, 'r');
  try {
    const head = Buffer.alloc(Math.min(size, PEEK_BYTES));
    const { bytesRead } = await fh.read(head, 0, head.length, 0);
    const found = cwdFromLines(head.toString('utf8', 0, bytesRead));
    if (found || size <= PEEK_BYTES) return found;
    const tail = Buffer.alloc(PEEK_BYTES);
    const r = await fh.read(tail, 0, PEEK_BYTES, size - PEEK_BYTES);
    return cwdFromLines(tail.toString('utf8', 0, r.bytesRead));
  } finally {
    await fh.close();
  }
}

interface Found {
  id: string;
  folder: string;
  file: string;
  size: number;
  mtimeMs: number;
}

async function transcriptsIn(root: string, folder: string): Promise<Found[]> {
  const dir = join(root, folder);
  let names: string[];
  try {
    names = await readdir(dir);
  } catch {
    return [];
  }
  const out: Found[] = [];
  for (const n of names) {
    if (!n.endsWith('.jsonl')) continue;
    const id = n.slice(0, -'.jsonl'.length);
    if (!guestSession.shape.id.safeParse(id).success) continue; // agent-*.jsonl and other side files
    try {
      const st = await lstat(join(dir, n)); // lstat: a link or a folder named x.jsonl is skipped
      if (st.isFile()) out.push({ id, folder, file: join(dir, n), size: st.size, mtimeMs: st.mtimeMs });
    } catch {
      /* removed while scanning */
    }
  }
  return out;
}

/**
 * Terminal sessions active in the last `activeMs`, newest first, at most `max`. Sessions AgentLounge owns are left out
 * before any file is opened. Never throws: a missing folder, an unreadable or broken transcript is skipped or falls back.
 */
export async function scanExternalSessions(o: ScanOptions): Promise<GuestSession[]> {
  const activeMs = o.activeMs ?? ACTIVE_WINDOW_MS;
  let folders: string[];
  try {
    folders = (await readdir(o.root, { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name);
  } catch {
    return [];
  }
  const all = (await Promise.all(folders.map((f) => transcriptsIn(o.root, f)))).flat();
  const recent = all
    .filter((f) => o.now - f.mtimeMs <= activeMs && !o.isOwn(f.id))
    .sort((a, b) => b.mtimeMs - a.mtimeMs || a.id.localeCompare(b.id));
  const seen = new Set<string>();
  const out: GuestSession[] = [];
  for (const f of recent) {
    if (out.length >= (o.max ?? MAX_GUESTS)) break;
    if (seen.has(f.id)) continue; // the same id in two folders: keep the newest
    seen.add(f.id);
    let cwd = o.cwdCache?.get(f.id);
    if (cwd === undefined) {
      try {
        cwd = await readCwd(f.file, f.size);
      } catch {
        cwd = undefined; // unreadable: the folder name stands in
      }
      if (cwd !== undefined) o.cwdCache?.set(f.id, cwd);
    }
    const g = toGuest(f.id, f.folder, f.mtimeMs, cwd);
    if (g) out.push(g);
  }
  return out;
}
