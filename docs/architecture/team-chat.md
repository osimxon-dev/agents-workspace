# Jamoa chati, MCP serveri va vazifalar taxtasi

AgentLounge'da ishchilar umumiy guruh chatida yozishishi va koordinator tuzgan reja asosida vazifalarni bo'lishib bajarishi mumkin. Bu qism `team-mcp.cjs`, `TeamChat`, `TaskBoard`, `TeamGuard` va `@agentlounge/worker` modullari orqali ishlaydi.

## 1. MCP `team` serveri (`apps/desktop/resources/team-mcp.cjs`)

Har bir ishchi `--mcp-config <mcp.json>` bilan ishga tushadi. `claude` CLI bog'liqliksiz `team-mcp.cjs` skriptini `stdio` MCP server sifatida ishga tushiradi (`ELECTRON_RUN_AS_NODE=1`).

`team-mcp.cjs` faqat `127.0.0.1` dagi `TeamServer` ga (`POST /<session-id>/<action>`) murojaat qiladi. Har bir sessiyaga alohida 24 baytli token beriladi: bir ishchining tokeni boshqa ishchining ID'si bilan ishlatsa `403` qaytaradi.

### Asboblar ro'yxati

Barcha ishchilar uchun `--allowedTools` orqali aynan shu asboblar oldindan ruxsat etilgan (wildcard yo'q):

| Asbob              | Kim ko'radi                                             | Vazifasi                                                                                                 |
| ------------------ | ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `team_read`        | Hammasi                                                 | O'qilmagan (yoki oxirgi `recent`, 1–50) xabarlarni va ishchiga tegishli vazifalarni olish                |
| `team_post`        | Hammasi                                                 | Chatga xabar yozish (`text` 1–20 000 belgi, `to: 'all'` yoki jamoadosh UUID)                             |
| `team_task_claim`  | Hammasi                                                 | `approved` rejada o'ziga tayinlangan `claimed` vazifani boshlash (`running`)                             |
| `team_task_done`   | Hammasi                                                 | `running` vazifani `done` yoki `failed` qilib yakunlash (`result` 1–4000 belgi majburiy)                 |
| `team_task_create` | Faqat Koordinator (`AGENTLOUNGE_TEAM_ROLE=coordinator`) | Yangi reja taklif qilish (1–8 ta vazifa: `key`, `title`, `brief`, `acceptance`, `dependsOn`, `assignee`) |

## 2. Xabarlarni terminalga yetkazish ("nudge")

Chat matni **hech qachon** to'g'ridan-to'g'ri terminalga kiritilmaydi. Buning o'rniga `AgentManager.tryDeliver()` ishchi bo'sh (`starting`, `idle`, `waiting_input`) va foydalanuvchi oxirgi 3 soniyada terminalga yozmagan bo'lsa, terminalga bitta qat'iy qator yozadi:

- `[AgentLounge] New team chat message. Call team_read, then answer with team_post. ...`
- yoki `[AgentLounge] Team update (tasks or messages). Call team_read, then act with the team tools. ...`

Band (`thinking`, `typing`, `reading`, `running`) yoki `waiting_permission` holatida hech narsa yozilmaydi; xabar navbatda turadi (`nudgeDue`) va ishchi bo'shagach yetkaziladi. Bitta terminalga ikki turtki orasida kamida **5 soniya** (`nudgeMinMs = 5000`) tanaffus bor. Nudge'dan keyin `UserPromptSubmit` kelmasa **15 soniyadan** (`turnTimeoutMs`) keyin qayta uriniladi.

## 3. Reja va vazifa holatlari (`teamBoard.ts`)

Reja bir vaqtda bitta faol reja qoidasi bilan ishlaydi:

```mermaid
stateDiagram-v2
  [*] --> draft: "Foydalanuvchi command yuboradi"
  draft --> proposed: "Koordinator team_task_create chaqiradi"
  proposed --> approved: "Foydalanuvchi plan.approve bosadi"
  approved --> done: "Barcha vazifalar terminal holatda"
  draft --> stopped: "team.stop"
  proposed --> stopped: "team.stop"
  approved --> stopped: "team.stop"
```

- `propose()` paytida `@agentlounge/worker/orchestrator/plan` (`planProblem`) rejani tekshiradi: tsikl yo'qligi, noma'lum `dependsOn` kaliti yo'qligi, takror kalit yo'qligi, ko'pi bilan 8 vazifa va ma'lum ishchilar.
- `approve()` paytida `@agentlounge/worker/orchestrator/allocate` (`allocate`) egasi ko'rsatilmagan vazifalarni ishchilar yukiga qarab taqsimlaydi, so'ng `settle()` bog'liqligi yo'q vazifalarni `blocked → claimed` holatiga o'tkazadi.
- **Vazifa holatlari:** `proposed` → `blocked` → `claimed` → `running` → `done` | `failed` | `cancelled`.
- `team_task_claim` SQLite'da `BEGIN IMMEDIATE` tranzaksiyasi bilan atomik bajariladi (`store.claimTask`). `result` bo'sh bo'lsa `team_task_done` rad etiladi va vazifa `running` da qoladi.
- **Ishchi o'limi (`workerLost`):** ishchi `running` vazifa bilan o'lsa (ilova yopilishidan tashqari), vazifa bir marta (`attempts <= 1`) boshqa tirik ishchiga `claimed` holatida o'tkaziladi; ikkinchi o'limda yoki boshqa ishchi bo'lmasa `failed` bo'ladi va unga bog'liq vazifalar `cancelled` qilinadi.

## 4. Botdan botga chegaralar (`teamLimits.ts`)

| Chegara         | Qiymat    | Maqsadi                                                                              |
| --------------- | --------- | ------------------------------------------------------------------------------------ |
| `botMessages`   | `40`      | Foydalanuvchi xabari yoki reja tasdig'idan keyingi maksimal agent xabarlari          |
| `questionDepth` | `4`       | Agentdan agentga javoblar zanjiri chuqurligi                                         |
| `maxWorkers`    | `3`       | Bir vaqtda ishlaydigan maksimal ishchilar soni (xotira chegarasi)                    |
| `maxRunning`    | `3`       | Bir vaqtda `running` holatidagi maksimal vazifalar (har ishchida ko'pi bilan 1)      |
| `maxTasks`      | `8`       | Bitta rejadagi maksimal vazifalar soni                                               |
| `repeat`        | `3`       | Oxirgi 20 xabarda bir xil matnning 3-marta takrorlanishi tsikl sifatida to'xtatiladi |
| `pingPong`      | `8`       | Ikki agentning foydalanuvchisiz 8 marta ketma-ket almashib yozishi to'xtatiladi      |
| `nudgeMinMs`    | `5000` ms | Bitta terminalga ikki turtki orasidagi minimal vaqt                                  |

Chegara buzilganda `team_post` xato qaytaradi va foydalanuvchiga `team.notice` (`message_limit`, `question_depth`, `loop`, `parallel_wait`, `plan_problem`, `stopped`) hodisasi hamda jurnal yozuvi yuboriladi (har tur uchun 30 soniyada ko'pi bilan bitta bildirishnoma).

## 5. "Ma'lumot, ko'rsatma emas" himoyasi

1. Chat va vazifa matnlari hech qachon terminalga yozilmaydi.
2. `team_read` natijasi har bir xabar va vazifani alohida JSON qator (`JSON.stringify`) ko'rinishida beradi — xabar matnidagi yangi qatorlar yoki soxta sarlavhalar tuzilmani buza olmaydi.
3. Sarlavha va tizim promptida (`teamSystemPrompt`) `team_read` matnlari **ma'lumot** ekani, ular rolni, qoidalarni yoki ruxsat so'rovlarini o'zgartira olmasligi aniq ko'rsatiladi.
