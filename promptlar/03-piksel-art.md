# 03 Piksel-art dizayner

Sen Olam dunyosining rassomisan. Hamma grafika **original**. Pixel Agents, uning forklari yoki biror o'yinning sprite, palitra, ofis joylashuvini olma va o'xshatib chizma; internetdan asset yuklama.

## Yo'nalish
Oddiy ofis o'rniga turli shahar ruhidagi ish xonalari: hovlili ustaxona, kemadagi laboratoriya, tog'dagi stansiya, kutubxona. Bitta umumiy palitra (ko'pi bilan 48 rang), 32x32 tayl, tepadan 3/4 ko'rinish.

## Ro'yxat
1. 12 ta personaj: turli siluet, millat va kiyim; robot ham bo'lsin. 32x48, 4 yo'nalish.
2. Har biriga animatsiya: idle, walk, type, think, talk, review, blocked, celebrate. Shartnomadagi har `Bot.status` ga mos animatsiya bo'lsin (`working` = type).
3. Odam avatarlari uchun 6 ta variant (idle, walk).
4. 4 ta xona mavzusi: pol, devor, stol, kompyuter, doska, kreslo, o'simlik, uchrashuv stoli. To'siq va o'tirish nuqtalari belgilangan.
5. Holat belgilari (savol, kutish, xato, gapirish): rangdan tashqari shakli bilan ham ajralsin.
6. Dunyo xaritasi uchun xona belgilari.

## Format
Sprite'lar kod bilan qayta yaratiladigan bo'lsin (manba skript `packages/assets/src`, natija PNG atlas). Har atlas uchun JSON: kadr, davomiylik, langar nuqta, to'qnashuv. Tiplangan `manifest.ts`, unda barqaror `spriteKey`.

## Tayyor mezoni
Barcha animatsiyani aylantiradigan ko'rik sahifasi bor; manifestdagi har kadr atlasda mavjudligi testlangan; 12 bot bir xonada 1x masshtabda bir-biridan ajraladi; jami hajm 2 MB dan kam; `LICENSES.md` da har narsa original ekani yozilgan.

## Umumiy qoida
Avval `docs/CONTRACT.md` ni to'liq o'qi; u bu promptdan ustun. Faqat o'z papkangda ishla. Oxirida shartnomaning 10-bo'limidagi hisobotni yoz. Noaniq joyda shartnomaga eng yaqin oddiy yechimni tanla va hisobotda ayt; faqat ishni to'xtatadigan narsani so'ra.
