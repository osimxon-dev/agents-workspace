# P1b: ESLint, Prettier, knip, lint CI va bir martalik format

Sana: 2026-12-07. Branch: `agent/lint-p1b`, asos: `main` @ `0ca541e` (#54 birlashgan, `git merge origin/main` konfliktsiz: "Already up to date").
Haqiqiy `claude` yoki LLM chaqiruvi yo'q. e2e soxta `claude` (`e2e/fixtures/bin/claude`) bilan ishladi.
`docs/reports/01-desktop.md` dagi "ESLint/Prettier qo'shilmadi" eslatmasi endi eskirgan.

## Commitlar

| #   | Commit                                                                  | Mazmuni                                                                                                                                                |
| --- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | `chore(lint): add ESLint, Prettier and knip config and a lint workflow` | `eslint.config.mjs`, `.prettierrc.json`, `.prettierignore`, `knip.json`, `package.json` skriptlari va dev bog'liqliklari, `pnpm-lock.yaml`, `lint.yml` |
| 2   | `style: format the repo with Prettier`                                  | Faqat `pnpm format` natijasi: 272 fayl, +9066 / −3483 qator                                                                                            |
| 3   | `fix(lint): fix the lint errors and remove unused code found by knip`   | 14 ta lint xatosi, knip topgan 4 ta ishlatilmaydigan eksport, shu hisobot                                                                              |

## Vositalar (root `devDependencies`)

`eslint` 10.16.0, `@eslint/js` 10.0.1, `typescript-eslint` 8.74.0, `globals` 17.15.0, `prettier` 3.10.2 (aniq versiya: Prettier versiyasi o'zgarsa format ham o'zgaradi), `knip` 6.52.0, `typescript` ~5.9.3 (workspace'lardagi bilan bir xil 5.9.3; typescript-eslint va knip'ning peer bog'liqligi).

Skriptlar: `pnpm lint` (`eslint . --max-warnings=0`), `pnpm format` (`prettier --write .`), `pnpm format:check` (`prettier --check .`), `pnpm knip`.

### Lockfile

- Paketlar: 484 → 620 (+136 yangi). Hech bir paket olib tashlanmagan.
- Mavjud workspace bog'liqliklarining birortasida ham versiya yoki specifier o'zgarmagan (lockfile'ni YAML sifatida o'qib, importer bo'yicha solishtirildi).
- Lekin "faqat yangi qatorlar" ham emas, mavjud yozuvlarda ikki xil o'zgarish bor:
  - 7 ta snapshot kalitining peer qo'shimchasi o'zgardi: `vite@7.3.8` (2 ta), `vitest@5.1.2` (2), `@vitest/mocker@5.1.2` (2), `electron-vite@6.0.0` (1). Ularga `(yaml@2.9.1)` qo'shildi, chunki vite'ning ixtiyoriy `yaml` peer'i endi knip olib kelgan `yaml@2.9.1` ga ulanadi. Versiyalar o'zgarmagan.
  - `escape-string-regexp@4.0.0` endi `optional: true` emas, chunki uni eslint to'g'ridan-to'g'ri ishlatadi.

## ESLint

Flat config (`eslint.config.mjs`, `defineConfig` + `globalIgnores`): `@eslint/js` recommended + `typescript-eslint` recommended. Qoidalarning hammasi `error`, bittasi ham `warn` ga tushirilmagan. TS fayllarda 69 ta, JS/MJS/CJS fayllarda 82 ta qoida ishlaydi (typescript-eslint TS o'zi tekshiradigan qoidalarni, masalan `no-undef`, TS fayllarda o'chiradi). 193 fayl tekshiriladi.

Type-aware qoidalar (`recommendedTypeChecked`: `no-floating-promises` va boshqalar) yoqilmadi. Ular haqiqiy xatolarni topishi mumkin, lekin tuzatishlar xatti-harakatni o'zgartiradi, bu esa P1b doirasidan tashqarida.

Recommended'dan chetga chiqishlar (hammasi sababi bilan):

| Sozlama                                                                                    | Sababi                                                                                                                                                                       |
| ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@typescript-eslint/no-unused-vars`: `^_` bilan boshlangan argument/o'zgaruvchi/catch      | Pastki chiziq "ataylab ishlatilmaydi" degani (`packages/world/src/room.ts` `drawLight(_c, _L)`). Qoida `error` bo'lib qoladi                                                 |
| `**/*.cjs`: `sourceType: 'commonjs'`, `@typescript-eslint/no-require-imports` o'chiq       | `apps/desktop/resources/team-mcp.cjs` oddiy node skripti, uni `claude` ishga tushiradi. CommonJS'da `require()` yagona yo'l                                                  |
| Renderer (`apps/desktop/src/renderer/**`) uchun brauzer global'lari, qolganlari uchun node | Renderer sandbox'dagi brauzer oynasida ishlaydi                                                                                                                              |
| E'tiborsiz: `out/`, `dist/`, `coverage/`, e2e natijalari, `packages/assets/prototype/`     | Build natijalari va git'dan tashqaridagi fayllar                                                                                                                             |
| E'tiborsiz: `docs/design/mockups/`                                                         | Muzlatilgan dizayn prototipi: `<script>` bilan yuklanadigan brauzer skriptlari, `assets/i18n.js` ni `build.mjs` yaratadi. knip va Prettier ham shu papkani o'tkazib yuboradi |

## Prettier

`.prettierrc.json`: `singleQuote: true`, `printWidth: 120`, `trailingComma: "all"` (qolganlari Prettier 3 standarti: nuqta-vergul, 2 probel, LF). Mavjud uslubga mos: kodda 6666 qator bittalik va 219 qator qo'shtirnoqli, tab yo'q.

`printWidth` tanlovi (JS/TS fayllarda Prettier o'zgartiradigan qatorlar soni bo'yicha o'lchandi):

| printWidth | O'zgargan fayl | diff qatorlari |
| ---------- | -------------- | -------------- |
| 100        | 175            | 14112          |
| 120        | 157            | 10324          |
| 140        | 153            | 8684           |
| 160        | 150            | 7985           |

120 dan kengi kamroq foyda beradi. Kod zich yozilgani sababli (`try { … } catch { … }` bir qatorda) har qanday kenglikda fayllarning ko'pi o'zgaradi.

Natija (shu hisobot bilan): 493 ta kuzatiladigan fayldan 359 tasini Prettier tekshiradi, 33 tasi e'tiborsiz, qolgani Prettier formatlamaydigan turlar (png va boshqalar). Formatlangan: **272 fayl** (ts 140, md 109, css 9, mjs 7, json 3, yml 3, cjs 1), +9066 / −3483 qator.

`.prettierignore` (Prettier ildizdagi `.gitignore` ni ham o'qiydi, ichki papkalardagi `.gitignore` ni o'qimaydi):

| Yo'l                                                                             | Sababi                                                                                                                                                                                                                   |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `pnpm-lock.yaml`                                                                 | pnpm yozadi                                                                                                                                                                                                              |
| `packages/tokens/src/tokens.css`                                                 | `build-css.mjs` yaratadi, `--check` baytma-bayt solishtiradi                                                                                                                                                             |
| `docs/reports/05-evals.md`                                                       | `apps/worker/evals/run.ts` yozadi                                                                                                                                                                                        |
| `e2e/test-results/`, `e2e/playwright-report/`                                    | e2e natijalari. Ular `e2e/.gitignore` da bor, lekin Prettier ichki `.gitignore` ni o'qimaydi: lokal `pnpm e2e` dan keyin `format:check` `e2e/test-results/.last-run.json` ga yiqilgan edi                                |
| `apps/worker/prompts/`                                                           | Prompt matnlari ishlash paytida o'qiladi (`apps/worker/src/prompts.ts`): format modelga boradigan matnni o'zgartiradi                                                                                                    |
| `docs/STATUS.md`                                                                 | Vazifa shartiga ko'ra tegilmaydi                                                                                                                                                                                         |
| `docs/design/mockups/`                                                           | Muzlatilgan prototip (yuqoriga qarang)                                                                                                                                                                                   |
| `apps/desktop/src/renderer/index.html`                                           | `apps/desktop/test/csp.test.ts` CSP `<meta>` tegini bir qatorli regex bilan o'qiydi. Prettier tegni bir necha qatorga bo'lib, `/>` qo'shdi va 2 ta test yiqildi                                                          |
| `apps/desktop/src/renderer/app/main.ts`, `fixtures/demo.ts`, `ipc/demoBridge.ts` | Formatlangandan keyin P3 qoidasidan (`renderer-structure.test.ts`, 200 qator) oshadi: 214, 227, 260. Hech bir `printWidth` yordam bermaydi (160 da ham `main.ts` 209). Egasi qarori: fayllar bo'linguncha formatlanmaydi |

### Mantiq o'zgarmaganining isboti (2-commit)

1. Kuzatiladigan 228 ta `.ts/.js/.mjs/.cjs/.json` faylning hammasi formatdan oldin va keyin bir xil kanonik shaklga ega. JS/TS esbuild orqali qayta chop etildi (`minifyWhitespace`, izohsiz), JSON `JSON.parse` qilinib qayta yozildi. `diff -r` natijasi 0 qator.
2. Desktop build (`main`, `preload`, renderer JS va CSS) xuddi shu normalizatsiyadan keyin bir xil. Build qilingan `index.html` asset hash nomlaridan boshqa jihatdan bir xil.
3. 3 ta YAML fayl bir xil ma'lumotga parse bo'ladi. 109 ta Markdown faylning so'zlari o'zgarmagan (belgilash belgilari va bo'shliqlarsiz solishtirildi). Bitta istisno bor: `docs/contract-requests/ui-next.md` dagi TypeScript parchasiga `;` qo'shilgan (Prettier Markdown ichidagi kod blokini ham formatlaydi).

## Lint xatolari

Yakuniy config bilan (1-commitdan keyin) **14 ta xato** topildi. Hammasi `error`, avtomatik tuzatiladigani 0 ta. Qoralama config (`.cjs` bloki, `^_` va mockups istisnosisiz) 19 ta topgan edi: qolgan 5 tasini config'ning o'zi hal qildi (`team-mcp.cjs` `no-require-imports`, `room.ts` `_c`/`_L`, mockups'dagi `room.js` `no-unused-expressions` va `check.mjs` `no-empty`).

14 ta xatodan 7 tasi koddagi tuzatish, 7 tasi asosli inline izoh bilan yopildi:

| Fayl                                     | Qoida                                     | Nima qilindi                                                                                                                       |
| ---------------------------------------- | ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `apps/desktop/test/manager.test.ts`      | `no-unused-vars` (`mkdir`)                | Importdan olib tashlandi                                                                                                           |
| `apps/desktop/test/runtime-next.test.ts` | `no-unused-vars` (`FAST`)                 | Importdan olib tashlandi                                                                                                           |
| `apps/worker/test/run.test.ts`           | `no-unused-vars` (`planReply`)            | Importdan olib tashlandi                                                                                                           |
| `packages/world/src/draw.ts`             | `no-unused-vars` (`type Slot`)            | Importdan olib tashlandi                                                                                                           |
| `packages/world/src/room.ts`             | `no-unused-vars` (`BOOKS`)                | O'chirildi: `git grep -nw BOOKS` faqat ta'rifning o'zini topdi                                                                     |
| `apps/desktop/test/real.test.ts`         | `prefer-const` (`manager`)                | `let manager!` + keyinroq tayinlash → `const manager = …`. Orada o'qilmaydi                                                        |
| `apps/worker/test/regressions.test.ts`   | `prefer-const` (`cancel`)                 | `const cancel: () => Promise<void> = …` `run` dan keyin. `setup` dagi closure uni faqat `run.start` paytida chaqiradi              |
| `apps/desktop/test/harness.ts` (3)       | `no-explicit-any`                         | Inline izoh: IPC va JSON-RPC javoblari kanalga qarab farq qiladi, `unknown` testlarda o'nlab xato beradi                           |
| `e2e/helpers/test.ts` (2)                | `no-empty-pattern`                        | Inline izoh: Playwright fixture bog'liqliklarini shu `({}, use)` destrukturizatsiyadan o'qiydi, uni o'zgartirib bo'lmaydi          |
| `apps/desktop/test/real.test.ts`         | `no-control-regex`                        | Inline izoh: terminal escape ketma-ketliklarini (ESC … BEL) tozalaydi. `src/main/reopenSmoke.ts` da ham xuddi shunday izoh bor edi |
| `apps/desktop/src/main/index.ts`         | `no-useless-assignment` (`let bytes = 0`) | Inline izoh: vazifa `src/main` mantig'iga tegishni man qiladi. Tuzatish Runtime agentiga (pastga qarang)                           |

Natija: 0 xato, 0 ogohlantirish, 9 ta bostirilgan xabar (oldindan bor 2 ta + yangi 7 ta).

## knip

`knip.json`: `ignoreExportsUsedInFile: true`, `ignore: ["docs/design/mockups/**"]`, `workspaces.e2e.ignoreDependencies: ["electron"]`. Electron kirish nuqtalari va vitest/playwright fayllarini knip plaginlari o'zi topdi: `apps/desktop` da "ishlatilmaydigan fayl" chiqmadi.

Sozlamasiz birinchi ishga tushirish: 6 ta fayl, 2 ta devDependency, 23 ta eksport, 17 ta eksport qilingan tur.

| Topilma                                                                                                                                           | Qaror                                                                                                                                                                                           |
| ------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 6 ta fayl `docs/design/mockups/` da (`assets/*.js`, `build.mjs`, `check.mjs`)                                                                     | E'tiborsiz: HTML `<script>` bilan yuklanadi yoki qo'lda `node` bilan ishga tushiriladi, knip HTML'ni o'qimaydi                                                                                  |
| `electron` (`e2e/package.json`)                                                                                                                   | E'tiborsiz: e2e binarni `createRequire(apps/desktop/package.json)('electron')` orqali topadi, e2e'dagi yozuv shu versiyani mahkamlaydi. O'chirish bog'liqlikni o'zgartiradi (vazifa man qiladi) |
| `prettier` (root)                                                                                                                                 | Soxta topilma: `.prettierrc.json` va skriptlar qo'shilgach yo'qoldi                                                                                                                             |
| 36 ta eksport/tur, faqat o'z faylida ishlatiladi (11 eksport va 5 tur `apps/desktop/src/main` da, masalan `HOOK_EVENTS`, `DB_FILE`, `TaskStatus`) | `ignoreExportsUsedInFile`: bu o'lik kod emas, faqat ortiqcha `export`. `src/main` ga tegish man, `export` ni olib tashlash Runtime/UI egalariga tavsiya                                         |
| `demoSnapshot()` (`apps/desktop/src/renderer/fixtures/demo.ts`)                                                                                   | **O'chirildi**: `git grep -n demoSnapshot` faqat ta'rifni topdi. Faqat shu yerda ishlatilgan `AgentEvent` tur importi ham olib tashlandi                                                        |
| `type Orchestrator` (`apps/worker/src/orchestrator/orchestrator.ts`)                                                                              | **O'chirildi**: `git grep` 0 ta ishlatilish. `jobs.ts` va test faqat `createOrchestrator` ni oladi                                                                                              |
| `type MemoryStore` (`apps/worker/src/testing/memoryStore.ts`)                                                                                     | **O'chirildi**: 0 ta ishlatilish, 12 ta import qiluvchi faqat `createMemoryStore` ni oladi                                                                                                      |
| `interface Pose` (`packages/world/src/people.ts`)                                                                                                 | **O'chirildi**: 0 ta ishlatilish. `index.ts` `people.js` dan faqat `LOOKS, lookFor, roleMark` ni chiqaradi, eksport qilinadigan `Pose` esa `behavior.ts` dagi boshqa tur                        |

## CI: `.github/workflows/lint.yml`

`ci.yml` ga tegilmadi. Yangi ish oqimi `ci.yml` dagi bilan bir xil sozlamani ishlatadi (`actions/checkout@v7`, `pnpm/action-setup@v4` 12.25.1, `actions/setup-node@v7` `.nvmrc` va pnpm keshi bilan, `pnpm install --frozen-lockfile`), keyin `pnpm lint`, `pnpm format:check`, `pnpm knip` ni ishga tushiradi. Bittasi yiqilsa ham qolganlari ishlaydi, shunda bitta ishga tushirishda hamma muammo ko'rinadi. Ruxsat: `contents: read`.

Trigger `ci.yml` dagidek: har bir `pull_request` va `main` ga `push`. Har branch push'ida ishlatilsa, PR'da har tekshiruv ikki marta ishlaydi. CI natijasi PR sahifasida.

## Tekshiruv (har bosqichdan keyin)

Zanjir: `pnpm install --frozen-lockfile`, `pnpm lint`, `pnpm format:check`, `pnpm knip`, `pnpm typecheck`, `pnpm test`, `pnpm build`. Har biri alohida ishga tushirildi, natija chiqish kodi bilan.

| Buyruq             | 1-commitdan keyin    | 2-commitdan keyin    | 3-commitdan keyin |
| ------------------ | -------------------- | -------------------- | ----------------- |
| `install --frozen` | 0                    | 0                    | 0                 |
| `lint`             | 1 (14 xato)          | 1 (14 xato)          | **0**             |
| `format:check`     | 1 (272 fayl)         | **0**                | **0**             |
| `knip`             | 1 (1 eksport, 3 tur) | 1 (1 eksport, 3 tur) | **0**             |
| `typecheck`        | 0                    | 0                    | **0**             |
| `test`             | 0                    | 0                    | **0**             |
| `build`            | 0                    | 0                    | **0**             |
| `pnpm e2e` (lokal) | —                    | —                    | **0** (13/13)     |

1-commit ustunidagi `format:check` soni yakuniy 1-commit daraxtida (`git archive`) qayta o'lchandi: amend'dan oldin 276 edi, chunki o'shanda 4 ta renderer fayli hali e'tiborsiz emas edi. e2e (13/13) 3-commitning fixup'dan oldingi holatida ishga tushirildi, undan keyingi farq faqat `.prettierignore` va shu hisobotda.

Testlar (uchala bosqichda bir xil): worker 125, shared 85, tokens 5, world 58, desktop 216 o'tdi, 2 o'tkazib yuborildi (`test/real.test.ts`, `AGENTLOUNGE_REAL=1` kerak). **Jami 489 o'tdi, 2 o'tkazib yuborildi.**

2-commitning birinchi urinishida `pnpm test` 3 ta testni yiqitdi: `csp.test.ts` (2) va `renderer-structure.test.ts` (1). Sabablari yuqorida, `.prettierignore` jadvalida. Testlar o'zgartirilmadi: o'sha 4 fayl `.prettierignore` ga qo'shildi (egasi tanladi) va 1-commit push'dan oldin `--amend` qilindi.

3-commitdan keyin lokal `pnpm e2e` (13/13) yaratgan `e2e/test-results/.last-run.json` tufayli `format:check` 1 qaytardi. e2e natija papkalari `.prettierignore` ga qo'shildi (push'dan oldin 1-commit'ga `--fixup` bilan). Shundan keyin butun zanjir qayta ishga tushirildi, natija yuqoridagi jadvalda.

UI o'zgarishi yo'q (renderer JS/CSS bundle'lari normalizatsiyadan keyin bir xil, `index.html` tegilmagan), shuning uchun 1440x900 va 375px skrinshotlar olinmadi.

## Qilinmagan ishlar va keyingi qadamlar

- **UI agenti:** `app/main.ts`, `fixtures/demo.ts`, `ipc/demoBridge.ts` ni 200 qatordan pastga bo'lish (formatlangandan keyin ham shu chegarada qolishi kerak) va har birini `.prettierignore` dan olib tashlash. `panels/changes.ts` formatlangandan keyin 198 qator, chegaraga juda yaqin. `index.html`: `csp.test.ts` regex'i ko'p qatorli `<meta>` ni o'qiy olsa, faylni ham formatlash mumkin bo'ladi.
- **Runtime agenti:** `apps/desktop/src/main/index.ts` `runAgentSmoke` dagi `let bytes = 0` → `let bytes: number` (yoki `const`) va inline izohni olib tashlash. `src/main` da faqat o'z faylida ishlatiladigan 11 eksport va 5 turdan ortiqcha `export` ni olib tashlash (ixtiyoriy).
- **AGENTS.md egasi:** "Tekshirish" bandiga `pnpm lint && pnpm format:check && pnpm knip` ni qo'shish. Endi har PR `lint.yml` dan o'tishi kerak, shuning uchun agentlar commit'dan oldin `pnpm format` ni ishga tushirishi kerak.
- `typescript-eslint` type-aware qoidalari yoqilmadi (yuqoriga qarang).
- `docs/design/mockups/` lint va format qilinmagan.
- `ecc` plaginining config-protection hook'i `eslint.config.mjs` va `.prettierignore` ni Write/Edit asbobi bilan yozishni blokladi. Egasining ruxsati bilan ikkala fayl shell orqali yozildi. Mazmuni yuqorida.
