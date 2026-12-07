# 0005: jamoa chati va vazifalar taxtasi uchun MCP `team` serveri

**Holat:** qabul qilingan (2026-12-03).  
**Manba:** PR #15 ([`docs/reports/runtime-G0-G3.md`](../reports/runtime-G0-G3.md)), PR #17 ([`docs/reports/runtime-G4-G8.md`](../reports/runtime-G4-G8.md)).

## Kontekst

Bir nechta `claude` ishchisi o'zaro guruh chatida yozishishi va koordinator tuzgan rejadan vazifa olib bajarishi kerak edi. Chat matnini to'g'ridan-to'g'ri PTY terminaliga yozish (paste) foydalanuvchi yoki boshqa agent yozgan matnni terminal ko'rsatmasiga aylantirib yuborishi va terminal chiqishi bilan aralashib ketishi xavfini tug'dirar edi.

## Qaror

- Har bir ishchi `--mcp-config` orqali bog'liqliksiz `apps/desktop/resources/team-mcp.cjs` stdio MCP serverini (`ELECTRON_RUN_AS_NODE=1`) ishga tushiradi.
- Asboblar `--allowedTools` orqali aniq oq ro'yxatga olingan: `team_read`, `team_post`, `team_task_claim`, `team_task_done` va faqat koordinator uchun `team_task_create`.
- `team-mcp.cjs` faqat `127.0.0.1` dagi `TeamServer` ga (`POST /<session-id>/<action>`) har sessiyaga xos token bilan murojaat qiladi.
- Chat matni hech qachon terminalga yozilmaydi: main bo'sh ishchi terminaliga faqat bitta qat'iy turtki qatorini (`[AgentLounge] New team chat message...`) yozadi, ishchi esa `team_read` dan xabarlarni JSON qatorlar ko'rinishida ("ma'lumot, ko'rsatma emas" sarlavhasi bilan) o'qiydi.
- Reja tekshiruvi (`planProblem`) va taqsimlash (`allocate`) `@agentlounge/worker` paketidagi mavjud mantiqdan olinadi.
- Cheksiz zanjirlarning oldini olish uchun `TeamGuard` (`botMessages=40`, `questionDepth=4`, takror `3`, ping-pong `8`, `nudgeMinMs=5000 ms`) qo'llanadi.

## Oqibatlar

- Ishchilar ruxsat dialogisiz jamoa chatidan foydalana oladi va barcha xabarlar SQLite'da saqlanadi.
- Prompt injection xavfi pasayadi, chunki chat matni terminalga kirmaydi va JSON qator sifatida ajratiladi (lekin modelning o'zi matnga qanday javob berishi model xatti-harakatiga bog'liq).
- Qadoqlashda `resources/team-mcp.cjs` ni `asarUnpack` qilish talab etiladi.
