# Renderer'ni mavzuli papkalarga bo'lish (P3): hisobot

Branch `agent/ui-split`, 2026-12-06. Asos: `main` @ `8dc0d4a` (`git fetch && git merge origin/main`: "Already up to date").
Vazifa: `apps/desktop/src/renderer` dagi 23 ta tekis faylni mavzuli papkalarga bo'lish. Xatti-harakat va ko'rinish o'zgarmaydi.

## 1. Boshlang'ich holat (ko'chirishdan oldin)

| O'lchov                                           | Qiymat                                                                                                                                                     |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm install --frozen-lockfile`                  | exit 0                                                                                                                                                     |
| `pnpm typecheck`                                  | exit 0                                                                                                                                                     |
| `pnpm -r --workspace-concurrency=1 run test`      | exit 0: worker 49, shared 37, world 22, **desktop 189** (+2 o'tkazib yuborilgan, `real.test.ts`), tokens `--check` va kontrast o'tdi. **Jami vitest: 297** |
| `pnpm --filter @agentlounge/desktop run build`    | exit 0                                                                                                                                                     |
| `out/renderer` hajmi (`du -sb`)                   | **596 907 bayt**: JS 565 635, CSS 24 178, `index.html` 7 094                                                                                               |
| CSS bundle sha256                                 | `1e88851b…0e207ec4`                                                                                                                                        |
| Renderer bundle'ida `ZodError`                    | 0                                                                                                                                                          |
| `find apps/desktop/src/renderer -type d \| wc -l` | **2** (`renderer`, `fixtures`)                                                                                                                             |
| 200 qatordan uzun fayllar                         | `i18n.ts` 641, `panels.ts` 289, `main.ts` 215                                                                                                              |

### Skrinshot usuli

- Yig'ilgan `out/renderer` nusxasi `python3 -m http.server` bilan `127.0.0.1` da ochildi.
- Headless Chrome DevTools protokoli orqali boshqarildi: Node 22 ning o'zidagi `WebSocket`, qo'shimcha kutubxona yo'q. Bu `ui-c3-c4-d2.md` dagi usul.
- Natija bir xil chiqishi uchun:
  - sana `2026-12-06T09:00:00Z` ga muzlatildi (limit qatoridagi "yangilanish" vaqti va chat soati shunga bog'liq);
  - vaqt zonasi `Asia/Tashkent`;
  - `prefers-reduced-motion: reduce`, ya'ni ofis animatsiyasi to'xtaydi;
  - `?still` parametri bilan demo skripti ishlamaydi;
  - fokus olib tashlandi.
- Barqarorlik tekshiruvi: bir build'dan ikki marta olingan 32 skrinshot orasidagi farq **0 piksel**.
- Holatlar: 1440x900 va 375x812 da 16 holat:
  - talab qilingan 5 holat (`office`, `welcome`, `about`, `terminal`: Ali tanlangan, `chat`: Chat yorlig'i va bitta yuborilgan xabar);
  - ajratiladigan panellar uchun qo'shimcha holatlar: `permissions`, `changes`, `changes&confirm`, `doctor`, `doctor&explain`, qo'shish dialogi, `welcome&doctor=noclaude`;
  - JSON'ga ko'chiriladigan tarjimalar uchun en va ru holatlari: `office-en`, `changes-en`, `welcome-ru`, `doctor-ru`.
- Repoga faqat talab qilingan 10 tasi saqlandi (`ui-split-shots/before-*.png`). Qolgan 22 tasi piksel solishtiruvida ishlatildi; ularning natijasi pastda raqam bilan berilgan.

## 2. Reja (fayllarni o'qib, mas'uliyati bo'yicha)

| Papka       | Mas'uliyati                                                                                                     | Fayllar                                                                |
| ----------- | --------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `app/`      | Kirish nuqtasi va ulash: komponentlarni yaratadi, holatni chizadi, yorliqlar, menyu, matnlar, birinchi ochilish | `main.ts` va undan ajratilganlar                                       |
| `state/`    | DOM'siz holat                                                                                                   | `store.ts`, `types.ts`                                                 |
| `ipc/`      | Main bilan aloqa: haqiqiy va demo bridge, xato matni, preload turi, `STARTUP_PROMPT_TOOL` nusxasi               | `bridge.ts` (+ `demoBridge.ts`), `errors.ts`, `startup.ts`, `env.d.ts` |
| `office/`   | Ofis canvas'i va rasmlarni yuklash                                                                              | `office.ts`, `assets.ts`                                               |
| `chat/`     | Chat paneli, reja kartasi va ularning DOM'siz qoidalari                                                         | `chatView.ts` (+ `planCard.ts`), `chatModel.ts`                        |
| `panels/`   | Bitta `<dialog>` ichidagi ko'rinishlar                                                                          | `panels.ts` (qobiq) + `permissions`, `changes`, `doctor`, `about`      |
| `dialogs/`  | Qo'shish va birinchi ochilish dialoglari                                                                        | `addDialog.ts`, `welcome.ts`                                           |
| `terminal/` | xterm paneli va ranglar                                                                                         | `terminal.ts` (+ `theme.ts`)                                           |
| `agents/`   | Chap ustundagi jamoa: ro'yxat va limit qatori                                                                   | `agentList.ts`, `limits.ts`                                            |
| `i18n/`     | `t()`, til, ko'plik shakli; tarjimalar JSON'da                                                                  | `index.ts`, `locales/uz.json`, `en.json`, `ru.json`                    |
| `styles/`   | `style.css` ning ketma-ket bo'laklari                                                                           | 9 ta `.css`                                                            |
| `legacy/`   | Eski nomdagi (`olam.*`) kalitlarni ko'chirish                                                                   | `legacy.ts`                                                            |
| `fixtures/` | Demo ma'lumotlar                                                                                                | `demo.ts`                                                              |
| `utils/`    | DOM'siz yordamchilar va kichik DOM yordamchilari                                                                | `diff.ts`, `dom.ts`                                                    |

**Taxminiy tuzilmadan farqlar va sababi:**

- `chatModel.ts` `state/` ga emas, `chat/` ga ketadi. Unda faqat chat va reja kartasi qoidalari bor. Uni `chatView`, demo bridge va fixture ishlatadi; agentlar holati (`store`) bilan bog'liq emas.
- `limits.ts` `panels/` ga emas, `agents/` ga ketadi. U `<dialog>` paneli emas: chap ustundagi `#team` ichidagi limit qatorini (`#limit`) yasaydi.
- `index.html` renderer ildizida qoladi. Bu electron-vite'ning standart kirishi, uni `test/csp.test.ts` ham shu joydan o'qiydi. Faqat `<script src>` o'zgaradi.
- `office/` uchun alohida CSS fayli yo'q. Ofisga tegishli qoidalar 4 qator va ular `layout` bo'lagining o'rtasida turibdi.

**CSS qoidasi:**

- `style.css` faqat **ketma-ket bo'laklarga** kesiladi. Qoidalar qayta guruhlanmaydi.
- Sabab: kaskad tartibi muhim. Masalan, `max-width: 900px` bloki `.tabs`, `.split`, `.bar` dan keyin turishi shart.
- Bo'laklar `app/main.ts` dan avvalgi tartibda ulanadi. `xterm.css` avvalgidek `terminal.ts` dan ulanadi.
- Tekshiruv: yig'ilgan CSS sha256 bo'yicha avvalgisi bilan bayt-ma-bayt bir xil bo'lishi kerak.

**i18n qoidasi:**

- JSON fayllar qo'lda emas, skript bilan eski `DICTS` dan yasaladi.
- Keyin `git show` dagi eski `i18n.ts` bilan chuqur solishtiriladi.
- `type Dict = typeof uz`, `en` va `ru` shu turga tekshiriladi.
- `t(key: string)` va `DICTS: Record<Locale, Record<string, string>>` o'zgarmaydi.

**Commit tartibi** (git rename'ni ko'rishi uchun ko'chirish va katta tahrir alohida commit'da):

1. Faqat `git mv` va import yo'llari.
2. i18n → JSON.
3. CSS bo'laklari.
4. `panels.ts` ni bo'lish.
5. `main.ts`, `chatView.ts`, `bridge.ts` va `terminal.ts` dan ajratish.
6. Testlar.
7. Hisobot.

## 3. Nima qilindi: eski → yangi

Ko'chirishlar `git mv` bilan qilindi. `git diff -M origin/main` 18 faylni rename deb ko'radi (`R050`–`R100`). Bo'lingan fayllar (`i18n.ts`, `panels.ts`, `style.css`) yangi fayl bo'lib ko'rinadi, chunki ularning birorta bo'lagi eski faylning yarmidan katta emas.

| Eski fayl (qator)       | Yangi joy (qator)                                                                                                                                                                                                                   |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `main.ts` (215)         | `app/main.ts` (158). Ajratilganlar: `app/tabs.ts` (32, yorliqlar), `app/menu.ts` (18, ⋯ menyu), `app/labels.ts` (34, sahifa matnlari), `app/firstOpen.ts` (21, birinchi ochilish ekrani qachon chiqadi)                             |
| `store.ts` (112)        | `state/store.ts` (112)                                                                                                                                                                                                              |
| `types.ts` (3)          | `state/types.ts` (3)                                                                                                                                                                                                                |
| `bridge.ts` (168)       | `ipc/bridge.ts` (14, `Bridge` turi va `getBridge`) + `ipc/demoBridge.ts` (158, fixture'larni o'ynaydigan demo bridge)                                                                                                               |
| `errors.ts` (17)        | `ipc/errors.ts` (17)                                                                                                                                                                                                                |
| `startup.ts` (6)        | `ipc/startup.ts` (6)                                                                                                                                                                                                                |
| `env.d.ts` (9)          | `ipc/env.d.ts` (9)                                                                                                                                                                                                                  |
| `office.ts` (94)        | `office/office.ts` (94)                                                                                                                                                                                                             |
| `assets.ts` (38)        | `office/assets.ts` (38)                                                                                                                                                                                                             |
| `chatView.ts` (194)     | `chat/chatView.ts` (128) + `chat/planCard.ts` (89, reja kartasi)                                                                                                                                                                    |
| `chatModel.ts` (23)     | `chat/chatModel.ts` (23)                                                                                                                                                                                                            |
| `panels.ts` (289)       | `panels/panels.ts` (63, qobiq: dialog va qaysi ko'rinish ochiq), `panels/context.ts` (17), `panels/permissions.ts` (45), `panels/changes.ts` (143), `panels/doctor.ts` (84), `panels/about.ts` (14). `el`/`button` → `utils/dom.ts` |
| `addDialog.ts` (115)    | `dialogs/addDialog.ts` (115)                                                                                                                                                                                                        |
| `welcome.ts` (119)      | `dialogs/welcome.ts` (119)                                                                                                                                                                                                          |
| `terminal.ts` (139)     | `terminal/terminal.ts` (115) + `terminal/theme.ts` (25, `terminalTheme`)                                                                                                                                                            |
| `agentList.ts` (58)     | `agents/agentList.ts` (58)                                                                                                                                                                                                          |
| `limits.ts` (42)        | `agents/limits.ts` (42)                                                                                                                                                                                                             |
| `i18n.ts` (641)         | `i18n/index.ts` (45) + `i18n/locales/uz.json`, `en.json`, `ru.json` (har biri 198 kalit, 200 qator)                                                                                                                                 |
| `style.css` (196)       | `styles/`: `base` 31, `layout` 35, `agents` 20, `terminal` 9, `dialogs` 16, `responsive` 18, `panels` 32, `chat` 27, `welcome` 8                                                                                                    |
| `legacy.ts` (19)        | `legacy/legacy.ts` (19)                                                                                                                                                                                                             |
| `diff.ts` (30)          | `utils/diff.ts` (30); yangi `utils/dom.ts` (14: `$`, `el`, `button`)                                                                                                                                                                |
| `fixtures/demo.ts` (88) | joyida, faqat import yo'li o'zgardi                                                                                                                                                                                                 |
| `index.html` (146)      | joyida, faqat `<script src="./app/main.ts">`                                                                                                                                                                                        |

**Kodga oid eslatmalar:**

- Mantiq o'zgartirilmadi. Ko'chirilgan funksiyalar so'zma-so'z ko'chdi. Yangi qatorlar faqat ulash uchun:
  - `PanelContext` obyekti;
  - `changes.open()`/`refresh()` va `doctor.open()`: avval `panels.ts` dagi `open`/`refresh` ichidagi shartlar;
  - `planCard.set()`;
  - `setupTabs`/`setupMenu`/`applyLabels` chaqiruvlari.
- `panels.ts` uchun tekshiruv qilindi: eski faylning har bir qatori yangi fayllarda so'zma-so'z topildi. Topilmagan 11 qatorning hammasi yuqoridagi ulash qatorlari va import qatorlari.
- `app/` dagi yangi modullar yuklanganda o'zi hech narsa qilmaydi: ularda top-level yon ta'sir yo'q. `main.ts` ularni avvalgi joyda va tartibda chaqiradi, `migrateStorageKeys` hamon birinchi turadi.
- Tashqi nomlar o'zgarmadi: `createPanels`, `PanelKind`, `getBridge`, `Bridge`, `terminalTheme`, `DICTS`, `t` va boshqalar. Faqat bitta test importi yangi joyga o'tdi: `terminalTheme` endi `terminal/theme`.
- `index.ts` faqat `i18n/` da bor va u re-export emas: `t()`, til va ko'plik shakli shu yerda. Boshqa papkalarda `index.ts` qo'shilmadi.

**i18n:**

- JSON fayllar eski `DICTS` dan skript bilan yasaldi.
- Ular `git show 8dc0d4a:…/i18n.ts` dagi lug'atlar bilan `isDeepStrictEqual` bo'yicha teng: uz, en va ru `true`, kalit tartibi ham bir xil.
- `type Dict = typeof uz` (`uz.json` dan); `const en: Dict = enJson`, `const ru: Dict = ruJson`.
- Sinov: `en.json` dan bitta kalit vaqtincha olib tashlanganda `tsc` `TS2741: Property '"plan.title"' is missing` bilan yiqildi; fayl tiklandi.
- `t(key: string)` va `DICTS: Record<Locale, Record<string, string>>` o'zgarmadi.

**CSS:**

- `style.css` ketma-ket 9 bo'lakka kesildi, qoidalar qayta guruhlanmadi.
- 9 fayl `app/main.ts` dagi tartibda ulansa, eski `style.css` ning o'zi chiqadi, bayt-ma-bayt (skript bilan tekshirildi).
- Shuning uchun ba'zi bo'laklarda qo'shni, lekin boshqa mavzudagi qoidalar ham bor:
  - `responsive.css`: tor oyna va reduced-motion bloklari, keyin ruxsat pufakchasi, limit qatori va menyu tugmalari (eski faylda shu tartibda edi);
  - `welcome.css`: oxirida "Ma'lumot" panelining `.about-list` qoidasi ham bor.
- Bo'laklar orasidagi bo'sh qatorlar ham saqlandi, shu sabab ba'zi fayllar bo'sh qator bilan tugaydi.
- Birinchi urinishda har faylga izoh qo'shilgan edi. Natijada CSS bundle'i 24.18 → 24.55 kB ga o'sdi: qoidalar o'sha-o'sha, faqat izoh va bo'sh qatorlar farq qilgan edi. Izohlar olib tashlandi; tartib haqidagi izoh `main.ts` ga yozildi.

## 4. Tekshiruv (keyin)

| O'lchov                                           | Oldin           | Keyin                                                                                                                                                                          |
| ------------------------------------------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `pnpm install --frozen-lockfile`                  | exit 0          | exit 0                                                                                                                                                                         |
| `pnpm typecheck`                                  | exit 0          | exit 0                                                                                                                                                                         |
| `pnpm -r --workspace-concurrency=1 run test`      | exit 0          | exit 0                                                                                                                                                                         |
| desktop testlari                                  | 189 (+2 skip)   | **205** (+2 skip)                                                                                                                                                              |
| worker / shared / world                           | 49 / 37 / 22    | 49 / 37 / 22                                                                                                                                                                   |
| **jami vitest**                                   | **297**         | **313**                                                                                                                                                                        |
| `pnpm build`                                      | exit 0          | exit 0                                                                                                                                                                         |
| `find apps/desktop/src/renderer -type d \| wc -l` | **2**           | **16** (ildiz + 15 papka: `agents`, `app`, `chat`, `dialogs`, `fixtures`, `i18n`, `i18n/locales`, `ipc`, `legacy`, `office`, `panels`, `state`, `styles`, `terminal`, `utils`) |
| Renderer fayllari                                 | 23              | 47                                                                                                                                                                             |
| Eng uzun fayl                                     | 641 (`i18n.ts`) | 200 (`locales/*.json`); TS 158 (`app/main.ts`, `ipc/demoBridge.ts`)                                                                                                            |

**Yangi testlar (+16):**

- `test/renderer-i18n-locales.test.ts` (5) JSON fayllarning o'zini o'qiydi:
  - har tilga bitta fayl;
  - en va ru kalitlari uz bilan bir xil va bir xil tartibda;
  - har qiymat bo'sh bo'lmagan satr;
  - `DICTS` fayllarning o'zi;
  - renderer `t('…')` va `data-t` da ishlatadigan har bir aniq kalit `uz.json` da bor (skan 100 dan ortiq chaqiruvni topadi; yo'qolgan kalit 0).
- `test/renderer-first-open.test.ts` (5): `app/firstOpen.ts`. Avval bu kod `main.ts` ichida edi va testi yo'q edi. Tekshiriladi:
  - yangi foydalanuvchi ekranni ko'radi, belgi faqat yopilganda qo'yiladi;
  - ishchisi yoki papkasi bor foydalanuvchi uni hech qachon ko'rmaydi va belgi qo'yiladi;
  - belgi bor bo'lsa, main'dan hech narsa so'ralmaydi;
  - demo rejimda ekran faqat `?welcome` bilan chiqadi;
  - storage xato bersa, `setWelcomed` yiqilmaydi.
- `test/renderer-structure.test.ts` (6):
  - hech bir `.ts/.css/.json/.html` fayl 200 qatordan oshmaydi. `i18n/locales/*.json` bundan chiqarilgan. Sabab:
    - chegara kod va stillar uchun;
    - tarjimalar vazifa bo'yicha har tilga bitta fayl, ular hozir roppa-rosa 200 qatorda;
    - qat'iy qoldirilsa, keyingi har qanday yangi kalit CI'ni yiqitardi;
    - ularning kalitlari `renderer-i18n-locales.test.ts` da tekshiriladi;
  - ildizda faqat `index.html`, bo'sh papka yo'q;
  - `index.html` `app/main.ts` ni yuklaydi;
  - `main.ts` avval tokens'ni, keyin `styles/` ning har bo'lagini bir martadan, belgilangan tartibda ulaydi; boshqa modul `styles/` ni ulamaydi;
  - renderer kodida `node:`, `electron`, `require(`, `process.env` yo'q;
  - `@agentlounge/shared` dan faqat `import type` (10 dan ortiq import tekshiriladi).
  - Mutatsion tekshiruv: `responsive.css` va `panels.css` importlari almashtirilganda test yiqildi; qaytarilgach o'tdi.
- `diff`, `legacy`, `limits`, `store`, `chatModel`, `errors`, `welcome`, `pickFolder`, `terminalTheme` uchun testlar avvaldan bor. Ular yangi yo'llarga o'tkazildi.
- `agentList`, `office`/`assets`, `planCard`, `panels/*`, `tabs`/`menu`/`labels` faqat DOM/canvas bilan ishlaydi. `jsdom` yoki `happy-dom` loyihada yo'q, ularni qo'shish esa `package.json` (Release egaligi) va lockfile o'zgarishini talab qiladi. Bu fayllar 32 holatli skrinshot solishtiruvi bilan tekshirildi.

**Bundle va chegaralar:**

| O'lchov                                                | Oldin                      | Keyin                                                                  |
| ------------------------------------------------------ | -------------------------- | ---------------------------------------------------------------------- |
| `out/renderer` (`du -sb`)                              | 596 907                    | 598 681 (+1 774, +0.30%)                                               |
| JS                                                     | 565 635                    | 567 409 (+1 774)                                                       |
| CSS                                                    | 24 178, sha256 `1e88851b…` | 24 178, **sha256 bir xil**                                             |
| `index.html`                                           | 7 094                      | 7 094; JS xesh nomidan boshqa farq yo'q                                |
| CSP meta (yig'ilgan `index.html`)                      | sha256 `1a6c53ca…`         | **bir xil**; manbadagi `index.html` da CSP qatori `main` bilan bir xil |
| `ZodError` (renderer JS)                               | 0                          | 0                                                                      |
| Renderer manbasida `node:` / `electron` / `require(`   | 0                          | 0                                                                      |
| `src/main`, `src/preload`, `packages/*`, `apps/worker` | —                          | tegilmadi (`git diff --stat` bo'sh)                                    |

JS o'sishining sababi (har commit'dan keyin build chiqishidagi kB qiymatlaridan, taxminan):

- faqat ko'chirish: **0 bayt** (bundle xeshi ham bir xil);
- JSON: ~+40;
- panellarni bo'lish: ~+920;
- `main`/chat/bridge/terminal: ~+810.

O'sish yangi modul chegaralari va kontekst obyektlaridan keladi: har ko'rinish o'z fabrikasi va eksportlari bilan. Funksional farq yo'q.

## 5. Skrinshot solishtiruvi

`out/renderer` yakuniy build'dan olindi (yangi server, xuddi shu skript va sozlamalar).

| Holat                         | 1440x900 | 375x812 |
| ----------------------------- | -------- | ------- |
| office                        | 0 px     | 0 px    |
| welcome                       | 0 px     | 0 px    |
| about                         | 0 px     | 0 px    |
| terminal (Ali tanlangan)      | 0 px     | 0 px    |
| chat (yuborilgan xabar bilan) | 0 px     | 0 px    |
| welcome&doctor=noclaude       | 0 px     | 0 px    |
| permissions                   | 0 px     | 0 px    |
| changes                       | 0 px     | 0 px    |
| changes&confirm               | 0 px     | 0 px    |
| doctor                        | 0 px     | 0 px    |
| doctor&explain                | 0 px     | 0 px    |
| qo'shish dialogi              | 0 px     | 0 px    |
| office-en                     | 0 px     | 0 px    |
| changes-en                    | 0 px     | 0 px    |
| welcome-ru (`doctor=nologin`) | 0 px     | 0 px    |
| doctor-ru (`explain`)         | 0 px     | 0 px    |

- **32 holatning hammasida farq 0 piksel.**
- Har holatda DOM xulosasi ham bir xil: faol yorliq, sarlavha, ochiq dialoglar, terminal qatorlari soni, chat xabarlari soni, matn uzunligi.
- Konsolda xato yo'q.
- Panellar bo'lingach va `main` ajratilgach ham oraliq build'lar xuddi shu tarzda solishtirildi: ikkalasida 0 piksel.

**Interaktiv holatlar.** Yuqoridagi 32 holat menyu, til tugmalari, tasdiqlash, To'xtatish, × va o'lcham o'zgarishini ishlatmaydi. Qo'lda yozilgan ulash fayllari (`app/tabs.ts`, `menu.ts`, `labels.ts`, `firstOpen.ts`, `chat/planCard.ts`) aynan shularni bajaradi. Shuning uchun ular uchun alohida 7 holat eski va yangi build'da olindi.

Kengaytirilgan DOM xulosasi ikkala build'da **bir xil**. U quyidagilarni qamraydi:

- `lang`, menyu ochiqligi va `aria-expanded`, til tugmalarining `aria-pressed`, `localStorage` dagi til;
- reja holati, kompozitor xatosi, `#live` e'loni;
- terminal va To'xtatish ko'rinishi, Terminal yorlig'ining o'chiqligi;
- agentlar va tanlangan qatorlar soni.

Konsolda xato yo'q.

| Holat                                  | Kutilgan va ikkala build'da ko'rilgan                                            | 1440       | 375       |
| -------------------------------------- | -------------------------------------------------------------------------------- | ---------- | --------- |
| ⋯ menyu ochilgan                       | `menuOpen: true`                                                                 | 0 px       | 0 px      |
| menyu → "Русский"                      | menyu yopiladi, `lang=ru`, `aria-pressed` `false,false,true`, saqlangan til `ru` | 0 px       | 0 px      |
| Chat → "Tasdiqlash"                    | reja `approved`                                                                  | 0 px       | 0 px      |
| Buyruq rejimida yuborish               | kompozitorda "Yuborilmadi: … a plan is already active"                           | 0 px       | 0 px      |
| Ali → ×                                | terminal yashirin, yorliq `office`, 6 agent                                      | 0 px       | 0 px      |
| Chat yorlig'i, keyin o'lcham o'zgaradi | 375→1440: yorliq `office` (`matchMedia`); 1440→375: `chat` qoladi                | 0 px       | 0 px      |
| Ali → "To'xtatish"                     | 5 agent, e'lon "Ali ofisdan ketdi", terminal yashirin                            | 25 456 px* | 7 132 px* |

\* **To'xtatish holatidagi farq regressiya emas.** Ali ofisdan yurib chiqib ketadi. Bu animatsiya haqiqiy vaqtga (`performance.now`) bog'liq; skript faqat `Date` ni muzlatadi. Dalil:

- eski build'ning o'zi ikki marta olinganda ham farq chiqdi: 6 880 va 2 176 px;
- yangi build'ning o'zida: 25 088 va 1 032 px;
- farqli soha uchala juftlikda ham o'sha joy: canvas ichida, taxminan (1040–1232, 638–834);
- ko'z bilan solishtirildi: ketayotgan personaj bir necha piksel boshqa joyda, qolgani bir xil;
- DOM xulosasi bir xil.

**Qator tekshiruvi.** Eski `main.ts`, `chatView.ts`, `bridge.ts` va `terminal.ts` ning har bir qatori yangi fayllarda qidirildi (`panels.ts` dagidek):

- `terminal.ts`: hammasi topildi.
- `chatView.ts`: faqat `plan = e.payload` topilmadi; endi bu `planCard.set(e.payload)`.
- `bridge.ts`: fayl izohi va `function createDemoBridge` (endi `export`).
- `main.ts`: 15 qator topilmadi, hammasi kutilgani:
  - `setTab`/`syncTabs` oldida `tabs.` prefiksi;
  - `tabs.ts` da `selectedId` o'rniga `selectedId()`;
  - til tugmasi `chooseLocale(l)` ni chaqiradi;
  - `$`, `setWelcomed`, `labels()` va `maybeWelcome` boshqa faylga ko'chgan;
  - `maybeWelcome(bridge, welcome)` chaqiruvi;
  - `labels` da `bridge.demo` o'rniga `demo` parametri;
  - `type Tab` endi eksport qilinadi.

Talab qilingan 10 holat repoda:

| Holat                | Oldin                                        | Keyin                                       |
| -------------------- | -------------------------------------------- | ------------------------------------------- |
| Ofis, 1440           | ![](ui-split-shots/before-office-1440.png)   | ![](ui-split-shots/after-office-1440.png)   |
| Ofis, 375            | ![](ui-split-shots/before-office-375.png)    | ![](ui-split-shots/after-office-375.png)    |
| `?welcome`, 1440     | ![](ui-split-shots/before-welcome-1440.png)  | ![](ui-split-shots/after-welcome-1440.png)  |
| `?welcome`, 375      | ![](ui-split-shots/before-welcome-375.png)   | ![](ui-split-shots/after-welcome-375.png)   |
| `?panel=about`, 1440 | ![](ui-split-shots/before-about-1440.png)    | ![](ui-split-shots/after-about-1440.png)    |
| `?panel=about`, 375  | ![](ui-split-shots/before-about-375.png)     | ![](ui-split-shots/after-about-375.png)     |
| Terminal, 1440       | ![](ui-split-shots/before-terminal-1440.png) | ![](ui-split-shots/after-terminal-1440.png) |
| Terminal, 375        | ![](ui-split-shots/before-terminal-375.png)  | ![](ui-split-shots/after-terminal-375.png)  |
| Chat, 1440           | ![](ui-split-shots/before-chat-1440.png)     | ![](ui-split-shots/after-chat-1440.png)     |
| Chat, 375            | ![](ui-split-shots/before-chat-375.png)      | ![](ui-split-shots/after-chat-375.png)      |

## 6. Nima qilinmadi va nima sinalmadi

- **Haqiqiy Electron ilovasi (AppImage) ochilmadi.** Hammasi demo rejimda, headless Chrome'da tekshirildi. Preload bridge bilan ishlash yo'li (`getBridge` dagi `window.agentlounge`) faqat ko'chirildi, mantiqi o'zgarmadi. U unit test va typecheck bilan qamralgan.
- **Haqiqiy `claude` ishga tushirilmadi** (`AGENTS.md` qoidasi).
- **Faqat DOM/canvas bilan ishlaydigan qismlarga unit test yo'q**: `agentList`, `office`, `assets`, `planCard`, `panels/*`, `tabs`, `menu`, `labels`. Sabab yuqorida (§4): DOM muhiti loyihada yo'q. Ular 32 holatli piksel solishtiruvi bilan tekshirildi.
- Skrinshotlar ofis animatsiyasi to'xtatilgan (`prefers-reduced-motion`), sana muzlatilgan holda olindi. Animatsiya kadrlari solishtirilmadi; animatsiya kodi (`office/office.ts`) so'zma-so'z ko'chgan (`R100`).
- **Hujjatlardagi eski yo'llar tuzatilmadi**, chunki vazifa `docs/` dagi boshqa fayllarga tegishni taqiqlaydi. Butun repo `*.md` bo'yicha grep qilindi (`docs/reports/` dan tashqari). Quyidagilarni hujjat agenti yangilashi kerak:
  - `docs/architecture/ipc.md:67`: `apps/desktop/src/renderer/errors.ts` → `…/renderer/ipc/errors.ts`;
  - `docs/architecture/storage.md:50`: `src/renderer/legacy.ts` → `src/renderer/legacy/legacy.ts`;
  - `docs/development/testing.md:13`: desktop testlari 189 → 205;
  - tarixiy yozuvlar (ularni qoldirish ham mumkin, bu hujjat egasining qarori):
    - `docs/adr/0011-name-agentlounge.md:12`: `src/renderer/legacy.ts`;
    - `docs/contract-requests/quickfix.md:18`: `renderer/errors.ts`;
    - `docs/contract-requests/startup-prompt.md:7`: `renderer/startup.ts` → `renderer/ipc/startup.ts`.
- `packages/shared` ga o'zgarish kerak bo'lmadi, shuning uchun `docs/contract-requests/ui-split.md` yozilmadi.
- Eski fayllar eskicha nomlangan papkalarda qoldi (`legacy/legacy.ts`, `office/office.ts` va hokazo), chunki vazifa nomni faqat ko'chirish talab qilsagina o'zgartirishga ruxsat beradi.
