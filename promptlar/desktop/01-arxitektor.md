# 01 Arxitektor: desktop poydevori
1. Eski `docs/CONTRACT.md` ni `docs/archive/` ga ko'chir; desktop shartnomasini (eskidan kuchda qolgan §4 model, holat mashinalari, §7 chat qoidalari bilan birlashtirib) yangi `docs/CONTRACT.md` qil.
2. `docs/contract-requests` ni yop: navbat nomlari, sandbox protokoli, xona/foydalanuvchi byudjeti kabi eskirganlarini belgilab.
3. pnpm workspace: `apps/desktop`, `apps/worker`, `packages/shared`, `packages/tokens`, `packages/world`, `packages/assets`.
4. `packages/shared`: modellar, IPC so'rov va hodisa zod sxemalari, `Store`, `LlmProvider`, asbob sxemalari.
5. Fixture: to'liq bitta ishni takrorlaydigan hodisalar (UI backendni kutmasligi uchun).
6. Oxirida branchlarni birlashtir va asosiy ssenariyni o'zing bosib ko'r.

## Tayyor mezoni
`pnpm install && pnpm typecheck && pnpm test && pnpm build` toza; mavjud 49 worker testi o'tadi; bo'sh Electron oynasi ochiladi.

## Umumiy qoida
Avval `promptlar/desktop/00-DESKTOP-SHARTNOMA.md` ni o'qi, keyin o'z eski promptingni (`promptlar/`) sifat talablari uchun ko'r; zid joyda desktop shartnomasi ustun. Faqat o'z papkangda ishla, alohida branch yoki worktree'da. Commit qilishda `git add -A` ishlatma. Hisobot: `docs/reports/<raqam>-desktop.md`: nima qilindi, qanday tekshirildi, nima qilinmadi.
