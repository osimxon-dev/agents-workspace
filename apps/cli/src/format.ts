import type { Worker } from './types.js';

/** `/home/user/x` as `~/x`, for display only. */
export function shortPath(p: string, home: string): string {
  return home && (p === home || p.startsWith(`${home}/`) || p.startsWith(`${home}\\`)) ? `~${p.slice(home.length)}` : p;
}

export function workersTable(workers: Worker[], home: string): string[] {
  const rows = workers.map((w) => [w.id.slice(0, 8), w.name, w.role, w.status, shortPath(w.projectPath, home)]);
  const all = [['ID', 'NAME', 'ROLE', 'STATUS', 'FOLDER'], ...rows];
  const widths = [0, 1, 2, 3].map((i) => Math.max(...all.map((r) => (r[i] ?? '').length)));
  return all.map((r) =>
    r
      .map((c, i) => (i < 4 ? c.padEnd((widths[i] ?? 0) + 2) : c))
      .join('')
      .trimEnd(),
  );
}

export function uptime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const h = Math.floor(m / 60);
  if (h > 0) return `${h}h ${m % 60}m`;
  if (m > 0) return `${m}m`;
  return `${seconds}s`;
}
