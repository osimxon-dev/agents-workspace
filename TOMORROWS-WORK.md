# Tomorrow's work: 2026-12-02 (chorshanba)

## Yo'nalish (2026-12-01 qarori)
Pixel Agents'ga o'xshab **ishlaydigan** ofisni o'zimiz yozamiz (fork emas): ishchi qo'shilganda terminalda haqiqiy `claude --session-id <uuid>` ochiladi va ofisda personaj paydo bo'ladi.
O'zimizniki: guruh chati, bitta buyruqni agentlar o'zaro bo'lishishi, minimal dizayn, uz/en/ru, keyin ovoz.

## Allaqachon tayyor
- v2 dizayn va desktop poydevori GitHub `main` da (PR 1-5 qo'shilgan)

## Ertaga, shu tartibda
- [ ] Shu faylni yangi branchda commit va push qilib, `main` ga qo'shish (aks holda agentlar ko'rmaydi)
- [ ] `promptlar/desktop` ning 04 va 05 promptlarini agentlarga **bermaslik** (eskirdi)
- [ ] Bitta "spike" agentini boshlash (matni pastda)
- [ ] Natijani ko'rib qaror: davom etamizmi, nimani o'zgartiramiz
- [ ] Shundan keyingina agentlar uchun yangi promptlar yozdirish

### Spike agentiga matn
> TOMORROWS-WORK.md ni o'qi. agent/spike-claude-cli branchida, spikes/claude-cli papkasida kichik sinov qil: Electron + node-pty + xterm.js bilan bitta haqiqiy `claude --session-id` sessiyasini och, hook hodisalarini qabul qil va bo'sh canvas'da bitta personaj holatini ko'rsat. "Tekshirilmagan savollar"ning har biriga dalil bilan javob yoz. ~/.claude/settings.json ni o'zgartirma, ruxsat so'rovlarini o'chirma. Nima ishlamaganini ham yoz.

**Tayyor mezoni:** haqiqiy sessiya fayl tahrirlaganda personaj "yozyapti", tugaganda "bo'sh" bo'ladi.

### Tekshirilmagan savollar
1. `--settings` orqali berilgan hook'lar interaktiv rejimda ishlaydimi?
2. Har hodisada qanday maydonlar keladi?
3. Chatdagi xabarni agentga ishonchli yetkazish yo'li qaysi: terminalga yozishmi yoki boshqa usul?
4. `--mcp-config` bilan berilgan asboblar interaktiv sessiyada ko'rinadimi?
5. Agentlar uchun alohida git worktree (`claude -w`) yaxshimi yoki umumiy papka va navbatmi?

## Arxitektura (reja, spike tasdiqlashi kerak)
- **Ishchi:** Electron main'da `node-pty`, ekranda `xterm.js`. Har sessiyaga o'z `--settings` (hooks), `--mcp-config` (jamoa serveri), `--append-system-prompt` (rol). Foydalanuvchining global sozlamasi o'zgartirilmaydi; Pixel Agents hook'lari bilan yonma-yon ishlashi kerak.
- **Holat:** avval hook'lar (har ishga tushishda maxfiy token bilan lokal manzil); zaxira: `~/.claude/projects/*/<session>.jsonl`. Animatsiya faqat haqiqiy hodisadan.
- **Guruh chati:** dasturning MCP "team" serveri: `team_read`, `team_post`, `task_list`, `task_claim`, `task_done`, `ask_teammate`. Reja tekshiruvi, taqsimlash va chegaralar `apps/worker` dan olinadi.
- **Xabar yetkazish:** faqat agent bo'sh turganda; aks holda navbatda. Ruxsat so'rovi ochiq paytda terminalga hech narsa yozilmaydi.
- **Ruxsat:** Claude'ning o'z ruxsat so'rovi pufak va chat kartasi bo'lib chiqadi. `--dangerously-skip-permissions` standart o'chiq, yoqilsa ogohlantiriladi.
- **Cheklov:** botdan botga xabarlar soni cheklangan; har xabar obuna limitini yeydi.
- **Boshqa CLI va Ollama/API:** adapter interfeysi qoldiriladi, o'zi keyinga.
- **Qoladi:** Electron oynasi, tokenlar, v2 dizayn, `apps/worker` dagi qayta ishlatiladigan mantiq.

## Bosqichlar va tayyor mezoni
| Bosqich | Tayyor deb hisoblanadi |
|---|---|
| A. Ishchi qo'shish | tugma bosilgach terminal ochiladi, ~2 soniyada personaj chiqadi; terminal yopilsa personaj yo'qoladi |
| B. Jonli holat | fayl tahriri → yozadi; ruxsat so'rovi → pufak; tugadi → bo'sh |
| C. Saqlash | dastur qayta ochilganda eski sessiyalar ro'yxatda, `--resume` bilan davom etadi |
| D. Guruh chati | xabar koordinatorga boradi, u vazifa qo'yadi, boshqalar oladi; chegaradan oshmaydi |
| E. Sayqal | ofis ko'rinishi, bir nechta personaj, uz/en/ru, o'rnatish fayli |

Fayl soni maqsad emas: har bosqich ishlab, testdan o'tib, keyingisiga o'tiladi.

### v1 ga qo'shimcha (D dan keyin)
Birinchi ochilish yordamchisi (Claude Code o'rnatilgan va kirilganini tekshiradi), ishlar tarixi, tayyor jamoalar, bildirishnoma, limit/kontekst ko'rsatkichi, xato jurnali.

### Keyinga
Ovozli chat, do'stlar bilan umumiy xona, ofis muharriri, personaj yasash, telefon, boshqa CLI'lar.

## Bilib qo'yish kerak
- Claude Pro limiti parallel agentlarda tez tugaydi; bu kompyuterda (7 GB) 2-3 agent real.
- Dasturdan foydalanadigan har kimga o'rnatilgan va kirilgan Claude Code kerak.
- Faqat rasmiy CLI ishga tushiriladi; Claude'ning kirish ma'lumotlari o'qilmaydi. Tarqatishdan oldin Anthropic shartlari tekshiriladi.
- Pixel Agents PNG'lari ko'chirilmaydi (ularning grafikasida tashqi to'plam litsenziyasi bor). Kod o'zimizniki; biror fayl ko'chirilsa MIT yozuvi saqlanadi.

## Shoshilmaydigan qarorlar
- [ ] Nom: "Olam" band emasligini tekshirish
- [ ] Litsenziya va README
