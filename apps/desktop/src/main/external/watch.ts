// Keeps the list of terminal sessions current: a scan every 10 s, and a sooner one (after a short pause) when the
// projects folder itself changes. No tight polling: one timer, scans never overlap, and nothing is sent unless the list changed.
import { watch as fsWatch } from 'node:fs';
import type { GuestSession } from '@agentlounge/shared';
import { scanExternalSessions } from './scan.js';

export const REFRESH_MS = 10_000;
export const WATCH_DEBOUNCE_MS = 1000;

type Closer = { close(): void };

export interface ExternalSessionsOptions {
  root: string;
  isOwn: (id: string) => boolean;
  /** Called with the full list, only when it differs from the last one sent. */
  onChange: (guests: GuestSession[]) => void;
  now?: () => number;
  intervalMs?: number;
  activeMs?: number;
  max?: number;
  /** Non-recursive watch of the projects folder (new project folders). `null` = timer only (tests). */
  watch?: ((dir: string, onEvent: () => void) => Closer) | null;
  scan?: typeof scanExternalSessions;
}

const defaultWatch = (dir: string, onEvent: () => void): Closer => {
  const w = fsWatch(dir, { persistent: false }, onEvent);
  w.on('error', () => w.close());
  return w;
};

export class ExternalSessions {
  private list: GuestSession[] = [];
  private key = '[]';
  private readonly cwdCache = new Map<string, string>();
  private timer: NodeJS.Timeout | undefined;
  private soon: NodeJS.Timeout | undefined;
  private watcher: Closer | null = null;
  private running: Promise<void> | null = null;
  private again = false;
  private disposed = false;

  constructor(private readonly o: ExternalSessionsOptions) {}

  /** The last list found (empty before the first scan). */
  current(): GuestSession[] {
    return this.list;
  }

  /** First scan now, then every `intervalMs`. */
  async start(): Promise<void> {
    if (this.timer || this.disposed) return;
    this.timer = setInterval(() => void this.refresh(), this.o.intervalMs ?? REFRESH_MS);
    this.timer.unref?.();
    await this.refresh();
  }

  /** Scans now. A call while a scan runs makes one more scan after it, never two at once. */
  refresh(): Promise<void> {
    if (this.disposed) return Promise.resolve();
    if (this.running) {
      this.again = true;
      return this.running;
    }
    this.running = this.scanOnce().finally(() => {
      this.running = null;
      if (this.again && !this.disposed) {
        this.again = false;
        void this.refresh();
      }
    });
    return this.running;
  }

  dispose(): void {
    this.disposed = true;
    clearInterval(this.timer);
    clearTimeout(this.soon);
    this.watcher?.close();
    this.watcher = null;
  }

  private async scanOnce(): Promise<void> {
    this.attachWatch();
    let next: GuestSession[];
    try {
      next = await (this.o.scan ?? scanExternalSessions)({
        root: this.o.root,
        now: (this.o.now ?? Date.now)(),
        isOwn: this.o.isOwn,
        cwdCache: this.cwdCache,
        ...(this.o.activeMs !== undefined ? { activeMs: this.o.activeMs } : {}),
        ...(this.o.max !== undefined ? { max: this.o.max } : {}),
      });
    } catch {
      return; // the scan itself never throws; this only guards an injected one
    }
    if (this.disposed) return;
    const ids = new Set(next.map((g) => g.id));
    for (const id of this.cwdCache.keys()) if (!ids.has(id)) this.cwdCache.delete(id);
    const key = JSON.stringify(next);
    if (key === this.key) return;
    this.key = key;
    this.list = next;
    this.o.onChange(next);
  }

  /** The folder may not exist yet (Claude never ran): try again on every scan until it does. */
  private attachWatch(): void {
    if (this.watcher || this.o.watch === null || this.disposed) return;
    try {
      this.watcher = (this.o.watch ?? defaultWatch)(this.o.root, () => {
        clearTimeout(this.soon);
        this.soon = setTimeout(() => void this.refresh(), WATCH_DEBOUNCE_MS);
        this.soon.unref?.();
      });
    } catch {
      this.watcher = null;
    }
  }
}
