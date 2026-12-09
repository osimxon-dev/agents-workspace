# Hisobot: AgentLounge → TeamHouse

Branch: `agent/rename-teamhouse`. Qaror: [`docs/adr/0012-name-teamhouse.md`](../adr/0012-name-teamhouse.md).
Bu hisobotda "AgentLounge" va `agentlounge` so'zlari eski nom sifatida ataylab yozilgan.

## 1. Nima topildi

`git grep -il agentlounge` bo'yicha `main` dagi fayllardan **265 tasida** eski nom bor edi, jami **1168 ta eslatma**. Yozilish variantlari faqat uchta: `agentlounge` (613), `AgentLounge` (398), `AGENTLOUNGE` (157). `agentLounge`, `Agent Lounge`, `agent-lounge` yo'q. Faqat bitta fayl nomida bor edi: `docs/adr/0011-name-agentlounge.md` (tarixiy, nomi o'zgarmadi). URL ichida faqat `docs/design/mockups/room.html` dagi namunaviy `agentlounge.example` havolasi bor edi (u ham almashtirildi); GitHub repo havolalari `agents-workspace` bo'lib qoldi.

## 2. Nima o'zgardi

231 ta mavjud fayl o'zgardi, 2 ta yangi fayl qo'shildi (`docs/adr/0012-name-teamhouse.md` va shu hisobot). Tarixiy hujjatlardan 35 tasi ataylab o'zgarmadi (6-bo'lim).

| Soha                                                                                                  | O'zgargan fayllar |
| ----------------------------------------------------------------------------------------------------- | ----------------- |
| `apps/desktop/src` (main, preload, renderer, i18n uz/en/ru)                                           | 61                |
| `apps/desktop/test`                                                                                   | 46                |
| `apps/desktop` (`package.json`, electron-vite, scripts, resources)                                    | 9                 |
| `apps/cli` (src, test, README, `package.json`)                                                        | 9                 |
| `apps/worker`                                                                                         | 4                 |
| `packages/*` (world, shared, tokens, assets)                                                          | 22                |
| `e2e`                                                                                                 | 10                |
| `docs/` (guide 22, design 19, architecture 8, development 4, boshqa 5)                                | 58                |
| `.github`, `.gitleaks.toml`                                                                           | 4                 |
| Ildiz (README, AGENTS, CONTRIBUTING, SECURITY, LICENSES, CHANGELOG, `package.json`, `pnpm-lock.yaml`) | 8                 |

`+1196 / -981` qator (prettier qisqargan satrlarni birlashtirgani uchun).

- **Matn:** oyna sarlavhasi, `app.title`, chat `from.system` (uz/en/ru), dialoglar, README, docs, CLI xabarlari, jamoa promptlari (`[TeamHouse] Team update`).
- **Paketlar:** `@agentlounge/{desktop,shared,world,tokens,assets,worker,e2e}` → `@teamhouse/*`, ichki importlar va `pnpm-lock.yaml` ham.
- **CLI:** paket va `bin` nomi `agentlounge` → `teamhouse`; o'rnatish yo'llari (`/opt/TeamHouse/teamhouse`, `TeamHouse.app`, `TeamHouse.exe`) va xabarlar.
- **Env:** `AGENTLOUNGE_*` → `TEAMHOUSE_*` (kod, testlar, skriptlar, docs, `e2e`).
- **Qadoqlash:** `build.productName: "TeamHouse"` (faqat `build` ichida; yuqori darajadagi `productName` qo'shilmadi, aks holda `userData` papkasi o'zgaradi), `appId: dev.teamhouse.desktop`, `executableName: teamhouse`, `desktopName: teamhouse.desktop`. `release.yml` da AppImage nomi `TeamHouse-$APP_VERSION-x86_64.AppImage`, artefakt `teamhouse-linux-appimage`.
- **Ichki nomlar:** `window.teamhouse` ko'prigi, IPC `teamhouse:*`, `x-teamhouse-token` sarlavhasi, `localStorage` kalitlari `teamhouse.*`, `teamhouse.db`, `logs/teamhouse.log`.
- **Ikonka:** o'zgartirilmadi (7-bo'lim).

## 3. Profil migratsiyasi

Yangi papka: Electron `appData` + paket nomi = `~/.config/@teamhouse/desktop` (`@teamhouse/desktop` paket nomidan). Mantiq alohida funksiyada: `migrateProfile(appData, userData)` ([`apps/desktop/src/main/legacy.ts`](../../apps/desktop/src/main/legacy.ts)), u ichkarida `migrateUserData()` ni chaqiradi va exception tashlamaydi (xato `error` maydonida qaytadi). `index.ts` uni `requestSingleInstanceLock()` dan keyin, `ready` dan oldin chaqiradi.

1. Eski papkalar tartib bilan qidiriladi: `@agentlounge/desktop`, so'ng `@olam/desktop`, `Olam`. Birinchi mavjudi olinadi. (`AgentLounge` nomli papka qo'shilmadi: PR #79 ilova hech qachon u yerga yozmaganini aniqlagan.)
2. Agar yangi `teamhouse.db` hali yo'q bo'lsa, eski papka yangisiga **nusxalanadi** (`cpSync`, `force: false`: yangi papkadagi mavjud fayl ustiga yozilmaydi; `SingletonLock/Cookie/Socket` va `lockfile` ko'chirilmaydi). Eski papka o'zgarmaydi va o'chirilmaydi.
3. Nusxadan keyin yangi papka ichida `agentlounge.db` (+`-wal`, `-shm`) → `teamhouse.db`, `logs/agentlounge.log` → `logs/teamhouse.log` (nom o'zgartirish faqat nusxada). `agentlounge.db` `olam.db` dan ustun. `-wal`/`-shm` faqat o'z bazasi bilan birga ko'chadi.
4. `localStorage` kalitlari `agentlounge.*` (va `olam.*`) → `teamhouse.*` (`renderer/legacy/legacy.ts`), eski kalitlar qoladi.

**Muhim og'ish:** vazifada "yangi papka yo'q bo'lsa" deyilgan. Kodda belgi **"yangi baza fayli yo'q"**. Sababi: Electron `userData` papkasini (Singleton* fayllari bilan) bizning kod ishga tushishidan oldin yaratadi, shuning uchun "papka mavjudmi" tekshiruvi doim "bor" deydi va nusxalash hech qachon ishlamas edi. Qo'lda sinovda shu kuzatildi: yig'ilgan ilova ishga tushganda `@teamhouse/desktop` `Singleton*` fayllari bilan paydo bo'ldi va baza baribir ko'chdi.

**Qo'shimcha (so'ralmagan):** `applyLegacyEnv` endi `AGENTLOUNGE_*` ni ham `TEAMHOUSE_*` ga oladi (oldingi `OLAM_*` bilan birga; ustuvorlik `TEAMHOUSE_*` > `AGENTLOUNGE_*` > `OLAM_*`). Aks holda `AGENTLOUNGE_USER_DATA` o'rnatgan foydalanuvchi jim holda bo'sh profil olardi. Bir versiyadan keyin olib tashlash mumkin. Bu kerak bo'lmasa, `LEGACY_ENV_PREFIXES` dan `'AGENTLOUNGE_'` ni olib tashlash yetadi.

**Cheklov (sinalmadi):** Chromium `Local Storage` fayllari ham nusxalanadi, lekin ilova ishga tushganda Chromium yangi papka bilan ishlayotgan bo'lishi mumkin, shuning uchun nusxalangan brauzer fayllari ishlashiga kafolat yo'q. Shu sabab sozlamalar (til, "xush kelibsiz" belgisi, oxirgi papka) uchun renderer alohida kalit ko'chirishini ishlatadi (`olam` davridagi mexanizm). Haqiqiy `agentlounge.*` kalitlari bilan e2e yozilmadi: faqat birlik testi va `olam.*` bilan mavjud e2e bor.

## 4. CLI

`APP_NAME = '@teamhouse/desktop'` (`apps/cli/src/client.ts`); `TEAMHOUSE_USER_DATA` ustuvorligi saqlangan. CLI faqat yangi profildagi `cli.json` ni o'qiydi. `apps/cli/test/profile.test.ts` yangi yo'lga o'tdi va yangi test qo'shildi: `~/.config/@agentlounge/desktop/cli.json` mavjud bo'lsa ham "TeamHouse is not running" va chiqish kodi 3. `APP_NAME` ni `apps/desktop/package.json` `name` maydoniga bog'laydigan mavjud test (va `productName` yo'qligi tekshiruvi) saqlandi.

## 5. Tekshiruv natijalari

| Buyruq                                    | Natija                                                                                                                                                                                                                      |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm install --frozen-lockfile`          | muvaffaqiyatli ("Lockfile is up to date"), `node-pty` qayta yig'ildi                                                                                                                                                        |
| `pnpm lint`                               | 0 ogohlantirish, 0 xato                                                                                                                                                                                                     |
| `pnpm format:check`                       | "All matched files use Prettier code style!" (prettier `--write` faqat o'zgargan fayllarga)                                                                                                                                 |
| `pnpm typecheck`                          | 8 paket, xatosiz                                                                                                                                                                                                            |
| `pnpm test`                               | apps/worker 125, packages/shared 87, packages/world 111, packages/tokens 5, apps/cli 46, apps/desktop 618 o'tdi (+2 skip: `real.test.ts` haqiqiy `claude` talab qiladi, ishga tushirilmadi). `packages/assets` da test yo'q |
| `pnpm build`                              | muvaffaqiyatli (renderer JS 659.86 kB); `teamhouse-proto-assets: copied 0/11` (prototip rasmlari yo'q, avvalgidek)                                                                                                          |
| `pnpm e2e` (soxta `claude` fixture bilan) | 14/14 o'tdi, shu jumladan oyna sarlavhasi `TeamHouse · 0`                                                                                                                                                                   |

Yangi/yangilangan testlar: `apps/desktop/test/legacy-migration.test.ts` (AgentLounge profili vaqtinchalik HOME ichida: nusxalash va nomlash, eski papka tarkibi `snapshot` bilan aynan o'zgarmagani, mavjud fayl ustiga yozilmagani, Singleton* ko'chmagani, ikkinchi ishga tushirish hech narsani o'zgartirmagani, yangi o'rnatish papka yaratmagani, `agentlounge.db` > `olam.db`, env va `localStorage` ustuvorligi), `main-legacy-edge.test.ts` (`migrateProfile` xatoni qaytarishi), `apps/cli/test/profile.test.ts`. Hech bir test haqiqiy `~/.config` ga tegmaydi (hammasi `mkdtemp`).

**Qo'lda sinov (yig'ilgan ilova, haqiqiy `userData` yo'li):** `XDG_CONFIG_HOME` vaqtinchalik papkaga yo'naltirildi, ichida `@agentlounge/desktop/{agentlounge.db, logs/agentlounge.log}` yaratildi, `TEAMHOUSE_USER_DATA` berilmadi, `PATH` da soxta `claude`. Natija: `@teamhouse/desktop/teamhouse.db` va `logs/teamhouse.log` paydo bo'ldi, `@agentlounge/desktop` o'zgarishsiz qoldi, ilova "smoke: window loaded" bilan ochildi. Haqiqiy `claude` ishga tushirilmadi, limit sarflanmadi.

**UI skrinshot:** faqat 1280x800 (Electron'ning standart oynasi) olindi: sarlavha "TeamHouse", maket o'zgarmagan. Repoga qo'shilmadi. 1440x900 va 375px skrinshotlar **olinmadi** (bu PR maket o'zgartirmaydi, faqat matn).

## 6. Qolgan "agentlounge" joylari va sababi

Yakuniy `grep -ri agentlounge` (tarixiy hujjatlardan tashqari) faqat shularni topadi:

| Fayl                                                                                                                                                                      | Sabab                                                                                                            |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `apps/desktop/src/main/legacy.ts`, `apps/desktop/src/renderer/legacy/legacy.ts`, `apps/desktop/src/main/index.ts` (jurnal matni)                                          | profil, baza, jurnal, env va `localStorage` nusxalash kodi                                                       |
| `apps/desktop/test/legacy-migration.test.ts`, `apps/desktop/test/main-legacy-edge.test.ts`, `apps/cli/test/profile.test.ts`, `e2e/helpers/app.ts` (`AGENTLOUNGE_` filtri) | shu kodning testlari                                                                                             |
| `docs/install.md`, `docs/guide/{uz,en,ru}/01-getting-started.md`, `docs/architecture/{storage,processes,README}.md`, `docs/development/testing.md`                        | eski nom va nusxalash qanday ishlashi tushuntiriladi                                                             |
| `AGENTS.md`, `CHANGELOG.md`, `docs/STATUS.md` (R qatori tarixiy, R2 qatori yangi), `docs/adr/README.md`, `docs/adr/0012-name-teamhouse.md`, shu hisobot                   | "ilgari AgentLounge" eslatmalari                                                                                 |
| Tarixiy, o'zgartirilmagan 35 fayl: `docs/reports/*`, `docs/adr/0002-0011`, `docs/contract-requests/*`                                                                     | vazifa bo'yicha tarixiy hujjatlar (152 ta eslatma); `docs/adr/0011-name-agentlounge.md` fayl nomi ham o'zgarmadi |

`olam` / `OLAM_*` qoldiqlari (`legacy.ts` va testlaridan tashqari) `resources/team-mcp.cjs` (`OLAM_TEAM_*` zaxira o'qish) va `electron.vite.config.ts` (`OLAM_PROTO_DIR`) da qoldi: bu oldingi nom o'zgarishidan, ularga tegmadim.

## 7. Nima qilinmadi

- **Ikonka/logo:** `apps/desktop/resources/icons/*.png` o'zgartirilmadi va yangi logo yaratilmadi. U hali `scripts/make-icons.mjs` chizgan vaqtinchalik rasm. Yangi logo uchun joy: shu papkadagi `<N>x<N>.png` (16, 32, 48, 64, 128, 256, 512). Almashtirgandan so'ng `test/release-icons.test.ts` (PNG'larni skript natijasiga tenglashtiradi) moslanishi yoki olib tashlanishi kerak. Bu `docs/development/release.md` va ADR 0012 da yozilgan.
- GitHub repo nomi o'zgarmadi (`package.json` `homepage` da `agents-workspace` qoldi); `npm publish` qilinmadi.
- Eski profil papkasi hech qayerda o'chirilmadi.
- Chat-tab fayllariga mantiqiy o'zgartirish kiritilmadi; ularda faqat nom qatorlari almashdi (`renderer/chat/*`, `main/agents/team*.ts`, chat testlari). Chat-tab PR'i bilan **birlashtirishda konflikt chiqishi mumkin**: o'sha PR `main` dan keyin rebase qilinishi kerak.
- Haqiqiy `claude` bilan sinovlar (`real.test.ts`, smoke-agent/chat/team) ishga tushirilmadi (AGENTS.md: foydalanuvchi ruxsatisiz yo'q).
- AppImage yig'ilmadi (`dist:linux`), `release.yml` CI da ishga tushmadi: fayl nomi `release.yml` va `electron-builder` sozlamasida o'zgardi, lekin bu CI orqali sinalmagan.
- Egasi uchun eslatma: yangi `@teamhouse/*` paket nomlari uchun CI `ci.yml` o'zgarishsiz ishlashi kerak (u `pnpm -r` ishlatadi), lekin bu ham CI'da sinalmagan.
