# Chat paneli o'ngga (layout-chat)

Branch: `agent/layout-chat`. Faqat `apps/desktop/src/renderer` ichidagi joylashuv o'zgardi (HTML tartibi va 3 ta CSS qoidasi). Dizayn, ranglar, matnlar, `packages/*`, `main`, `preload`, `docs/STATUS.md` o'zgarmadi.

## Oldingi va yangi joylashuv

| Oyna kengligi   | Oldin                                          | Endi                                                       |
| --------------- | ---------------------------------------------- | ---------------------------------------------------------- |
| 1101 px va ko'p | chat chapda (340-400 px), ofis/terminal o'ngda | ofis/terminal chapda, chat o'ngda (340-400 px)             |
| 901-1100 px     | chat chapda (340-400 px)                       | chat o'ngda, **tor ustun** (280-320 px), ofis qolgan joyda |
| 900 px va kam   | uch tab: Chat / Ofis / Terminal                | **o'zgarmadi**                                             |

Chat ichidagi narsa bir xil: agentlar ro'yxati, reja kartasi, xabarlar, yozish maydoni. Ochiq/yopiq holat (`aria-expanded` bilan agentlar ro'yxati, Chat tabi) va xabarlar kodi o'zgarmadi.

## O'zgargan fayllar

- `apps/desktop/src/renderer/index.html`: `#pane-chat` bloki `.stage` dan keyin turadi (klaviatura Tab tartibi ko'rinish bilan mos: avval ofis/terminal, keyin chat). Kichik oynada faqat bitta pane ko'rinadi, u yerda tartib farq qilmaydi.
- `styles/layout.css`: `.split` ustunlari `minmax(0, 1fr) minmax(340px, 400px)`; `#pane-chat` chegarasi `border-right` o'rniga `border-left`.
- `styles/responsive.css`: yangi `@media (min-width: 901px) and (max-width: 1100px)` (tor chat ustuni); 900 px dagi qoidada `border-left: 0`.
- `app/tabs.ts`: faqat izoh ("right column" -> "left column").

Test selektorlari o'zgarmadi: `renderer-structure` (200 qator limiti, CSS tartibi) va `renderer-tabs` o'z holicha o'tdi. e2e testlari `pane-chat` va `.split` ga bog'liq emas. `pnpm e2e` ishga tushirilmadi (Electron ochadi, so'ralgan buyruqlar ro'yxatida yo'q).

## Tekshiruv natijalari

| Buyruq                           | Natija                                       |
| -------------------------------- | -------------------------------------------- |
| `pnpm install --frozen-lockfile` | OK (lockfile o'zgarmadi)                     |
| `pnpm lint`                      | OK (0 xato, 0 ogohlantirish)                 |
| `pnpm format:check`              | OK                                           |
| `pnpm typecheck`                 | OK                                           |
| `pnpm test`                      | 608 o'tdi, 2 skipped (67 fayl o'tdi, 1 skip) |
| `pnpm build`                     | OK                                           |

## O'lchamlar (haqiqiy `getBoundingClientRect`)

| Kenglik | `.stage` (chap, kenglik) | `#pane-chat` (chap, kenglik)    |
| ------- | ------------------------ | ------------------------------- |
| 1440    | 0, 1040                  | 1040, 400                       |
| 1000    | 0, 680                   | 680, 320                        |
| 375     | 0, 375                   | yashirin (Chat tabida ochiladi) |

## Skrinshotlar (`docs/reports/`)

Demo rejim (`?still&idle=all&hour=14&guests=none`), yig'ilgan renderer (`apps/desktop/out/renderer`), Chrome (Playwright, `reducedMotion`).

- `layout-chat-1440.png`: 1440x900, chat o'ngda.
- `layout-chat-1000.png`: 1000x800, tor chat ustuni.
- `layout-chat-375.png`: 375x800, Ofis tabi.
- `layout-chat-375-chat.png`: 375x800, Chat tabi.

## Nima sinalmadi / qoldi

- **`pnpm dev` (Electron) bilan skrinshot olinmadi.** Haqiqiy ilova foydalanuvchining saqlangan agentlarini qayta ochishi va `claude` limitini sarflashi mumkin, ruxsat yo'q. O'rniga yig'ilgan renderer demo bridge bilan Chrome'da ochildi; layout kodi ikkalasida bir xil.
- 375 px da sahifa gorizontal 473 px gacha siljiydi. Sababi `SPAN.lim-tip` (limit panelining yashirin izohi, `styles/limit.css`). `main` ning yig'ilgan nusxasida ham aynan shu (473), ya'ni bu o'zgarishdan oldin ham bor edi. `limit.css` bu vazifaga kirmaydi, tegilmadi: alohida tuzatish kerak.
- 900 px balandlikda agentlar ro'yxati va reja kartasi yozish maydonini pastga suradi (ustun o'zi aylanadi). Bu oldin ham shunday edi, o'zgartirilmadi.
