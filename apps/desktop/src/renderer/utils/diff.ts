// Pure helpers for the changes panel (unit tested, no DOM).
export type DiffLineKind = 'add' | 'del' | 'hunk' | 'ctx';
export interface DiffLine {
  kind: DiffLineKind;
  text: string;
}

/** Splits a unified diff into typed lines. File headers (---/+++ and "diff"/"index" lines) are dropped. */
export function parseDiff(diff: string): DiffLine[] {
  const out: DiffLine[] = [];
  for (const raw of diff.split('\n')) {
    if (
      raw === '' ||
      raw.startsWith('--- ') ||
      raw.startsWith('+++ ') ||
      raw.startsWith('diff ') ||
      raw.startsWith('index ')
    )
      continue;
    if (raw.startsWith('@@')) out.push({ kind: 'hunk', text: raw });
    else if (raw.startsWith('+')) out.push({ kind: 'add', text: raw.slice(1) });
    else if (raw.startsWith('-')) out.push({ kind: 'del', text: raw.slice(1) });
    else if (raw.startsWith('\\'))
      continue; // "\ No newline at end of file"
    else out.push({ kind: 'ctx', text: raw.startsWith(' ') ? raw.slice(1) : raw });
  }
  return out;
}

/** What a revert does, from the agent's point of view: lines the agent added disappear, lines it removed come back. */
export function diffStats(diff: string): { add: number; del: number } {
  let add = 0,
    del = 0;
  for (const l of parseDiff(diff)) {
    if (l.kind === 'add') add++;
    else if (l.kind === 'del') del++;
  }
  return { add, del };
}

/** Shortens an absolute path to `…/last/two` for a row, keeping the full path for the tooltip. */
export function shortPath(p: string): string {
  const parts = p.split('/').filter(Boolean);
  return parts.length <= 3 ? p : `…/${parts.slice(-3).join('/')}`;
}
