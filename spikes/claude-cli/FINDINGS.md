# Spike: haqiqiy `claude` sessiyasi + hook'lar + Electron (2026-12-02)

Versiyalar: claude 2.1.334, node 22.23.4, electron 45.6.0, node-pty 1.1.0, @xterm/xterm 6.0.0. Linux (GNOME, Wayland/Xwayland).
Dalil fayllari `runs/` ichida (git'ga kirmaydi): `events.jsonl` (har hook hodisasi), `pty.log`, `app.log`.
`~/.claude/settings.json` o'zgartirilmadi (mtime 2026-12-01 17:38). Ruxsat so'rovlari o'chirilmadi.

## Tayyor mezoni: BAJARILDI
`npx electron --no-sandbox . --selftest` (runs/electron-selftest/app.log): haqiqiy sessiya, `Write` → personaj `typing`, `Stop` → `idle`:
```
HOOK UserPromptSubmit  -> working
HOOK PreToolUse Write  -> typing
HOOK PermissionRequest -> waiting
HOOK PostToolUse Write -> working
HOOK Stop              -> idle      (hi.txt = "hello" yozilgan)
```
Holat faqat hook hodisasidan keladi (index.html `onHook`).

## Savollar
**1. `--settings` hook'lari interaktiv rejimda ishlaydimi?** HA. `--settings <fayl>` bilan berilgan 9 turdagi hook (curl → lokal HTTP, token sarlavhada) interaktiv PTY sessiyada ishladi: SessionStart (0.5s), UserPromptSubmit, Pre/PostToolUse, PermissionRequest, Notification, Stop, SubagentStop (runs/run1, run2). SessionEnd sinalmadi: sessiyani `kill` qildik.

**2. Maydonlar.** Hammasida: `session_id, transcript_path, cwd, scratchpad_dir, hook_event_name`. Qo'shimcha:
- SessionStart: `source` ("startup"), `model`
- UserPromptSubmit: `prompt_id, permission_mode, prompt`
- PreToolUse: `tool_name, tool_input, tool_use_id, effort, permission_mode`; PostToolUse: + `tool_response, duration_ms`
- PermissionRequest: `tool_name, tool_input, permission_suggestions` (masalan addRules), MCP bo'lsa `mcp_server`
- Notification: `message`, `notification_type` = `permission_prompt` (ruxsat so'rovidan ~6s keyin) yoki `idle_prompt` ("Claude is waiting for your input", Stop'dan ~60s keyin)
- Stop/SubagentStop: `last_assistant_message, stop_hook_active, background_tasks, agent_id, agent_type`
Eslatma: `permission_mode` global sozlamada `auto` edi (shu sabab run1 da so'rov chiqmadi); run2+ da `--permission-mode default` berdik.

**3. Xabarni yetkazish.** Terminalga yozish (PTY `write(matn)`, 400ms dan so'ng `\r`) ISHLAYDI: har safar `UserPromptSubmit` `prompt` maydoni bilan keldi (run2, run3a).
- Agent band paytida yozilsa Claude uni darhol qabul qiladi (0.5s ichida UserPromptSubmit) va joriy navbatga qo'shadi; bitta `Stop` keldi (run3a). Ya'ni **navbatni o'zimiz yuritishimiz kerak**: faqat `Stop`/`idle` holatida yozish.
- Ruxsat so'rovi ochiq paytda yozish SINALMADI to'liq (run3b da xabar so'rovdan oldin ketib qoldi). Qoida (so'rov ochiqda yozmaslik) taxmin bo'lib qoladi.
- Boshqa usul (MCP orqali, agent o'zi `team_read` chaqiradi) ishlaydi (4-savol), lekin agentni uyg'otmaydi; uyg'otish uchun baribir terminal kerak.

**4. `--mcp-config` interaktivda ko'rinadimi?** HA. 40 qatorlik stdio MCP (`mcp-team.js`) `team_read` asbobini berdi; Claude uni chaqirdi: `PreToolUse mcp__team__team_read`, `PermissionRequest` (`mcp_server` maydoni bilan), `PostToolUse` javobi `TEAMCHAT: marker-7731` (runs/run2). Birinchi chaqiruvda MCP asbob uchun ham ruxsat so'raydi. Asbob avval `ToolSearch` orqali topildi (deferred) — 1-2s qo'shimcha.

**5. `claude -w` yoki umumiy papka?** Qisman sinaldi.
- `-w spikewt` ishladi: worktree `<asosiy repo>/.claude/worktrees/spikewt`, branch `worktree-spikewt`, hook `cwd` = worktree, fayl o'sha yerda yozildi (run3c).
- LEKIN: yangi repoda "Workspace trust not yet accepted" xatosi bilan **ishlamaydi** — avval shu papkada oddiy `claude` ochib trust dialogini qo'lda qabul qilish kerak. `trust.js` bilan avtomatlashtirish ISHLAMADI (`~/.claude.json` da yozuv paydo bo'lmadi); `.claude.json` ni qo'lda tahrirlamadik.
- Worktree'lar "locked" holatda qoladi va o'zi tozalanmaydi; qo'lda `git worktree unlock/remove` kerak edi.
- Xulosa: ko'p agent bir fayl tahrirlasa worktree xavfsizroq, lekin birinchi ishga tushirish friksiyasi bor. Parallel yozish bo'yicha raqobat sinalmadi.

## Nima ishlamadi / kutilmagan
1. **`@electron/rebuild -w node-pty` ishlamadi**: electronjs.org dan headers yuklanmadi (tarmoq xatosi). Bundan tashqari muvaffaqiyatsiz rebuild node-pty ning oddiy node build'ini ham o'chirib yubordi (`npm rebuild node-pty` bilan tikladim). Yechim: PTY ni oddiy `node` jarayonida (`ptyhost.js`) ishlatib, Electron main bilan `fork()` IPC orqali gaplashtirdik. Haqiqiy dasturda buni qayta ko'rish kerak (yoki tarmoqli muhitda rebuild).
2. **`CLAUDE_CODE_CHILD_SESSION` env merosi**: dasturni Claude Code ichidan ishga tushirsak, ishchi Claude "Transcript saving is off" deydi va `transcript_path` fayli YARATILMAYDI (run1, run2, selftest). `session.js` env dan `CLAUDE_CODE_*`, `CLAUDECODE`, `AI_AGENT` ni olib tashlagach fayl paydo bo'ldi (run4, 611 KB). Demak JSONL zaxira yo'li faqat env tozalansa ishlaydi. Electron selftest bu tuzatishdan OLDIN yuritilgan.
3. `--no-sandbox` kerak bo'ldi (chrome-sandbox setuid emas). GPU/vaapi/ozone xatolari jurnalda, ammo oyna ishladi.
4. `capturePage` skrinshotlari holatdan orqada qoldi (`state-typing.png` da personaj hali "working"). Holat jurnali (app.log) ishonchli, skrinshotlar emas.
5. Hodisa tartibi: `PreToolUse Write` → 0.3s → `PermissionRequest`; shu oraliqda personaj qisqa `typing`, keyin `waiting`. `SubagentStop` Claude'ning o'zi "keyingi taklif" uchun ishga tushirgan ichki agentdan keldi (`last_assistant_message: "commit this"`) — `Stop` o'rniga uni idle belgisi qilib bo'lmaydi.
6. Avto-javob regex'lari mo'rt: runs/electron-selftest da ruxsat so'rovi 28s javobsiz turdi (regex kechikdi). Haqiqiy dasturda so'rovni `PermissionRequest` hook'i bilan aniqlash kerak, ekranni skanerlash emas.
7. Sinalmaganlar: `SessionEnd`, `--resume`, 2+ parallel sessiya, 7 GB xotira yuki, Pixel Agents hook'lari bilan yonma-yon ishlash, Windows/macOS.

## Fayllar
`session.js` (spawn + hook server), `ptyhost.js`, `main.js`/`preload.js`/`index.html` (Electron + xterm + personaj), `probe.js`, `probe2.js`, `probe3.js` (headless sinovlar), `mcp-team.js`, `trust.js` (ishlamadi).
Ishga tushirish: `npm i && npx electron --no-sandbox .`
