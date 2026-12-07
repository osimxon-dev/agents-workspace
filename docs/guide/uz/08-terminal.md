# 08. Terminal yorlig'i

Har bir ishchi haqiqiy interaktiv `claude` terminalida (PTY) ishlaydi.

## Joylashuv va ochish

- **Keng ekranda (> 900px):** chapda doim Chat/Jamoa turadi, o'ng ustun ustida esa **Ofis | Terminal** yorliqlari bor.
- **Tor ekranda (≤ 900px):** bitta qatorda **Chat | Ofis | Terminal** yorliqlari ko'rinadi.
- **Terminal** yorlig'i biror ishchi tanlanmaguncha o'chiq (kulrang) bo'ladi.
- Yangi ishchi qo'shganingizda yoki ro'yxatdan/ofisdan ishchini tanlaganingizda **Terminal** yorlig'i avtomatik ochiladi. Ofisga qaytish uchun **Ofis** yorlig'ini yoki terminal sarlavhasidagi **×** tugmasini bosing.

## Ranglar va imkoniyatlar

- Terminal `COLORTERM=truecolor` va 16 ANSI rang bilan ishlaydi (`xterm.js`). Yig'ilgan ilovada ranglar va monospace shrift to'g'ri chiqishi tasdiqlangan (`docs/reports/terminal-csp.md`).
- Terminalga bevosita klaviaturadan yozishingiz, `/exit` kiritishingiz yoki terminal ichidagi ruxsat so'rovlariga javob berishingiz mumkin.

## Boshlang'ich savol izohi (papkaga ishonch)

Claude yangi papkani birinchi marta ochganda ishga tushishdan oldin **"Do you trust this folder?"** (yoki toza profilda mavzu/kirish) savolini beradi. Bu paytda Claude hech qanday hook yubormaydi.

- Agar 8 soniya ichida sessiya boshlanmasa, AgentLounge terminal tepasida sariq/ogohlantirish izohi chiqaradi: terminalni bosing, **`↑`/`↓`** bilan tanlang va **`Enter`** bosing.
- **Muhim:** papkaga ishonch oynasida sukut bo'yicha **"No, exit"** tanlangan bo'ladi — shunchaki `Enter` bossangiz ishchi yopilib ketadi. Avval **`↓`** (Pastga) tugmasini bosib **"Yes, I trust this folder"** ni tanlang, keyin `Enter` bosing.
- _(Eslatma: papkaga ishonch dialogi haqiqiy AppImage'da tekshirilgan; toza HOME dagi birinchi-ishga-tushirish mavzu ekrani esa faqat unit/release sinovida ko'rilgan.)_
