# Reliz jarayoni (Release)

TeamHouse relizlari GitHub Actions orqali yig'iladi va **qoralama (draft)** ko'rinishida chiqariladi. Hozircha faqat **Linux x86_64 AppImage** yig'iladi.

## CI ish oqimlari (`.github/workflows/`)

1. **`ci.yml`** — har bir `pull_request` va `main` ga `push` da:
   - `pnpm install --frozen-lockfile`
   - `pnpm -r --workspace-concurrency=1 run typecheck`
   - `pnpm -r run test`
2. **`gitleaks.yml`** — barcha push va PR'larda maxfiy kalit/tokenlar sizib chiqmaganini tekshiradi.
3. **`release.yml`** — Linux AppImage yig'ish va draft release ochish:
   - `apps/**`, `packages/**`, lockfile yoki `release.yml` o'zgargan PR'larda `build-linux` job'i ishlaydi va AppImage hamda `SHA256SUMS` ni workflow artefakti (`teamhouse-linux-appimage`, 14 kun saqlanadi) sifatida yuklaydi;
   - `v*` teglariga (`vMAJOR.MINOR.PATCH`) push qilinganda qo'shimcha ravishda `draft-release` job'i ishga tushadi.

## Teg va qoralama reliz chiqarish

1. `apps/desktop/package.json` dagi `version` va reliz oldi tekshiruvlari (`docs/STATUS.md` dagi B bosqichi) tayyor bo'lganini tasdiqlang.
2. Egasi `v<versiya>` ko'rinishida teg qo'yib push qiladi (masalan, `v0.1.0`).
3. `release.yml`:
   - `rebuild:pty` bilan `node-pty` ni Electron ABI'si uchun qat'iy yig'adi va `pty.node` mavjudligini tekshiradi;
   - `electron-vite build` va `electron-builder --linux AppImage --publish never` ni `-c.extraMetadata.version` va `-c.artifactName="TeamHouse-$APP_VERSION-x86_64.AppImage"` bilan ishga tushiradi;
   - `sha256sum TeamHouse-*.AppImage > SHA256SUMS` yaratadi va `sha256sum -c SHA256SUMS` bilan tekshiradi;
   - `gh release create "$TAG" ... --draft --verify-tag` orqali **qoralama reliz** yaratadi (avtomatik e'lon qilinmaydi).
4. Egasi GitHub'da qoralama relizni tekshirib, qo'lda **Publish** qiladi.

## Hozirgi cheklovlar

- `electron-builder` `--publish never` bilan chaqiriladi, shuning uchun o'zi hech qayerga yuklamaydi.
- Windows va macOS relizlari (`E3`) hali sozlanmagan va `electron-winstaller` `pnpm-workspace.yaml` da bloklangan.
- `v0.1.0` tegi va birinchi draft release (`E1`) haqiqiy AppImage sinovidan (`B`) keyin chiqariladi (`docs/STATUS.md`).
- **Ikonka (yangi logo uchun joy).** `apps/desktop/resources/icons/<N>x<N>.png` (16, 32, 48, 64, 128, 256, 512) hozir `scripts/make-icons.mjs` chizadigan vaqtinchalik rasm. TeamHouse logosi tayyor bo'lganda shu PNG'larni almashtiring (electron-builder o'lchamni fayl nomidan o'qiydi) va `apps/desktop/test/release-icons.test.ts` ni (u PNG'larni skript natijasiga tenglashtiradi) yangi manbaga moslang yoki olib tashlang. Logo fayllari bu PR'da yaratilmagan.
