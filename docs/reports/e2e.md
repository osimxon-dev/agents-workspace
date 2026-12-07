# P2: Electron uchun end-to-end testlar (Playwright)

Branch: `agent/e2e`. Asos: `main` @ `c861aa6`, keyin `5fd57a1` (#53–#55) bilan birlashtirilib qayta tekshirildi. Sana: 2026-12-06.

## Nima qilindi

- Yangi workspace paketi `e2e/` (`@agentlounge/e2e`, private), `pnpm-workspace.yaml` ga qo'shildi.
  - `e2e/tests/`: 8 ta spec fayl, **13 ta test**.
  - `e2e/helpers/app.ts`: ilovani ochish va yopish (`_electron.launch`, `apps/desktop` papkasi orqali, ya'ni `apps/desktop/out` build'i), izolyatsiya muhiti, umumiy kutish shartlari.
  - `e2e/helpers/test.ts`: Playwright fixture. Har testga yangi vaqtinchalik profil beradi, test oxirida uni o'chiradi. Har ochilishga trace yozadi; test yiqilsa trace va har ochiq oynaning skrinshotini biriktiradi.
  - `e2e/helpers/i18n.ts`: ilovaning o'z `locales/*.json` fayllaridan kutilgan matnni oladi.
  - `e2e/fixtures/bin/claude`: soxta `claude` skripti.
  - `playwright.config.ts`, `tsconfig.json`, `.gitignore` (`test-results/`, `playwright-report/`).
- Ildiz skripti `pnpm e2e` qo'shildi. `pnpm test` e2e'ni ishga tushirmaydi, chunki paketda `test` skripti yo'q. `pnpm typecheck` e2e'ni ham tekshiradi.
- `.github/workflows/ci.yml` ga alohida `e2e` job qo'shildi: ubuntu-24.04, install, `pnpm build`, Chromium sandbox uchun `sysctl`, Xvfb, `xvfb-run -a pnpm e2e`. Yiqilsa `e2e/test-results` va `e2e/playwright-report` `e2e-results` artifact bo'lib yuklanadi.
- `docs/development/testing.md` ga e2e bo'limi qo'shildi: qanday ishga tushiriladi, izolyatsiya, soxta `claude`, yiqilganda nima qilish.
- `apps/desktop/src` va `docs/STATUS.md` ga tegilmadi.

## Izolyatsiya

- Har test `mkdtemp` bilan o'z vaqtinchalik papkasini oladi. Unga `AGENTLOUNGE_USER_DATA`, `HOME`, `XDG_CONFIG_HOME`, `XDG_DATA_HOME` va `XDG_CACHE_HOME` yo'naltiriladi; test oxirida papka o'chiriladi (sinovlardan keyin `/tmp` da 0 ta qoldiq qoldi).
- `HOME` va `XDG_CONFIG_HOME` nima uchun alohida:
  - doctor `~/.claude/settings.json` ni o'qiydi;
  - `migrateUserData` yangi profilda baza bo'lmasa `~/.config/Olam` ni nusxalaydi.

  Ikkalasi ham faqat test papkasiga qaraydi, egasining haqiqiy profili hech qachon o'qilmaydi.

- Meros muhitdan quyidagilar olib tashlanadi:
  - `AGENTLOUNGE_*` va `OLAM_*` (aks holda `applyLegacyEnv` eski smoke o'zgaruvchisini tiklab yuborishi mumkin);
  - `ELECTRON_*` (`ELECTRON_RENDERER_URL`, `ELECTRON_RUN_AS_NODE`);
  - `CLAUDE*` va `ANTHROPIC_*`.
- PATH boshiga `e2e/fixtures/bin` qo'yiladi. U yerdagi soxta `claude`:
  - faqat `--version` va `auth status` ga javob beradi (o'rnatilgan va kirilgan deb aytadi);
  - boshqa har qanday chaqiruvni rad etadi (exit 64);
  - har chaqiruvni test papkasidagi logga yozadi.

  Testlar shu log orqali faqat shu ikki chaqiruv bo'lganini tekshiradi.

- Haqiqiy `claude` ishga tushirilmadi, tarmoqqa chiqilmadi. `COREPACK_ENABLE_NETWORK=0` ham qo'yilgan: doctor `pnpm --version` ni chaqiradi va corepack shim'i bo'sh `HOME` da yuklab olishga urinmasligi kerak.

## Testlar ro'yxati

| #   | Fayl                 | Test                                                           | Nimani tekshiradi                                                                                                                                                                                                                                                                                                                                                                                                           |
| --- | -------------------- | -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `launch.spec.ts`     | opens the real app window…                                     | Sahifa va `BrowserWindow` sarlavhasi `AgentLounge · 0`. Sarlavha `AgentLounge` (demo emas). `window.agentlounge` bor, `require` yo'q. Doctor soxta `claude` orqali ishlagan. Birinchi yuklashdan boshlab renderer'da konsol xatosi va `pageerror` yo'q (istisno pastda)                                                                                                                                                     |
| 2   | `welcome.spec.ts`    | first open shows the welcome steps…                            | Toza profilda `#welcome` ochiladi, sarlavha "Xush kelibsiz". 3 qadamning hammasi `data-state=ok`, "Ishchi qo'shish" yoqilgan. Soxta `claude` faqat `--version` va `auth status` ni ko'rgan. "Keyinroq" bosilganda dialog yopiladi va `agentlounge.welcomed=1`. Qayta ochilganda dialog chiqmaydi                                                                                                                            |
| 3   | `welcome.spec.ts`    | Escape closes the welcome dialog…                              | Escape dialogni yopadi va "ko'rildi" belgisi yoziladi                                                                                                                                                                                                                                                                                                                                                                       |
| 4   | `welcome.spec.ts`    | "Add worker" in the welcome dialog…                            | Welcome'dagi "Ishchi qo'shish" dialogni yopadi, qo'shish formasi ochiladi va fokus papka maydonida turadi                                                                                                                                                                                                                                                                                                                   |
| 5   | `language.spec.ts`   | switching the language between uz, en and ru…                  | Boshlang'ich til uz. Menyu orqali en → ru → uz almashtiriladi; har safar `html[lang]`, "Ishchi qo'shish", Ofis/Terminal tablari, "Ma'lumot", "Til", menyu `aria-label` va `aria-pressed` tekshiriladi. Menyu yopiladi, fokus ⋯ tugmasiga qaytadi                                                                                                                                                                            |
| 6   | `settings.spec.ts`   | the chosen language is saved…                                  | ru tanlanadi. localStorage va SQLite (`settings.get`) ru bo'lguncha kutiladi, ilova yopilib qayta ochiladi. Natija: UI ruscha, ikkala joyda ham ru, welcome qaytmaydi                                                                                                                                                                                                                                                       |
| 7   | `settings.spec.ts`   | the language saved in the database is used…                    | en tanlanadi, faqat localStorage'dagi nusxa o'chiriladi, ilova qayta ochiladi. UI baribir inglizcha bo'ladi (SQLite yo'li o'zi ishlaydi)                                                                                                                                                                                                                                                                                    |
| 8   | `office.spec.ts`     | the office canvas is sized… and has a drawn picture            | `#office` ko'rinadi. O'lchami konteyner × `devicePixelRatio` ga teng. Piksellar to'liq shaffofmas va 8 tadan ko'p xil rangda (bo'sh yoki bir rangli yuza emas)                                                                                                                                                                                                                                                              |
| 9   | `add-folder.spec.ts` | an empty folder field…                                         | Bo'sh papka maydoni bilan yuborilsa "Papka yoʻlini kiriting." chiqadi, dialog ochiq qoladi, fokus maydonda                                                                                                                                                                                                                                                                                                                  |
| 10  | `add-folder.spec.ts` | a folder that does not exist, or a file…                       | Mavjud bo'lmagan yo'l va oddiy fayl uchun aniq matn chiqadi: "Ishchini qoʻshib boʻlmadi. Papka topilmadi: <to'liq yo'l>…". Dialog ochiq qoladi, tugma qayta ishlaydi, ishchi qo'shilmaydi (`AgentLounge · 0`), `claude` sessiyasi ochilmaydi                                                                                                                                                                                |
| 11  | `csp.spec.ts`        | the built page keeps its Content-Security-Policy…              | Build'dagi CSP meta aynan kutilgan siyosat. `securitypolicyviolation` tinglovchisi init script bilan qo'yiladi va sahifa qayta yuklanadi. So'ng welcome, 3 til, uchala panel (Ma'lumot, Tekshiruv, O'zgarishlar) va qo'shish formasi bilan ishlanadi: 0 buzilish, konsolda "Refused to" yo'q. **Nazorat:** qo'lda qo'shilgan inline `<script>` buzilish sifatida ushlanadi va ishlamaydi, ya'ni detektor haqiqatan ishlaydi |
| 12  | `legacy.spec.ts`     | olam.* settings in browser storage are copied…                 | localStorage'da faqat `olam.locale=en`, `olam.welcomed=1` va `olam.lastFolder` qoldirilib, ilova qayta ochiladi. `agentlounge.*` nusxalari paydo bo'ladi, eski kalitlar joyida qoladi. UI inglizcha, welcome chiqmaydi, qo'shish formasida papka oldindan to'ldirilgan                                                                                                                                                      |
| 13  | `legacy.spec.ts`     | an agentlounge.* value that already exists is not overwritten… | `olam.locale=en` bor, lekin `agentlounge.locale=ru` ham bor: ru saqlanadi va UI ruscha                                                                                                                                                                                                                                                                                                                                      |

Vazifadagi 8 talab: 1 (ochilish, sarlavha, konsol), 2–4 (welcome), 5 (til), 6–7 (sozlamalar), 8 (canvas), 9–10 (yaroqsiz papka), 11 (CSP), 12–13 (`olam.*` → `agentlounge.*`).

## Buyruqlar va natijalar (lokal, Linux, Node 22.23.4, pnpm 12.25.1)

| Buyruq                                                                     | Natija                                                                                                                                                                   |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `pnpm install --frozen-lockfile`                                           | exit 0                                                                                                                                                                   |
| `pnpm typecheck`                                                           | exit 0, 6 paket (`e2e` bilan)                                                                                                                                            |
| `pnpm test`                                                                | exit 0; e2e ishga tushmadi. worker 125, shared 85, tokens 5, world 58, desktop 205 o'tdi + 2 o'tkazib yuborilgan (`real.test.ts`). Jami 478 o'tdi, 2 o'tkazib yuborilgan |
| `pnpm build`                                                               | exit 0 (`copied 0/11 prototype images`: ixtiyoriy art yo'q)                                                                                                              |
| `pnpm e2e`                                                                 | 13 passed (~50 s)                                                                                                                                                        |
| `pnpm e2e --repeat-each=3`                                                 | **39/39 passed** (2.6 min)                                                                                                                                               |
| `pnpm e2e` ketma-ket 3 marta                                               | 13/13, 13/13, 13/13 (50.0 s, 48.2 s, 50.3 s)                                                                                                                             |
| `main` @ `5fd57a1` bilan birlashtirgandan keyin: install, typecheck, build | exit 0                                                                                                                                                                   |
| o'sha: `pnpm test`                                                         | exit 0; desktop 216 o'tdi + 2 o'tkazib yuborilgan (bildirishnoma testlari qo'shilgan), qolganlari o'zgarmagan. Jami 489 o'tdi                                            |
| o'sha: `pnpm e2e --repeat-each=3`                                          | **39/39 passed** (1.8 min)                                                                                                                                               |
| Mutatsiya: soxta `claude` `loggedIn:false` qaytaradi                       | welcome testi yiqildi (`Expected "ok"`, `Received "fail"`). Fayl tiklandi                                                                                                |

| CI 1-urinish (PR #56) | 12/13: `launch.spec.ts` yiqildi, `Expected length: 11, Received length: 0` |
| o'sha yiqilgan run (`47642988025`): artifact | `e2e-results`, 1 011 695 bayt: `test-results/launch-…/window-1.png`, `trace-1.zip`, `error-context.md` va `playwright-report/`. Yiqilganda yuklash ishlashi tasdiqlandi |
| tuzatishdan keyin: `pnpm e2e -g "opens the real app" --repeat-each=5` | 5/5 |
| tuzatishdan keyin: `pnpm e2e --repeat-each=3` | **39/39 passed** (1.5 min) |

**CI'da topilgan poyga.** CI tez mashina, test 663 ms da tugadi. Ilova birinchi yuklashdagi konsol xabarlarini (11 ta yo'q rasm) Playwright tinglovchisi ulanmasidan oldin yozib bo'lgan. Natijada sahifa `0/11` deydi, lekin bitta ham qator ushlanmagan. Demak birinchi yuklashdagi erta xatolar ham o'tkazib yuborilishi mumkin edi va "konsolda xato yo'q" tekshiruvi zaif edi. 11 ta kutilgan qator nazorat vazifasini bajarib, shuni fosh qildi.

Tuzatish: `launch.spec.ts` tinglovchilar ulangandan keyin sahifani qayta yuklaydi va tekshiruvni shu to'liq yuklashda qiladi. Yo'q rasm qatorlari soni aniq tekshiriladi, shuning uchun tinglovchi butun yuklashni ko'rgani ham isbotlanadi. Kutilgan qiymat o'zgartirilmadi.

Lokal beqarorlik: 39 × 4 = 156 ishga tushirishda 0 yiqilish.

**CI (PR #56, `a6e6a14`):** `e2e (Electron, Playwright)` job: `xvfb-run`, 13 passed (22.0 s), job 1m0s. `typecheck & test`, `build AppImage` va `gitleaks` ham pass. Retry o'chirilgan (`retries: 0`), shuning uchun beqarorlik yashirinmaydi.

## Konsol xatosi: bitta aniq istisno (UI agentiga)

Build'da ixtiyoriy prototip art yo'q (`.gitignore`, `LICENSES.md`, `office/assets.ts`). Shu sababli Chromium har yo'q rasm uchun bitta xato yozadi: `Failed to load resource: net::ERR_FILE_NOT_FOUND (file://…/out/renderer/proto/<nom>.png)`. Jami 11 qator.

- Kod bu holatni to'g'ri boshqaradi: `onerror`, ofis kod bilan chiziladi. Lekin rasmiy build'da konsol baribir 11 ta xato bilan ochiladi.
- Test faqat shu 11 ta fayl nomiga mos keladigan qatorlarni ajratadi. Ularning soni sahifaning o'zi xabar qilgan yo'q rasmlar soniga (`<html data-assets="0/11">`) teng bo'lishi shart. Boshqa har qanday konsol xatosi testni yiqitadi.
- **Tavsiya (UI, `apps/desktop/src/renderer/office/assets.ts`):** rasmlar yo'q bo'lsa ularni so'ramaslik. Masalan, build vaqtida yoziladigan manifest yoki bitta tekshiruv fayli orqali. Shunda konsol toza bo'ladi va bu istisnoni olib tashlash mumkin.

## data-testid

Yangi `data-testid` kerak bo'lmadi. Mavjud id va `data-*` atributlari yetarli: `#welcome`, `[data-welcome-*]`, `#add-dialog [data-error]`, `#office`, `[data-lang]`, `#panel [data-panel-close]`, `html[data-assets]`.

## Nima test qilinmadi va nega

- **Haqiqiy `claude` sessiyasi** (ishchi qo'shish, terminal, chat, reja, ruxsatlar): limitni sarflaydi, AGENTS.md bo'yicha ruxsatsiz mumkin emas. Soxta `claude` sessiya so'rovini ataylab rad etadi.
- **"Papka tanlash" tugmasi** (`projects.pick`):
  - OS dialog oynasining o'zini Playwright boshqara olmaydi.
  - Tanlangan yo'l bilan bog'liq oqim ham qamralmagan: yaroqsiz tanlov uchun `add.pickError` xatosi va bekor qilinganda maydon o'zgarmasligi.
  - Buni `src` ga tegmasdan qo'shish mumkin: main jarayonida `app.evaluate` bilan `dialog.showOpenDialog` ni soxtasiga almashtirib, `[data-pick]` ni bosish (keyingi qadam).
  - Hozircha faqat qo'lda yozilgan yo'l sinaldi.
- **`migrateUserData`** (`~/.config/Olam` → yangi profil, `olam.db` → `agentlounge.db`): main jarayonidagi fayl ko'chirish. Unit testlarda bor (desktop, legacy). e2e faqat renderer'dagi localStorage ko'chirishini tekshiradi.
- **AppImage (qadoqlangan ilova):** testlar `apps/desktop/out` ni `electron` binari bilan ochadi, AppImage'ni emas.
- **375px tor oyna va Chat tabi:** vazifada so'ralmagan, keyingi kengaytma bo'lishi mumkin.
- **Windows va macOS:** CI faqat ubuntu-24.04.
- **Lokal `xvfb-run`:** mashinada yo'q, shuning uchun lokal sinovlar haqiqiy displeyda o'tkazildi. CI `xvfb-run` bilan ishlaydi.
