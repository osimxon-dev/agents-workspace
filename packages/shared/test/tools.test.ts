import { describe, expect, it } from 'vitest';
import { MAX_FILE_BYTES, projectPath, toolInputs, toolResult } from '../src/tools.js';

describe('projectPath boundaries', () => {
  it('accepts boundary length 1024 and rejects empty or 1025 chars', () => {
    expect(projectPath.safeParse('').success).toBe(false);
    expect(projectPath.safeParse('a').success).toBe(true);
    expect(projectPath.safeParse('a'.repeat(1024)).success).toBe(true);
    expect(projectPath.safeParse('a'.repeat(1025)).success).toBe(false);
  });

  it.each([
    '/',
    '\\file.ts',
    'D:\\secret',
    'c:/windows',
    '..',
    'src/..',
    'a\\..\\b',
    '.git',
    'sub/.git',
    'sub\\.GIT\\HEAD',
    'file\0name.ts',
  ])('rejects unsafe path %j', (p) => {
    expect(projectPath.safeParse(p).success).toBe(false);
  });

  it('allows benign dot-containing names', () => {
    expect(projectPath.safeParse('.env.example').success).toBe(true);
    expect(projectPath.safeParse('.github/workflows/ci.yml').success).toBe(true);
    expect(projectPath.safeParse('foo..bar/baz.ts').success).toBe(true);
  });
});

describe('toolInputs schemas', () => {
  it('validates list_files, read_file, and delete_file strictly', () => {
    expect(toolInputs.list_files.safeParse({}).success).toBe(true);
    expect(toolInputs.list_files.safeParse({ path: 'src' }).success).toBe(true);
    expect(toolInputs.list_files.safeParse({ extra: 1 }).success).toBe(false);

    expect(toolInputs.read_file.safeParse({ path: 'README.md' }).success).toBe(true);
    expect(toolInputs.read_file.safeParse({}).success).toBe(false);

    expect(toolInputs.delete_file.safeParse({ path: 'tmp.txt' }).success).toBe(true);
    expect(toolInputs.delete_file.safeParse({ path: '../tmp.txt' }).success).toBe(false);
  });

  it('enforces search_files query min/max boundaries', () => {
    expect(toolInputs.search_files.safeParse({ query: '' }).success).toBe(false);
    expect(toolInputs.search_files.safeParse({ query: 'x' }).success).toBe(true);
    expect(toolInputs.search_files.safeParse({ query: 'q'.repeat(200), path: 'src' }).success).toBe(true);
    expect(toolInputs.search_files.safeParse({ query: 'q'.repeat(201) }).success).toBe(false);
  });

  it('enforces MAX_FILE_BYTES on write_file and edit_file', () => {
    expect(MAX_FILE_BYTES).toBe(1_000_000);
    expect(toolInputs.write_file.safeParse({ path: 'a.txt', content: '' }).success).toBe(true);
    expect(toolInputs.write_file.safeParse({ path: 'a.txt', content: 'x'.repeat(MAX_FILE_BYTES) }).success).toBe(true);
    expect(toolInputs.write_file.safeParse({ path: 'a.txt', content: 'x'.repeat(MAX_FILE_BYTES + 1) }).success).toBe(
      false,
    );

    expect(toolInputs.edit_file.safeParse({ path: 'a.txt', oldText: '', newText: 'b' }).success).toBe(false);
    expect(toolInputs.edit_file.safeParse({ path: 'a.txt', oldText: 'a', newText: '' }).success).toBe(true);
    expect(
      toolInputs.edit_file.safeParse({ path: 'a.txt', oldText: 'a', newText: 'x'.repeat(MAX_FILE_BYTES + 1) }).success,
    ).toBe(false);
  });

  it('enforces run_command command length and timeoutMs bounds', () => {
    expect(toolInputs.run_command.safeParse({ command: '' }).success).toBe(false);
    expect(toolInputs.run_command.safeParse({ command: 'c'.repeat(4000) }).success).toBe(true);
    expect(toolInputs.run_command.safeParse({ command: 'c'.repeat(4001) }).success).toBe(false);
    expect(toolInputs.run_command.safeParse({ command: 'ls', timeoutMs: 1 }).success).toBe(true);
    expect(toolInputs.run_command.safeParse({ command: 'ls', timeoutMs: 600_000 }).success).toBe(true);
    expect(toolInputs.run_command.safeParse({ command: 'ls', timeoutMs: 0 }).success).toBe(false);
    expect(toolInputs.run_command.safeParse({ command: 'ls', timeoutMs: 600_001 }).success).toBe(false);
    expect(toolInputs.run_command.safeParse({ command: 'ls', timeoutMs: 100.5 }).success).toBe(false);
  });
});

describe('toolResult schema', () => {
  it('accepts ok and error variants and rejects unknown error codes', () => {
    expect(toolResult.safeParse({ ok: true, content: 'done' }).success).toBe(true);
    for (const err of [
      'invalid_input',
      'outside_project',
      'not_found',
      'too_large',
      'secret_file',
      'locked',
      'denied',
      'timeout',
      'failed',
    ]) {
      expect(toolResult.safeParse({ ok: false, content: 'err', error: err }).success, err).toBe(true);
    }
    expect(toolResult.safeParse({ ok: false, content: 'err', error: 'unknown_err' }).success).toBe(false);
  });
});
