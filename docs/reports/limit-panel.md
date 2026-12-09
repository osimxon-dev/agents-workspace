# Limit paneli (UI)

## Nima qilindi

- Limit endi yuqori qatorda (`.bar`), Ofis/Chat/Terminal yorlig'idan qat'i nazar doim ko'rinadi. Eski chap paneldagi matn qatori olib tashlandi.
- Har oyna (5 soat, hafta) uchun alohida piksel **kofe krujkasi**: kofe sathi = qolgan limit (8 qator). Chiziq/doira emas, ofis mavzusiga mos.
- Holatlar (`limitLevel`, `renderer/agents/limits.ts`): `<=10` juda kam (qizil, `!!`), `<=25` kam (amber, `!`), undan ko'p (yashil, `✓`, bug' piksellari), ma'lum emas (kulrang, punktir chegara, `?`). Rang yolg'iz belgi emas: belgi + so'z (ko'p/kam/juda kam/nomaʼlum) + `role="meter"` + aria-label.
- Past holatda yumshoq pulsatsiya (kam 2.6s, juda kam 1.4s) faqat `prefers-reduced-motion: no-preference` da; reduce da animatsiya ham, tooltip o'tishi ham yo'q.
- Tooltip (hover va klaviatura fokusi): qiymat, yangilanish vaqti (Claude bildirgan bo'lsa, aks holda "bildirmadi"), "raqam o'ylab topilmaydi" (`limit.hintWindows` / `limit.hintUnknown`).
- Faqat mavjud ma'lumot: IPC, main, preload, shared o'zgarmadi. Ma'lumot kelmasa ikkala krujka "nomaʼlum"; faqat eski bitta raqam bo'lsa bitta krujka.
- i18n: 12 yangi kalit uz/en/ru (parity testi o'tadi).
- Fayllar: `agents/limits.ts` (toza funksiyalar), `agents/limitPanel.ts` (DOM), `styles/limit.css`, `index.html`, `app/main.ts`, locale'lar, `test/renderer-limit-panel.test.ts`.

## Vazifadan chetga chiqqan joylar (ko'rib chiqing)

- `ipc/demoBridge.ts`: demo rejimga `?limit=<5soat>,<hafta>` (masalan `?limit=20,8`, `-` = bildirilmagan) qo'shildi, aks holda holatlarni skrinshotga olib bo'lmasdi. Mavjud demo xatti-harakati o'zgarmagan.
- `test/renderer-structure.test.ts`: `limit` uslub qismi tartib ro'yxatiga qo'shildi (bu test har yangi `styles/` faylini talab qiladi).
- Yashil (`#9ccf7a`) va qizil (`#ff6656`) `limit.css` ichida lokal o'zgaruvchi; amber `--color-warning` tokenidan. `packages/tokens` o'zgarmadi.

## Buyruqlar

- `pnpm install --frozen-lockfile`: o'tdi.
- `pnpm lint`: 0 ogohlantirish. `pnpm format:check`: o'tdi. `pnpm typecheck`: o'tdi.
- `pnpm test`: desktop 61 fayl o'tdi, 1 skip; 553 test o'tdi, 2 skip; boshqa paketlar ham yashil.
- `pnpm build`: o'tdi.
- Yangi birlik testlari: chegaralar 0, 10, 10.5, 25, 26, 50, 100, null/undefined/NaN; krujka qatorlari; tooltip matni; uz/ru; demo parametri.

## Qilinmadi / sinalmadi

- Haqiqiy `claude` ishga tushirilmadi; skrinshotlar demo rejimda (yig'ilgan renderer, headless Chrome, `?still`).
- Tooltip skrinshotga olinmadi (hover headless rejimda ishlatilmadi); matni testda tekshirilgan.
- Electron oynasida jonli sinov o'tkazilmadi.

## Skrinshotlar

1440x900: ![ko'p](limit-panel-ok-1440.png) ![kam](limit-panel-low-1440.png) ![juda kam](limit-panel-critical-1440.png) ![nomaʼlum](limit-panel-unknown-1440.png) ![bitta oyna](limit-panel-partial-1440.png)

375px: ![ko'p](limit-panel-ok-375.png) ![juda kam](limit-panel-critical-375.png) ![nomaʼlum](limit-panel-unknown-375.png)
