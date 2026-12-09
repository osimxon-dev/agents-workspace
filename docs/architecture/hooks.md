# Hook'lar va agent holatini aniqlash

AgentLounge ishchining terminal matnini regex bilan o'qishga tayanmaydi (spike sinovlarida terminal matnini skanerlash ishonchsiz ekani isbotlangan, `docs/reports/runtime-open-questions.md`). Buning o'rniga har bir `claude` sessiyasi maxsus `--settings` fayli orqali lokal HTTP hook serveriga JSON hodisalarni yuboradi.

## Lokal hook serveri (`apps/desktop/src/main/agents/hooks.ts`)

1. `AgentManager.start()` ishga tushganda `127.0.0.1` da tasodifiy port (`listen(0, '127.0.0.1')`) va 24 baytli kriptografik tasodifiy token (`randomBytes(24).toString('hex')`) bilan HTTP server ochiladi.
2. Har bir so'rov tekshiriladi:
   - Faqat `POST /<session-uuid>/<Event>` marshruti qabul qilinadi (boshqa yo'llar `404`).
   - `Host` sarlavhasi aniq `127.0.0.1:<port>` bo'lishi shart (DNS-rebinding himoyasi, aks holda `403`).
   - `x-agentlounge-token` sarlavhasi `timingSafeEqual` bilan solishtiriladi (aks holda `403`).
   - Tana hajmi 1 MB (`1_000_000` bayt) bilan cheklangan (`413`).
   - Handler ichida kutilmagan xato bo'lsa ham `200 {}` qaytariladi — hook xatosi ishchini to'xtatib qo'ymasligi kerak.
3. Har bir ishchi uchun `<userData>/sessions/<uuid>/` papkasida (`0700` huquq) ikki fayl yaratiladi (`0600` huquq):
   - `hook-header.txt` — token shu faylda saqlanadi, shuning uchun `ps` jarayonlar ro'yxatida ko'rinmaydi;
   - `settings.json` — hook buyruqlari (`curl -s -m <max> -H @hook-header.txt --data-binary @- http://127.0.0.1:<port>/<uuid>/<Event> || true`) va `statusLine` buyrug'i.
   - `|| true` sababi: agar AgentLounge yopilgan bo'lsa ham `curl` xatosi Claude'ni sindirmaydi.
   - Foydalanuvchining global `~/.claude/settings.json` fayli hech qachon o'zgartirilmaydi.

## Hook hodisasi → Agent holati jadvali

Manba: `packages/shared/src/agents.ts` (`statusForHook`).

| Hook hodisasi       | Shart / `tool_name`                          | `AgentStatus`        | Ofisdagi ko'rinish                                                   |
| ------------------- | -------------------------------------------- | -------------------- | -------------------------------------------------------------------- |
| `SessionStart`      | —                                            | `starting`           | Personaj eshikdan kiradi                                             |
| `UserPromptSubmit`  | —                                            | `thinking`           | O'ylash pufagi, stolida                                              |
| `PostToolUse`       | —                                            | `thinking`           | O'ylash holatiga qaytadi                                             |
| `PreToolUse`        | `Edit`, `Write`, `MultiEdit`, `NotebookEdit` | `typing`             | Yozish animatsiyasi                                                  |
| `PreToolUse`        | `Read`, `Grep`, `Glob`, `LS`                 | `reading`            | O'qish animatsiyasi                                                  |
| `PreToolUse`        | `Bash`                                       | `running`            | Buyruq pufagi                                                        |
| `PreToolUse`        | Boshqa asboblar                              | `thinking`           | O'ylash holati                                                       |
| `PermissionRequest` | —                                            | `waiting_permission` | Ruxsat pufagi                                                        |
| `Notification`      | `notification_type === 'idle_prompt'`        | `waiting_input`      | Savol pufagi                                                         |
| `Stop`              | —                                            | `idle`               | Dam oladi (pufak yo'q)                                               |
| `SubagentStart`     | —                                            | `null` (o'zgarmaydi) | Ishchi yonida kichik sub-agent chiqadi (pastdagi bo'lim)             |
| `SubagentStop`      | —                                            | `null` (o'zgarmaydi) | Spike topilmasi: sub-agent to'xtashi asosiy agent `idle` degani emas |
| `SessionEnd`        | —                                            | `exited`             | Ishchi ro'yxatdan o'chiriladi (`agent.removed`)                      |

Qo'shimcha holatlar:

- `error` — xato holati (ofisda ogohlantirish pufagi);
- PTY yopilsa (`onExit`) — jonli ro'yxatdan o'chiriladi (`killed` yoki `terminal_closed`); ilova yopilganda esa keyingi ochilishda `exited` holatida snapshot'da qaytadi.

## `PermissionRequest` hook'ini ushlab turish

`PermissionRequest` boshqa hook'lardan farq qiladi: AgentLounge HTTP javobini darhol yubormaydi (`apps/desktop/src/main/agents/manager.ts`):

- Vaqt ketma-ketligi (`hooks.ts`): AgentLounge kutishi (`permissionWaitMs`, standart **240 s**) < `curl -m` (**250 s**) < hook `timeout` (**260 s**). Oddiy hook'lar esa `curl -m 8`, timeout `10 s`.
- Foydalanuvchi UI'da **Ruxsat** yoki **Rad** bossa (`permission.answer`), hook'ga `hookSpecificOutput: { hookEventName: 'PermissionRequest', decision: { behavior: 'allow' | 'deny' } }` qaytadi.
- Vaqt tugasa (`timeout`), bo'sh `{}` qaytadi: Claude so'rovni o'z terminalida ko'rsatadi va chatga `system` xabari tushadi.
- Foydalanuvchi terminalning o'zida javob bersa (keyingi `PreToolUse`/`PostToolUse`... kelsa), ochiq so'rov `by: 'terminal'` bilan yopiladi.

## Boshlang'ich savolni aniqlash (`startupPromptMs`)

Claude yangi papkada "Do you trust this folder?" yoki toza profilda mavzu/kirish ekranini ko'rsatganda **hech qanday hook yubormaydi** (`docs/reports/startup-prompt.md`). Odatda `SessionStart` ~1 soniyada keladi. Shuning uchun `manager.ts` ishchi ochilganda `8000 ms` taymer qo'yadi:

- agar shu vaqtda `SessionStart` kelmasa, holat `waiting_input`, `activity.tool = 'agentlounge:startup'` ga o'tadi va chatga tizim xabari chiqadi;
- `SessionStart` kelishi bilan taymer bekor qilinadi, `ready = true` bo'ladi va `activity` tozalanadi.

## `StatusLine` ma'lumotlari

`settings.json` dagi `statusLine` buyrug'i Claude'ning status JSON'ini `/<uuid>/StatusLine` manziliga yuboradi (`manager.ts:onStatusLine`):

- `context_window.used_percentage` → `contextLeftPct` (`100 - used`);
- `context_window.total_input_tokens`, `total_output_tokens` → `usage.updated`;
- `rate_limits.five_hour` va `rate_limits.seven_day` (`used_percentage`, `resets_at` Unix soniyalari) → `limits.fiveHour`, `limits.weekly` va `limitLeftPct` (ikkalasidan kami). Ma'lumot kelmasa hech qanday qiymat o'ylab topilmaydi.

## Sub-agentlar (Agent/Task asbobi)

Ishchi `Agent` (2.1 dan oldin `Task`) asbobi bilan sub-agent ishga tushirsa, ofisda u ishchi stolining oldida kichik personaj bo'lib turadi va tugaganda yo'qoladi. Sub-agent ishchi emas: `list()`, chat, jamoa asboblari, terminal va `agent.kill` uni ko'rmaydi.

**Nega uchta hook kerak** (`claude` 2.1.339, `docs/reports/subagents.md`):

- `SubagentStart` faqat `agent_id`, `agent_type` beradi: tavsif yo'q.
- `SubagentStop`: `agent_id`, `agent_type`, `agent_transcript_path`.
- `PreToolUse` (`tool_name` `Agent`/`Task`): `tool_input.description` va `tool_use_id` bor, lekin `agent_id` yo'q.
- Fondagi (background) sub-agentning `PostToolUse` hodisasi ishga tushgan zahoti keladi, sub-agent esa ishlashda davom etadi.

**Qoidalar** (sof funksiya `subagentSignal` + `SubagentTracker`, `apps/desktop/src/main/agents/subagents.ts`):

| Hook                                     | Nima bo'ladi                                                                                                                                        |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PreToolUse`, `tool_name` `Agent`/`Task` | Yozuv ochiladi: `id` = `tool_use_id`, tavsif = `tool_input.description` (bo'lmasa `prompt`, keyin `subagent_type`), 80 belgigacha, `starting`       |
| `SubagentStart`                          | Eng eski bog'lanmagan yozuvga bog'lanadi (avval bir xil `agent_type`, keyin tartib bo'yicha), `running`. Yozuv bo'lmasa `agent:<agent_id>` ochiladi |
| `SubagentStop`                           | Shu `agent_id` li yozuv o'chadi                                                                                                                     |
| `PostToolUse` (shu `tool_use_id`)        | Yozuv faqat **bog'lanmagan** bo'lsa o'chadi (SubagentStart'siz eski `claude`, muvaffaqiyatsiz chaqiruv). Bog'langani fonda yashaydi                 |
| `Stop`                                   | Bog'lanmagan yozuvlar o'chadi (navbat tugadi, ular boshlanmagan)                                                                                    |
| Ishchi to'xtaydi (`remove()`)            | Barcha sub-agentlari o'chadi, bo'sh ro'yxat yuboriladi (Stop+kill holatida ham, u yerda `agent.removed` kelmaydi)                                   |

- Bitta ishchida ko'pi bilan 20 yozuv saqlanadi; noto'g'ri yoki uzun (`> 100` belgi) `id` lar e'tiborsiz qoldiriladi, hech qachon xato otilmaydi.
- `SubagentStart`/`SubagentStop` ochiq ruxsat so'rovini "terminalda javob berildi" deb yopmaydi: parallel sub-agent boshqasi ruxsat kutayotganda boshlanishi mumkin.
- Hodisa: `subagents.updated { parentId, subagents[] }` — bitta ishchining to'liq ro'yxati (`[]` = qolmadi). Sahifa qayta yuklansa `did-finish-load` da yana yuboriladi.
- Renderer (`office/subagents.ts`): ishchi bilan bir xil ko'rinish (o'sha `Wardrobe` tartibi), yarim o'lcham, ko'pi bilan 4 ta, qolgani `+N`. Ustiga olib borilsa yoki bosilsa tavsif kartasi chiqadi; bosish ishchining terminalini ochmaydi.
- Juftlash (bir nechta parallel ishga tushirishda `SubagentStart` → qaysi `PreToolUse`) taxminiy: xato bo'lsa tavsiflar almashib qolishi mumkin, soni esa doim to'g'ri.

## Bash o'zgarishlari (`agents/changes.ts`)

`Edit/Write/MultiEdit/NotebookEdit` fayl nomini hook'da beradi. `Bash` esa bermaydi: buyruq matnidan qaysi fayl o'zgarishini ishonchli bilib bo'lmaydi. Shuning uchun buyruqni emas, natijani solishtiramiz, faqat **git repoda**.

- **PreToolUse (Bash):** `git status --porcelain=v1 -z --untracked-files=all --ignored=matching -- .` va `git rev-parse HEAD`. Iflos fayllarning barmoq izi (hajm, mtime ns, inode) va ignore qilinganlar ro'yxati xotirada, `tool_use_id` bo'yicha saqlanadi. Fayl mazmuni nusxalanmaydi.
- **PostToolUse (Bash):** yana status. Oldin toza bo'lib endi iflos fayl = shu buyruq o'zgartirgan. Oldin iflos fayl faqat barmoq izi o'zgarsa o'zgargan hisoblanadi (commit/stash o'zgarish emas). HEAD siljigan bo'lsa (`checkout`, `reset --hard`, `pull`) `git diff --name-status <eski> <yangi>` ham qo'shiladi.
- **Qaytarish manbai:** oldin toza fayl uchun buyruqdan oldingi HEAD (`git cat-file --filters <sha>:<yo'l>`), kerak bo'lganda bir marta nusxa qilinadi, ruxsat bitlari (`100755`) saqlanadi. Oldin iflos fayl: "qaytarib bo'lmaydi" (`reason: dirty_before`). Yangi fayl: o'chiriladi. Oldin ignore qilingan, keyin ko'ringan fayl yangi hisoblanmaydi (hech qachon o'chirilmaydi). Symlink va papkalar (ichki repo, submodule) ro'yxatga kirmaydi.
- **Aniq emas (`reason: uncertain`):** boshqa ishchi shu papkada shu vaqtda asbob ishlatgan bo'lsa, yoki `PostToolUse` kelmagan bo'lsa (rad etilgan/uzilgan buyruq; `Stop`/`SessionEnd` da hisoblanadi). `conflict: true`, qaytarish faqat `force` bilan.
- **Tezlik:** har bosqichga 2 s. Oshsa shu Bash kuzatilmaydi, log'ga `changes` ogohlantirishi tushadi, hook kechikmaydi. Git `GIT_OPTIONAL_LOCKS=0` va `GIT_LITERAL_PATHSPECS=1` bilan, faqat `execFile` (shell yo'q).
- **Chegaralar:** 5 MB, loyiha ichi, bir buyruqqa 200 fayl. Ignore qilingan fayllar, fon (`run_in_background`) buyruqlari va git'siz loyiha kuzatilmaydi (panelda izoh bor).
