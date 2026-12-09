# Testlash (Testing)

Loyihada barcha paketlar bo'yicha Vitest unit testlari, dizayn tokenlari tekshiruvlari va alohida haqiqiy `claude` smoke/real testlari mavjud.

## Testlar joylashuvi

| Paket             | Papka                            | Qamrov (oxirgi `STATUS.md` bo'yicha)                                                                                                          |
| ----------------- | -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/worker`     | `apps/worker/test/*.test.ts`     | Orkestrator, reja tekshiruvi (`planProblem`), taqsimlash (`allocate`), regressiya (49 test)                                                   |
| `packages/shared` | `packages/shared/test/*.test.ts` | `zod` sxemalari, `statusForHook`, IPC shartnomasi (37 test)                                                                                   |
| `packages/world`  | `packages/world/test/*.test.ts`  | Ofis joylashuvi, xatti-harakat jadvali, yo'l va sahna (22 test)                                                                               |
| `packages/tokens` | `packages/tokens/scripts/`       | `build-css.mjs --check` va `contrast.mjs` (68 yorug' + 68 qorong'i juftlik WCAG AA)                                                           |
| `apps/desktop`    | `apps/desktop/test/*.test.ts`    | Manager, hooks, IPC, SQLite, chat, team, limits, CSP, welcome, legacy migration, renderer (189 o'tgan + 2 o'tkazib yuborilgan `real.test.ts`) |

## Oddiy unit testlarni ishga tushirish

```bash
pnpm typecheck
pnpm test
```

`pnpm test` (`pnpm -r --workspace-concurrency=1 run test`) oddiy ishda haqiqiy `claude` chaqirmaydi: `node-pty` va hook chiqishlari soxta (`test/fakes.ts`, `test/harness.ts`) bilan almashtiriladi, lekin `team-mcp.cjs` va `node:sqlite` haqiqiy ishlaydi.

## End-to-end testlar (`e2e/`, Playwright + Electron)

`e2e/` paketi (`@teamhouse/e2e`) Playwright'ning `_electron` API'si bilan **yig'ilgan** ilovani (`apps/desktop/out`) ochadi va haqiqiy foydalanuvchi oqimlarini tekshiradi: oyna sarlavhasi va konsol, birinchi ochilish dialogi, uz/en/ru tillari, sozlamalarning qayta ochilgandan keyin saqlanishi, ofis canvas'i, yaroqsiz papka xatosi, CSP va `olam.*` / `agentlounge.*` → `teamhouse.*` ko'chirish. Testlar ro'yxati: `docs/reports/e2e.md`.

```bash
pnpm build   # e2e apps/desktop/out ni ishlatadi; build bo'lmasa testlar aniq xato bilan to'xtaydi
pnpm e2e     # barcha testlar (1 worker, retry yo'q)
pnpm e2e --repeat-each=3        # beqarorlikni tekshirish
pnpm e2e -g "welcome"           # nomi bo'yicha bitta test
xvfb-run -a pnpm e2e            # ekransiz Linux (CI shunday ishlatadi)
```

- `pnpm test` e2e'ni ishga tushirmaydi (`e2e` paketida `test` skripti yo'q); `pnpm typecheck` esa uni ham tekshiradi.
- **Izolyatsiya:** har test o'z vaqtinchalik papkasini oladi (`TEAMHOUSE_USER_DATA`, `HOME`, `XDG_*`), test oxirida o'chiriladi. Shuning uchun haqiqiy profil, `~/.claude/settings.json` va eski `~/.config/@agentlounge` va `~/.config/Olam` o'qilmaydi.
- **Soxta `claude`:** `e2e/fixtures/bin` PATH boshiga qo'yiladi. `e2e/fixtures/bin/claude` faqat `--version` va `auth status` ga javob beradi, boshqa har qanday chaqiruvni rad etadi (exit 64). Haqiqiy `claude` hech qachon ishga tushmaydi, Claude limiti sarflanmaydi, tarmoqqa chiqilmaydi.
- **Yiqilganda:** har ochilgan oyna uchun skrinshot va Playwright trace `e2e/test-results/<test>/` ga yoziladi (`npx playwright show-trace <fayl>.zip`). CI'dagi `e2e` job ularni `e2e-results` artifact sifatida yuklaydi.

## Haqiqiy `claude` testlari (`real.test.ts` va `OLAM_REAL` / `TEAMHOUSE_REAL`)

`apps/desktop/test/real.test.ts` ruxsatlar markazi (`allow`, `deny`, `timeout`), fayl o'zgarishini qaytarish (`change.list`/`change.revert`) va `StatusLine` feed'ini **haqiqiy `claude`** bilan tekshiradi. Oddiy `pnpm test` paytida u avtomatik o'tkazib yuboriladi (`describe.skipIf(!real)`).

Ishga tushirish uchun ikki muhit o'zgaruvchisi kerak:

- `TEAMHOUSE_REAL=1` (eski `OLAM_REAL=1` ham `applyLegacyEnv` orqali bir versiya davomida ishlaydi);
- `TEAMHOUSE_NODE_PTY=/path/to/plain-node/node-pty` — oddiy Node ABI uchun yig'ilgan `node-pty` nusxasi (chunki `apps/desktop/node_modules/node-pty` Electron ABI'da yig'ilgan).

```bash
TEAMHOUSE_REAL=1 TEAMHOUSE_NODE_PTY=/path/to/node-pty pnpm --filter @teamhouse/desktop exec vitest run test/real.test.ts
```

> **Diqqat:** `real.test.ts` va smoke skriptlari haqiqiy Claude limitini sarflaydi. [AGENTS.md](../../AGENTS.md) qoidasiga ko'ra, ularni foydalanuvchi ruxsatisiz ishga tushirmang.

## Smoke skriptlari (`apps/desktop/package.json`)

Haqiqiy Electron + `node-pty` + `claude` integratsiyasi uchun `apps/desktop/scripts/` ichida alohida skriptlar bor:

- `smoke:agent` (`TEAMHOUSE_AGENT_SMOKE`) — bitta ishchi spawn → terminal chiqishi → resize → kill;
- `smoke:reopen` (`TEAMHOUSE_REOPEN_SMOKE`) — 2 ishchini yopib qayta ochish va `--resume`;
- `smoke:chat` (`TEAMHOUSE_CHAT_SMOKE`) — `team_read` / `team_post` aylanishi;
- `smoke:team` (`TEAMHOUSE_TEAM_SMOKE`) — koordinator reja tuzishi, tasdiq, vazifa bajarilishi va yakuniy xulosa.

Izolyatsiyalangan profil bilan ishlatish uchun `TEAMHOUSE_USER_DATA=/tmp/...` (yoki eski `OLAM_USER_DATA`) bering.
