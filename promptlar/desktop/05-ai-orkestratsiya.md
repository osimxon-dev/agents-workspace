# 05 AI orkestratsiya: papkada ishlaydigan botlar
1. `write_artifact`/`read_artifact`/`run_code` o'rniga 3-bo'limdagi fayl asboblari (bajarishni 04 beradi, sen interfeys orqali chaqirasan).
2. Rejadan oldin koordinator loyihani qisqa o'rganadi (fayl ro'yxati, kerakli fayllar), butun papkani modelga yubormaydi.
3. Tekshiruvchi bot haqiqiy diff'ni ko'radi.
4. Ollama adapteri; Anthropic adapteri qoladi. Kichik model uchun: kam asbob, qisqa kontekst, bosqichma-bosqich.
5. BullMQ'ni olib tashla; ishlar jarayon ichida, bekor qilish `AbortSignal` bilan.

## Tayyor mezoni
Soxta provayder testlari: fayl yaratish, tahrir, ruxsat rad etilishi, qulf to'qnashuvi, bekor qilish. Haqiqiy model bilan nima ishlagani va ishlamagani hisobotda; Ollama'ning natija sifati shart qilib qo'yilmaydi. Pullik sinov faqat egasi ruxsati bilan.

## Umumiy qoida
Avval `promptlar/desktop/00-DESKTOP-SHARTNOMA.md` ni o'qi, keyin o'z eski promptingni (`promptlar/`) sifat talablari uchun ko'r; zid joyda desktop shartnomasi ustun. Faqat o'z papkangda ishla, alohida branch yoki worktree'da. Commit qilishda `git add -A` ishlatma. Hisobot: `docs/reports/<raqam>-desktop.md`: nima qilindi, qanday tekshirildi, nima qilinmadi.
