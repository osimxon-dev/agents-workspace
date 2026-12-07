# 06. O'zgarishlar va qaytarish

AgentLounge ishchilar loyiha fayllariga kiritgan tahrirlarni kuzatib boradi va xato qilingan o'zgarishlarni ortga qaytarish imkonini beradi.

## O'zgarishlarni ko'rish

1. Yuqori o'ngdagi menyu (**⋯**) → **O‘zgarishlar** ni bosing.
2. Oynada har bir agent o'zgartirgan fayllar ro'yxati (`yangi fayl` yoki `tahrirlangan`) chiqadi.
3. Har bir fayl uchun **Farqni koʻrish** ni bosib, rangli unified diff'ni ko'rishingiz mumkin (juda katta yoki ikkilik fayllarda diff ko'rinmasligi mumkin).

## Muhim cheklovlar

- **Bash orqali tahrirlar ko'rinmaydi:** AgentLounge faqat `Edit`, `Write`, `MultiEdit` va `NotebookEdit` asboblari orqali qilingan o'zgarishlarni kuzatadi. Agar ishchi faylni `Bash` buyrug'i (`sed`, `rm`, `>`) bilan o'zgartirgan bo'lsa, bu ro'yxatga tushmaydi.
- **Git talabi:** o'zgarishlarni ortga qaytarish uchun loyiha papkasi **`git` ombori** bo'lishi shart. Git bo'lmasa, ro'yxat ko'rinadi, lekin **Qaytarish** tugmalari o'chiriladi.
- **Fayl hajmi:** 5 MB dan katta asl fayllar nusxalanmaydi, shuning uchun ularni qaytarib bo'lmaydi.

## Qaytarish va ziddiyat himoyasi

- Bitta fayl yonidagi **Qaytarish** yoki agent guruhidagi **Hammasini qaytarish** tugmasini bosing.
- Tasdiq oynasida aniq nima bo'lishi yoziladi: yangi yaratilgan fayl o'chiriladi, tahrirlangan faylda esa nechta qator o'chib nechta qator qaytishi ko'rsatiladi.
- Agar ishchining oxirgi tahriridan keyin siz yoki boshqa ishchi faylni o'zgartirgan bo'lsangiz, fayl **Keyin kimdir oʻzgartirgan** belgisi bilan himoyalanadi va qaytarilmaydi — faqat tasdiq oynasida **Majburan qaytarish** katagini belgilasangizgina ustidan yoziladi.

_(Eslatma: hisobotlarda `Write` bilan yaratilgan faylni qaytarish `real.test.ts` da sinalgan; `Edit` va GUI oynasi orqali qaytarish demo/unit testlarda tekshirilgan.)_
