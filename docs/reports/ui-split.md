# Renderer'ni mavzuli papkalarga bo'lish (P3): hisobot

Branch `agent/ui-split`, 2026-12-06. Asos: `main` @ `8dc0d4a` (`git fetch && git merge origin/main`: "Already up to date").
Vazifa: `apps/desktop/src/renderer` dagi 23 ta tekis faylni mavzuli papkalarga bo'lish. Xatti-harakat va ko'rinish o'zgarmaydi.

## 1. Boshlang'ich holat (ko'chirishdan oldin)

| O'lchov | Qiymat |
|---|---|
| `pnpm install --frozen-lockfile` | exit 0 |
| `pnpm typecheck` | exit 0 |
| `pnpm -r --workspace-concurrency=1 run test` | exit 0: worker 49, shared 37, world 22, **desktop 189** (+2 o'tkazib yuborilgan, `real.test.ts`), tokens `--check` va kontrast o'tdi. **Jami vitest: 297** |
| `pnpm --filter @agentlounge/desktop run build` | exit 0 |
| `out/renderer` hajmi (`du -sb`) | **596 907 bayt**: JS 565 635, CSS 24 178, `index.html` 7 094 |
| CSS bundle sha256 | `1e88851b…0e207ec4` |
| Renderer bundle'ida `ZodError` | 0 |
| `find apps/desktop/src/renderer -type d \| wc -l` | **2** (`renderer`, `fixtures`) |
| 200 qatordan uzun fayllar | `i18n.ts` 641, `panels.ts` 289, `main.ts` 215 |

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

| Papka | Mas'uliyati | Fayllar |
|---|---|---|
| `app/` | Kirish nuqtasi va ulash: komponentlarni yaratadi, holatni chizadi, yorliqlar, menyu, matnlar, birinchi ochilish | `main.ts` va undan ajratilganlar |
| `state/` | DOM'siz holat | `store.ts`, `types.ts` |
| `ipc/` | Main bilan aloqa: haqiqiy va demo bridge, xato matni, preload turi, `STARTUP_PROMPT_TOOL` nusxasi | `bridge.ts` (+ `demoBridge.ts`), `errors.ts`, `startup.ts`, `env.d.ts` |
| `office/` | Ofis canvas'i va rasmlarni yuklash | `office.ts`, `assets.ts` |
| `chat/` | Chat paneli, reja kartasi va ularning DOM'siz qoidalari | `chatView.ts` (+ `planCard.ts`), `chatModel.ts` |
| `panels/` | Bitta `<dialog>` ichidagi ko'rinishlar | `panels.ts` (qobiq) + `permissions`, `changes`, `doctor`, `about` |
| `dialogs/` | Qo'shish va birinchi ochilish dialoglari | `addDialog.ts`, `welcome.ts` |
| `terminal/` | xterm paneli va ranglar | `terminal.ts` (+ `theme.ts`) |
| `agents/` | Chap ustundagi jamoa: ro'yxat va limit qatori | `agentList.ts`, `limits.ts` |
| `i18n/` | `t()`, til, ko'plik shakli; tarjimalar JSON'da | `index.ts`, `locales/uz.json`, `en.json`, `ru.json` |
| `styles/` | `style.css` ning ketma-ket bo'laklari | 9 ta `.css` |
| `legacy/` | Eski nomdagi (`olam.*`) kalitlarni ko'chirish | `legacy.ts` |
| `fixtures/` | Demo ma'lumotlar | `demo.ts` |
| `utils/` | DOM'siz yordamchilar va kichik DOM yordamchilari | `diff.ts`, `dom.ts` |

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
