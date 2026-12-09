# P2 — `apps/desktop` main va preload uchun unit testlar hisoboti

Branch: `agent/tests-main`
Qamrov: `apps/desktop/src/main/**`, `apps/desktop/src/preload/**`. Faqat `apps/desktop/test/` va `docs/reports/` ga yozildi; `src/`, `packages/*/src`, renderer testlari va `docs/STATUS.md` ga tegilmadi.

## Modullar ro'yxati (ish boshidagi holat)

"Oldingi testlar" ustuni: `git grep -l -E "src/<modul>(\.js)?['\"]" apps/desktop/test` natijasi (modulni to'g'ridan-to'g'ri import qilgan test fayllari).

| Modul                       | Qator | Oldingi testlar                                                    | Baho                                                                 | Yangi test                             |
| --------------------------- | ----: | ------------------------------------------------------------------ | -------------------------------------------------------------------- | -------------------------------------- |
| `preload/index.ts`          |    22 | **yo'q**                                                           | Electron `contextBridge`/`ipcRenderer`; mantiq sof (ruxsat ro'yxati) | `main-preload`                         |
| `main/agents/team.ts`       |   348 | **yo'q** (faqat `manager` orqali `team.test.ts`)                   | I/O: HTTP 127.0.0.1 + SQLite; `TeamChat` mantiqi deterministik       | `main-team-chat`, `main-team-server`   |
| `main/agents/teamBoard.ts`  |   359 | **yo'q** (faqat `manager` orqali)                                  | SQLite (`:memory:` bilan sinaladi), bog'liqliklar inject qilinadi    | `main-team-board`                      |
| `main/index.ts`             |   282 | **yo'q**                                                           | Electron entrypoint, import paytida `app` ni ishga tushiradi         | — (sabab pastda)                       |
| `main/reopenSmoke.ts`       |   365 | **yo'q**                                                           | Haqiqiy `claude` ishga tushiradigan smoke skript                     | — (sabab pastda)                       |
| `main/agents/ipc.ts`        |   166 | `ipc`, `persistence`, `quickfix`, `harness`                        | Validatsiya + xato xaritalash; manager inject qilinadi               | `main-ipc-validation`                  |
| `main/agents/hooks.ts`      |   170 | `hooks`, `subagents`                                               | I/O: HTTP 127.0.0.1, fayl yozish (0600/0700)                         | `main-hooks-edge`                      |
| `main/doctor.ts`            |   126 | `ops`, `runtime-next`                                              | `exec`/probe'lar inject qilinadi; `realExec` — `execFile`            | `main-doctor-edge`                     |
| `main/log.ts`               |    65 | `legacy-migration`, `ops`                                          | `redact` sof; `createLogger` fayl I/O                                | `main-log-redact`                      |
| `main/legacy.ts`            |    77 | `legacy-migration`, `real`                                         | `applyLegacyEnv` sof; `migrateUserData` fayl I/O                     | `main-legacy-edge`                     |
| `main/store.ts`             |   602 | 9 fayl (`persistence`, `harness`, `team`, `notify`, `sound` va b.) | `node:sqlite`; migratsiyalar va buzilgan qiymatlarni o'qish          | `main-store-migrations`                |
| `main/agents/teamLimits.ts` |   101 | `team`                                                             | Sof holat, I/O yo'q                                                  | `main-team-limits`                     |
| `main/agents/changes.ts`    |   677 | `bash-changes`                                                     | I/O: git, fs; `parseStatus` sof                                      | `main-changes-parse`                   |
| `main/external/scan.ts`     |   144 | `external-sessions`                                                | Fayl o'qish (faqat parametr qilib berilgan papka)                    | `main-external-scan-edge`              |
| `main/agents/env.ts`        |    16 | `env`, `quickfix`                                                  | Sof                                                                  | `main-pure-edges`                      |
| `main/notify.ts`            |    88 | `notify`                                                           | Sof + inject qilingan Electron `Notification`                        | `main-pure-edges`                      |
| `main/agents/subagents.ts`  |   138 | `subagents`                                                        | Sof                                                                  | `main-pure-edges`                      |
| `main/agents/manager.ts`    |  1020 | `harness`, `ipc`, `manager`, `persistence`, `quickfix`, `real`     | I/O: pty, fs, ikki HTTP server                                       | — (keng qamralgan)                     |
| `main/external/watch.ts`    |   121 | `external-sessions`                                                | `fs.watch` + taymerlar                                               | — (yangilash, debounce, parallel skan) |
| `main/agents/pty.ts`        |    43 | `fakes`, `real` (skipped)                                          | Faqat Electron ABI uchun qurilgan `node-pty`                         | — (sabab pastda)                       |

### Yangi test yozilmagan modullar va sababi

- `main/index.ts`: import paytida Electron `app`, `BrowserWindow`, `protocol` ni chaqiradi; vitest ichida uni ishga tushirish uchun butun Electron'ni soxtalash kerak, bu esa haqiqiy xatti-harakatni emas, soxtani sinaydi. Uning bo'laklari (`migrateUserData`, `createLogger`, `registerAgentIpc`, `runDoctor`) alohida sinaldi.
- `main/reopenSmoke.ts`: haqiqiy `claude` ishga tushiradigan smoke; qoida bo'yicha foydalanuvchi limitini sarflaydi, ruxsatsiz ishga tushirilmadi.
- `main/agents/pty.ts`: `node-pty` Electron ABI uchun qayta qurilgan (`scripts/rebuild-pty.mjs`), oddiy Node'da yuklanmaydi; interfeysi `fakes.ts` orqali barcha manager testlarida ishlatiladi.
- `main/agents/manager.ts`, `main/external/watch.ts`: mavjud test fayllari ularni keng qamraydi; bu vazifada yangi chekka holat qo'shilmadi.

## Yangi testlar (14 fayl, 194 test)

| Fayl                                   | Testlar | Nimani tekshiradi                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| -------------------------------------- | ------: | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `test/main-preload.test.ts`            |       7 | `electron` `vi.mock` bilan: faqat `agentlounge` kaliti ochiladi; har shartnoma buyrug'i `agentlounge:<cmd>` ga boradi; `__proto__`, `constructor`, `toString`, `agentlounge:agent.spawn`, katta harfli va bo'sh joyli nomlar `ipcRenderer` ga yetmaydi; `onEvent` faqat event kanalida, obunani bekor qilish ishlaydi                                                                                                                                                                  |
| `test/main-ipc-validation.test.ts`     |      17 | Ishonchsiz frame (null, `localhost:5173.evil.test`, boshqa port, buzilgan URL) validatsiyadan oldin rad; noto'g'ri tip, ortiqcha kalit, manfiy o'lcham; `bypassPermissions`/`auto`/`dontAsk` rad; `skipPermissions:true` → `unsafe_permissions`, hech narsa yozilmaydi; store/doctor/dialog/logs yo'qligi; `AgentError` `reason`/`detail`; boshqa xatolar `internal` va logga kiritilgan matnsiz yoziladi                                                                              |
| `test/main-store-migrations.test.ts`   |      19 | Eski sxemali DB (ustunlarsiz `messages`/`tasks`, `changes` jadvalisiz) ochiladi, ustunlar qo'shiladi, eski qatorlar saqlanadi; qayta ochish idempotent; `n` qayta ishlatilmaydi; qo'lda tahrirlangan `locale`/`permissionMode`/`sounds`/`notifications` xavfsiz standartga qaytadi; buzilgan `depends`/`i18n_params`; `claimTask` (`taken`/`busy`/`full`/`ok`, rollback); `saveChange` upsert va `uncertain`                                                                           |
| `test/main-log-redact.test.ts`         |      15 | Hook token sarlavhasi, JSON/`key=value`, `sk-…`, Bearer/Basic, uzun satrlar, email, URL paroli, home → `~`; 400 belgi chegarasi; `area` 40 belgigacha va maskalanadi; yangi qator soxta log qatori yarata olmaydi; fayl `0600`; 1 MB dan oshganda aylanish (aynan 1 MB — aylanmaydi); log yo'li papka bo'lsa xato otmaydi                                                                                                                                                              |
| `test/main-hooks-edge.test.ts`         |      16 | Uzunligi bir xil, bitta belgisi farqli token, prefiks, uzunroq, katta harf → 403; ikki serverning tokeni bir-birini ochmaydi; `localhost:<port>`, `[::1]` Host → 403; query string, ortiqcha segment, kichik harf, `PUT`/`DELETE` → 404; barcha 10 hook + `StatusLine`; bo'sh body/`null`/primitiv → 400; ~1 MB body qabul; async handler javoblari; `close()` kutilayotgan so'rovda; settings fayli: kutish tartibi 240 < 250 < 260 s, bo'shliq/qo'shtirnoq/`$` li yo'l, papka `0700` |
| `test/main-doctor-edge.test.ts`        |      15 | Faqat `claude --version` (8 s) va `claude auth status` (10 s) chaqiriladi; `loggedIn` faqat boolean `true`; `authMethod` 40 belgigacha; auth chiqishidagi email detailga tushmaydi; pnpm/corepack; rad etilgan probe'lar; global hooklar faqat sanaladi (buyruq, kalit, event nomlari chiqmaydi); `realExec` — Node bilan: shell yo'q, timeout, chiqish chegarasi                                                                                                                      |
| `test/main-legacy-edge.test.ts`        |      14 | Bo'sh `OLAM_` qiymati, faqat aniq `OLAM_` prefiksi, takroriy chaqiruv; `SingletonLock`/`Cookie`/`Socket`/`lockfile` nusxalanmaydi (`lockfile.bak` nusxalanadi); `userData` ning o'zi o'tkazib yuboriladi; nisbiy yo'l; mavjud fayl ustiga yozilmaydi; eski papka o'zgarmaydi; yolg'iz `-wal` ko'chmaydi; yangi DB bor paytda faqat log olinadi                                                                                                                                         |
| `test/main-team-board.test.ts`         |      18 | `draft → proposed → approved → done/stopped`; ikkinchi ochiq reja rad; ishchisiz tasdiqlash; faqat koordinator reja tuzadi; muzlatilgan jamoa; noma'lum ijrochi; matnlarni qisqartirish; `claim`/`done` huquqlari va natija majburiyligi; muvaffaqiyatsiz vazifa bog'liqlarni bekor qiladi; `workerLost`: qayta topshirish, ikkinchi yo'qotishda xato, faqat koordinator qolganda                                                                                                      |
| `test/main-team-chat.test.ts`          |      20 | Bo'sh, uzun, noma'lum qabul qiluvchi rad; takror xabar halqa sifatida bloklanadi, log faqat turni yozadi; Stop'dan keyin xabarsiz rad; tizim xabari byudjet ishlatmaydi; formatni taqlid qiluvchi chat matni bitta JSON qatorda qoladi; kursor, `to: you`, `recent` 1..50; chuqurlik; `teamApi` tip tekshiruvlari va `status`                                                                                                                                                          |
| `test/main-team-server.test.ts`        |      10 | Har sessiyaning o'z tokeni; boshqa sessiya tokeni, ro'yxatdan o'tmagan id → 403; katta/kichik harfli id; `unregister` darhol bekor qiladi; begona Host → 403; marshrutlar; bo'sh body = `{}`; buzilgan JSON 400 va logga faqat xato nomi yoziladi; 100 kB dan katta body → 413                                                                                                                                                                                                         |
| `test/main-team-limits.test.ts`        |       9 | Kichik limitlar bilan chegaralar: aynan `botMessages` o'tadi, keyingisi rad; `checkPost` byudjet sarflamaydi; muzlatish hammasidan ustun; chuqurlik har agent uchun alohida; takror oyna chegarasi; ping-pong: to'liq dum, navbatma-navbat, uchinchi agent gapira oladi                                                                                                                                                                                                                |
| `test/main-changes-parse.test.ts`      |      10 | `git status -z`: XY kodlar; bo'sh joy, qo'shtirnoq, yangi qator va kirill harfli nomlar; `R` eski yo'lni `D ` qiladi, `C` qilmaydi; `git rm --cached` (`D` + `??`) yangi fayl hisoblanmaydi; qisqa yozuvlar va kesilgan rename xato otmaydi                                                                                                                                                                                                                                            |
| `test/main-external-scan-edge.test.ts` |      12 | `MAX_GUESTS` chegarasi; vaqt oynasi chegarasi; `PEEK_BYTES` dan katta transkript oxiridagi `cwd`; o'rtadagi `cwd` o'qilmaydi; symlink, papka, `agent-*.jsonl` o'tkazib yuboriladi; bir id ikki papkada; `isOwn` va kesh; nisbiy, boshqaruv belgili yoki 4096 dan uzun `cwd` rad; nisbiy `CLAUDE_CONFIG_DIR` e'tiborsiz                                                                                                                                                                 |
| `test/main-pure-edges.test.ts`         |      12 | `cleanEnv`: `CLAUDECODE`/`AI_AGENT` faqat aniq nom, `CLAUDE_CODE_*` prefiks, manba o'zgarmaydi; bildirishnoma cooldown'i ishchi+tur bo'yicha, aynan 30 s da tugaydi, rad etilgani cooldown boshlamaydi, noma'lum til; sub-agent: tavsif chegarasi, 100 belgidan uzun id, ishchi boshiga limit, `list()` nusxa qaytaradi                                                                                                                                                                |

Barcha testlar vaqtinchalik papkalar (`mkdtemp`), `:memory:` SQLite va 127.0.0.1 da ishlaydi. Haqiqiy `claude`, tarmoq va `~/.claude` ishlatilmadi (`realExec` faqat `process.execPath`, ya'ni Node bilan sinaldi).

## Topilgan xatolar

`src/` ga tegilmadi. Har biri testda `// KNOWN:` izohi bilan belgilangan va hozirgi (noto'g'ri) xatti-harakatni tasdiqlaydi; tuzatilganda test qizil bo'ladi va kutilgan qiymatga almashtiriladi. Hammasi Runtime egaligida (`apps/desktop/src/main`), **Runtime agentiga** berilishi kerak.

1. Tuzatildi (#**PR**, `docs/reports/main-fixes.md`). **`apps/desktop/src/main/agents/ipc.ts:130-135`: `settings.set` `sounds` ni saqlamaydi** (`test/main-ipc-validation.test.ts`, "settings.set {sounds} is stored").
   - Schema `sounds` ni qabul qiladi (`packages/shared/src/agents.ts:381`), renderer uni yuboradi (`apps/desktop/src/renderer/app/main.ts:127`), lekin `setSettings` patchiga faqat `locale`, `skipPermissions`, `permissionMode`, `notifications` qo'shiladi.
   - Kutilgan: `settings.set {sounds:true}` dan keyin `getSettings().sounds === true`. Chiqqan: javob `{ok:true}`, lekin `sounds === false`. Natijada ovozli signal sozlamasi ilova qayta ochilganda o'chib qoladi.
2. Tuzatildi (#**PR**, `docs/reports/main-fixes.md`). **`apps/desktop/src/main/log.ts:28`: env nomli maxfiy qiymatlar maskalanmaydi** (`test/main-log-redact.test.ts`).
   - Kalit naqshi `\b` bilan boshlanadi, `_` esa so'z belgisi: `ANTHROPIC_API_KEY`, `GITHUB_TOKEN`, `DB_PASSWORD` ichida so'z chegarasi yo'q.
   - Kutilgan: `'ANTHROPIC_API_KEY=[hidden]'`. Chiqqan: `'ANTHROPIC_API_KEY=abc123xyz'` (`GITHUB_TOKEN=ghp_short1`, `DB_PASSWORD=hunter2` ham ochiq qoladi). `sk-…` bilan boshlanadigan va 40+ belgili qiymatlarni boshqa qoidalar ushlaydi, qisqa qiymatlarni esa hech biri ushlamaydi.
3. Tuzatildi (#**PR**, `docs/reports/main-fixes.md`). **`apps/desktop/src/main/log.ts:28`: bo'sh joyli qiymat qisman ochiq qoladi** (`test/main-log-redact.test.ts`).
   - Qiymat `[^\s"',;]+` — birinchi bo'sh joyda to'xtaydi.
   - Kutilgan: `'"api_key": "[hidden]"'`. Chiqqan: `'"api_key": "[hidden] def"'`.
4. Tuzatildi (#**PR**, `docs/reports/main-fixes.md`). **`apps/desktop/src/main/doctor.ts:46` va `:55`: o'zaro zid natija** (`test/main-doctor-edge.test.ts`).
   - "O'rnatilgan" `version.ok && v` bilan aniqlanadi, login tekshiruvi esa faqat `!version.ok` da o'tkazib yuboriladi.
   - `claude --version` 0 kod bilan, lekin bo'sh chiqish bersa: kutilgan `claude_logged_in.ok === false` ("o'rnatilmagan"). Chiqqan: bitta ro'yxatda "Claude Code was not found" va "Logged in".
5. Tuzatildi (#**PR**, `docs/reports/main-fixes.md`). **`apps/desktop/src/main/agents/hooks.ts:106`: JSON massiv hook payload sifatida qabul qilinadi** (`test/main-hooks-edge.test.ts`).
   - Tekshiruv faqat `payload === null || typeof payload !== 'object'`; massiv ham `object`.
   - Kutilgan: `[1,2]` body → 400, handler chaqirilmaydi. Chiqqan: 200, handler `[1,2]` ni `HookPayload` sifatida oladi. Token kerak bo'lgani uchun xavf past, lekin kod niyatiga zid.

### Xato emas, kuzatuv

- Keyinga qoldirildi (`docs/reports/main-fixes.md`). `apps/desktop/src/main/legacy.ts` `migrateUserData`: eski profil yo'li papka emas, fayl bo'lsa `cpSync` xato otadi (`test/main-legacy-edge.test.ts`). `src/main/index.ts:36-45` uni ushlaydi va ilova migratsiyasiz ochiladi; bunda ro'yxatdagi keyingi eski papka (`Olam`) sinab ko'rilmaydi. Juda kam uchraydigan holat.

## Tekshiruv buyruqlari va natijalar

Repo ildizidan, `git fetch && git merge origin/main` (`Already up to date.`) dan keyin:

| Buyruq                           | Natija                                                                                                                                                                                     |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `pnpm install --frozen-lockfile` | chiqish kodi `0`                                                                                                                                                                           |
| `pnpm lint`                      | chiqish kodi `0` (`eslint . --max-warnings=0`)                                                                                                                                             |
| `pnpm format:check`              | chiqish kodi `0` (`All matched files use Prettier code style!`)                                                                                                                            |
| `pnpm typecheck`                 | chiqish kodi `0`                                                                                                                                                                           |
| `pnpm test`                      | chiqish kodi `0`: worker `26` fayl / `125` test, shared `7` / `87`, tokens `1` / `5`, world `10` / `59`, desktop `41 passed \| 1 skipped (42)` fayl / `478 passed \| 2 skipped (480)` test |
| `pnpm build`                     | chiqish kodi `0` (`✓ built` ×3: main, preload, renderer)                                                                                                                                   |

`@agentlounge/desktop` testlari, oldin va keyin:

|       | Test fayllari                 | Testlar                         |
| ----- | ----------------------------- | ------------------------------- |
| Oldin | `27 passed \| 1 skipped (28)` | `284 passed \| 2 skipped (286)` |
| Keyin | `41 passed \| 1 skipped (42)` | `478 passed \| 2 skipped (480)` |
| Farq  | **+14 fayl**                  | **+194 test**                   |

Barqarorlik: `apps/desktop` da `npx vitest run` yana 2 marta ketma-ket ishga tushirildi, ikkalasida ham `478 passed | 2 skipped (480)`. Skipped fayl va testlar (`real.test.ts`) oldin ham skipped edi (haqiqiy `claude` talab qiladi).

## Nima qilinmadi

- `src/` dagi 5 ta xato tuzatilmadi (vazifa sharti); Runtime agentiga topshirish kerak.
- `main/index.ts`, `main/reopenSmoke.ts`, `main/agents/pty.ts` uchun yangi test yozilmadi (sabablari yuqorida).
- Renderer testlari yozilmadi (`agent/tests-renderer` ishlayapti), `docs/STATUS.md` ga tegilmadi, yangi npm paket qo'shilmadi.
- UI o'zgarishi yo'q, shuning uchun skrinshot olinmadi.
- Haqiqiy `claude`, smoke va yuk sinovlari ishga tushirilmadi.
