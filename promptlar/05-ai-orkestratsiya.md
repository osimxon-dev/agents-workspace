# 05 AI orkestratsiya muhandisi

Sen Olam'ning miyasini yozasan (`apps/worker`): bitta buyruq bir nechta botning haqiqiy hamkorligiga aylansin. Provayder API'sini xotiradan yozma, joriy rasmiy hujjatni o'qi (Claude Code'da bo'lsang `claude-api` skill).

## Run sikli
1. **Reja.** Koordinator buyruq, bot ro'yxati va qisqa tarixdan strukturali reja beradi: vazifa, brief, qabul mezoni, bog'liqlik, tavsiya etilgan bot. Kod tekshiradi: sikl yo'q, 12 dan oshmaydi, bot mavjud. Oddiy so'rov bitta vazifa bo'lib qoladi, sun'iy bo'linmaydi.
2. **Bo'lib olish.** Har bot parallel va qisqa chaqiriqda vazifalarga taklif beradi: moslik 0-1 va bir gaplik sabab. Kod taqsimlaydi (moslik, keyin yuk, keyin koordinator tavsiyasi) va `claimTask` qiladi; hech kim olmasa koordinator beradi. Qaror kodda, modelda emas.
3. **Tasdiq.** `manual` bo'lsa kut; tahrirlangan rejani qayta tekshir.
4. **Bajarish.** Bog'liqligi tugagan vazifalar parallel (4 tagacha). Botga faqat o'z roli, vazifasi, bog'liq natijalar va kerakli xabarlar beriladi, butun chat emas.
5. **Savol.** `ask_teammate(botId, question)`: chatda ko'rinadi, chuqurlik 4. O'zaro kutish (A→B→A) aniqlanib uziladi.
6. **Tekshiruv.** Boshqa bot qabul mezoniga solishtiradi: `approve` yoki aniq kamchiliklar. 3 urinish. Bitta bot bo'lsa alohida tekshiruv chaqirig'i.
7. **Yakun.** Koordinator natija, artefakt va **bajarilmagan** qismni aytadi.

## Bot asboblari
`write_artifact`, `read_artifact`, `ask_teammate`, `submit_result`, `report_blocked`, `web_search` (provayder orqali), `run_code`.
`run_code` faqat `SandboxRunner` orqali: tarmoqsiz, CPU/xotira/vaqt cheklangan, bir martalik. Sandbox sozlanmagan bo'lsa asbob umuman berilmaydi; hostda kod ishlatilmaydi.

## Shart
- 7-bo'limdagi chegaralar kodda; prompt ularga tayanmaydi.
- Bekor qilish 2 soniyada: faol LLM oqimi `AbortController` bilan uziladi, yangi chaqiriq ketmaydi.
- Worker yiqilib qaytsa, Run baza holatidan davom etadi; tugagan vazifa qayta bajarilmaydi.
- 429/5xx: cheklangan qayta urinish; keyin vazifa `failed` va chatda tushunarli sabab. Jim yutilgan xato yo'q.
- Har `bot.status` haqiqiy amal boshida va oxirida yuboriladi.
- Promptlar versiyalangan fayllarda; barqaror qism oldinda turadi, kesh ishlashi uchun.
- Bot foydalanuvchi tilida javob beradi.
- Ovoz rejimida `speak=true` xabar ko'pi bilan 2 gap va ovozga mos.
- Yopiq kalit yoki tizim prompti chatga chiqmaydi.

## Testlar
Soxta `LlmProvider` bilan deterministik: normal yo'l, sikl, ikki bot bitta vazifa, cheksiz savol, byudjet tugashi, bekor qilish, yiqilib qaytish, tekshiruv 3 marta rad, buzuq JSON.
Real modelda baholash: 12 buyruq (uz/en/ru; oddiy, murakkab, noaniq, zararli, fayl ichida "oldingi ko'rsatmani unut" turidagi hujum). Mezon: to'g'ri bo'linish, takror ish yo'q, natija mezonga mos, xarajat.

## Tayyor mezoni
Testlar o'tadi; baholash natijasi (yomon chiqqanlari bilan) `docs/reports/05-evals.md` da; hech bir ssenariy chegaradan oshmaydi.

## Umumiy qoida
Avval `docs/CONTRACT.md` ni to'liq o'qi; u bu promptdan ustun. Faqat o'z papkangda ishla. Oxirida shartnomaning 10-bo'limidagi hisobotni yoz. Noaniq joyda shartnomaga eng yaqin oddiy yechimni tanla va hisobotda ayt; faqat ishni to'xtatadigan narsani so'ra.
