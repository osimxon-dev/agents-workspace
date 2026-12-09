# CLI hisoboti (`agent/cli`): `npx agentlounge`

Sana: 2026-12-09. Branch: `agent/cli`. Reja: `docs/reports/cli-plan.md` (egasi tasdiqlagan: A yo'li, `add` va `send` yoqilgan, `requestSingleInstanceLock` qo'shilsin).

## 1. Nima qilindi

| Fayl                                                                           | O'zgarish                                                                                                                                                                                                          |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `apps/desktop/src/main/control.ts` (yangi)                                     | Boshqaruv serveri (`127.0.0.1`, o'z tokeni) va `cli.json` yozish/o'chirish. Yo'llar: `GET /v1/status`, `GET /v1/agents`, `POST /v1/agents`, `POST /v1/agents/:id/send`, `POST /v1/focus`. Ruxsatga yo'l yo'q.      |
| `apps/desktop/src/main/index.ts`                                               | `requestSingleInstanceLock` (ikkinchi ochilish mavjud oynani oldinga chiqarib, o'zi chiqadi), serverni yoqish, `before-quit` da yopish va `cli.json` o'chirish, `AGENTLOUNGE_NO_CLI=1`, umumiy `focusMainWindow()` |
| `apps/cli/` (yangi paket `agentlounge`)                                        | `src/{bin,cli,commands,client,resolve,format,errors,types}.ts`, `test/`, `package.json`, `README.md`, `LICENSE`. Tashqi bog'liqlik yo'q.                                                                           |
| `apps/desktop/test/control.test.ts`, `apps/cli/test/cli.test.ts`, `helpers.ts` | Testlar (§3)                                                                                                                                                                                                       |
| `LICENSES.md`, `knip.json`, `pnpm-lock.yaml`                                   | "yangi bog'liqlik yo'q" qatori; knip ga `apps/cli` kirish fayli; lock'ga faqat yangi `apps/cli` importer (3 dev bog'liqlik, versiyalari mavjudlar bilan bir xil)                                                   |
| `docs/guide/en/10-cli.md`, `docs/guide/uz/10-cli.md`, `docs/guide/README.md`   | Foydalanish hujjati (en, uz) va indeksga qator (ru ustuni `-`: rus tarjimasi yozilmadi)                                                                                                                            |

### "CLI dan" belgisi (egasining sharti)

Server har `send` xabarini **majburiy** `[from CLI] ` bilan boshlaydi (`CLI_PREFIX`), so'ng `sendChat(..., id, 'chat')` ga beradi. Belgi chat tarixida va ishchining o'ziga boradigan matnda bor; renderer'ga tegilmadi (u matnni o'zi ko'rsatadi). Mijoz prefiksni olib tashlay olmaydi: uni server qo'shadi, `mode`, `kind`, `from` kabi qo'shimcha maydonlar `400` bilan rad etiladi (`control.test.ts`: "marks the message", "cannot open a plan"). `add` bilan yaratilgan ishchi oddiy ishchi sifatida ofisda ko'rinadi, xabar yozmaydi.

Cheklov: belgi matn prefiksi, alohida stilli yorliq emas. Stilli yorliq uchun `packages/shared` ga maydon va renderer ishi kerak (UI agenti), qilinmadi.

## 2. Buyruqlar va natijalar

Yig'ilgan `dist/bin.js` ni ilovasiz, bo'sh vaqtinchalik profil papkasi bilan (`AGENTLOUNGE_USER_DATA` va `HOME`) ishga tushirish:

| Buyruq                  | Chiqish kodi | Chiqish                                                         |
| ----------------------- | ------------ | --------------------------------------------------------------- |
| `agentlounge --version` | 0            | `0.1.0`                                                         |
| `agentlounge status`    | 3            | `error: AgentLounge is not running. Start it: agentlounge open` |
| `agentlounge list`      | 3            | xuddi shu                                                       |
| `agentlounge send x y`  | 3            | xuddi shu                                                       |
| `agentlounge bogus`     | 2            | `error: unknown command "bogus"` + yordam                       |
| `agentlounge`           | 2            | yordam                                                          |

Ilova ishlagandagi chiqishlar (`list` jadvali, `add`, `send`, `status`, `open`) soxta server bilan `apps/cli/test/cli.test.ts` da aniq matn bo'yicha tekshirilgan, haqiqiy ilova bilan emas (§4).

## 3. Tekshiruvlar

`pnpm install --frozen-lockfile && pnpm lint && pnpm format:check && pnpm typecheck && pnpm test && pnpm build` va `pnpm knip`: hammasi exit 0 (oxirgi ish nusxasida).

- `lint` (`--max-warnings=0`), `format:check`, `typecheck`, `knip`: xatosiz.
- `apps/cli`: **39 test** (ilova yo'q / eskirgan pid / ulanish yo'q / buzuq `cli.json` → 3; noto'g'ri argument va flag → 2; `list`, `add`, `send` (topilmadi 4, ikki nomli 4, id boshi, bo'sh/uzun matn 2, 409 va 429 → 5), `status`, `open` (ishlayotgan ilova, topilmadi, `AGENTLOUNGE_APP`, AppImage, macOS `open -a`); `userDataDir` yo'llari).
- `apps/desktop`: **608 o'tdi, 2 o'tkazib yuborildi** (67 fayl o'tdi, 1 o'tkazib yuborildi; o'tkazib yuborilganlarni men qo'shmaganman). Shundan yangi `control.test.ts` **21 test**: tokensiz/noto'g'ri token 401; noto'g'ri `Host` 403; `Origin` bor 403; CORS sarlavhasi yo'q; 415; 413; ruxsat/tasdiq/kill/DELETE yo'llari 404; `send` da `command` rejimi va qo'shimcha maydonlar 400; `[from CLI]` prefiksi; `add` validatsiyasi va xato xaritasi (ichki xato matni qaytmaydi); tezlik chegarasi (30 → 429, bir daqiqadan keyin tiklanadi, o'qish chegaralanmaydi); jurnalda token/matn/id/yo'l yo'qligi (faqat `POST /v1/agents/:id/send 200` shaklidagi qatorlar); `cli.json` 0600 va aniq maydonlar; o'chirish faqat o'z tokeni bilan; token har safar yangi (48 hex).
- Boshqa uch paket testlari (125, 87, 5 va 111 test) hammasi o'tdi; ularga tegilmadi.
- Testlar vaqtinchalik papkada (`mkdtemp`, `AGENTLOUNGE_USER_DATA`); haqiqiy `~/.config` va `~/.claude` ga tegilmadi.
- `pnpm build` muvaffaqiyatli. `npm pack --dry-run` (`apps/cli`): 11 fayl, tarball 6.1 kB, ochilgan 16.8 kB: `LICENSE`, `README.md`, `package.json`, `dist/*.js`; `src`, `test`, `.env` yo'q. `.tgz` yaratilmadi.
- `npm view agentlounge` → 404 (nom bo'sh). Egasi aytganidek, nashr oldidan qayta tekshirilishi kerak.

## 4. Nima sinalmadi

- Haqiqiy `claude` bilan `add`/`send` (egasi limiti, ruxsat berilmagan). `send` ning ishchi PTY siga yetishi faqat soxta `AgentManager` bilan.
- Haqiqiy Electron ilova bilan to'liq aylanish (ilova → `cli.json` → CLI → ofisda personaj; ikkinchi ochilishning oynani oldinga chiqarishi): ilova ishga tushirilmadi.
- `[from CLI]` ning haqiqiy chat oynasida ko'rinishi: skrinshot olinmadi (renderer o'zgarmadi, shuning uchun 1440x900 va 375px skrinshot yo'q).
- `open` ning haqiqiy ilovani ishga tushirishi (faqat soxta bajariladigan fayl bilan); macOS va Windows yo'llari.
- `npm publish` va `npx agentlounge` ni reestrdan yuklash: nashr qilinmagan.

## 5. Nima qilinmadi / keyingi agentlar uchun

- **Release agenti:** `README.md` ga CLI bo'limi, CI ga `npm pack --dry-run` qadami, `apps/cli` ni nashr qilish tartibi.
- **UI agenti (ixtiyoriy):** chatda `[from CLI]` uchun stilli yorliq; sozlamalarda CLI ni yoqish/o'chirish (hozir faqat `AGENTLOUNGE_NO_CLI=1`); rus tarjimasi `docs/guide/ru/10-cli.md`.
- **Qolgan xavf** (reja §4): ishchi `cli.json` ni o'qib `add`/`send` chaqira oladi. Ruxsat so'rovlari baribir faqat ilovada; xabarlari `[from CLI]` bilan belgilanadi, ishchilar chegarasi va daqiqada 30 so'rov amal qiladi.
- `docs/STATUS.md` ga tegilmadi (G bandini boshqa agent yangilaydi).
- `npm publish` qilinmadi, teg qo'yilmadi.
