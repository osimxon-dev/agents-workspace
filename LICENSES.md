# Grafika va litsenziyalar

Ofis, personajlar, mebel va pufaklar **original**: `packages/world/src/{palette,people,desk,room,draw}.ts` da 32 rangli palitra bilan to'g'ridan-to'g'ri to'rtburchaklar (`fillRect`) orqali kodda chiziladi. Tashqi rasm, sprite varaq yoki shrift fayli ishlatilmagan.

- Pixel Agents grafikasi (PNG, joylashuv, mebel) ko'chirilmagan.
- Boshqa ochiq grafik to'plamlar ishlatilmagan.

## Ixtiyoriy prototip rasmlar (repoda va rasmiy build'da yo'q)

`apps/desktop/electron.vite.config.ts` dagi `protoAssets` plagini ishlab chiqish paytida tashqi prototip rasmlarni (MetroCity personaj qatlamlari, `office-tilemap.png`) yuklay oladi. Ular faqat `packages/assets/prototype/` yoki `$TEAMHOUSE_PROTO_DIR` papkasida bo'lsa ishlatiladi; bo'lmasa renderer kodda chizilgan grafikani ko'rsatadi.

- Bu rasmlarning litsenziyasi tasdiqlanmagan: ular repoga commit qilinmaydi (`packages/assets/prototype/` `.gitignore` da) va rasmiy relizga kirmaydi.
- Relizni CI yig'adi, u yerda bu papka yo'q. Qo'lda build qilsangiz va papka mavjud bo'lsa, `closeBundle` rasmlarni `out/renderer/proto/` ga ko'chiradi; bunday build'ni tarqatmang.
- Tashqi art to'plamini rasmiy qo'shish alohida qaror (E2) va bu faylni yangilashni talab qiladi.

Dasturiy bog'liqliklar (grafika emas): `@xterm/xterm`, `@xterm/addon-fit` — MIT.

CLI (`apps/cli`, npm paketi `agentlounge`): yangi bog'liqlik yo'q. Faqat Node ichki modullari (`node:util`, `node:http` va boshqalar) va global `fetch` ishlatiladi; paket MIT. Dev bog'liqliklari (`typescript`, `vitest`, `@types/node`) workspace'dagilar bilan bir xil va nashr qilinadigan paketga kirmaydi.

## Ovozli kiritish (bosib turib gapirish)

Nutq aniqlash ilova ichida, internetsiz ishlaydi. Ovoz hech qayerga yuborilmaydi.

- **libvosk** (Alpha Cephei, Vosk API 0.3.45): Apache-2.0. Linux x64 kutubxonasi (`libvosk.so`) ilova bilan birga yetkaziladi (`apps/desktop/resources/vosk/`), repoda **yo'q**: `pnpm --filter @agentlounge/desktop fetch:libvosk` uni GitHub relizidan yuklaydi va qat'iy sha256 bilan tekshiradi. Kutubxonaga statik bog'langan uchinchi tomon komponentlarining (Kaldi, OpenFst va b.) bildirishnomalari tekshirilmagan: **[tekshirilmagan]**, relizdan oldin ko'riladi.
- **koffi** (npm, FFI): MIT. libvosk chaqirish uchun yagona yangi npm bog'liqlik. Platforma ikkiligi `@koromix/koffi-*` paketlarida (xuddi shu litsenziya).
- **Vosk modellari** `vosk-model-small-uz-0.22`, `vosk-model-small-ru-0.22`, `vosk-model-small-en-us-0.15`: Apache-2.0. Repoga **kirmaydi** va AppImage ichida **yo'q**: foydalanuvchi roziligi bilan birinchi ishlatishda `alphacephei.com` dan yuklanadi.
  - Litsenziya manbasi: https://alphacephei.com/vosk/models (model ro'yxati jadvalidagi "License" ustuni: uchala model uchun "Apache 2.0").
  - **Eslatma:** modellarning o'z `README` fayllarida litsenziya matni yo'q (faqat tavsif va xato foizi; en-us'da "Copyright 2020 Alpha Cephei Inc"). Litsenziya shu sahifaga tayanadi; egasi shu manbani qabul qildi (2026-12-09).
  - Sahifa nazorat yig'indisi bermaydi, shuning uchun sha256 qiymatlari bizniki (2026-12-09 da yuklangan fayllardan, `apps/desktop/src/main/voice/catalog.ts`).
- Ilova mikrofon belgisi va daraja chizig'ini kodda chizadi: yangi rasm, shrift yoki ovoz fayli qo'shilmagan.
  CLI (`apps/cli`, npm paketi `teamhouse`): yangi bog'liqlik yo'q. Faqat Node ichki modullari (`node:util`, `node:http` va boshqalar) va global `fetch` ishlatiladi; paket MIT. Dev bog'liqliklari (`typescript`, `vitest`, `@types/node`) workspace'dagilar bilan bir xil va nashr qilinadigan paketga kirmaydi.
