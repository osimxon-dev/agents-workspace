# CLI profil yo'li tuzatildi

PR #76 dagi `agentlounge` CLI standart holatda ishlamasdi: ilova ishlab turganda ham `agentlounge list` "AgentLounge is not running" deb javob berardi.

## Sabab

CLI `cli.json` ni `<appData>/AgentLounge/` da qidirardi. Ilova esa uni `<appData>/@agentlounge/desktop/` ga yozadi. Testlar `AGENTLOUNGE_USER_DATA` orqali yo'lni o'zlari berib, farqni yashirgan edi.

Electron profil papkasini `<appData>/<ilova nomi>` deb hisoblaydi. Ilova nomi qayerdan kelishi tekshirildi (taxmin qilinmadi):

- `apps/desktop/package.json`: yuqori darajadagi `"name": "@agentlounge/desktop"`. `productName` faqat `build` (electron-builder) ichida, yuqori darajada yo'q.
- Yig'ilgan AppImage: `app.asar` ichidagi `package.json` ochib o'qildi. Unda `"name": "@agentlounge/desktop"` bor, `productName` yo'q. Demak AppImage ham nomni `name` dan oladi, `AgentLounge` dan emas.
- Ishlayotgan dev ilova: `~/.config/@agentlounge/desktop/cli.json` mavjud, undagi `pid` ishlayotgan Electron jarayoni bilan mos keldi. `~/.config/AgentLounge` degan papka yo'q.

## Tuzatish

`apps/cli/src/client.ts`:

- `APP_NAME = '@agentlounge/desktop'` va `appDataDir()` (Electron `appData` bilan bir xil qoida). `userDataDir()` endi `AGENTLOUNGE_USER_DATA` yoki `<appData>/<APP_NAME>` ni qaytaradi.
- `AGENTLOUNGE_USER_DATA` ustuvorligi saqlandi.
- Ilova kodi (`apps/desktop`) va `packages/shared` o'zgarmadi.

### Nega umumiy funksiya `packages/shared` da emas

Topshiriqda umumiy funksiya bo'lsa ishlatish, lekin bog'liqlik qo'shmaslik aytilgan. Ikkalasini birga bajarib bo'lmadi:

- Ilova yo'lni o'zi hisoblamaydi: uni Electron `package.json` dagi `name` dan chiqaradi. Ilova tomonida almashtiriladigan funksiya yo'q.
- CLI mustaqil `dist/` (oddiy `tsc`, bog'liqliksiz) sifatida yig'iladi. `@agentlounge/shared` esa private va `exports` i `.ts` manbaga qaragan, ish vaqtida `dist/bin.js` undan import qila olmaydi. Bundler qo'shish yoki `rootDir` ni kengaytirish `bin` yo'lini buzardi.

Buning o'rniga ikki tomonni bog'laydigan test bor (pastda). Bu "ikki tomondan bir funksiya" talabidan chetga chiqish; ongli qaror.

## Testlar

`apps/cli/test/profile.test.ts` (yangi), `cli.test.ts` dagi eski yo'llar yangilandi:

- `APP_NAME` `apps/desktop/package.json` dagi `name` ga teng va u faylda yuqori darajali `productName` yo'q. Kimdir `productName` qo'shsa yoki nomni o'zgartirsa, Electron papkasi jimgina ko'chadi; bu test shuni ushlaydi.
- Uch platformada yo'l: linux (`HOME`, `XDG_CONFIG_HOME`, bo'sh `XDG_CONFIG_HOME`), macOS, Windows (`APPDATA` bor va yo'q).
- `AGENTLOUNGE_USER_DATA` uch platformada ham ustun.
- Standart yo'l, vaqtinchalik `HOME`, `env: {}` (haqiqiy `~/.config` ga tegilmaydi): fayl `<HOME>/.config/@agentlounge/desktop/cli.json` ga yoziladi (qo'lda yozilgan yo'l, CLI funksiyasidan emas), `readControlFile` va `main(['list'])` uni topadi.
- Eski noto'g'ri papka (`.config/AgentLounge`) da turgan fayl endi topilmaydi (chiqish kodi 3).

## Buyruqlar va natijalar

| Buyruq                                                                                    | Natija                                                                                                               |
| ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `pnpm install --frozen-lockfile`                                                          | o'tdi, lockfile o'zgarmadi                                                                                           |
| `pnpm lint`                                                                               | 0 xato, 0 ogohlantirish                                                                                              |
| `pnpm format:check`                                                                       | o'tdi                                                                                                                |
| `pnpm typecheck`                                                                          | o'tdi                                                                                                                |
| `pnpm test`                                                                               | CLI: 45 test o'tdi. Boshqa paketlar: 125, 87, 5, 111 va 608 test (2 tasi skipped, avvaldan bor). Hech biri yiqilmadi |
| `pnpm build`                                                                              | o'tdi                                                                                                                |
| `env -u AGENTLOUNGE_USER_DATA node apps/cli/dist/bin.js list` (dev ilova ishlab turganda) | `No workers. Add one: agentlounge add <folder>`, chiqish kodi 0                                                      |
| `env -u AGENTLOUNGE_USER_DATA node apps/cli/dist/bin.js status`                           | `AgentLounge 0.1.0 (pid <ilova pid>), up 9m`, `Workers: 0 total, 0 running`, kod 0                                   |

## Platformalar

| Platforma        | Holat                                                                                                                                                                |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Linux, dev ilova | **Sinalgan** haqiqiy ilova bilan (`list`, `status`).                                                                                                                 |
| Linux, AppImage  | **Qisman**: AppImage ishga tushirilmadi, faqat ichidagi `package.json` o'qildi (`productName` yo'q). Xulosa Electron qoidasidan chiqarilgan, ishlatib tasdiqlanmadi. |
| macOS            | **Sinalmadi** (mashina yo'q). Yo'l Electron qoidasi bo'yicha (`~/Library/Application Support/@agentlounge/desktop`), faqat unit test.                                |
| Windows          | **Sinalmadi**. Yo'l `%APPDATA%\@agentlounge\desktop`, faqat unit test.                                                                                               |

## Nima qilinmadi

- `add` va `send` ishga tushirilmadi (haqiqiy `claude` sarflaydi).
- AppImage, macOS va Windows da haqiqiy ishga tushirish yo'q.
- Eski xato bilan solishtirish uchun eski CLI qayta ishga tushirilmadi: sabab koddan va `ls ~/.config` dan aniq ko'rindi.
- `docs/STATUS.md` ga tegilmadi (vazifada taqiqlangan).
