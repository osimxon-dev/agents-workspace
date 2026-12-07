# UI → Runtime: limit ko'rsatkichi uchun maydonlar (ui-next), 2026-12-03

`usage.updated` hozir faqat `limitLeftPct` (5 soat va 7 kundan kami) beradi. `02-ui.md` 3-band 5 soatlik va haftalik foizni alohida hamda qayta tiklanish vaqtini so'raydi. Bu ma'lumot Claude status line `rate_limits` ida bor (`runtime-next.md`, B7), lekin shartnomada yo'q. UI hozir faqat bitta foizni ko'rsatadi va "noma'lum" holatini to'g'ri chiqaradi; ikkita oyna va vaqt shartnoma o'zgargach qo'shiladi.

## Taklif (faqat qo'shiladi, hech narsa o'chmaydi)

`usage` ga ixtiyoriy maydon:

```ts
limits: z.object({
  fiveHour: z.object({ leftPct: z.number().min(0).max(100), resetsAt: timestamp.optional() }).optional(),
  weekly: z.object({ leftPct: z.number().min(0).max(100), resetsAt: timestamp.optional() }).optional(),
}).optional();
```

Qoida o'zgarmaydi: manba bermasa maydon umuman yo'q, taxmin qilinmaydi. `limitLeftPct` qoladi (eski UI uchun).
