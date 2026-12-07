# UI hisobot: ofis va personajlarni qayta chizish

Barcha grafika kodda chiziladi (`packages/world/src`), 32 rangli palitra (`palette.ts`), bitta yorug'lik (yuqori chap deraza). Litsenziya: `LICENSES.md` (tashqi grafika yo'q).

## Nima bor

- **Personajlar** (`people.ts`, `desk.ts`): 8 xil siluet (soch: short/long/bun/curly/pony/crop; beret, qalpoq, beanie; ko'zoynak; kiyim ranglari). Rol belgisi: koordinator — doska ko'rsatkichi, frontend/backend — kapyushon + naushnik, tekshiruvchi/testlar — lupa. Bosh ~8px, bo'y ~24px (3 bosh). Yurish: 4 yo'nalish, 4 kadr, eshikdan chiziqli yo'l (yo'lak → qator yo'lagi → o'rindiq).
- **Holatlar:** typing/running — yon tomondan o'tirib yozadi (qo'l almashadi); reading — boshi egiladi, ekranda matn aylanadi; ruxsat kutish — qo'l ko'tarib silkitadi; savol/o'ylash — iyagiga qo'l; idle — nafas oladi, ~9 s da cho'ziladi; xato — boshi egiladi, ekranda qizil X.
- **Monitor** holatga qarab: kod qatorlari, terminal, matn sahifasi, nuqtalar, ruxsat oynasi, qora/kutish.
- **Xona:** nosimmetrik. Taxta pol (tekstura), gilam, devorda 2 deraza (iliq yorug'lik dog'i polda), 2 kitob javoni, 2 plakat, vazifalar doskasi (haqiqiy `task.updated` vazifalari rangli yopishqoq qog'oz: yangi/olingan/ishlayapti/tekshiruv/tayyor/xato/bloklangan), yig'ilish stoli, kofe burchagi (bug'), 2 divan + torsher, stol lampasi, krujka, daftar, o'simlik, eshik gilami.
- Layout: butun canvas pol bilan to'ladi; katta oynada 2×2 stol bloki, tor oynada ham sig'adi (≥2 qator).

## Iteratsiyalar (1440×900, `docs/reports/ui-assets/redraw-iter1..4.png`)

1. Birinchi to'liq chizish: tuzilma ishladi, lekin pol shovqinli, sariq nuqtalar "oltin sepilgan"ga o'xshadi, pastda katta bo'sh pol.
2. Pol tinchlashtirildi, devor 40px, rug va javon moslashtirildi. Kanvas ~1040px bo'lgani uchun masshtab k=4 dan oshmasligi aniqlandi; qatorlar orasi cho'zilib bo'sh joy qoldi.
3. Pastga lounge zonasi (divan, torsher, kofe burchagi), sariq nuqtalar olib tashlandi.
4. Lounge pastga langar, qatorlar kengaytirildi, pol yorug'lashtirildi, divanlar teal. Natija: `ui-1440x900.png`, `ui-800x900.png`.

## Tekshiruv

`pnpm typecheck && pnpm test && pnpm build` — o'tdi (world 17 test: layout simmetriyasi, to'liq qoplash, yo'l, sahna).

## Nima qilinmadi / sinalmagan

- Animatsiyalar (yurish, cho'zilish, qo'l silkitish, ekran aylanishi) kodda bor, lekin skrinshotlar `?still` (statik) rejimida; jonli harakat ko'z bilan ko'rilmadi, faqat tuzilish tekshirildi.
- 4 yo'nalishli yurish kodda bor, lekin skrinshotda yurayotgan personaj tushmagan (hammasi o'tirgan holda olindi).
- Palitra 32 ta kalit bilan cheklangan, lekin avtomatik "32 dan oshmaydi" testi yo'q; dither bilan hosil qilingan oraliq ranglar yo'q.
- 12+ agentda qatorlar ko'payganda lounge yo'qoladi (joy yetmaydi); sinalmagan.
- Haqiqiy Electron'da ishga tushirilmadi.

## Qayta mavzu: suv ostidagi stansiya

Ofis "neobichniy" qilindi: po'lat pol, illyuminatorlar (baliq, pufakchalar), probirka javonlari, mercha, meduza-lampa, xavf chiziqlari. Palitra kalitlari va 32 rang soni o'zgarmadi. Skrinshot: `ui-assets/ui-1440x900.png`. Jonli animatsiya ko'rilmadi (statik skrinshot).
