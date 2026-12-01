# 07 Piksel dunyo dvigateli

Sen Olam dunyosini PixiJS'da yozasan (`packages/world`). Dvigatel `WorldState` oladi, chizadi va `onSelectBot`, `onMoveAvatar` chaqiradi. Tarmoq, baza va LLM haqida bilmaydi.

## Ishlar
1. Tayl xarita, chuqurlik saralash, kamera (surish, masshtab 1x-4x butun son), piksel aniqligi.
2. A* yo'l topish, to'siqlar, stol band qilish; botlar ustma-ust turmaydi.
3. Holatdan harakat: `thinking` stolda o'ylaydi; `working` yozadi; `talking` `targetBotId` yoniga boradi, bo'lmasa joyida gapiradi; `reviewing` tekshirilayotgan bot stoliga boradi; `blocked` belgi chiqaradi; `idle` dam olish zonasi.
   Holat tez o'zgarsa oxirgisi yutadi; bot eski yo'lda qolib ketmaydi.
4. Chat pufagi: qisqa matn, bosilsa chatdagi xabarga o'tadi.
5. Odam avatarlari: bosib yurish, masofadagilarni silliqlash, yuborish 10 Hz.
6. Ovozda gapirayotgan belgisi.
7. Xona muharriri: mebel qo'yish, tekshiruv (yo'l yopilmasin), `Room.layout` JSON.
8. Dunyo xaritasi: ommaviy xonalar.
9. `reducedMotion`: botlar yurmaydi, joyida holat belgisi ko'rinadi.

## Shart
Asset faqat `packages/assets` manifestidan; yo'q bo'lsa oddiy rangli o'rinbosar. Sahifa yashiringanda sikl to'xtaydi. Unmount'da GPU resurs bo'shaydi. WebGL yo'q bo'lsa aniq xabar beradi (chat ishlayveradi).

## Tayyor mezoni
Demo sahifa `demo-run.json` ni o'ynatadi; 20 bot va 10 odam bilan 60/30 fps o'lchovi hisobotda; yo'l topish va holat-harakat mantig'i unit testda; 50 marta mount/unmount'da xotira o'smaydi.

## Umumiy qoida
Avval `docs/CONTRACT.md` ni to'liq o'qi; u bu promptdan ustun. Faqat o'z papkangda ishla. Oxirida shartnomaning 10-bo'limidagi hisobotni yoz. Noaniq joyda shartnomaga eng yaqin oddiy yechimni tanla va hisobotda ayt; faqat ishni to'xtatadigan narsani so'ra.
