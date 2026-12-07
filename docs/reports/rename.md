# R: Olam → AgentLounge

Branch `agent/rename`. Faqat nom o'zgardi: funksiya va dizayn o'zgarmadi.

## Nima o'zgardi

- Boshlang'ich ro'yxat (`git grep -n -i olam -- ':!docs/reports' ':!pnpm-lock.yaml'`): **391 qator, 111 fayl** (shundan 104 fayl almashtirildi; `docs/roadmap` ichidagi 5 fayl tarix sifatida qoldi; 2 fayl faqat o‘zbekcha "olaman" so‘zi).
- Ko'rinadigan nom: `productName`, oyna sarlavhasi (`app.title`), i18n matnlari uz/en/ru, README, `docs/install.md`, maxfiylik matni ("Ma'lumot"), worker prompt, dizayn maketlari.
- Paketlar: `@olam/*` → `@agentlounge/*` (shared, tokens, world, assets, worker, desktop) va barcha import'lar; root `name: agentlounge`; `appId: dev.agentlounge.desktop`; `executableName: agentlounge`; CI artefakt nomi `agentlounge-linux-appimage`. `pnpm install` lockfile'ni yangiladi (lockfile'da "olam" qolmadi).
- Ichki nomlar: IPC kanallari `olam:*` → `agentlounge:*`, `window.olam` → `window.agentlounge`, sarlavha `x-olam-token` → `x-agentlounge-token`, `olam:startup` → `agentlounge:startup`, navbat nomlari, vaqtinchalik papka prefikslari.
- AppImage: `apps/desktop/dist/AgentLounge-0.1.0-x86_64.AppImage` (129 MB, tekshirildi).

## Eski ma'lumot qanday ko'chadi

| Nima                        | Qanday                                                                                                                                                                                                                                                                       | Kod                                                                    | Test                                                     |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | -------------------------------------------------------- |
| userData papkasi            | Yangi papkada `agentlounge.db` yo'q va `~/.config/@olam/desktop` (yoki `Olam`) bor bo'lsa, butun papka **nusxalanadi** (`Singleton*`/`lockfile` tashqari, mavjud fayl ustiga yozilmaydi). Eski papka o'zgarmaydi. Bu Chromium'ning `Local Storage` papkasini ham olib keladi | `src/main/legacy.ts` `migrateUserData`, `index.ts` (`ready` dan oldin) | 4 ta                                                     |
| `olam.db` (+`-wal`, `-shm`) | Papka nusxalangandan keyin `agentlounge.db` ga nomlanadi; aniq userData (`*_USER_DATA`) ichida eski fayl bo'lsa **nusxalanadi**, asl qoladi. `-wal/-shm` faqat bazaning o'zi bilan birga                                                                                     | shu                                                                    | baza ochiladi: ishchilar, loyiha, til sozlamasi o'qiladi |
| `logs/olam.log`             | `logs/agentlounge.log` ga o'tadi, eski qatorlar saqlanadi, yangi qatorlar oxiriga qo'shiladi                                                                                                                                                                                 | shu                                                                    | 1 ta                                                     |
| localStorage                | `olam.*` → `agentlounge.*` (`welcomed`, `lastFolder`, `locale` va boshqa `olam.*`); yangi kalit bor bo'lsa tegilmaydi; eski kalit qoladi                                                                                                                                     | `src/renderer/legacy.ts`, `main.ts` boshida                            | 3 ta                                                     |
| `OLAM_*` env                | `AGENTLOUNGE_*` o'rnatilmagan bo'lsa `OLAM_*` qiymatini oladi (yangisi ustun). `team-mcp.cjs`, `electron.vite.config.ts`, `real.test.ts` da ham                                                                                                                              | `applyLegacyEnv`                                                       | 1 ta                                                     |

Hech narsa o'chirilmaydi. Yangi test fayli: `apps/desktop/test/legacy-migration.test.ts` (10 ta).
Bir versiyadan keyin (`0.2.0`) `legacy.ts`, renderer `legacy.ts` va `OLAM_*` qabul qilishni olib tashlash mumkin; papka nusxasi esa foydalanuvchi eski versiyadan o'tishi uchun kerak bo'lib qoladi.

## Buyruqlar va natijalar

- `git fetch && git merge origin/main`: konfliktsiz (main @ `9a46acd`, PR #38 bilan).
- `pnpm install --frozen-lockfile`: o'tdi.
- `pnpm typecheck`: xatosiz.
- `pnpm -r --workspace-concurrency=1 run test`: worker 49, shared 37, world 22, desktop 189 o'tgan + 2 o'tkazib yuborilgan (`AGENTLOUNGE_REAL`). **Jami 297 o'tgan** (oldingi 287 edi; +10 shu PR dan). tokens: `tokens.css is up to date`, 68+68 juftlik WCAG AA.
- `pnpm build`: o'tdi.
- `pnpm --filter @agentlounge/desktop run dist:linux`: `AgentLounge-0.1.0-x86_64.AppImage` hosil bo'ldi.
- **Yig'ilgan ilova bilan qo'lda sinov** (sintetik `XDG_CONFIG_HOME`, `claude` ishga tushirilmadi): `@olam/desktop/olam.db` (ichida `old_marker=42`) va `olam.log` qo'yildi, `OLAM_SMOKE=<png>` bilan `linux-unpacked/agentlounge` ishga tushdi → `@agentlounge/desktop/agentlounge.db` da `42` o'qildi, `agentlounge.log` ning birinchi qatori eski qator, eski `@olam/desktop` butun, `OLAM_SMOKE` (eski env) ishladi, skrinshot saqlandi, exit 0.
- Skrinshotlar (demo): `rename-shots/1440x900.png`, `rename-shots/375.png`. Sarlavha "AgentLounge" 375px da sig'adi.

## Qolgan "olam" (7-qadam)

`git grep -n -i olam -- ':!docs/reports' ':!docs/roadmap' ':!CHANGELOG.md' ':!pnpm-lock.yaml'` → **52 qator, 14 fayl** (CHANGELOG.md yo'q). Hammasi shular:

- ko'chirish kodi: `src/main/legacy.ts`, `src/renderer/legacy.ts`, `index.ts` (2 qator), `test/legacy-migration.test.ts`, eski env zaxirasi: `resources/team-mcp.cjs` (3), `electron.vite.config.ts` (1), `test/real.test.ts` (1);
- hujjat: `AGENTS.md` ("ilgari Olam"), `docs/STATUS.md` R qatori, `docs/install.md` ko'chirish bo'limi;
- **"olaman"**: o'zbekcha "men olaman" (worker `uz.json`, dizayn `uz.json`, `i18n.js` ×2, `demo-run.json`): nom emas, tegilmadi.

## Nima sinalmadi / qoldi

- Haqiqiy `claude` sessiyasi ishga tushirilmadi (limit). Eski profildagi `claude --resume` sessiyalari yangi papkada davom etishi sinalmadi; `sessions/` nusxalanadi, ichidagi sozlama fayllari esa har ishga tushirishda qayta yoziladi.
- Haqiqiy eski foydalanuvchi profili (`~/.config/@olam`) bilan sinalmadi: faqat sintetik profil.
- Eski ilova ochiq turganda nusxalash (WAL yarim yozilgan bo'lishi mumkin): eski ilovani yopib keyin oching.
- Windows/macOS yo'llari (`appData`) sinalmadi.
- GitHub repo nomi o'zgartirilmadi (egasi qiladi). `docs/roadmap/` va eski hisobotlar tarix sifatida tegilmadi.
- `docs/design` va `docs/contract-requests` ichidagi eski nom ham almashtirildi (vazifa 7-qadami shuni talab qildi).
