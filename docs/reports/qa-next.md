# QA va tozalash hisoboti (agent/qa-hygiene)

Sana 2026-12-03, `main` @ `79f6112`. Kod funksiyasi o'zgartirilmadi. Faqat `docs/STATUS.md` va shu fayl qo'shildi.

## 1. Uchinchi tomon rasmlari (MetroCity)

Manba rasmlari repoda **yo'q** (`electron.vite.config.ts` ularni tashqi `metrocity-1/`, `metrocity-2/` papkadan nusxalaydi; `git log --all` da `metrocity` nomli fayl topilmadi, build'da "copied 0/11"). Muammo faqat skrinshotlar: ular MetroCity personajlarini ko'rsatadi.

| Fayl                                                                                                                                                                                                                                                                                                             | Commit    | MetroCity ko'rinadi                                                                             |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- | ----------------------------------------------------------------------------------------------- |
| `docs/reports/ui-assets/art-electron-build.png`, `art-electron-dev.png`, `art-final-1440.png`, `art-final-375.png`, `art-final-frameA.png`, `art-final-frameB.png`, `art-final-walk1.png`, `art-final-walk2.png`, `art-iter1-1440.png`, `art-iter2-1440.png`, `art-iter3-1440.png`, `art-iter4-1440.png` (12 ta) | `0a70353` | Ha (`ui-art.md:76` ham shuni aytadi)                                                            |
| `redraw-iter1..4.png`, `ui-1440x900.png`, `ui-800x900.png`, `ui-add-dialog-1440.png`, `ui-terminal-1440.png` (8 ta)                                                                                                                                                                                              | `4e495d5` | Yo'q deb taxmin qilinadi: art bosqichidan oldin, kodda chizilgan ofis. Rasm ochib tekshirilmadi |
| `docs/reports/runtime-B-C-reopen.png`, `docs/design/review-v2/*.png`                                                                                                                                                                                                                                             | boshqa    | Tekshirilmadi, art bosqichidan oldin                                                            |

**Tavsiya (olib tashlanmadi):** 12 ta `art-*.png` ni olib tashlash, `ui-art.md` dagi havolalarni matnga almashtirish. Muhim: fayllar git tarixida qoladi (`0a70353`). Qaror egasiniki: (a) litsenziya tasdiqlansa, qoldirish; (b) tarixni qayta yozish (`git filter-repo`, barcha klonlar buziladi); (c) litsenziya tasdiqlanmaguncha reponi private qilish. Eng xavfsiz tezkor yo'l: (c), keyin (a) yoki (b).

## 2. Baseline (`main` @ 79f6112)

Buyruqlar: `pnpm install --frozen-lockfile && pnpm typecheck && pnpm test && pnpm build` (`pnpm` PATH'da yo'q edi, `corepack pnpm` 12.25.1 ishlatildi). Natija: to'rttasi ham exit 0.

| Paket    | Test    |
| -------- | ------- |
| shared   | 49      |
| tokens   | 37      |
| world    | 22      |
| desktop  | 102     |
| **Jami** | **210** |

Hisobotlar bilan: desktop **102** to'g'ri keladi (`runtime-G4-G8.md`). **147** (`ui-art.md:79`: shared 49, tokens 37, world 22, desktop 39) eskirgan: desktop 39 dan 102 ga o'sgan, jami 210. Eslatma: log paket nomlarini ko'rsatmaydi; paket bo'yicha taqsimot hisobotdagi sonlarga mos kelishi bo'yicha tayinlandi (49/37/22/102 mos).

## 3. Hujjat tozaligi

- `docs/ROADMAP.md`, `TOMORROWS-WORK.md`: yo'llanma (to'g'ri). `TOMORROWS-WORK.md` dagi 2 ochiq band (nom, litsenziya) hali ochiq.
- `docs/roadmap/README.md`: ikki-agent buyruqlari (`origin/docs/roadmap` dan worktree) eskirgan.
- `docs/roadmap/00-yagona-reja.md`, `01-ui-ux-agent.md`, `02-runtime-agent.md`: oldingi raund; bajarilgan. Joriy reja `docs/roadmap/next/`.
- `LICENSES.md`: "tashqi rasm ishlatilmagan, boshqa grafik ishlatilmagan" noto'g'ri (MetroCity ishlatiladi). **Tuzatish kerak, egasi litsenziya qarorini bergach** (UI/qadoqlash agentiga).
- Yangi: `docs/STATUS.md`.
- Repo ildizida `olam-promptlar.zip`, `olam-desktop-promptlar.zip` (prompt arxivi): kerakmi, egasi hal qiladi.

## 4. Maxfiylik tekshiruvi

Buyruqlar: `git grep -nIE` (kalit/token andozalari: `sk-`, `ghp_`, `github_pat_`, `AKIA`, `xox`, PRIVATE KEY, `api_key=`, Bearer), email, `/home/|/Users/|osimxon`, `git ls-files | grep -iE "\.env|\.pem|id_rsa|secret|credential"`, zip ichi.

- Haqiqiy kalit/token: **topilmadi**. `sk-ant-api03-...` faqat soxta test qiymatlari (`apps/desktop/test/ops.test.ts`, `apps/worker/test/run.test.ts`, tarixda `5be5787` va `d32cd41`).
- `.env`: faqat `apps/worker/.env.example`; `.gitignore` `.env*` ni yopadi.
- Uy papkasi: faqat `/home/demo/...`, `/home/u/p` (soxta fixture). `/home/osimxon` kodda va zip'larda **topilmadi**.
- Email: kodda faqat `example.com` va npm lock'dagi paket mualliflari. **Git tarixida** muallif emaili `osimxon992@gmail.com` (33 commit) va `osimxon-dev@users.noreply.github.com` (19). Repo public bo'lsa, shaxsiy gmail ko'rinadi: egasi bilsin (kelajak uchun GitHub'da noreply email yoqish).

## 5. Regressiya smoke (`smoke:team`)

**Bajarilmadi**: egasining ruxsati yo'q (limit sarflaydi). Ruxsat bersa: `pnpm --filter @olam/desktop smoke:team`.

## Tuzatish ro'yxati

| Nima                                         | Kimga                                             |
| -------------------------------------------- | ------------------------------------------------- |
| `art-*.png` ni olib tashlash va tarix qarori | Egasi, keyin alohida PR                           |
| `LICENSES.md` ni haqiqatga moslash           | UI/qadoqlash agenti (litsenziya qarorindan keyin) |
| `ui-art.md` 147 → 210 izohi                  | UI agenti (ixtiyoriy)                             |
| Eskirgan `docs/roadmap/README.md` buyruqlari | Egasi: arxivlash yoki qoldirish                   |
