# Grafika va litsenziyalar

Ofis, personajlar, mebel va pufaklar **original**: `packages/world/src/{palette,people,desk,room,draw}.ts` da 32 rangli palitra bilan to'g'ridan-to'g'ri to'rtburchaklar (`fillRect`) orqali kodda chiziladi. Tashqi rasm, sprite varaq yoki shrift fayli ishlatilmagan.

- Pixel Agents grafikasi (PNG, joylashuv, mebel) ko'chirilmagan.
- Boshqa ochiq grafik to'plamlar ishlatilmagan.

## Ixtiyoriy prototip rasmlar (repoda va rasmiy build'da yo'q)

`apps/desktop/electron.vite.config.ts` dagi `protoAssets` plagini ishlab chiqish paytida tashqi prototip rasmlarni (MetroCity personaj qatlamlari, `office-tilemap.png`) yuklay oladi. Ular faqat `packages/assets/prototype/` yoki `$AGENTLOUNGE_PROTO_DIR` papkasida bo'lsa ishlatiladi; bo'lmasa renderer kodda chizilgan grafikani ko'rsatadi.

- Bu rasmlarning litsenziyasi tasdiqlanmagan: ular repoga commit qilinmaydi (`packages/assets/prototype/` `.gitignore` da) va rasmiy relizga kirmaydi.
- Relizni CI yig'adi, u yerda bu papka yo'q. Qo'lda build qilsangiz va papka mavjud bo'lsa, `closeBundle` rasmlarni `out/renderer/proto/` ga ko'chiradi; bunday build'ni tarqatmang.
- Tashqi art to'plamini rasmiy qo'shish alohida qaror (E2) va bu faylni yangilashni talab qiladi.

Dasturiy bog'liqliklar (grafika emas): `@xterm/xterm`, `@xterm/addon-fit` — MIT.

CLI (`apps/cli`, npm paketi `agentlounge`): yangi bog'liqlik yo'q. Faqat Node ichki modullari (`node:util`, `node:http` va boshqalar) va global `fetch` ishlatiladi; paket MIT. Dev bog'liqliklari (`typescript`, `vitest`, `@types/node`) workspace'dagilar bilan bir xil va nashr qilinadigan paketga kirmaydi.
