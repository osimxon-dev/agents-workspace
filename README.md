# AgentLounge

AgentLounge — bitta ofis ko'rinishida bir nechta haqiqiy Claude Code ishchisini boshqaradigan ish stoli ilovasi. Har bir ishchi — o'z papkasida ishlaydigan alohida `claude` jarayoni. Ishchilar guruh chatida yozishadi va umumiy vazifalar taxtasidan ish olishadi; siz esa ularning ishini kuzatasiz, ruxsatlarni boshqarasiz va o'zgarishlarni ko'rib qaytarasiz.

> **Holat:** alfa. Hozircha faqat Linux uchun AppImage yig'iladi. Windows va macOS paketlari hali yig'ilmagan va sinalmagan.

## Nima qiladi

- **Ofis:** har bir Claude ishchisi o'z stolida; ishchilarning holati ko'rinadi.
- **Haqiqiy `claude`:** har bir ishchi sizning kompyuteringizdagi Claude Code CLI'ni terminal (PTY) ichida ishga tushiradi.
- **Papka:** har bir ishchi uchun ishchi papkani siz tanlaysiz.
- **Guruh chati:** siz va ishchilar bitta chatda yozishadi.
- **Vazifalar taxtasi:** koordinator reja tuzadi, siz uni tasdiqlaysiz, ishchilar vazifalarni olib bajaradi.
- **Ruxsatlar markazi va o'zgarishlar paneli:** ishchilar nimani o'zgartirganini ko'rasiz va kerak bo'lsa qaytarasiz (tasdiqlash bilan).
- **Limit ko'rsatkichi va xato jurnali:** Claude limiti va muammolar bir joyda ko'rinadi.
- **Tekshiruv (doctor):** birinchi ochilishda Claude o'rnatilganmi, kirilganmi, terminal moduli ishlayaptimi — tekshiriladi.

Ilovaning ma'lumotlari (`agentlounge.db`, jurnal) foydalanuvchi papkasida saqlanadi (Linux: `~/.config/@agentlounge/desktop/`). Jamoa chati uchun ichki server faqat `127.0.0.1` da ishlaydi.

## Talablar

1. **Claude Code o'rnatilgan.** Terminalda `claude --version` ishlashi kerak.
2. **Claude Code'ga kirilgan.** Terminalda `claude` ni bir marta ishga tushirib, akkauntingiz bilan kiring. Tekshirish: `claude auth status` → `"loggedIn": true`.
3. **Linux, x86_64** (hozirgi yagona paket). Taxminan 130 MB joy.

AgentLounge ichidagi doctor ekrani bu talablarni tekshiradi va nima yetishmasligini aytadi. Claude hisobi, API kaliti yoki to'lov AgentLounge tomonidan berilmaydi: Claude Code o'z akkauntingiz bilan ishlaydi.

## O'rnatish (Linux)

Batafsil qo'llanma: [docs/install.md](docs/install.md).

1. Relizlar sahifasidan `AgentLounge-0.1.0-x86_64.AppImage` va `SHA256SUMS` faylini yuklab oling. (Hozirgi versiya `0.1.0`; boshqa versiyada fayl nomidagi raqam boshqacha bo'ladi.)
2. Tekshiring (fayl buzilmaganini tasdiqlash), ikkala fayl bir papkada tursin:
   ```bash
   sha256sum -c SHA256SUMS
   ```
   Natija `AgentLounge-0.1.0-x86_64.AppImage: OK` bo'lishi kerak.
3. Ishga tushiruvchi ruxsatini bering va oching:
   ```bash
   chmod +x AgentLounge-0.1.0-x86_64.AppImage
   ./AgentLounge-0.1.0-x86_64.AppImage
   ```
   Agar ilova `libfuse2` yo'q deb xabar bersa: `./AgentLounge-0.1.0-x86_64.AppImage --appimage-extract-and-run`.

Relizlar avval **qoralama** (draft) holatida chiqadi: egasi tekshirib e'lon qilmaguncha ular ommaga ko'rinmaydi.

## Windows va macOS (hali yig'ilmagan)

Quyidagi ko'rsatmalar paketlar chiqqanda qo'llaniladi. Hozir bunday paket yo'q va u sinalmagan.

- **Windows:** paket imzolanmagan bo'lishi mumkin, SmartScreen ogohlantiradi. **"More info"** → **"Run anyway"** tugmasini bosing. Oldin SHA256 yig'indisini tekshiring.
- **macOS:** paket imzolanmagan bo'lishi mumkin, Gatekeeper ochishni to'sadi. Finder'da ilovani o'ng tugma bilan bosib **"Open"** ni tanlang. Yoki Terminalda karantin belgisini olib tashlang:
  ```bash
  xattr -cr /Applications/AgentLounge.app
  ```

## Xavfsizlik

- Ishchilar tanlangan papkadagi fayllarni o'qiydi va o'zgartiradi. Papkani ehtiyotkorlik bilan tanlang (butun uy papkasini emas, aniq loyiha papkasini).
- Ruxsatlar markazi va o'zgarishlar panelini muntazam ko'rib turing.
- Paket hozircha imzolanmagan. Yuklab olgach SHA256 yig'indisini tekshiring.

## Maxfiylik

- AgentLounge o'zi hech qanday serverga ma'lumot yubormaydi: telemetriya, statistika va avtomatik yangilanish yo'q. Ilova faqat shu kompyuter ichidagi aloqani (`127.0.0.1`) ishlatadi; imlo tekshiruvi ham o'chirilgan, chunki u Linux'da lug'atni internetdan yuklaydi.
- Ishchilar rasmiy Claude Code (`claude`) orqali ishlaydi. Shuning uchun siz yozgan so'rovlar, chat xabarlari va ishchilar o'qigan fayllar mazmuni Anthropic'ga yuboriladi, xuddi terminalda `claude` ishlatgandagidek. Anthropic'ning shartlari va maxfiylik siyosati amal qiladi.
- AgentLounge Claude'ning kirish ma'lumotlarini o'qimaydi va global sozlamalaringizni (`~/.claude/settings.json`) o'zgartirmaydi.
- Ishchilar ro'yxati, chat va jurnal faqat shu kompyuterda saqlanadi. Qayerda ekani [docs/install.md](docs/install.md#malumot-joylashuvi) da.

Ilova ichida xuddi shu matnning qisqa varianti bor: menyu (⋯) → "Ma'lumot".

## Litsenziya

[MIT](LICENSE). Ilovaning grafikasi kodda chiziladi; tashqi rasm to'plamlari ishlatilmagan. Batafsil: [LICENSES.md](LICENSES.md).

## Ishlab chiqish

```bash
pnpm install --frozen-lockfile
pnpm --filter @agentlounge/desktop run dev          # ishlab chiqish rejimi
pnpm --filter @agentlounge/desktop run dist:linux   # AppImage yig'ish -> apps/desktop/dist/
```

Yig'ilgan paketda `team-mcp.cjs` va `node-pty` `app.asar.unpacked` papkasida turadi. `node-pty` Electron uchun `apps/desktop/scripts/rebuild-pty.mjs` bilan yig'iladi.

Hujjatlar: [docs/README.md](docs/README.md) · o'rnatish: [docs/install.md](docs/install.md) · holat: [docs/STATUS.md](docs/STATUS.md) · hisobotlar: [docs/reports/](docs/reports/)

## Hissa qo'shish

Loyihaga hissa qo'shish qoidalari, xavfsizlik va hamjamiyat me'yorlari bilan tanishing:

- [Hissa qo'shish qo'llanmasi (CONTRIBUTING.md)](CONTRIBUTING.md)
- [Xavfsizlik siyosati (SECURITY.md)](SECURITY.md)
- [Hamjamiyat qoidalari (CODE_OF_CONDUCT.md)](CODE_OF_CONDUCT.md)
