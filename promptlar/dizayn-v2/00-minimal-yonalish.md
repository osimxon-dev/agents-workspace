# Dizayn v2: minimal ofis (hamma agent avval shuni o'qiydi)

Egasining qarori: hozirgi dizayn murakkab va "AI slop"ga o'xshaydi. Yangi dizayn: **chapda chat, o'ngda piksel ofis**, boshqa deyarli hech narsa.
Dizayn masalalarida bu fayl `docs/design` va eski promptlardan ustun. Mahsulot qoidalari (`docs/CONTRACT.md`) o'zgarmaydi.

## Joylashuv (> 900px)
```
┌─────────────────────────────────────────────────────────────┐
│ Kofexona burchagi                           [■ To'xtat]  [⋯] │
├──────────────────────┬──────────────────────────────────────┤
│ 4 bot · 2 ishlayapti ▾│                                      │
│                      │          PIKSEL OFIS                  │
│ Siz: Landing kerak   │      🧍Oqil      🧍Navo  (…)          │
│                      │      ▭▭▭        ▭▭▭                  │
│ Oqil: Reja           │                                      │
│  1 Matn      Navo ✓  │      🧍Usta ⌨    🧍Sinchi             │
│  2 HTML      Usta …  │      ▭▭▭        ▭▭▭                  │
│  3 Tekshiruv Sinchi  │                                      │
│  [Tasdiqlash]        │                                      │
│                      │                                      │
│ [Xabar yozing…] 🎤 ↑ │                                      │
└──────────────────────┴──────────────────────────────────────┘
        380–420px                  qolgan hamma joy
```
Chizmadagi emoji faqat joyni ko'rsatadi; mahsulotda emoji yo'q.

≤ 900px: ikki tab, **Chat** va **Ofis**. "To'xtat" ikkala tabda ko'rinadi.

## Nima olib tashlanadi va qayerga ko'chadi
| Hozir | Yangi joyi |
|---|---|
| Jamoa ro'yxati | Personaj ustidagi holat pufagi + chat tepasida yig'iq "4 bot · 2 ishlayapti" qatori |
| Vazifalar ustuni | Chatdagi reja kartasi; u yagona doska, holatlar shu yerda yangilanadi |
| Natijalar paneli | `result` xabaridagi fayl tugmalari; barcha fayllar `⋯` menyusida |
| Byudjet chizig'i | Faqat 80% dan oshganda yoki tugaganda bitta qator; aniq sarf `⋯` da |
| "Sizdan kerak" | Faqat haqiqatan biror narsa kerak bo'lganda |
| Ikki martadan Taklif va Sozlamalar | `⋯` menyusi, bir marta |
| Tasdiq rejimi tanlagichi, Yangi bot | `⋯` menyusi |
| Ovoz paneli | Yozish maydonidagi mikrofon; ulanganda bitta ingichka qator; gapirayotgan personajda halqa |
| To'xtat (doim) | Faqat faol yoki pauzadagi ish bor paytda |
| Xabar/Buyruq tanlagichi | Quyidagi taklif |

**Xabar va buyruq (shartnoma §7 ma'nosi o'zgarmaydi):** faol ish yo'q bo'lsa asosiy tugma "Ishni boshlash" (`command`), yonida kichik "faqat xabar" yo'li. Faol ish paytida standart oddiy xabar; ikkinchi buyruqni navbatga qo'yish yo'li qoladi. Bu taklif: 02 maketda ko'rsatadi, egasi tasdiqlaydi.

## O'lchanadigan qoidalar
- Sarlavhada xona nomi va ko'pi bilan 3 boshqaruv: orqaga, To'xtat, menyu.
- Ko'pi bilan 4 xil matn o'lchami, 1 ta urg'u rangi; qizil faqat To'xtat va xatoga.
- Karta ichida karta yo'q. Chatda ramkali yagona narsa: reja kartasi.
- Xabarlarda fon va rangli chap chiziq yo'q; tur kichik matn yorlig'i bilan ajraladi.
- Bitta holat bir joyda bir marta aytiladi (nuqta + yorliq + pill birga emas).
- Bo'sh bo'limga sarlavha va tushuntirish matni qo'yilmaydi.
- Gradient, soya bilan bezash, emoji, yaltirash yo'q.

## Saqlanadigan narsalar
- Qulaylik (§9): klaviatura, AA kontrast, `reducedMotion`, va **ofisdagi har ma'lumot canvas'siz ham mavjud**. Shuning uchun "4 bot · 2 ishlayapti" qatori olib tashlanmaydi: ochilganda har botning ismi va holati matnda chiqadi.
- Animatsiya faqat haqiqiy `bot.status` dan.
- uz/en/ru, mobil, xato/oflayn/bo'sh holatlar, "Ovoz saqlanmaydi" xabari (mikrofon birinchi yoqilganda).

## Pixel Agents haqida
Faqat g'oya olinadi: ofis asosiy ekran, holat personajning o'zida, boshqaruv juda kam. Uning spritelari, mebeli va joylashuvi ko'chirilmaydi (shartnoma §1). Hamma grafika original.
