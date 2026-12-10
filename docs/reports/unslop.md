# Unslop: TeamHouse interfeysi (agent/unslop)

Faqat `apps/desktop/src/renderer/styles/*.css` o'zgardi (polish, motion, limit, layout, panels, agents, chat, responsive). TS, i18n, tokens, logo, ofis sprite'lari, chat tab/rename/voice/CLI kodiga tegilmadi.

## Yo'nalish

- **Mahsulot:** TeamHouse, haqiqiy `claude` sessiyalari personaj bo'lib ishlaydigan piksel ofis.
- **Xarakter:** iliq, ishchan, ozgina o'yinchoq (tungi smena xonasi).
- **Dunyo:** ish xonasi chiroqlari ostidagi ofis: iliq qora sirtlar, bitta amber.
- **Moment:** ofis kanvasi va limit krujkasi. Chrome tinch.
- **Imzo:** sarlavhadagi amber piksel kvadrat (o'zgarmadi).

## Skrinshotlar (`docs/reports/unslop/`)

Oldin: `before-office-1440.png`, `before-office-375.png`, `before-chat-1440.png`, `before-limit-1440.png`, `before-welcome-1440.png`.
Keyin: `after-office-1440.png`, `after-office-375.png`, `after-chat-1440.png`, `after-welcome-1440.png`.

Demo rejim (`?hour=14.5&limit=77,12`), yig'ilgan renderer. Terminal ekrani demo rejimda haqiqiy pty yo'qligi uchun olinmadi (`terminal.css` o'zgarmadi). Limit paneli faqat bitta holatda (odatiy + kam) ko'rildi; `critical` ko'zdan kechirilmadi.

## Tuzatishlar va sabablari

| Qatlam      | Oldin                                                                                          | Keyin                                                                                            | Sabab                                       |
| ----------- | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------- |
| Bo'shliq    | token qadamlarida                                                                              | o'zgarmadi                                                                                       | tegish kerak emas edi                       |
| Rang        | limit panelida qattiq `#9ccf7a` yashil va `#ff6656` qizil; holat belgilari pushti va ko'k      | tokenlar: odatiy neytral krem, kam amber, kritik `--color-danger`; kutish amber, dam olish muted | bitta aksent; ma'no belgi va so'zda ham bor |
| Rang        | `diff` qatorlarida qattiq `rgb()`                                                              | `color-mix` bilan matn rangi va `--color-danger`                                                 | komponentda qattiq rang yo'q                |
| Rang        | limit chipi har holatda rangli fon                                                             | sirt + hairline; faqat low/critical chegarasi tusli                                              | rang faqat ma'no tashiganda                 |
| Soya        | amber `--glow` (tugma, input, xabar); har tugmada qattiq soya; og'ir `--pop`                   | olib tashlandi; faqat menyu/dialog/ofis yozuvida bitta yumshoq neytral soya (`--float`)          | qorong'i mavzuda chuqurlik sirt qadamidan   |
| Radius      | hammasi 6px                                                                                    | boshqaruv `--radius-md` (8), panel/dialog `--radius-lg` (12)                                     | ichma-ich radius, tokenlarga bog'langan     |
| Detal       | dashed ramkalar (bo'sh holat, tizim xabari); har xabar chegarali pufak                         | ramkasiz; xabar tekis, faqat foydalanuvchiniki yumshoq amber fon                                 | karta ichida karta yo'q                     |
| Detal       | hover: 3px siljish, 1px ko'tarilish, amber rangga o'tish, `brightness`                         | sirt va chegara rangi, bosganda `scale(.98)`                                                     | hover kichik va ma'noli                     |
| Tipografiya | 600/700 vazn; sarlavhada va limit yorlig'ida `letter-spacing .04em`; limit yorliqlari 10px     | faqat 400/500; tracking 0; limit yorliqlari `--text-xs`                                          | kichik matn o'qilishi, ikki vazn            |
| Harakat     | limit chipi cheksiz `box-shadow` pulsi; belgilar sakrashi/titrashi                             | olib tashlandi; faqat "ishlayapti" belgisi sekin miltillaydi (jonli holat)                       | sababsiz takrorlanuvchi harakat yo'q        |
| Harakat     | dialog/menyu spring kirishi; xabar `scale` + yorug'lik; `transition` da `filter`, `box-shadow` | 8px ko'tarilib paydo bo'lish; faqat transform/rang/chegara o'tishi                               | bitta egri chiziq, qisqa davomiylik         |

`prefers-reduced-motion` o'zgarmadi: `responsive.css` hamma animatsiya va o'tishni o'chiradi.

## Nima o'zgarmadi

- Funksiya: ofis, terminal, chat, limit paneli, ovoz tugmasi, "external" sessiyalar.
- Matn: hech bir i18n kaliti va tugma yorlig'i; hech bir TS fayl.
- Piksel-art sprite'lar, `packages/*`, logo.
- Tokenlar bitta joyda (`packages/tokens`); ilova darajasidagi `--radius`, `--radius-panel`, `--scrim`, `--float` `polish.css` `:root` da.

## Tekshiruv

| Buyruq                           | Natija                                                                  |
| -------------------------------- | ----------------------------------------------------------------------- |
| `pnpm install --frozen-lockfile` | OK                                                                      |
| `pnpm lint`                      | OK (0 ogohlantirish)                                                    |
| `pnpm format:check`              | OK (hisobot fayli prettier bilan formatlandi)                           |
| `pnpm typecheck`                 | OK                                                                      |
| `pnpm test`                      | shared 125, 105, tokens 5, 44, world 111, desktop 747 o'tdi (2 skipped) |
| `pnpm build`                     | OK                                                                      |

## Qoldi

- Tokenlarda `--color-status-talking` (pushti), `--color-status-idle` (ko'k-kulrang), `--color-world-lounge` (binafsha) hali bor. Interfeys ularni endi ishlatmaydi (ofis kanvasi `world-*` ni ishlatadi, o'zgarmadi). Olib tashlash `packages/tokens` egasiga: `docs/contract-requests` ga yozilishi kerak.
- Animatsiyalar harakatda ko'rilmadi (skrinshotlar statik); ochiq mavzu ko'zdan kechirilmadi.
- Haqiqiy `claude` ishga tushirilmadi.
