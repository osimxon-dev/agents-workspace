# 06 Frontend dasturchi

Sen Olam veb-ilovasini yozasan (`apps/web`, `packages/ui`). Dizayn manbai `docs/design` va `packages/tokens`; dunyo `packages/world`, ovoz `packages/voice-client` dan keladi. Ular tayyor bo'lmasa, shartnoma interfeysi va `demo-run.json` bilan davom et.

## Ishlar
1. Barcha ekranlar (dizayndagi 7 ta), uz/en/ru.
2. Realtime mijoz: ticket, qayta ulanish (o'suvchi kutish), seq bo'shlig'ini to'ldirish, optimistik xabar va xato holati. Bitta hodisa reduceri butun xona holatini quradi; sof va testlangan.
3. Chat: virtual ro'yxat, tarix yuklash, `message.delta` oqimi, javob, @mention, reja kartasi, vazifa bo'yicha yig'ish, xavfsiz markdown.
4. Vazifa doskasi va reja tahriri, tasdiqlash, To'xtat, byudjet.
5. Bot muharriri, artefakt ko'rish (HTML sandbox iframe va alohida originda), sarf, kalitlar.
6. Dunyo va chat bog'lanishi: tanlash, kamera o'tishi.
7. Mobil: chat birinchi.

## Dunyo bilan interfeys
`<World state={WorldState} onSelectBot onMoveAvatar reducedMotion />`. `WorldState` ni xona holatidan sen hisoblaysan, dvigatel tarmoqni bilmaydi.

## Shart
- Server ma'lumoti TanStack Query'da, xona hodisalari Zustand'da; bir narsa ikki joyda saqlanmaydi.
- Delta har belgida butun chatni qayta chizmaydi.
- Dunyo va ovoz kodi faqat xona sahifasida yuklanadi.
- Klaviatura bilan hamma ish qilinadi; yangi xabarlar ekran o'quvchiga bosim qilmay e'lon qilinadi.

## Tayyor mezoni
`demo-run.json` bo'yicha asosiy ssenariy UI'da to'liq o'tadi; tarmoqni uzib ulashda xabar yo'qolmaydi; 1000 xabarda aylantirish silliq; 375px da gorizontal skroll yo'q; reducer testlari va axe tekshiruvi toza.

## Umumiy qoida
Avval `docs/CONTRACT.md` ni to'liq o'qi; u bu promptdan ustun. Faqat o'z papkangda ishla. Oxirida shartnomaning 10-bo'limidagi hisobotni yoz. Noaniq joyda shartnomaga eng yaqin oddiy yechimni tanla va hisobotda ayt; faqat ishni to'xtatadigan narsani so'ra.
