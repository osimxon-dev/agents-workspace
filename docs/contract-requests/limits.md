# Limit oynalari: `packages/shared` o'zgarishi, 2026-12-05

`docs/contract-requests/ui-next.md` dagi taklif bajarildi. Faqat **qo'shimcha**:

- `limitWindow = { leftPct: 0..100, resetsAt?: ISO vaqt }` (yangi zod obyekti, `LimitWindow` turi).
- `usage.updated` ga ixtiyoriy `limits?: { fiveHour?: LimitWindow, weekly?: LimitWindow }` qo'shildi.
- Manba: Claude status line `rate_limits.five_hour` / `seven_day`, ulardagi `used_percentage` va `resets_at`. Hujjat (code.claude.com/docs/en/statusline) bo'yicha `resets_at` Unix epoch **soniyalarda**; main uni ISO'ga aylantiradi. Hujjatga ko'ra `rate_limits` faqat Pro/Max/Ultra obunachilarda va sessiyadagi birinchi javobdan keyin keladi. Har oyna alohida yo'q bo'lishi mumkin.
- Qoida o'zgarmadi: Claude bermagan oyna yoki vaqt umuman yuborilmaydi. `limitLeftPct` (ikki oynaning kichigi) eski UI uchun qoladi.
- `spend_limit` (gateway orqali ishlaganda) hozircha o'tkazilmaydi.
