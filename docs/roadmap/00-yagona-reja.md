# Olam: yagona reja (ikkala agent avval shuni o'qiydi)

Bu fayl avvalgi reja hujjatlari (git tarixida), interfeys hujjati va egasining oxirgi talablarini **bitta joyga** yig'adi. Holat: `docs/STATUS.md`, keyingi raund: `docs/roadmap/next/00-umumiy.md`.
Shu bosqichda bu fayl `docs/CONTRACT.md` dan **ustun**: CONTRACT §2 (orkestrator, provayderlar), §3 (o'z fayl asboblarimiz va papka chegarasi), §4 (Ollama/Anthropic) to'xtatilgan. Kuchda: §5 Electron himoyasi, bot chati chegaralari, vazifa holat mashinasi, qulaylik, uch til.
Boshlashdan oldin tekshir: shu fayl ishchi papkangda bormi. Yo'q bo'lsa to'xta va foydalanuvchiga ayt.

## 1. Maqsad

Pixel Agents'ga o'xshab **haqiqiy ishlaydigan** dastur, lekin o'zimizniki (fork emas, kod va grafika original) va undan yaxshiroq: terminalda haqiqiy `claude` sessiyalari ochiladi, hammasi **bitta piksel ofisda** personaj bo'lib ko'rinadi, chatda agentlar o'zaro gaplashadi va bitta buyruqni bo'lishib bajaradi.

## 2. Egasining qat'iy talablari

1. **Bitta umumiy ofis:** hamma agent bitta oynada, bitta canvas'da. Har agent uchun alohida oyna yoki ofis yo'q. Ofis oynaning asosiy qismini egallaydi, **pastda bo'sh qora joy qolmaydi** (1440×900 va ≤900px).
2. Haqiqiy ishlaydi, soxta emas: har harakat haqiqiy hodisadan.
3. Pixel Agents imkoniyatlariga teng, ulardan yaxshi, ustiga qo'shimcha.
4. Minimal qora dizayn (`docs/design/README.md`, `docs/roadmap/next/02-ui.md`): kam tugma, bitta urg'u, ichma-ich karta yo'q. Chapda chat, o'ngda ofis.
5. Uch til: o'zbek, ingliz, rus. Serversiz, xarajatsiz.
6. Repo to'liqligi bo'yicha Pixel Agents darajasiga intilamiz, lekin har fayl haqiqiy ish bajarishi kerak — bo'sh yoki to'ldiruvchi fayl yo'q.

## 3. Spike natijasi (2026-12-02, PR #9 git tarixida)

**Isbotlangan:** `--settings` bilan berilgan hook'lar interaktiv sessiyada ishlaydi (SessionStart, UserPromptSubmit, Pre/PostToolUse, PermissionRequest, Notification, Stop, SubagentStop); terminalga yozish agentni boshqaradi; `--mcp-config` asboblari ko'rinadi va chaqiriladi; `Write` → `typing`, `Stop` → `idle` haqiqiy sessiyada ishladi.
**Hal qilish kerak (xulosa shu bo'limda va `docs/reports/runtime-open-questions.md` da):**

- Agent band paytida terminalga yozilgan xabar darhol qabul qilinadi va navbatga tushadi → **navbatni o'zimiz yuritamiz**, faqat `Stop`/idle holatida yozamiz.
- Ruxsat so'rovi ochiq paytda yozish **sinalmagan**; qoida: yozmaymiz.
- `CLAUDE_CODE_*`, `CLAUDECODE`, `AI_AGENT` muhit o'zgaruvchilari tozalanmasa ishchi sessiya transkript yozmaydi.
- `node-pty` ni Electron uchun yig'ish (`@electron/rebuild`) tarmoq xatosi berdi; ishlagan yo'l: PTY alohida oddiy `node` jarayonida (`ptyhost.js`), Electron main `fork()` orqali gaplashadi.
- MCP asbobi birinchi chaqiruvda ruxsat so'raydi.
- `claude -w` (worktree) yangi papkada "trust" dialogi qabul qilinmaguncha ishlamaydi; worktree'lar o'zi tozalanmaydi. Standart: umumiy papka; worktree keyinroq ixtiyoriy.
- `SubagentStop` ni idle belgisi qilib bo'lmaydi; Stop ishlatiladi.
- Terminal matni spike oynasida buzilib chiqdi (o'lcham mosligi gumon).
  **Sinalmagan:** hook orqali ruxsatga javob berish, `--resume`, 2+ parallel sessiya, 7 GB xotirada yuk, Pixel Agents hook'lari bilan birga ishlash, `SessionEnd`, Windows/macOS.

## 4. Qarorlar

- Electron: main'da boshqaruv, renderer'da UI (Node yo'q; faqat `preload` API).
- Agent = `claude --session-id <uuid>` + sessiyaga xos `--settings` (hook'lar), `--mcp-config` (jamoa serveri), `--append-system-prompt` (rol). Global `~/.claude/settings.json` ga tegilmaydi. `--dangerously-skip-permissions` standart o'chiq.
- Holat: avval hook'lar (127.0.0.1, har ishga tushishda tasodifiy token); zaxira: `~/.claude/projects/*/<session>.jsonl`.
- Jamoa chati: MCP "team" serveri (`team_read`, `team_post`, `task_list`, `task_claim`, `task_done`, `ask_teammate`). Reja tekshiruvi va taqsimlash `apps/worker` dagi mavjud mantiqdan (BullMQ'siz). Botdan botga xabar chegaralari majburiy.
- Saqlash: `node:sqlite`. Faqat rasmiy `claude` CLI ishga tushiriladi, uning kirish ma'lumotlari o'qilmaydi, telemetriya yo'q.
- Boshqa CLI va Ollama: adapter interfeysi qoldiriladi, hozir qurilmaydi.

## 5. Egalik

| Agent          | Papkalar                                                                                           |
| -------------- | -------------------------------------------------------------------------------------------------- |
| **1. UI/UX**   | `apps/desktop/src/renderer`, `packages/tokens`, `packages/world`, `packages/assets`, `docs/design` |
| **2. Runtime** | `apps/desktop/src/main`, `apps/desktop/src/preload`, `apps/worker`, `packages/shared`              |

`packages/shared` ni faqat Runtime o'zgartiradi (UI so'rovni `docs/contract-requests/ui-<mavzu>.md` ga yozadi). Har agent o'z branchida; `git add -A` yo'q; o'zgarish Pull Request bilan `main` ga.

## 6. Interfeys (boshlang'ich; Runtime birinchi commitda `packages/shared/src/agents.ts` va `fixtures/agents-demo.json` qiladi)

**`AgentSession`:** `id` (sessiya UUID), `name`, `role`, `projectPath`, `spriteKey`, `status`, `activity?{tool,target?}`, `contextLeftPct?`, `parentId?`, `isCoordinator`, `worktreePath?`, `startedAt`.

| Hook hodisasi                 | `status`             | Ofisda                 |
| ----------------------------- | -------------------- | ---------------------- |
| SessionStart                  | `starting`           | personaj paydo bo'ladi |
| UserPromptSubmit, PostToolUse | `thinking`           | joyida, fikr belgisi   |
| PreToolUse Edit/Write         | `typing`             | yozadi                 |
| PreToolUse Read/Grep/Glob     | `reading`            | o'qiydi                |
| PreToolUse Bash               | `running`            | buyruq belgisi         |
| PermissionRequest             | `waiting_permission` | ruxsat pufagi          |
| Notification `idle_prompt`    | `waiting_input`      | savol pufagi           |
| Stop                          | `idle`               | dam oladi              |
| pty tugadi                    | `exited`             | personaj ketadi        |
| xato                          | `error`              | xato belgisi           |

**Main → renderer:** `agent.added|updated|removed`, `terminal.data`, `permission.requested|resolved`, `chat.message`, `task.updated`, `file.changed`, `conflict.detected`, `usage.updated`, `doctor.result`; hammasida `seq`, uzilgandan keyin `agents.snapshot`.
**Renderer → main:** `agent.spawn{projectPath,role?,name?,spriteKey?}`, `agent.kill`, `agent.resume{sessionId}`, `terminal.input`, `terminal.resize`, `chat.send{text,mode}`, `permission.answer` (faqat hook orqali javob mumkin bo'lsa; aks holda foydalanuvchi terminalga yo'naltiriladi), `change.revert`, `doctor.run`, `projects.list|add`, `settings.get|set`.

## 7. Imkoniyatlar

**Tenglik (Pixel Agents'da bor):** personaj har agent uchun; jonli faoliyat; sub-agentlar alohida personaj; ruxsat/tugadi pufagi va signal; sessiyalarni davom ettirish; papkalar ro'yxati; kontekst va limit ko'rsatkichi; terminalda boshlangan sessiyalarni ko'rsatish; ofis muharriri (pol, devor, mebel, zonalar, JSON); personaj yasash; tashqi asset to'plamlari; keyin: brauzer/telefon, radio.
**Yaxshiroq (taxmin; Pixel Agents kodi o'qilmagan, kamchiliklarini o'zingiz sinab tasdiqlang):**

1. Guruh chati va jamoa serveri
2. Ruxsatlar markazi (hamma so'rov bitta ro'yxatda)
3. To'qnashuvdan himoya (ikki agent bitta faylga tegsa ogohlantirish)
4. O'zgarishlar, diff va qaytarish (git yordamida)
5. Xarajat va limit nazorati
6. Vaqt chizig'i va qayta ko'rish
7. Doctor: Claude Code o'rnatilgan, kirilgan, hook ishlaydi
8. Tayyor jamoalar va rollar
9. Qulaylik (agentlar ro'yxati matnda, klaviatura, kamaytirilgan harakat)
10. Uch til; 11. minimal qora dizayn; 12. qayta tiklash; 13. maxfiylik; 14. klaviatura yorliqlari
    **Qo'shimcha (keyin):** ovoz bilan buyruq; GitHub issue'dan vazifa va PR; boshqa CLI'lar va Ollama; do'stlar bilan umumiy xona.

## 8. Bosqichlar

| Bosqich | Mazmuni                                                                   | Tayyor mezoni                                                                            |
| ------- | ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| A       | ishchi qo'shish                                                           | tugma → ~2 s da haqiqiy sessiya, bitta ofisda personaj; terminal yopilsa personaj ketadi |
| B       | jonli holat                                                               | tahrir → typing; ruxsat → pufak; tugadi → idle; haqiqiy `claude` bilan sinalgan          |
| C       | saqlash                                                                   | qayta ochilganda sessiyalar ro'yxatda, `--resume` ishlaydi                               |
| D       | guruh chati                                                               | koordinator vazifa qo'yadi, boshqalar oladi, chegaradan oshmaydi (3 agent bilan)         |
| E       | ruxsatlar markazi, o'zgarishlar, to'qnashuv, limit, vaqt chizig'i, Doctor | har biri sinov ssenariysi bilan                                                          |
| E+      | ofis muharriri, personaj yasash                                           | original grafika                                                                         |
| keyin   | telefon, radio, ovoz                                                      |                                                                                          |

## 9. Cheklovlar

- Claude Pro limiti parallel agentlarda tez tugaydi; bu kompyuterda (7 GB) 2-3 agent real. Har bot xabari limitni sarflaydi.
- Foydalanuvchida o'rnatilgan va kirilgan Claude Code bo'lishi kerak. Tarqatishdan oldin Anthropic shartlari tekshiriladi.
- Grafika original (Pixel Agents PNG'lari ko'chirilmaydi, ularning rasmlarida tashqi to'plam litsenziyasi bor). Kod o'zimizniki; biror fayl ko'chirilsa MIT yozuvi saqlanadi.
- Ayrim sinalmagan narsalar yuqorida ro'yxatda; sinalmagan narsani "tayyor" deb yozmang.

## 10. Hisobot

Har bosqichdan keyin `docs/reports/<ui|runtime>-<bosqich>.md`: nima qilindi, qanday tekshirildi (buyruq va natija), nima qilinmadi. UI uchun 1440px va ≤900px skrinshot.
