# Runtime: hali javobsiz savollar (2026-12-02)

Sinovlar: `spikes/runtime-questions/` (`h.js` yordamchi, `q1`..`q4`). Har biri haqiqiy interaktiv `claude` 2.1.334 sessiyasi (node-pty), `--settings` orqali lokal HTTP hook serveri. Xom jurnallar `spikes/runtime-questions/runs/` (git'ga kirmaydi). Muhitdan `CLAUDE_CODE_*`, `CLAUDECODE`, `AI_AGENT` olib tashlangan. `~/.claude/settings.json` o'zgartirilmadi. Model Sonnet 5.5, Claude Pro.

## 1. Hook orqali ruxsatga javob berish mumkinmi? — HA (allow ham, deny ham)

`PermissionRequest` hook'i HTTP serverga boradi; server javobni ushlab turib (3 s), keyin `{"hookSpecificOutput":{"hookEventName":"PermissionRequest","decision":{"behavior":"allow"}}}` yoki `{"behavior":"deny","message":"..."}` qaytaradi. Hook skripti (curl) javob tanasini stdout'ga chiqaradi.

- `node q1-permission.js allow`: ekranda "Allowed by PermissionRequest hook", `q1.txt` yaratildi (mazmuni `allow`). PermissionRequest 23.4 s → PostToolUse 26.6 s (3 s kechikish bizniki).
- `node q1-permission.js deny`: fayl yaratilmadi; Claude "Write was denied with the message 'denied by Olam UI test'" deb xabar berdi va aylanib o'tishga urinmadi.
- Demak "ruxsatlar markazi" haqiqiy javob bera oladi; terminalga Enter yozish shart emas. Hook `timeout` (sinovda 120 s) foydalanuvchi javob berishi mumkin bo'lgan vaqtdan katta bo'lishi kerak; tugasa nima bo'lishi sinalmagan.
- Ehtiyot: ekran matnini skanerlash (regex) ISHONCHSIZ: `strip` qilingan matnda so'zlar yopishib qoladi ("Doyouwanttocreate"), q3 ning birinchi urinishida regex hech qachon mos kelmadi va 3 sessiya 150 s kutib qoldi. Faqat hook ishlatiladi.

## 2. `--resume` — ISHLAYDI

`node q2-resume-end.js`: A sessiyada "maxfiy so'z PINEAPPLE-42" aytildi, `/exit`; keyin `claude --resume <o'sha uuid>` → `SessionStart(source=resume)`, `session_id` o'zgarmadi, "maxfiy so'z nima edi?" → `last_assistant_message: "PINEAPPLE-42"`. Transkript faqat muhit tozalansa yoziladi (spike topilmasi).

## 3. Parallel sessiyalar va xotira (7 GB kompyuter)

`node q3-parallel.js 3` (3 ta sessiya, har biri o'z papkasida fayl yaratadi, ruxsat hook bilan):

- Uchalasi ham tugadi: SessionStart 0.8-1.0 s, Stop 19.9 / 27.7 / 27.7 s, 3 fayl bor.
- Eng yuqori RSS (uchala `claude` jarayon daraxti yig'indisi): **~1.6 GB** (~540 MB har biri). `MemAvailable` 1900 → 1467 MB. Sinov paytida kompyuter allaqachon 5.1 GB band edi (brauzer, IDE...).
- Xulosa: 3 ta real, 2 ta xavfsiz. Bu faqat xotira; Pro limiti sinalmadi.
- Sinalmagan: 3 dan ko'p, uzoq sessiyalar (xotira o'sishi), Electron + xterm bilan birga.

## 4. `SessionEnd` — ISHLAYDI

- `/exit` yozilganda: `SessionEnd` `reason=prompt_input_exit`, PTY `exitCode 0`.
- PTY `kill()` (SIGHUP) bilan: `SessionEnd` `reason=other` (0.5 s ichida), `exitCode 129`.
- Demak "personaj ketdi" hodisasi ikki manbadan: `SessionEnd` hook va PTY `exit`; ikkalasini ham tinglash kerak (hook kelmasligi mumkin, masalan jarayon SIGKILL).

## 5. Pixel Agents hook'lari bilan birga — ISHLAYDI (bir kompyuterda sinalgan)

Bu kompyuterda Pixel Agents global `~/.claude/settings.json` da 12 hodisaga `node ~/.pixel-agents/hooks/claude-hook.js` hook'ini qo'ygan va uning serveri ishlab turibdi. Barcha sinovlar shu hook'lar bilan yuritildi: bizning `--settings` hook'larimiz bilan ikkalasi ham ishlaydi (hook'lar qo'shiladi, bir-birini almashtirmaydi); jurnallarda hook xatosi yo'q. Pixel Agents o'z ofisida bizning sessiyalarni ko'rsatadimi, tekshirilmadi.

## 6. Foydalanuvchining global hook'lari xalaqit beradimi — HA, sezilarli

Foydalanuvchida `ecc` plagini "Fact-Forcing Gate" PreToolUse hook'i bor: sessiyadagi **birinchi** `Write`/`Bash` ni rad etadi ("faktlarni keltir"), Claude faktlarni yozib qayta urinadi. q1 jurnali: `PreToolUse:Write` (14.8 s) → `Bash` → yana `PreToolUse:Write` (23.0 s) → `PermissionRequest`; fayl yaratish ~9-25 s kechikdi, va deny sinovida Claude "birinchi urinish hook tomonidan to'sildi" deb yozdi.

- Ofisda buning ta'siri: personaj bir marta ortiqcha `typing → running → typing` ketma-ketligini ko'rsatadi; `PreToolUse` har doim fayl yozilganini bildirmaydi. Haqiqiy yozilish `PostToolUse` bilan tasdiqlanadi.
- Biz global sozlamaga tegmaymiz. Yechim variantlari: `PostToolUse` ga tayanish; Doctor'da "global hook'lar sessiyani sekinlashtirishi mumkin" deb ogohlantirish. `--bare` yoki `--setting-sources` bilan ishchini foydalanuvchi hook'laridan izolyatsiya qilish **sinalmadi** (u OAuth/skill/CLAUDE.md ni ham o'chirishi mumkin).

## 7. MCP asbobi va `--allowedTools` — ISHLAYDI

`node q4-allowedtools.js`: `--mcp-config <fayl> --strict-mcp-config --allowedTools mcp__team__team_read` → `PermissionRequest` hook'i **kelmadi**; `PreToolUse` → `PostToolUse` 0.2 s, javob `TEAMCHAT: marker-7731`. Ya'ni jamoa serveri asboblarini oldindan ruxsat qilish mumkin; bu ruxsat faqat shu sessiya argumentida, global sozlama emas. Yozuvchi asboblarni (`team_post`) ham shunday ruxsat qilish yoki ruxsat markaziga qoldirish — qaror D bosqichida.

## Hali sinalmagan

Hook `timeout` tugagandagi xatti-harakat; 4+ sessiya; uzoq sessiyada xotira; ruxsat so'rovi ochiq paytda terminalga yozish (qoida: yozmaymiz, sinalmaydi); `--bare`/`--setting-sources` bilan izolyatsiya; Windows/macOS.
