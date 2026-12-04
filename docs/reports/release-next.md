# Hisobot: qadoqlash va birinchi foydalanuvchi (release-next)

Branch: `agent/release-package` (origin/main dan, `git merge origin/main`: already up to date). Reja: `docs/roadmap/next/03-release.md`.
Sana: 2026-12-04. Muhit: Ubuntu, GNOME/Wayland, Node 22.23.4, pnpm 12.25.1, x86_64.

## Natija qisqacha

| Vazifa | Holat | Dalil |
|---|---|---|
| 1. asarUnpack: `team-mcp.cjs` va `node-pty` | **Bajarildi** | `apps/desktop/package.json` `build.asarUnpack`; paketda ikkalasi `app.asar.unpacked` da; MCP `initialize` va `tools/list` javob berdi; node-pty pty jarayon ishga tushirdi |
| 2. AppImage + SHA256SUMS | **Bajarildi** (lokal) | `Olam-0.0.0-x86_64.AppImage` (129 MB), `sha256sum -c SHA256SUMS` → OK |
| 3. Toza profil sinovi | **Qisman** | ilova toza HOME da ishga tushdi, jurnal yozdi, `olam.db` yaratildi, doctor `claude_logged_in` ni yiqitdi (kutilgan). Papka tanlash va skrinshot **sinalmagan** (pastda) |
| 4. README.md + docs/install.md | **Yozildi** | `README.md`, `docs/install.md`. Windows/macOS bo'limlari yozildi, lekin paketlar yo'q, sinalmagan |
| 5. GitHub Actions: tag build, draft release | **PR build yashil; tag/draft sinalmagan** | `.github/workflows/release.yml`. PR #25, `dfb9ebc` da `build AppImage` = pass (1m18s), run: https://github.com/osimxon-dev/agents-workspace/actions/runs/47310492309 . `draft release` faqat tag da ishlaydi, hozir skipped |
| 6. Lockfile: `@olam/worker` | **Saqlandi** (olib tashlanmadi) | pastda sabab |

## Qilingan o'zgarishlar

- `apps/desktop/package.json`:
  - `devDependencies.electron-builder` `26.18.0`.
  - skript `dist:linux`: `electron-vite build && electron-builder --linux AppImage --publish never`.
  - `build` bloki: `files` (`out/**`, `resources/**`, `package.json`), `asarUnpack` (`resources/team-mcp.cjs`, `**/node_modules/node-pty/**`), `npmRebuild: false` (node-pty `rebuild-pty.mjs` bilan yig'iladi), `publish: null`, `linux.target: AppImage`, `executableName: olam`.
- `pnpm-workspace.yaml`: `allowBuilds.electron-winstaller: false`. Sabab: pnpm 12 uni bloklagan; u faqat Windows installer uchun.
- `pnpm-lock.yaml`: `electron-builder` va bog'liqliklari qo'shildi. Mavjud versiyalar o'zgarmadi (`electron 45.5.0`, `electron-vite 6.0.0`, `node-gyp 11.5.0`), faqat peer-suffikslar qayta hisoblandi.
- Kod o'zgarmadi: `src/main`, `src/renderer`, `src/preload` tegilmagan.

### 6-band: `@olam/worker`
Saqlandi. `apps/desktop/src/main/agents/teamBoard.ts` uni runtime da import qiladi (`@olam/worker/orchestrator/allocate`, `.../plan`). Build'da bu kod `out/main/index.js` ichiga kiritiladi (tashqi `require` ro'yxatida yo'q), shuning uchun devDependency bo'lib qolishi xavfsiz. Olib tashlansa, build buziladi.

## Tekshiruvlar (buyruq → natija)

- `pnpm install --frozen-lockfile` → 0 (node-pty postinstall Electron ABI uchun kompilyatsiya qildi).
- `pnpm -r --workspace-concurrency=1 run typecheck` → 0.
- `pnpm --filter @olam/desktop run test` → 11 fayl o'tdi, 1 o'tkazib yuborilgan; 128 test o'tdi, 2 o'tkazib yuborilgan.
- `pnpm --filter @olam/desktop run build` → 0.
- `pnpm --filter @olam/desktop run dist:linux` → 0, `dist/Olam-0.0.0-x86_64.AppImage`.
- `sha256sum -c SHA256SUMS` → `Olam-0.0.0-x86_64.AppImage: OK` (yakuniy fayl ustida).
- Asar tarkibi: `team-mcp.cjs` va `node-pty` `app.asar.unpacked` da. `pty.node` Electron 45.5.0 uchun kompilyatsiya qilingan.
- `ELECTRON_RUN_AS_NODE=1 ./olam <app.asar>/resources/team-mcp.cjs` ga `initialize` yuborildi → `serverInfo: team`, `tools/list` ro'yxati qaytdi. Claude limiti sarflanmadi.
- `ELECTRON_RUN_AS_NODE=1 ./olam -e` orqali paketlangan `node-pty` `/bin/echo` ni spawn qildi → `exit 0`, chiqish `pty-ok`.
- `claude --version` → `2.1.336 (Claude Code)`. Toza HOME da `claude auth status` → `loggedIn: false` (kutilgan, doctor shunga mos).
- Ikkinchi build (versiya sinovi) bilan `-c.extraMetadata.version` va `-c.artifactName` ishlashi tekshirildi: fayl nomi va asar ichidagi versiya `0.1.0` bo'ldi. CI shu usulni ishlatadi (`pnpm run dist:linux -- ...` argumentlarni yetkazmaydi, shuning uchun CI `electron-builder` ni to'g'ridan-to'g'ri chaqiradi).

### Toza profil sinovi
- HOME: `mktemp -d` (yangi). XDG papkalari ham shunga yo'naltirildi.
- Ishga tushirish: `./Olam-0.0.0-x86_64.AppImage --appimage-extract-and-run` (libfuse2 yo'q). `--no-sandbox` **ishlatilmadi**, ilova oddiy ishga tushdi.
- Jurnal (`<toza HOME>/.config/@olam/desktop/logs/olam.log`):
  - `start 0.0.0 electron 45.5.0`
  - `doctor claude_logged_in failed` (toza HOME da akkaunt yo'q, kutilgan)
- `olam.db` toza HOME da yaratildi.
- Konsolda ogohlantirish: `--ozone-platform=wayland is not compatible with Vulkan`. Ilova ishladi.

## Sinalmagan narsalar (ochiq)

1. **Papka tanlash (native dialog):** bosib sinalmadi. Ekran bilan ishlash bu muhitda mumkin bo'lmadi (pastda).
2. **Skrinshot / ekran yozuvi:** olinmadi. Sabab: ekran olish urinishi (GNOME Shell va xdg-desktop-portal orqali) avtomatik xavfsizlik tekshiruvi tomonidan rad etildi, chunki bu foydalanuvchining butun ish stolini tasvirga olish bo'lardi. Shundan keyin boshqa ekran-olish usullari sinalmadi. Doctor ekranining vizual natijasi tasdiqlanmagan.
3. **Haqiqiy `claude` bilan ishchi:** ishga tushirilmadi (limit sarflanadi, egasi ruxsati kerak).
4. **Windows va macOS:** paket yo'q, konfiguratsiya yo'q, sinalmagan. README'dagi ko'rsatmalar "hali yig'ilmagan" deb belgilangan.
5. **GitHub Actions:** PR dagi `build-linux` (nomi `build AppImage`) `dfb9ebc` commitida yashil: https://github.com/osimxon-dev/agents-workspace/actions/runs/47310492309 . Tag bilan `draft-release` yo'li sinalmagan: tag qo'yilmagan, egasi qaroriga qoldi. `draft-release` `GH_REPO` ni oladi (checkout yo'q, `gh` repo kontekstini shundan oladi).

## Topilgan muammolar (kodga tegilmadi, egalariga)

1. **`apps/desktop/src/main/index.ts:73`** izohi: "packaging must unpack this file; not done yet". Endi bajarildi, izoh eskirgan. Egasi: runtime yoki UI agenti (kod).
2. **Doctor `pnpm_installed`** oddiy foydalanuvchiga ogohlantirish beradi (pnpm faqat ishlab chiquvchi uchun). Egasi: UI agenti.
3. **`claude` faqat `PATH` dan qidiriladi** (`doctor.ts:32`, `manager.ts`). AppImage ni desktop launcher'dan ochganda `PATH` boshqacha bo'lishi mumkin (`~/.local/bin` yo'q bo'lishi mumkin). Bu sinovda terminaldan ochilgani uchun tekshirilmadi. Egasi: runtime agenti. Tavsiya: launcher'dan ochish sinovi.
4. **Ma'lumot papkasi dev va paket uchun bir xil:** `userData` nomi `package.json` `name` (`@olam/desktop`) dan olinadi, `productName` dan emas. Dev va AppImage bir `olam.db` ni ishlatadi. Egasi qarori: alohida nom kerakmi.
5. **Haqiqiy profilga tasodifiy ta'sir (xato, men qildim):** AppImage ni bir marta **haqiqiy HOME** bilan ishga tushirib qo'ydim (versiya sinovida `--version` argumenti ilovani GUI bilan ochdi). Ilova ~14:35 (mahalliy) da ishladi va `~/.config/@olam/desktop/logs/olam.log` ga `start 0.0.0` va `global_hooks failed` yozuvlarini qo'shdi. Jarayon to'xtatildi. Hech narsa o'chirilmadi.
   - `olam.db` (WAL bilan) mtime: `2026-12-04 14:45:36`, ya'ni ishga tushirishdan keyin o'zgargan. Lekin shu papkani boshqa sessiyaning dev ilovasi (`ui-next` worktree) ham ishlatadi, shuning uchun yozuvni aniq menga bog'lab bo'lmaydi.
   - `~/.claude` papkasining mtime 14:30 dan keyin o'zgargan. Doctor `claude` ni ishga tushiradi, shuning uchun bu ham shu ishga tushirishdan bo'lishi mumkin.
   - Egasi: `~/.config/@olam/desktop/` ni tekshirib, yozuvlar zararsizligini tasdiqlashi kerak.
6. **Ikonka va desktop integratsiyasi:** Electron standart ikonkasi; `desktopName`/`syncDesktopName` yo'q (electron-builder ogohlantiradi). Egasi: ikonka tanlansin.
7. **`author` maydoni yo'q** (electron-builder ogohlantirishi). Egasi: muallif nomi (litsenziya qarori bilan birga).
8. **Prototip grafikasi:** paketga kirmaydi (`0/11` nusxa). Bu kutilgan (`packages/assets/prototype` git'dan tashqarida). Ilova kod chizilgan grafikani ishlatadi.
9. **Wayland + Vulkan:** `--ozone-platform=wayland is not compatible with Vulkan` ogohlantirishi. Ilova ishladi. Egasi: GPU/ishga tushirish sozlamasi qaror qilsin.

## Egasi qarori kutilayotgan narsalar

- Litsenziya (`MIT?`), muallif, nom, palitra, mavzu (`docs/roadmap/next/00-umumiy.md` ro'yxati). README va LICENSES.md litsenziyani "belgilanmagan" deb yozadi.
- `electron-winstaller` ni bloklash (`allowBuilds: false`): Windows paketi qachon kerak bo'lsa qayta ko'rib chiqiladi.
- Tag yaratish va draft release'ni qo'lda e'lon qilish: egasi.
- Tarix va uchinchi tomon rasmlari (`00-umumiy.md` 5-band): bu agent o'zgartirmadi.

## Git

- Qo'shilgan fayllar nomi bilan: `README.md`, `apps/desktop/package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `docs/install.md`, `docs/reports/release-next.md`, `.github/workflows/release.yml`.
- `git add -A` ishlatilmadi. `dist/`, `out/`, `node_modules/` gitignore'da.
- `apps/desktop/dist/` da `squashfs-root/` (extract natijasi, ~300 MB) qoldi. Gitignore'da, commit qilinmaydi.
