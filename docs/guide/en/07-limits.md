# 07. Limits

Above the worker list in the left pane, AgentLounge shows the remaining Claude subscription limits.

## What Is Displayed

Claude Code reports subscription rate limits through each worker's `statusLine` JSON (`five_hour` and `seven_day` windows). When available, the line shows:

- **Limit left: 5 h 77% (resets 01:36) · week 62% (resets 9 Dec)**
- Reset times within 24 hours are shown as local clock time (`01:36`); later ones show the date (`9 Dec`).
- If Claude only reports one window, only that window is shown.
- If Claude has not reported any limit yet (for example, before the first API response or when using an API key), the line displays **Limit: unknown**. AgentLounge never guesses or fabricates numbers.

## Notes & Limitations

- Once a reset time passes, the displayed text updates only when the next `statusLine` update arrives from Claude.
- _Testing note:_ receiving `rate_limits.*.used_percentage` from real `claude` was verified in `docs/reports/runtime-next.md` (B7), while the split 5-hour/weekly formatting with `resets_at` (`docs/reports/limits.md` C7) was verified in unit tests and demo UI — real `resets_at` values from a live `claude` session were not re-tested after C7.
