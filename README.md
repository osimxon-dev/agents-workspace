# TeamHouse

TeamHouse — bitta ofis ko'rinishida bir nechta haqiqiy Claude Code ishchisini boshqaradigan ish stoli ilovasi. Har bir ishchi — o'z papkasida ishlaydigan alohida `claude` jarayoni. Ishchilar guruh chatida yozishadi va umumiy vazifalar taxtasidan ish olishadi; siz esa ularning ishini kuzatasiz, ruxsatlarni boshqarasiz va o'zgarishlarni ko'rib qaytarasiz.

> **Holat:** alfa. Hozircha ilovaning faqat Linux AppImage'i yig'iladi. Windows va macOS ilova paketlari hali yo'q. `teamhouse` buyruq-qatori (CLI) uchta platforma uchun yig'iladi, lekin Windows va macOS fayllari hali sinalmagan.

## Nima qiladi

- **Ofis:** har bir Claude ishchisi o'z stolida; ishchilarning holati ko'rinadi.
- **Haqiqiy `claude`:** har bir ishchi sizning kompyuteringizdagi Claude Code CLI'ni terminal (PTY) ichida ishga tushiradi.
- **Papka:** har bir ishchi uchun ishchi papkani siz tanlaysiz.
- **Guruh chati:** siz va ishchilar bitta chatda yozishadi. Ovoz bilan yozish ham bor (beta).
- **Vazifalar taxtasi:** koordinator reja tuzadi, siz uni tasdiqlaysiz, ishchilar vazifalarni olib bajaradi.
- **Ruxsatlar markazi va o'zgarishlar paneli:** ishchilar nimani o'zgartirganini ko'rasiz va kerak bo'lsa qaytarasiz (tasdiqlash bilan).
- **Limit ko'rsatkichi va xato jurnali:** Claude limiti va muammolar bir joyda ko'rinadi.
- **Tekshiruv (doctor):** birinchi ochilishda Claude o'rnatilganmi, kirilganmi, terminal moduli ishlayaptimi — tekshiriladi.
- **`teamhouse` buyrug'i:** ilova ishlab turganda terminaldan ishchilar ro'yxati, ishchi qo'shish va xabar yuborish.

Ilovaning ma'lumotlari (`teamhouse.db`, jurnal) foydalanuvchi papkasida saqlanadi (Linux: `~/.config/@teamhouse/desktop/`). Ichki server faqat `127.0.0.1` da ishlaydi.

## Talablar

1. **Claude Code o'rnatilgan.** Terminalda `claude --version` ishlashi kerak.
2. **Claude Code'ga kirilgan.** Terminalda `claude` ni bir marta ishga tushirib, akkauntingiz bilan kiring. Tekshirish: `claude auth status` → `"loggedIn": true`.
3. **Linux, x86_64** (ilova uchun hozirgi yagona paket). Taxminan 130 MB joy.

TeamHouse ichidagi doctor ekrani bu talablarni tekshiradi va nima yetishmasligini aytadi. Claude hisobi, API kaliti yoki to'lov TeamHouse tomonidan berilmaydi: Claude Code o'z akkauntingiz bilan ishlaydi.

## Yuklab olish

Fayllar GitHub'dagi **Releases** sahifasida: `https://github.com/osimxon-dev/team-house/releases`.

> Relizlar avval **qoralama** (draft) holatida chiqadi: egasi tekshirib e'lon qilmaguncha ular ommaga ko'rinmaydi. Relizlar sahifasida fayl ko'rinmasa, reliz hali e'lon qilinmagan.

| Fayl                                  | Nima uchun                                  |
| ------------------------------------- | ------------------------------------------- |
| `TeamHouse-<versiya>-x86_64.AppImage` | Ilovaning o'zi (Linux)                      |
| `SHA256SUMS`                          | Yuklangan fayl buzilmaganini tekshirish     |
| `teamhouse-cli-Linux-X64.zip`         | `teamhouse` buyrug'i (Linux)                |
| `teamhouse-cli-macOS-ARM64.zip`       | `teamhouse` buyrug'i (macOS, Apple Silicon) |
| `teamhouse-cli-Windows-X64.zip`       | `teamhouse` buyrug'i (Windows)              |

## Terminal orqali yuklash (reliz e'lon qilinmaguncha)

Relizlar draft bo'lgani uchun to'g'ridan-to'g'ri havola ishlamaydi. Hozir fayllarni CI artefaktlaridan `gh` bilan olish mumkin (`gh auth login` kerak):

```bash
mkdir -p ~/Downloads/teamhouse && cd ~/Downloads/teamhouse
gh run download <CLI-run-id> -R osimxon-dev/team-house -n teamhouse-cli-Linux-X64 -D cli
gh run download <app-run-id> -R osimxon-dev/team-house -n teamhouse-linux-appimage -D app
```

`<CLI-run-id>` va `<app-run-id>` ni CI'ning `cli-binaries` va `release` ishlari raqamlari bilan almashtiring (`gh run list -R osimxon-dev/team-house --workflow cli-binaries.yml`). Tarmoq uzilsa, buyruqni qayta ishga tushiring.

## Ilovani o'rnatish (Linux)

Batafsil qo'llanma: [docs/install.md](docs/install.md).

Terminal orqali yuklangan bo'lsa, AppImage'ni o'rnating:

```bash
mkdir -p ~/Applications
cp ~/Downloads/teamhouse/app/TeamHouse-*.AppImage ~/Applications/
chmod +x ~/Applications/TeamHouse-*.AppImage
```

Keyin `teamhouse open` ilovani ochadi (u AppImage'ni `~/Applications/` dan topadi).

Relizdan yuklaganda:

1. Relizdan `TeamHouse-<versiya>-x86_64.AppImage` va `SHA256SUMS` ni yuklab, bitta papkaga qo'ying.
2. Tekshiring (ikkala fayl bir papkada bo'lsin):
   ```bash
   sha256sum -c SHA256SUMS
   ```
   Natija `TeamHouse-<versiya>-x86_64.AppImage: OK` bo'lishi kerak. `FAILED` chiqsa, faylni qayta yuklang.
3. Ishga tushiruvchi ruxsatini bering va oching:
   ```bash
   chmod +x TeamHouse-<versiya>-x86_64.AppImage
   ./TeamHouse-<versiya>-x86_64.AppImage
   ```
   Agar `libfuse2` yo'q deb xabar bersa, ikki yo'l bor:
   - `./TeamHouse-<versiya>-x86_64.AppImage --appimage-extract-and-run`
   - yoki paketni o'rnating (Ubuntu 24.04 va undan yangi): `sudo apt install libfuse2t64`

## `teamhouse` buyrug'ini o'rnatish (CLI)

CLI ixtiyoriy. U ishlab turgan ilovaga terminaldan buyruq yuboradi, o'zi alohida ilova emas.

**Linux:**

```bash
unzip teamhouse-cli-Linux-X64.zip
mkdir -p ~/.local/bin
mv teamhouse-linux-x64 ~/.local/bin/teamhouse
chmod +x ~/.local/bin/teamhouse
teamhouse --help
```

Agar `teamhouse: command not found` chiqsa, `~/.local/bin` PATH da emas. Uni `~/.bashrc` ga qo'shing va terminalni qayta oching:

```bash
export PATH="$HOME/.local/bin:$PATH"
```

**macOS va Windows:** zipni oching, ichidagi faylni PATH'dagi papkaga qo'ying va `teamhouse --help` ni ishga tushiring. Windows'da fayl `.exe` bo'ladi. Bu ikki platforma hali sinalmagan: xato chiqsa, loyiha egasiga xabar bering.

## Birinchi ishga tushirish

1. **Ilovani oching.** AppImage'ni ikki marta bosing yoki `./TeamHouse-...AppImage` deb ishga tushiring. Yoki CLI bilan: `teamhouse open`.
2. **Doctor ekrani.** Ochilganda tekshiruv chiqadi. Hamma qatori "yaxshi" bo'lishi kerak. "Claude akkauntga kirgan" qizil bo'lsa, terminalda `claude` ni ishga tushirib kiring, so'ng ilovani qayta oching.
3. **Ishchi qo'shing.** **Add worker** tugmasini bosing va ishchi uchun papka tanlang. Papka aniq loyiha papkasi bo'lsin, butun uy papkasi emas.
4. **Ishonch so'rovi.** Claude papkaga birinchi marta kirganda "Yes, I trust this folder" deb so'raydi. Ishchi terminalida o'zingiz tanlang (pastga tugmasi, so'ng Enter). Standart tanlov "No, exit" bo'lgani uchun Enter bosilsa ishchi to'xtaydi.
5. **Xabar yozing.** Chatda ishchiga yozing. Ishchi javobi chatda ko'rinadi.

## Ilovadan foydalanish

- **Ofis:** ishchilar stollarida ishlaydi va holatini ko'rsatadi.
- **Terminal:** ishchilarning terminal chiqishi uchun yuqoridagi **Terminal** tabini oching.
- **Chat:** siz va ishchilar bitta chatda yozishadi.
- **Ovoz (beta):** chatda mikrofon tugmasi bor. Birinchi marta ishlatganda til modeli yuklab olish so'raladi; model faqat siz rozi bo'lganingizdan keyin yuklanadi. Aniqlik o'lchovlari: [docs/reports/voice-input.md](docs/reports/voice-input.md).
- **Ruxsatlar va o'zgarishlar:** ishchi biror narsani o'zgartirmoqchi bo'lsa, ruxsat so'raydi. O'zgarishlar panelida qilingan o'zgarishlarni ko'rib, kerak bo'lsa qaytarishingiz mumkin.

## `teamhouse` buyruqlari

Buyruqlar ilova ishlab turganda ishlaydi.

```bash
teamhouse list                       # ishchilar va holati
teamhouse list --json                # shu narsa JSON ko'rinishida
teamhouse add ~/projects/api         # papka bilan yangi ishchi
teamhouse add ~/projects/api --name api
teamhouse send api "testlarni ishga tushir"   # ishchiga xabar (nomi, id yoki id boshlanishi bilan)
teamhouse status                     # ilova versiyasi, ishchilar soni, kutilayotgan ruxsatlar
teamhouse open                       # ilovani ochish yoki oynasini oldinga chiqarish
```

Chiqish kodlari: `0` muvaffaqiyat, `1` xato, `2` noto'g'ri buyruq, `3` ilova ishlamayapti, `4` ishchi topilmadi, `5` ilova so'rovni rad etdi.

> `teamhouse add` va `teamhouse send` haqiqiy Claude sessiyasini ishga tushiradi va sizning limitingizdan foydalanadi.

`teamhouse open` ilovani quyidagi joylardan qidiradi: Linux'da `~/Applications/TeamHouse*.AppImage`, macOS'da `/Applications/TeamHouse.app`, Windows'da `%LOCALAPPDATA%\Programs\TeamHouse\TeamHouse.exe`. Boshqa joyda bo'lsa, yo'lini `TEAMHOUSE_APP` muhit o'zgaruvchisiga yozing.

## Windows va macOS ilovasi (hali yig'ilmagan)

Quyidagi ko'rsatmalar paketlar chiqqanda qo'llaniladi. Hozir bunday paket yo'q va u sinalmagan.

- **Windows:** paket imzolanmagan bo'lishi mumkin, SmartScreen ogohlantiradi. **"More info"** → **"Run anyway"** tugmasini bosing. Oldin SHA256 yig'indisini tekshiring.
- **macOS:** paket imzolanmagan bo'lishi mumkin, Gatekeeper ochishni to'sadi. Finder'da ilovani o'ng tugma bilan bosib **"Open"** ni tanlang. Yoki Terminalda karantin belgisini olib tashlang:
  ```bash
  xattr -cr /Applications/TeamHouse.app
  ```

## Xavfsizlik

- Ishchilar tanlangan papkadagi fayllarni o'qiydi va o'zgartiradi. Papkani ehtiyotkorlik bilan tanlang (butun uy papkasini emas, aniq loyiha papkasini).
- Ruxsatlar markazi va o'zgarishlar panelini muntazam ko'rib turing.
- Paket hozircha imzolanmagan. Yuklab olgach SHA256 yig'indisini tekshiring.

## Maxfiylik

- TeamHouse o'zi hech qanday serverga ma'lumot yubormaydi: telemetriya, statistika va avtomatik yangilanish yo'q. Ilova faqat shu kompyuter ichidagi aloqani (`127.0.0.1`) ishlatadi; imlo tekshiruvi ham o'chirilgan, chunki u Linux'da lug'atni internetdan yuklaydi.
- Ishchilar rasmiy Claude Code (`claude`) orqali ishlaydi. Shuning uchun siz yozgan so'rovlar, chat xabarlari va ishchilar o'qigan fayllar mazmuni Anthropic'ga yuboriladi, xuddi terminalda `claude` ishlatgandagidek. Anthropic'ning shartlari va maxfiylik siyosati amal qiladi.
- TeamHouse Claude'ning kirish ma'lumotlarini o'qimaydi va global sozlamalaringizni (`~/.claude/settings.json`) o'zgartirmaydi.
- Ishchilar ro'yxati, chat va jurnal faqat shu kompyuterda saqlanadi. Qayerda ekani [docs/install.md](docs/install.md#malumot-joylashuvi) da.

Ilova ichida xuddi shu matnning qisqa varianti bor: menyu (⋯) → "Ma'lumot".

## Muammolar

| Belgi                             | Sabab                          | Yechim                                                                  |
| --------------------------------- | ------------------------------ | ----------------------------------------------------------------------- |
| `libfuse.so.2` xatosi             | AppImage uchun `libfuse2` yo'q | `libfuse2t64` ni o'rnating yoki `--appimage-extract-and-run` ishlating  |
| `teamhouse: command not found`    | `~/.local/bin` PATH da emas    | `export PATH="$HOME/.local/bin:$PATH"`                                  |
| `teamhouse open`: "app not found" | Ilova kutilgan joyda emas      | AppImage'ni `~/Applications/` ga qo'ying yoki `TEAMHOUSE_APP` ni yozing |
| `teamhouse list`: kod 3           | Ilova ishlamayapti             | `teamhouse open`                                                        |
| Ishchi "ishga tushmoqda"da qoladi | Ishonch so'rovi javobsiz       | Ishchi terminalida tanlovni o'zingiz bajaring                           |

Batafsil ma'lum muammolar: [docs/install.md](docs/install.md).

## Litsenziya

[MIT](LICENSE). Ilovaning grafikasi kodda chiziladi; tashqi rasm to'plamlari ishlatilmagan. Batafsil: [LICENSES.md](LICENSES.md).

## Ishlab chiqish

```bash
pnpm install --frozen-lockfile
pnpm --filter @teamhouse/desktop run dev          # ishlab chiqish rejimi
pnpm --filter @teamhouse/desktop run dist:linux   # AppImage yig'ish -> apps/desktop/dist/
```

Yig'ilgan paketda `team-mcp.cjs` va `node-pty` `app.asar.unpacked` papkasida turadi. `node-pty` Electron uchun `apps/desktop/scripts/rebuild-pty.mjs` bilan yig'iladi.

Hujjatlar: [docs/README.md](docs/README.md) · o'rnatish: [docs/install.md](docs/install.md) · holat: [docs/STATUS.md](docs/STATUS.md) · hisobotlar: [docs/reports/](docs/reports/)

## Hissa qo'shish

Loyihaga hissa qo'shish qoidalari, xavfsizlik va hamjamiyat me'yorlari bilan tanishing:

- [Hissa qo'shish qo'llanmasi (CONTRIBUTING.md)](CONTRIBUTING.md)
- [Xavfsizlik siyosati (SECURITY.md)](SECURITY.md)
- [Hamjamiyat qoidalari (CODE_OF_CONDUCT.md)](CODE_OF_CONDUCT.md)
