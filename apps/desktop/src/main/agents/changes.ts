// What each worker changed with its editing tools, and putting it back.
// Before a worker's first edit of a file (PreToolUse) we keep a copy of the file as it was; after the edit (PostToolUse) we remember
// its hash. Revert restores the copy, but only if nobody touched the file after the worker (the hash still matches), so the user's
// own edits are never lost silently. Edits made through Bash are NOT seen: only Edit, Write, MultiEdit and NotebookEdit.
// Revert needs the project to be a git repository (a safety net the user can fall back on); without git the list is shown and revert is refused.
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, realpath, rm, stat } from 'node:fs/promises';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import type { SqliteStore, StoredChange } from '../store.js';

export const EDIT_TOOL_NAMES = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit']);
const MAX_COPY = 5 * 1024 * 1024;
const MAX_DIFF = 100_000;

export interface ChangeView {
  sessionId: string;
  path: string;
  kind: 'create' | 'edit';
  diff: string;
  revertible: boolean;
  conflict: boolean;
  note?: string;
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

const hashOf = async (path: string): Promise<string> => {
  try {
    return createHash('sha256')
      .update(await readFile(path))
      .digest('hex');
  } catch {
    return 'missing';
  }
};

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

export class ChangeTracker {
  private readonly gitCache = new Map<string, boolean>();
  constructor(
    private readonly store: SqliteStore,
    private readonly opts: {
      dir: string;
      sessionOf: (id: string) => Session | undefined;
      git?: GitCheck;
      now?: () => string;
    },
  ) {}

  private now(): string {
    return this.opts.now?.() ?? new Date().toISOString();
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

  /** PreToolUse: keep the "before" copy the first time this worker touches the file. Must finish before the hook replies. */
  async before(sessionId: string, tool: string | undefined, input: Record<string, unknown> | undefined): Promise<void> {
    const session = this.opts.sessionOf(sessionId);
    if (!session || !tool || !EDIT_TOOL_NAMES.has(tool)) return;
    const path = await this.inside(session, this.target(input));
    if (!path || this.store.getChange(sessionId, path)) return;
    let existed = false;
    let snapshot: string | undefined;
    try {
      const st = await stat(path);
      existed = st.isFile();
      if (existed && st.size <= MAX_COPY) {
        const dir = join(this.opts.dir, 'changes', sessionId);
        await mkdir(dir, { recursive: true, mode: 0o700 });
        snapshot = join(dir, createHash('sha1').update(path).digest('hex'));
        await copyFile(path, snapshot);
      }
    } catch {
      /* does not exist yet: the worker is creating it */
    }
    const at = this.now();
    this.store.saveChange({ sessionId, path, existed, ...(snapshot ? { snapshot } : {}), firstAt: at, lastAt: at });
  }

  /** PostToolUse: remember what the file looks like now. Returns what the UI should hear about, if this file is tracked. */
  async after(
    sessionId: string,
    tool: string | undefined,
    input: Record<string, unknown> | undefined,
  ): Promise<{ path: string; kind: 'create' | 'edit'; others: string[] } | undefined> {
    const session = this.opts.sessionOf(sessionId);
    if (!session || !tool || !EDIT_TOOL_NAMES.has(tool)) return undefined;
    const path = await this.inside(session, this.target(input));
    const row = path ? this.store.getChange(sessionId, path) : undefined;
    if (!path || !row) return undefined;
    this.store.saveChange({ ...row, afterHash: await hashOf(path), lastAt: this.now() });
    const others = this.store
      .changesOf()
      .filter((c) => c.path === path && c.sessionId !== sessionId)
      .map((c) => c.sessionId);
    return { path, kind: row.existed ? 'edit' : 'create', others };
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
      const view = await this.view(r, git);
      if (view) changes.push(view);
    }
    if (rows.length === 0)
      for (const s of this.store.activeSessions()) if (!sessionId || s.id === sessionId) projects.add(s.projectPath);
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

  /** Null when there is nothing to show (edit not finished, or the file is back to what it was). */
  private async view(r: StoredChange, git: boolean): Promise<ChangeView | null> {
    if (r.afterHash === undefined) return null;
    const nowHash = await hashOf(r.path);
    const beforeHash = r.snapshot ? await hashOf(r.snapshot) : r.existed ? undefined : 'missing';
    if (beforeHash !== undefined && beforeHash === nowHash) return null;
    const conflict = nowHash !== r.afterHash;
    const canRestore = r.existed ? !!r.snapshot : true;
    const note = !git
      ? 'Not a git repository: revert is off.'
      : !canRestore
        ? 'The original was too big to copy, so it cannot be restored.'
        : undefined;
    const diff =
      r.snapshot || !r.existed
        ? await gitDiff(r.snapshot ?? '/dev/null', nowHash === 'missing' ? '/dev/null' : r.path)
        : '';
    return {
      sessionId: r.sessionId,
      path: r.path,
      kind: r.existed ? 'edit' : 'create',
      diff,
      revertible: git && canRestore,
      conflict,
      ...(note ? { note } : {}),
    };
  }

  /** Puts the worker's files back. Files changed after the worker's last edit stay as they are and are returned, unless `force`. */
  async revert(sessionId: string, paths: string[] | undefined, force: boolean): Promise<{ conflicts: string[] }> {
    const rows = this.store.changesOf(sessionId);
    const project = this.projectOf(sessionId);
    if (!project) throw new ChangeError('not_found', `no such agent ${sessionId}`);
    if (!(await this.isGit(project)))
      throw new ChangeError('validation', 'revert is off: the project is not in a git repository');
    const want = paths ? new Set(paths.map((p) => resolve(p))) : undefined;
    const conflicts: string[] = [];
    for (const r of rows) {
      if (want && !want.has(r.path)) continue;
      if (r.afterHash === undefined) continue; // its edit never finished: nothing to put back
      if (!force && (await hashOf(r.path)) !== r.afterHash) {
        conflicts.push(r.path);
        continue;
      }
      if (r.existed && !r.snapshot) {
        conflicts.push(r.path);
        continue;
      }
      if (!(await this.inside({ id: sessionId, projectPath: project }, r.path))) {
        conflicts.push(r.path);
        continue;
      } // moved outside the project: never write there
      if (r.existed && r.snapshot) await copyFile(r.snapshot, r.path);
      else await rm(r.path, { force: true });
      if (r.snapshot) await rm(r.snapshot, { force: true });
      this.store.deleteChange(sessionId, r.path);
    }
    return { conflicts };
  }
}
