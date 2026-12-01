# Promptlarni ishlatish tartibi

1. Bo'sh git repo oching, `00-CONTRACT.md` ni `docs/CONTRACT.md` qilib qo'ying va commit qiling.
2. Har agentga o'z faylini to'liq bering. Agent repoga kira olmasa, `00-CONTRACT.md` ni ham birga bering.
3. Har agent alohida branch yoki worktree'da ishlasin.

| Bosqich | Agentlar | Boshlash sharti |
|---|---|---|
| 1 | 01 Arxitektor (A) | yo'q |
| 2 (parallel) | 02 UI/UX, 03 Piksel-art, 04 Backend, 09 DevOps | 1 birlashgan |
| 3 (parallel) | 05 AI, 06 Frontend, 07 Dunyo, 08 Ovoz | 2-bosqich birlashgan |
| 4 | 01 Arxitektor (B) | 3 tugagan |
| 5 (parallel) | 10 QA, 11 Xavfsizlik | 4 tugagan |
| 6 | Xato egalari tuzatadi, keyin 10 va 11 qayta | topilmalar bor |

## Sizdan kerak bo'ladi
LLM kaliti (3-bosqich), STT/TTS kaliti (08), Google kirish ma'lumoti (04), xosting tanlovi (09). Kalitlarni promptga yozmang, `.env` ga o'zingiz qo'ying.

## Agentlaringiz kamroq bo'lsa
Rollarni birlashtiring, lekin fayllarni bittalab, shu tartibda bering:

| Agent | Promptlar |
|---|---|
| Asosiy agent | 01 |
| UI/UX dizayner | 02, 03 |
| Backend | 04, 09 |
| AI | 05, 08 |
| Frontend | 06, 07 |
| Tekshiruvchi | 10, 11 |
