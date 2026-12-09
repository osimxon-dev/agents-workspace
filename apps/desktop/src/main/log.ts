// Error log for bug reports: one JSON line per event in <userData>/logs/agentlounge.log.
// It only ever receives short strings written by our own code (area + message). It never gets chat text, file contents,
// tool inputs, terminal output or environment values, and everything is passed through `redact` anyway as a second guard.
import { appendFileSync, mkdirSync, renameSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname } from 'node:path';

export type Level = 'info' | 'warn' | 'error';
export interface Logger {
  readonly file: string;
  info(area: string, msg: string): void;
  warn(area: string, msg: string): void;
  error(area: string, msg: string): void;
}

const MAX_LINE = 400;
const MAX_FILE = 1_000_000;

// A secret-looking key followed by `=` or `:` and its value.
// The key may follow `_` (ANTHROPIC_API_KEY, GITHUB_TOKEN, DB_PASSWORD): `\b` would not match there, because `_` is a word
// character. A letter or digit before it still blocks the match, and the separator must follow right after the key, so
// words like "mytoken", "secretary" or "tokenizer" stay readable.
// A quoted value is hidden up to its closing quote, spaces included; an unquoted one up to the first space or separator.
const SECRET_KEY_VALUE =
  /(?<![A-Za-z0-9])(api[_-]?key|token|secret|password|passwd|authorization|x-agentlounge-token)(["']?\s*[:=]\s*)(?:"([^"\n]*)"|'([^'\n]*)'|(["']?)[^\s"',;]+)/gi;

/** Masks things that must not end up in a log someone may attach to a bug report. */
export function redact(input: string): string {
  let s = input;
  const home = homedir();
  if (home && home.length > 1) s = s.split(home).join('~');
  return s
    .replace(/\bsk-[A-Za-z0-9_-]{8,}/g, '[key]')
    .replace(/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{8,}/gi, '$1 [token]')
    .replace(SECRET_KEY_VALUE, (_m, key: string, sep: string, dq?: string, sq?: string, q?: string) => {
      if (dq !== undefined) return `${key}${sep}"[hidden]"`;
      if (sq !== undefined) return `${key}${sep}'[hidden]'`;
      return `${key}${sep}${q ?? ''}[hidden]`;
    })
    .replace(/\b[A-Fa-f0-9]{32,}\b/g, '[hex]')
    .replace(/\b[A-Za-z0-9_-]{40,}\b/g, '[long]')
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[email]')
    .slice(0, MAX_LINE);
}

export function createLogger(file: string, now: () => string = () => new Date().toISOString()): Logger {
  try {
    mkdirSync(dirname(file), { recursive: true });
  } catch {
    /* logging must never break the app */
  }
  const write = (level: Level, area: string, msg: string): void => {
    try {
      try {
        if (statSync(file).size > MAX_FILE) renameSync(file, `${file}.1`);
      } catch {
        /* no file yet */
      }
      appendFileSync(
        file,
        `${JSON.stringify({ ts: now(), level, area: redact(area).slice(0, 40), msg: redact(msg) })}\n`,
        { mode: 0o600 },
      );
    } catch {
      /* ignore */
    }
  };
  return {
    file,
    info: (a, m) => write('info', a, m),
    warn: (a, m) => write('warn', a, m),
    error: (a, m) => write('error', a, m),
  };
}
