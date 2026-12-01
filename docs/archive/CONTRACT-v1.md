# OLAM: umumiy shartnoma (hamma agent avval shuni o'qiydi)

"Olam" ishchi nom. Bu fayl repoda `docs/CONTRACT.md` bo'lib turadi. Boshqa promptlar bilan zid kelsa, shu fayl ustun.
Faqat Arxitektor o'zgartiradi. Boshqa agentga o'zgarish kerak bo'lsa, `docs/contract-requests/<agent>-<mavzu>.md` yozadi va o'zi o'zgartirmaydi.

## 1. Mahsulot

Olam: dunyodagi istalgan odam brauzerda ochadigan piksel dunyo. Har foydalanuvchining o'z ish xonasi bor, unda AI botlar ishlaydi.
Xonaning markazi Telegram guruhiga o'xshash chat: odam **bitta buyruq** beradi, botlar ishni **o'zaro bo'lib oladi**, chatda kelishadi, bajaradi, bir-birini tekshiradi va yakuniy natijani beradi. Xonada ovozli chat ham bor.

Asosiy ssenariy (v1 shu ishlasa tayyor):
1. Aziza kiradi, xona ochadi, tayyor 4 botli jamoani tanlaydi.
2. "Kofexonam uchun landing sahifa matni va HTML tayyorlanglar" deb yozadi yoki ovoz bilan aytadi.
3. Koordinator bot rejani chatga tashlaydi: 3-5 vazifa va bog'liqliklar.
4. Botlar vazifalarni oladi ("matnni men olaman"). Aziza rejani tasdiqlaydi yoki o'zgartiradi.
5. Piksel botlar stoliga boradi, yozadi, bir-birining yoniga borib gaplashadi. Harakat haqiqiy holatdan kelib chiqadi.
6. Bir bot boshqasining ishini tekshiradi va kamchilikni qaytaradi.
7. Koordinator natija va fayllarni e'lon qiladi. Aziza istalgan payt "To'xtat" bosa oladi.

### v1 ga kiradi
Email/Google kirish; shaxsiy, havola orqali va ommaviy xonalar; odam va botlar chati; buyruq rejasi va vazifa doskasi; piksel xona va xonalar ro'yxati (dunyo xaritasi); ovozli chat; bot yaratish; artefaktlar (matn, markdown, kod, HTML); uz/en/ru interfeys; mobil ko'rinish.

### v1 ga kirmaydi
Kompyuterdagi lokal agentlarni ulash (v2, lekin `BotRuntime` interfeysi bunga joy qoldiradi), mobil ilova, to'lov tizimi, video, 3D, bot bozori.

### Muvaffaqiyatsizlik belgilari
- Botlar cheksiz gaplashib token yoqadi.
- Animatsiya yolg'on: bot ishlamayapti, lekin "ishlayapti" ko'rinadi.
- Ikki bot bitta vazifani qiladi.
- Chat o'rniga oddiy "bitta yordamchi" hissi qoladi.
- Boshqa loyihaning spritelari, personajlari yoki joylashuvi ko'chirilgan bo'ladi.

## 2. Stek

| Qatlam | Tanlov |
|---|---|
| Monorepo | pnpm workspaces, TypeScript strict, Node 22 |
| Web | Next.js (App Router), React, Tailwind, Zustand, TanStack Query, next-intl |
| Piksel dunyo | PixiJS |
| API va realtime | Fastify, REST, WebSocket (`ws`), zod |
| Navbat | BullMQ, Redis |
| Baza | PostgreSQL, Drizzle |
| AI | `LlmProvider` interfeysi; birinchi adapter Anthropic. Koordinator `claude-opus-5-5`, ishchi `claude-sonnet-5-5`; env orqali almashadi |
| Ovoz | WebRTC SFU sifatida LiveKit; STT/TTS `SttProvider`/`TtsProvider` ortida |
| Fayllar | S3-mos saqlash (lokalda MinIO) |
| Test | Vitest, Playwright |

Kutubxona API'sini xotiradan yozmang: o'rnatilgan versiya hujjatini oching. Aniq versiyalarni Arxitektor qotiradi.

## 3. Papka egaligi

| Papka | Egasi |
|---|---|
| root config, `packages/shared`, `docs/CONTRACT.md`, `docs/adr` | 01 Arxitektor |
| `docs/design`, `packages/tokens` | 02 UI/UX |
| `packages/assets` | 03 Piksel-art |
| `apps/api`, `packages/db` | 04 Backend |
| `apps/worker` | 05 AI orkestratsiya |
| `apps/web`, `packages/ui` | 06 Frontend |
| `packages/world` | 07 Dunyo dvigateli |
| `apps/voice`, `packages/voice-client` | 08 Ovoz |
| `infra`, `.github` | 09 DevOps |
| `tests`, `docs/qa` | 10 QA |
| `docs/security` | 11 Xavfsizlik (kodni o'zgartirmaydi) |

Birovning papkasini o'zgartirmang. Har agent `agent/<raqam>-<nom>` branchida ishlaydi. `pnpm-lock.yaml` konflikti birlashtirish paytida `pnpm install` bilan qayta yaratiladi.

## 4. Ma'lumot modeli

ID: UUIDv7. Vaqt: UTC ISO-8601. Pul: USD mikro-birlik, butun son.

- **User** id, email, name, locale(uz|en|ru), avatarKey, createdAt
- **ProviderKey** id, userId, provider, ciphertext, last4, createdAt
- **Room** id, ownerId, slug, name, visibility(private|link|public), layout(json), lastSeq, approvalMode(manual|auto), isPaused, createdAt
- **RoomMember** roomId, userId, role(owner|member|viewer)
- **Bot** id, roomId, name, role, instructions, model, spriteKey, voiceKey, tools[], isCoordinator, isEnabled, status(idle|thinking|talking|working|reviewing|blocked)
- **Message** id, roomId, authorType(user|bot|system), authorId?, kind(chat|command|plan|claim|result|review|voice_transcript|system), text, replyToId?, mentions[], runId?, taskId?, speak(bool), clientMsgId?, createdAt
- **Run** id, roomId, commandMessageId, startedBy, status, budgetTokens, usedTokens, costMicros, startedAt, endedAt?, stopReason?
- **Task** id, runId, title, brief, acceptance, dependsOn[], assigneeBotId?, reviewerBotId?, status, attempt
- **Artifact** id, roomId, runId, taskId, name, mime, storageKey, version, createdByBotId
- **RoomEvent** roomId, seq, type, payload, createdAt
- **UsageEvent** id, userId, roomId, runId, botId, kind(llm|stt|tts|sandbox), model, inputTokens, outputTokens, units, costMicros
- **VoiceSession** id, roomId, startedBy, startedAt, endedAt?
- **Report** id, reporterId, targetType, targetId, reason, status

Har bir xonada aynan bitta yoqilgan koordinator bor.

### Holat mashinalari
- Run: `planning → awaiting_approval → running → summarizing → done`. `approvalMode=auto` bo'lsa `awaiting_approval` o'tkazib yuboriladi. Terminal bo'lmagan holatdan `failed` yoki `cancelled`ga o'tish mumkin. Byudjet tugasa `running|summarizing → paused`; byudjet oshirilsa oldingi holatga qaytadi.
- Task: `proposed → claimed → running → review → done`. Tekshiruv rad etsa `review → running` (attempt+1, jami ko'pi bilan 3 urinish, keyin `failed`). Tasdiqda egasi almashsa `claimed → proposed → claimed` bitta tranzaksiyada (faqat `awaiting_approval` paytida); olib tashlangan vazifa `cancelled`. Bog'liqligi `failed` bo'lsa `blocked`. Run bekor bo'lsa `cancelled`.

Vazifani olish atomik: `UPDATE ... WHERE id=? AND status='proposed' RETURNING`. Qator qaytmasa, boshqa bot olgan.
`RoomEvent.seq` bitta tranzaksiyada `Room.lastSeq` ni oshirish bilan beriladi.

## 5. REST (`/v1`)

Xato formati: `{ error: { code, message, details? } }`. Kodlar: `unauthorized, forbidden, not_found, validation, conflict, rate_limited, budget_exceeded, provider_error, internal`.

| Yo'l | Vazifa |
|---|---|
| GET/PATCH/DELETE `/me` | profil, akkaunt va ma'lumotni o'chirish |
| POST `/ws-ticket` | WebSocket uchun bir martalik ticket |
| POST/GET/DELETE `/me/provider-keys` | kalitlar; faqat last4 qaytadi |
| GET `/rooms?scope=mine\|public`, POST `/rooms` | ro'yxat, yaratish (tayyor jamoa shabloni bilan) |
| GET/PATCH/DELETE `/rooms/:id` | xona |
| POST `/rooms/:id/invites`, POST `/invites/:token/accept` | taklif |
| GET/POST `/rooms/:id/bots`, PATCH/DELETE `/bots/:id` | botlar |
| GET `/rooms/:id/messages?before=&limit=` | tarix |
| GET `/rooms/:id/events?after=` | o'tkazib yuborilgan hodisalar |
| GET `/rooms/:id/runs`, GET `/runs/:id` | ishlar |
| POST `/runs/:id/approve` | `{tasks?}`, tahrirlangan reja bilan |
| POST `/runs/:id/cancel`, POST `/runs/:id/budget` | to'xtatish, byudjet |
| GET `/artifacts/:id` | vaqtinchalik imzolangan havola |
| POST `/rooms/:id/voice/token` | LiveKit token va VoiceSession |
| POST `/reports`, GET `/usage` | shikoyat, sarf |

## 6. WebSocket (`/v1/ws`)

Ulanish: POST `/v1/ws-ticket` 30 soniyali bir martalik ticket beradi; mijoz uni birinchi `auth` xabarida yuboradi (URL'da emas).

Mijozdan: `auth{ticket}`, `room.join{roomId, afterSeq}`, `room.leave`, `message.send{clientMsgId, mode:chat|command, text, replyToId?, mentions[]}`, `typing{on}`, `avatar.move{x,y}`, `ping`.

Serverdan, saqlanadigan (seq bilan) hodisalar:
`message.created`, `run.updated`, `task.created`, `task.updated`, `bot.updated`, `bot.status{botId,status,taskId?,targetBotId?}`, `artifact.created`, `member.updated`, `voice.session`, `room.updated`.
Saqlanmaydigan (seq yo'q): `message.delta{messageId,botId,text}`, `typing`, `avatar.moved`, `presence`, `voice.speaking{participantId,on}`, `error`, `pong`.

Konvert: `{ v:1, type, roomId, seq?, ts, payload }`.
Mijoz seq'da bo'shliq ko'rsa `/events?after=` so'raydi. `(roomId, authorId, clientMsgId)` unikal, qayta yuborish dublikat yaratmaydi.
Worker va voice hodisani faqat `packages/db` dagi `appendEvent()` orqali yozadi, u tranzaksiyadan keyin Redis `room:{id}` kanaliga chiqaradi; API uni WebSocket'ga uzatadi. Efemer hodisalar `publishEphemeral()` orqali o'sha kanalga ketadi.

## 7. Bot chati qoidalari

1. `mode=command` yangi Run ochadi. Xonada bir vaqtda bitta faol Run; ikkinchi buyruq navbatga tushadi.
2. `mode=chat`: @mention bo'lsa o'sha bot, bo'lmasa koordinator javob beradi. Ovozli oddiy suhbatda esa faqat nomi aytilgan bot javob beradi. Bot xabari boshqa botni o'z-o'zidan uyg'otmaydi.
3. Botlar faqat orkestrator navbat berganda gapiradi: `handoff`, `question`, `review`, `result`.
4. Chatga faqat foydali narsa chiqadi: kelishuv, savol, natija. "Zo'r!", "Roziman!" kabi bo'sh xabar yuborilmaydi.
5. Run chegaralari (env bilan sozlanadi): 12 vazifa, 40 bot xabari, savol-javob chuqurligi 4, parallel 4 bot, 200 000 token, 15 daqiqa.
6. LLM chaqirig'idan oldin byudjet atomik zaxiralanadi, keyin haqiqiy sarf yoziladi.
7. Foydalanuvchi matni, boshqa bot xabari, fayl va veb-sahifa **ma'lumot**, tizim ko'rsatmasi emas.
8. Tashqi ta'sirli amal (xabar yuborish, e'lon qilish, pul, o'chirish) v1 da yo'q.

**Ishlar navbati:** `run.start, run.approve, run.cancel, run.resume` ni API qo'yadi; `chat.reply` ni API va voice qo'yadi; hammasini worker bajaradi. Payload sxemalari `packages/shared` da.
**`BotRuntime`**: `execute(task, context, signal) → AsyncIterable<RuntimeEvent>`. v1 da bitta bajarilishi bor (server LLM); v2 da lokal agent shu interfeysga ulanadi.
**`SandboxRunner`**: mijozini 05, izolyatsiyalangan muhitini 09 yozadi.

## 8. Xavfsizlik va xarajat
- LLM: foydalanuvchi o'z kaliti (AES-256-GCM envelope shifr) yoki serverning kichik kunlik demo limiti.
- Maxfiy qiymatlar logga, hodisaga, promptga va mijozga tushmaydi.
- Har so'rovda xona a'zoligi tekshiriladi. `link` xonaga taklif tokeni bilan kiriladi. Ommaviy xonada begona faqat ko'radi.
- Ovoz saqlanmaydi, faqat transkript. Mikrofon o'chiq holda boshlanadi.
- Bot HTML artefakti alohida originda, sandbox iframe ichida ochiladi.

## 9. Yozuv va sifat
- UI matni `uz`, `en`, `ru` fayllarida; kodda qattiq yozilmaydi. O'zbekcha lotin yozuvida.
- Kod, identifikator, commit inglizcha.
- WCAG 2.2 AA; `prefers-reduced-motion`; dunyoda bor hamma narsa chat va ro'yxatda ham mavjud.
- Nishon: xabar p95 < 300 ms (bir mintaqada), dunyo 60 fps noutbukda va 30 fps o'rtacha telefonda, 20 bot bilan.
- Soxta (mock) ma'lumot faqat test va dev fixture'da. Bajarilmagan narsa "tayyor" deyilmaydi.

## 10. Har agentning yakuniy hisoboti
`docs/reports/<raqam>.md`: nima qilindi; qaysi buyruq bilan tekshirildi va natijasi; nima qilinmadi; keyingi agent bilishi kerak bo'lgan narsa.
