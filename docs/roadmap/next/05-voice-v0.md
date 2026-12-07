# 5-agent: Ovoz sinovi (V0, faqat o'lchash, kod yo'q)

Avval `docs/roadmap/next/00-umumiy.md` ni o'qi. Papka: `~/Desktop/agents-voice` (branch `docs/voice-v0`, `origin/main` dan). Kod yozma.

## Maqsad

Bepul, kompyuterda ishlaydigan o'zbek, ingliz, rus nutqni matnga (STT) va matnni ovozga (TTS) o'tkazish variantlarini solishtirish: sifat, tezlik, xotira (7 GB), litsenziya.

## Vazifa

1. Nomzodlarni ro'yxatla (ochiq modellar va kutubxonalar), har biriga litsenziya va o'zbekcha qo'llovi.
2. Eng ko'pi 2-3 ta variantni kompyuterda sinab ko'r: 10 ta qisqa o'zbekcha, inglizcha, ruscha gap. Sifat (qo'lda baho), vaqt, xotira.
3. Bulut xizmatlarni faqat ma'lumot sifatida yoz, maxfiylik xavfini ko'rsat (ovoz serverga ketadimi).
4. Brauzerning o'rnatilgan nutqni aniqlashi Electron'da ishlashini tekshir (yoki sinalmagan deb yoz).

## Natija

`docs/reports/voice-V0.md`: jadval (variant, til, sifat, tezlik, xotira, litsenziya, maxfiylik), bitta tavsiya, nima sinalmagan.

## Git

`git add -A` yo'q: faqat `docs/reports/voice-V0.md`. Push: `git push -u origin docs/voice-v0`. PR: `gh pr create --base main`.
