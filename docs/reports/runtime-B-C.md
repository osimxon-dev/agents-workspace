# Runtime, B (qisman) va C bosqichi: hisobot

Branch `agent/runtime-core`, 2026-12-03. claude 2.1.334, Electron 45.5.0, Node (vitest) 22.23, Electron ichidagi Node 24.22. `origin/main` bilan merge konfliktsiz o'tdi.

## Nima qilindi
- **Saqlash (C):** `apps/desktop/src/main/store.ts`, `node:sqlite` (yangi npm bog'liqlik yo'q, `pnpm-lock.yaml` o'zgarmadi). Jadvallar `sessions`, `projects`, `settings`. Yozuvlar sinxron, spawn paytida yoziladi (chiqishda emas), shuning uchun ilova qulasa ham ishchilar qoladi. Fayl: `<userData>/olam.db`.
- **`agents.snapshot`:** har `did-finish-load` da (birinchi ochilish va har reload) yuboriladi. = ishlayotganlar (holat hook'dan: `agent.updated` bilan yangilanadigan) + oldingi ishga tushirishda ro'yxatda bo'lgan, hozir ishlamayotganlar (`status: 'exited'`). IPC handler'lar oyna yaratilishidan oldin ro'yxatdan o'tadi. Qo'shimcha pull buyrug'i `agents.list` (poygasiz).
- **Ro'yxatda qolish qoidasi (qaror, tekshirishingiz kerak):** ilova yopilganda (`dispose`) yoki qulaganda ro'yxatda bo'lgan ishchilar keyingi ochilishda qaytadi. Ilova ishlab turganda `agent.kill`, terminal o'zi yopilishi yoki `SessionEnd` bo'lgan ishchi ro'yxatdan chiqadi va qaytmaydi (UI'da u allaqachon `agent.removed` bilan yo'qolgan edi). Qatorning o'zi o'chmaydi, `agent.resume` hali ishlaydi. Ishlamayotgan (saqlangan) ishchida `agent.kill` = ro'yxatdan olib tashlash (`agent.removed killed`).
- **`agent.resume {sessionId}`:** `claude --resume <id> --settings <yangi fayl>` (+ rol bo'lsa `--append-system-prompt`), `--session-id` yo'q, papka = saqlangan `realpath`. Hook porti va tokeni har ishga tushirishda yangi, shuning uchun sozlama fayli qayta yoziladi. Xatolar: allaqachon ishlayapti → `conflict`; id noma'lum → `not_found`; papka yo'q → `not_found: project folder not found: <nom>`; Claude'da suhbat yo'q (hech narsa yuborilmagan, `~/.claude/projects/*/<id>.jsonl` yo'q) → aniq `not_found`. Tiklangan ishchi `agent.added` (xuddi shu `id`, `starting`) bilan keladi.
- **`projects.list|add|pick`, `settings.get|set`:** SQLite'da. `add` papka mavjud va katalog ekanini tekshiradi, `realpath` yozadi; `spawn` ham loyihani `lastUsedAt` bilan yozadi; ro'yxat oxirgi ishlatilgan birinchi. `pick` = `dialog.showOpenDialog` (`openDirectory`), bekor → `null`, aks holda `realpath`; loyihani o'zi qo'shmaydi. Standart sozlama `locale: 'uz'`. **`settings.set {skipPermissions:true}` rad etiladi** (`validation`); qiymat saqlangan bo'lsa ham argv'ga hech qachon `--dangerously-skip-permissions` va shunga o'xshash bayroq tushmaydi (testda DB'ga `true` yozib tekshirilgan).
- **`terminal.replay` → `{data, seq}`** va `projects.pick`, `agents.list` `packages/shared` ga qo'shildi; ro'yxat `docs/contract-requests/runtime-shared-changes-B-C.md` da. Bridge'dagi 5 band javobi: `docs/contract-requests/ui-agents-bridge.md` oxirida.
- Renderer'ga tegilmadi.

## Qanday tekshirildi
| Tekshiruv | Natija |
|---|---|
| `pnpm run typecheck` | xatosiz |
| `pnpm run test` | worker 49, shared 37, world 17, desktop **56** (17 yangi: `test/persistence.test.ts`), hammasi o'tdi. Baseline (o'zgartirishdan oldin): 49/37/17/39, hammasi o'tgan |
| Yangi unit testlar | snapshot (id/name/role/spriteKey/`exited`), yopilganda hech kim o'chmaydi, kill/o'zi yopilgan qaytmaydi, qulash (dispose'siz) dan keyin ham qaytadi, nomlar davom etadi (`Agent 2`), saqlangan ishchini olib tashlash, resume argv (`--resume <id>`, `--session-id` yo'q, ruxsat bayrog'i yo'q, cwd), conflict/not_found/transcript yo'q xatolari, loyihalar (realpath, tartib, xatolar, qayta ochilganda), settings (default, qisman, rad etish, persistence), `projects.pick` (symlink→realpath, bekor→null, mavjud emas→xato), replay `seq`, `node:sqlite` vitest ichida ishlaydi |
| **Haqiqiy `claude`, 2 ishchi, ilovani qayta ochish** (`pnpm --filter @olam/desktop smoke:reopen`, izolyatsiyalangan `OLAM_USER_DATA`) | **OK.** 1-ishga tushirish: 2 haqiqiy ishchi, har biriga maxfiy so'z ("PINEAPPLE-42", "KUMQUAT-77"), ikkalasida `Stop → idle` (~9.7 s), `app.quit()` bilan chiqildi. 2-ishga tushirish (yangi jarayon, o'sha DB): snapshot 2 ishchi, ikkalasi `exited`, id/name/role/papka bir xil; ikkalasi `agent.resume` bilan tiklandi, har biri uchun hook `SessionStart source=resume` (bir xil id), va savolga javob transkriptdan o'qildi: `PINEAPPLE-42`, `KUMQUAT-77`. Resume ~8.5 s da javob berdi. |
| `pnpm --filter @olam/desktop smoke:agent` (A) qayta | `SMOKE OK` (replay turi o'zgargani sababli qayta yurgizildi). Eslatma: u haqiqiy profil `userData` sida `olam.db` yaratadi (bir qator, `kill` bilan ro'yxatdan chiqarilgan) |
| **Haqiqiy oyna + snapshot** | 2-ishga tushirishdan keyingi izolyatsiyalangan DB bilan oyna ochildi (`OLAM_SMOKE`, claude ishga tushirilmadi): renderer ro'yxatida **Smoke 1 (Frontend, chiqib ketdi)** va **Smoke 2 (worker, chiqib ketdi)** ko'rindi: `docs/reports/runtime-B-C-reopen.png`. Topilma (UI agentiga): sarlavha hamon "Agent yo'q" deydi, ya'ni `exited` ishchilar hisobga olinmaydi; ofisda personajlar ko'rinmadi (faqat ro'yxat). Bu UI qarori, tekshirib ko'ring |
| `activity: undefined` IPC'da saqlanishi | Haqiqiy Electron 45 oynasida sinaldi: kalit saqlandi (`keys:["status","activity"]`) |
| `node:sqlite` Electron bundle'da | ishlaydi (smoke), `require("node:sqlite")` tashqi |

## Muhim topilmalar
- Claude 2.1.334 yangi papkada ishonch dialogi: standart tanlov **"No, exit"** (Enter yuborilsa Claude chiqib ketadi). "Yes, I trust this folder" uchun avval Pastga (`\x1b[B`), keyin Enter kerak. Spike'dagi `\r` eskirgan. Dialog paytida hook kelmaydi.
- Xabar terminalga kiritilishi uchun "tayyor" belgisi yo'q (TUI bo'shliq o'rniga kursor harakati chizadi, "for shortcuts" yozuvi bu profilda yo'q: `auto mode on` chiqadi). Smoke chiqish 2.5 s jim bo'lishini kutadi. Ehtimol `SessionStart` hook yaxshiroq "tayyor" signali bo'ladi, lekin bu sinalmagan (smoke jimlik evristikasidan foydalandi).
- Transkript `Stop` dan keyin biroz kechikib yoziladi (smoke 10 s gacha kutadi).
- Resume faqat kamida bitta xabar yuborilgan sessiyada ishlaydi.

## Nima qolgan / tayyor deb yozilmaydi
- **B to'liq emas.** Haqiqiy `claude` bilan ko'rilgan holatlar: `starting`, `thinking` (UserPromptSubmit), `idle` (Stop), `exited` (snapshot). **Tekshirilmagan** (bu bosqichda): tahrir → `typing`, o'qish → `reading`, Bash → `running`, so'rov → `waiting_permission`, `waiting_input`. Sababi: bu profilda Claude `auto mode` da, ruxsat so'rovi tez-tez chiqmaydi, va unit testlarda faqat soxta hook bor. **Qilinmagan:** JSONL zaxira holat, terminalda boshqa joyda boshlangan sessiyalarni aniqlash, ruxsatga hook orqali javob (`manager` hali javob BERMAYDI).
- **C da qilinmagan:** tarix (tugagan sessiyalar ro'yxati/UI uchun buyruq yo'q; qatorlar DB'da bor), `contextLeftPct`, `isCoordinator` saqlanadi lekin hech qayerda `true` bo'lmaydi.
- `terminal.replay` `seq` ni UI qo'llashi kerak (hali qo'llanmagan).
- `agent.resume` ishchi papkasi o'chirilgan yoki Claude suhbati yo'qolgan holda faqat xato qaytaradi; ro'yxatda `exited` bo'lib qoladi (UI "olib tashlash" uchun `agent.kill` ishlatadi).
- Faqat Linux. Qadoqlangan ilovada `node:sqlite` va `asarUnpack` sinalmagan.
- Ishchi soni 2 dan ortiq bo'lganda resume yuki (xotira) sinalmagan.
