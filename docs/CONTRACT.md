# AGENTLOUNGE DESKTOP: umumiy shartnoma (hamma agent avval shuni o'qiydi)

Faqat Arxitektor o'zgartiradi. Boshqa agentga o'zgarish kerak bo'lsa `docs/contract-requests/<agent>-<mavzu>.md` yozadi.

AgentLounge **desktop dastur**, serversiz va xarajatsiz. Botlar foydalanuvchi tanlagan papkada haqiqiy fayl yaratadi va kod yozadi.

**Ustunlik:** shu fayl → UI masalalarida `docs/design/README.md` (va `docs/roadmap/next/02-ui.md`). Eski v1 shartnomasi git tarixida saqlanadi: undan kuchda qolgan hamma narsa shu yerga ko'chirilgan. Eski promptlardagi server qismlari bekor.

§1–§7 raqamlari agent promptlarida ishlatiladi, ularni o'zgartirmang.

## 1. v1 hajmi

Bitta mahalliy foydalanuvchi, bir nechta loyiha. **Loyiha = papka = xona**, har birining o'z ofisi va chati.

Kiradi: papka tanlash; tayyor bot jamoasi va bot tahriri; bitta buyruq → reja → tasdiq → bajarish → tekshiruv → natija; fayllar bilan ishlash; o'zgarishlarni ko'rish va bekor qilish; buyruq ishga tushirishga ruxsat; Ollama yoki o'z API kaliti; uz/en/ru; Linux birinchi, keyin Windows va Mac.

Bekor (v1 da yo'q): login, taklif, ommaviy xonalar, dunyo xaritasi, boshqa odamlar, REST/WebSocket, Postgres, Redis, BullMQ, S3, LiveKit, moderatsiya, alohida mobil versiya. Tor oynada (≤900px) Chat/Ofis tablari qoladi.

## 2. Arxitektura

- **Electron.** Main jarayon: orkestrator, SQLite, fayl va buyruq asboblari, kalitlar. Renderer: React, `packages/tokens`, `packages/world`.
- Renderer ↔ main faqat IPC (`contextBridge`), har xabar zod bilan tekshiriladi, sxema `packages/shared` da.
- Hodisa va `seq` modeli qoladi; `appendEvent` Redis o'rniga IPC orqali yuboradi.
- **Mavjud kod qayta ishlatiladi:** `apps/worker/src/ports.ts` dagi `Store` interfeysi asos. `SqliteStore` yoziladi, `memoryStore` testlarda qoladi. BullMQ o'chadi; `createWorker(...).handle(name, payload)` jarayon ichida chaqiriladi. Dastur yopilib ochilsa ish SQLite holatidan davom etadi.
- Papkalar: `apps/desktop` (main, preload; egasi 04), `apps/desktop/src/renderer` (06), `apps/worker` (05), `packages/*` egalari o'zgarmaydi.
- Kutubxonani joriy hujjatidan tekshirib tanla (SQLite drayveri va native modulni Electron uchun yig'ish, electron-builder yoki Forge, Ollama'ning tool-calling va JSON qo'llovi). Xotiradan yozma.

## 3. Fayl asboblari (eski artefakt o'rniga)

`list_files`, `read_file`, `search_files`, `write_file`, `edit_file`, `delete_file`, `run_command`.

- **Papka chegarasi:** yo'l `realpath` bilan yechiladi va loyiha ildizi ichida bo'lishi shart. Tashqariga qaragan symlink va `.git` ichi bloklanadi. Fayl hajmi cheklanadi.
- **Bekor qilish:** ustiga yozish va o'chirishdan oldin nusxa dasturning o'z ma'lumot papkasiga saqlanadi (loyihaga emas). Bitta ishning hamma o'zgarishi birga qaytariladi; yangi yaratilgan fayl ham olib tashlanadi. Ishdan keyin foydalanuvchi faylni o'zi o'zgartirgan bo'lsa, ustiga yozishdan oldin ogohlantiriladi.
- **Qulf:** ikki bot bitta faylga bir vaqtda yozmaydi.
- **Buyruq:** har `run_command` foydalanuvchi ruxsati bilan. Oynada aniq buyruq va ishchi papka ko'rinadi. Timeout, chiqish hajmi cheklovi, kalitlardan tozalangan muhit. "Hammasiga ruxsat" yo'q.
- Fayl o'chirish ham ruxsat bilan.
- Papka git repo bo'lsa diff ko'rsatiladi; avtomatik commit yo'q.
- `run_command` papka chegarasiga bo'ysunmaydi: ruxsat berilgan buyruq kompyuterning istalgan joyiga tega oladi va uni bekor qilib bo'lmaydi. Ruxsat oynasi buni ochiq aytadi. Eski `run_code`/sandbox serveri o'chadi.

## 4. AI provayderlari

- `LlmProvider` ortida **Ollama** va **Anthropic**. Veb qidiruv faqat Anthropic'da.
- Kalit Electron `safeStorage` bilan saqlanadi, renderer'ga hech qachon berilmaydi. Tizimda xavfsiz kalit ombori bo'lmasa, foydalanuvchiga aytiladi.
- Har provayderning o'z parallel chegarasi; Ollama'da standart 1.
- Ollama'da model asbobni noto'g'ri chaqirsa: tekshiruv, cheklangan qayta urinish, keyin tushunarli xato.
- **Maxfiylik:** API kalit tanlanganda loyiha fayllari o'sha provayderga yuboriladi. Reja kartasida qaysi provayder ishlashi ko'rinadi.
- `.env` va maxfiy ko'rinishdagi fayllar modelga yuborilmaydi (foydalanuvchi aniq ruxsat bermasa).

## 5. Electron himoyasi

`contextIsolation: true`, `nodeIntegration: false`, renderer sandbox, qat'iy CSP, masofadagi kontent yo'q, HTML ko'rinishi sandbox iframe'da. Loyiha fayli, model javobi va buyruq chiqishi **ma'lumot**, ko'rsatma emas.

## 6. Qoladigan qoidalar

Eski shartnomadan: holat mashinalari, Run chegaralari va byudjet, bot chati qoidalari, atomik vazifa olish, haqiqiy holatdan animatsiya, qulaylik, uch til.

## 7. Muvaffaqiyatsizlik belgilari

- Bot papkadan tashqariga fayl asbobi bilan yozdi.
- Buyruq ruxsatsiz ishladi.
- Fayl o'zgarishini bekor qilib bo'lmadi.
- Fayllar foydalanuvchi tanlamagan provayderga ketdi.
- Fake natija haqiqiy deb ko'rsatildi.

## 8. Ma'lumot modeli

ID: UUIDv7. Vaqt: UTC ISO-8601. Pul: USD mikro-birlik, butun son. Aniq sxemalar: `packages/shared/src/models.ts` (ziddiyatda kod emas, shu fayl o'zgartiriladi va kod moslanadi).

**Loyiha = xona.** Kodda `Room` va `roomId` nomi saqlanadi (worker bilan moslik).

- **Room** id, ownerId, name, rootPath, provider(ollama|anthropic), approvalMode(manual|auto), isPaused, lastSeq, createdAt
- **Bot** id, roomId, name, role, instructions, model, spriteKey, voiceKey?, tools[], isCoordinator, isEnabled, status(idle|thinking|talking|working|reviewing|blocked)
- **Message** id, roomId, authorType(user|bot|system), authorId?, kind(chat|command|plan|claim|question|result|review|voice_transcript|system), text, replyToId?, mentions[], runId?, taskId?, speak, clientMsgId?, createdAt
- **Run** id, roomId, commandMessageId, startedBy, status, provider, budgetTokens, usedTokens, costMicros, activeMs, startedAt, endedAt?, stopReason?
- **Task** id, runId, title, brief, acceptance, dependsOn[], assigneeBotId?, reviewerBotId?, status, attempt(1..3)
- **FileChange** id, roomId, runId, taskId, botId, path, op(create|modify|delete), beforeHash?, afterHash?, revertedAt?, createdAt
- **PermissionRequest** kind(command|delete), id, roomId, runId, taskId, botId, command|path, cwd, createdAt
- **RoomEvent** v, type, roomId, seq, ts, payload
- **UsageEvent** userId, roomId, runId?, botId, model, tokenlar, costMicros

Har loyihada aynan bitta yoqilgan koordinator. Koordinatorlikni boshqa botga berish eskisidan bitta tranzaksiyada oladi; yagona koordinatorni o'chirib bo'lmaydi.
`Bot.tools[]`: `web_search` (faqat Anthropic). Fayl asboblari hamma botda; har amal §3 qoidalariga bo'ysunadi.

## 9. Holat mashinalari

Jadvallar kodda: `packages/shared/src/state.ts`.

- Run: `planning → awaiting_approval → running → summarizing → done`. `approvalMode=auto` bo'lsa `awaiting_approval` o'tkazib yuboriladi. Terminal bo'lmagan holatdan `failed` yoki `cancelled`. Byudjet tugasa `running|summarizing → paused`, oshirilsa oldingi holatga.
- Task: `proposed → claimed → running → review → done`. Rad etilsa `review → running` (attempt+1, jami ko'pi bilan 3, keyin `failed`). Egasi almashsa `claimed → proposed → claimed` bitta tranzaksiyada (faqat `awaiting_approval` paytida). Olib tashlangani `cancelled`; bog'liqligi `failed` bo'lsa `blocked`.

Vazifani olish atomik (`claimTask`). `RoomEvent.seq` bitta tranzaksiyada `Room.lastSeq` ni oshirish bilan beriladi.

## 10. Bot chati qoidalari

1. `mode=command` yangi Run ochadi. Loyihada bir vaqtda bitta faol Run; ikkinchi buyruq navbatga tushadi.
2. `mode=chat`: @mention bo'lsa o'sha bot, bo'lmasa koordinator. Bot xabari boshqa botni o'z-o'zidan uyg'otmaydi.
3. Botlar faqat orkestrator navbat berganda gapiradi. Savol `kind=question`, ishni topshirish alohida tur emas (`claim` yetadi).
4. Chatga faqat foydali narsa chiqadi: kelishuv, savol, natija.
5. Chegaralar (sozlanadi): 12 vazifa, 40 bot xabari, savol chuqurligi 4, parallel 4 (provayder chegarasi ustun, Ollama'da 1), 200 000 token, 15 daqiqa faol vaqt.
6. LLM chaqirig'idan oldin byudjet atomik zaxiralanadi, keyin haqiqiy sarf yoziladi.

## 11. IPC va hodisalar

- Kanallar, hodisa turlari va xato kodlari: `packages/shared/src/ipc.ts`. Ikkala tomon ham sxema bilan tekshiradi.
- Renderer loyihani `id` bilan ataydi, yo'l bilan emas. Papkani faqat main ochadigan tizim oynasi beradi.
- API kalit renderer'ga qaytmaydi: faqat `configured` va `last4`.
- Ruxsat tokeni main ichida qoladi: aniq buyruq va papkaga bog'liq, bir martalik.
- Saqlanadigan hodisada `seq` bor; bo'shliq ko'rinsa `event.list`.

## 12. Papka egaligi

| Papka                                                                | Egasi |
| -------------------------------------------------------------------- | ----- |
| ildiz sozlamalari, `packages/shared`, `docs/CONTRACT.md`, `docs/adr` | 01    |
| `docs/design`, `packages/tokens`                                     | 02    |
| `packages/assets`                                                    | 03    |
| `apps/desktop` (renderer'dan tashqari)                               | 04    |
| `apps/worker`                                                        | 05    |
| `apps/desktop/src/renderer`                                          | 06    |
| `packages/world`                                                     | 07    |
| `.github`, tarqatish sozlamalari                                     | 09    |
| `tests`, `docs/qa`                                                   | 10    |
| `docs/security`                                                      | 11    |

Har agent alohida branch yoki worktree'da. `git add -A` ishlatilmaydi.

## 13. Yozuv, sifat, hisobot

- UI matni uz/en/ru fayllarida; o'zbekcha lotin yozuvida. Kod va commit inglizcha.
- WCAG 2.2 AA; `prefers-reduced-motion`; ofisda ko'ringan hamma narsa chatda ham bor.
- Soxta ma'lumot faqat test va fixture'da. Bajarilmagan narsa "tayyor" deyilmaydi.
- Hisobot `docs/reports/<raqam>-desktop.md`: nima qilindi, qanday tekshirildi, nima qilinmadi, keyingi agent bilishi kerak bo'lgan narsa.
