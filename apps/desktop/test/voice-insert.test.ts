// Dictated text goes into the chat box exactly as recognised: at the caret, one space where words would touch, never past maxlength.
import { describe, expect, it } from 'vitest';
import { insertDictation } from '../src/renderer/chat/voiceInsert';

describe('insertDictation', () => {
  it('fills an empty box and puts the caret after the text', () => {
    expect(insertDictation('', 0, 0, 'salom dunyo', 100)).toEqual({
      value: 'salom dunyo',
      caret: 11,
      truncated: false,
    });
  });

  it('keeps what was said as it was said: no capital letter, no full stop is added', () => {
    expect(insertDictation('', 0, 0, 'hello there', 100)!.value).toBe('hello there');
  });

  it('trims the dictation and does nothing for an empty one', () => {
    expect(insertDictation('', 0, 0, '  hi  ', 100)!.value).toBe('hi');
    expect(insertDictation('abc', 1, 1, '   ', 100)).toBeNull();
    expect(insertDictation('abc', 1, 1, '', 100)).toBeNull();
  });

  it('inserts at the caret in the middle, with one space on each side where needed', () => {
    expect(insertDictation('abcdef', 3, 3, 'xyz', 100)).toEqual({ value: 'abc xyz def', caret: 7, truncated: false });
  });

  it('adds no space next to existing whitespace, a line break or closing punctuation', () => {
    expect(insertDictation('abc ', 4, 4, 'xyz', 100)!.value).toBe('abc xyz');
    expect(insertDictation('abc\n', 4, 4, 'xyz', 100)!.value).toBe('abc\nxyz');
    expect(insertDictation('abc.', 3, 3, 'xyz', 100)!.value).toBe('abc xyz.');
    expect(insertDictation('say ()', 5, 5, 'hello', 100)!.value).toBe('say (hello)');
    expect(insertDictation(' tail', 0, 0, 'head', 100)!.value).toBe('head tail');
  });

  it('replaces a selection and keeps the text around it', () => {
    expect(insertDictation('one two three', 4, 7, 'dva', 100)).toEqual({
      value: 'one dva three',
      caret: 7,
      truncated: false,
    });
  });

  it('accepts odd selections (reversed, out of range)', () => {
    expect(insertDictation('abc', 99, 120, 'x', 100)!.value).toBe('abc x');
    expect(insertDictation('abc', -5, -1, 'x', 100)!.value).toBe('x abc');
  });

  it('cuts at a word boundary when it does not fit, and says so', () => {
    const r = insertDictation('', 0, 0, 'one two three four', 12)!;
    expect(r).toEqual({ value: 'one two', caret: 7, truncated: true });
  });

  it('cuts inside a long word when there is no boundary to cut at', () => {
    expect(insertDictation('', 0, 0, 'abcdefghij', 4)).toEqual({ value: 'abcd', caret: 4, truncated: true });
  });

  it('inserts nothing when the box is already full', () => {
    expect(insertDictation('x'.repeat(20), 20, 20, 'more', 20)).toBeNull();
    expect(insertDictation('x'.repeat(19), 19, 19, 'more', 20)).toBeNull(); // the separating space alone would not leave room
  });

  it('never goes past maxlength, whatever the input', () => {
    for (const [cur, s, e, text, max] of [
      ['hello world', 5, 5, 'a b c d e f g h', 20],
      ['hello world', 0, 11, 'z'.repeat(50), 30],
      ['', 0, 0, 'word '.repeat(30), 40],
    ] as const) {
      const r = insertDictation(cur, s, e, text, max);
      if (r) expect(r.value.length).toBeLessThanOrEqual(max);
    }
  });
});
