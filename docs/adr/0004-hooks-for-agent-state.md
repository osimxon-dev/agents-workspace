# 0004: agent holati uchun Claude Code hook'lari

**Holat:** qabul qilingan (2026-12-02).  
**Manba:** PR #9, #11, #22, #31 ([`docs/reports/runtime-open-questions.md`](../reports/runtime-open-questions.md), [`docs/reports/runtime-A.md`](../reports/runtime-A.md), [`docs/reports/runtime-next.md`](../reports/runtime-next.md), [`docs/reports/startup-prompt.md`](../reports/startup-prompt.md)).

## Kontekst

Ofisdagi personajlarning jonli holatini (`thinking`, `typing`, `reading`, `running`, `waiting_permission`, `waiting_input`, `idle`) ko'rsatish uchun ishonchli signal kerak edi. Spike davomida terminal chiqishini ANSI tozalanib regex bilan skanerlash sinab ko'rildi, lekin so'zlar bir-biriga yopishib qolishi (`Doyouwanttocreate`) va TUI qayta chizilishi sababli bu usul ishonchsiz chiqdi.

## Qaror

- Agent holati asosiy manba sifatida Claude Code'ning `--settings` orqali berilgan hook'laridan olinadi (`packages/shared/src/agents.ts` → `statusForHook`).
- Electron main `127.0.0.1` da tasodifiy port va 24 baytli tasodifiy token bilan lokal HTTP server (`hooks.ts`) ko'taradi.
- Token `ps` da ko'rinmasligi uchun `0600` huquqli `hook-header.txt` fayliga yoziladi; hook buyrug'i `curl` orqali `POST /<uuid>/<Event>` yuboradi (`|| true`).
- `PermissionRequest` hook'i javob berilguncha ushlab turiladi (`permissionWaitMs = 240 s < curl 250 s < hook 260 s`).
- `StatusLine` oxirgi endpoint orqali kontekst foizi, tokenlar va limit oynalarini yuboradi.
- `SubagentStop` idle belgisi sifatida olinmaydi; `SessionStart` 8 soniyada kelmasa `startupPromptMs` taymeri `waiting_input` (`agentlounge:startup`) holatini chiqaradi.

## Oqibatlar

- Foydalanuvchining global `~/.claude/settings.json` fayli o'zgarmaydi.
- Ruxsat so'rovlari va holat o'zgarishlari terminal matnini taxmin qilmasdan aniq JSON hodisalardan olinadi.
- Agar foydalanuvchining o'z global hook'lari bo'lsa (masalan, bloklovchi `PreToolUse`), ular ham ishlaydi va birinchi asbob chaqiruvini sekinlashtirishi mumkin; Doctor paneli bu haqda ogohlantiradi.
