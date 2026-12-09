# Dizayn, ikkinchi o'tish (design-pass2)

Branch `agent/design-pass2`. Egasi: "dizayn zerikarli, qiziqarliroq va interaktiv bo'lsin". Hammasi original, kod bilan chizilgan (rasm fayli yo'q), palitra: amber `#e8b454` va iliq to'q fon. `main`, `preload`, `packages/shared`, `sound.ts`, `docs/STATUS.md` ga tegilmadi.

## 1. Avval nima "zerikarli" edi (`design-before-*.png`)

- Fon sof qora (`#000`), hamma narsa bir tekis: sirt, kartochka, dialog bir-biridan ajralmaydi.
- Tugmalar tekis kontur; ustiga borganda deyarli o'zgarmaydi, asosiy tugma ustida esa kulrang bo'lib qolardi.
- Ishchilar ro'yxati oddiy matn: holat faqat so'z, belgi yo'q.
- Bo'sh holatlar (agent yo'q, xabar yo'q, tarix bo'sh) bitta kulrang jumla.
- Yorliqlar va dialoglar sakrab almashadi; yangi xabar jimgina paydo bo'ladi.
- Ofis bo'sh bo'lganda hech narsa aytilmaydi; ofisda jonli narsa kam edi (mushuk yo'q).

## 2. Nima o'zgardi

**Uslub (faqat CSS + kichik renderer o'zgarishlari)**

- `packages/tokens`: qorong'i mavzu iliq tusga o'tdi (`bg #15110d`, sirt `#1c1711`, matn `#f5ede0`, chegara `#3b3125`...). Holat ranglari: ishlayapti amber, kutyapti pushti, dam oladi ko'k-kulrang. Ochiq mavzu o'zgarmadi.
- Yangi `styles/polish.css`: bitta radius (6px), qattiq "piksel" soyalar (blur o'rniga), amber yorug'lik, ism oldida piksel belgi, yorliq tagida amber chiziq, dialog/menyu soyasi, chat xabarlari alohida tekis pufak (foydalanuvchiniki amber), bo'sh holat ramkasi.
- Yangi `styles/motion.css`: tugma ustiga borganda 1px ko'tarilish va amber yorug'lik, bosganda cho'kish; qator ustida o'ngga 3px siljish; yorliq almashganda panel pastdan chiqadi; dialog "chiqib keladi" (kichik oshib ketib joyiga o'tiradi); menyu ochilishi; yangi xabar siljib kiradi; holat belgilari (ishlayapti miltillaydi, kutyapti sakraydi, xato titraydi).

**Interaktiv tafsilotlar**

- **Holat belgilari** (`agents/statusBadge.ts`): 5x5 piksel ikonka + so'z: ▶ ishlayapti, ❚❚ kutyapti, Z dam oladi, ! xato, ● ishga tushmoqda. Rang yolg'iz belgi emas, so'z ham bor.
- **Bo'sh holatlar** (`utils/pixelArt.ts`, `arts.ts`, `emptyState.ts`): piksel-art (bo'sh stol, suhbat pufagi, uxlayotgan mushuk) + matn: ro'yxat, chat, tarix va ofis ustidagi yangi yozuv `office.empty` (uz/en/ru).
- **Yangi xabar animatsiyasi** (`arrivedIds` in `chatModel.ts`): faqat yangi kelganlar animatsiya qiladi; birinchi yuklash va til almashtirish animatsiya qilmaydi.
- **Ofis mushugi** (`packages/world/src/cat.ts`, `catDraw.ts`): koridorda tasodifiy yuradi (injeksiyalangan `rng`), o'tirib dam oladi. Bosilsa joyida sakraydi va ♥ chiqadi. Odam 14 px dan yaqin kelsa, to'xtaydi yoki eng xavfsiz nuqtaga sakrab o'tadi (odamga qarab yurmaydi). Pastki chiziq: odam ustidan sakrab o'tadigan paytda havoda bo'ladi.
- `?empty` demo parametri (`demoBridge.ts`, 200 qatorda qoldi): bo'sh holat skrinshotlari uchun.

**`prefers-reduced-motion`**: mavjud `responsive.css` qoidasi hamma animatsiya/o'tishni o'chiradi (shu fayl `motion.css` dan keyin ham amal qiladi, `!important`). Mushuk yurmaydi va sakramaydi (faqat ♥ chiqadi; odam yaqinlashsa joyini almashtiradi). Kontrast: `packages/tokens` `check`: dark 68 juft, eng past 7.24; light 68 juft, eng past 5.02, hammasi AA.

## 3. Tekshiruv

| Buyruq                           | Natija                                                                                                     |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `pnpm install --frozen-lockfile` | OK                                                                                                         |
| `pnpm lint`                      | OK (0 ogohlantirish)                                                                                       |
| `pnpm format:check`              | OK                                                                                                         |
| `pnpm typecheck`                 | OK                                                                                                         |
| `pnpm test`                      | shared 125, tokens 5, world 111 (+ cat), desktop 579 (2 skipped, + `renderer-design-pass2`): hammasi o'tdi |
| `pnpm build`                     | OK                                                                                                         |
| `pnpm knip`                      | OK                                                                                                         |
| tokens `check` (kontrast)        | AA, eng past 5.02                                                                                          |

Yangi testlar: `world/test/cat.test.ts` (yo'l maydon ichida, bir xil urug' = bir xil yo'l, tezlik chegarasi, bosganda sakrash va yurak, reduced motion, 60 px/s tezlikda yuguruvchi ishchi bilan masofa > 6 px), `renderer-design-pass2.test.ts` (piksel soya, rasm to'rtburchakligi, holat -> belgi xaritasi, `arrivedIds`). `renderer-structure` ga `polish` va `motion` qo'shildi; hamma fayl 200 qatordan kam. i18n uz/en/ru parity testi o'tdi.

## 4. Skrinshotlar (demo rejim, yig'ilgan renderer, headless Chrome, `reducedMotion`)

Oldin: `design-before-*.png`. Keyin (1440x900 va 375px):
`design-after-office.png` (ofis, mushuk o'ng tomonda), `design-after-chat-plain.png` (chat/ro'yxat, holat belgilari), `design-after-add.png` (ishchi qo'shish), `design-after-empty.png` (bo'sh ofis, ro'yxat, chat), `design-after-history.png`, `design-after-history-empty.png`, `design-after-limit.png` (`?limit=low`), `design-after-settings.png`, `design-after-welcome.png`, `design-after-mobile.png`, `design-after-mobile-chat.png` (375px).

## 5. Nima sinalmadi / qoldi

- **Animatsiyalar harakatda ko'rilmadi**: skrinshotlar `reducedMotion` bilan, ya'ni animatsiyasiz. Dialog chiqishi, xabar siljishi, holat belgisi miltillashi va mushukning yurishi/sakrashi faqat kod va unit testlar bilan tekshirildi, jonli brauzerda ko'zdan kechirilmadi.
- Mushukning yo'li birlashtirilgan odam ro'yxatiga tayanadi (yurayotganlar). Stolda o'tirganlar koridorda emas deb hisoblanadi.
- Mushuk faqat koridorda yuradi, xonalarga kirmaydi.
- Haqiqiy `claude` ishga tushirilmadi (faqat demo). Ochiq mavzu va macOS/Windows sinalmadi. Ochiq mavzuda yangi qoidalar (soya, pufak) ko'zdan kechirilmadi.
- Ofis kanvasidagi odamlarning o'zi (sprite) o'zgartirilmadi.

## CI tuzatishi (e2e: welcome va guests)

PR #74 da e2e'da 3 test yiqildi: `welcome.spec` ikkita ("Later" va Escape: `agentlounge.welcomed` o'rniga `null`) va `guests.spec` (`#welcome` dialogi bosishni to'sib qo'ydi). Sabab bitta: "ko'rildi" bayrog'i faqat `close` hodisasida yozilardi, u esa dialog yopilgandan keyin asinxron keladi. Test (yoki sahifani qayta yuklash) shundan oldin o'qisa, bayroq yo'q va welcome qayta ochiladi. Tuzatish `dialogs/welcome.ts`: bayroq yopish bilan bir tickda yoziladi (`closeSeen`, Escape uchun `cancel`); `close` tinglovchisi zaxira sifatida qoldi. Mahalliy: `welcome`, `guests`, `legacy` spec'lari 3 marta ketma-ket 6/6 o'tdi.
