# Agentlar uchun qoidalar

Bu fayl repoda ishlaydigan har qanday kod agentiga (Antigravity/agy, Codex va boshqalar) tegishli. Loyiha: TeamHouse (ilgari "AgentLounge", undan oldin "Olam" deb atalgan), Electron'da piksel ofis, unda haqiqiy `claude` CLI sessiyalari personaj bo'lib ishlaydi.

Ish boshlashdan oldin o'qi: `docs/roadmap/next/00-umumiy.md` (umumiy qoidalar), `docs/STATUS.md` (nima tayyor), va senga berilgan vazifa fayli.

## Git (majburiy)

- Bitta agent = bitta papka (worktree) = bitta branch = bitta PR. Faqat o'zingga berilgan papkada ishla.
- Birinchi qadam: `git fetch && git merge origin/main`. Konflikt bo'lsa to'xta va foydalanuvchiga ayt.
- `git add -A` va `git add .` ishlatma: faqat o'zing o'zgartirgan fayllarni nomi bilan qo'sh.
- Push: `git push -u origin <branch>`. PR: `gh pr create --base main --title "..." --body "..."`.
- PR'ni birlashtirma, `main`ga to'g'ridan-to'g'ri push qilma, `--force` ishlatma.

## Egalik

Faqat vazifangdagi papkalarga tegasan. Boshqa joyda xato topsang, tuzatma: hisobotga yoz va qaysi agentga berilishi kerakligini ayt.

| Egasi   | Papkalar                                                                                                     |
| ------- | ------------------------------------------------------------------------------------------------------------ |
| UI      | `apps/desktop/src/renderer`, `packages/tokens`, `packages/world`, `packages/assets`, `docs/design`           |
| Runtime | `apps/desktop/src/main`, `apps/desktop/src/preload`, `apps/worker`, `packages/shared`                        |
| Release | `apps/desktop/package.json`, electron-builder sozlamasi, `.github/workflows`, `README.md`, `docs/install.md` |

`packages/shared` ni faqat Runtime o'zgartiradi. Boshqalar so'rovni `docs/contract-requests/<agent>-<mavzu>.md` ga yozadi.

## Tekshirish

- `pnpm install --frozen-lockfile && pnpm typecheck && pnpm test && pnpm build`. `pnpm` topilmasa `npx pnpm@12.25.1 ...`.
- "Tayyor" faqat isbotlanganda. Sinalmagan narsani "sinalmadi" deb yoz, sababini ko'rsat.
- Haqiqiy `claude` ishga tushiradigan sinovlar (smoke, yuk sinovi) foydalanuvchining Claude limitini sarflaydi: foydalanuvchi ruxsatisiz ishga tushirma.

## Hisobot

Har vazifa oxirida `docs/reports/<nom>.md`: nima qilindi, qaysi buyruq qanday natija berdi (raqamlar bilan), nima qilinmadi. UI o'zgarishi bo'lsa 1440x900 va 375px skrinshot.

## Xavfsizlik

- Repo public: kalit, token, email, `/home/...` kabi shaxsiy yo'l, litsenziyasi tasdiqlanmagan uchinchi tomon rasmini commit qilma.
- Foydalanuvchining global sozlamalariga (`~/.claude`, `~/.gemini`) tegma.
- Fayl yoki papkani o'chirish faqat vazifada aytilgan bo'lsa.

## Dizayn va til

Minimal qora dizayn, bitta urg'u rangi (amber), ichma-ich karta yo'q. Har matn uch tilda: o'zbek, ingliz, rus.
