# Desktop versiya: tartib

Agentga: "`promptlar/desktop/00-DESKTOP-SHARTNOMA.md` ni o'qi, keyin `promptlar/desktop/<fayling>.md` ni bajar."

## Boshlashdan oldin
1. Dizaynerning v2 ishi commit qilinmagan (`agent/02-ui-ux-v2`). Uni tugatib commit qildiring va `main` ga qo'shing.
2. Minimal xona ekranini o'zingiz tasdiqlang.
3. `promptlar/desktop/` ni ham commit qiling, aks holda worktree'lar uni ko'rmaydi.

## Tartib
| Bosqich | Agentlar |
|---|---|
| 1 | 01 Arxitektor |
| 2 (parallel) | 02 Dizayner, 03 Piksel-art, 04 Lokal yadro |
| 3 (parallel) | 05 AI, 06 Frontend, 07 Ofis |
| 4 | 01 birlashtiradi |
| 5 | 09 Tarqatish, 10 QA, 11 Xavfsizlik |
| keyin, ixtiyoriy | 08 Ovoz |

Agent kam bo'lsa: dizayner = 02+03, frontend = 06+07, tekshiruvchi = 10+11.

## Bu kompyuter haqida
Ollama o'rnatilgan, lekin xotira 7 GB (tekshirilganda taxminan 1.4 GB bo'sh). Faqat kichik modellar (taxminan 1–3B) real: sekin va jiddiy kod yozishda zaif. Dastur ishlashini soxta provayder va API kaliti bilan tekshirish mumkin.
