# 1-agent: UI/UX (bitta ofis, chat, terminal paneli, ekranlar)

Avval `docs/roadmap/00-yagona-reja.md` ni o'qi (u `docs/CONTRACT.md` dan ustun), keyin dizayn: `docs/design/README.md` va `docs/design`. Eski maket (`docs/design/mockups`) ko'rinish namunasi, kod emas.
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

## Art bosqichi: bepul tashqi to'plamlar bilan prototip (2026-12-02 qarori)

Egasi chizilgan ofis va personajlarni "zerikarli, g'alati" deb topdi. Qaror: **tayyor ochiq to'plamlar** bilan prototip yig'iladi. Pixel Agents grafikasi ko'chirilmaydi.

**Manba (lokal, git'da emas):** `packages/assets/prototype/` (kerak bo'lsa `SOURCES.txt` ga qara)

| Papka/fayl                     | Nima                                                                           | Litsenziya                                                                                                                 |
| ------------------------------ | ------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| `office-tilemap.png`           | yuqoridan ko'rinishli jihozlar (stol, kompyuter, o'simlik, kitob, doska)       | CC0 (OpenGameArt sahifasida)                                                                                               |
| `metrocity-1/`, `metrocity-2/` | personaj konstruktori: tana (6 teri rangi), soch, kiyim, forma; kadrlar ~32×32 | **arxivda litsenziya fayli yo'q**; muallif sahifa izohida "tijoratda mumkin, nom ko'rsatish shart emas lekin yaxshi" degan |
| `offie-space-tileset.png`      | yon ko'rinish                                                                  | ishlatma                                                                                                                   |

**Vazifa:**

1. Har agent uchun personajni qatlamlardan yig' (tana + soch + kiyim/forma). Ko'rinish agent id bo'yicha **bir xil** saqlansin va agentlar bir-biridan farq qilsin (siluet, kiyim, soch).
2. Ofisni zonalar bilan qayta yig': ish stollari, vazifalar doskasi, o'simlik, kitob javoni, yig'ilish joyi. Simmetrik qatorlar yo'q.
3. Stolda yozish (typing), o'qish (reading) va idle kadrlarini `AgentSession.status` ga ulash. Harakat faqat haqiqiy hodisadan.
4. Rasmlarni **git'ga qo'shma**. Yo'l kodda sozlanadigan bo'lsin; fayl yo'q bo'lsa oddiy rangli bloklarga qaytsin (ilova baribir ishlasin).
5. Har iteratsiyada 1440×900 skrinshot ol, o'zing tanqid qil va kamida 3 marta yaxshila. Hisobotda nima ishlamayotganini ham yoz.

**Chiqarishdan oldin (agent qilmaydi, egasi qiladi):** MetroCity litsenziyasini muallifdan yoki rasmiy sahifadan tasdiqlash; tasdiqlanmasa original yoki litsenziyasi aniq to'plamga almashtirish. Yakuniy ko'rinish uchun pullik to'plam (masalan LimeZu Modern Office, qayta tarqatish taqiqlangan: rasmlar ochiq repo'ga qo'shilmaydi) ko'rib chiqiladi.

## Qoidalar

Sarlavhada xona nomi va ko'pi bilan 3 boshqaruv; 1 urg'u rangi; ichma-ich karta yo'q; renderer'da Node yo'q; grafika original **yoki litsenziyasi tasdiqlangan tashqi to'plam** (yuqoridagi jadval); sinalmagan narsani "tayyor" dema. `git add -A` yo'q.

## Tayyor mezoni

Fixture o'ynaganda 6 agent bitta ofisda to'g'ri holatda; holat o'zgarishi 500 ms ichida chizilgan; 1440×900 va ≤900px da butun balandlik to'lgan (skrinshot); canvas o'chirilganda ham agentlar ro'yxati matnda; yangi ekranlar uch tilda; holat→harakat mantig'i unit testda; `pnpm typecheck && pnpm test && pnpm build` o'tadi.
Hisobot: `docs/reports/ui-<bosqich>.md`.
