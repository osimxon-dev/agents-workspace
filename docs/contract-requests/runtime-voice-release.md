# Ovozli kiritish: Release egasiga so'rov, 2026-12-10

Runtime vazifasi (`docs/reports/ptt.md`) Release papkalariga **tegmaydi**, faqat quyidagilarni so'raydi. Tegilgan joylar (Release egasi ko'rib chiqsin, kichik): `apps/desktop/package.json` (§1), `pnpm-workspace.yaml`, `apps/desktop/electron.vite.config.ts`, `knip.json` (hisobotda "Release ga tegishli o'zgarishlar").

## 1. Qadoqlash (qilingan, tasdiqlash kerak)

- `apps/desktop/package.json`: `dependencies` ga `koffi`; `scripts` ga `fetch:libvosk`; `build.asarUnpack` ga `resources/vosk/**`. `koffi` platforma ikkiligi (`@koromix/koffi-linux-x64`) electron-builder tomonidan `app.asar.unpacked` ga o'zi chiqarilgani **tekshirildi** (haqiqiy `dist:linux` yig'ilishi).
- `pnpm-workspace.yaml`: `allowBuilds` ga `koffi: false` (uning `install` skripti faqat zaxira kompilyatsiya; tayyor ikkilik platforma paketida).
- `apps/desktop/electron.vite.config.ts`: main uchun ikkinchi kirish nuqtasi `sttWorker` (`out/main/sttWorker.js`), nutq jarayoni.

## 2. CI (qilinmagan, so'raladi)

- Reliz yig'ishdan oldin: `pnpm --filter @agentlounge/desktop fetch:libvosk` (libvosk 0.3.45 ni GitHub relizidan olib, sha256 `bbdc8ed8…c5fbb2` bilan tekshiradi, `resources/vosk/libvosk.so` ga qo'yadi). Bu qadamsiz AppImage ishlaydi, lekin ovoz tugmasi "nutq dvigateli yo'q" deydi.
- Ixtiyoriy: yig'ilgan AppImage hajmi ~+7 MB (siqilgan) / +26 MB (ochilgan).

## 3. Matnlar

- `README.md` "Maxfiylik": hozirgi "ilova tashqi so'rov yubormaydi" ma'nosi o'zgaradi. Endi **yagona istisno**: foydalanuvchi roziligi bilan til modelini `alphacephei.com` dan bir marta yuklash. Ovoz hech qayerga yuborilmaydi, matn esa yuborilganda Claude'ga yozilgan matn kabi ketadi.
- `docs/install.md`: ovozli kiritish haqida bir jumla (`docs/guide/*/11-voice.md` ga havola); ilova ma'lumotlari papkasida `voice/models/` (71-107 MB har til) paydo bo'lishi.
- macOS/Windows (E3): `NSMicrophoneUsageDescription` (Info.plist) va `askForMediaAccess`; hozir libvosk faqat Linux x64 uchun, boshqa platformalarda tugma "nutq dvigateli yo'q" holatida.
