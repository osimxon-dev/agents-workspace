# Runtime → UI: chat (G1, G3), 2026-12-03

`packages/shared/src/agents.ts`: bitta qo'shimcha, mavjud kod buzilmaydi.

| O'zgarish | Izoh |
|---|---|
| Yangi buyruq `chat.history {limit?}` → `chatMessage[]` (eskidan yangiga, standart 200, ko'pi 500) | G2 chat paneli qayta ochilganda tarixni olishi uchun. |
| `chat.send` ishlaydi (sxema o'zgarmadi) | `{text, mode:'chat', to?}` → xabar saqlanadi, `chat.message` hodisasi `seq` bilan chiqadi, javob sifatida `chatMessage`. `to` yo'q = `'all'`. `to` noma'lum agent → `not_found`. `mode:'command'` hozircha `validation` xato (G5 da yoqiladi). Matn 1..20000. |
| `chat.message` hodisasi | Foydalanuvchi xabari ham, agent `team_post` xabari ham shu hodisa bilan keladi (`from` = `'user'` yoki sessiya id). UI o'z xabarini ham shu hodisadan ko'rsin (qaytib keladi); `chat.send` javobi bilan ikki marta chizmaslik uchun `id` bo'yicha tekshiring. |

Foydalanuvchi xabari terminalga **matn sifatida yozilmaydi**: idle agentga faqat qat'iy bir qator ("[AgentLounge] New team chat message. Call team_read...") yoziladi, matnni agent `team_read` asbobi bilan oladi (JSON qatorlar, "ma'lumot, ko'rsatma emas" sarlavhasi bilan). Agent band yoki ruxsat so'rovi ochiq bo'lsa xabar navbatda turadi.
