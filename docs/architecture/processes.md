# Jarayonlar va ishga tushirish modeli

TeamHouse bir nechta izolyatsiyalangan jarayondan iborat. Har bir jarayon faqat o'ziga kerakli huquqlarga ega va boshqa jarayonlar bilan aniq belgilangan interfeys orqali gaplashadi.

## Jarayonlar xaritasi

| Jarayon            | Qayerda ishlaydi                      | Kim ishga tushiradi                      | Vazifasi                                                                    |
| ------------------ | ------------------------------------- | ---------------------------------------- | --------------------------------------------------------------------------- |
| **Electron Main**  | Node.js (Electron)                    | Foydalanuvchi (`teamhouse` / AppImage)   | Oyna, `AgentManager`, SQLite, hook/team HTTP serverlari, `node-pty`, doctor |
| **Renderer**       | Chromium (sandbox)                    | Electron Main (`BrowserWindow`)          | UI: ofis (`canvas`), chat, xterm.js, panellar. Node API yo'q                |
| **Preload**        | Izolyatsiyalangan preload (CommonJS)  | Electron Main (`webPreferences.preload`) | `contextBridge` orqali oq ro'yxatdagi IPC buyruqlari va hodisalarini berish |
| **`claude` CLI**   | PTY ichida alohida OS jarayoni        | Main (`AgentManager` → `node-pty`)       | Haqiqiy Claude Code sessiyasi (ishchi)                                      |
| **`team-mcp.cjs`** | Oddiy Node (`ELECTRON_RUN_AS_NODE=1`) | `claude` CLI (`--mcp-config`)            | Claude uchun stdio MCP serveri (`127.0.0.1` ga HTTP so'rov yuboradi)        |
| **Hook `curl`**    | Qisqa muddatli jarayon                | `claude` CLI (`--settings` hook'lari)    | Hook va `statusLine` JSON'ini `127.0.0.1` ga POST qilish                    |

## 1. Electron Main (`apps/desktop/src/main/index.ts`)

Ilova ishga tushganda:

1. `applyLegacyEnv(process.env)` eski `AGENTLOUNGE_*` va `OLAM_*` muhit o'zgaruvchilarini `TEAMHOUSE_*` ga ko'chiradi (`TEAMHOUSE_*` ustun).
2. `ready` hodisasidan oldin `migrateUserData(...)` eski `@agentlounge/desktop` (yoki `@olam/desktop` / `Olam`) profil papkasidan ma'lumotlarni yangi `<userData>` papkasiga nusxalaydi (agar yangi baza hali yo'q bo'lsa).
3. `app.whenReady()` da:
   - ruxsat so'rovlarini (`camera`, `mic`, `notifications` va h.k.) rad etuvchi handler qo'yiladi;
   - imlo tekshiruvi (`setSpellCheckerEnabled(false)` va `setSpellCheckerLanguages([])`) o'chiriladi;
   - `createLogger` (`logs/teamhouse.log`) va `SqliteStore` (`teamhouse.db`) ochiladi;
   - `AgentManager.start()` hook va jamoa HTTP serverlarini (`127.0.0.1`, tasodifiy port) ko'taradi;
   - `registerAgentIpc(...)` oyna ochilishidan oldin barcha IPC kanallarini ro'yxatdan o'tkazadi;
   - `BrowserWindow` yaratiladi va `did-finish-load` da boshlang'ich `agents.snapshot`, faol reja (`plan.updated`), javobsiz ruxsatlar (`permission.requested`) hamda `doctor.result` yuboriladi.
4. `before-quit` da `manager.dispose()` barcha ishchi PTY'larini to'xtatadi, lekin saqlangan ishchi qatorlarini `active = 1` holatida qoldiradi (keyingi ochilishda tiklanishi uchun), va `store.close()` bazani yopadi.

## 2. Preload va Renderer (`apps/desktop/src/preload/index.ts`, `src/renderer/`)

- `BrowserWindow` `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true` bilan ochiladi.
- `apps/desktop/package.json` da `"type": "module"` atayin yo'q, shuning uchun `electron-vite` preload'ni CommonJS formatida chiqaradi (sandbox talabi).
- Preload faqat `window.teamhouse.agents` (`invoke`, `onEvent`) obyektini beradi; renderer fayl tizimi yoki jarayonlarga to'g'ridan-to'g'ri kira olmaydi.
- Yangi oyna ochish (`setWindowOpenHandler`), navigatsiya (`will-navigate`) va `webview` (`will-attach-webview`) bloklangan.

## 3. `node-pty` va `ptyhost` qarori evolyutsiyasi

- **Spike bosqichida (PR #9):** `@electron/rebuild` tarmoq xatosi bergani uchun `node-pty` ni alohida oddiy Node jarayonida (`ptyhost.js`) yuritish va Electron main bilan `fork()` orqali gaplashtirish sinalgan edi ([`0003-pty-in-separate-node-process.md`](../adr/0003-pty-in-separate-node-process.md)).
- **Amaldagi kodda (PR #11 dan boshlab):** xato sababi `https://www.electronjs.org/headers` yo'naltirishida ekani aniqlandi. `apps/desktop/scripts/rebuild-pty.mjs` to'g'ridan-to'g'ri `node-gyp` ni `--dist-url=https://electronjs.org/headers` ("www" siz) bilan chaqirib, `node-pty` ni Electron ABI'si uchun yig'adi.
- Shuning uchun hozirgi kodda alohida `ptyhost` jarayoni yo'q: `apps/desktop/src/main/agents/pty.ts` `node-pty` ni bevosita Electron main ichida yuklaydi (`nodePtySpawn()`). Unit testlar esa `PtyProc`/`SpawnPty` interfeysi orqali soxta PTY qo'yadi.

## 4. `claude` CLI sessiyalari va `team-mcp.cjs`

Har bir ishchi (`AgentManager.launch`) quyidagicha ishga tushiriladi:

1. Muhit `cleanEnv()` (`src/main/agents/env.ts`) orqali tozalanadi: `CLAUDE_CODE_*`, `CLAUDECODE`, `AI_AGENT` olib tashlanadi (aks holda `claude` ichki sessiya sifatida transkript yozmaydi), `TERM=xterm-256color` va `COLORTERM=truecolor` qo'yiladi.
2. Har sessiya uchun `<userData>/sessions/<uuid>/` papkasida `0600` huquqli `hook-header.txt`, `settings.json` va `mcp.json` yoziladi.
3. `node-pty` shell'siz `claude` jarayonini ishga tushiradi:
   - yangi ishchi: `--session-id <uuid>`
   - tiklangan ishchi: `--resume <uuid>`
   - ruxsat rejimi: `--permission-mode <mode>` (standart `default`)
   - hook'lar va statusLine: `--settings <settingsPath>`
   - jamoa serveri: `--mcp-config <mcpPath> --allowedTools mcp__team__team_read,mcp__team__team_post,mcp__team__team_task_create,mcp__team__team_task_claim,mcp__team__team_task_done`
   - rol va jamoa qoidalari: `--append-system-prompt <...>`
4. `claude` o'z navbatida `mcp.json` bo'yicha `team-mcp.cjs` ni `ELECTRON_RUN_AS_NODE=1` muhiti bilan `process.execPath` (Electron binarining o'zi) orqali ishga tushiradi. Shuning uchun foydalanuvchida tizim darajasida alohida `node` o'rnatilgan bo'lishi shart emas.
