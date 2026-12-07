# Limit: 5 soatlik va haftalik oyna, qayta tiklanish vaqti: hisobot

Branch `agent/limits-split`, 2026-12-05. Asos: `main` @ `b01a3fb`. Vazifa: `docs/roadmap/next/02-ui.md` 3-band (ui-next'da "qisman" qolgan). Shartnoma so'rovi: `docs/contract-requests/ui-next.md`, bajarilgani: [`docs/contract-requests/limits.md`](../contract-requests/limits.md).

## Nima qilindi

- **Shared:** `limitWindow` qo'shildi, `usage.updated` ga ixtiyoriy `limits { fiveHour?, weekly? }` maydoni qo'shildi. Hech narsa o'chirilmadi.
- **Main** (`manager.ts`, `onStatusLine`):
  - har oyna uchun `leftPct = round(100 - used_percentage)` hisoblanadi;
  - `resets_at` (Unix soniya) ISO formatga o'tkaziladi;
  - noto'g'ri yoki yo'q qiymat bo'lsa, maydon tushib qoladi;
  - faqat qayta tiklanish vaqti o'zgarsa ham yangi hodisa chiqadi, bir xil qiymat qayta yuborilmaydi.
- **Format manbasi:** code.claude.com/docs/en/statusline. U yerda aynan shunday yozilgan: "`resets_at`: Unix epoch seconds when the 5-hour or 7-day rate limit window resets"; `rate_limits` "appears only for claude.ai Pro, Max, and Ultra subscribers … only after the first API response".
- **UI:**
  - chap paneldagi qator endi shunday: "Qolgan limit: 5 soat 77% (yangilanish 01:36) · hafta 62% (yangilanish 9-dek)";
  - vaqt mahalliy: 24 soat ichida bo'lsa soat ko'rsatiladi, undan keyin sana;
  - oyna kelmasa u ko'rsatilmaydi; oynalar yo'q bo'lsa eski bitta raqam, u ham bo'lmasa "noma'lum" chiqadi;
  - matnlar uch tilda.
  - Oy nomlari o'zimizniki: Chromium ICU'da o'zbekcha qisqa oy nomlari yo'q (birinchi skrinshotda "M12 9" chiqdi, tuzatildi).
- Demo ko'prik endi ikkala oynani yuboradi (`?nolimit` avvalgidek "noma'lum" ni ko'rsatadi).

## Qanday tekshirildi

- Unit (`test/limits.test.ts`, 8 test):
  - hujjatdagi misol (`23.5`/`1738425600`, `41.2`/`1738857600`) → `fiveHour 77% 2025-02-01T16:00:00Z`, `weekly 59% 2025-02-06T16:00:00Z`, `limitLeftPct 59`, sxemaga mos;
  - yo'q oyna, noto'g'ri `resets_at` (`-5`, `'soon'`) va noto'g'ri foiz tushib qoladi; `rate_limits` yo'q bo'lsa `limits` yo'q;
  - takror qiymat jim o'tadi, yangi vaqt yangi hodisa beradi;
  - UI matni en/uz/ru da, soat yoki sana, bitta oyna, eski raqam va "noma'lum" holatlari;
  - store limit ma'lumoti yo'q hodisada oxirgi oynalarni o'chirib yubormaydi.
- `pnpm -r --workspace-concurrency=1 run typecheck` → exit 0. `run test` → exit 0: worker 49, shared 37, world 22, **desktop 162** (`main` da 154, +8). `main` (PR #29, #31) bilan birlashtirilgandan keyin: **desktop 169**, build exit 0. `pnpm --filter @olam/desktop run build` → exit 0. Renderer bundle'ida zod yo'q (`ZodError` 0).
- Skrinshotlar demo rejimda olindi: yig'ilgan renderer, headless Chrome, `?still`, claude ishlatilmadi.

![1440x900: chap paneldagi limit qatori](limits-shots/limits-1440.png)
![375px: Chat yorlig'ida limit qatori](limits-shots/limits-375.png)

## Nima qilinmadi

- **Haqiqiy `claude` bilan sinalmadi**, chunki `AGENTS.md` bo'yicha bu foydalanuvchi ruxsatini talab qiladi. Maydon nomlari va birliklari rasmiy hujjatdan va oldingi haqiqiy sinovdan olingan (runtime-next B7: `rate_limits.*.used_percentage` haqiqiyda kelgan). Haqiqiy `resets_at` qiymati ko'rilmagan.
- `spend_limit` (gateway) ko'rsatilmaydi.
- Qayta tiklanish vaqti o'tgandan keyin qator o'zi yangilanmaydi: keyingi status line kelguncha eski vaqt turadi. Hujjat bo'yicha Claude o'tib ketgan oynani o'zi tushirib qoldiradi.
