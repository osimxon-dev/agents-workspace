# Agentlar bilan ishlash tartibi

AgentLounge repozitoriysida bir nechta kod agenti parallel ishlashi uchun qat'iy worktree, branch va egalik qoidalari amal qiladi. Asosiy va majburiy qoidalar ildizdagi [AGENTS.md](../../AGENTS.md) faylida yozilgan — ish boshlashdan oldin avval o'sha faylni o'qing.

## Bitta agent = bitta papka = bitta branch = bitta PR

- Har bir agent o'zining alohida `git worktree` papkasida va o'z branchida (`agent/<mavzu>`) ishlaydi. Boshqa agentning papkasiga yoki branchiga tegilmaydi.
- Ish boshlashda birinchi buyruq: `git fetch && git merge origin/main`. Konflikt chiqsa darhol to'xtab foydalanuvchiga xabar beriladi.
- `git add -A` va `git add .` taqiqlangan — faqat o'zingiz o'zgartirgan fayllarni nomi bilan `git add` qiling.
- PR'ni birlashtirmang, `main` ga to'g'ridan-to'g'ri push qilmang va `--force` ishlatmang.

## Egalik chegaralari ([AGENTS.md](../../AGENTS.md))

| Egasi       | Papkalar                                                                                                       |
| ----------- | -------------------------------------------------------------------------------------------------------------- |
| **UI**      | `apps/desktop/src/renderer`, `packages/tokens`, `packages/world`, `packages/assets`, `docs/design`             |
| **Runtime** | `apps/desktop/src/main`, `apps/desktop/src/preload`, `apps/worker`, `packages/shared`                          |
| **Release** | `apps/desktop/package.json`, `electron-builder` sozlamasi, `.github/workflows`, `README.md`, `docs/install.md` |

- `packages/shared` ni faqat Runtime o'zgartiradi. Boshqa agentga shartnoma o'zgarishi kerak bo'lsa, so'rovni `docs/contract-requests/<agent>-<mavzu>.md` ga yozadi.
- Boshqa agentning papkasida xato topsangiz, uni o'zingiz tuzatmang — hisobotda qayd etib tegishli agentga bering.

## Tekshirish, hisobot va xavfsizlik

- Har bir texnik vazifa oxirida `docs/reports/<nom>.md` da hisobot qoldiriladi (nima qilindi, aniq buyruq va raqamlar, nima sinalmadi).
- Sinalmagan narsa hech qachon "tayyor" deyilmaydi.
- Repo ochiq (`public`): tokenlar, API kalitlar, elektron pochta, `/home/...` kabi shaxsiy yo'llar va litsenziyasi tasdiqlanmagan rasmlar commit qilinmaydi. Foydalanuvchining `~/.claude` yoki global sozlamalariga tegilmaydi.
- Barcha foydalanuvchi matnlari uch tilda (`uz`, `en`, `ru`) yuritiladi.
