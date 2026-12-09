# Ko'p xonali ofis (office-rooms)

Branch: `agent/office-rooms`. Faqat `packages/world`, `packages/tokens` va `apps/desktop/src/renderer` (office, i18n, `main.ts` va `demoBridge.ts` da bittadan qator) o'zgardi. `main`, `preload`, `packages/shared`, menu/chat/panels/limit fayllariga tegilmadi.

## Nima qilindi

### 1. Uch zona (packages/world)

- **Ish xonasi**: stollar hozirgidek (3 ishchiga mos, qatorlar o'zgarmadi).
- **Oshxona** (o'ng ustki): kofe mashinasi, muzlatgich, doira stol va ikkita stul.
- **Dam olish xonasi** (o'ng pastki): divan, TV, radio, o'simlik, kitob javoni.
- Zonalar devor bilan ajralgan: koridor yonida vertikal devor, xonalar orasida gorizontal devor. Har xona uchun bittadan **eshik oralig'i** (sariq romli). Yangi `Layout` maydonlari: `rooms`, `walls`, `doors`, `spots`, `props`. Eski maydonlar (`zone`, `band`, `lane`, `door`) ma'nosi o'zgarmadi.
- Barcha yangi mebel kodda chizilgan (`annex.ts`), rasm yo'q, `pack.props` ishlatilmaydi. Ranglar `ROOM` palitrasida (`PAL` aniq 32 rang bo'lib qoldi).

### 2. Xatti-harakat qoidasi (`behavior.ts` `placeFor`, `breaks.ts`)

Faqat mavjud `AgentStatus` ishlatiladi, yangi holat yo'q.

| Holat                                                                                       | Joy                                                                  |
| ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `idle`                                                                                      | stolda; **6 soniyadan keyin** oshxona yoki dam olish xonasiga yuradi |
| boshqa hamma (`thinking`, `typing`, `reading`, `running`, `waiting_*`, `error`, `starting`) | o'z stolida                                                          |
| `exited`                                                                                    | eshikka (tanaffusda bo'lsa, shu xona eshigi va koridor orqali)       |

- Tasodifiy tanlov **inyeksiya qilingan** `rng` bilan (`seeded(seed)`, mulberry32); standart urug' qat'iy, shuning uchun takrorlanadi.
- Ketma-ket bir xil joyga bormaydi (oldingi joy chiqarib tashlanadi, `rng` doim 0 qaytarganda ham). Ikki ishchi bir joyni egallamaydi. Joy yetmasa stolda qoladi.
- Yangi topshiriq kelsa (idle emas), ishchi yo'lning o'rtasidan ham orqaga, stoliga qaytadi.
- Mehmonlar (terminal sessiyalari) hech qachon tanaffusga chiqmaydi (ularning `idle` holati o'ylab topilgan).
- Yo'l faqat to'g'ri chiziqli bo'laklardan iborat, devorlarni eshik oralig'i orqali aylanib o'tadi (testda har yo'l bo'lagi har devor bilan tekshirilgan).
- `prefers-reduced-motion`: yurish yo'q, ishchi darrov joyida paydo bo'ladi.

### 3. Interaktivlar (7 tadan 6 tasi tanlandi)

|     | Tanlandi | Nega                                                                                                                                                                              |
| --- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| a   | Ha       | Ishchiga hover: nom + holat (xona bilan). Bosish: kartochka (Terminal / Chat / Yopish). Terminal tugmasi eski `select` yo'lini ishlatadi; mehmon eskicha ma'lumot oynasini ochadi |
| b   | Ha       | Kofe mashinasi (bug' va to'layotgan chashka), TV (yonish/o'chish; divanda o'tirsa o'zi yonadi), radio (suzuvchi notalar) bosiladi                                                 |
| c   | Ha       | Kompyuter soatiga qarab qorong'ilik, deraza yorug'ligi (kunduz sariq, kechasi suv ko'ki) va xona chiroqlari o'zgaradi. `?hour=14.5` bilan qotiriladi                              |
| d   | Ha       | Bir xonada ikki va undan ko'p ishchi bo'lsa, navbat bilan "…" suhbat pufagi                                                                                                       |
| e   | Ha       | Tur tugadi (ishlash -> idle): stol ustida konfetti va ✓. Xato: qizil yonib-o'chuvchi ramka                                                                                        |
| g   | Ha       | Har ishchining ko'ylak rangi nomdan (12 rangdan biri), ism yonida shu rangdagi kvadrat                                                                                            |
| f   | Yo'q     | Mushuk: vaqt va ishonchlilik uchun qoldirildi                                                                                                                                     |

### 4. Ranglar (packages/tokens)

- Qorong'i mavzu `accent` = `#e8b454` (amber). Ochiq mavzuda `#e8b454` oq fonda ~2:1, shuning uchun ochiq mavzuda to'q amber `#8a5a00` (5.0:1 va undan yuqori).
- Yangi tokenlar: `worldWork`, `worldKitchen`, `worldLounge` (xonalar uchun sovuq/iliq/binafsha ton). `tokens.css` qayta yaratildi.
- Ilova ikonkasi (`make-icons.mjs`) allaqachon `#e8b454` ishlatadi, qayta chizilmadi.

## Tekshiruv natijalari

| Buyruq                           | Natija                                                                    |
| -------------------------------- | ------------------------------------------------------------------------- |
| `pnpm install --frozen-lockfile` | OK                                                                        |
| `pnpm lint`                      | OK (0 xato, 0 ogohlantirish)                                              |
| `pnpm format:check`              | OK                                                                        |
| `pnpm typecheck`                 | OK                                                                        |
| `pnpm test`                      | har paket bo'yicha 125, 87, 5, 100 va 530 (2 skipped) test: hammasi o'tdi |
| `pnpm build`                     | OK                                                                        |
| `pnpm knip`                      | OK                                                                        |
| tokens `check` (kontrast)        | 136 juft, hammasi WCAG AA, eng past 5.02                                  |

Yangi unit testlar: `rooms.test.ts` (7 o'lchamda xonalar, eshiklar, devordan o'tmaydigan yo'llar), `breaks.test.ts` (kechikish, qaytish, takrorlanmaslik, band joy, mehmon, reduced motion, chiqib ketish), `fx.test.ts`, `renderer-office-reaction.test.ts`.

## Skrinshotlar (`docs/reports/`)

Demo rejim (`?still&idle=all&hour=..&guests=none`), yig'ilgan renderer, Chrome (Playwright, `reducedMotion`), `claude` ishlatilmadi.

- `office-rooms-work.png`: ish xonasi, kunduz (11:00).
- `office-rooms-kitchen.png`: oshxona (3x kattalashtirilgan kesim).
- `office-rooms-lounge.png`: dam olish xonasi, TV yoniq, divanda ikki ishchi.
- `office-rooms-1440-night.png`: 1440x900, tun (20:00), Ali kartochkasi ochiq.
- `office-rooms-375.png`: 375x800.

## Nima sinalmadi / qoldi

- **Haqiqiy `claude` bilan sinalmadi** (limit sarflaydi, ruxsat yo'q). Faqat demo ma'lumot va unit testlar.
- Ish xonasi skrinshotida bepul prototip rasmlari (git-ignored) yo'q, shuning uchun kod bilan chizilgan odamlar ko'rinadi. Rasmli rejim sinalmadi.
- Ko'ylak rangi (g) faqat kod bilan chizilgan odamlarda; rasmli rejimda faqat ism yonidagi kvadrat.
- Tanaffus ishchisi xonada turganda sichqoncha kartochkasi ishlaydi, lekin klaviatura bilan kartochkani ochish yo'q (kanvas `aria-hidden`; ro'yxat chap tomonda).
- Mushuk (f) qilinmadi.
- `?idle=all` va `?hour=` faqat demo/skrinshot uchun (`demoBridge.ts`, `office.ts`).
- macOS/Windows sinalmadi.
