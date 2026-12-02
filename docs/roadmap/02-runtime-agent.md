# 2-agent: Runtime (haqiqiy Claude sessiyalari, jamoa serveri, xotira)

Avval `docs/roadmap/00-yagona-reja.md` (u `docs/CONTRACT.md` dan ustun) va `spikes/claude-cli/FINDINGS.md` ni o'qi. Fayl yo'q bo'lsa to'xta va ayt.
Egalik: `apps/desktop/src/main`, `apps/desktop/src/preload`, `apps/worker`, `packages/shared`, `spikes/`. Branch: `agent/runtime-core`.

## Boshlang'ich kod
Spike allaqachon bajarilgan (**qayta qilma**): `spikes/claude-cli` (branch `agent/spike-claude-cli`). Ishlaydigan qismlar: `session.js` (sessiya ochish, hook qabul qiluvchi lokal server, muhitni tozalash), `ptyhost.js` (PTY alohida `node` jarayonida), `mcp-team.js` (jamoa serveri namunasi). Ularni TypeScript'ga o'tkazib `apps/desktop/src/main` ga ko'chir, spike papkasi o'zgarishsiz qoladi.

## Spike'dan o'rganilganlar (majburiy)
1. Hook'lar `--settings` bilan; foydalanuvchining global sozlamasiga tegilmaydi.
2. Muhitdan `CLAUDE_CODE_*`, `CLAUDECODE`, `AI_AGENT` olib tashlanadi, aks holda transkript yozilmaydi.
3. Xabar faqat `Stop`/idle'da terminalga yoziladi; navbatni o'zing yuritasan; ruxsat so'rovi ochiqda yozilmaydi.
4. PTY: `@electron/rebuild` ishlamasa `ptyhost` yo'li. Qaysi biri ishonchli ekanini tekshirib tanla.
5. `SubagentStop` idle emas; ruxsatni `PermissionRequest` hook bilan aniqla, ekran matnini emas.
6. MCP asbobi birinchi chaqiruvda ruxsat so'raydi: `--allowedTools` kabi yo'lni hujjatdan tekshir.
7. Terminal matni buzilishi (ikkilanish) ni tekshir: pty `cols/rows` va xterm o'lchami mosligi, `terminal.resize`.
8. Standart: umumiy papka; `claude -w` ixtiyoriy, "trust" va tozalash muammolari bilan.

## Hali javobsiz (qurishdan oldin kichik sinov, natijani `docs/reports/runtime-open-questions.md` ga yoz)
Hook orqali ruxsatga javob berish mumkinmi? `--resume`; 2-3 parallel sessiya va 7 GB xotira; `SessionEnd`; Pixel Agents hook'lari bilan birga; foydalanuvchining global hook'lari (masalan ecc "Fact-Forcing Gate") xalaqit beradimi.

## Bosqichlar
1. **Interfeys:** `packages/shared/src/agents.ts` (zod) va `fixtures/agents-demo.json`. **Birinchi commit**, UI kutmasin.
2. **A:** ishchi qo'shish, `terminal.data/input/resize`, `agent.kill`.
3. **B:** hook → `AgentSession.status` (00 dagi jadval), JSONL zaxira, terminalda boshqa joyda boshlangan sessiyalarni aniqlash.
4. **C:** `SqliteStore`, tarix, `--resume`, qayta ochilganda tiklash, loyihalar ro'yxati.
5. **D:** jamoa MCP serveri; reja tekshiruvi va taqsimlash `apps/worker` dan (BullMQ'siz); botdan botga xabar chegaralari.
6. **E:** ruxsatlar markazi (hodisa va, mumkin bo'lsa, javob), o'zgarishlar va qaytarish (git yordamida; foydalanuvchining o'z o'zgarishi yo'qolmaydi), to'qnashuv aniqlash, limit va kontekst, Doctor, jurnal.
7. Adapter interfeysi (boshqa CLI, Ollama): faqat interfeys.

## Qoidalar
Ruxsatsiz buyruq ishga tushirilmaydi; `--dangerously-skip-permissions` yoqilmaydi; telemetriya yo'q; ish `main` ga Pull Request bilan; `git add -A` yo'q; sinalmagan narsa "tayyor" deb yozilmaydi.

## Tayyor mezoni
A: tugma → ~2 s da haqiqiy sessiya, terminal yopilsa `agent.removed`. B: tahrir → `typing`, so'rov → `waiting_permission`, tugash → `idle`, **haqiqiy `claude` bilan**. C: qayta ochilganda sessiyalar va `--resume`. D: 3 agent bilan koordinator vazifa qo'yadi, boshqalar oladi, tsikl chegaradan oshmaydi. Har bosqichda test; hisobot `docs/reports/runtime-<bosqich>.md`.
