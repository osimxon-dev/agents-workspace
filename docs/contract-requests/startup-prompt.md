# Ishga tushishdan oldingi savol: `packages/shared` o'zgarishi, 2026-12-05

Faqat **qo'shimcha**, hech narsa o'chmagan va nomi o'zgarmagan.

- **`STARTUP_PROMPT_TOOL = 'agentlounge:startup'`** (yangi konstanta, `agents.ts`). Ishchi ishga tushgandan keyin `startupPromptMs` (standart 8 s) ichida `SessionStart` kelmasa, main `agent.updated` yuboradi: `{ status: 'waiting_input', activity: { tool: STARTUP_PROMPT_TOOL } }`. Ma'nosi: Claude ishga tushishdan oldin terminalda savol bermoqda (papkaga ishonch, birinchi ishga tushirishdagi mavzu tanlash yoki kirish). `SessionStart` kelganda `{ status: 'starting', activity: undefined }` keladi.
- Yangi hodisa ham, yangi maydon ham yo'q: mavjud `agent.updated`, `waiting_input` va `activity` ishlatiladi. Eski UI bu holatni oddiy "savol bor" deb ko'rsatadi.
- Renderer konstantaning nusxasini `apps/desktop/src/renderer/startup.ts` da saqlaydi, chunki `@agentlounge/shared` dan qiymat import qilinsa zod renderer bundle'iga tushadi. Ikkalasining tengligini `test/startup-prompt.test.ts` tekshiradi.
