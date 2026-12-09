/** Exit codes (docs/guide/cli.md). */
export const EXIT = { ok: 0, error: 1, usage: 2, notRunning: 3, notFound: 4, refused: 5 } as const;

export class CliError extends Error {
  constructor(
    readonly exit: number,
    message: string,
  ) {
    super(message);
  }
}
