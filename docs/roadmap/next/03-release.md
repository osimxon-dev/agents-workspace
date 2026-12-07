# 3-agent: Qadoqlash va birinchi foydalanuvchi

Avval `docs/roadmap/next/00-umumiy.md` ni o'qi. Papka: `~/Desktop/agents-release` (yangi branch `agent/release-package`, `origin/main` dan). Egalik: `apps/desktop/package.json`, `electron-builder` sozlamasi, `.github/workflows`, `README.md`, `docs/install.md`.

## Vazifalar

1. **Resurslarni paketga qo'sh:** `resources/team-mcp.cjs` va boshqa kerakli fayllar `asarUnpack` bilan. Hozir qilinmagan.
2. **node-pty:** Electron uchun native modul paketda to'g'ri ishlashi (rebuild, asar tashqarisida). Hujjatlashtir.
3. **AppImage (Linux):** yig'ish. deb keyin. Imzosiz, `SHA256SUMS` bilan.
4. **Toza profil sinovi:** yangi HOME bilan AppImage ochiladi, doctor ishlaydi, papka tanlanadi, bitta ishchi qo'shiladi. Haqiqiy `claude` sinovi egasi ruxsatidan keyin (limit).
5. **GitHub Actions:** build workflow. Release qoralama bo'lsin, avtomatik e'lon qilinmasin.
6. **Lockfile tekshiruvi:** `pnpm-lock.yaml` dagi `@olam/worker` bog'liqligi kerakmi yoki yo'qmi. Kerak bo'lmasa olib tashla.
7. **README.md:** nima qilishi, nima qilmasligi, talablar (Claude Code o'rnatilgan va kirilgan), o'rnatish, imzosiz ogohlantirish, xavfsizlik (dastur papkani va ruxsatlarni boshqaradi). Birinchi ochilish qo'llanmasi `docs/install.md` da.

## Chegara

Dastur kodiga (renderer, main logikasi) tegma. Xato topsang, egasiga va tegishli agentga ro'yxat yoz.

## Tayyor mezoni

AppImage yig'iladi va toza profilda ochiladi (ekran yozuvi yoki skrinshot); `SHA256SUMS` bor; Actions yashil; README va install.md yozilgan; sinalmagan narsalar hisobotda.
Hisobot: `docs/reports/release-next.md`. PR: `agent/release-package` → `main`.
