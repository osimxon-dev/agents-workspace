# Holat (STATUS)

Yagona holat fayli. Sana: 2026-12-03, asos: `main` @ `79f6112`. Eski fayllar (`docs/ROADMAP.md`, `TOMORROWS-WORK.md`, `docs/roadmap/*.md`) o'chirilmagan, faqat tarixiy yo'llanma.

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
| Keyingi raund: QA/tozalash | Bajarilmoqda (shu PR) | - | `qa-next.md` |
| Runtime-next, UI-next, qadoqlash, ovoz V0 | Boshlanmagan | - | `docs/roadmap/next/01,02,03,05` |
| CLI, ofis muharriri, ovoz V1-V4 | Hozir boshlanmaydi | - | `docs/roadmap/next/06-keyinroq.md` |

PR #6 (zaxira), #8, #10, #13, #18 hujjat/zaxira; #14 yopilgan (birlashtirilmagan).

## Tekshiruv (2026-12-03, `main` @ 79f6112)
`pnpm install --frozen-lockfile`, `typecheck`, `test`, `build`: hammasi exit 0. Testlar: shared 49, tokens 37, world 22, desktop 102 = **210**.

## Ochiq egasi qarorlari
`docs/roadmap/next/00-umumiy.md` ro'yxati (palitra, nom, litsenziya, MetroCity, tarix, mavzu) hali javobsiz. Rasmlar bo'yicha: `docs/reports/qa-next.md` §1.

## Eskirgan hujjat
`docs/roadmap/README.md` va `00-yagona-reja.md` hisobot oldingi raund holatini tasvirlaydi; joriy reja: `docs/roadmap/next/`. `LICENSES.md` "tashqi rasm ishlatilmagan" deydi, bu endi noto'g'ri (qarang `qa-next.md` §3).
