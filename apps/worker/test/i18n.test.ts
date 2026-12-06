import { describe, expect, it } from 'vitest';
import { translator } from '../src/i18n.js';

describe('translator', () => {
  it('translates keys across uz, en, and ru locales', () => {
    expect(translator('en')('plan')).toBe('Plan:');
    expect(translator('uz')('plan')).toBe('Reja:');
    expect(translator('ru')('plan')).toBe('План:');
  });

  it('interpolates named placeholders and replaces missing values with empty string', () => {
    const tEn = translator('en');
    const tUz = translator('uz');
    expect(tEn('claim', { titles: 'Task A, Task B' })).toBe("I'll take: Task A, Task B.");
    expect(tUz('after', { titles: 'T1' })).toBe('T1 dan keyin');
    expect(tEn('reason.blocked', {})).toBe('');
  });

  it('returns the raw key when missing from all locales', () => {
    expect(translator('uz')('nonexistent.key')).toBe('nonexistent.key');
    expect(translator('ru')('unknown_{x}', { x: 'ignored' })).toBe('unknown_ignored');
    expect(translator('ru')('unknown_{x}', {})).toBe('unknown_');
  });
});
