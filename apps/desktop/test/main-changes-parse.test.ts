// parseStatus reads `git status --porcelain=v1 -z` output. It decides what a Bash command created, changed or deleted,
// and so what "revert" may delete: the NUL-separated format and its rename records are pinned here without running git.
import { describe, expect, it } from 'vitest';
import { BASH_TOOL, EDIT_TOOL_NAMES, MAX_BASH_FILES, parseStatus } from '../src/main/agents/changes.js';

const z = (...entries: string[]): Buffer => Buffer.from(entries.map((e) => `${e}\0`).join(''));

describe('parseStatus', () => {
  it('empty output is an empty map; a trailing NUL is ignored', () => {
    expect(parseStatus(Buffer.alloc(0)).size).toBe(0);
    expect(parseStatus(Buffer.from('\0')).size).toBe(0);
  });

  it('modified, added, deleted and untracked files keep their XY code', () => {
    const m = parseStatus(z(' M a.txt', 'M  b.txt', 'A  c.txt', ' D d.txt', '?? e.txt', 'MM f.txt'));
    expect(Object.fromEntries(m)).toEqual({
      'a.txt': ' M',
      'b.txt': 'M ',
      'c.txt': 'A ',
      'd.txt': ' D',
      'e.txt': '??',
      'f.txt': 'MM',
    });
  });

  it('names with spaces, quotes, newlines and non-ASCII come through as is (no shell quoting in -z)', () => {
    const names = ['with space.txt', 'q"uote\'s.txt', 'new\nline.txt', 'ўзбек.md', 'файл.ts'];
    const m = parseStatus(z(...names.map((n) => ` M ${n}`)));
    expect([...m.keys()]).toEqual(names);
  });

  it('a staged rename gives the new path R and marks the old path deleted', () => {
    const m = parseStatus(z('R  new.txt', 'old.txt', ' M other.txt'));
    expect(Object.fromEntries(m)).toEqual({ 'new.txt': 'R ', 'old.txt': 'D ', 'other.txt': ' M' });
  });

  it('a rename whose old path was already listed keeps that entry', () => {
    const m = parseStatus(z(' M old.txt', 'R  new.txt', 'old.txt'));
    expect(m.get('old.txt')).toBe(' M');
  });

  it('a copy (C) consumes its source record but does not mark the source deleted', () => {
    const m = parseStatus(z('C  copy.txt', 'src.txt', ' M x.txt'));
    expect(Object.fromEntries(m)).toEqual({ 'copy.txt': 'C ', 'x.txt': ' M' });
  });

  it('`git rm --cached`: deleted and untracked for one path stays deleted (the file existed, so it is not new)', () => {
    expect(parseStatus(z('D  k.txt', '?? k.txt')).get('k.txt')).toBe('D ');
    // the other order is a different case: a later code replaces an earlier one
    expect(parseStatus(z('?? k.txt', 'D  k.txt')).get('k.txt')).toBe('D ');
  });

  it('entries shorter than "XY p" are skipped instead of producing an empty path', () => {
    const m = parseStatus(z('M', ' M', ' M ', ' M a'));
    expect([...m.keys()]).toEqual(['a']);
  });

  it('a rename record cut off at the end (no source) does not throw', () => {
    const m = parseStatus(Buffer.from('R  new.txt\0'));
    expect(Object.fromEntries(m)).toEqual({ 'new.txt': 'R ' });
  });
});

describe('tracked tool names and limits', () => {
  it('editing tools and Bash are the tools that change files; the Bash file cap is set', () => {
    expect([...EDIT_TOOL_NAMES].sort()).toEqual(['Edit', 'MultiEdit', 'NotebookEdit', 'Write']);
    expect(BASH_TOOL).toBe('Bash');
    expect(EDIT_TOOL_NAMES.has('Bash')).toBe(false);
    expect(MAX_BASH_FILES).toBe(200);
  });
});
