# Runtime, 1-bosqich (interfeys) va A (ishchi qo'shish): hisobot

Branch `agent/runtime-core`. Sana 2026-12-02. claude 2.1.334, electron 45.5.0, node-pty 1.1.0.

## Nima qilindi

**1-bosqich:** `packages/shared/src/agents.ts` (zod: `AgentSession`, 10 `AgentStatus`, 13 hodisa, 14 buyruq, `statusForHook` jadvali, `AgentsBridge` turi) va `packages/shared/fixtures/agents-demo.json` (3 agent + hamma hodisa turi). Birinchi commit alohida push qilingan (UI kutmasin). Keyin qo'shildi: `terminal.replay` buyrug'i (xterm agentdan keyin ochilsa, oldingi chiqishni olish uchun).
**A:** `apps/desktop/src/main/agents/`

- `pty.ts` — node-pty ga yagona kirish (interfeys, testda soxtasi).
- `env.ts` — `CLAUDE_CODE_*`, `CLAUDECODE`, `AI_AGENT` olib tashlanadi.
- `hooks.ts` — 127.0.0.1 hook serveri (tasodifiy port va token, `timingSafeEqual`, Host tekshiruvi, 1 MB limit, faqat `/<uuid>/<Hodisa>` POST) va sessiyaga xos `--settings` fayli (token `ps` da ko'rinmasligi uchun 0600 sarlavha faylida).
- `manager.ts` — `spawn` (papka haqiqiy katalog ekani tekshiriladi; `claude --session-id <uuid> --settings <fayl> [--append-system-prompt]`, shellsiz, ruxsat bayroqlarisiz), `kill`, `input`, `resize`, `replay`, `dispose`; hook → `agent.updated` (A uchun minimal), PTY yoki `SessionEnd` → `agent.removed` (`killed` / `terminal_closed` / `session_end`), sessiya papkasi (token) o'chiriladi.
- `ipc.ts` — har buyruq zod bilan tekshiriladi, javob `{ok,data|error}`, begona frame rad etiladi (dev origin aniq `URL.origin` bilan, prefiks emas), bajarilmagan buyruqlar aniq `not implemented yet` qaytaradi.
- `preload/index.ts` — `window.olam.agents.invoke/onEvent` (buyruqlar shartnomadan oq ro'yxat).
- `main/index.ts` ulandi; `OLAM_AGENT_SMOKE=<papka>` rejimi.

## PTY qarori (brief 4-band)

Electron main ichida to'g'ridan-to'g'ri `node-pty` (spike'dagi `ptyhost` jarayoni kerak emas). Spike'dagi xato sababi: `@electron/rebuild` `https://www.electronjs.org/headers` ga murojaat qildi (u yo'naltiradi, yuklash yiqildi). `--dist-url=https://electronjs.org/headers` ("www" siz) bilan ishladi. pnpm `@electron/rebuild` ni rad etdi (git sub-dependency), shuning uchun `apps/desktop/scripts/rebuild-pty.mjs` to'g'ridan-to'g'ri `node-gyp` ni chaqiradi; `postinstall` uni `--soft` bilan ishlatadi (xato bo'lsa o'rnatish yiqilmaydi, ogohlantiradi). Tekshiruv: `ELECTRON_RUN_AS_NODE=1 electron -e "require('node-pty')..."` → `ok-150` (Electron ABI 150).
Natijada node-pty oddiy `node` ABI'da emas, Electron ABI'da yig'ilgan, shuning uchun unit testlar soxta PTY bilan, haqiqiy PTY esa `smoke:agent` orqali.
**Umumiy fayl o'zgarishi:** `pnpm-workspace.yaml` ga `node-pty: false` (pnpm uni o'zi yig'masin) va `pnpm-lock.yaml` — ikkalasi ham ulashilgan fayllar, UI agenti `git pull` qilganda `pnpm install` qayta ishlatishi kerak.

## Qanday tekshirildi

| Tekshiruv                        | Buyruq                                     | Natija                                                                                                                                                                                         |
| -------------------------------- | ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tiplar                           | `pnpm run typecheck`                       | xatosiz (shared, worker, desktop; testlar ham tiplanadi)                                                                                                                                       |
| Unit testlar                     | `pnpm run test`                            | worker 49, shared 37, desktop 29, hammasi o'tdi                                                                                                                                                |
| Haqiqiy `claude` + Electron main | `pnpm --filter @olam/desktop smoke:agent`  | `agent.added starting` 237 ms, `first terminal data` 605 ms (spawndan 0.37 s keyin), 2.5 s da 1116 bayt chiqish, `resize`, `kill` → `agent.removed killed` 3.5 s, `agents left: 0`, `SMOKE OK` |
| node-pty Electron ABI            | yuqoridagi `ELECTRON_RUN_AS_NODE` buyrug'i | `ok-150`                                                                                                                                                                                       |

Unit testlar nimani qamraydi: argv (shellsiz, `--dangerously*` yo'q, muhit tozalangan, cwd = realpath), hamma hodisa zod'dan o'tadi va `seq` o'sadi, noto'g'ri papka/fayl/bo'sh yo'l/claude topilmasa toza xato va sozlama papkasi qolmaydi, ikki agent, terminal data/replay (200 KB limit)/input/resize, kill/o'zi yopilsa/`SessionEnd`/`dispose` da bitta `agent.removed`, hook serveri (token, yo'l, Host, JSON, hajm, handler xatosi 200 `{}`), sozlama fayli (token faqat 0600 faylda), IPC (tekshiruv, xato xaritasi, begona frame).

## Tayyor mezoni (A)

"tugma → ~2 s da haqiqiy sessiya, terminal yopilsa `agent.removed`": **bajarildi**, lekin "tugma" yo'q (renderer UI agentiniki): `agent.spawn` IPC buyrug'i va main'dagi `spawn` haqiqiy `claude` bilan 0.4 s da chiqish beradi va `kill` → `agent.removed` ishlaydi. "Terminal yopilsa" ikki yo'l: `kill` (sinalgan haqiqiy) va PTY o'zi yopilishi (faqat soxta PTY bilan sinalgan).

## Nima qilinmadi / sinalmadi

- **B bosqich** boshlanmadi: hook → status faqat asosiy ulangan va soxta hook bilan sinalgan (testda), haqiqiy `claude` da tahrir → `typing` bu bosqichda qayta tekshirilmadi (spike'da ishlagan). Ruxsatga javob berish mumkinligi `runtime-open-questions.md` da isbotlangan, lekin `manager` hali javob BERMAYDI (Claude o'z so'rovini terminalda ko'rsatadi).
- Renderer tomoni (preload ko'prigi haqiqiy oynada) ishga tushirilmadi; IPC faqat unit test bilan. Preload `sandbox: true` da `@olam/shared` (zod) ni bundle qiladi — bu build'da o'tdi, oynada ochilishi tekshirilmadi.
- Yangi papkada claude "trust" dialogi terminalda chiqadi; uni foydalanuvchi javoblaydi (UI xterm'da ko'radi). Dialog paytida hook kelmaydi, personaj `starting` da qoladi.
- Windows/macOS: hook buyrug'i `curl ... || true` va qo'sh tirnoqli yo'l sh uchun yozilgan; faqat Linux'da sinalgan. Qadoqlangan ilova (asar ichida node-pty → `asarUnpack` kerak) sinalmagan.
- `--resume`, saqlash, jamoa serveri, ruxsatlar markazi: C/D/E.
- Global hook (ecc "Fact-Forcing Gate") birinchi yozuvni sekinlatadi — `runtime-open-questions.md` §6; `typing` birinchi `PreToolUse` da noto'g'ri ishga tushishi mumkin.
