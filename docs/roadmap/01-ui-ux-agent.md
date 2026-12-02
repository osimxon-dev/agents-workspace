# 1-agent: UI/UX (ofis, chat, terminal, ekranlar)

Avval `docs/roadmap/00-interfeys.md` va `docs/ROADMAP.md` ni o'qi, keyin dizayn: `docs/design` va `promptlar/dizayn-v2/00-minimal-yonalish.md` (minimal, qora, kam tugma). Eski maket (`docs/design/mockups`) ko'rinish namunasi, kod emas.
Egalik: `apps/desktop/src/renderer`, `packages/tokens`, `packages/world`, `packages/assets`, `docs/design`. Branch: `agent/ui-<mavzu>`.
Backend tayyor bo'lishini kutma: `packages/shared/fixtures/agents-demo.json` bo'yicha ishla. U hali bo'lmasa, 00 dagi shakldan o'zing vaqtincha fixture yoz: `apps/desktop/src/renderer/fixtures/` ga (`packages/shared` seniki emas) va Runtime'ga `docs/contract-requests/` orqali xabar qoldir.
**To'xta:** 1-3 bosqichlardan (ofis, terminal paneli, ishchi qo'shish) keyin spike natijasini va Runtime'ning `agents.ts` ini kut. 4-8 bosqichlar interfeysga tayanadi, u o'zgarsa qayta ishlashga to'g'ri keladi.

## Asosiy talab
**Bitta umumiy ofis:** hamma agent bitta canvas'da, bitta oynada. Ofis oynaning asosiy qismini egallaydi, pastda yoki yonda bo'sh qora joy qolmaydi. Terminal tanlangan agent uchun yig'iladigan panel, har agent uchun alohida oyna emas. Spike oynasi (kichik bitta personaj) namuna emas.

## Bosqichlar
1. **A+B: ofis.** Chap tomonda chat, o'ngda piksel ofis. `AgentSession` holatlaridan personajlar: paydo bo'lish, ketish, 10 holat, pufaklar. Harakat faqat hodisadan. Yig'iq "N agent · M ishlayapti" qatori (ofis matn bilan ham mavjud bo'lishi shart).
2. **Terminal paneli:** agent tanlanganda xterm.js (agent bo'yicha), kirishni `terminal.input` ga uzatadi.
3. **Ishchi qo'shish oqimi:** papka tanlash → rol → personaj → "Qo'shish". Papkalar ro'yxati.
4. **C: tarix:** oldingi sessiyalar ro'yxati, "davom ettirish".
5. **D: guruh chati:** xabarlar, reja kartasi, vazifa holatlari, @mention, agent bo'yicha filtr.
6. **E: ruxsatlar markazi** (barcha so'rovlar bitta ro'yxatda, chatdan javob), **o'zgarishlar** (agent bo'yicha fayllar, diff, qaytarish), **to'qnashuv ogohlantirishi**, **limit/kontekst ko'rsatkichi**, **vaqt chizig'i**, **Doctor ekrani**, sozlamalar.
7. **E+: ofis muharriri va personaj yasash** (`packages/assets`, original grafika).
8. Qulaylik, uz/en/ru, kichik oyna (≤900px tablar), klaviatura yorliqlari.

## Qoidalar
- Minimal: sarlavhada ko'pi bilan 3 boshqaruv, 1 urg'u rangi, ichma-ich kartalar yo'q.
- Renderer'da Node yo'q; faqat `preload` API.
- Grafika original; Pixel Agents fayllari ko'chirilmaydi.
- Har bosqich oxirida 1440px va ≤900px skrinshot va `pnpm typecheck && pnpm test && pnpm build` natijasi hisobotda.

## Tayyor mezoni (bosqich bo'yicha)
Fixture o'ynaganda: 6 agent **bitta ofisda** bir vaqtda, oyna 1440×900 va ≤900px da butun balandlik ishlatilgan (bo'sh joy yo'q) to'g'ri holatda; "typing → idle" almashishi 500 ms ichida chizilgan; canvas o'chirilganda ham agentlar ro'yxati matnda ko'rinadi; har yangi ekran uch tilda; reducer va holat-harakat mantig'i unit testda.
Hisobot: `docs/reports/ui-<bosqich>.md` (nima qilindi, qanday tekshirildi, nima qilinmadi).
