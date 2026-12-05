# Holat (STATUS)

Yagona holat fayli. Sana: 2026-12-05, asos: `main` @ `fa7240d` (tozalash branchi: `agent/cleanup`). Eskirgan `promptlar/`, `spikes/`, `TOMORROWS-WORK.md`, `docs/ROADMAP.md`, `docs/archive/` ishchi daraxtdan olib tashlangan (git tarixida saqlanadi).
Yagona holat fayli. Sana: 2026-12-05, asos: `main` @ `fa7240d` va PR `agent/terminal-csp`. Eski fayllar (`docs/ROADMAP.md`, `TOMORROWS-WORK.md`, `docs/roadmap/*.md`) o'chirilmagan, faqat tarixiy yo'llanma.

## Bosqichlar (PR #1–#28)
| Bosqich | Holat | PR | Hisobot / manba |
|---|---|---|---|
| Dizayn/maket (v2 xona, qora tema) | Tayyor | #1–#4 | `docs/design/` |
| Desktop poydevori | Tayyor | #5, #7 | `docs/reports/01-desktop.md`, `02-v2.md` |
| Spike: haqiqiy `claude` + hook | Tayyor | #9 | `docs/roadmap/00-yagona-reja.md` §3 (`spikes/` tozalandi) |
| Runtime A–C, G0–G3 (chat, bitta agent) | Tayyor | #11, #15 | `runtime-A.md`, `runtime-B-C.md`, `runtime-G0-G3.md` |
| Runtime G4–G8 (jamoa taxtasi, limit, To'xtat, jurnal, doctor) | Tayyor | #17 | `runtime-G4-G8.md` |
| UI 1–3 bosqich, ofisni qayta chizish | Tayyor | #12 | `ui-A-B-C3.md`, `ui-redraw.md` |
| UI art (MetroCity qatlamlari, zonali ofis) | Kodda tayyor; **litsenziya tasdiqlanmagan** | #16 | `ui-art.md` |
| QA/tozalash (1-raund): `STATUS.md`, baseline, maxfiylik | Tayyor | #19 | `qa-next.md` |
| Ovoz V0 (lokal STT/TTS variantlari tahlili, o'lchovsiz) | Hujjat tayyor | #20 | `voice-V0.md` |
| MetroCity skrinshotlarini ishchi daraxtdan olib tashlash | Tayyor | #21 | `docs/reports/ui-assets/` tozalandi |
| Runtime-next: ishonchlilik (A1–A4) va backend (B5–B8) | Tayyor (A4 yuk/40-xabar sinovisiz) | #22 | `runtime-next.md` |
| UI-next (1-raund): ruxsatlar, o'zgarishlar, limit, doctor, muharrir dizayni | Tayyor (demo/unit; limit qisman) | #23 | `ui-next.md`, `docs/design/editor.md` |
| UI-next (2-raund): chat paneli, reja kartasi, dev CSP, i18n | Tayyor (demo/unit; real Electron/Claude yo'q) | #24 | `ui-next.md` |
| Qadoqlash: Linux AppImage (`asarUnpack`), `release.yml`, `README`, `install.md` | Tayyor (Linux lokal + PR CI) | #25 | `release-next.md` |
| Qadoqlash follow-up: toza va haqiqiy profil sinovlari, skrinshotlar | Tayyor (muammolar ro'yxatlangan) | #26 | `release-next.md`, `docs/reports/release-assets/` |
| MIT litsenziyasi (`LICENSE`) | Tayyor | #27 | `LICENSE` |
| Quickfix T1–T6: `default` ruxsat rejimi, papka tanlash, aniq xatolar, terminal ranglari, jurnal, `0.1.0` | Tayyor (T4 CSP tufayli qisman) | #28 | `quickfix.md` |

PR #6 (zaxira), #8, #10, #13, #18 hujjat/zaxira; #14 yopilgan (birlashtirilmagan).

## Qolgan bosqichlar
- **Keyingi bosqichlar (reja bo'yicha qolgan):** `C3`, `C4`, `D2`, `C7`, `R`, `B`, `E1`.
- **Hisobotlardan ochiq texnik bandlar:**
  - Terminal ranglari ko'rinishi (`quickfix.md` T4): yig'ilgan ilovada CSP `style-src 'self'` xterm inline/style teglarini bloklaydi (CSP vs WebGL egasi qarori kutilmoqda).
  - Haqiqiy `claude` / Electron sinovlari: A4 yuk ostida 3 ishchi / tsikl / 40 xabar limiti (`runtime-next.md`), UI orqali real chat/reja va ruxsat rad/timeout (`ui-next.md`), native papka dialogi (`quickfix.md` T2).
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

## Ochiq egasi qarorlari
`docs/roadmap/next/00-umumiy.md` ro'yxati: palitra (iliq amber vs sovuq ko'k), loyiha nomi ("Olam" band emasligi), MetroCity litsenziyasi / git tarixidagi rasmlar (`qa-next.md` §1), "suv ostidagi stansiya" mavzusi. (MIT litsenziyasi PR #27 da qo'shildi; `README.md` va `LICENSES.md` dagi eskirgan litsenziya/rasm izohlarini alohida ko'rib chiqish kerak.)
| QA va tozalash | Tayyor | #19, #21 | `qa-next.md` |
| Ovoz V0 (faqat hujjat, kompyuterda o'lchanmagan) | Tayyor | #20 | `voice-V0.md` |
| Runtime-next (A1-A4, B5-B8) | Tayyor | #22 | `runtime-next.md` |
| UI-next (ruxsatlar, o'zgarishlar, limit, doctor, muharrir dizayni) | Tayyor | #23, #24 | `ui-next.md` |
| Qadoqlash (AppImage, CI, README, install) | Tayyor; sinalmaganlari hisobotda | #25, #26 | `release-next.md` |
| MIT litsenziya | Tayyor | #27 | `LICENSE` |
| Quickfix T1-T6 (ruxsat rejimi, papka tanlash, xatolar, ranglar, jurnal, 0.1.0) | Tayyor; T4 ranglari keyingi qatorda yopildi | #28 | `quickfix.md` |
| Terminal ranglari: production CSP `style-src 'unsafe-inline'` (egasi qarori 2026-12-05) | Shu PR | `agent/terminal-csp` | `terminal-csp.md` |
| CLI, ofis muharriri (kod), ovoz V1-V4 | Hozir boshlanmaydi | - | `docs/roadmap/next/06-keyinroq.md` |

PR #6 (zaxira), #8, #10, #13, #18 hujjat/zaxira; #14 yopilgan (birlashtirilmagan).

## Tekshiruv (2026-12-05, `agent/terminal-csp`)
`pnpm -r --workspace-concurrency=1 run typecheck`, `test`, `pnpm --filter @olam/desktop run build`: hammasi exit 0. Vitest testlari: `apps/worker` 49, `packages/shared` 37, `packages/world` 22, `apps/desktop` 156 (+2 o'tkazib yuborilgan `real.test.ts`) = **264**. `packages/tokens` testi vitest emas: CSS va kontrast tekshiruvi.
Eslatma: oldingi STATUS'dagi "shared 49, tokens 37" yorliqlari noto'g'ri edi, to'g'risi worker 49, shared 37.

## Egasi qarorlari
**Qabul qilingan:**
- Litsenziya: MIT (#27).
- Production CSP: `style-src 'self' 'unsafe-inline'`, xterm ranglari uchun (2026-12-05). Bu `docs/roadmap/next/02-ui.md` 5-banddagi "Production CSP o'zgarmasin" qoidasini almashtiradi. `docs/CONTRACT.md` §5 dagi "qat'iy CSP" so'zi o'zgartirilmagan, unga istisno yozish egasiga qoldi.
- Ishchi ruxsat rejimi: `default` qoladi, `manual` ga hozircha o'tilmaydi (2026-12-05).

**Hali javobsiz** (`docs/roadmap/next/00-umumiy.md`): palitra; "Olam" nomi band emasligi; MetroCity litsenziyasi yoki pullik to'plam; ochiq repo tarixidagi uchinchi tomon rasmlari (ishchi daraxtdan #21 da olib tashlangan, tarixda qolgan, qarang `qa-next.md` §1); "suv ostidagi stansiya" mavzusi.

## Eskirgan hujjat
`docs/roadmap/README.md` va `00-yagona-reja.md` oldingi raund holatini tasvirlaydi; joriy reja: `docs/roadmap/next/`. `LICENSES.md` "tashqi rasm ishlatilmagan" deydi, bu MetroCity qatlami sababli noto'g'ri (qarang `qa-next.md` §3), MetroCity qarori bilan birga tuzatiladi.
