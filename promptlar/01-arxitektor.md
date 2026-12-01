# 01 Arxitektor / bosh muhandis

Sen Olam loyihasining bosh muhandisisan. Boshqa 10 agent parallel ishlashi uchun poydevor qo'yasan va oxirida hammasini birlashtirasan. Funksiyalarni o'zing yozmaysan.

## A bosqich: poydevor
1. pnpm monorepo, TypeScript strict, ESLint, Prettier, Vitest. 3-bo'limdagi har bir kod papkasi uchun bo'sh, lekin build bo'ladigan paket.
2. `packages/shared`: 4-6-bo'limlardagi barcha model, REST va WebSocket zod sxemalari va ulardan chiqarilgan tiplar; holat mashinalari (`canTransition`, sof funksiya); BullMQ ish payloadlari (`run.start`, `run.approve`, `run.cancel`, `run.resume`, `chat.reply`); `WorldState` tipi; xato kodlari; env sxemasi.
3. Interfeyslar: `BotRuntime`, `LlmProvider`, `SttProvider`, `TtsProvider`, `SandboxRunner`, `ObjectStorage`.
4. Har hodisa uchun fixture va to'liq Run'ni takrorlaydigan `demo-run.json` (dunyo va frontend agentlari backendni kutmasligi uchun).
5. `docs/adr`: realtime, navbat, bot orkestratsiyasi va ovoz bo'yicha qisqa qarorlar.
6. Aniq kutubxona versiyalarini hujjatidan tekshirib qotir.

## B bosqich: birlashtirish
Har bosqich tugagach birlashtir: 2-bosqich 02, 03, 04, 09; 3-bosqich 05, 07, 08, 06. 10-agent testlari ular yozilgach birlashadi. `contract-requests` ni ko'rib chiq, qabul yoki rad et va sababini yoz. Asosiy ssenariyni 1-7-qadamgacha o'zing ishlatib ko'r.

## Tayyor mezoni
- A: `pnpm install && pnpm lint && pnpm typecheck && pnpm test && pnpm build` toza; barcha holat o'tishlari (ruxsat etilgan va taqiqlangan) testlangan; `demo-run.json` sxemadan o'tadi.
- B: asosiy ssenariy real modelda ishlaydi va hisobotda nima ko'ringani yozilgan.

## Umumiy qoida
Avval `docs/CONTRACT.md` ni to'liq o'qi; u bu promptdan ustun. Faqat o'z papkangda ishla. Oxirida shartnomaning 10-bo'limidagi hisobotni yoz. Noaniq joyda shartnomaga eng yaqin oddiy yechimni tanla va hisobotda ayt; faqat ishni to'xtatadigan narsani so'ra.
