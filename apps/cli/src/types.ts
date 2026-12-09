export interface Worker {
  id: string;
  name: string;
  role: string;
  status: string;
  projectPath: string;
  isCoordinator: boolean;
  startedAt: string;
}

export interface StatusInfo {
  apiVersion: number;
  version: string;
  pid: number;
  uptimeSeconds: number;
  workers: { total: number; running: number; byStatus: Record<string, number> };
  pendingPermissions: number;
}

/** Everything the commands touch outside their own code, so tests can swap it. */
export interface Env {
  env: Record<string, string | undefined>;
  platform: NodeJS.Platform;
  home: string;
  cwd: string;
  out: (line: string) => void;
  err: (line: string) => void;
  isAlive: (pid: number) => boolean;
  exists: (path: string) => boolean;
  listDir: (path: string) => string[];
  /** Starts a program detached from this terminal and returns its pid. */
  launch: (command: string, args: string[]) => number | undefined;
}
