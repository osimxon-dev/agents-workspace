# Ikki agent orasidagi interfeys (ikkalasi avval shuni o'qiydi)

Manba: `docs/ROADMAP.md` (nima qurilishi), `docs/CONTRACT.md` (umumiy qoidalar), `TOMORROWS-WORK.md` (spike va tavsif).
Yo'nalish: ofis **haqiqiy `claude` sessiyalarini** ko'rsatadi. Eski "Run/Task/Store + o'z provayderimiz" modeli bu yangi qatlamga zid kelmasin deb **o'chirilmaydi**, yangi qatlam ustiga qo'shiladi.

## Ustunlik (muhim)
Shu bosqichda **bu fayl `docs/CONTRACT.md` dan ustun**. `CONTRACT.md` ning §2 (orkestrator va provayderlar), §3 (o'zimizning fayl asboblari va papka chegarasi), §4 (Ollama/Anthropic provayderlari) **to'xtatilgan**: botlar endi haqiqiy `claude` sessiyalari. Kuchda qoladi: §5 Electron himoyasi, bot chati chegaralari, vazifa holat mashinasi, qulaylik, uch til. Eski kodni qayta ishlatsa bo'ladi, lekin ikkala ish vaqtini qurma.
Boshlashdan oldin tekshir: `docs/roadmap/00-interfeys.md` ishchi papkangda bormi. Yo'q bo'lsa, to'xta va foydalanuvchiga ayt.

## Asosiy talab: BITTA umumiy ofis
Hamma agent **bitta ofisda, bitta oynada, bitta canvas'da** ko'rinadi (har agent uchun alohida oyna yoki alohida ofis yo'q). Ofis oynaning asosiy qismini egallaydi; terminal tanlangan agent uchun yig'iladigan panel. Oynada bo'sh qora joy qolmaydi: har o'lchamda (1440×900 va ≤900px) tarkib butun balandlikni to'ldiradi.
Spike oynasi (agentga bitta oyna, kichik personaj, pastida bo'sh joy) faqat sinov edi; mahsulot shunday bo'lmaydi.

## Kim nimaga egalik qiladi
| Agent | Papkalar |
|---|---|
| **UI** (`01-ui-ux-agent.md`) | `apps/desktop/src/renderer`, `packages/tokens`, `packages/world`, `packages/assets`, `docs/design` |
| **Runtime** (`02-runtime-agent.md`) | `apps/desktop/src/main`, `apps/desktop/src/preload`, `apps/worker`, `packages/shared`, `spikes/` |

- `packages/shared` ni faqat **Runtime** o'zgartiradi. UI o'zgartirish kerak bo'lsa `docs/contract-requests/ui-<mavzu>.md` yozadi.
- UI hech qachon Node API ishlatmaydi; faqat `preload` orqali chiqarilgan metodlardan foydalanadi.
- Har agent o'z branchida (`agent/ui-...`, `agent/runtime-...`). `git add -A` ishlatilmaydi. Birinchisini boshqasi kutib o'tirmaydi: UI fixture bilan ishlaydi.

## Birinchi qadam: kelishilgan shakl
Runtime birinchi commitda `packages/shared/src/agents.ts` ni zod sxemalari bilan yaratadi va `packages/shared/fixtures/agents-demo.json` (hodisalar ketma-ketligi) qo'shadi. UI shu fixture bilan boshlaydi. Quyidagi shakl **boshlang'ich**; spike boshqacha natija ko'rsatsa Runtime o'zgartiradi va `docs/contract-requests/runtime-interfeys.md` ga yozadi.

### `AgentSession`
`id` (Claude sessiya UUID), `name`, `role`, `projectPath`, `spriteKey`, `status`, `activity?` (`{tool, target?}`), `contextLeftPct?`, `parentId?` (sub-agent), `isCoordinator`, `worktreePath?`, `startedAt`.

### Holatlar (`status`) va ofisdagi harakat
| status | Ofisda |
|---|---|
| `starting` | personaj paydo bo'ladi |
| `thinking` | joyida, fikr belgisi |
| `typing` | yozadi (Edit, Write) |
| `reading` | o'qiydi (Read, Grep, Glob) |
| `running` | buyruq belgisi (Bash) |
| `waiting_permission` | ruxsat pufagi |
| `waiting_input` | savol pufagi |
| `idle` | dam oladi |
| `exited` | personaj ketadi |
| `error` | xato belgisi |

Harakat faqat haqiqiy hodisadan; hodisa kelmasa "ishlayapti" ko'rsatilmaydi (v2 dizayn qoidasi).

### Hodisalar: main → renderer
`agent.added`, `agent.updated`, `agent.removed`, `terminal.data` (alohida tez kanal, `agentId` + matn), `permission.requested{id, agentId, tool, summary}`, `permission.resolved`, `chat.message`, `task.updated`, `file.changed{agentId, path, kind}`, `conflict.detected{path, agentIds}`, `usage.updated{perAgent, plan?}`, `doctor.result{checks[]}`.
Barcha hodisada `seq` (tartib raqami); UI uzilishdan keyin `agents.snapshot` so'rab holatni qayta oladi.

### Buyruqlar: renderer → main
`agent.spawn{projectPath, role?, name?, spriteKey?}`, `agent.kill`, `agent.resume{sessionId}`, `terminal.input{agentId, data}` (faqat foydalanuvchi o'zi terminalga yozgan), `terminal.resize`, `chat.send{text, mode}`, `permission.answer{id, allow}` (faqat spike hook orqali javob berish mumkinligini tasdiqlasa; aks holda UI foydalanuvchini terminalga yo'naltiradi), `change.revert{agentId, path?}`, `doctor.run`, `projects.list/add`, `settings.get/set`.

## Xavfsizlik chegarasi (ikkalasi)
- Renderer: `contextIsolation`, sandbox, CSP; terminal chiqishi **matn** sifatida ko'rsatiladi, HTML emas.
- Agent ishga tushirishda `--dangerously-skip-permissions` standart o'chiq.
- Foydalanuvchining global `~/.claude/settings.json` ga yozilmaydi; faqat sessiyaga `--settings`.
- Claude'ning kirish ma'lumotlari o'qilmaydi; faqat rasmiy `claude` CLI ishga tushiriladi.

## Qabul qilinmaydigan narsalar
Soxta ma'lumotni haqiqiydek ko'rsatish; sinalmagan narsani "tayyor" deyish; Pixel Agents fayl yoki rasmlarini ko'chirish.
