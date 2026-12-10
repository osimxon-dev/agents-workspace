# Limit paneli tuzatish (Runtime)

Muammo: panel "5 soat ? nomaʼlum" / "Hafta ? nomaʼlum" ko'rsatadi (son umuman yo'q), ba'zan son chiqadi, lekin noto'g'ri.

## Dalil: 1-holat (son umuman chiqmaydi)

Haqiqiy `claude` 2.1.341, interaktiv sessiya, status line buyrug'i faqat stdin'ni faylga saqlaydi (fixture: `apps/desktop/test/fixtures/status-line/`).

1. Parser formatni to'g'ri o'qiydi. Haqiqiy kadr: `rate_limits.five_hour` / `seven_day` = `{used_percentage, resets_at}` (Unix soniya). `used_percentage: 38` -> qolgan 62, `66` -> 34. `used`/`left` teskari emas, oynalar aralashmagan (testda: `02-idle-with-limits`).
2. `rate_limits` boshlanishda yo'q. Birinchi kadr (~1 s): `rate_limits` yo'q, `context_window.used_percentage: null` (`01-start-no-limits`). Claude limitni biroz keyin oladi.
3. Status line faqat xabar o'zgarganda qayta ishlaydi. Bitta interaktiv ishga tushirishda ikkinchi kadr (~2.3 s) limit bilan keldi, ilovaning o'z sozlamalari bilan ishga tushirishda ikkinchi kadr (~1.4 s) limitsiz keldi va keyingisi kelmadi. Ya'ni poyga: limit kadrdan keyin kelsa, ishsiz (idle) worker uni keyingi javobgacha olmaydi.
4. Ilovaning haqiqiy `writeSessionSettings` fayli + haqiqiy hook server + haqiqiy `claude`, 16 s idle: faqat 2 ta `StatusLine`, ikkalasida `rate_limits` yo'q. Aynan shu faylga `statusLine.refreshInterval: 3` qo'shilganda limit 3.7 s da keldi va har 3 s da kelib turdi (hook'lar ham ishladi: SessionStart, SessionEnd). Xarajat 0 (so'rov yuborilmagan).
5. Ikkinchi sabab: `did-finish-load` (`index.ts`) oynani qayta yuklaganda snapshot, guest, reja, ruxsat, sub-agent yuboradi, lekin usage/limit yuborMAydi, va main bir xil raqamni qayta yubormaydi (`lastUsageKey`). Oyna qayta yuklangach (reload, dev HMR) panel limit o'zgarguncha "nomaʼlum" qoladi. Testda isbotlangan (`a renderer that loads late`).
6. Worker bo'lmasa limit kelmaydi (manba faqat worker status line'i). Bu o'zgarmadi: limit "nomaʼlum" bo'lib qoladi, o'ylab topilmaydi.

## Dalil: 2-holat (noto'g'ri son)

Har biri tuzatishdan OLDINGI kodda yiqiladigan testga aylantirilgan (13 testdan 9 tasi yiqildi; hisoblash testlari o'tdi, ya'ni formula to'g'ri edi):

- Oxirgi yozgan yutadi. `store.lastLimits` har `usage.updated` da butunlay almashadi; ikki sessiyadan eskisi (idle, oldingi oyna raqamini ushlab turgan) keyin yozsa, yangi raqam o'chadi.
- Bir oyna bilan kelgan kadr ikkinchisini o'chiradi: faqat `five_hour` kelsa `weekly` yo'qoladi.
- Reset bo'lgan oyna eski raqamni ko'rsatadi: idle sessiya reset paytida yangi hodisa yubormaydi, `resets_at` o'tib ketgan oyna "62% ko'p" bo'lib qoladi.
- O'chirilgan worker eski raqamni saqlaydi: `usageBySession` `agent.removed` da tozalanmaydi, `limitLeftPct()` hamma sessiyaning minimumini oladi, shuning uchun o'lgan sessiyaning eski kichik raqami abadiy qoladi (UI faqat oynalar yo'q bo'lganda ko'radi).
- Demo ko'prik: `window.teamhouse.agents` yo'q bo'lganda (Electron preload'siz, masalan renderer brauzerda ochilsa) soxta 77/62 chiqadi (`demoBridge.ts`). Haqiqiy Electron oynasida yoqilmaydi, shuning uchun sabab emas deb hisoblayman; dev URL'ni brauzerda ochgan bo'lsangiz ko'rgan bo'lishingiz mumkin (tekshirilmadi).

## O'zgarishlar

- `main/agents/limitState.ts` (yangi, toza funksiyalar): `readRateLimits`, `mergeLimits`, `liveLimits`, `lowestLeft`. Qoida: keyingi `resetsAt` yangi oyna (almashtiradi); eski `resetsAt` eski sessiya (e'tiborsiz); bir xil oyna bo'lsa ko'proq ishlatilgani (usage faqat o'sadi); `resetsAt` o'tgan oyna tashlanadi; kadrda bo'lmagan oyna faqat `resetsAt` ma'lum va kelajakda bo'lsa saqlanadi.
- `manager.ts`: status line endi hisobning umumiy limitiga qo'shiladi (`accountLimits`); `usageEvents()` qayta yuklashda yuboriladi.
- `hooks.ts`: `statusLine.refreshInterval = 5` (`STATUS_REFRESH_S`).
- `index.ts`: `did-finish-load` da `usageEvents()` yuboriladi.
- `renderer/state/store.ts` (UI papkasi, quyida): `limits(now)` reset bo'lgan oynani tashlaydi, `limitLeftPct(now)` shundan hisoblanadi, `agent.removed` sessiya raqamini o'chiradi.
- Ranglar (ok/low/critical) va krujka ko'rinishi o'zgarmadi. `~/.claude/settings.json` ga tegilmadi: `statusLine` faqat ilova sessiyasining `--settings` fayli ichida.

## Vazifadan chetga chiqqan joylar (ko'rib chiqing)

- `apps/desktop/src/renderer/state/store.ts` UI papkasi. Tuzatish (reset bo'lgan oyna, o'chgan worker) shu faylda bo'lgani uchun kichik o'zgartirdim; UI agenti ko'rib chiqsin.
- `test/limits.test.ts`: 3 ta eski test qat'iy 2025 yilgi `resets_at` ishlatardi (endi o'tib ketgan = tashlanadi); vaqtlari "kelajak" qilib o'zgartirildi, tekshiruv mazmuni o'sha.
- `packages/shared`, preload: o'zgarmadi.

## Buyruqlar

- `pnpm install --frozen-lockfile`: o'tdi.
- `pnpm lint`: 0 ogohlantirish. `pnpm format:check`: o'tdi. `pnpm typecheck`: o'tdi.
- `pnpm test`: 75 fayl o'tdi, 1 skip; 760 test o'tdi, 2 skip.
- `pnpm build`: o'tdi.
- Yangi: `test/limits-fix.test.ts` (13 test): haqiqiy kadrlar, ikki sessiya, bitta oyna, reset bo'lgan oyna, qayta yuklash, store, `refreshInterval`.
- Jonli: `pnpm dev` (`--no-sandbox`, alohida `TEAMHOUSE_USER_DATA`), idle worker, so'rovsiz: 0 s da ikkala krujka "nomaʼlum"; 14 s da "5 soat 52% ko'p", "Hafta 32% ko'p"; sahifa qayta yuklangach raqamlar qoldi.

## Skrinshotlar

Faqat yuqori panel (to'liq oynada shaxsiy chat va yo'l ko'rinadi, shuning uchun qirqildi): ![1440](limits-fix-bar-1440.png) ![375](limits-fix-bar-375.png)

## Qolgan noaniqliklar / sinalmadi

- Foydalanuvchida aynan qaysi sabab chiqqani aniq emas: yuqoridagi to'rttasi ham kodda isbotlangan, lekin ularning qaysi biri sizning ekraningizda bo'lgani bilinmaydi.
- `refreshInterval` faqat Claude 2.1.341 da sinalgan. Boshqa versiya shu kalitni bilmasa, e'tiborsiz qoldirishi kerak (qo'shimcha maydon), ammo sinalmagan. Eski versiyada oldingi xatti-harakat qaytadi (limit birinchi javobdan keyin).
- API kalit (obunasiz) holati haqiqiy `claude` bilan sinalmadi. Parser `rate_limits` bo'lmasa "nomaʼlum" beradi (birlik testda).
- Reset paytida panel o'zi qayta chizilmaydi: store reset bo'lgan oynani keyingi chizishda tashlaydi; chizish hodisadan keyin bo'ladi (idle worker har 5 s status line yuboradi, lekin raqam o'zgarmasa hodisa yo'q). Reset vaqtida taymer qo'shilmadi.
- Haqiqiy `claude` bilan: 1 ta qisqa so'rov (haiku, "say hi") yuborildi va foydalanuvchi ruxsati bilan; qolgan hamma sinov so'rovsiz.
