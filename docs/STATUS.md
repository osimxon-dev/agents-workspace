# Holat (STATUS)

Yagona holat fayli. Sana: 2026-12-12, asos: `main` @ `7afaf9d` (#92 gacha). Eskirgan `promptlar/`, `spikes/`, `TOMORROWS-WORK.md`, `docs/ROADMAP.md`, `docs/archive/` (#33) va eski prompt zip'lari (#35) ishchi daraxtdan olib tashlangan (git tarixida saqlanadi).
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

PR #6 (zaxira), #8, #10, #13, #18 hujjat/zaxira; #14 yopilgan (birlashtirilmagan).

## Bosqichlar (PR #37–#92)
| Bosqich | Holat | PR | Hisobot / manba |
|---|---|---|---|
| `STATUS.md` (#34–#36 qo'shildi) | Tayyor | #37 | shu fayl |
| **C3** birinchi ochilish ekrani, **C4** maxfiylik matni, **D2** terminal alohida tabda | Tayyor | #38 | `ui-c3-c4-d2.md` |
| Repo: community fayllar, CI, CHANGELOG, CoC, gitleaks; Dependabot yangilashlari | Tayyor | #39, #45; #40–#44, #58 | `CHANGELOG.md` |
| **R** Nom: Olam → AgentLounge | Tayyor | #46 | `rename.md`, `docs/adr/0011-name-agentlounge.md` |
| Hujjatlar: to'liq tuzilgan hujjatlar (P6), docs-d, MetroCity izohi | Tayyor | #47, #50, #52 | `docs-d.md`, `LICENSES.md` |
| **P3** Renderer mavzuli papkalarga bo'lindi (hech bir fayl 200 qatordan uzun emas) | Tayyor | #48 | `ui-split.md` |
| Testlar: paketlar, e2e (Electron + Playwright), main/preload, renderer, beqaror chat testi | Tayyor | #49, #56, #65, #66, #69 | `tests-packages.md`, `e2e.md`, `tests-main.md`, `tests-renderer.md`, `flaky-chat-test.md` |
| **P1b** ESLint, Prettier, knip, lint CI | Tayyor | #57 | `lint-p1b.md` |
| Worker tuzatishlari (toSpeech, metered) | Tayyor | #51 | `worker-fixes.md` |
| Tizim chat xabarlari uch tilda; "papka" so'zi | Tayyor | #53, #54 | `chat-i18n.md` |
| Ish stoli bildirishnomalari, ovozli signallar, main tuzatishlari | Tayyor | #55, #63, #67 | `notifications.md`, `sounds.md`, `main-fixes.md` |
| Ofis: terminal sessiyalari mehmon sifatida, sub-agentlar, oshxona va dam olish xonasi, mushuk, dizayn 2 | Tayyor | #59, #61, #72, #74 | `external-sessions.md`, `subagents.md`, `office-rooms.md`, `design-pass2.md` |
| Vaqt chizig'i paneli | Tayyor | #60, #62 | `timeline.md` |
| `Bash` bilan o'zgargan fayllar O'zgarishlar panelida | Tayyor | #64 | `bash-changes.md` |
| Release metama'lumoti: ikonka, `desktopName` | Tayyor | #68 | `release-prep.md` |
| Limit paneli (piksel krujkalar) va raqamlar tuzatishi | Tayyor | #70, #87 | `limit-panel.md`, `limits-fix.md` |
| Boshlanishda bo'sh ofis, Tarix, menyudan "Boshlash ekrani" | Tayyor | #71 | `b-fixes.md` |
| Umumiy vazifani ishchilar bo'lishadi (`team_claim_topic`) | Tayyor | #73 | `team-negotiate.md` |
| **G** CLI: reja, `teamhouse` CLI va lokal API, profil yo'li, Linux/macOS/Windows binarlari | Tayyor | #75, #76, #79, #84 | `cli-plan.md`, `cli.md`, `cli-path.md`, `cli-platforms.md` |
| **G** Ovoz: bosib turib gapirish (PTT), Vosk | Tayyor | #77, #78, #83 | `voice-input.md`, `ptt-plan.md`, `ptt.md` |
| Chat uchinchi tab (Ofis, Terminal, Chat) | Tayyor | #80, #81 | `layout-chat.md`, `chat-tab.md` |
| **R2** Nom: AgentLounge → TeamHouse | Tayyor | #82 | `rename-teamhouse.md`, `docs/adr/0012-name-teamhouse.md` |
| Dizayn: unslop va polish | Tayyor | #85, #91 | `unslop.md`, `unslop-polish.md` |
| README: yuklab olish, o'rnatish, ishlatish | Tayyor | #86 | `README.md` |
| Ishchilar Codex, Gemini, Antigravity bilan ham ishlaydi | Tayyor (haqiqiy CLI'lar bilan sinalmagan) | #88 | PR tavsifi |
| Worker shartnoma tiplari `packages/worker-contracts` ga | Tayyor | #89 | PR tavsifi |
| Provayder belgisi (har ishchida qaysi AI) | Tayyor (demo) | #90 | `provider-badges.md` |
| "Personaj" tanlovi ofisda ko'rinadi | Tayyor (demo) | #92 | `sprite-choice.md` |

## Qolgan bosqichlar (egasining rejasi bo'yicha, tartib bilan)
| Kod | Mazmuni | Kim | Holat |
|---|---|---|---|
| C3 | Birinchi ochilish ekrani: Claude o'rnatilgan, kirilgan, papka tanlash | UI | Tayyor (#38) |
| C4 | Maxfiylik matni: README, `install.md` va ilovadagi "Ma'lumot" | UI + Release | Tayyor (#38) |
| D2 | Terminal alohida tabda, to'liq balandlikda ("Ofis", "Chat", "Terminal") | UI | Tayyor (#38, #81) |
| R | Nom: Olam → AgentLounge (paketlar, `productName`, userData, baza, jurnal, localStorage va `OLAM_*` ko'chirish) | Alohida agent | Tayyor (#46; `docs/reports/rename.md`) |
| R2 | Nom: AgentLounge → TeamHouse (paketlar, `productName`, `teamhouse` CLI, `TEAMHOUSE_*`, profil nusxalash) | Runtime + UI | Tayyor (#82; `docs/reports/rename-teamhouse.md`, `docs/adr/0012-name-teamhouse.md`) |
| B | Haqiqiy sinov: yangi AppImage, papka tanlash, ruxsat, qaytarish, qayta ochish, ranglar | Egasi | T va R dan keyin |
| E1 | `v0.1.0` teg va qoralama release | Egasi, Release tekshiradi | B dan keyin (2026-12-12: teg ham, release ham yo'q) |
| F | Yuk sinovi: 3 ishchi, RSS, tsikl va 40 xabar limiti | Runtime, egasi ruxsati bilan | Boshlanmagan |
| E2 | Litsenziyali art to'plami | UI, egasi to'plamni tanlaydi | Egasi qarori kutilmoqda |
| E3 | Windows va macOS build (imzosiz) | Release | Ilova uchun boshlanmagan (`release.yml` faqat Linux AppImage); CLI binarlari uch platformada (#84) |
| G | Keyinroq: CLI (`npx teamhouse`), ofis muharriri kodi, ovoz V1–V4 | — | CLI tayyor (#76, #84), ovoz PTT tayyor (#83); ofis muharriri boshlanmagan |

**Hisobotlardagi ochiq texnik bandlar:**
- Haqiqiy `claude` / Electron sinovlari (egasi ruxsati bilan): A4 yuk (`runtime-next.md`), UI orqali real chat/reja, ruxsat rad/timeout (`ui-next.md`), native papka dialogi (`quickfix.md` T2), C7 da haqiqiy `resets_at` (`limits.md`).
- ~~O'zgarishlar ro'yxati `Bash` orqali qilingan tahrirlarni ko'rmaydi~~: #64 da tuzatildi.
- ~~Main'dan keladigan tizim chat qatorlari inglizcha~~: #53 da uch tilga o'tkazildi.
- Codex, Gemini, Antigravity ishchilari haqiqiy CLI'lar bilan sinalmagan (#88, #90).
- "Personaj" tanlovi ishlaganidan keyin, eski standart (`worker-1`) bilan saqlangan ishchilar Tarixdan qayta ochilganda bir xil ko'rinadi (`sprite-choice.md`).
- Ochiq (yorug') tema #91 polishida ko'zdan kechirilmagan (`unslop-polish.md`).

## Tekshiruv (2026-12-12, `main` @ `7afaf9d`)
`pnpm -r --workspace-concurrency=1 run test` → exit 0:
- `apps/desktop`: 772 o'tdi, 2 o'tkazib yuborilgan (`test/real.test.ts`, `TEAMHOUSE_REAL=1` talab qiladi)
- `apps/worker`: 125
- `packages/world`: 113
- `packages/shared`: 105
- `apps/cli`: 44
- `packages/tokens`: 5 (`tokens.css is up to date`, har temada 84 juft WCAG AA)
- **Jami vitest:** 1164 o'tgan, 2 o'tkazib yuborilgan.

GitHub CI (#92): typecheck & test, e2e (Electron, Playwright), eslint/prettier/knip, gitleaks, AppImage build o'tgan.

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
