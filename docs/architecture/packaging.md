# Qadoqlash va tarqatish (Packaging)

Hozirgi bosqichda AgentLounge faqat **Linux x86_64 AppImage** sifatida yig'iladi (`apps/desktop/package.json`). Windows va macOS paketlari hali sozlanmagan va sinalmagan.

## 1. Yig'ish zanjiri (`electron-vite` + `electron-builder`)

1. `pnpm --filter @agentlounge/desktop run build` (`electron-vite build`) main, preload va renderer manbalarini `apps/desktop/out/` papkasiga yig'adi:
   - `out/main/index.js` (CommonJS, `@agentlounge/worker` dan `allocate` va `plan` ichiga bundle qilinadi);
   - `out/preload/index.js` (CommonJS, sandboxed preload);
   - `out/renderer/` (Vite bilan yig'ilgan statik HTML/JS/CSS).
2. `electron-builder --linux AppImage --publish never` (`dist:linux`) `apps/desktop/dist/AgentLounge-<version>-x86_64.AppImage` faylini yaratadi.
   - `appId`: `dev.agentlounge.desktop`
   - `productName`: `AgentLounge`
   - `executableName`: `agentlounge`
   - `artifactName`: `${productName}-${version}-${arch}.${ext}`

## 2. `asarUnpack` tarkibi

`apps/desktop/package.json` da `asar: true` yoqilgan, lekin ikki komponent tashqi jarayon yoki native modul bo'lgani uchun `app.asar.unpacked` ga ochiladi:

- `resources/team-mcp.cjs` — `claude` CLI uni tashqi jarayon (`ELECTRON_RUN_AS_NODE=1`) sifatida ishga tushiradi;
- `**/node_modules/node-pty/**` — native `.node` ikkilik fayllar (`pty.node`) `asar` arxividan to'g'ridan-to'g'ri `dlopen` qilinmaydi.

## 3. `node-pty` ni Electron ABI uchun yig'ish

`apps/desktop/package.json` da `npmRebuild: false` va `nodeGypRebuild: false` qo'yilgan, `pnpm-workspace.yaml` da esa `node-pty: false` (`allowBuilds`). Sababi:

- pnpm `@electron/rebuild` ni (git sub-dependency tufayli) bloklaydi va `node-pty` ni oddiy Node ABI uchun yig'ib qo'ymasligi kerak;
- buning o'rniga `apps/desktop/scripts/rebuild-pty.mjs` to'g'ridan-to'g'ri `node-gyp rebuild` ni Electron versiyasi va `--dist-url=https://electronjs.org/headers` ("www" siz) bilan chaqiradi.
- `postinstall` uni `--soft` bilan ishlatadi (C++ toolchain/tarmoq yo'q muhitda o'rnatish yiqilmasligi uchun); CI esa qat'iy (`rebuild:pty` va `pty.node` mavjudligini tekshirish) ishga tushiradi.

## 4. CI va qoralama relizlar (`.github/workflows/release.yml`)

`release.yml` workflow'i `ubuntu-24.04` da ishlaydi:

- **Triggerlar:** `apps/**`, `packages/**`, lockfile/workspace o'zgarishlaridagi PR'lar, `workflow_dispatch`, hamda `v*` teglariga push.
- **Versiya:** tegda (`refs/tags/v*`) tegdan olinadi (`v0.1.0` → `0.1.0`); PR'da `apps/desktop/package.json` dagi `version` maydonidan olinadi.
- **Bosqichlar:** `pnpm install --frozen-lockfile` → `typecheck` → `test` → `rebuild:pty` → `electron-vite build` → `electron-builder --linux AppImage --publish never` → `sha256sum` bilan `SHA256SUMS` yaratish.
- **Draft release:** faqat `v*` tegida `draft-release` job'i ishga tushadi va `gh release create --draft` bilan qoralama reliz ochadi (egasi GitHub'da tekshirib qo'lda e'lon qilmaguncha ommaga ko'rinmaydi). PR'larda esa AppImage workflow artefakti sifatida yuklanadi.

## 5. Ma'lum cheklovlar

- Hozircha paketlar imzolanmagan; foydalanuvchilar `SHA256SUMS` ni tekshirishi kerak.
- Zamonaviy Ubuntu'larda `libfuse2` yo'q bo'lsa AppImage `--appimage-extract-and-run` bilan ochiladi.
- Ikonka hozircha Electron'ning standart ikonkasi, `.desktop` integratsiyasi to'liq sozlanmagan.
- Windows va macOS build'lari (`electron-winstaller` ham `allowBuilds: false`) hali yo'q.
