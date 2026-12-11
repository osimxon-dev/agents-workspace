# Unslop polish: ikkinchi o'tish (style/unslop-polish)

To'liq unslop #85 da qilingan (`unslop.md`). Bu safar ko'rib chiqishda kamchilik kam topildi: gradient, yaltirash, emoji, qalin shrift, katta harfli yorliq yoki undov belgisi yo'q. Shuning uchun faqat topilgan joylar tuzatildi (polish rejimi). Ranglar, shrift, tokenlar va ofis rasmlari o'zgarmadi.

## Yo'nalish (o'zgarmadi)

- **Mahsulot:** haqiqiy AI sessiyalari piksel ofisda personaj bo'lib ishlaydi.
- **Xarakter:** iliq, ishchan, ozgina o'yinchoq.
- **Dunyo:** kechki ofis, stol chirog'i: iliq qora sirtlar, bitta amber.
- **Momentlar:** ofis kanvasi va provayder belgilari.
- **Imzo:** logodagi amber piksel kvadrat.

## Nima o'zgardi

| Joy              | Oldin                                                                         | Keyin                                                                                                |
| ---------------- | ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Menyu (⋯)        | har band alohida ramkali tugma; "Русский" ikkinchi qatorga tushgan            | oddiy qatorlar, hover'da sirt qadami; tillar bitta qatorda segmentli tugma; bo'limlar orasida chiziq |
| Menyu, telefon   | 375px da menyu ekranning chap chetidan chiqib ketardi (oldin ham shunday edi) | 600px dan tor oynada sarlavha ostida to'liq kenglikda ochiladi                                       |
| Chat, keng ekran | ro'yxat va reja 1400px gacha cho'zilgan, rol ismdan uzoqda                    | o'qish kengligi 960px, markazda                                                                      |
| Sarlavha         | "▾" matndan uzilib o'ng chetda turardi                                        | matn yonida                                                                                          |
| So'zlar          | tugmada "Ishchi qo'shish", sarlavha va 13 ta matnda "agent"                   | hammasi "ishchi / worker / работник" (sub-agent Claude atamasi, o'zgarmadi)                          |
| Eski nom         | `err.unsafe_permissions` uch tilda "AgentLounge" deb yozilgan edi             | "TeamHouse"                                                                                          |
| Tablar           | faol chiziq tabning 76% ida, 3px                                              | tabning to'liq kengligida, 2px                                                                       |
| Limit belgisi    | juda kam qolganda `!!`                                                        | `✓` ko'p, `↓` kam, `!` juda kam, `?` noma'lum                                                        |
| Panjara          | provayder belgisida `gap: 5px`                                                | `--space-1` (4px)                                                                                    |

Fayllar: `styles/layout.css`, `styles/agents.css`, `styles/polish.css`, `styles/responsive.css`, `agents/limits.ts`, `i18n/index.ts`, `i18n/locales/{uz,en,ru}.json`. Testlar yangi so'zlarga moslandi: `renderer-store.test.ts`, `renderer-i18n.test.ts`, `quickfix.test.ts`.

## Tekshiruv

| Buyruq                                 | Natija                                                                                                                          |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm typecheck`                       | exit 0                                                                                                                          |
| `pnpm test`                            | exit 0: desktop 769 o'tdi + 2 o'tkazib yuborildi (haqiqiy `claude` kerak), worker 125, shared 111, world 44, boshqalar 105 va 5 |
| `pnpm build`                           | exit 0                                                                                                                          |
| `pnpm lint`, `pnpm knip`               | exit 0                                                                                                                          |
| `prettier --check` (o'zgargan fayllar) | toza                                                                                                                            |

Skrinshotlar `unslop-polish/` da, `before-*` va `after-*`: ofis, chat va menyu 1440x900 da; chat va menyu 375px da; ishchi qo'shish oynasi. Demo rejim, qurilgan renderer, Electron + Playwright.

## Topilgan, lekin tuzatilmagan

- **Personaj tanlovi ishlamaydi.** "Ishchi qo'shish" oynasidagi "Personaj" (Moviy, Yashil, Qum…) `spriteKey` sifatida saqlanadi, lekin ofis uni ishlatmaydi. `packages/world/src/draw.ts` (`lookOf`) tanani ishchi id'sidan (`lookFor(a.id)`), ko'ylak rangini ismdan (`shirtFor(a.name)`) oladi. Shuning uchun tugmalarga rang namunasi qo'shilmadi: u ishlamaydigan narsani va'da qilgan bo'lardi. Tuzatish xatti-harakatni o'zgartiradi (tanlov ko'rinishga ta'sir qiladimi yoki tanlov olib tashlanadimi), shuning uchun alohida vazifa.
- Main jarayonda "AgentLounge" hali bor: `apps/desktop/src/main/index.ts` (`serviceName: 'AgentLounge speech'`) va `apps/desktop/src/main/voice/download.ts` (`user-agent`). Bu Runtime egaligi, shuning uchun tegilmadi.
- Ochiq tema va animatsiyalar harakatda ko'rilmadi. Haqiqiy `claude` ishga tushirilmadi.
