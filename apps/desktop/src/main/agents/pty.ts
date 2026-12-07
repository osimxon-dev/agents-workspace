// The only file that touches node-pty. Everything else uses these interfaces so tests can inject a fake.
export interface PtyProc {
  readonly pid: number;
  write(data: string): void;
  resize(cols: number, rows: number): void;
  kill(): void;
  onData(cb: (data: string) => void): void;
  onExit(cb: (e: { exitCode: number; signal?: number }) => void): void;
}
export interface PtySpawnOptions {
  cwd: string;
  env: Record<string, string>;
  cols: number;
  rows: number;
}
export type SpawnPty = (file: string, args: string[], opts: PtySpawnOptions) => PtyProc;

/** node-pty is built for Electron's ABI (scripts/rebuild-pty.mjs), so it only loads inside Electron. */
export function nodePtySpawn(): SpawnPty {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const pty = require('node-pty') as typeof import('node-pty');
  return (file, args, opts) => {
    const p = pty.spawn(file, args, {
      name: 'xterm-256color',
      cols: opts.cols,
      rows: opts.rows,
      cwd: opts.cwd,
      env: opts.env,
    });
    return {
      pid: p.pid,
      write: (d) => p.write(d),
      resize: (c, r) => p.resize(c, r),
      kill: () => p.kill(),
      onData: (cb) => {
        p.onData(cb);
      },
      onExit: (cb) => {
        p.onExit((e) => cb(e));
      },
    };
  };
}
