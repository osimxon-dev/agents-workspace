# Holat (STATUS)

Yagona holat fayli. Sana: 2026-12-05, asos: `main` @ `7a4fde4`. Eskirgan `promptlar/`, `spikes/`, `TOMORROWS-WORK.md`, `docs/ROADMAP.md`, `docs/archive/` (#33) va eski prompt zip'lari (#35) ishchi daraxtdan olib tashlangan (git tarixida saqlanadi).
Bosqich kodlari (T, C3, C4, D2, C7, R, B, E1, K, F, E2, E3) egasining rejasidan olingan. Har birining ma'nosi pastdagi "Qolgan bosqichlar" jadvalida.

## Bosqichlar (PR #1–#36)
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
| **C7** Limit: 5 soatlik va haftalik oyna, qayta tiklanish vaqti | Tayyor (demo/unit; haqiqiy `claude` bilan sinalmagan) | #34 | `limits.md` |
| `STATUS.md` tozalash, eski prompt zip'larini olib tashlash | Tayyor | #35, #36 | shu fayl |
| **P3** Renderer mavzuli papkalarga bo'lindi: 15 papka, hech bir fayl 200 qatordan uzun emas, tarjimalar `i18n/locales/*.json` da; ko'rinish o'zgarmagan (32 holatda 0 piksel farq), desktop testlari 189 → 205 | Tayyor (PR ochilgan; haqiqiy Electron'da sinalmagan) | — | `ui-split.md` |

PR #6 (zaxira), #8, #10, #13, #18 hujjat/zaxira; #14 yopilgan (birlashtirilmagan).

## Qolgan bosqichlar (egasining rejasi bo'yicha, tartib bilan)
| Kod | Mazmuni | Kim | Holat |
|---|---|---|---|
| C3 | Birinchi ochilish ekrani: Claude o'rnatilgan, kirilgan, papka tanlash | UI | Boshlanmagan |
| C4 | Maxfiylik matni: README, `install.md` va ilovadagi "Ma'lumot" | UI + Release | Boshlanmagan |
| D2 | Terminal alohida tabda, to'liq balandlikda ("Ofis", "Chat", "Terminal") | UI | Boshlanmagan |
| R | Nom: Olam → AgentLounge (paketlar, `productName`, userData, baza, jurnal, localStorage va `OLAM_*` ko'chirish) | Alohida agent | Tayyor (PR ochilgan; `docs/reports/rename.md`) |
| R2 | Nom: AgentLounge → TeamHouse (paketlar, `productName`, `teamhouse` CLI, `TEAMHOUSE_*`, profil nusxalash) | Runtime + UI | PR ochilgan; `docs/reports/rename-teamhouse.md`, `docs/adr/0012-name-teamhouse.md` |
| B | Haqiqiy sinov: yangi AppImage, papka tanlash, ruxsat, qaytarish, qayta ochish, ranglar | Egasi | T va R dan keyin |
| E1 | `v0.1.0` teg va qoralama release | Egasi, Release tekshiradi | B dan keyin |
| F | Yuk sinovi: 3 ishchi, RSS, tsikl va 40 xabar limiti | Runtime, egasi ruxsati bilan | Boshlanmagan |
| E2 | Litsenziyali art to'plami | UI, egasi to'plamni tanlaydi | Egasi qarori kutilmoqda |
| E3 | Windows va macOS build (imzosiz) | Release | Boshlanmagan |
| G | Keyinroq: CLI (`npx teamhouse`), ofis muharriri kodi, ovoz V1–V4 | — | Hozir boshlanmaydi |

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
- `apps/desktop`: 189 o'tdi (R bilan, shundan 10 ta eski nomni ko'chirish testi), 2 o'tkazib yuborilgan (`test/real.test.ts`, `TEAMHOUSE_REAL=1` talab qiladi)
- **Jami vitest:** 297 o'tgan, 2 o'tkazib yuborilgan.

#34 o'z branchida: desktop 162, typecheck va build exit 0 (PR tavsifi; `main` da qayta ishga tushirilmagan). `#33` dagi tekshiruv (`fa7240d`): `pnpm install --frozen-lockfile`, `typecheck`, `build` exit 0; desktop 154. Farq (+7): #29 (2 CSP testi) va #31 (5 test).

## Egasi qarorlari
**Qabul qilingan:**
- Ishchilar ruxsat rejimi: `default` (T1). `manual` ga hozircha o'tilmaydi (2026-12-05).
- Palitra: amber (iliq).
- Litsenziya: MIT.
- Repo tarixi o'zgartirilmaydi; skrinshotlar hozirgi nusxadan olib tashlangan (#21).
- Nom: TeamHouse (R bandi). Nomga "Claude" so'zi qo'shilmaydi.
- Production CSP: `style-src 'self' 'unsafe-inline'`, xterm ranglari uchun (#29). Bu `docs/roadmap/next/02-ui.md` 5-banddagi "Production CSP o'zgarmasin" qoidasini almashtiradi. `docs/CONTRACT.md` §5 dagi "qat'iy CSP" so'zi o'zgartirilmagan; unga istisno yozish egasiga qoldi.

**Hali javobsiz:**
- Release `v0.1.0`: B sinovidan keyin.
- Art to'plami (E2): MetroCity litsenziyasi yoki boshqa to'plam.
- "Suv ostidagi stansiya" mavzusi (`docs/roadmap/next/00-umumiy.md`).
- `LICENSES.md` endi ixtiyoriy MetroCity prototip qatlamini tushuntiradi (repoda va rasmiy build'da yo'q, `.gitignore` da). Tashqi art to'plamini rasmiy qo'shish E2 qaroriga bog'liq.

## Eslatma: shu faylni kim o'zgartiradi
Bir vaqtda faqat bitta agent. #33/#35/#36 da ikki branch shu faylni parallel o'zgartirgani uchun ikki nusxa qo'shilib ketgan edi.
