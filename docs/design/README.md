# AgentLounge dizayni

- [flows.md](flows.md): oqimlar va ekran holatlari
- [components.md](components.md): komponent spetsifikatsiyasi
- [motion.md](motion.md): harakat qoidalari
- `i18n/{uz,en,ru}.json`: matnlar (`demo.*` kalitlari faqat maket uchun, mahsulotga ko'chirilmaydi)
- `mockups/`: HTML maketlar; `../../packages/tokens`: tokenlar

## Yo'nalish

Kunduzgi ustaxona: sokin, yashil-kulrang yuzalar, bitta to'q yashil urg'u, qizil faqat "To'xtat" va xatoga. Piksel uslub dunyoda; chat va boshqaruv tizim shriftida. Dunyodagi bloklar vaqtinchalik, spritelarni 03 chizadi.

## Ko'rish

Brauzerda `mockups/viewer.html` ni oching: har ekran 1280px va 375px yonma-yon. Har ekran bitta moslashuvchan HTML, desktop va mobil uchun alohida fayl yo'q. O'ng chetdagi "mockup" menyusi qadam, holat, til, mavzuni almashtiradi (mahsulot qismi emas).

## Tekshirish

```
node packages/tokens/scripts/build-css.mjs --check
node packages/tokens/scripts/contrast.mjs
cd docs/design/mockups && node build.mjs && node check.mjs [skrinshot-papkasi]
```

Matn o'zgarsa `node build.mjs` qayta ishlatiladi. `check.mjs` uchun Node 22 va Google Chrome kerak (`CHROME` o'zgaruvchisi bilan boshqa yo'l beriladi).
