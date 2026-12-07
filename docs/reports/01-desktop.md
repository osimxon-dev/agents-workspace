# 01 Arxitektor: desktop poydevori (2026-12-01)

Branch: `agent/01-desktop`. `main` ga qo'shilmagan.

## Nima qilindi

- `docs/CONTRACT.md` desktop shartnomasiga almashtirildi (§1–§7 raqamlari saqlangan, §8–§13 qo'shilgan); eskisi `docs/archive/CONTRACT-v1.md`.
- `docs/contract-requests`: 19 bandning har biriga qaror yozildi.
- pnpm monorepo: `apps/desktop`, `apps/worker`, `packages/shared|tokens|world|assets`.
- `packages/shared`: zod modellar, holat mashinalari, 7 fayl asbobi sxemasi, `Store`/`ToolHost`/`LlmProvider` interfeyslari, IPC kanallari va hodisalar, `fixtures/demo-run.json` (52 hodisa).
- `apps/desktop`: himoya sozlamalari yoqilgan bo'sh Electron oynasi.
- `docs/adr/0001-desktop.md`.

## Qanday tekshirildi

Commitdan olingan alohida worktree'da:

| Buyruq                           | Natija                                                         |
| -------------------------------- | -------------------------------------------------------------- |
| `pnpm install --frozen-lockfile` | o'tdi (paketlar mahalliy keshdan)                              |
| `pnpm typecheck`                 | xatosiz                                                        |
| `pnpm test`                      | worker 49/49, shared 18/18, tokenlar: CSS yangi va kontrast AA |
| `pnpm build`                     | o'tdi                                                          |
| `OLAM_SMOKE=… electron .`        | oyna yuklandi, `--no-sandbox` ishlatilmadi                     |

Skrinshot ko'z bilan ko'rildi: qora oyna, "Olam" yozuvi.

## Nima qilinmadi

- 6-band (branchlarni birlashtirish va asosiy ssenariyni bosib ko'rish): 4-bosqich ishi, hali qurilmagan.
- IPC ishlovchilari, `SqliteStore`, fayl asboblari (04); BullMQ'ni olib tashlash, Ollama (05); interfeys (06). `preload` bo'sh.
- `pnpm dev` (HMR rejimi) sinalmadi. CSP qurilgan rejim uchun qat'iy; dev rejimida 06 moslashi kerak bo'lishi mumkin.
- ESLint/Prettier qo'shilmadi (desktop mezonida yo'q).
- Toza mashinada (bo'sh kesh bilan) va Windows/Mac'da tekshirilmadi.
- `docs/design/mockups/check.mjs` `pnpm test` ga kirmaydi (Chrome va bir necha daqiqa kerak).

## Keyingi agentlar bilishi kerak

- **Bir martalik sozlash:** `corepack enable` (skriptlar `pnpm` buyrug'ini chaqiradi). Node 22.18+.
- Yangi bog'liqlikning o'rnatish skripti bo'lsa `pnpm-workspace.yaml` → `allowBuilds`.
- pnpm `minimumReleaseAgeExclude` ga `@anthropic-ai/sdk@1.15.0` ni o'zi qo'shdi (yangi chiqqan versiya, yosh chegarasidan istisno). Xohlamasangiz, eskiroq versiyaga qaytaring.
- **05:** worker hali o'z `domain.ts`/`ports.ts` nusxasida; `@olam/shared` ga o'tkazing. Farqlar: artefakt funksiyalari o'rniga `recordFileChange` va `ToolHost`; `SandboxRunner` yo'q; `LlmResolver` endi `roomId` oladi; `Message.kind` da `question`; `Room` da `rootPath` va `provider`; `Run` da `provider`.
- **04:** `projectPath` sxemasi faqat birinchi to'siq; `realpath`, symlink va hajm tekshiruvi sizda. Electron ichida `node:sqlite` ishlaydi.
- **06:** `packages/shared/fixtures/demo-run.json` bilan backendsiz ishlang.
- Worker real modelda hali sinalmagan (`docs/reports/05.md`).
