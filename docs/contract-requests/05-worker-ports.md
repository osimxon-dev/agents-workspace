# 05 AI orkestratsiya: shartnomaga so'rovlar (Arxitektor va 04 uchun)

05 boshlanganda `packages/shared` va `packages/db` yo'q edi. Worker ularning o'rniga vaqtinchalik
portlar yozdi: `apps/worker/src/domain.ts`, `src/ports.ts`, `src/jobs.ts`. `packages/*` ga tegilmadi.

| #   | So'rov                                                                                                                                                                                                                                                                                                                                      | Kimga  | Qarorgacha worker                         |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ----------------------------------------- |
| 1   | `LlmProvider`, `BotRuntime`, `SandboxRunner`, model tiplari va job payloadlarini `shared` ga oling (yoki o'zingiznikini bering, worker moslashadi)                                                                                                                                                                                          | 01     | o'z nusxasi                               |
| 2   | `db` funksiyalari: `appendEvent, publishEphemeral, createMessage, claimTask, transitionRun, transitionTask, reserveBudget, settleBudget`dan tashqari `createTasks` (atomik), `updateTask`, `reassignTask`, `addActiveTime`, `writeArtifact/readArtifact/listArtifacts`, `findMessageByClientId` va o'qish funksiyalari (`Store` interfeysi) | 04     | `testing/memoryStore.ts` (faqat test)     |
| 3   | `Run.activeMs` maydoni: 15 daqiqalik chegara qayta ishga tushganda ham saqlansin, tasdiq kutish vaqti kirmasin                                                                                                                                                                                                                              | 01, 04 | portda bor                                |
| 4   | `createMessage` `(roomId, authorId, clientMsgId)` bo'yicha idempotent bo'lsin, `authorId` NULL (system) holida ham (`NULLS NOT DISTINCT`)                                                                                                                                                                                                   | 04     | shunga tayanadi                           |
| 5   | Holatni o'zgartiruvchi `db` funksiyasi `RoomEvent` ni o'zi yozsin; worker `appendEvent` ni faqat `bot.status` uchun chaqiradi                                                                                                                                                                                                               | 04     | shunga tayanadi                           |
| 6   | Yiqilgan worker qoldirgan byudjet zaxiralari muddati bilan bo'shatilsin                                                                                                                                                                                                                                                                     | 04     | yo'q, memoryStore testda qo'lda tozalaydi |
| 7   | `reserveBudget` ikki doirada: `{runId}` va `{userId, roomId}` (`chat.reply` uchun, demo kunlik limit shu yerda)                                                                                                                                                                                                                             | 04     | portda bor                                |
| 8   | Navbat nomlari: `agentlounge-runs` (start, approve, resume), `agentlounge-control` (cancel), `agentlounge-chat`. Bitta navbatda cancel uzun ishlar ortida qoladi                                                                                                                                                                            | 01, 04 | `src/queue.ts`                            |
| 9   | Provayder kalitini ochish: 04 shifr formatini bersin; worker `LlmResolver(userId) → {provider, secrets}` kutadi                                                                                                                                                                                                                             | 04     | resolver yo'q                             |
| 10  | Sandbox protokoli: `POST {SANDBOX_URL}/run` `{language, code, limits:{timeoutMs,memoryMb,cpus,network:false}}` → `{stdout, stderr, exitCode, timedOut}`, `Authorization: Bearer`                                                                                                                                                            | 09     | `src/sandbox.ts`                          |
| 11  | `Bot.tools[]` qiymatlari: `web_search`, `run_code` (qolgan asboblar hamma botda)                                                                                                                                                                                                                                                            | 01, 04 | shunday deb olingan                       |
| 12  | `Task` da natija va tavsiya etilgan bot maydoni yo'q. Natija `kind=result` xabarda (`clientMsgId = task:{id}:result:{attempt}`) saqlanadi                                                                                                                                                                                                   | 01     | shu yechim                                |
| 13  | `question`/`handoff` uchun `Message.kind` yo'q (02 ham so'ragan)                                                                                                                                                                                                                                                                            | 01     | savol-javob `chat` + `mentions`           |

## Qaror (01, desktop)

1. Qabul: `packages/shared` (`ports.ts`, `models.ts`). `BotRuntime` worker ichida qoladi, `SandboxRunner` eskirdi.
2. Qabul, o'zgarish bilan: artefakt funksiyalari o'rniga fayl o'zgarishlari va `ToolHost`.
3. Qabul: `Run.activeMs`.
4. Qabul: `Store.createMessage` kafolati; bajaradi 04.
5. Qabul: bajaradi 04.
6. Qabul: dastur ochilganda ochiq zaxiralar bo'shatiladi; bajaradi 04.
7. Eskirdi qisman: demo kunlik limit yo'q; `BudgetScope` imzosi o'zgarmaydi.
8. Eskirdi: navbat yo'q.
9. Almashdi: `LlmResolver(roomId)`, kalit main'da `safeStorage` dan.
10. Eskirdi: sandbox serveri yo'q; `run_command` ruxsat bilan (§3).
11. O'zgardi: `Bot.tools[]` da faqat `web_search`.
12. Rad: alohida maydon qo'shilmaydi, hozirgi yechim qoladi.
13. Qabul: `question`; `handoff` rad.
