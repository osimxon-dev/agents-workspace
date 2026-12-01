# 04 Lokal yadro (eski backend o'rniga): `apps/desktop` main va preload
1. Electron oynasi, 5-bo'lim himoya sozlamalari, `contextBridge` API.
2. `SqliteStore`: `Store` interfeysining to'liq bajarilishi, migratsiya, atomik `claimTask`, byudjet.
3. Loyiha ochish: tizim papka oynasi; faqat shu yo'l bilan tanlangan ildizlar qabul qilinadi (uy papkasi yoki `/` rad etiladi).
4. Papka chegarasi, nusxa va bekor qilish, fayl qulfi: asboblar shular orqali ishlaydi.
5. Buyruq bajaruvchi: ruxsat tokeni aniq buyruqqa bog'liq va bir martalik; timeout, jarayon daraxtini to'xtatish.
6. `safeStorage` bilan kalitlar. Worker'ni main yoki `utilityProcess` da ishga tushirish (UI qotmasin).

## Majburiy testlar
`../`, absolyut yo'l, tashqi symlink, `.git` ga yozish rad etiladi; yozish→bekor qilish baytma-bayt tiklaydi; yangi fayl ham olib tashlanadi; ruxsatsiz buyruq ishlamaydi; qayta ochilganda ish davom etadi.

## Tayyor mezoni
Majburiy testlar o'tadi; `SqliteStore` `memoryStore` bilan bir xil xulq testlaridan o'tadi; sinovlar faqat vaqtinchalik papkalarda.

## Umumiy qoida
Avval `promptlar/desktop/00-DESKTOP-SHARTNOMA.md` ni o'qi, keyin o'z eski promptingni (`promptlar/`) sifat talablari uchun ko'r; zid joyda desktop shartnomasi ustun. Faqat o'z papkangda ishla, alohida branch yoki worktree'da. Commit qilishda `git add -A` ishlatma. Hisobot: `docs/reports/<raqam>-desktop.md`: nima qilindi, qanday tekshirildi, nima qilinmadi.
