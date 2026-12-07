import type { PtyProc, PtySpawnOptions, SpawnPty } from '../src/main/agents/pty.js';

export class FakePty implements PtyProc {
  readonly pid = 4242;
  written: string[] = [];
  size = { cols: 0, rows: 0 };
  killed = false;
  private data: ((d: string) => void)[] = [];
  private exit: ((e: { exitCode: number }) => void)[] = [];
  constructor(
    readonly file: string,
    readonly args: string[],
    readonly opts: PtySpawnOptions,
  ) {
    this.size = { cols: opts.cols, rows: opts.rows };
  }
  write(d: string): void {
    this.written.push(d);
  }
  resize(cols: number, rows: number): void {
    this.size = { cols, rows };
  }
  kill(): void {
    this.killed = true;
    queueMicrotask(() => this.close(129));
  }
  onData(cb: (d: string) => void): void {
    this.data.push(cb);
  }
  onExit(cb: (e: { exitCode: number }) => void): void {
    this.exit.push(cb);
  }
  emitData(d: string): void {
    this.data.forEach((f) => f(d));
  }
  close(code = 0): void {
    this.exit.forEach((f) => f({ exitCode: code }));
  }
}

export function fakeSpawner(): { spawn: SpawnPty; ptys: FakePty[] } {
  const ptys: FakePty[] = [];
  return {
    ptys,
    spawn: (file, args, opts) => {
      const p = new FakePty(file, args, opts);
      ptys.push(p);
      return p;
    },
  };
}
