# main-fixes: P2 testlari topgan 5 ta xato tuzatildi (#67)

Runtime agenti, branch `agent/main-fixes`. Manba: `docs/reports/tests-main.md`, "Topilgan xatolar" bo'limi, 1–5 bandlar.

## Usul

Har xato uchun: (a) testdagi `// KNOWN:` izohi olib tashlandi va test to'g'ri kutilgan qiymatga qaytarildi; (b) test ishga tushirilib, yiqilishi ko'rildi; (c) `src/` tuzatildi; (d) test o'tishi ko'rildi. Kutilgan qiymatlar `tests-main.md` dagi "Kutilgan" qatorlari bilan bir xil; hech qaysi kutilgan qiymat testni o'tkazish uchun moslanmadi.

## Xatolar: avval yiqildi → keyin o'tdi

Avval (src tuzatilmasdan, faqat testlar qaytarilgandan keyin), `apps/desktop` da:

```
npx vitest run test/main-ipc-validation.test.ts test/main-log-redact.test.ts test/main-doctor-edge.test.ts test/main-hooks-edge.test.ts
```

| Fayl                          | Yiqilgan test                                                         | Xabar                                                                           |
| ----------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `main-ipc-validation.test.ts` | `settings.set {sounds} is stored`                                     | `expected false to be true`                                                     |
| `main-ipc-validation.test.ts` | `settings.set {sounds:true} survives closing and reopening the store` | `expected false to be true`                                                     |
| `main-log-redact.test.ts`     | `environment-style names (PREFIX_API_KEY=, PREFIX_TOKEN=) are masked` | `expected 'ANTHROPIC_API_KEY=abc123xyz' to be 'ANTHROPIC_API_KEY=[hidden]'`     |
| `main-log-redact.test.ts`     | `a quoted value with a space is masked whole`                         | `expected '"api_key": "[hidden] def"' to be '"api_key": "[hidden]"'`            |
| `main-doctor-edge.test.ts`    | `claude --version succeeds with empty output: …`                      | `claude_logged_in` kutilgan `{ok:false, "…not installed…"}`, chiqqan `ok: true` |
| `main-hooks-edge.test.ts`     | `a JSON array is not a hook payload`                                  | `expected 200 to be 400`                                                        |

Jami 4 faylda 6 ta test yiqildi. Ilk urinishda `main-ipc-validation.test.ts` umuman yuklanmadi (worktree'da `pnpm install` qilinmagan edi: `Cannot find package '@agentlounge/shared'`); `pnpm install --frozen-lockfile` dan keyin undagi 2 ta test haqiqiy assertion bilan yiqildi (`Tests 2 failed | 16 passed (18)`). Qolgan 3 faylda: `Tests 4 failed | 43 passed (47)`.

Keyin (src tuzatilgandan so'ng), xuddi shu buyruq: `Test Files 4 passed (4)`, `Tests 65 passed (65)`; `--reporter=verbose` da yuqoridagi 6 ta test va yangi "ordinary words" testi `✓`.

### 1. `settings.set` `sounds` ni saqlamasdi

- `src/main/agents/ipc.ts`: `settings.set` kirish turiga `sounds?: boolean` qo'shildi va u patchga `notifications` kabi qo'shiladi: `...(i.sounds !== undefined ? { sounds: i.sounds } : {})`.
- Test: `sounds:true` → `true`, keyin `sounds:false` → `false`.
- Yangi test: vaqtinchalik papkadagi fayl bazasi bilan `SqliteStore` ochiladi, `settings.set {sounds:true}`, baza yopiladi va qayta ochiladi: `getSettings().sounds === true`. Ya'ni ovozli signal sozlamasi qayta ochilgandan keyin ham saqlanadi.

### 2. `ANTHROPIC_API_KEY`, `GITHUB_TOKEN`, `DB_PASSWORD` yashirilmasdi

- `src/main/log.ts`: kalit naqshidagi `\b` o'rniga `(?<![A-Za-z0-9])`. Kalitdan oldin `_` kela oladi, harf yoki raqam kelsa moslik yo'q. Kalitdan keyin darhol `=` yoki `:` (ixtiyoriy qo'shtirnoq va bo'sh joy bilan) kelishi shart.
- Test: `ANTHROPIC_API_KEY=[hidden]`, `GITHUB_TOKEN=[hidden]`, `DB_PASSWORD=[hidden]`, `api_key=[hidden]`, `MY_SECRET=… OTHER_PASSWD: …` ikkalasi ham yashirinadi.
- Yangi test (noto'g'ri yashirmaslik): `secretary=Anna`, `tokenizer=bpe`, `tokens=1200`, `passwords: 3 rules`, `mytoken=abc`, `the secretary: on leave` o'zgarmay qoladi. Bu test tuzatishdan oldin ham o'tardi: u eski xatti-harakatni himoya qiladi va yangi naqsh uni buzmaganini tasdiqlaydi.

### 3. Qo'shtirnoqli qiymat ichidagi bo'sh joy

- `src/main/log.ts`: qiymat uch xil o'qiladi: `"…"` (yopuvchi qo'shtirnoqgacha), `'…'`, yoki qo'shtirnoqsiz (birinchi bo'sh joy yoki `"',;` gacha). Qo'shtirnoqli qiymat butunlay `"[hidden]"` bo'ladi. Qo'shtirnoq yopilmagan bo'lsa, oldingi xatti-harakat qoladi.
- Test: `"api_key": "abc def"` → `"api_key": "[hidden]"`, `password = 'two words' next` → `password = '[hidden]' next`, `{"token":"a b","x":1}` → `{"token":"[hidden]","x":1}`.
- Eski testlar (JSON, `key = 'v'`, `PASSWORD: v`, `x-agentlounge-token: …`, 400 belgi chegarasi) o'zgarishsiz o'tdi.

### 4. Doctor: "o'rnatilmagan" va "Logged in" bir ro'yxatda

- `src/main/doctor.ts`: `const installed = version.ok && v !== ''` bir marta hisoblanadi va ikkala joyda ishlatiladi: "o'rnatilgan" natijasi va login tekshiruvini o'tkazib yuborish.
- Test: `claude --version` 0 kod bilan `'   \n'` chiqarsa, `claude_installed.ok === false`, `claude_logged_in` = `{ok:false, detail:'Claude Code is not installed, so it cannot be logged in.'}`, va `claude auth status` umuman chaqirilmaydi.

### 5. JSON massiv hook payload sifatida qabul qilinardi

- `src/main/agents/hooks.ts`: tekshiruvga `|| Array.isArray(payload)` qo'shildi.
- Test: `[1,2]` va `[]` → 400, handler chaqirilmaydi.

## Tekshiruv buyruqlari

Repo ildizidan, `git fetch && git merge origin/main` (`Already up to date.`) dan keyin:

| Buyruq                                  | Natija                                                                                                                                                                                     |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `git grep -n "KNOWN" apps/desktop/test` | hech narsa topilmadi (chiqish kodi `1`)                                                                                                                                                    |
| `pnpm install --frozen-lockfile`        | chiqish kodi `0`                                                                                                                                                                           |
| `pnpm lint`                             | chiqish kodi `0`                                                                                                                                                                           |
| `pnpm format:check`                     | chiqish kodi `0`                                                                                                                                                                           |
| `pnpm typecheck`                        | chiqish kodi `0`                                                                                                                                                                           |
| `pnpm test`                             | chiqish kodi `0`: worker `26` fayl / `125` test, shared `7` / `87`, tokens `1` / `5`, world `10` / `59`, desktop `58 passed \| 1 skipped (59)` fayl / `522 passed \| 2 skipped (524)` test |
| `pnpm build`                            | chiqish kodi `0` (`✓ built` ×3)                                                                                                                                                            |

Desktop'da 2 ta yangi test qo'shildi (store qayta ochilganda `sounds`, oddiy so'zlar yashirilmasligi). Skipped (`real.test.ts`) oldin ham skipped edi: haqiqiy `claude` talab qiladi.

CI (PR #67): birinchi ishga tushishda `typecheck & test` da bitta test yiqildi: `test/chat.test.ts` > "to=<id> reaches only that worker; an agent post does not nudge other agents (G4)" (`expected [ …(2) ] to have a length of 1 but got 2`). Bu test bu PR o'zgartirgan fayllarga tegmaydi va qat'iy `wait(100)` taymerlariga tayanadi; mahalliy 5 marta ketma-ket o'tdi (`17 passed (17)` ×5). Yiqilgan job qayta ishga tushirildi va o'tdi; hozir hamma tekshiruvlar yashil. Bu beqaror test alohida vazifa sifatida tuzatilishi kerak (Runtime: taymer o'rniga hodisani kutish).

## O'zgargan fayllar

- `apps/desktop/src/main/agents/ipc.ts`, `apps/desktop/src/main/log.ts`, `apps/desktop/src/main/doctor.ts`, `apps/desktop/src/main/agents/hooks.ts`
- `apps/desktop/test/main-ipc-validation.test.ts`, `main-log-redact.test.ts`, `main-doctor-edge.test.ts`, `main-hooks-edge.test.ts`
- `docs/reports/tests-main.md` (1–5 bandlar "Tuzatildi" deb belgilandi), shu hisobot

## Nima qilinmadi

- `legacy.ts` `migrateUserData` kuzatuvi (eski profil yo'li fayl bo'lsa `cpSync` xatosi, keyingi eski papka sinab ko'rilmaydi): **keyinga qoldirildi**. Bu xato emas, kuzatuv; vazifa uni tuzatmaslikni aytgan.
- Renderer, `packages/shared`, `docs/STATUS.md` ga tegilmadi.
- Haqiqiy `claude`, smoke va yuk sinovlari ishga tushirilmadi. Ovoz sozlamasining saqlanishi Electron ilovasida qo'lda sinalmadi; u `SqliteStore` fayl bazasini yopib qayta ochadigan unit test bilan isbotlangan.
- UI o'zgarishi yo'q, shuning uchun skrinshot olinmadi.
