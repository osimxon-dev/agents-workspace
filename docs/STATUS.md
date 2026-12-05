# Holat (STATUS)

Yagona holat fayli. Sana: 2026-12-05, asos: `main` @ `fa7240d` va PR `agent/terminal-csp`. Eski fayllar (`docs/ROADMAP.md`, `TOMORROWS-WORK.md`, `docs/roadmap/*.md`) o'chirilmagan, faqat tarixiy yo'llanma.

## Bosqichlar
| Bosqich | Holat | PR | Hisobot |
|---|---|---|---|
| Dizayn/maket (v2 xona, qora tema) | Tayyor | #1-#4 | `docs/design/` |
| Desktop poydevori | Tayyor | #5, #7 | `docs/reports/01-desktop.md`, `02-v2.md` |
| Spike: haqiqiy `claude` + hook | Tayyor | #9 | `spikes/claude-cli/FINDINGS.md` |
| Runtime A-C, G0-G3 (chat, bitta agent) | Tayyor | #11, #15 | `runtime-A.md`, `runtime-B-C.md`, `runtime-G0-G3.md` |
| Runtime G4-G8 (jamoa taxtasi, limit, To'xtat, xato jurnali, birinchi ochilish) | Tayyor | #17 | `runtime-G4-G8.md` |
| UI 1-3 bosqich, ofisni qayta chizish | Tayyor | #12 | `ui-A-B-C3.md`, `ui-redraw.md` |
| UI art (MetroCity qatlamlari, zonali ofis) | Kodda tayyor; **litsenziya tasdiqlanmagan** | #16 | `ui-art.md` |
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
