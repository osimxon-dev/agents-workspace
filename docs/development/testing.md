# Testlash (Testing)

Loyihada barcha paketlar bo'yicha Vitest unit testlari, dizayn tokenlari tekshiruvlari va alohida haqiqiy `claude` smoke/real testlari mavjud.

## Testlar joylashuvi

| Paket | Papka | Qamrov (oxirgi `STATUS.md` bo'yicha) |
|---|---|---|
| `apps/worker` | `apps/worker/test/*.test.ts` | Orkestrator, reja tekshiruvi (`planProblem`), taqsimlash (`allocate`), regressiya (49 test) |
| `packages/shared` | `packages/shared/test/*.test.ts` | `zod` sxemalari, `statusForHook`, IPC shartnomasi (37 test) |
| `packages/world` | `packages/world/test/*.test.ts` | Ofis joylashuvi, xatti-harakat jadvali, yo'l va sahna (22 test) |
| `packages/tokens` | `packages/tokens/scripts/` | `build-css.mjs --check` va `contrast.mjs` (68 yorug' + 68 qorong'i juftlik WCAG AA) |
| `apps/desktop` | `apps/desktop/test/*.test.ts` | Manager, hooks, IPC, SQLite, chat, team, limits, CSP, welcome, legacy migration, renderer (189 o'tgan + 2 o'tkazib yuborilgan `real.test.ts`) |

## Oddiy unit testlarni ishga tushirish

```bash
pnpm typecheck
pnpm test
```

`pnpm test` (`pnpm -r --workspace-concurrency=1 run test`) oddiy ishda haqiqiy `claude` chaqirmaydi: `node-pty` va hook chiqishlari soxta (`test/fakes.ts`, `test/harness.ts`) bilan almashtiriladi, lekin `team-mcp.cjs` va `node:sqlite` haqiqiy ishlaydi.

## Haqiqiy `claude` testlari (`real.test.ts` va `OLAM_REAL` / `AGENTLOUNGE_REAL`)

`apps/desktop/test/real.test.ts` ruxsatlar markazi (`allow`, `deny`, `timeout`), fayl o'zgarishini qaytarish (`change.list`/`change.revert`) va `StatusLine` feed'ini **haqiqiy `claude`** bilan tekshiradi. Oddiy `pnpm test` paytida u avtomatik o'tkazib yuboriladi (`describe.skipIf(!real)`).

Ishga tushirish uchun ikki muhit o'zgaruvchisi kerak:
- `AGENTLOUNGE_REAL=1` (eski `OLAM_REAL=1` ham `applyLegacyEnv` orqali bir versiya davomida ishlaydi);
- `AGENTLOUNGE_NODE_PTY=/path/to/plain-node/node-pty` — oddiy Node ABI uchun yig'ilgan `node-pty` nusxasi (chunki `apps/desktop/node_modules/node-pty` Electron ABI'da yig'ilgan).

```bash
AGENTLOUNGE_REAL=1 AGENTLOUNGE_NODE_PTY=/path/to/node-pty pnpm --filter @agentlounge/desktop exec vitest run test/real.test.ts
```

> **Diqqat:** `real.test.ts` va smoke skriptlari haqiqiy Claude limitini sarflaydi. [AGENTS.md](../../AGENTS.md) qoidasiga ko'ra, ularni foydalanuvchi ruxsatisiz ishga tushirmang.

## Smoke skriptlari (`apps/desktop/package.json`)

Haqiqiy Electron + `node-pty` + `claude` integratsiyasi uchun `apps/desktop/scripts/` ichida alohida skriptlar bor:
- `smoke:agent` (`AGENTLOUNGE_AGENT_SMOKE`) — bitta ishchi spawn → terminal chiqishi → resize → kill;
- `smoke:reopen` (`AGENTLOUNGE_REOPEN_SMOKE`) — 2 ishchini yopib qayta ochish va `--resume`;
- `smoke:chat` (`AGENTLOUNGE_CHAT_SMOKE`) — `team_read` / `team_post` aylanishi;
- `smoke:team` (`AGENTLOUNGE_TEAM_SMOKE`) — koordinator reja tuzishi, tasdiq, vazifa bajarilishi va yakuniy xulosa.

Izolyatsiyalangan profil bilan ishlatish uchun `AGENTLOUNGE_USER_DATA=/tmp/...` (yoki eski `OLAM_USER_DATA`) bering.
