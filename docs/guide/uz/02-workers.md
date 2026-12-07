# 02. Ishchilar qo'shish va boshqarish

Har bir ishchi — siz tanlagan loyiha papkasida ishlaydigan alohida `claude` sessiyasi.

## Ishchi qo'shish

1. Yuqori paneldagi **Ishchi qo‘shish** tugmasini bosing.
2. **Papka:** loyiha papkasining to'liq yo'lini kiriting yoki **Papka tanlash** tugmasini bosing. Agar oldin ishlatilgan papkalar bo'lsa, **Oxirgi papkalar** ro'yxati ham ko'rinadi.
   - _Ehtiyot bo'ling:_ butun uy papkangizni (`~`) emas, aniq bitta loyiha papkasini tanlang.
   - _Sinalmagan:_ **Papka tanlash** tugmasini bosib tizim (GTK) oynasidan papka tanlash AppImage sinovlarida qo'lda bosib ko'rilmagan (tugma va backend unit testlarda tekshirilgan).
3. **Rol** ni tanlang:
   - **Koordinator** — guruh chatida **Reja tuzish** so'rovlari uchun mas'ul; reja tuzish huquqi (`team_task_create`) faqat unda bor.
   - **Frontend**, **Backend**, **Testlar**, **Tekshiruvchi**, **Hujjatlar** — ijrochi rollar.
4. **Ism (ixtiyoriy):** bo'sh qoldirsangiz, `Agent 1`, `Agent 2` kabi nom beriladi.
5. **Personaj:** ofisdagi kiyim/rang ko'rinishini tanlang.
6. **Qo‘shish** ni bosing.

## Cheklov va ishga tushirish

- Bir vaqtda ko'pi bilan **3 ta** ishchi ishlay oladi (xotira chegarasi sababli). To'rtinchi ishchini qo'shmoqchi bo'lsangiz, ilova avval bittasini to'xtatishni so'raydi.
- Yangi ishchi qo'shilganda **Terminal** yorlig'i ochiladi. Agar Claude bu papkani birinchi marta ko'rayotgan bo'lsa, terminalda **"Yes, I trust this folder"** savolini beradi ([08-terminal.md](08-terminal.md)).

## Ishchini to'xtatish va qayta ochish

- Tanlangan ishchini ro'yxatdan to'xtatish va olib tashlash uchun yuqori paneldagi **To‘xtatish** tugmasini bosing.
- Agar ilovani ishchilar ishlab turgan paytda yopib, keyin qayta ochsangiz, saqlangan ishchilar ro'yxatga **chiqib ketdi** (`exited`) holatida qaytadi.
- Backendda saqlangan sessiyani davom ettirish (`agent.resume`) mexanizmi mavjud, ammo joriy UI ro'yxatida buning uchun alohida tugma hali yo'q.
