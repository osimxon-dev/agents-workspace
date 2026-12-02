# 2-agent: Runtime (haqiqiy Claude sessiyalari, jamoa serveri, xotira)

Avval `docs/roadmap/00-interfeys.md`, `docs/ROADMAP.md`, `TOMORROWS-WORK.md` (spike savollari) va `docs/CONTRACT.md` ni o'qi.
Egalik: `apps/desktop/src/main`, `apps/desktop/src/preload`, `apps/worker`, `packages/shared`, `spikes/`. Branch: `agent/runtime-<mavzu>`.

## 0. Spike (birinchi, hech narsa qurishdan oldin)
Spike boshqa agent tomonidan allaqachon boshlangan bo'lishi mumkin (`agent/spike-claude-cli`, `spikes/claude-cli`): avval shuni tekshir, takrorlama. Natijasiz davom etma. "Tekshirilmagan savollar"ning har biriga **dalil bilan** javob yoz:
1. `--settings` orqali hook'lar interaktiv rejimda ishlaydimi, hodisa maydonlari?
2. Hook orqali ruxsat so'roviga javob berish mumkinmi?
3. Foydalanuvchi xabarini agentga ishonchli yetkazish yo'li?
4. `--mcp-config` asboblari interaktiv sessiyada ko'rinadimi?
5. Parallel agentlar: alohida git worktree yoki umumiy papka?
Spike agentining hisoboti qayerda bo'lsa o'shani ishlat (foydalanuvchi uni chatdan senga tashlab berishi mumkin) va `docs/reports/runtime-spike.md` ga ko'chir. Sinovni foydalanuvchining **haqiqiy global hook'lari yoqiq** holda ham yurgiz (masalan ecc "Fact-Forcing Gate" birinchi Bash chaqiruvini to'xtatadi, Pixel Agents hook'lari ham bor) va ular xalaqit berishini yoz: boshqa foydalanuvchilarda ham o'zboshimcha hook'lar bo'ladi. Go/no-go qarorini foydalanuvchi qiladi.

## Bosqichlar (spike "go" bo'lgandan keyin)
1. **Interfeys:** `packages/shared/src/agents.ts` va `fixtures/agents-demo.json` (UI kutmasin, birinchi commit).
2. **A: ishchi qo'shish.** `node-pty` bilan `claude --session-id <uuid>` loyiha papkasida; `--settings`, `--mcp-config`, `--append-system-prompt`; pty chiqishi `terminal.data` kanaliga. `node-pty` ni Electron uchun yig'ish (hujjatdan tekshir, `allowBuilds`).
3. **B: holat.** Hook qabul qiluvchi lokal manzil (har ishga tushishda tasodifiy token; faqat 127.0.0.1); hodisa → `AgentSession.status`. Zaxira: `~/.claude/projects/*/<session>.jsonl` kuzatuvi. Terminalda boshqa joyda boshlangan sessiyalarni ham aniqlash.
4. **C: saqlash.** `SqliteStore` (`node:sqlite`), sessiyalar tarixi, `--resume`, dastur yopilib-ochilganda tiklash, loyihalar ro'yxati.
5. **D: jamoa serveri.** MCP server: `team_read`, `team_post`, `task_list`, `task_claim`, `task_done`, `ask_teammate`. Reja tekshiruvi va taqsimlash `apps/worker` dagi mavjud mantiqdan (BullMQ'siz). Xabar agentga faqat u bo'sh turganda yetkaziladi; ruxsat so'rovi ochiq paytda terminalga hech narsa yozilmaydi. Botdan botga xabar chegaralari (har biri obuna limitini sarflaydi).
6. **E:** ruxsatlar markazi (hodisa va, agar mumkin bo'lsa, javob), o'zgarishlar va qaytarish (git yordamida; foydalanuvchi o'z o'zgarishlarini yo'qotmaydi), to'qnashuv aniqlash, limit va kontekst ma'lumoti, Doctor tekshiruvlari (CLI bormi, kirilganmi, hook ishlayaptimi), jurnal.
7. **Qo'shimcha:** adapter interfeysi (boshqa CLI, Ollama) ko'rinishida; hozir amalga oshirilmaydi.

## Spike'da ko'rilgan muammo
Spike oynasidagi terminal matni buzilib chiqdi (harflar ikkilanib, qatorlar aralashgan). Ehtimol pty o'lchami (`cols/rows`) va xterm o'lchami mos emas yoki chiqish ikki marta yozilgan; sababini tekshir. `terminal.resize` to'g'ri ishlashi shart.

## Qoidalar
- Global `~/.claude/settings.json` va Claude kirish ma'lumotlariga tegilmaydi; Pixel Agents hook'lari bilan birga ishlashi kerak.
- Foydalanuvchining ruxsatisiz hech qanday buyruq ishga tushirilmaydi va `--dangerously-skip-permissions` yoqilmaydi.
- Tashqi tarmoq so'rovi va telemetriya yo'q (Doctor tekshiruvidan tashqari, uni foydalanuvchi bosganda).
- Ish `main` ga o'zi qo'shilmaydi; Pull Request ochiladi.

## Tayyor mezoni (bosqich bo'yicha)
- A: tugma → ~2 soniyada haqiqiy sessiya; terminal yopilsa `agent.removed`.
- B: fayl tahriri → `typing`; ruxsat so'rovi → `waiting_permission`; tugash → `idle`; sinov haqiqiy `claude` bilan (soxta hodisa bilan emas).
- C: dastur qayta ochilganda sessiyalar ro'yxatda va `--resume` ishlaydi.
- D: 3 agent bilan sinov: koordinator vazifa qo'yadi, boshqalar oladi, tsikl chegaradan oshmaydi.
- Har bosqichda test; ishlamagan yoki sinalmagan narsa hisobotda ochiq: `docs/reports/runtime-<bosqich>.md`.
