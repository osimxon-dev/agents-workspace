// Error log: what must never be written in plain text, line limits, rotation and file mode.
// Every log file lives in a temp folder.
import { mkdtemp, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createLogger, redact } from '../src/main/log.js';

const HOOK_TOKEN = Array.from({ length: 48 }, (_, i) => '0123456789abcdef'[i % 16]).join('');

describe('redact: secrets', () => {
  it('the hook token header as our own hook-header file writes it', () => {
    expect(redact(`x-agentlounge-token: ${HOOK_TOKEN}`)).toBe('x-agentlounge-token: [hidden]');
    expect(redact(`curl failed ${HOOK_TOKEN}`)).toBe('curl failed [hex]');
    expect(redact(`curl failed ${HOOK_TOKEN}`)).not.toContain(HOOK_TOKEN.slice(0, 12));
  });

  it('key=value, key: value and JSON forms, any case', () => {
    expect(redact('{"token":"abcdef123"}')).toBe('{"token":"[hidden]"}');
    expect(redact("api-key = 'q1w2e3'")).toBe("api-key = '[hidden]'");
    expect(redact('PASSWORD: hunter2!')).toBe('PASSWORD: [hidden]');
    expect(redact('passwd=x secret=y')).toBe('passwd=[hidden] secret=[hidden]');
    expect(redact('Token=short')).toBe('Token=[hidden]');
  });

  it('Anthropic keys and Bearer/Basic credentials', () => {
    expect(redact('key sk-ant-api03-ABCDEFGHIJ used')).toBe('key [key] used');
    expect(redact('Bearer eyJhbGciOiJIUzI1NiJ9.e30.abc')).toBe('Bearer [token]');
    expect(redact('basic dXNlcjpwYXNzd29yZA==')).toBe('basic [token]');
    expect(redact('Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.e30.abc')).not.toContain('eyJ');
  });

  it('long opaque strings and e-mail addresses', () => {
    // built at run time so secret scanners do not read a token-shaped literal in the source
    const opaque = ['gh', 'p_', 'A'.repeat(20), 'b'.repeat(16)].join('');
    expect(redact(opaque)).toBe('[long]');
    expect(redact('mail me: a.b+c@mail.example.org')).toBe('mail me: [email]');
    expect(redact('https://user:pa55word@host.example/x')).not.toContain('pa55word');
  });

  it('short hex and ordinary words stay readable', () => {
    expect(redact('pty exited with code 137 after 0x1f')).toBe('pty exited with code 137 after 0x1f');
    expect(redact('abc123 deadbeef')).toBe('abc123 deadbeef');
  });

  it('environment-style names (PREFIX_API_KEY=, PREFIX_TOKEN=) are masked', () => {
    expect(redact('ANTHROPIC_API_KEY=abc123xyz')).toBe('ANTHROPIC_API_KEY=[hidden]');
    expect(redact('GITHUB_TOKEN=ghp_short1')).toBe('GITHUB_TOKEN=[hidden]');
    expect(redact('DB_PASSWORD=hunter2')).toBe('DB_PASSWORD=[hidden]');
    expect(redact('api_key=abc')).toBe('api_key=[hidden]');
    expect(redact('export MY_SECRET=x1 OTHER_PASSWD: y2')).toBe('export MY_SECRET=[hidden] OTHER_PASSWD: [hidden]');
  });

  it('ordinary words that only contain a key name stay readable', () => {
    for (const line of [
      'secretary=Anna',
      'tokenizer=bpe',
      'tokens=1200',
      'passwords: 3 rules',
      'mytoken=abc',
      'the secretary: on leave',
    ])
      expect(redact(line), line).toBe(line);
  });

  it('a quoted value with a space is masked whole', () => {
    expect(redact('"api_key": "abc def"')).toBe('"api_key": "[hidden]"');
    expect(redact("password = 'two words' next")).toBe("password = '[hidden]' next");
    expect(redact('{"token":"a b","x":1}')).toBe('{"token":"[hidden]","x":1}');
  });
});

describe('redact: paths and length', () => {
  it('the home folder becomes ~ everywhere in the line', () => {
    const home = homedir();
    expect(redact(`${home}/a and ${home}/b`)).toBe('~/a and ~/b');
  });

  it('cuts at 400 characters after masking, so a mask is never cut in half by an earlier limit', () => {
    const out = redact(`${'x '.repeat(300)}`);
    expect(out).toHaveLength(400);
    const secret = `${'y '.repeat(190)}token=abc`;
    expect(redact(secret)).toContain('token=[hidden]');
  });
});

describe('createLogger', () => {
  const tmp = async (): Promise<string> => mkdtemp(join(tmpdir(), 'agentlounge-log-'));

  it('one JSON line per call with ts, level, area and msg; area is cut to 40 characters and masked', async () => {
    const file = join(await tmp(), 'logs', 'agentlounge.log');
    const log = createLogger(file, () => 'T');
    log.info('ab '.repeat(20), 'one');
    log.warn('token=abc', 'two');
    log.error('x', `sk-ant-api03-ABCDEFGHIJ in ${homedir()}/p`);
    const lines = (await readFile(file, 'utf8'))
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l) as Record<string, string>);
    expect(lines).toEqual([
      { ts: 'T', level: 'info', area: 'ab '.repeat(20).slice(0, 40), msg: 'one' },
      { ts: 'T', level: 'warn', area: 'token=[hidden]', msg: 'two' },
      { ts: 'T', level: 'error', area: 'x', msg: '[key] in ~/p' },
    ]);
  });

  it('a newline in a message cannot start a forged log line', async () => {
    const file = join(await tmp(), 'agentlounge.log');
    createLogger(file, () => 'T').error('a', 'x\n{"ts":"T","level":"info","area":"fake","msg":"y"}');
    const lines = (await readFile(file, 'utf8')).trim().split('\n');
    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0]!).level).toBe('error');
  });

  it('the file is created 0600 (owner only)', async () => {
    const file = join(await tmp(), 'agentlounge.log');
    createLogger(file).info('a', 'b');
    expect((await stat(file)).mode & 0o777).toBe(0o600);
  });

  it('rotation: a file over 1 MB moves to .1 (replacing the old .1) and a fresh file starts', async () => {
    const dir = await tmp();
    const file = join(dir, 'agentlounge.log');
    await writeFile(`${file}.1`, 'old rotated\n');
    await writeFile(file, 'z'.repeat(1_000_001));
    createLogger(file, () => 'T').info('a', 'after');
    expect((await readFile(`${file}.1`, 'utf8')).length).toBe(1_000_001);
    expect((await readFile(file, 'utf8')).trim()).toBe('{"ts":"T","level":"info","area":"a","msg":"after"}');
  });

  it('a file of exactly 1 MB is not rotated yet', async () => {
    const file = join(await tmp(), 'agentlounge.log');
    await writeFile(file, 'z'.repeat(1_000_000));
    createLogger(file, () => 'T').info('a', 'b');
    expect(existsSync(`${file}.1`)).toBe(false);
  });

  it('when the log path is a folder, every call is swallowed', async () => {
    const dir = await tmp();
    const log = createLogger(dir);
    await writeFile(join(dir, 'keep.txt'), 'x');
    expect(() => {
      log.info('a', 'b');
      log.error('a', 'b');
    }).not.toThrow();
    // the folder is still a folder with exactly what it had; nothing was written next to it
    expect((await stat(dir)).isDirectory()).toBe(true);
    expect(await readdir(dir)).toEqual(['keep.txt']);
    expect(existsSync(`${dir}.1`)).toBe(false);
    expect(log.file).toBe(dir);
  });
});
