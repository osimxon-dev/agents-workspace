# Release-prep: v0.1.0 oldidan ikonka, desktopName, global_hooks

Branch: `agent/release-prep`. Sana: 2026-12-09. Versiya o'zgarmadi (`0.1.0`), tag va reliz yaratilmadi.

## 1. Ilova ikonkasi

- Yangi skript: `apps/desktop/scripts/make-icons.mjs` (yangi npm paket yo'q, faqat `node:fs`, `node:zlib`).
  - 32x32 katakli original piksel-art: qora plitka, stol yonidagi kichik personaj va amber ekranli monitor. Tashqi rasm yoki litsenziyali manba ishlatilmagan.
  - Ranglar `packages/tokens` dark palitrasidan: amber `#e8b454` (`warning`), stol `#5d4730` (`worldDesk`), chegara `#2a2a2a`.
  - Kattalashtirish yaqin qo'shni bo'yicha, yumshatishsiz. 512x512 da har katak aniq 16x16 piksel.
  - PNG: 8-bit RGBA, faqat IHDR/IDAT/IEND (vaqt yoki matn chunki yo'q), `deflateSync` sozlamalari qat'iy.
- Natija: `apps/desktop/resources/icons/<N>x<N>.png`, N = 16, 32, 48, 64, 128, 256, 512 (188, 293, 335, 367, 614, 1367, 4167 bayt).
- Qayta yaratish: `pnpm --filter @agentlounge/desktop icons`.
- Determinizm: skript ikki marta ishga tushirildi, `sha256sum` ikkala marta bir xil chiqdi.
- `package.json` → `build.linux.icon: "resources/icons"`. electron-builder 26.18.0 hujjati (`linuxOptions.d.ts`): "icon set directory or one png file … The icon filename must contain the size (e.g. 32x32.png)". Fayl nomlari shu talabga mos.
- Test: `apps/desktop/test/release-icons.test.ts`: barcha o'lchamlar bor; skript ikki marta bir xil bayt beradi; saqlangan fayllar skript natijasi bilan piksel bo'yicha bir xil (boshqa zlib versiyasi siqilgan baytlarni o'zgartirsa ham CI sinmasligi uchun); 512 px rasm katak xaritasining 16x kattalashtirilgani.

Skrinshot (512, 256, 128, 64, 48, 32, 16 px):

![ikonka](release-prep-icon.png)

Kuzatuv: 16 px da yaqin qo'shni tanlash kataklarning yarmini tashlab yuboradi, shuning uchun u yerda asosan amber ekran ko'rinadi. Alohida 16 px rasm chizish keyingi ish bo'lishi mumkin.

## 2. desktopName va metadata

`apps/desktop/package.json` ga qo'shildi:

- `desktopName: "agentlounge.desktop"`, `build.linux.syncDesktopName: true`
- `author: { "name": "osimxon-dev" }` (email yo'q), `homepage: "https://github.com/osimxon-dev/agents-workspace"`
- `description`: "Pixel office where real Claude Code sessions work as characters" (`.desktop` faylda `Comment=` bo'lib chiqadi)
- `scripts.icons`

`executableName` allaqachon `agentlounge`, `desktopName` asosi ham `agentlounge`: mos. electron-builder `desktopName` yo'q bo'lsa ogohlantiradi (`LinuxTargetHelper.js`: "Without it desktop environments may not link running windows to this .desktop entry"); bu yig'ishda u chiqmadi. `src/main` da `app.setName` / `setDesktopName` chaqiruvi yo'q, ya'ni Electron `package.json` dagi `desktopName` dan foydalanadi.

## 3. `doctor: global_hooks failed` sababi

Qayerdan: `apps/desktop/src/main/index.ts:197` har sahifa yuklanganda doctor ishlatadi va `ok: false` bo'lgan har tekshiruvni `logger.warn('doctor', '<id> failed')` deb yozadi.

Nima o'qiladi: `doctor.ts` dagi `realReadGlobalSettings` `~/.claude/settings.json` ni o'qiydi. `runDoctor` (~110–126-qator) undagi `hooks` obyektining kalitlarini (hodisa turlarini) sanaydi; kamida bitta bo'lsa `global_hooks` `ok: false` bo'ladi.

Sabab: foydalanuvchining global Claude sozlamalarida o'z hooklari bor. AgentLounge bu faylga hech qachon yozmaydi: o'z hooklarini har sessiyaga alohida `--settings` fayli bilan beradi (`src/main/agents/hooks.ts:1-2`, `manager.ts:543`). Demak ogohlantirish ilovaning o'z hooklaridan chiqmaydi. `docs/install.md` (2026-12-04 sinovi) ham shuni qayd etgan: haqiqiy HOME da faqat "Umumiy hooklar" muammo bo'lgan.

Xulosa: bu xato emas, tekshiruv atayin shunday ishlaydi (global hooklar ishchilarni sekinlatishi mumkinligi haqida ogohlantirish). Mantiq tuzatilmadi. Faqat log so'zi chalg'itadi: "failed" ogohlantirishni xato kabi ko'rsatadi. Buni o'zgartirish `src/main/index.ts` da (Runtime egaligi) bo'lardi, shuning uchun tegmadim. **Runtime agentiga taklif:** `global_hooks` uchun log darajasini `info` qilish yoki so'zni `global_hooks: warning (N event types)` ga almashtirish.

Haqiqiy `~/.claude/settings.json` ochib ko'rilmadi (vazifa taqiqlaydi); sabab kod va vaqtinchalik HOME testi bilan tasdiqlandi.

Test: `apps/desktop/test/release-doctor-global-hooks.test.ts`. `HOME` vaqtinchalik papkaga almashtiriladi va haqiqiy `realReadGlobalSettings` ishlaydi: fayl yo'q → ok; hooksiz sozlama → ok; 2 turdagi hook → `ok: false`, "2 event type(s)", hook buyrug'i matnda yo'q.

## 4. Tekshirish

| Buyruq                                              | Natija                                                                            |
| --------------------------------------------------- | --------------------------------------------------------------------------------- |
| `pnpm install --frozen-lockfile`                    | ok, lockfile o'zgarmadi                                                           |
| `pnpm lint`                                         | exit 0 (`--max-warnings=0`)                                                       |
| `pnpm format:check`                                 | "All matched files use Prettier code style!"                                      |
| `pnpm typecheck`                                    | exit 0 (6 paket)                                                                  |
| `pnpm test`                                         | hammasi o'tdi; desktop: 60 fayl + 1 o'tkazib yuborilgan, 527 test + 2 o'tkazilgan |
| `pnpm build`                                        | exit 0                                                                            |
| `pnpm --filter @agentlounge/desktop run dist:linux` | `AgentLounge-0.1.0-x86_64.AppImage`, 129 348 395 bayt                             |

Boshqa paketlar testlari: 26 fayl/125 test, 7/87, 1/5, 10/59, hammasi o'tdi.

Yakuniy daraxtda bitta zanjir: `pnpm install --frozen-lockfile && pnpm lint && pnpm format:check && pnpm typecheck && pnpm test && pnpm build` → `exit=0`, test raqamlari yuqoridagi bilan bir xil.

### AppImage ichidagi ikonka

`--appimage-extract` bilan ochildi. `usr/share/icons/hicolor/*/apps/agentlounge.png`:

| O'lcham | Bayt | sha256 (12)  | `resources/icons` bilan | Electron standarti `app-builder-lib/templates/icons/electron-linux`: bayt, sha256 (12) |
| ------- | ---- | ------------ | ----------------------- | -------------------------------------------------------------------------------------- |
| 16      | 188  | 8c294c0009af | bir xil (`cmp`)         | 832, a01d5b26902c                                                                      |
| 32      | 293  | b6e9dd0880c8 | bir xil                 | 2021, 4e901e0edf1b                                                                     |
| 48      | 335  | 60dec090528f | bir xil                 | 4476, b7f8bddb00be                                                                     |
| 64      | 367  | a3c64134bc4c | bir xil                 | 6621, 91e4fcae9bbe                                                                     |
| 128     | 614  | ce3cbb28a36e | bir xil                 | 18 107, a16b3d28d0fb                                                                   |
| 256     | 1367 | d64ce59deb5a | bir xil                 | 37 977, 21e8e6c276c1                                                                   |
| 512     | 4167 | d5c6b4641bd8 | bir xil                 | standart to'plamda 512 yo'q                                                            |

Yetti fayl ham `resources/icons` bilan bayt-ba-bayt bir xil, standart Electron ikonkalaridan hajm va xesh bo'yicha farq qiladi (`templates/icons/proton-native/linux` dagi ikkinchi standart to'plamdan ham farqli). `.DirIcon` → `usr/share/icons/hicolor/512x512/apps/agentlounge.png`.

AppImage ichidagi `agentlounge.desktop`: `Icon=agentlounge`, `StartupWMClass=agentlounge`, `Comment=Pixel office where real Claude Code sessions work as characters`, `Categories=Development;`.

AppImage ichidagi `resources/app.asar` → `package.json` (`@electron/asar` bilan o'qildi, u allaqachon electron-builder bog'liqligi): `desktopName: agentlounge.desktop`, `homepage` va `author: {name: osimxon-dev}` bor. Electron `app_id`/`WM_CLASS` ni shu fayldan oladi.

`git status`: `dist/` va `out/` `.gitignore` da (`.gitignore:2`, `:6`), commitga kirmadi.

## 5. Nima sinalmadi

- Haqiqiy ish stolida yorliq: AppImage menyuga qo'shilganda ikonkaning ko'rinishi va ochiq oynaning shu yorliq bilan bog'lanishi (GNOME/KDE paneli, Wayland `app_id`). Faqat `.desktop` fayl mazmuni tekshirildi.
- Oyna ikonkasi (`BrowserWindow` `icon`) qo'yilmadi: bu `src/main` (Runtime) da. Linux'da odatda `.desktop` ikonkasi ishlatiladi, lekin bu sinalmadi.
- `Exec=AppRun --no-sandbox %U` electron-builder standarti; o'zgartirilmadi va bu vazifada tekshirilmadi.
- CI (GitHub Actions) natijasi PR ochilgandan keyin ko'rinadi.
- Haqiqiy `claude` ishga tushirilmadi.
