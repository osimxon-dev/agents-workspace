# Quickfix (T1–T5): `packages/shared` o'zgarishlari, 2026-12-05

`packages/shared/src/agents.ts` da faqat **qo'shimchalar** bor: hech narsa o'chirilmagan yoki qayta nomlanmagan. Bitta majburiy maydon qo'shildi (`settings.get` natijasida `permissionMode`), qolganlari ixtiyoriy.

## O'zgargan

1. **`workerPermissionMode`** (yangi zod enum): `'default' | 'acceptEdits' | 'plan'`. Har ishchi `claude` shu qiymat bilan `--permission-mode <qiymat>` oladi (T1). Ruxsat so'ramaydigan rejimlar (`bypassPermissions`, `auto`, `dontAsk`) ataylab yo'q. `manual` ham yo'q. `claude` 2.1.337 `--help` da `default` o'rniga `manual` ko'rsatiladi, lekin `default` hali qabul qilinadi (pastga qarang).
2. **`settings.get`** natijasi: `{ locale, skipPermissions, permissionMode }`. `permissionMode` **majburiy**, standart `'default'`. Bazada boshqa qiymat bo'lsa (qo'lda yozilgan, eski yoki yangi ilova), `'default'` qaytadi, hech qachon bo'shroq rejim emas.
3. **`settings.set`** kirishi: `permissionMode?: workerPermissionMode`. Faqat keyin ochilgan yoki davom ettirilgan ishchilarga ta'sir qiladi. Ro'yxatda yo'q qiymat zod'da `validation` bilan rad etiladi.
4. **Yangi buyruq `logs.open`** `{}` → `{}` (T5). Main xato jurnalini (`<userData>/logs/agentlounge.log`) tizim fayl menejerida ko'rsatadi (`shell.showItemInFolder`). Fayl hali yo'q bo'lsa, uning papkasini ochadi. Preload ro'yxati `agentCommands` dan olinadi, shuning uchun alohida ro'yxatga qo'shish kerak emas.
5. **`agentErrorReason`** (yangi zod enum): `folder_not_found, claude_not_started, too_many_workers, already_running, no_transcript, agent_gone, permission_closed, no_coordinator, coordinator_stopped, plan_active, unsafe_permissions`.
6. **`AgentResult` xatosi** endi `AgentErrorInfo = { code, message, reason?, detail? }` (T3). `reason` va `detail` faqat main ularni berganda bor, aks holda xato shakli avvalgidek `{ code, message }`. `detail` matnga kerak bo'lgan bitta qiymat:
   - `folder_not_found`: sinab ko'rilgan **to'liq absolyut yo'l** (`path.resolve`). Nisbiy yo'l ham absolyutga aylanadi.
   - `too_many_workers`: maksimal son (`"4"`).
   - `claude_not_started`: tizim xatosi (`spawn claude ENOENT`), 200 belgigacha.

## Xulq o'zgarishlari (UI uchun)

- `message` inglizcha, qisqa va texnik bo'lib qoladi (jurnal va testlar uchun). `folder_not_found` da u avvalgidek faqat papka nomini aytadi (`project folder not found: nope`). To'liq yo'l faqat `detail` da, uni UI ko'rsatadi.
- UI matni: `apps/desktop/src/renderer/errors.ts` → `errorText(error)`. Uch tilda `err.<reason>` matni, `reason` bo'lmasa `err.code.<code>` (`validation`, `not_found`, `conflict`, `permission_denied`, `internal`, boshqasi uchun `other`), main'ning `message`i esa texnik qism sifatida qo'shiladi. Matnga `detail` kerak bo'lsa-yu u kelmasa, kod bo'yicha umumiy matn chiqadi (`{detail}` hech qachon ko'rinmaydi).
- Ishchi argv: `[--session-id <id> | --resume <id>] --permission-mode <mode> --settings <file> ...`. Ruxsat so'rovini o'tkazib yuboradigan flag hech qachon berilmaydi (`skipPermissions` hali ham faqat saqlanadi).
- Ishchi muhiti: `TERM=xterm-256color` ga qo'shimcha `COLORTERM=truecolor` (T4).

## `default` haqida ochiq savol

`claude --help` (2.1.337) tanlovlari: `acceptEdits, auto, bypassPermissions, manual, dontAsk, plan`. `--permission-mode bogus` darhol rad etiladi, `--permission-mode default` esa qabul qilinadi. Haqiqiy sinovda ishchi pastki satrida **"manual mode on"** chiqdi va ruxsat so'rovi AgentLounge'ga keldi. Demak `default` hozir `manual` ning eski nomi sifatida ishlaydi. Claude bu nomni keyinroq olib tashlasa, ishchi ochilmaydi. O'shanda `workerPermissionMode` ga `manual` qo'shib, standartni almashtirish kerak bo'ladi (egasi qarori).
