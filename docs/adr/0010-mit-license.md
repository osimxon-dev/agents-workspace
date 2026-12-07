# 0010: MIT litsenziyasi

**Holat:** qabul qilingan (2026-12-04).  
**Manba:** PR #27, #32 ([`LICENSE`](../../LICENSE), [`LICENSES.md`](../../LICENSES.md), [`docs/STATUS.md`](../STATUS.md)).

## Kontekst

Loyihani ochiq manba sifatida tarqatish va reliz tayyorlash uchun aniq litsenziya tanlash zarur edi. Bundan tashqari, prototip davrida sinab ko'rilgan MetroCity rasm to'plamining litsenziyasi tasdiqlanmagani uchun grafika va litsenziya chegarasini aniqlashtirish talab qilindi.

## Qaror

- Loyiha **MIT** litsenziyasi ostida tarqatiladi (`LICENSE` ildiz fayli va paketlardagi `license: "MIT"`).
- Hozirgi tarqatiladigan ilovada tashqi rasm yoki sprite fayllari ishlatilmaydi: barcha ofis grafikasi `packages/world` da kod bilan chiziladi (`LICENSES.md`).
- Litsenziyasi tasdiqlanmagan MetroCity skrinshotlari va rasmlari ishchi daraxtdan va paketdan chiqarilgan (`PR #21`); kelajakda tashqi art to'plami qo'shilishi alohida E2 qaroriga bog'liq.

## Oqibatlar

- Ishlab chiquvchilar va foydalanuvchilar uchun ruxsatlar hamda javobgarlik chegarasi aniq.
- Paketga faqat MIT'ga mos bog'liqliklar (`@xterm/xterm`, `@xterm/addon-fit`) va original kod kiradi.
- `LICENSES.md` matni kelajakda E2 (litsenziyali art to'plami) tanlanganda yangilanishi kerak (`docs/STATUS.md` eslatmasi).
