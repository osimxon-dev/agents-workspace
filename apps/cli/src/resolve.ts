import { CliError, EXIT } from './errors.js';
import type { Worker } from './types.js';

const label = (w: Worker): string => `${w.id.slice(0, 8)} (${w.name})`;

/** A worker by full id, id prefix (4+ characters) or exact name (any case). Exit 4 when there is none or several. */
export function resolveWorker(query: string, workers: Worker[]): Worker {
  const q = query.trim().toLowerCase();
  const exact = workers.filter((w) => w.id.toLowerCase() === q);
  const byPrefix = q.length >= 4 ? workers.filter((w) => w.id.toLowerCase().startsWith(q)) : [];
  const byName = workers.filter((w) => w.name.toLowerCase() === q);
  const found = exact.length ? exact : byPrefix.length ? byPrefix : byName;
  if (found.length === 1 && found[0]) return found[0];
  if (found.length === 0) throw new CliError(EXIT.notFound, `no worker "${query}". See: agentlounge list`);
  throw new CliError(
    EXIT.notFound,
    `"${query}" matches ${found.length} workers: ${found.map(label).join(', ')}. Use the id.`,
  );
}
