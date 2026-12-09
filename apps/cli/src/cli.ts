import { parseArgs } from 'node:util';
import { add, list, open, sendMessage, status } from './commands.js';
import { CliError, EXIT } from './errors.js';
import type { Env } from './types.js';

export const HELP = `agentlounge: control the AgentLounge desktop app from a terminal

Usage:
  agentlounge list [--json]                    workers and their status
  agentlounge add <folder> [--name <name>]     start a worker in a folder
  agentlounge send <worker> "<text>"           message a worker (id, id prefix or name)
  agentlounge status [--json]                  app version, worker counts, pending permissions
  agentlounge open                             start the app, or bring its window to the front

The app must be running (except for "open"). Permission requests are answered only in the app.
Exit codes: 0 ok, 1 error, 2 bad arguments, 3 app not running, 4 worker not found, 5 app refused.`;

/** Runs one command line and returns the exit code. Never throws. */
export async function main(argv: string[], e: Env, version: string): Promise<number> {
  try {
    const [cmd, ...rest] = argv;
    if (cmd === undefined || cmd === '--help' || cmd === '-h' || cmd === 'help') {
      e.out(HELP);
      return cmd === undefined ? EXIT.usage : EXIT.ok;
    }
    if (cmd === '--version' || cmd === '-v') {
      e.out(version);
      return EXIT.ok;
    }
    let parsed;
    try {
      parsed = parseArgs({
        args: rest,
        allowPositionals: true,
        strict: true,
        options: {
          json: { type: 'boolean' },
          name: { type: 'string' },
          help: { type: 'boolean', short: 'h' },
        },
      });
    } catch (err) {
      throw new CliError(EXIT.usage, `${err instanceof Error ? err.message : 'bad arguments'}\n\n${HELP}`);
    }
    const { values, positionals } = parsed;
    if (values.help) {
      e.out(HELP);
      return EXIT.ok;
    }
    const o = { json: values.json === true, ...(values.name !== undefined ? { name: values.name } : {}) };
    const only = (max: number, usage: string): void => {
      if (positionals.length > max) throw new CliError(EXIT.usage, `usage: ${usage}`);
    };
    const noFlags = (...bad: string[]): void => {
      for (const b of bad)
        if ((b === 'json' && values.json) || (b === 'name' && values.name !== undefined))
          throw new CliError(EXIT.usage, `--${b} does not apply to "${cmd}"`);
    };
    switch (cmd) {
      case 'list':
        only(0, 'agentlounge list [--json]');
        noFlags('name');
        await list(e, o);
        break;
      case 'add':
        only(1, 'agentlounge add <folder> [--name <name>]');
        noFlags('json');
        await add(e, positionals[0], o);
        break;
      case 'send':
        only(2, 'agentlounge send <worker> "<text>"');
        noFlags('json', 'name');
        await sendMessage(e, positionals[0], positionals[1]);
        break;
      case 'status':
        only(0, 'agentlounge status [--json]');
        noFlags('name');
        await status(e, o);
        break;
      case 'open':
        only(0, 'agentlounge open');
        noFlags('json', 'name');
        await open(e);
        break;
      default:
        throw new CliError(EXIT.usage, `unknown command "${cmd}"\n\n${HELP}`);
    }
    return EXIT.ok;
  } catch (err) {
    if (err instanceof CliError) {
      e.err(`error: ${err.message}`);
      return err.exit;
    }
    e.err('error: unexpected failure');
    return EXIT.error;
  }
}
