# Holat (STATUS)

Yagona holat fayli. Sana: 2026-12-05, asos: `main` @ `10d62db`. Eskirgan `promptlar/`, `spikes/`, `TOMORROWS-WORK.md`, `docs/ROADMAP.md`, `docs/archive/` ishchi daraxtdan olib tashlangan (#33, git tarixida saqlanadi).
Bosqich kodlari (T, C3, C4, D2, C7, R, B, E1, K, F, E2, E3) egasining rejasidan olingan. Har birining ma'nosi pastdagi "Qolgan bosqichlar" jadvalida.

## Tayyor bosqichlar
Yagona holat fayli. Sana: 2026-12-05, asos: `main` @ `10d62db`. Eskirgan `promptlar/`, `spikes/`, `TOMORROWS-WORK.md`, `docs/ROADMAP.md`, `docs/archive/` va eski prompt zip'lari ishchi daraxtdan olib tashlangan (git tarixida saqlanadi).

## Bosqichlar (PR #1–#33)
| Bosqich | Holat | PR | Hisobot / manba |
|---|---|---|---|
| Dizayn/maket (v2 xona, qora tema) | Tayyor | #1–#4 | `docs/design/` |
| Desktop poydevori | Tayyor | #5, #7 | `docs/reports/01-desktop.md`, `02-v2.md` |
| Spike: haqiqiy `claude` + hook | Tayyor | #9 | `docs/roadmap/00-yagona-reja.md` §3, `runtime-open-questions.md` |
| Runtime A–C, G0–G3 (chat, bitta agent) | Tayyor | #11, #15 | `runtime-A.md`, `runtime-B-C.md`, `runtime-G0-G3.md` |
| Runtime G4–G8 (jamoa taxtasi, limit, To'xtat, jurnal, doctor) | Tayyor | #17 | `runtime-G4-G8.md` |
| UI 1–3 bosqich, ofisni qayta chizish | Tayyor | #12 | `ui-A-B-C3.md`, `ui-redraw.md` |
| UI art (MetroCity qatlamlari, zonali ofis) | Kodda tayyor; **litsenziya tasdiqlanmagan**, rasmlar repoda yo'q | #16 | `ui-art.md` |
| QA/tozalash (1-raund): STATUS, baseline, maxfiylik tekshiruvi | Tayyor | #19 | `qa-next.md` |
| Ovoz V0 (lokal STT/TTS variantlari tahlili, o'lchovsiz) | Hujjat tayyor | #20 | `voice-V0.md` |
| MetroCity skrinshotlarini ishchi daraxtdan olib tashlash | Tayyor | #21 | `docs/reports/ui-assets/` |
| Runtime-next: ishonchlilik (A1–A4) va backend (B5–B8) | Tayyor (A4 yuk/40-xabar sinovisiz) | #22 | `runtime-next.md` |
| UI-next: ruxsatlar, o'zgarishlar, limit, doctor, muharrir dizayni, chat paneli, reja kartasi | Tayyor (demo/unit) | #23, #24 | `ui-next.md`, `docs/design/editor.md` |
| Qadoqlash: Linux AppImage, `release.yml`, README, `install.md`, toza/haqiqiy profil sinovi | Tayyor (Linux) | #25, #26 | `release-next.md` |
| MIT litsenziyasi | Tayyor | #27, #32 | `LICENSE` |
| **T** Quickfix T1–T6: `default` ruxsat rejimi, papka tanlash, aniq xatolar, terminal ranglari, jurnal, `0.1.0` | Tayyor | #28 | `quickfix.md` |
| T4 davomi: production CSP `style-src 'unsafe-inline'`, terminal ranglari yig'ilgan ilovada ko'rinadi | Tayyor | #29 | `terminal-csp.md` |
| `AGENTS.md` (agentlar uchun qoidalar) | Tayyor | #30 | `AGENTS.md` |
| Ishga tushishdan oldingi savol (papkaga ishonch, birinchi ishga tushirish) UI'da ko'rinadi | Tayyor (toza HOME'dagi birinchi ishga tushirish ekrani haqiqiyda sinalmagan) | #31 | `startup-prompt.md` |
| **K** Tozalash: eski fayllar, CI'da `pnpm -r run test`, STATUS | Tayyor | #33 | `cleanup.md` |
| **C7** Limit: 5 soatlik va haftalik oyna, qayta tiklanish vaqti | PR ochiq | #34 | `limits.md` |

PR #6 (zaxira), #8, #10, #13, #18 hujjat/zaxira; #14 yopilgan (birlashtirilmagan).

## Qolgan bosqichlar (egasining rejasi bo'yicha, tartib bilan)
| Kod | Mazmuni | Kim | Holat |
|---|---|---|---|
| C3 | Birinchi ochilish ekrani: Claude o'rnatilgan, kirilgan, papka tanlash | UI | Boshlanmagan |
| C4 | Maxfiylik matni: README, `install.md` va ilovadagi "Ma'lumot" | UI + Release | Boshlanmagan |
| D2 | Terminal alohida tabda, to'liq balandlikda ("Ofis", "Chat", "Terminal") | UI | Boshlanmagan |
| R | Nom: Olam → AgentLounge (paketlar, `productName`, userData ko'chirish) | Alohida agent, UI ishlaridan keyin | Boshlanmagan |
| B | Haqiqiy sinov: yangi AppImage, papka tanlash, ruxsat, qaytarish, qayta ochish, ranglar | Egasi | T va R dan keyin |
| E1 | `v0.1.0` teg va qoralama release | Egasi, Release tekshiradi | B dan keyin |
| F | Yuk sinovi: 3 ishchi, RSS, tsikl va 40 xabar limiti | Runtime, egasi ruxsati bilan | Boshlanmagan |
| E2 | Litsenziyali art to'plami | UI, egasi to'plamni tanlaydi | Egasi qarori kutilmoqda |
| E3 | Windows va macOS build (imzosiz) | Release | Boshlanmagan |
| G | Keyinroq: CLI (`npx agentlounge`), ofis muharriri kodi, ovoz V1–V4 | — | Hozir boshlanmaydi |

**Hisobotlardagi ochiq texnik bandlar:**
- Haqiqiy `claude` / Electron sinovlari (egasi ruxsati bilan): A4 yuk (`runtime-next.md`), UI orqali real chat/reja, ruxsat rad/timeout (`ui-next.md`), native papka dialogi (`quickfix.md` T2), C7 da haqiqiy `resets_at` (`limits.md`).
- O'zgarishlar ro'yxati `Bash` orqali qilingan tahrirlarni ko'rmaydi (`runtime-next.md` B6).
- Main'dan keladigan tizim chat qatorlari inglizcha (`startup-prompt.md`).

## Tekshiruv (2026-12-05, `main` @ `10d62db`)
`pnpm -r --workspace-concurrency=1 run test` → exit 0:
- `apps/worker`: 49 (4 fayl)
- `packages/shared`: 37 (2 fayl)
- `packages/world`: 22 (1 fayl)
- `packages/tokens`: `build-css.mjs --check` (`tokens.css is up to date`) va `contrast.mjs` (68 yorug' + 68 qorong'i juftlik WCAG AA)
- `apps/desktop`: 161 o'tdi, 2 o'tkazib yuborilgan (`test/real.test.ts`, `OLAM_REAL=1` talab qiladi)
- **Jami vitest:** 269 o'tgan, 2 o'tkazib yuborilgan.

`#33` dagi tekshiruv (`fa7240d`): `pnpm install --frozen-lockfile`, `typecheck`, `build` exit 0; desktop 154. Farq (+7): #29 (2 CSP testi) va #31 (5 test).

## Egasi qarorlari
**Qabul qilingan:**
- Ishchilar ruxsat rejimi: `default` (T1). `manual` ga hozircha o'tilmaydi (2026-12-05).
- Palitra: amber (iliq).
- Litsenziya: MIT.
- Repo tarixi o'zgartirilmaydi; skrinshotlar hozirgi nusxadan olib tashlangan (#21).
- Nom: AgentLounge (R bandi). Nomga "Claude" so'zi qo'shilmaydi.
- Production CSP: `style-src 'self' 'unsafe-inline'`, xterm ranglari uchun (#29). Bu `docs/roadmap/next/02-ui.md` 5-banddagi "Production CSP o'zgarmasin" qoidasini almashtiradi. `docs/CONTRACT.md` §5 dagi "qat'iy CSP" so'zi o'zgartirilmagan; unga istisno yozish egasiga qoldi.
| UI art (MetroCity qatlamlari, zonali ofis) | Kodda tayyor; **litsenziya tasdiqlanmagan** | #16 | `ui-art.md` |
| QA/tozalash (1-raund): `STATUS.md`, baseline, maxfiylik | Tayyor | #19 | `qa-next.md` |
| Ovoz V0 (lokal STT/TTS variantlari tahlili, o'lchovsiz) | Hujjat tayyor (kompyuterda o'lchanmagan) | #20 | `voice-V0.md` |
| MetroCity skrinshotlarini ishchi daraxtdan olib tashlash | Tayyor | #21 | `docs/reports/ui-assets/` tozalandi |
| Runtime-next: ishonchlilik (A1–A4) va backend (B5–B8) | Tayyor (A4 yuk/40-xabar sinovisiz) | #22 | `runtime-next.md` |
| UI-next (1-raund): ruxsatlar, o'zgarishlar, limit, doctor, muharrir dizayni | Tayyor (demo/unit; limit qisman) | #23 | `ui-next.md`, `docs/design/editor.md` |
| UI-next (2-raund): chat paneli, reja kartasi, dev CSP, i18n | Tayyor (demo/unit; real Electron/Claude yo'q) | #24 | `ui-next.md` |
| Qadoqlash: Linux AppImage (`asarUnpack`), `release.yml`, `README`, `install.md` | Tayyor (Linux lokal + PR CI) | #25 | `release-next.md` |
| Qadoqlash follow-up: toza va haqiqiy profil sinovlari, skrinshotlar | Tayyor (muammolar ro'yxatlangan) | #26 | `release-next.md`, `docs/reports/release-assets/` |
| MIT litsenziyasi (`LICENSE`) | Tayyor | #27 | `LICENSE` |
| Quickfix T1–T6: `default` ruxsat rejimi, papka tanlash, aniq xatolar, terminal ranglari, jurnal, `0.1.0` | Tayyor (T4 ranglari #29 bilan yopildi) | #28 | `quickfix.md` |
| Terminal ranglari: production CSP `style-src 'unsafe-inline'` | Tayyor (AppImage CDP da tekshirilgan; xabar yuborilmagan) | #29 | `terminal-csp.md` |
| Agentlar qoidalari (`AGENTS.md`) | Tayyor (`agy` bilan yuklanishi sinalmagan) | #30 | `AGENTS.md` |
| Ishga tushishdan oldingi savol: papkaga ishonch va birinchi ishga tushirish | Tayyor (toza `HOME` birinchi ekran haqiqiyda sinalmagan) | #31 | `startup-prompt.md` |
| MIT litsenziyasi `README.md` va `package.json` da | Tayyor | #32 | `README.md`, `package.json` |
| Tozalash, release test qadami va `STATUS.md` | Tayyor | #33 | `cleanup.md` |

PR #6 (zaxira), #8, #10, #13, #18 hujjat/zaxira; #14 yopilgan (birlashtirilmagan).

## Qolgan bosqichlar
- **Keyingi bosqichlar (reja bo'yicha qolgan):** `C3`, `C4`, `D2`, `C7`, `R`, `B`, `E1`. (`C3`: #31 qisman qamraydimi, egasi tekshiradi.)
- **Hisobotlardan ochiq texnik bandlar:**
  - Terminal ranglari ko'rinishi (`quickfix.md` T4): #29 bilan hal qilindi (`production` CSP `style-src 'self' 'unsafe-inline'`).
  - Haqiqiy `claude` / Electron sinovlari: A4 yuk ostida 3 ishchi / tsikl / 40 xabar limiti (`runtime-next.md`), UI orqali real chat/reja va ruxsat rad/timeout (`ui-next.md`), native papka dialogi (`quickfix.md` T2), toza `HOME` birinchi ishga tushirish ekrani (`startup-prompt.md`).
  - Limit ko'rsatkichi: 5 soatlik va haftalik oynalar alohida hamda qayta tiklanish vaqti (`ui-next.md` #3, `docs/contract-requests/ui-next.md`).
  - Qadoqlash: `v0.1.0` tag bilan `draft-release` CI sinovi; Windows va macOS paketlari (`release-next.md`).
- **Keyinroq (`docs/roadmap/next/06-keyinroq.md`):** CLI (`npx olam`), ofis muharriri kodi (`docs/design/editor.md`), ovoz V1–V4, do'stlar bilan umumiy xona / telefon / radio / boshqa CLI'lar.

## Tekshiruv (2026-12-05, `agent/cleanup`, asos: `main` @ `fa7240d`)
- `pnpm install --frozen-lockfile`: exit 0.
- `pnpm typecheck`: exit 0.
- `pnpm -r run test` (va ketma-ket `pnpm -r --workspace-concurrency=1 run test`): exit 0.
  - `apps/worker`: 49 o'tdi (4 fayl)
  - `packages/shared`: 37 o'tdi (2 fayl)
  - `packages/world`: 22 o'tdi (1 fayl)
  - `packages/tokens`: `build-css.mjs --check` (`tokens.css is up to date`) va `contrast.mjs` (68 yorug' + 68 qorong'i juftlik WCAG AA)
  - `apps/desktop`: 154 o'tdi, 2 o'tkazib yuborilgan (`test/real.test.ts`, `OLAM_REAL=1` talab qiladi; 13 fayl o'tdi, 1 o'tkazib yuborilgan)
  - **Jami:** **262 o'tgan**, 2 o'tkazib yuborilgan (264 vitest + `packages/tokens` tekshiruvi).
- `pnpm build`: exit 0.

## Egasi qarorlari
**Qabul qilingan:**
- Palitra: amber (iliq).
- Nom: AgentLounge (rename `R` bosqichida).
- Litsenziya: MIT (#27, #32).
- Repo tarixi: o'zgartirilmaydi.
- Ishchilar ruxsat rejimi: `default` qoladi, `manual` ga hozircha o'tilmaydi.
- Production CSP: `style-src 'self' 'unsafe-inline'`, xterm ranglari uchun (#29; `docs/roadmap/next/02-ui.md` 5-banddagi qoidani almashtiradi; `docs/CONTRACT.md` §5 ga istisno yozish egasiga qoldi).

**Hali javobsiz:**
- MetroCity litsenziyasi yoki pullik to'plam (`E2`).
- "Suv ostidagi stansiya" mavzusi.

**Hali javobsiz:**
- Release `v0.1.0`: B sinovidan keyin.
- Art to'plami (E2): MetroCity litsenziyasi yoki boshqa to'plam.
- "Suv ostidagi stansiya" mavzusi (`docs/roadmap/next/00-umumiy.md`).
- `LICENSES.md` "tashqi rasm ishlatilmagan" deydi; MetroCity qatlami sababli bu aniq emas (`qa-next.md` §3). E2 qarori bilan birga tuzatiladi.
