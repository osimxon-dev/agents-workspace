# Arxitektura qarorlari (ADR)

Bu papkada TeamHouse loyihasida qabul qilingan asosiy texnik va mahsulot qarorlari jamlangan. Har bir yozuv Holat, Kontekst, Qaror va Oqibatlar bo'limlaridan iborat hamda asos bo'lgan PR yoki hisobotga havola beradi.

| #    | Qaror                                                                                                  | Holat                                    | Manba                                                |
| ---- | ------------------------------------------------------------------------------------------------------ | ---------------------------------------- | ---------------------------------------------------- |
| 0001 | [Serversiz Electron desktop](0001-desktop.md)                                                          | Qabul qilingan (2026-12-01)              | `docs/CONTRACT.md`, `docs/reports/01-desktop.md`     |
| 0002 | [Haqiqiy `claude` CLI sessiyalari](0002-claude-cli-sessions.md)                                        | Qabul qilingan (2026-12-02)              | PR #9, #11 · `docs/reports/runtime-A.md`             |
| 0003 | [PTY va `node-pty` yig'ish qarori (spike `ptyhost` dan main'ga)](0003-pty-in-separate-node-process.md) | Qabul qilingan, Runtime A da yangilangan | PR #9, #11 · `docs/reports/runtime-A.md`             |
| 0004 | [Agent holati uchun lokal HTTP hook'lar](0004-hooks-for-agent-state.md)                                | Qabul qilingan (2026-12-02)              | PR #9, #11, #22, #31 · `runtime-open-questions.md`   |
| 0005 | [Jamoa chati va vazifalar uchun stdio MCP `team` serveri](0005-mcp-team-server.md)                     | Qabul qilingan (2026-12-03)              | PR #15, #17 · `runtime-G0-G3.md`, `runtime-G4-G8.md` |
| 0006 | [`node:sqlite` orqali mahalliy saqlash](0006-node-sqlite-storage.md)                                   | Qabul qilingan (2026-12-03)              | PR #11, #15 · `docs/reports/runtime-B-C.md`          |
| 0007 | [Ishchilar uchun majburiy `default` ruxsat rejimi](0007-default-permission-mode.md)                    | Qabul qilingan (2026-12-05)              | PR #28 · `docs/reports/quickfix.md`                  |
| 0008 | [Production CSP da `style-src 'self' 'unsafe-inline'`](0008-production-csp-unsafe-inline.md)           | Qabul qilingan (2026-12-05)              | PR #29 · `docs/reports/terminal-csp.md`              |
| 0009 | [Chromium imlo tekshiruvi va lug'at yuklashni o'chirish](0009-no-spellcheck-download.md)               | Qabul qilingan (2026-12-06)              | C4 · `docs/reports/ui-c3-c4-d2.md`                   |
| 0010 | [MIT litsenziyasi](0010-mit-license.md)                                                                | Qabul qilingan (2026-12-04)              | PR #27, #32 · `LICENSE`, `LICENSES.md`               |
| 0012 | [Loyiha nomi: AgentLounge → TeamHouse](0012-name-teamhouse.md)                                         | Qabul qilingan (2026-12-10)              | `docs/reports/rename-teamhouse.md`                   |
| 0011 | [Loyiha nomi: Olam → AgentLounge](0011-name-agentlounge.md)                                            | Qabul qilingan (2026-12-06)              | R · `docs/reports/rename.md`                         |
