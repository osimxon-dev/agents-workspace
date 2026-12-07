# AgentLounge arxitekturasi

AgentLounge — serversiz ish stoli ilovasi (Electron). Barcha ishchilar foydalanuvchi kompyuterida haqiqiy `claude` CLI sessiyalari sifatida ishlaydi; ma'lumotlar bazasi, jarayonlar boshqaruvi va lokal HTTP serverlar Electron **main** jarayonida, interfeys esa izolyatsiyalangan **renderer** jarayonida yuritiladi.

## Umumiy tuzilma

```mermaid
flowchart LR
  subgraph Renderer["Renderer (sandbox, DOM + Canvas + xterm.js)"]
    UI["Ofis / Chat / Terminal / Panellar"]
  end

  subgraph Preload["Preload (contextBridge)"]
    Bridge["window.agentlounge.agents"]
  end

  subgraph Main["Electron Main (Node.js)"]
    IPC["IPC (zod tekshiruvi)"]
    Mgr["AgentManager"]
    Hooks["Hook HTTP server (127.0.0.1)"]
    TeamSrv["Team HTTP server (127.0.0.1)"]
    DB["SqliteStore (node:sqlite)"]
    Changes["ChangeTracker"]
    Pty["node-pty (Electron ABI)"]
  end

  subgraph Workers["Har bir ishchi uchun tashqi jarayonlar"]
    Claude["claude CLI (PTY)"]
    Curl["curl (hook + statusLine)"]
    MCP["team-mcp.cjs (stdio MCP)"]
  end

  UI <--> Bridge
  Bridge <--> IPC
  IPC <--> Mgr
  Mgr --> DB
  Mgr --> Changes
  Mgr --> Pty
  Pty <--> Claude
  Claude --> Curl
  Curl -->|POST + x-agentlounge-token| Hooks
  Hooks --> Mgr
  Claude <-->|stdio JSON-RPC| MCP
  MCP -->|POST + x-agentlounge-token| TeamSrv
  TeamSrv --> Mgr
```

## Bo'limlar ro'yxati

| Hujjat                       | Mazmuni                                                                                                         |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------- |
| [processes.md](processes.md) | Electron main, preload, renderer, `node-pty` va `ptyhost` tarixi, `claude` CLI va `team-mcp.cjs` jarayonlari    |
| [ipc.md](ipc.md)             | Main ↔ renderer hodisalari, buyruqlari, `zod` sxemalari va `packages/shared` shartnomasi                        |
| [hooks.md](hooks.md)         | Claude Code hook'lari → agent holatlari jadvali, `127.0.0.1` server, token, `StatusLine` va `PermissionRequest` |
| [team-chat.md](team-chat.md) | MCP `team` serveri, reja va vazifa holatlari, botdan botga chegaralar va ma'lumot/ko'rsatma chegarasi           |
| [storage.md](storage.md)     | `node:sqlite` jadvallari, `<userData>` fayllari, jurnal va eski "Olam" profilini ko'chirish                     |
| [security.md](security.md)   | CSP, sandbox/preload chegarasi, `default` ruxsat rejimi, tarmoq va imlo tekshiruvi, maxfiylik                   |
| [packaging.md](packaging.md) | Linux AppImage, `asarUnpack`, `node-pty` qayta yig'ish va GitHub Actions reliz jarayoni                         |

## Asosiy paketlar va papkalar

- `apps/desktop/src/main/` — `AgentManager`, IPC, hook/team HTTP serverlari, SQLite ombori, doctor, jurnal, fayl o'zgarishlari.
- `apps/desktop/src/preload/` — `contextBridge` orqali `window.agentlounge.agents` ko'prigi.
- `apps/desktop/src/renderer/` — ofis ko'rinishi, guruh chati, xterm.js terminali, ruxsat/o'zgarish/tekshiruv/xush kelibsiz panellari.
- `apps/desktop/resources/team-mcp.cjs` — bog'liqliksiz stdio MCP serveri.
- `apps/worker/src/` — reja tekshiruvi (`planProblem`) va vazifa taqsimlash (`allocate`) mantiqi.
- `packages/shared/src/` — umumiy `zod` sxemalari, IPC turlari va `statusForHook` jadvali.
- `packages/world/src/` — piksel ofis joylashuvi, xatti-harakat jadvali va 32 rangli kodda chizilgan grafika.
- `packages/tokens/src/` — dizayn tokenlari (`tokens.css`).
