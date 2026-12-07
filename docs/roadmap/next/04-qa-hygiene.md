# 4-agent: QA va repo tozaligi (birinchi raund)

Avval `docs/roadmap/next/00-umumiy.md` ni o'qi. Papka: `~/Desktop/agents-qa` (yangi branch `agent/qa-hygiene`, `origin/main` dan). Bu agent kod funksiyasini o'zgartirmaydi.

## Vazifalar

1. **Uchinchi tomon rasmlari (xavfli):** `docs/reports/ui-assets/` dagi MetroCity ko'rinadigan barcha fayllarni ro'yxatla (fayl, commit). Olib tashlash bo'yicha **tavsiya** yoz, lekin o'zing olib tashlama: git tarixi qoladi, shuning uchun egasi qaror qiladi (tarixni tozalash yoki reponi yopish). Egasi tasdiqlagandan keyin olib tashlash alohida PR.
2. **Baseline:** `main` da `pnpm install --frozen-lockfile && pnpm typecheck && pnpm test && pnpm build`. Hisobotlardagi raqamlar (147, 102) bilan solishtir va haqiqiy sonlarni yoz.
3. **Hujjat tozaligi:** `docs/ROADMAP.md`, repodagi `TOMORROWS-WORK.md`, `docs/roadmap/*.md`: eskirgan bandlarni ro'yxatla. Bitta holat fayli `docs/STATUS.md` yarat (qaysi bosqich tayyor, qaysi biri yo'q, qaysi PR). Eski fayllarni o'chirma, faqat yo'llanma qo'y.
4. **Maxfiylik tekshiruvi:** repoda kalit, token, email, uy papkasi yo'li (`/home/...`) bormi, qidiruv va ro'yxat.
5. **Regressiya sinovi (egasi ruxsatidan keyin):** 2 agent bilan qisqa haqiqiy smoke (`pnpm --filter @olam/desktop smoke:team`). Limit sarflanadi.

## Chegara

Kod funksiyasini o'zgartirma. Tuzatish kerak bo'lsa, egasi uchun ro'yxat va qaysi agentga berilishi kerakligini yoz.

## Tayyor mezoni

1: ro'yxat va tavsiya (olib tashlash egasi qaroridan keyin). 2: haqiqiy sonlar. 3: `docs/STATUS.md`. 4: topilmalar ro'yxati (bo'lmasa "topilmadi" va qidiruv buyrug'i). 5: egasi ruxsat bersa.
Hisobot: `docs/reports/qa-next.md`. PR: `agent/qa-hygiene` → `main`.
