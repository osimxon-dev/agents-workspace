# Olam: yo'l xaritasi (Pixel Agents'ga teng, undan yaxshi, qo'shimchalar bilan)

Holat: reja. Hech biri hali qurilmagan. "Yaxshiroq" degan har band Pixel Agents README'sidagi tavsifga asoslangan taxmin; uning kodini o'qimaganmiz. Ertangi birinchi ish: Pixel Agents'ni 30 daqiqa ishlatib, **kamchiliklar ro'yxati** (nima noqulay, nima yetishmaydi) yozish. Quyidagi "yaxshiroq" bandlarini shu ro'yxat bilan tekshiramiz.

Qoida: fayl soni maqsad emas. Har band tayyor mezoni bilan yopiladi; har band uchun test bo'ladi.

## 1. Tenglik (Pixel Agents'da bor, bizda ham bo'lishi shart)
| Imkoniyat | Bosqich |
|---|---|
| Har agent = personaj, terminal yopilsa yo'qoladi | A |
| Jonli faoliyat: yozish, o'qish, buyruq, kutish | B |
| Sub-agentlar va jamoa a'zolari alohida personaj | B |
| Ruxsat so'rovi va "tugadi" uchun pufak va ixtiyoriy signal | B |
| Oldingi sessiyalarni ro'yxatdan davom ettirish | C |
| Papkalar (loyihalar) ro'yxati, ularga agent yuborish | C |
| Kontekst qoldig'i va limit ko'rsatkichlari | E |
| Ofis muharriri: pol, devor, mebel, nomli zonalar, JSON eksport | E+ |
| Personaj yasash: kiyim, rang, piksel muharriri | E+ |
| Tashqi asset to'plamlarini yuklash | E+ |
| Terminalda boshlangan sessiyalarni ham ko'rsatish | B |
| Brauzer va telefon orqali ko'rish | keyin |
| Ofis radiosi | keyin |

## 2. Yaxshiroq qilinadiganlar (bizning ustunligimiz)
| # | Imkoniyat | Nega yaxshiroq | Tayyor mezoni |
|---|---|---|---|
| 1 | **Guruh chati va jamoa serveri** | agentlar bir-biri bilan gaplashadi; bitta buyruq bo'linadi | koordinator vazifa qo'yadi, boshqalar oladi, chegaradan oshmaydi |
| 2 | **Ruxsatlar markazi** | hamma agentning ruxsat so'rovi bitta ro'yxatda, chatdan javob berish mumkin | 3 agent bir vaqtda so'rasa, bittasi ham o'tkazib yuborilmaydi |
| 3 | **To'qnashuvdan himoya** | ikki agent bitta faylga tegsa ogohlantiradi; har agentga alohida git worktree variantlari | to'qnashuv sinov ssenariysida aniqlanadi |
| 4 | **O'zgarishlar va bekor qilish** | har agent nima o'zgartirgani, diff, bir tugma bilan qaytarish (git yordamida) | sinov agentining o'zgarishi qaytariladi |
| 5 | **Xarajat va limit nazorati** | ish boshida taxmin, chegaraga yaqinlashganda ogohlantirish, belgilangan joyda to'xtatish | limit ko'rsatkichi haqiqiy sarfga mos |
| 6 | **Vaqt chizig'i va qayta ko'rish** | har agent nima qilganini tartib bilan ko'rish va qidirish | sessiya tugagach ham ochiladi |
| 7 | **Birinchi ochilish tekshiruvi (Doctor)** | Claude Code o'rnatilganmi, kirilganmi, hook ishlayaptimi, aniq tuzatish yo'li | har xato uchun tushunarli matn |
| 8 | **Tayyor jamoalar va rollar** | dasturchi, tekshiruvchi, dizayner shablonlari | loyiha ochilganda tanlanadi |
| 9 | **Qulaylik** | klaviatura, ekran o'quvchi uchun agentlar ro'yxati, kamaytirilgan harakat, yuqori kontrast | axe va qo'lda tekshiruv |
| 10 | **Til** | o'zbek, ingliz, rus | uch tilda to'liq matn |
| 11 | **Minimal qora dizayn** | kam tugma, tinch ko'rinish | dizayn v2 qoidalari sanab tekshirilgan |
| 12 | **Qayta tiklash** | dastur yopilsa yoki kompyuter o'chsa, agentlar ro'yxati qaytadi | qayta ochilganda sessiyalar ko'rinadi |
| 13 | **Maxfiylik** | hech narsa kompyuterdan chiqmaydi, aloqa yo'q (telemetriya yo'q) | tarmoq so'rovlari ro'yxati toza |
| 14 | **Klaviatura bilan boshqarish** | tez almashish, qidiruv paneli | asosiy amallar sichqonchasiz |

## 3. Qo'shimcha (ularda yo'q yoki aniq emas)
- Ovoz bilan buyruq va qisqa ovozli hisobot (bepul o'zbekcha yechim topilsa)
- GitHub issue'dan vazifa olish va tayyor ishdan PR ochish (faqat ruxsat bilan)
- Boshqa CLI'lar (Codex, Gemini) va Ollama uchun adapter
- Do'stlar bilan umumiy xona (server kerak, oxirgi)

## 4. Tartib
A ishchi qo'shish → B jonli holat → C saqlash va davom ettirish → D guruh chati → E ruxsatlar markazi, o'zgarishlar, limit, Doctor → E+ ofis muharriri va personaj yasash → keyin telefon, radio, ovoz.
Har bosqich tugamaguncha keyingisi boshlanmaydi.
