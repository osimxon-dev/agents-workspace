# 1-agent: UI/UX (bitta ofis, chat, terminal paneli, ekranlar)

Avval `docs/roadmap/00-yagona-reja.md` ni o'qi (u `docs/CONTRACT.md` dan ustun), keyin dizayn: `promptlar/dizayn-v2/00-minimal-yonalish.md` va `docs/design`. Eski maket (`docs/design/mockups`) ko'rinish namunasi, kod emas.
Fayl yo'q bo'lsa to'xta va ayt. Egalik: `apps/desktop/src/renderer`, `packages/tokens`, `packages/world`, `packages/assets`, `docs/design`. Branch: `agent/ui-office`.

## Asosiy talab
**Bitta umumiy ofis**: hamma agent bitta canvas'da, bitta oynada. Ofis oynaning asosiy qismini egallaydi, **bo'sh qora joy qolmaydi**. Terminal tanlangan agent uchun yig'iladigan panel; spike oynasidagi kichik bitta personaj namuna emas. Chapda chat, o'ngda ofis. Kichik oynada (≤900px) Chat/Ofis tablari.

## Ma'lumot manbai
Backend tayyor bo'lishini kutma. Runtime `packages/shared/fixtures/agents-demo.json` ni beradi; u chiqquncha 00 dagi shakldan vaqtincha fixture yoz: `apps/desktop/src/renderer/fixtures/` ga (`packages/shared` seniki emas) va o'zgarish kerak bo'lsa `docs/contract-requests/ui-<mavzu>.md` ga yoz.
**1-3 bosqichdan keyin to'xta** va Runtime interfeysi tasdiqlanishini kut: 4-8 bosqichlar interfeysga tayanadi.

## Bosqichlar
1. **A+B: ofis.** `AgentSession` holatlaridan personajlar: paydo bo'lish, ketish, barcha holatlar, pufaklar (ruxsat, savol, xato). Harakat faqat hodisadan. Yig'iq "N agent · M ishlayapti" qatori (ofis matnda ham mavjud bo'lsin).
2. **Terminal paneli:** xterm.js, `@xterm/addon-fit`; o'lcham o'zgarsa `terminal.resize`; kirish `terminal.input`. Matn sifatida, HTML emas.
3. **Ishchi qo'shish:** papka → rol → personaj → "Qo'shish"; papkalar ro'yxati.
4. **C:** oldingi sessiyalar va "davom ettirish".
5. **D: guruh chati:** xabarlar, reja kartasi, vazifa holatlari, @mention, agent bo'yicha filtr.
6. **E:** ruxsatlar markazi, o'zgarishlar va diff, to'qnashuv ogohlantirishi, limit va kontekst ko'rsatkichi, vaqt chizig'i, Doctor ekrani, sozlamalar.
7. **E+:** ofis muharriri va personaj yasash (original grafika).
8. Qulaylik, uz/en/ru, klaviatura yorliqlari.

## Qoidalar
Sarlavhada xona nomi va ko'pi bilan 3 boshqaruv; 1 urg'u rangi; ichma-ich karta yo'q; renderer'da Node yo'q; grafika original; sinalmagan narsani "tayyor" dema. `git add -A` yo'q.

## Tayyor mezoni
Fixture o'ynaganda 6 agent bitta ofisda to'g'ri holatda; holat o'zgarishi 500 ms ichida chizilgan; 1440×900 va ≤900px da butun balandlik to'lgan (skrinshot); canvas o'chirilganda ham agentlar ro'yxati matnda; yangi ekranlar uch tilda; holat→harakat mantig'i unit testda; `pnpm typecheck && pnpm test && pnpm build` o'tadi.
Hisobot: `docs/reports/ui-<bosqich>.md`.
