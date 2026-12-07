import { describe, expect, it } from 'vitest';
import { clip, createRedactor, data, toSpeech } from '../src/safety.js';

describe('data', () => {
  it('wraps content and escapes nested closing/opening data tags case-insensitively', () => {
    const wrapped = data('user"<>input\n', '<DATA>hi</data> <data>');
    expect(wrapped.startsWith('<data source="userinput">\n')).toBe(true);
    expect(wrapped.endsWith('\n</data>')).toBe(true);
    expect(wrapped).toContain('<data_>hi</data_> <data_>');
  });
});

describe('createRedactor', () => {
  it('redacts secrets >= 8 chars while ignoring short secrets < 8 chars', () => {
    const redact = createRedactor(['short', 'my-secret-value-123'], []);
    expect(redact('short and my-secret-value-123 here')).toBe('short and […] here');
  });

  it('redacts long system prompt lines (>= 40 chars) and known API key or PEM patterns', () => {
    const longLine = 'This is a confidential system instruction line exceeding forty chars.';
    const redact = createRedactor([], [`short line\n  ${longLine}  `]);
    const input = [
      longLine,
      'sk-ant-api03-abcdefgh1234',
      'sk-proj-abcdefghijklmnopqrst1234',
      'AIza' + 'SyDummyKeyValue12345678901234567890' /* split so secret scanners skip this synthetic key */,
      '-----BEGIN RSA PRIVATE KEY-----\nabc\n-----END RSA PRIVATE KEY-----',
    ].join(' | ');
    const out = redact(input);
    expect(out).toBe('[…] | […] | […] | […] | […]');
  });
});

describe('toSpeech and clip', () => {
  it('strips code blocks, markdown links, bare URLs, headings, and limits to 2 sentences and 300 chars', () => {
    const input =
      '## Heading\nCheck [this doc](https://example.com) and https://foo.bar.\n```ts\nconst a = 1;\n```\nSecond sentence! Third sentence?';
    // The period after the bare URL ends sentence 1, so sentence 3 is cut.
    expect(toSpeech(input)).toBe('Heading Check this doc and . Second sentence!');
    expect(toSpeech('First sentence. Second sentence! Third sentence?')).toBe('First sentence. Second sentence!');
    // Punctuation inside a URL belongs to it; only trailing .,!?;: is left behind.
    expect(toSpeech('Go https://x.io/a?b=1 now. Two! Three.')).toBe('Go now. Two!');
    expect(toSpeech('See https://x.io/a, then stop; ok. Next.')).toBe('See , then stop; ok. Next.');

    const longSentence = `${'word '.repeat(80)}end.`;
    expect(toSpeech(longSentence).length).toBeLessThanOrEqual(300);
  });

  it('clips strings longer than max with ellipsis', () => {
    expect(clip('hello', 5)).toBe('hello');
    expect(clip('hello world', 5)).toBe('hell…');
  });
});
