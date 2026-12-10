Real status line JSON from Claude Code 2.1.341 (captured once, interactive session, status line command that only saves stdin).
Only values that identify the person or machine were replaced (session id, paths, repo owner); structure and numbers are as received.

- `01-start-no-limits.json`: the first call, about 1 s after start. No `rate_limits`, `used_percentage: null`.
- `02-idle-with-limits.json`: a call about 2.3 s after start, before any prompt. `rate_limits` present.
- `03-after-first-reply.json`: after the first reply. `rate_limits` present, context size known.
