# Ishga tushishdan oldingi savol (papkaga ishonch, birinchi ishga tushirish): hisobot

Branch `agent/startup-prompt`, 2026-12-05. Asos: `main` @ `fa7240d`. Muammo: [`release-next.md`](release-next.md), 10- va 11-topilmalar. Shartnoma: [`docs/contract-requests/startup-prompt.md`](../contract-requests/startup-prompt.md).

## Muammo
Yangi papkada Claude avval "Is this a project you created or one you trust?" deb so'raydi, toza profilda esa mavzu tanlash ekranini ko'rsatadi. Olam buni bildirmasdi: ishchi "ishga tushmoqda" holatida qotib qolardi. Standart tanlov "No, exit" bo'lgani uchun Enter bosilsa, ishchi chiqib ketardi.

## Topilma (o'lchangan)
`claude` 2.1.337 ni yangi papkada `--settings` hook'lari bilan ishga tushirdim (`script`, 15 s, xabarsiz). Ishonch ekrani chiqdi, lekin hook'lardan **hech biri** kelmadi: `SessionStart` ham, `Notification` ham. Demak terminal matnini o'qimasdan bu holatni aniqlashning yagona yo'li `SessionStart` ning kechikishi. Terminal matnini skanerlash ishonchsiz ekani `runtime-open-questions.md` §1 da ko'rsatilgan. Odatda `SessionStart` taxminan 1 s da keladi.

## Nima qilindi
- **Main** (`manager.ts`): ishchi ishga tushgandan keyin `startupPromptMs` taymeri qo'yiladi (standart 8000 ms). Shu vaqt ichida `SessionStart` kelmasa:
  - holat `waiting_input`, `activity.tool = 'olam:startup'` (`STARTUP_PROMPT_TOOL`) bo'ladi;
  - jurnalga bir qator yoziladi;
  - jamoa chatiga bitta tizim qatori chiqadi: "Agent 1 has not started yet: Claude is asking something in Agent 1's terminal… answer there."
- `SessionStart` kelsa, taymer bekor qilinadi, holat `starting` bo'ladi va `activity` tozalanadi. Ishchi to'xtatilsa yoki ilova yopilsa ham taymer tozalanadi.
- Chat navbati bu holatda ishchiga hech narsa yozmaydi: `ready` hali `false`, xulq avvalgidek.
- **UI:**
  - terminal panelining tepasida izoh chiqadi: "Claude ishga tushishdan oldin savol bermoqda (masalan, shu papkaga ishonasizmi). Terminalni bosing, ↑/↓ bilan tanlang va Enter bosing.";
  - ishchilar ro'yxatida faoliyat sifatida "terminalda javob kutyapti" yoziladi;
  - ofisda "savol" pufagi ko'rinadi (mavjud `waiting_input` holati). Marker (`olam:startup`) asbob nomi bo'lmagani uchun personaj ostidagi yorliqda ko'rsatilmaydi;
  - matnlar uch tilda (uz/en/ru). Izoh yig'ilgan terminalda ko'rinmaydi va boshqa ishchi tanlanganda yo'qoladi.
- **Shartnoma:** `packages/shared` ga faqat konstanta qo'shildi. Renderer uning nusxasini saqlaydi, chunki shared'dan qiymat import qilinsa zod renderer bundle'iga tushadi (`ZodError` 5 marta uchradi; nusxa bilan 0). Tenglikni test tekshiradi.

## Qanday tekshirildi
**Unit** (`test/startup-prompt.test.ts`, 5 test):
- kechikkan `SessionStart` → aynan bitta `agent.updated` (`waiting_input` + `olam:startup`) va bitta tizim chat qatori;
- keyin `SessionStart` → `starting`, `activity` yo'q;
- `SessionStart` vaqtida kelsa → `waiting_input` ham, chat qatori ham yo'q;
- taymerdan oldin to'xtatilgan ishchi kechikkan hodisa qoldirmaydi;
- renderer nusxasi shared konstantasiga teng, matnlar uch tilda bor.

**Buyruqlar:**
- `pnpm -r --workspace-concurrency=1 run typecheck` → `error TS` yo'q.
- `pnpm -r --workspace-concurrency=1 run test` → worker 49, shared 37, world 22, **desktop 159** (`main` da 154, +5).
- `pnpm --filter @olam/desktop run build` → exit 0, AppImage yig'ildi.

**Haqiqiy ilovada** (yig'ilgan AppImage, vaqtinchalik `OLAM_USER_DATA`, CDP; Claude hech qachon ko'rmagan papka; **xabar yuborilmadi**):
- 8,5 s dan keyin: `status: waiting_input`, `activity: { tool: "olam:startup" }`, izoh ko'rindi. Ro'yxatda "savol bor · terminalda javob kutyapti", chatda tizim qatori chiqdi.
- Terminalga ↓ va Enter yuborildi ("Yes, I trust this folder") → `status: starting`, izoh yashirildi, ro'yxatda "ishga tushmoqda".
- Ishchi to'xtatildi, ilova yopildi, ortda jarayon qolmadi, vaqtinchalik profil o'chirildi.

![Terminal ustidagi izoh va Claude'ning ishonch savoli](startup-prompt-shots/startup-hint.png)
![Ishchilar ro'yxati: savol bor, terminalda javob kutyapti](startup-prompt-shots/startup-list.png)

Skrinshotda terminal oq va shrift proporsional, chunki bu branch PR #29 (CSP tuzatishi) dan oldingi `main` ustida.

**Demo rejimda 1440x900 va 375px** (`AGENTS.md` talabi; yig'ilgan renderer, headless Chrome, `?still&startup`; claude ishlatilmadi). Yangi `?startup` demo parametri "Dilya" ishchisini shu holatda ko'rsatadi. Birinchi demo skrinshotda ofis yorlig'ida `olam:startup` xom holda chiqqan edi; shu topildi va tuzatildi. Ofis grafikasi kodda chizilgan: bundle'da PNG yo'q, proto papka ham yo'q.

![1440x900: ro'yxat, ofisdagi savol pufagi, terminal ustidagi izoh](startup-prompt-shots/startup-1440.png)
![375px: Ofis yorlig'i, terminal izohi](startup-prompt-shots/startup-375.png)

## Nima qilinmadi / cheklovlar
- **Toza profildagi birinchi ishga tushirish ekrani** (mavzu tanlash, kirish) haqiqiyda sinalmadi: buning uchun yangi `HOME` kerak. Mexanizm bir xil (`SessionStart` yo'q), shuning uchun izoh chiqishi kutiladi. Lekin izoh matnida misol sifatida faqat papkaga ishonch aytilgan.
- Chatdagi tizim qatori **inglizcha**. Main'dagi boshqa tizim qatorlari ham inglizcha, chunki chat matni saqlanadi va tarjima qilinmaydi. Tarjima qilish alohida ish.
- 8 s chegara taxmin. Sekin kompyuterda yoki og'ir global hook'lar bilan `SessionStart` kechiksa, izoh qisqa vaqtga noto'g'ri chiqib, keyin o'zi yo'qoladi, chatda esa ortiqcha bitta qator qoladi.
- Izoh qaysi tugmani bosishni aytmaydi, chunki Claude'ning ekrani versiyaga qarab o'zgarishi mumkin.
- `docs/STATUS.md` yangilanmadi, chunki PR #29 uni o'zgartiradi. Ikkalasi birlashgandan keyin bitta qator qo'shiladi.

## Haqiqiy `claude` sarfi
Eslatma: `AGENTS.md` (PR #30, shu ish davomida `main` ga qo'shilgan) haqiqiy `claude` ishga tushiradigan sinovlarni foydalanuvchi ruxsatisiz o'tkazishni taqiqlaydi. Quyidagi ikki ishga tushirish shu qoidani o'qishdan oldin qilingan; ikkalasida ham xabar yuborilmagan.
- 1 ta ishga tushirish `script` orqali (15 s, ishonch ekranida to'xtadi).
- 1 ta ishchi ilovada: ishonch ekrani, "Yes", boshlang'ich ekran. Xabar yuborilmadi.
