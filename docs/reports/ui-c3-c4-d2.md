# Birinchi ochilish ekrani, maxfiylik matni, terminal alohida yorliqda: hisobot

Branch `agent/ui-c3-c4-d2`, 2026-12-06. Asos: `main` @ `10d62db`, keyin `main` @ `4d308db` (PR #34–#37) bilan birlashtirildi. Vazifa: egasining rejasi, C3, C4 va D2 bandlari.

## Nima qilindi

### C4. Maxfiylik

- `README.md` ga "Maxfiylik" bo'limi qo'shildi:
  - Olam o'zi hech qanday serverga ma'lumot yubormaydi: telemetriya, statistika va avtomatik yangilanish yo'q;
  - ishchilar Claude Code orqali ishlaydi, shuning uchun so'rovlar, chat va ishchilar o'qigan fayllar mazmuni Anthropic'ga ketadi;
  - Olam Claude'ning kirish ma'lumotlarini o'qimaydi va global sozlamalarga tegmaydi;
  - ma'lumotlar faqat shu kompyuterda saqlanadi.
- `docs/install.md` ga qisqa "Maxfiylik" bo'limi qo'shildi; u README'ga havola beradi.
- Ilovada menyu (⋯) → "Ma'lumot" bandi qo'shildi. Panel README bilan bir xil 4 bandni o'zbek, ingliz va rus tilida ko'rsatadi.
- Imlo tekshiruvi o'chirildi (`apps/desktop/src/main/index.ts`). Sabab: Linux'da Chromium Hunspell lug'atini Google serveridan (`redirector.gvt1.com`) yuklab oladi. Bu o'chirilmasa, "hech narsa yubormaydi" degan gap noto'g'ri bo'lardi. O'lchov natijalari:
  - faqat `webPreferences.spellcheck: false` bilan lug'at baribir yuklandi: bo'sh profilda `Dictionaries/en-US-10-2.bdic` (452 KB) paydo bo'ldi;
  - `session.setSpellCheckerEnabled(false)` qo'shilgandan keyin ham yuklandi, tarmoq jurnalida `redirector.gvt1.com` va `*.gvt1.com` ko'rindi;
  - `session.setSpellCheckerLanguages([])` qo'shilgach, yuklash to'xtadi. Hozir uchalasi ham turibdi.
- Ilova kodida boshqa tashqi ulanish yo'qligi tekshirildi. Grep natijasi:
  - hook `curl` va team MCP `fetch` faqat `127.0.0.1` ga boradi;
  - `hookSelfTest` ham `127.0.0.1` ga boradi;
  - `claude.com/claude-code` faqat matnda uchraydi.

### C3. Birinchi ochilish ekrani (`src/renderer/welcome.ts`)

- Ilova ochilganda `doctor.run` ishga tushadi va 3 qadam ko'rsatiladi:
  1. Claude Code o'rnatilgan. Topilmasa, `claude.com/claude-code` manzili matnda beriladi va "Manzilni nusxalash" tugmasi chiqadi. Oddiy havola qo'yilmadi, chunki ilova oynasida navigatsiya bloklangan va havola hech narsa qilmaydi.
  2. Claude Code'ga kirilgan. Kirilmagan bo'lsa: "Terminalda claude buyrug'ini ishga tushiring va akkauntingizga kiring".
  3. Loyiha papkasi. "Ishchi qo'shish" tugmasi faqat 1 va 2 tayyor bo'lganda yoqiladi. U welcome'ni yopadi va T2 papka tanlash dialogini ochadi, shuning uchun dialoglar ustma-ust chiqmaydi.
- Qadamlarni faqat `claude_installed` va `claude_logged_in` tekshiruvlari belgilaydi. `hooks_work` yoki `node_pty` buzilgan bo'lsa, bitta qator chiqadi va u "Tekshiruv" panelini ochadi. `global_hooks` va `pnpm` bu ekranda ko'rsatilmaydi.
- Belgi `localStorage` dagi `olam.welcomed` kalitida saqlanadi. U har qanday yopishda qo'yiladi: "Keyinroq", Escape, "Ishchi qo'shish" yoki "Tekshiruvni ochish".
- Mavjud foydalanuvchi (`agents.list` yoki `projects.list` bo'sh emas) bu ekranni ko'rmaydi va unga ham belgi qo'yiladi.
- `doctor.run` faqat `claude --version` va `claude auth status` ni chaqiradi. Model so'rovi yo'q, shuning uchun limit sarflanmaydi.
- Demo rejimda ekran faqat `?welcome` parametri bilan chiqadi. `?doctor=noclaude|nologin|nopty` xato holatni ko'rsatadi (skrinshotlar uchun).

### D2. Terminal alohida yorliqda

- `#terminal` ofis ostidan olib tashlandi va o'zining `#pane-terminal` qismiga ko'chdi.
- Keng ekranda o'ng ustun ustida "Ofis | Terminal" yorliqlari bor, chat chapda doim ko'rinadi. 900px va undan torda yorliqlar "Chat | Ofis | Terminal".
- Terminal to'liq balandlikda. Ofis ostidagi bo'sh joy yo'qoldi.
- "Terminal" yorlig'i faqat ishchi tanlanganda yoqiladi.
- Ishchini tanlash yoki yangi ishchi qo'shish terminal yorlig'ini ochadi. Ofisga qaytish bitta bosish: "Ofis" yorlig'i yoki ×.
- Terminal xterm ochilishidan oldin ko'rinadigan qilinadi, chunki yashirin quti 0 kenglikda bo'ladi. Yorliqqa qaytilganda ResizeObserver `fit` ni qayta hisoblaydi.
- Yig'ish/yoyish tugmasi (▾/▴) va uning matnlari olib tashlandi.
- Tor oynada "Chat" tanlanib, keyin oyna kengaytirilsa, yorliq "Ofis" ga o'tadi.

## Egalik bo'yicha eslatma

Ikki o'zgarish UI papkalaridan tashqarida. Ikkalasi ham rejaning C4 bandi talab qilgani uchun shu PR'ga kiritildi:

- `apps/desktop/src/main/index.ts` (Runtime): `spellcheck: false` qatori va izoh.
- `README.md` va `docs/install.md` (Release): "Maxfiylik" bo'limlari. Rejada C4 "UI (ilova) va Release/hujjat (README)" deb yozilgan.

Agar egasi alohida PR'ni afzal ko'rsa, bu fayllarni ajratib berish mumkin.

## Qanday tekshirildi

- `pnpm install --frozen-lockfile` → exit 0.
- `pnpm typecheck` → exit 0.
- `pnpm build` → exit 0.
- `pnpm -r --workspace-concurrency=1 run test` → exit 0:
  - worker 49, shared 37, world 22;
  - **desktop 179 o'tdi**, 2 o'tkazib yuborildi (`real.test.ts`). `main` da 169 edi, +10 test `test/welcome.test.ts` dan;
  - tokens: `tokens.css is up to date`, kontrast WCAG AA;
  - jami 287 o'tdi.
- `test/welcome.test.ts` (10 test) quyidagilarni tekshiradi:
  - qadam holatlari: tekshiruvdan oldin; Claude yo'q; kirilmagan; tayyor; hooks yoki pty buzilgan;
  - ekran qachon chiqishi: yangi foydalanuvchi bir marta; ishchi yoki papkasi bor foydalanuvchi hech qachon; demo faqat `?welcome` bilan;
  - barcha yangi matnlar uz/en/ru da bor; o'rnatish yordamida manzil, maxfiylikda "Anthropic" so'zi bor; ▾/▴ matnlari olib tashlangan.
- Renderer bundle'ida zod yo'q (`ZodError` soni 0). `welcome.ts` `@olam/shared` dan faqat tur import qiladi.
- Yig'ilgan `out/main/index.js` da `spellcheck` bor (1 marta).
- **Demo rejim:** yig'ilgan renderer headless Chrome'da 1440x900 va 375px o'lchamda ochildi, CDP bilan boshqarildi:

  | Holat                       | Natija (1440 va 375 bir xil)                                                          |
  | --------------------------- | ------------------------------------------------------------------------------------- |
  | `?welcome&doctor=noclaude`  | qadamlar `fail, wait, wait`, "Ishchi qo'shish" o'chiq                                 |
  | `?welcome&doctor=nologin`   | qadamlar `ok, fail, wait`, tugma o'chiq                                               |
  | `?welcome` (hammasi tayyor) | qadamlar `ok, ok, ok`, tugma yoqiq, "boshqa muammo" qatori yo'q                       |
  | Escape (`dialog.close()`)   | yopildi, `olam.welcomed = 1`                                                          |
  | "Ishchi qo'shish"           | welcome yopildi, qo'shish dialogi ochildi                                             |
  | `?panel=about`              | sarlavha "Ma'lumot", 4 band; en va ru matnlari ham tekshirildi                        |
  | Ofis (tanlov yo'q)          | ofis 1040x806 (375 da 375x714), "Terminal" yorlig'i o'chiq                            |
  | Ali tanlandi                | terminal yorlig'i ochildi: 1040x770 va **133 ustun** (375 da 375x666 va **48 ustun**) |
  | Ofis → Terminal             | terminal qayta o'lchandi, yana 133 va 48 ustun                                        |
  | ×                           | ofisga qaytdi, ofis qayta chizildi (1040x806), "Terminal" o'chiq                      |

- **Haqiqiy ilova (AppImage):**
  - Sharoit: `pnpm run dist:linux` bilan yig'ildi. `OLAM_USER_DATA` bo'sh vaqtinchalik papkaga yo'naltirildi. `PATH` dan `claude` olib tashlandi, shuning uchun `claude` umuman ishga tushmadi.
  - 1-ochilish: welcome ochiq, qadamlar `fail, wait, wait`, belgi yo'q. "Keyinroq" bosildi: welcome yopildi, `olam.welcomed = 1`.
  - 2-ochilish (xuddi shu profil): welcome ochilmadi, qadamlar chizilmadi, belgi `1`.
  - Jurnalda `doctor` `claude_installed failed` yozdi, xato yoki crash yo'q.
- **Tarmoq (haqiqiy ilova):**
  - Sharoit: AppImage bo'sh profil bilan, `claude` ishga tushmagan holda `--log-net-log` bilan 30 soniyadan ortiq ishladi.
  - Yakuniy build: jurnalda 13 hodisa, **birorta ham host yo'q**; `Dictionaries` papkasi bo'sh.
  - Oldingi build (`setSpellCheckerLanguages([])` siz): faqat `redirector.gvt1.com` (12 hodisa) va `*.gvt1.com` (9 hodisa).
  - Bu jurnal Chromium tarmoq xizmatini qamraydi. Main jarayondagi Node so'rovlari unda ko'rinmaydi; ular kod grep'i bilan tekshirildi.
- `crashReporter`, `autoUpdater` va `electron-updater` kodda yo'q. Crashpad papkasi Electron'ning o'zi yaratadi, yuklash manzili berilmagan.
- Smoke yo'llari (`OLAM_SMOKE` va boshqalar) faqat `capturePage` qiladi, DOM'ni o'qimaydi. Toza profilda skrinshotda welcome ko'rinadi, buni kutish kerak.
  - Eslatma: birinchi urinishda 1-jarayon to'xtamagan va 2-sinov unga ulangan edi. Bu payqalib, jarayonlar to'xtatildi va 2-ochilish qayta, to'g'ri qilindi.

### Skrinshotlar

![1440: Claude topilmadi](ui-c3-c4-d2-shots/welcome-noclaude-1440.png)
![375: Claude topilmadi](ui-c3-c4-d2-shots/welcome-noclaude-375.png)
![1440: kirilmagan](ui-c3-c4-d2-shots/welcome-nologin-1440.png)
![375: hammasi tayyor](ui-c3-c4-d2-shots/welcome-ok-375.png)
![375: ruscha](ui-c3-c4-d2-shots/welcome-ru-375.png)
![Haqiqiy ilova, bo'sh profil, claude yo'q](ui-c3-c4-d2-shots/real-welcome-1280.png)
![1440: Ma'lumot paneli](ui-c3-c4-d2-shots/about-1440.png)
![375: About (inglizcha)](ui-c3-c4-d2-shots/about-en-375.png)
![1440: Terminal yorlig'i](ui-c3-c4-d2-shots/terminal-1440.png)
![375: Terminal yorlig'i](ui-c3-c4-d2-shots/terminal-375.png)
![375: Ofis yorlig'i, Terminal o'chiq](ui-c3-c4-d2-shots/office-375.png)

## Nima qilinmadi

- **Haqiqiy ilovada "kirilmagan" va "tayyor" holatlari sinalmadi.** Ikkalasi uchun ham `claude` ni ishga tushirish kerak. "Kirilmagan" holati uchun bo'sh HOME bilan `claude auth status` chaqiriladi; `AGENTS.md` bo'yicha haqiqiy `claude` foydalanuvchi ruxsatisiz ishga tushirilmaydi. Bu holatlar demo va unit testlarda tekshirildi.
- **Mavjud foydalanuvchi yo'li haqiqiy ilovada sinalmadi.** Bunda ishchi yoki papkasi bor profilda welcome chiqmasligi kerak. Profilga papka qo'shish uchun native dialog yoki haqiqiy ishchi kerak. Mantiq unit testda tekshirildi (`shouldShowWelcome`).
- **"Manzilni nusxalash" haqiqiy ilovada bosilmadi.** Electron'da `navigator.clipboard` ruxsati sinalmagan. Rad etilsa, manzil yuqoridagi matnda ko'rinib turadi.
- **Tarmoq faqat `claude` yo'q holatda o'lchandi.** `claude` bor bo'lsa, doctor `claude auth status` ni chaqiradi. Bu Claude Code'ning o'z jarayoni, Olam emas, shuning uchun matndagi "Claude Code orqali" bandiga kiradi. Windows va macOS'da o'lchanmadi.
- `docs/STATUS.md` ga tegilmadi. U PR #35–#37 da yangilangan; bu PR birlashgach, C3, C4 va D2 qatorini qo'shish kerak.
