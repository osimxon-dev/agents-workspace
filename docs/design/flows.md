# Oqimlar

Ekran har doim uch savolga javob beradi:

| Savol              | Qayerda                                                                                                           |
| ------------------ | ----------------------------------------------------------------------------------------------------------------- |
| Kim nima qilyapti? | Jamoa ro'yxati va dunyo (bitta holatdan chiziladi), run holati yorlig'i                                           |
| Mendan nima kerak? | Yozish maydoni ustidagi "Sizdan kerak" qatori, byudjet banneri (mobilda hech narsa kerak bo'lmasa qator yashirin) |
| Natija qayerda?    | "Natijalar" paneli (mobilda tab) va chatdagi `result` xabari                                                      |

## Asosiy ssenariy

Maketda boshlanish nuqtasi: `mockups/index.html`.

| #   | Ssenariy qadami                                          | Maket                                                      | O'tish                                                                             |
| --- | -------------------------------------------------------- | ---------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| 1   | Aziza kiradi, xona ochadi, 4 botli jamoani tanlaydi      | `auth.html`                                                | Kirish → nom va ko'rinish → jamoa → birinchi buyruq                                |
| 2   | Buyruq yozadi yoki aytadi                                | `room.html?step=new`                                       | "Ishni boshlash"; mikrofon tugmasi matnni maydonga qo'yadi, yuborishni odam bosadi |
| 3   | Koordinator rejani tashlaydi                             | `step=planning` → `approval`                               | avtomatik                                                                          |
| 4   | Botlar vazifa oladi, Aziza tasdiqlaydi yoki o'zgartiradi | `step=approval`                                            | egasini almashtirish, o'chirish, qaytarish, "Tasdiqlab boshlash"                   |
| 5   | Botlar ishlaydi va gaplashadi                            | `step=running`, `reviewing`                                | "mockup" menyusidan                                                                |
| 6   | Tekshiruv kamchilik qaytaradi                            | `step=review`                                              | urinish 2/3                                                                        |
| 7   | Natija va fayllar; istalgan payt "To'xtat"               | `step=summarizing` → `done` → `artifact.html`; `cancelled` | fayl tugmasi; "To'xtat"                                                            |

1-4 va 7 qadamlar tugma bosib o'tiladi. 5 → 6 → natija o'tishi haqiqiy mahsulotda hodisalar bilan suriladi; maketda "mockup" menyusidagi `step` almashtiradi.

## Birinchi buyruqqacha 60 soniya

Uch qadamli sozlash, har birida tayyor standart qiymat: xona nomi, "Faqat men", landing jamoasi, namunaviy buyruq. API kalit so'ralmaydi (demo limit); kalit sozlamalarda qo'shiladi. 60 soniya haqiqiy odam bilan o'lchanmagan.

## Boshqa oqimlar

- **Taklif:** xonada "Taklif qilish" → havola → `auth.html?invite=1` → sozlash o'tkazib yuboriladi → xona.
- **Ommaviy xona (begona):** `world.html?scope=public` → `state=readonly`: yozish maydoni, "To'xtat", ovoz, taklif ko'rinmaydi.
- **Ikkinchi buyruq:** faol run paytida buyruq yuborilsa "1 ta buyruq navbatda" yorlig'i chiqadi.
- **Avto rejim:** `approvalMode=auto` bo'lsa tasdiq qadami yo'q; reja yig'ilgan holda chiqadi.
- **Byudjet:** `paused` → banner, "100 000 token qo'shish" → oldingi holat. "To'xtat" ishlayveradi.
- **Xato:** vazifa 3 urinishdan keyin `failed`, bog'liq vazifa `blocked`, "Sizdan kerak" nima qilishni aytadi.
- **Bot:** xonada "Yangi bot" → `bot.html` → saqlash → xona.

## Ekran holatlari

Maketda `?state=` yoki "mockup" menyusi.

| Ekran             | empty | loading | error | offline | ruxsat yo'q               | byudjet | mic |
| ----------------- | ----- | ------- | ----- | ------- | ------------------------- | ------- | --- |
| Kirish sahifasi   | —     | ✓       | ✓     | ✓       | —                         | —       | —   |
| Kirish va sozlash | —     | ✓       | ✓     | ✓       | —                         | —       | —   |
| Xonalar           | ✓     | ✓       | ✓     | ✓       | —                         | —       | —   |
| Xona              | ✓     | ✓       | ✓     | ✓       | ✓ `forbidden`, `readonly` | ✓       | ✓   |
| Bot               | —     | ✓       | ✓     | ✓       | ✓                         | —       | —   |
| Artefakt          | ✓     | ✓       | ✓     | ✓       | ✓                         | —       | —   |
| Sozlamalar        | ✓     | ✓       | ✓     | ✓       | —                         | ✓       | ✓   |

`—`: bu ekranda holat yuzaga kelmaydi deb hisoblandi. Forma maydoni xatosi `auth.html` va `bot.html` da alohida ko'rsatilgan.
