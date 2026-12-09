// What each worker changed with its editing tools or with Bash, and putting it back.
// Editing tools (Edit, Write, MultiEdit, NotebookEdit): before a worker's first edit of a file (PreToolUse) we keep a copy of the
// file as it was; after the edit (PostToolUse) we remember its hash.
// Bash: the command line cannot tell which files it touches, so in a git repository we compare `git status` before and after
// the command (see `bashBefore` / `bashAfter`). A file that was clean before comes back from the commit that was HEAD before
// the command; a file that was already dirty has no known "before" and is listed as not revertible. Outside git, Bash is not seen.
// Revert restores the copy, but only if nobody touched the file after the worker (the hash still matches), so the user's
// own edits are never lost silently.
// Revert needs the project to be a git repository (a safety net the user can fall back on); without git the list is shown and revert is refused.
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmod, copyFile, lstat, mkdir, readFile, realpath, rm, stat, writeFile } from 'node:fs/promises';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import type { SqliteStore, StoredChange } from '../store.js';

export const EDIT_TOOL_NAMES = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit']);
export const BASH_TOOL = 'Bash';
const MAX_COPY = 5 * 1024 * 1024;
const MAX_DIFF = 100_000;
/** Each Bash phase (before / after) gets this long for its git commands; past it that command is not tracked. */
export const BASH_GIT_TIMEOUT_MS = 2000;
/** Most files recorded for one Bash command (each listed row costs a diff when the panel opens). */
export const MAX_BASH_FILES = 200;
/** Tool runs older than this are forgotten for the "two workers at once" check (a lost PostToolUse must not taint forever). */
const WINDOW_MAX_AGE_MS = 15 * 60_000;

/** Why a change cannot be reverted, or why it needs a confirmation. The renderer translates it; `note` is the English fallback. */
export type ChangeReason = 'not_git' | 'too_big' | 'dirty_before' | 'uncertain' | 'gone';
const NOTES: Record<ChangeReason, string> = {
  not_git: 'Not a git repository: revert is off.',
  too_big: 'The original was too big to copy, so it cannot be restored.',
  dirty_before:
    'This file already had uncommitted changes before the Bash command, so its earlier content is unknown: it cannot be reverted.',
  uncertain:
    'It is not certain this worker made this change: another worker was busy in the same folder, or the command did not report finishing.',
  gone: 'The earlier version is no longer in git, so it cannot be restored.',
};

/** A stored reason, checked (an editing tool's row without a copy has none: its file was too big). */
const asReason = (x: string | undefined): ChangeReason =>
  x !== undefined && Object.hasOwn(NOTES, x) ? (x as ChangeReason) : 'too_big';

export interface ChangeView {
  sessionId: string;
  path: string;
  kind: 'create' | 'edit' | 'delete';
  diff: string;
  revertible: boolean;
  conflict: boolean;
  via?: 'bash';
  reason?: ChangeReason;
  note?: string;
}
export interface ChangeNotice {
  path: string;
  kind: 'create' | 'edit' | 'delete';
  /** Other workers that changed this file too, or that were working in the same folder while a Bash command ran. */
  others: string[];
}
export class ChangeError extends Error {
  constructor(
    readonly code: 'validation' | 'conflict' | 'not_found',
    message: string,
  ) {
    super(message);
  }
}
type GitCheck = (cwd: string) => Promise<boolean>;
type Session = { id: string; projectPath: string };

export const realGitCheck: GitCheck = (cwd) =>
  new Promise((ok) => {
    execFile(
      'git',
      ['-C', cwd, 'rev-parse', '--is-inside-work-tree'],
      { timeout: 5000, windowsHide: true },
      (err, out) => ok(!err && String(out).trim() === 'true'),
    );
  });

interface GitResult {
  ok: boolean;
  out: Buffer;
  timedOut: boolean;
  tooBig: boolean;
}
/**
 * One git command, never through a shell: arguments are an array, so file names never pass through a command line parser.
 * `GIT_OPTIONAL_LOCKS=0`: `git status` does not take `index.lock`, so it never gets in the way of the worker's own git.
 * `GIT_LITERAL_PATHSPECS=1`: a file name with `*`, `[` or a leading `:` is just a name.
 */
function runGit(
  bin: string,
  cwd: string,
  args: string[],
  timeoutMs: number,
  maxBuffer = 16_000_000,
): Promise<GitResult> {
  return new Promise((ok) => {
    if (timeoutMs <= 0) {
      ok({ ok: false, out: Buffer.alloc(0), timedOut: true, tooBig: false });
      return;
    }
    execFile(
      bin,
      ['-C', cwd, ...args],
      {
        timeout: timeoutMs,
        maxBuffer,
        encoding: 'buffer',
        windowsHide: true,
        env: { ...process.env, GIT_OPTIONAL_LOCKS: '0', GIT_LITERAL_PATHSPECS: '1', LC_ALL: 'C' },
      },
      (err, out) => {
        const code = (err as { code?: unknown } | null)?.code;
        const tooBig = code === 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER';
        const timedOut = !!err && !tooBig && (err as { killed?: boolean }).killed === true;
        ok({ ok: !err, out: Buffer.isBuffer(out) ? out : Buffer.alloc(0), timedOut, tooBig });
      },
    );
  });
}

const hashOf = async (path: string): Promise<string> => {
  try {
    const s = await stat(path);
    // A build artifact can be huge: past the copy limit it cannot be restored anyway, so size and mtime are enough.
    if (s.size > MAX_COPY) return `big:${s.size}:${s.mtimeMs}`;
    return createHash('sha256')
      .update(await readFile(path))
      .digest('hex');
  } catch {
    return 'missing';
  }
};

/** Cheap "did this file change" mark for files that were already dirty: size, mtime (ns) and inode. Content is not read. */
const fingerprint = async (path: string): Promise<string> => {
  try {
    const s = await lstat(path, { bigint: true });
    return `${s.size}:${s.mtimeNs}:${s.ino}`;
  } catch {
    return 'missing';
  }
};

/** `git status --porcelain=v1 -z`: path (relative to the repository root) -> XY code. A staged rename also marks its old path deleted. */
export function parseStatus(buf: Buffer): Map<string, string> {
  const parts = buf.toString('utf8').split('\0');
  const out = new Map<string, string>();
  for (let i = 0; i < parts.length; i++) {
    const e = parts[i]!;
    if (e.length < 4) continue;
    const xy = e.slice(0, 2);
    // `git rm --cached` reports the same path as deleted and as untracked: it existed, so it is not "new".
    if (!(xy === '??' && out.has(e.slice(3)))) out.set(e.slice(3), xy);
    if (xy[0] === 'R' || xy[0] === 'C') {
      const from = parts[++i];
      if (from && xy[0] === 'R' && !out.has(from)) out.set(from, 'D ');
    }
  }
  return out;
}

/** `git diff --name-status -z`: path -> status letter. */
function parseNameStatus(buf: Buffer): Map<string, string> {
  const parts = buf.toString('utf8').split('\0');
  const out = new Map<string, string>();
  for (let i = 0; i + 1 < parts.length; i += 2) if (parts[i] && parts[i + 1]) out.set(parts[i + 1]!, parts[i]![0]!);
  return out;
}

/** `git diff --no-index` between two files (exit code 1 just means "they differ"). */
function gitDiff(before: string, after: string): Promise<string> {
  return new Promise((ok) => {
    execFile(
      'git',
      ['diff', '--no-index', '--no-color', '--no-ext-diff', '--', before, after],
      { timeout: 8000, maxBuffer: 2_000_000, windowsHide: true },
      (_e, out) => ok(String(out ?? '').slice(0, MAX_DIFF)),
    );
  });
}

/** What a Bash command's PreToolUse saw. Kept in memory only, per `tool_use_id`. */
interface BashBefore {
  sessionId: string;
  toolUseId: string | undefined;
  root: string;
  head: string | undefined;
  /** Files dirty before the command: path relative to the root -> fingerprint. */
  dirty: Map<string, string>;
  /** Ignored before the command (files, or folders ending in `/`): they existed, so showing up later does not make them new. */
  ignored: string[];
}
/** A tool run that may change files, for the "two workers in one folder at once" check. */
interface ToolWindow {
  sessionId: string;
  project: string;
  toolUseId: string | undefined;
  start: number;
  end?: number;
}
interface Found {
  rel: string;
  existed: boolean;
  restore: 'head' | 'none';
  reason?: ChangeReason;
}

export class ChangeTracker {
  private readonly gitCache = new Map<string, boolean>();
  /** Project folder -> its git root (realpath), or null when it is not in a repository. */
  private readonly roots = new Map<string, string | null>();
  private readonly pending: BashBefore[] = [];
  private windows: ToolWindow[] = [];
  constructor(
    private readonly store: SqliteStore,
    private readonly opts: {
      dir: string;
      sessionOf: (id: string) => Session | undefined;
      git?: GitCheck;
      now?: () => string;
      log?: (msg: string) => void;
      /** Tests: the git binary used for Bash tracking, and its time limit. */
      gitBin?: string;
      bashTimeoutMs?: number;
    },
  ) {}

  private now(): string {
    return this.opts.now?.() ?? new Date().toISOString();
  }

  private get gitBin(): string {
    return this.opts.gitBin ?? 'git';
  }

  private async isGit(project: string): Promise<boolean> {
    const hit = this.gitCache.get(project);
    if (hit !== undefined) return hit;
    const v = await (this.opts.git ?? realGitCheck)(project);
    this.gitCache.set(project, v);
    return v;
  }

  /** Absolute, symlink-resolved path of the file a tool wants to touch, or undefined when it is outside the project. */
  private async inside(session: Session, file: unknown): Promise<string | undefined> {
    if (typeof file !== 'string' || !file) return undefined;
    try {
      const root = await realpath(session.projectPath);
      const abs = isAbsolute(file) ? file : resolve(session.projectPath, file);
      // The file (and even its folders) may not exist yet: resolve the nearest existing ancestor, then add the rest back.
      let real = abs;
      const rest: string[] = [];
      for (;;) {
        try {
          real = await realpath(real);
          break;
        } catch {
          const up = dirname(real);
          if (up === real) return undefined;
          rest.unshift(basename(real));
          real = up;
        }
      }
      real = join(real, ...rest);
      const rel = relative(root, real);
      return rel && !isAbsolute(rel) && !rel.split(sep).includes('..') ? real : undefined;
    } catch {
      return undefined;
    }
  }

  private target(input: Record<string, unknown> | undefined): unknown {
    return input?.['file_path'] ?? input?.['notebook_path'];
  }

  // ---- tool windows (who was working where, when) ----
  private openWindow(sessionId: string, project: string, toolUseId: string | undefined): void {
    const now = Date.now();
    // Forget old runs, and runs whose end never came.
    this.windows = this.windows.filter((w) => (w.end ?? w.start) > now - WINDOW_MAX_AGE_MS);
    this.windows.push({ sessionId, project: resolve(project), toolUseId, start: now });
  }

  private closeWindow(sessionId: string, toolUseId: string | undefined): ToolWindow | undefined {
    const open = (x: ToolWindow): boolean => x.sessionId === sessionId && x.end === undefined;
    const w = this.windows.find((x) => open(x) && x.toolUseId === toolUseId) ?? this.windows.find(open);
    if (w) w.end = Date.now();
    return w;
  }

  /** Other workers whose tool runs overlapped `w` in time, in the same folder or one inside the other. */
  private overlapping(w: ToolWindow): string[] {
    const end = w.end ?? Date.now();
    const related = (a: string, b: string): boolean => a === b || a.startsWith(b + sep) || b.startsWith(a + sep);
    const ids = new Set<string>();
    for (const o of this.windows)
      if (
        o.sessionId !== w.sessionId &&
        related(o.project, w.project) &&
        o.start <= end &&
        (o.end ?? Infinity) >= w.start
      )
        ids.add(o.sessionId);
    return [...ids];
  }

  /** PreToolUse: keep the "before" copy the first time this worker touches the file. Must finish before the hook replies. */
  async before(
    sessionId: string,
    tool: string | undefined,
    input: Record<string, unknown> | undefined,
    toolUseId?: string,
  ): Promise<void> {
    const session = this.opts.sessionOf(sessionId);
    if (!session || !tool) return;
    if (tool === BASH_TOOL) {
      this.openWindow(sessionId, session.projectPath, toolUseId);
      await this.bashBefore(session, toolUseId);
      return;
    }
    if (!EDIT_TOOL_NAMES.has(tool)) return;
    this.openWindow(sessionId, session.projectPath, toolUseId);
    const path = await this.inside(session, this.target(input));
    if (!path || this.store.getChange(sessionId, path)) return;
    let existed = false;
    let snapshot: string | undefined;
    try {
      const st = await stat(path);
      existed = st.isFile();
      if (existed && st.size <= MAX_COPY) {
        snapshot = await this.snapshotPath(sessionId, path);
        await copyFile(path, snapshot);
      }
    } catch {
      /* does not exist yet: the worker is creating it */
    }
    const at = this.now();
    this.store.saveChange({ sessionId, path, existed, ...(snapshot ? { snapshot } : {}), firstAt: at, lastAt: at });
  }

  private async snapshotPath(sessionId: string, path: string): Promise<string> {
    const dir = join(this.opts.dir, 'changes', sessionId);
    await mkdir(dir, { recursive: true, mode: 0o700 });
    return join(dir, createHash('sha1').update(path).digest('hex'));
  }

  /** PostToolUse: remember what the file looks like now. Returns what the UI should hear about (files this worker changed). */
  async after(
    sessionId: string,
    tool: string | undefined,
    input: Record<string, unknown> | undefined,
    toolUseId?: string,
  ): Promise<ChangeNotice[]> {
    const session = this.opts.sessionOf(sessionId);
    if (!session || !tool) return [];
    if (tool === BASH_TOOL) {
      // Only this command's own "before": if it was skipped, another command's state must not stand in for it.
      const j = this.pending.findIndex((p) => p.sessionId === sessionId && p.toolUseId === toolUseId);
      const win = this.closeWindow(sessionId, toolUseId);
      if (j < 0) return [];
      const [before] = this.pending.splice(j, 1);
      return this.bashAfter(session, before!, win, true);
    }
    if (!EDIT_TOOL_NAMES.has(tool)) return [];
    this.closeWindow(sessionId, toolUseId);
    const path = await this.inside(session, this.target(input));
    const row = path ? this.store.getChange(sessionId, path) : undefined;
    if (!path || !row) return [];
    const afterHash = await hashOf(path);
    this.store.saveChange({ ...row, afterHash, lastAt: this.now() });
    const kind = !row.existed ? 'create' : afterHash === 'missing' ? 'delete' : 'edit';
    return [{ path, kind, others: this.othersOn(sessionId, path) }];
  }

  /**
   * The worker stopped (Stop / SessionEnd): Bash commands whose PostToolUse never came (a failed command may not send one)
   * are compared now, and its open tool runs are closed.
   */
  async settle(sessionId: string): Promise<ChangeNotice[]> {
    const session = this.opts.sessionOf(sessionId);
    const mine = this.pending.filter((p) => p.sessionId === sessionId);
    for (const p of mine) this.pending.splice(this.pending.indexOf(p), 1);
    const out: ChangeNotice[] = [];
    for (const p of mine) {
      const win = this.closeWindow(sessionId, p.toolUseId);
      if (session) out.push(...(await this.bashAfter(session, p, win, false)));
    }
    for (const w of this.windows) if (w.sessionId === sessionId && w.end === undefined) w.end = Date.now();
    return out;
  }

  private othersOn(sessionId: string, path: string): string[] {
    return this.store
      .changesOf()
      .filter((c) => c.path === path && c.sessionId !== sessionId)
      .map((c) => c.sessionId);
  }

  // ---- Bash ----
  private skip(why: string): void {
    this.opts.log?.(`bash tracking skipped: ${why}`);
  }

  /** The project's git root (realpath), null when it is not in a repository, 'timeout' when git did not answer in time. */
  private async gitRoot(project: string, deadline: number): Promise<string | null | 'timeout'> {
    const hit = this.roots.get(project);
    if (hit !== undefined) return hit;
    const r = await runGit(this.gitBin, project, ['rev-parse', '--show-toplevel'], deadline - Date.now());
    if (r.timedOut) return 'timeout';
    let root: string | null = null;
    if (r.ok) root = await realpath(r.out.toString('utf8').trim()).catch(() => null);
    this.roots.set(project, root);
    return root;
  }

  private async statusAndHead(
    project: string,
    deadline: number,
  ): Promise<{ status: Map<string, string>; ignored: string[]; head: string | undefined } | 'timeout' | 'failed'> {
    const left = deadline - Date.now();
    const [st, hd] = await Promise.all([
      runGit(
        this.gitBin,
        project,
        // `matching`: an ignored folder is one line, it is not walked file by file.
        ['status', '--porcelain=v1', '-z', '--untracked-files=all', '--ignored=matching', '--', '.'],
        left,
      ),
      runGit(this.gitBin, project, ['rev-parse', '-q', '--verify', 'HEAD'], left),
    ]);
    if (st.timedOut || hd.timedOut) return 'timeout';
    if (!st.ok) return 'failed';
    const head = hd.ok ? hd.out.toString('utf8').trim() || undefined : undefined;
    const status = parseStatus(st.out);
    const ignored: string[] = [];
    for (const [rel, xy] of status)
      if (xy === '!!') {
        ignored.push(rel);
        status.delete(rel);
      }
    return { status, ignored, head };
  }

  private async bashBefore(session: Session, toolUseId: string | undefined): Promise<void> {
    const deadline = Date.now() + (this.opts.bashTimeoutMs ?? BASH_GIT_TIMEOUT_MS);
    const root = await this.gitRoot(session.projectPath, deadline);
    if (root === null) return; // not a git repository: Bash is not tracked (the panel says so)
    if (root === 'timeout') return this.skip('git did not answer in time (before)');
    const s = await this.statusAndHead(session.projectPath, deadline);
    if (s === 'timeout') return this.skip('git status took too long (before)');
    if (s === 'failed') return this.skip('git status failed (before)');
    const dirty = new Map<string, string>();
    await Promise.all([...s.status.keys()].map(async (rel) => dirty.set(rel, await fingerprint(join(root, rel)))));
    if (Date.now() > deadline) return this.skip('reading the dirty files took too long (before)');
    this.pending.push({ sessionId: session.id, toolUseId, root, head: s.head, dirty, ignored: s.ignored });
  }

  /** `finished: false` = no PostToolUse came, so whatever changed since may not be the command's doing. */
  private async bashAfter(
    session: Session,
    before: BashBefore,
    win: ToolWindow | undefined,
    finished: boolean,
  ): Promise<ChangeNotice[]> {
    const deadline = Date.now() + (this.opts.bashTimeoutMs ?? BASH_GIT_TIMEOUT_MS);
    const s = await this.statusAndHead(session.projectPath, deadline);
    if (s === 'timeout') return (this.skip('git status took too long (after)'), []);
    if (s === 'failed') return (this.skip('git status failed (after)'), []);
    const { root, dirty } = before;
    const found = new Map<string, Found>();
    /** Clean before the command: an existing file comes back from the pre-command HEAD, a new one is deleted. */
    const cleanBefore = (rel: string, existed: boolean): Found =>
      !existed || before.head ? { rel, existed, restore: 'head' } : { rel, existed, restore: 'none', reason: 'gone' };
    // Already dirty: changed only if its fingerprint moved (committing or stashing it is not a change of the file).
    await Promise.all(
      [...dirty].map(async ([rel, fp]) => {
        if ((await fingerprint(join(root, rel))) !== fp)
          found.set(rel, { rel, existed: fp !== 'missing', restore: 'none', reason: 'dirty_before' });
      }),
    );
    for (const [rel, xy] of s.status) {
      if (dirty.has(rel)) continue;
      const isNew = xy === '??' || xy[0] === 'A' || xy[0] === 'R';
      const wasIgnored = before.ignored.some((i) => i === rel || (i.endsWith('/') && rel.startsWith(i)));
      // It was on disk (or may have been) but git did not follow it: no earlier content, and never delete it.
      if (isNew && wasIgnored) found.set(rel, { rel, existed: true, restore: 'none', reason: 'dirty_before' });
      else found.set(rel, cleanBefore(rel, !isNew));
    }
    // HEAD moved (checkout of a branch, reset --hard, pull, commit): files clean before and after may still have changed.
    if (before.head && s.head && before.head !== s.head) {
      const d = await runGit(
        this.gitBin,
        session.projectPath,
        ['diff', '--name-status', '-z', '--no-renames', before.head, s.head, '--', '.'],
        deadline - Date.now(),
      );
      if (d.timedOut) return (this.skip('git diff took too long (after)'), []);
      if (d.ok)
        for (const [rel, letter] of parseNameStatus(d.out))
          if (!dirty.has(rel) && !found.has(rel)) found.set(rel, cleanBefore(rel, letter !== 'A'));
    }
    if (found.size === 0) return [];
    const list = [...found.values()];
    if (list.length > MAX_BASH_FILES)
      this.opts.log?.(`bash changed ${list.length} files; only the first ${MAX_BASH_FILES} are listed`);
    const others = win ? this.overlapping(win) : [];
    const uncertain = !finished || !win || others.length > 0;
    const out: ChangeNotice[] = [];
    const at = this.now();
    for (const f of list.slice(0, MAX_BASH_FILES)) {
      // Symlinks (resolving one would point revert at its target) and folders (nested repositories, submodules) are skipped.
      const st = await lstat(join(root, f.rel)).catch(() => undefined);
      if (st && !st.isFile()) continue;
      const path = await this.inside(session, join(root, f.rel));
      if (!path) continue; // outside the project (or through a symlink out of it): never tracked
      const afterHash = await hashOf(path);
      const row = this.store.getChange(session.id, path);
      if (row) this.store.saveChange({ ...row, afterHash, lastAt: at, ...(uncertain ? { uncertain } : {}) });
      else
        this.store.saveChange({
          sessionId: session.id,
          path,
          existed: f.existed,
          afterHash,
          firstAt: at,
          lastAt: at,
          via: 'bash',
          restore: f.restore,
          gitRoot: root,
          ...(f.restore === 'head' && f.existed ? { headRef: `${before.head}:${f.rel}` } : {}),
          ...(f.reason ? { reason: f.reason } : {}),
          ...(uncertain ? { uncertain } : {}),
        });
      const existed = row ? row.existed : f.existed;
      out.push({
        path,
        kind: !existed ? 'create' : afterHash === 'missing' ? 'delete' : 'edit',
        others: [...new Set([...this.othersOn(session.id, path), ...others])],
      });
    }
    return out;
  }

  /** A Bash row restored from git: write the file from the pre-command HEAD as an ordinary "before" copy, once. */
  private async ensureSnapshot(r: StoredChange): Promise<StoredChange> {
    if (r.restore !== 'head' || r.snapshot || !r.existed || !r.headRef || !r.gitRoot) return r;
    const cut = r.headRef.indexOf(':');
    const [commit, rel] = [r.headRef.slice(0, cut), r.headRef.slice(cut + 1)];
    const tree = await runGit(this.gitBin, r.gitRoot, ['ls-tree', '-z', commit, '--', rel], 8000);
    if (tree.timedOut) return r; // try again next time
    const mode = tree.out.toString('utf8').slice(0, 6);
    const none = (reason: ChangeReason): StoredChange => {
      this.store.setChangeRestore(r.sessionId, r.path, { restore: 'none', reason });
      return { ...r, restore: 'none', reason };
    };
    // Only ordinary files: a symlink (120000) or submodule (160000) must not come back as a text file.
    if (mode !== '100644' && mode !== '100755') return none('gone');
    // `--filters`: line endings and LFS as a checkout would write them.
    const g = await runGit(this.gitBin, r.gitRoot, ['cat-file', '--filters', r.headRef], 8000, MAX_COPY);
    if (g.timedOut) return r;
    if (!g.ok) return none(g.tooBig ? 'too_big' : 'gone');
    const snapshot = await this.snapshotPath(r.sessionId, r.path);
    await writeFile(snapshot, g.out);
    await chmod(snapshot, mode === '100755' ? 0o755 : 0o644); // the snapshot folder itself is private (0700)
    this.store.setChangeRestore(r.sessionId, r.path, { restore: 'head', snapshot });
    return { ...r, snapshot };
  }

  private projectOf(sessionId: string): string | undefined {
    return this.opts.sessionOf(sessionId)?.projectPath ?? this.store.getSession(sessionId)?.projectPath;
  }

  async list(sessionId?: string): Promise<{ git: boolean; warning?: string; changes: ChangeView[] }> {
    const rows = this.store.changesOf(sessionId);
    const projects = new Set<string>();
    const changes: ChangeView[] = [];
    for (const r of rows) {
      const project = this.projectOf(r.sessionId);
      const git = project ? await this.isGit(project) : false;
      if (project) projects.add(project);
      const view = await this.view(git ? await this.ensureSnapshot(r) : r, git);
      if (view) changes.push(view);
    }
    if (rows.length === 0)
      for (const s of [...this.store.activeSessions(), ...this.store.historySessions()])
        if (!sessionId || s.id === sessionId) projects.add(s.projectPath);
    let git = true;
    for (const p of projects) if (!(await this.isGit(p))) git = false;
    return {
      git,
      ...(git
        ? {}
        : {
            warning:
              'This project is not in a git repository, so changes can be listed but not reverted. Run `git init` in the project folder to turn revert on.',
          }),
      changes,
    };
  }

  /** Can this row be put back (copy or delete)? Rows that are `restore: 'none'` never can. */
  private canRestore(r: StoredChange): boolean {
    if (r.restore === 'none') return false;
    return r.existed ? !!r.snapshot : true;
  }

  /** Null when there is nothing to show (edit not finished, or the file is back to what it was). */
  private async view(r: StoredChange, git: boolean): Promise<ChangeView | null> {
    if (r.afterHash === undefined) return null;
    const nowHash = await hashOf(r.path);
    const beforeHash = r.snapshot ? await hashOf(r.snapshot) : r.existed ? undefined : 'missing';
    if (beforeHash !== undefined && beforeHash === nowHash) return null;
    const conflict = nowHash !== r.afterHash || !!r.uncertain;
    const canRestore = this.canRestore(r);
    const reason: ChangeReason | undefined = !git
      ? 'not_git'
      : !canRestore
        ? asReason(r.reason)
        : r.uncertain
          ? 'uncertain'
          : undefined;
    const diff =
      r.snapshot || !r.existed
        ? await gitDiff(r.snapshot ?? '/dev/null', nowHash === 'missing' ? '/dev/null' : r.path)
        : '';
    return {
      sessionId: r.sessionId,
      path: r.path,
      kind: !r.existed ? 'create' : nowHash === 'missing' ? 'delete' : 'edit',
      diff,
      revertible: git && canRestore,
      conflict,
      ...(r.via ? { via: r.via } : {}),
      ...(reason ? { reason, note: NOTES[reason] } : {}),
    };
  }

  /**
   * Puts the worker's files back. Files changed after the worker's last edit, and Bash changes made while another worker was
   * busy in the same folder, stay as they are and are returned, unless `force`.
   */
  async revert(sessionId: string, paths: string[] | undefined, force: boolean): Promise<{ conflicts: string[] }> {
    const rows = this.store.changesOf(sessionId);
    const project = this.projectOf(sessionId);
    if (!project) throw new ChangeError('not_found', `no such agent ${sessionId}`);
    if (!(await this.isGit(project)))
      throw new ChangeError('validation', 'revert is off: the project is not in a git repository');
    const want = paths ? new Set(paths.map((p) => resolve(p))) : undefined;
    const conflicts: string[] = [];
    for (const row of rows) {
      if (want && !want.has(row.path)) continue;
      if (row.afterHash === undefined) continue; // its edit never finished: nothing to put back
      if (!force && ((await hashOf(row.path)) !== row.afterHash || row.uncertain)) {
        conflicts.push(row.path);
        continue;
      }
      const r = await this.ensureSnapshot(row);
      if (!this.canRestore(r)) {
        conflicts.push(r.path);
        continue;
      }
      if (!(await this.inside({ id: sessionId, projectPath: project }, r.path))) {
        conflicts.push(r.path);
        continue;
      } // moved outside the project: never write there
      if (r.existed && r.snapshot) {
        await mkdir(dirname(r.path), { recursive: true });
        await copyFile(r.snapshot, r.path);
      } else await rm(r.path, { force: true });
      if (r.snapshot) await rm(r.snapshot, { force: true });
      this.store.deleteChange(sessionId, r.path);
    }
    return { conflicts };
  }
}
