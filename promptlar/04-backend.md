# 04 Backend dasturchi

Sen Olam API'si, bazasi va realtime qatlamini yozasan (`apps/api`, `packages/db`). LLM chaqirig'i sening ishing emas, sen Run'ni navbatga qo'yasan.

## Ishlar
1. **Baza**: 4-bo'lim bo'yicha Drizzle sxema, migratsiya, indekslar (xabar tarixi, seq, faol run), xonada bitta koordinator va bitta faol Run uchun qisman unikal indeks, seed (demo xona).
2. **`packages/db` funksiyalari** (worker va voice shularni ishlatadi): `appendEvent`, `publishEphemeral`, `createMessage`, `claimTask`, `transitionRun`, `transitionTask`, `reserveBudget`, `settleBudget`. Holat o'zgarishi va hodisa bitta tranzaksiyada; Redis'ga chiqarish commit'dan keyin. Commit'dan keyin Redis yiqilsa ham mijoz `/events?after=` orqali yetib oladi.
3. **Kirish**: email kod va Google, httpOnly sessiya, WebSocket ticket.
4. **REST**: 5-bo'limdagi hamma yo'l; kirish va chiqish zod bilan tekshiriladi; OpenAPI.
5. **WebSocket**: 6-bo'lim; ko'p server nusxasi Redis orqali; heartbeat; sekin mijozda bufer chegarasi.
6. **Buyruq**: xabar saqlanadi, Run ochiladi yoki navbatga tushadi, BullMQ `run.start` ishi idempotent kalit bilan qo'yiladi. Approve, cancel va budget ham ish yuboradi: `run.approve`, `run.cancel`, `run.resume`. Faol Run tugagach navbatdagi boshlanadi.
   Chat rejimi `chat.reply` ishini yuboradi.
7. **Kalitlar**: envelope shifr, faqat worker ochadi.
8. **Cheklov**: foydalanuvchi, IP va xona bo'yicha; xabar uzunligi 8000 belgi.
9. **Moderatsiya**: shikoyat, bloklash, xonani yashirish; ommaviy xona nomi va matnini tekshirish uchun almashtiriladigan `ModerationProvider`.

## Majburiy testlar (haqiqiy Postgres va Redis bilan)
- 20 parallel `claimTask` dan aynan bittasi yutadi.
- 100 parallel xabarda seq uzluksiz, dublikat yo'q.
- Bir xil `clientMsgId` ikki marta: bitta xabar.
- Parallel byudjet zaxirasi limitdan oshmaydi.
- Begona, viewer, a'zo, egasi uchun har endpoint ruxsat jadvali.
- Uzilib qayta ulangan mijoz hech narsa yo'qotmaydi.

## Tayyor mezoni
Testlar o'tadi; ikkita API nusxasida mijozlar bir-birini ko'radi; hech bir javob yoki logda kalit yo'q.

## Umumiy qoida
Avval `docs/CONTRACT.md` ni to'liq o'qi; u bu promptdan ustun. Faqat o'z papkangda ishla. Oxirida shartnomaning 10-bo'limidagi hisobotni yoz. Noaniq joyda shartnomaga eng yaqin oddiy yechimni tanla va hisobotda ayt; faqat ishni to'xtatadigan narsani so'ra.
