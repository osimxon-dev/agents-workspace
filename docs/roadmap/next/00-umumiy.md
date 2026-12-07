# Keyingi raund: umumiy qoidalar (hamma agent avval shuni o'qiydi)

## Holat (2026-12-03)

Tayyor va `main` da: ofis (1-3 bosqich), art (MetroCity qatlamlari, zonali ofis), haqiqiy Claude ishchilari, guruh chati G0-G8 (chat, bitta agent, ko'p agent, reja/vazifa, chegaralar, To'xtat), xato jurnali, birinchi ochilishda tekshiruv.
Qolgan ishlar: pastdagi 6 ta md faylga bo'lingan. Har fayl bitta agentniki.

## Ishlash qoidalari (majburiy)

- **Bitta agent = bitta papka = bitta branch = bitta PR.** `git add -A` yo'q: faqat o'zgargan fayllarni nomi bilan qo'sh.
- Birinchi qadam: `git fetch && git merge origin/main`. Konflikt bo'lsa to'xta va ayt.
- Push: `git push -u origin <branch>` (oddiy `git push` emas).
- PR: `gh pr create --base main --title "..." --body "..."`. PR'ni birlashtirma, egasi birlashtiradi.
- Hisobot: `docs/reports/<nom>-next.md`: nima qilindi, qanday tekshirildi (buyruq va natija), nima qilinmadi.
- "Tayyor" faqat isbotlanganda. Sinalmagan narsani tayyor deb yozma.
- Repo **public**: hech qanday maxfiy kalit, token, uchinchi tomon rasmi (litsenziyasi tasdiqlanmagan) commit qilinmaydi.
- Haqiqiy `claude` sinovlari limit yeydi: faqat kerakli minimal sinov, bir vaqtda bitta agent.

## Tartib (bir vaqtda bitta)

| Raund | Fayl             | Agent                           | Branch                  |
| ----- | ---------------- | ------------------------------- | ----------------------- |
| 1     | 04-qa-hygiene.md | QA va tozalash                  | `agent/qa-hygiene`      |
| 2     | 01-runtime.md    | Runtime                         | `agent/runtime-next`    |
| 3     | 02-ui.md         | UI                              | `agent/ui-next`         |
| 4     | 03-release.md    | Qadoqlash                       | `agent/release-package` |
| 5     | 05-voice-v0.md   | Ovoz sinovi                     | `docs/voice-v0`         |
| keyin | 06-keyinroq.md   | CLI, ofis muharriri, ovoz V1-V4 | hozir boshlanmaydi      |

## Egasi qarorlari (agentlar hal qilmaydi, faqat tavsiya beradi)

1. Palitra: iliq (amber) yoki sovuq (ko'k).
2. Loyiha nomi "Olam" band emasligini tekshirish.
3. Litsenziya (MIT?) va README'dagi mualliflik.
4. MetroCity litsenziyasi yoki pullik to'plam (LimeZu). Chiqarish shundan keyin.
5. Ochiq repodagi uchinchi tomon rasmlari va tarixi: tarixni tozalash yoki reponi yopish (qaror sizniki, tarixni o'zgartirish xavfli).
6. "Suv ostidagi stansiya" mavzusi: qoladimi?
