# Olam: o'rnatish va birinchi ochilish

Bu hujjat Linux AppImage uchun batafsil qo'llanma. Qisqa variant: [README.md](../README.md).

> Holat: hozir faqat Linux x86_64 AppImage yig'iladi. Sinov: 2026-12-04, Ubuntu (GNOME, Wayland), Electron 45.5.0. Windows va macOS paketlari yo'q va sinalmagan.

## 1. Talablarni tekshirish

Terminalda:

```bash
claude --version          # Claude Code o'rnatilgan bo'lishi kerak
claude auth status        # "loggedIn": true bo'lishi kerak
```

Agar `loggedIn` `false` bo'lsa, terminalda `claude` ni ishga tushiring va akkauntingiz bilan kiring, so'ng `claude auth status` ni qayta tekshiring.

Olam `claude` ni `PATH` dan qidiradi. Agar `claude` faqat bitta shell profilida bo'lsa, ilovani o'sha shelldan ishga tushiring yoki `PATH` ni umumiy qiling.

## 2. Yuklab olish va tekshirish

Relizdan ikki fayl kerak: `Olam-<versiya>-x86_64.AppImage` va `SHA256SUMS`. Ikkalasini bitta papkaga qo'ying:

```bash
sha256sum -c SHA256SUMS
```

Kutilayotgan natija:

```
Olam-<versiya>-x86_64.AppImage: OK
```

`FAILED` chiqsa, faylni qayta yuklang. Checksum mos kelmasa ilovani ishga tushirmang.

## 3. Ishga tushirish

```bash
chmod +x Olam-<versiya>-x86_64.AppImage
./Olam-<versiya>-x86_64.AppImage
```

Ma'lum muammolar:

- **`libfuse2` yo'q.** AppImage `dlopen(): error loading libfuse.so.2` deb xato beradi. Yechim: `./Olam-<versiya>-x86_64.AppImage --appimage-extract-and-run`, yoki `libfuse2` paketini o'rnating (Ubuntu 24.04+ da nomi `libfuse2t64`).
- **Konsolda `--ozone-platform=wayland is not compatible with Vulkan` yozuvi.** Sinovda bu ogohlantirish chiqdi, ilova baribir ishladi.
- **Sandbox xatosi.** Sinovda `--no-sandbox` kerak bo'lmadi. Agar Chromium sandbox xatosi chiqsa, repo egasiga xabar bering; `--no-sandbox` ni doimiy qilib qo'shmang.

## 4. Birinchi ochilish: doctor

Ilova ochilganda tekshiruv ekrani (doctor) quyidagilarni ko'rsatadi:

| Tekshiruv | Nima anglatadi | Yetishmasa |
|---|---|---|
| Claude o'rnatilgan | `claude --version` ishlaydi | Claude Code ni o'rnating |
| Claude akkauntga kirgan | `claude auth status` → `loggedIn` | Terminalda `claude` orqali kiring |
| Olam hooklari ishlayapti | ichki hook sinovi | Ilovani qayta oching |
| Terminal moduli (node-pty) | pty jarayon ishga tushadi | Paket buzilgan bo'lishi mumkin: qayta yuklang |
| Umumiy hooklar | `~/.claude/settings.json` da hooklar bormi | Ogohlantirish: ishchilar ularni ham ishga tushiradi |

Sinovda toza HOME bilan ilova jurnali `claude_logged_in` tekshiruvi muvaffaqiyatsiz bo'lganini yozdi. Bu kutilgan natija: yangi HOME da Claude akkaunti yo'q (`claude auth status` → `loggedIn: false`). `node-pty` ni paketlangan Electron ichida alohida sinash muvaffaqiyatli bo'ldi; doctor ekranidagi natija vizual tasdiqlanmagan.

## 5. Papka tanlash va birinchi ishchi

1. Yangi ishchi qo'shing va uning ishchi papkasini tanlang.
2. Papkada ishlaydigan loyiha bo'lsin; butun uy papkasini tanlamang.
3. Ishchi ishga tushgach, uning terminali va guruh chatidagi xabarlari ko'rinadi.

> Bu qadam sinovda tekshirilmagan (quyida "Sinalmagan narsalar").

## Ma'lumot joylashuvi

Linux'da:

- `~/.config/@olam/desktop/olam.db`: ilova ma'lumotlari (ishchilar, chat, vazifalar)
- `~/.config/@olam/desktop/logs/olam.log`: jurnal
- `~/.claude/`: Claude Code'ning o'z sozlamalari. Olam bu papkadagi fayllarni tahrirlamaydi, lekin doctor `claude` buyrug'ini ishga tushirganda Claude Code o'z fayllarini yaratishi mumkin (masalan, `~/.claude.json`)

Ilovadagi ma'lumotlarni o'chirish uchun ilovani yoping va `~/.config/@olam/` papkasini o'chiring. Bu ishchilar va chat tarixini ham o'chiradi.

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
