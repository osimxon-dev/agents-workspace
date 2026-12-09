# TeamHouse: o'rnatish va birinchi ochilish

Bu hujjat Linux AppImage uchun batafsil qo'llanma. Qisqa variant: [README.md](../README.md).

> Holat: hozir faqat Linux x86_64 AppImage yig'iladi (hozirgi versiya `0.1.0`: `TeamHouse-0.1.0-x86_64.AppImage`; 2026-12-04 dagi lokal sinovda versiya hali `0.0.0` edi). Sinov: 2026-12-04, Linux 7.0, Wayland sessiyasi, Electron 45.5.0. Windows va macOS paketlari yo'q va sinalmagan. Quyidagi natijalar shu sinovda kuzatilganlar; sinalmagan narsalar [hisobotda](reports/release-next.md).

## 1. Talablarni tekshirish

Terminalda:

```bash
claude --version          # Claude Code o'rnatilgan bo'lishi kerak
claude auth status        # "loggedIn": true bo'lishi kerak
```

Agar `loggedIn` `false` bo'lsa, terminalda `claude` ni ishga tushiring va akkauntingiz bilan kiring, so'ng `claude auth status` ni qayta tekshiring.

TeamHouse `claude` ni `PATH` dan qidiradi. Agar `claude` faqat bitta shell profilida bo'lsa, ilovani o'sha shelldan ishga tushiring yoki `PATH` ni umumiy qiling.

## 2. Yuklab olish va tekshirish

Relizdan ikki fayl kerak: `TeamHouse-<versiya>-x86_64.AppImage` va `SHA256SUMS`. Ikkalasini bitta papkaga qo'ying:

```bash
sha256sum -c SHA256SUMS
```

Kutilayotgan natija:

```
TeamHouse-<versiya>-x86_64.AppImage: OK
```

`FAILED` chiqsa, faylni qayta yuklang. Checksum mos kelmasa ilovani ishga tushirmang.

## 3. Ishga tushirish

```bash
chmod +x TeamHouse-<versiya>-x86_64.AppImage
./TeamHouse-<versiya>-x86_64.AppImage
```

AppImage ichida TeamHouse ikonkasi (16–512 px) va `teamhouse.desktop` yorlig'i bor; ochiq oyna shu yorliq bilan bog'lanishi uchun `StartupWMClass=teamhouse` yozilgan. Menyuga qo'shish (masalan, AppImageLauncher orqali) va panelda oyna-yorliq bog'lanishi hali haqiqiy ish stolida sinalmagan.

Ma'lum muammolar:

- **`libfuse2` yo'q.** AppImage `dlopen(): error loading libfuse.so.2` deb xato beradi. Yechim: `./TeamHouse-<versiya>-x86_64.AppImage --appimage-extract-and-run`, yoki `libfuse2` paketini o'rnating (Ubuntu 24.04+ da nomi `libfuse2t64`).
- **Konsolda `--ozone-platform=wayland is not compatible with Vulkan` yozuvi.** Sinovda bu ogohlantirish chiqdi, ilova baribir ishladi.
- **Sandbox xatosi.** Sinovda `--no-sandbox` kerak bo'lmadi. Agar Chromium sandbox xatosi chiqsa, repo egasiga xabar bering; `--no-sandbox` ni doimiy qilib qo'shmang.

## 4. Birinchi ochilish: doctor

Ilova ochilganda tekshiruv ekrani (doctor) quyidagilarni ko'rsatadi:

| Tekshiruv                     | Nima anglatadi                             | Yetishmasa                                          |
| ----------------------------- | ------------------------------------------ | --------------------------------------------------- |
| Claude o'rnatilgan            | `claude --version` ishlaydi                | Claude Code ni o'rnating                            |
| Claude akkauntga kirgan       | `claude auth status` → `loggedIn`          | Terminalda `claude` orqali kiring                   |
| TeamHouse hooklari ishlayapti | ichki hook sinovi                          | Ilovani qayta oching                                |
| Terminal moduli (node-pty)    | pty jarayon ishga tushadi                  | Paket buzilgan bo'lishi mumkin: qayta yuklang       |
| Umumiy hooklar                | `~/.claude/settings.json` da hooklar bormi | Ogohlantirish: ishchilar ularni ham ishga tushiradi |

Sinov natijasi (2026-12-04):

- **Toza HOME** (yangi bo'sh papka): Claude o'rnatilgan, pnpm, TeamHouse hooklari va terminal moduli (node-pty) "yaxshi". "Claude akkauntga kirgan" "muammo" chiqdi. Bu kutilgan: yangi HOME da Claude akkaunti yo'q.
- **Haqiqiy HOME** (Claude akkaunti kirgan): hamma tekshiruv "yaxshi", faqat "Umumiy hooklar" "muammo" bo'ldi. Sabab: sizning `~/.claude/settings.json` da global hooklar bor. Doctor "Bu nima?" tugmasi bilan tushuntiradi. Bu xavfsizlik xatosi emas, lekin ishchilar ham shu hooklarni ishga tushiradi.

Toza HOME da birinchi ishchi ishga tushganda Claude o'zining birinchi-ishga-tushirish ekranini ko'rsatadi (mavzu tanlash, keyin akkaunt). Bu ekran ishchi terminalida chiqadi, TeamHouse uni avtomatik o'tkazmaydi: terminalda o'zingiz tanlab davom eting.

## 5. Papka tanlash va birinchi ishchi

1. Yangi ishchi qo'shing va uning ishchi papkasini tanlang.
2. Papkada ishlaydigan loyiha bo'lsin; butun uy papkasini tanlamang.
3. Ishchi ishga tushgach, uning terminali va guruh chatidagi xabarlari ko'rinadi.

Sinovda kuzatilgan natija (haqiqiy HOME, papka matn maydoniga yo'l yozib):

- Ishchi qo'shildi, ishchi terminali ochildi, ishchi `Backend` roli bilan ishga tushdi.
- Birinchi marta papka uchun Claude **ishonchni tasdiqlash** savolini beradi ("Yes, I trust this folder"). Standart tanlov "No, exit": Enter bosilsa ishchi to'xtaydi. Terminalda pastga tugmasini bosing, so'ng Enter. TeamHouse bu savolni UI da ko'rsatmaydi, ishchi "ishga tushmoqda" holatida qoladi. Bu ma'lum muammo.
- Ishchi ishladi (`curl`, `touch` buyruqlari bajarildi), Limit ko'rsatkichi real raqam ko'rsatdi ("9% qoldi").
- Guruh chati: hozir placeholder ("Guruh chati keyingi bosqichda"). Xabar yuborish mumkin emas.
- Ruxsat so'rovi: bu sinovda Claude auto-mode ruxsat bergani uchun TeamHouse ruxsat markaziga so'rov yubormadi. Ruxsat oqimi to'liq sinalmadi (hisobotda ochiq).
- Saqlanish: ilovani yopib qayta ochganda ishchi yozuvi saqlanib qoldi (holati "chiqib ketdi"). Chat xabarlari yo'q, chunki chat hali yo'q.

## Maxfiylik

TeamHouse o'zi hech qanday serverga ma'lumot yubormaydi: telemetriya va avtomatik yangilanish yo'q, imlo tekshiruvi o'chirilgan. Ishchilar Claude Code orqali ishlaydi, shuning uchun so'rovlar, chat xabarlari va ishchilar o'qigan fayllar mazmuni Anthropic'ga yuboriladi. To'liq matn: [README](../README.md#maxfiylik). Ilovada: menyu (⋯) → "Ma'lumot".

## Ma'lumot joylashuvi

Linux'da:

- `~/.config/@teamhouse/desktop/teamhouse.db`: ilova ma'lumotlari (ishchilar, chat, vazifalar)
- `~/.config/@teamhouse/desktop/logs/teamhouse.log`: jurnal
- `~/.claude/`: Claude Code'ning o'z sozlamalari. TeamHouse bu papkadagi fayllarni tahrirlamaydi, lekin doctor `claude` buyrug'ini ishga tushirganda Claude Code o'z fayllarini yaratishi mumkin (masalan, `~/.claude.json`)

Ilovadagi ma'lumotlarni o'chirish uchun ilovani yoping va `~/.config/@teamhouse/` papkasini o'chiring. Bu ishchilar va chat tarixini ham o'chiradi.

**Eski "AgentLounge" va "Olam" ma'lumoti.** Ilova ilgari "AgentLounge" (undan oldin "Olam") deb atalgan. Birinchi ochilishda `~/.config/@agentlounge/desktop/` (yoki `@olam/desktop/`) bor bo'lsa, u `~/.config/@teamhouse/desktop/` ga **nusxalanadi** (`agentlounge.db` → `teamhouse.db`, `agentlounge.log` → `teamhouse.log`), eski papka o'zgarishsiz qoladi: uni o'zingiz o'chirmaguningizcha ikki nusxa disk joyini egallaydi. Eski `AGENTLOUNGE_*` va `OLAM_*` muhit o'zgaruvchilari bir versiya davomida ishlaydi (yangisi `TEAMHOUSE_*`). Hammasini o'chirish uchun `~/.config/@agentlounge/` va `~/.config/@olam/` ni ham o'chiring.

## Ma'lum cheklovlar

- Faqat Linux x86_64 AppImage yig'iladi. `.deb`, Windows va macOS yo'q.
- Ikonka hozircha Electron'ning standart ikonkasi.
- Ilova desktop yozuvi (`.desktop`) bilan to'liq bog'lanmagan: oyna ro'yxatda alohida ko'rinishi mumkin.
- Doctor `pnpm` tekshiruvini ham qiladi. Bu faqat ishlab chiquvchi uchun kerak; oddiy foydalanuvchida bu ogohlantirish chiqishi normal.
- Prototip grafikasi (tashqi rasmlar) paketga kirmaydi: ilova kod bilan chizilgan grafikani ishlatadi.

## Sinalmagan narsalar

- Haqiqiy `claude` bilan ishchi ishga tushirish (limit sarflanadi, egasi ruxsati kerak).
- Papka tanlash oynasi (native dialog): sinovda bosib ko'rilmagan.
- Doctor ekranining vizual natijasi va skrinshot: olinmagan.
- Windows va macOS paketlari.
