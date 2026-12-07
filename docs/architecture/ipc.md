# IPC shartnomasi (Main ↔ Renderer)

Main va renderer orasidagi barcha aloqa Electron IPC orqali o'tadi. Barcha buyruqlar va hodisalar `packages/shared/src/agents.ts` faylida `zod` sxemalari bilan tavsiflangan.

- **Renderer → Main (`invoke`):** `agentlounge:<command>` kanallari (`AgentCommand`).
- **Main → Renderer (`onEvent`):** yagona `agentlounge:agent-event` (`AGENT_EVENT_CHANNEL`) kanali (`AgentEvent`).

## Tekshirish va xavfsizlik qoidalari

`apps/desktop/src/main/agents/ipc.ts` har bir `invoke` chaqiruvida:

1. `isOwnFrame(event.senderFrame?.url, opts.devUrl)` orqali jo'natuvchi oynani tekshiradi (`file:` protokoli yoki dev serverning aniq `URL.origin` i; begona frame `permission_denied` oladi).
2. Kiruvchi ma'lumotni `agentCommands[name].input.safeParse(raw)` bilan tekshiradi (noto'g'ri kirish → `validation`).
3. Natijani har doim `{ ok: true, data }` yoki `{ ok: false, error: { code, message, reason?, detail? } }` shaklida qaytaradi — xatolar tashlanmaydi (`AgentResult<T>`).

Renderer bundle'ida `zod` kutubxonasi bo'lmasligi uchun renderer `@agentlounge/shared` dan faqat TypeScript turlarini import qiladi (`docs/reports/ui-c3-c4-d2.md`).

## Renderer → Main buyruqlari (`agentCommands`)

| Buyruq              | Kirish (`input`)                                 | Chiqish (`output`)                            | Vazifasi                                                                                    |
| ------------------- | ------------------------------------------------ | --------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `agent.spawn`       | `{ projectPath, role?, name?, spriteKey? }`      | `AgentSession`                                | Tanlangan papkada yangi `claude` ishchisini ishga tushirish                                 |
| `agents.list`       | `{}`                                             | `AgentSession[]`                              | Jonli va oxirgi sessiyadan saqlangan (`exited`) ishchilar ro'yxati (pull)                   |
| `agent.resume`      | `{ sessionId }`                                  | `AgentSession`                                | Saqlangan ishchini `claude --resume` bilan qayta ishga tushirish                            |
| `agent.kill`        | `{ id }`                                         | `{}`                                          | Ishchini to'xtatish yoki saqlangan qatorni ro'yxatdan olib tashlash                         |
| `terminal.input`    | `{ id, data }`                                   | `{}`                                          | Foydalanuvchi kiritgan belgilarni PTY'ga yozish (`max 100_000`)                             |
| `terminal.replay`   | `{ id }`                                         | `{ data, seq? }`                              | Oldingi terminal chiqishini (oxirgi ~200 KB) va uning `seq` raqamini olish                  |
| `terminal.resize`   | `{ id, cols, rows }`                             | `{}`                                          | PTY o'lchamini yangilash (`cols: 10..500`, `rows: 2..200`)                                  |
| `chat.send`         | `{ text, mode, to? }`                            | `ChatMessage`                                 | Xabarni saqlash va yuborish (`mode: 'chat'                                                  | 'command'`, `max 20_000`) |
| `chat.history`      | `{ limit? }`                                     | `ChatMessage[]`                               | Saqlangan chat tarixini olish (`1..500`, eng eskisi birinchi)                               |
| `plan.approve`      | `{ planId }`                                     | `{}`                                          | `proposed` holatidagi rejani tasdiqlash (`approved`)                                        |
| `team.stop`         | `{ kill? }`                                      | `{}`                                          | Jamoani muzlatish, ochiq reja/vazifalarni bekor qilish (`kill: true` jarayonlarni tugatadi) |
| `permission.answer` | `{ requestId, allow }`                           | `{}`                                          | Kutib turgan `PermissionRequest` hook'iga `allow` yoki `deny` javobi berish                 |
| `change.list`       | `{ sessionId? }`                                 | `{ git, warning?, changes }`                  | Tahrir asboblari o'zgartirgan fayllar ro'yxati va diff                                      |
| `change.revert`     | `{ sessionId, paths?, force }`                   | `{ conflicts }`                               | Fayllarni ishchidan oldingi holatga qaytarish (`git` repo bo'lsa)                           |
| `doctor.run`        | `{}`                                             | `{ checks }`                                  | 6 ta tizim tekshiruvini ishga tushirish                                                     |
| `projects.list`     | `{}`                                             | `{ path, name, lastUsedAt? }[]`               | Oxirgi ishlatilgan loyiha papkalari ro'yxati                                                |
| `projects.add`      | `{ path }`                                       | `{}`                                          | Papkani tekshirib (`realpath`) ro'yxatga qo'shish                                           |
| `projects.pick`     | `{}`                                             | `string \| null`                              | Tizim papka tanlash oynasini ochish (`realpath` yoki bekor bo'lsa `null`)                   |
| `settings.get`      | `{}`                                             | `{ locale, skipPermissions, permissionMode }` | Saqlangan sozlamalarni olish                                                                |
| `settings.set`      | `{ locale?, skipPermissions?, permissionMode? }` | `{}`                                          | Sozlamani yangilash (`skipPermissions: true` va xavfsiz bo'lmagan rejimlar rad etiladi)     |
| `logs.open`         | `{}`                                             | `{}`                                          | `<userData>/logs/agentlounge.log` faylini fayl menejerida ochish                            |

## Main → Renderer hodisalari (`AgentEvent`)

Har bir hodisa `{ v: 1, seq, ts, type, payload }` ko'rinishida yuboriladi. `seq` har hodisada o'sib boruvchi musbat butun son.

| Hodisa turi (`type`)   | Payload mazmuni                                                            | Qachon yuboriladi                                                                                         |
| ---------------------- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `agents.snapshot`      | `{ agents: AgentSession[] }`                                               | Har `did-finish-load` da (jonli + `exited` ishchilar)                                                     |
| `agent.added`          | `AgentSession`                                                             | Yangi ishchi spawn yoki resume qilinganda                                                                 |
| `agent.updated`        | `{ id, patch }`                                                            | Holat, faoliyat (`activity`) yoki `contextLeftPct` o'zgarganda                                            |
| `agent.removed`        | `{ id, reason }`                                                           | `terminal_closed`, `killed`, `session_end`, `error` sabab o'chirilganda                                   |
| `terminal.data`        | `{ id, data }`                                                             | PTY'dan kelgan xom terminal chiqishi                                                                      |
| `permission.requested` | `permissionAsk`                                                            | Claude `PermissionRequest` hook'ini yuborganda                                                            |
| `permission.resolved`  | `{ requestId, allowed, by }`                                               | Ruxsat hal bo'lganda (`user`, `terminal`, `timeout`)                                                      |
| `chat.message`         | `chatMessage`                                                              | Foydalanuvchi, ishchi (`team_post`) yoki `system` xabar yozilganda                                        |
| `task.updated`         | `agentTask`                                                                | Vazifa holati (`claim`, `done`, `failed`, `cancelled`...) o'zgarganda                                     |
| `plan.updated`         | `planInfo`                                                                 | Reja yaratilganda, taklif qilinganda, tasdiqlanganda, tugaganda                                           |
| `team.notice`          | `{ kind, text, at }`                                                       | Limit, tsikl, savol chuqurligi, `parallel_wait`, `plan_problem` yoki `stopped`                            |
| `file.changed`         | `{ sessionId, path, kind, at }`                                            | `PostToolUse` da tahrir qayd etilganda                                                                    |
| `conflict.detected`    | `{ path, sessionIds, at }`                                                 | Bir nechta ishchi ayni bir faylga teggani aniqlanganda                                                    |
| `usage.updated`        | `{ sessionId?, inputTokens, outputTokens, limitLeftPct?, limits? }`        | `StatusLine` dan yangi token yoki limit ma'lumoti kelganda                                                |
| `doctor.result`        | `{ checks }`                                                               | Sahifa yuklanganda avtomatik tekshiruv yakunlangach                                                       |
| `guests.updated`       | `{ guests: GuestSession[] }` (`id`, `name`, `projectPath`, `lastActiveAt`) | Har `did-finish-load` da va terminal sessiyalari ro'yxati o'zgarganda (10 s taymer yoki papka o'zgarishi) |

## Xato kodlari va sabablari

Xatolar `code` (`validation`, `not_found`, `conflict`, `permission_denied`, `internal`) va ixtiyoriy `reason` (`AgentErrorReason`, masalan `folder_not_found`, `too_many_workers`, `no_transcript`, `no_coordinator`, `plan_active`, `unsafe_permissions`) + `detail` maydonlari bilan keladi. UI `apps/desktop/src/renderer/ipc/errors.ts` orqali `reason` bo'yicha uz/en/ru matnga aylantiradi.
