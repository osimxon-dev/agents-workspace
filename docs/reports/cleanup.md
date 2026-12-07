# Tozalash hisoboti (`agent/cleanup`)

Sana: 2026-12-05. Branch: `agent/cleanup`, asos: `origin/main` @ `fa7240d` (`git fetch && git merge origin/main` → `Already up to date.`).
Dastur kodiga (`apps/desktop/src`, `apps/worker`, `packages/*`) tegilmadi.

## 1. Nima qilindi

### 1.1. Havolalarni `git grep` bilan tekshirish va yo'naltirish

Olib tashlanadigan `promptlar/`, `spikes/`, `TOMORROWS-WORK.md`, `docs/ROADMAP.md`, `docs/archive/` ga havolalar `git grep` bilan qidirildi.

**Yo'naltirilgan havolalar:**

| Fayl                                                          | Topilgan havola(lar)                                                                                                        | Qayerga yo'naltirildi                                                                                                                                                                                   |
| ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `docs/CONTRACT.md` (7-qator)                                  | `promptlar/dizayn-v2/00-minimal-yonalish.md`, `docs/archive/CONTRACT-v1.md`                                                 | `docs/design/README.md` (va `docs/roadmap/next/02-ui.md`); v1 shartnoma git tarixida ekani yozildi                                                                                                      |
| `docs/STATUS.md` (3, 10-qatorlar)                             | `docs/ROADMAP.md`, `TOMORROWS-WORK.md`, `spikes/claude-cli/FINDINGS.md`                                                     | Yangilangan `docs/STATUS.md`: Spike #9 → `docs/roadmap/00-yagona-reja.md` §3; eskirgan fayllar olib tashlangani qayd etildi                                                                             |
| `docs/design/mockups/check.mjs` (3, 79-qatorlar)              | `promptlar/dizayn-v2`, `00-minimal-yonalish.md`                                                                             | `docs/design/README.md` (va `docs/roadmap/next/02-ui.md`)                                                                                                                                               |
| `docs/roadmap/00-yagona-reja.md` (3, 14, 18, 20, 43-qatorlar) | `ROADMAP.md`, `TOMORROWS-WORK.md`, `promptlar/dizayn-v2/00-minimal-yonalish.md`, `spikes/claude-cli/FINDINGS.md`, `spikes/` | `docs/STATUS.md` va `docs/roadmap/next/00-umumiy.md`; `docs/design/README.md` va `docs/roadmap/next/02-ui.md`; §3 xulosa + `docs/reports/runtime-open-questions.md`; egalik jadvalidan `spikes/` olindi |
| `docs/roadmap/01-ui-ux-agent.md` (3-qator)                    | `promptlar/dizayn-v2/00-minimal-yonalish.md`                                                                                | `docs/design/README.md`                                                                                                                                                                                 |
| `docs/roadmap/02-runtime-agent.md` (3, 4, 7-qatorlar)         | `spikes/claude-cli/FINDINGS.md`, `spikes/`, `spikes/claude-cli`                                                             | `docs/roadmap/00-yagona-reja.md` (§3) va `docs/reports/runtime-open-questions.md` (PR #9 git tarixida); egalikdan `spikes/` olindi                                                                      |
| `docs/roadmap/README.md` (24, 49-qatorlar)                    | `spikes/claude-cli`, `spikes/claude-cli/FINDINGS.md`                                                                        | `docs/roadmap/00-yagona-reja.md` §3 va `docs/roadmap/next/00-umumiy.md`                                                                                                                                 |

**O'zgartirilmay qoldirilgan tarixiy / kod-tashqari eslatmalar:**

- `docs/reports/01-desktop.md` (6-qator): tarixiy hisobot (`docs/archive/CONTRACT-v1.md` eslatilgan).
- `docs/reports/qa-next.md` (30, 35-qatorlar): 1-raund QA hisoboti (`docs/ROADMAP.md`, `TOMORROWS-WORK.md`, `olam-promptlar.zip`).
- `docs/reports/runtime-next.md` (36-qator): boshqa worktree'dagi `node-pty` yo'li eslatilgan (`agents-runtime/spikes/claude-cli`).
- `docs/reports/runtime-open-questions.md` (3-qator): tarixiy sinov bayonnomasi (`spikes/runtime-questions/`).
- `docs/roadmap/next/04-qa-hygiene.md` (8-qator): yakunlangan 1-raund vazifa matni (`docs/ROADMAP.md`, `TOMORROWS-WORK.md`).
- `apps/desktop/test/real.test.ts` (3-qator): `OLAM_NODE_PTY` namunasi sifatida yozilgan test izohi.
- `olam-promptlar.zip` (va `olam-desktop-promptlar.zip`): ildizdagi arxiv fayllari, vazifa ro'yxatida yo'qligi uchun tegilmadi.

### 1.2. `git rm` bilan olib tashlangan fayllar

Jami 58 ta fayl `git rm` bilan olib tashlandi:

- `promptlar/` (35 fayl)
- `spikes/` (20 fayl)
- `TOMORROWS-WORK.md` (1 fayl)
- `docs/ROADMAP.md` (1 fayl)
- `docs/archive/` (`docs/archive/CONTRACT-v1.md`, 1 fayl)

### 1.3. `.github/workflows/release.yml`

`Typecheck and test` qadamidagi `pnpm --filter @olam/desktop run test` buyrug'i `pnpm -r run test` ga almashtirildi.

### 1.4. `docs/STATUS.md`

- PR #19–#20 va PR #21–#28 da birlashgan barcha o'zgarishlar hisobot va PR ma'lumotlari asosida jadvalga kiritildi.
- Qolgan bosqichlar (`C3`, `C4`, `D2`, `C7`, `R`, `B`, `E1`), hisobotlardagi ochiq texnik bandlar va `docs/roadmap/next/06-keyinroq.md` ro'yxati qo'shildi.
- 2026-12-05 kungi tekshiruv natijalari yangilandi; `spikes/claude-cli/FINDINGS.md` va o'chirilmagan eski fayllar haqidagi eskirgan izohlar olib tashlandi.

## 2. Qaysi buyruq qanday natija berdi

| Buyruq                                                                                                                          | Natija | Tafsilot                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ------------------------------------------------------------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `git fetch && git merge origin/main`                                                                                            | exit 0 | `Already up to date.` (`fa7240d`)                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `git grep -I -n -E 'promptlar\|spikes\|TOMORROWS-WORK\|ROADMAP\|docs/archive\|CONTRACT-v1'` (olib tashlanadiganlardan tashqari) | exit 0 | Yuqoridagi 7 ta faol hujjat/skript fayli yangilandi; olib tashlashdan keyingi qayta `git grep` da faqat tarixiy hisobotlar va `real.test.ts` izohi qoldi                                                                                                                                                                                                                                                                                                            |
| `pnpm install --frozen-lockfile`                                                                                                | exit 0 | `pnpm v12.25.1`, lockfile dolzarb, 408 paket qayta ishlatildi                                                                                                                                                                                                                                                                                                                                                                                                       |
| `pnpm typecheck`                                                                                                                | exit 0 | Barcha workspace paketlarida `tsc -p tsconfig.json` xatosiz                                                                                                                                                                                                                                                                                                                                                                                                         |
| `pnpm -r run test`                                                                                                              | exit 0 | Barcha workspace testlari o'tdi                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `pnpm -r --workspace-concurrency=1 run test` (paketma-paket aniq sonlar uchun)                                                  | exit 0 | `apps/worker`: **49** o'tdi (4 fayl); `packages/shared`: **37** o'tdi (2 fayl); `packages/world`: **22** o'tdi (1 fayl); `packages/tokens`: `build-css.mjs --check` (`tokens.css is up to date`) + `contrast.mjs` (**68** yorug' va **68** qorong'i juftlik WCAG AA); `apps/desktop`: **154** o'tdi, **2** o'tkazib yuborilgan (`test/real.test.ts`, `OLAM_REAL=1` talab qiladi; 13 fayl o'tdi, 1 o'tkazib yuborilgan). Jami: **262 o'tgan**, 2 o'tkazib yuborilgan |
| `pnpm build`                                                                                                                    | exit 0 | `out/main/index.js` 308.88 kB, `out/preload/index.js` 198.49 kB, `out/renderer/` (`index.html` 5.83 kB, CSS 22.77 kB, JS 548.90 kB), `copied 0/11 prototype images`                                                                                                                                                                                                                                                                                                 |

## 3. Nima qilinmadi

- Haqiqiy `claude` talab qiladigan `apps/desktop/test/real.test.ts` (2 ta test) `OLAM_REAL=1` berilmagani uchun o'tkazib yuborildi.
- `.github/workflows/release.yml` o'zgarishi GitHub Actions runner'da PR ochilgandan keyin tekshiriladi (lokalda `pnpm -r run test` bilan tekshirildi).
- Tarixiy hisobotlar (`docs/reports/*`), yakunlangan `docs/roadmap/next/04-qa-hygiene.md`, `apps/desktop/test/real.test.ts` izohi va ildizdagi `.zip` arxivlarga tegilmadi.
- PR birlashtirilmadi (`gh pr create --base main` bilan egasi ko'rib chiqishi uchun qoldirildi).
