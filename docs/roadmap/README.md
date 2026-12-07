# Ikki agentni ishga tushirish (1-raund — tarixiy, joriy reja: `docs/roadmap/next/00-umumiy.md`)

| Agent      | Fayl                               |
| ---------- | ---------------------------------- |
| 1. UI/UX   | `docs/roadmap/01-ui-ux-agent.md`   |
| 2. Runtime | `docs/roadmap/02-runtime-agent.md` |

Ikkalasi avval `docs/roadmap/00-yagona-reja.md` ni o'qiydi. **Har agent o'z papkasida** ochiladi.

## Terminal buyruqlari

Papka va branch yaratish (bir marta). Fayllar `main` ga qo'shilguncha shu branchdan boshlanadi:

```bash
cd ~/Desktop/agents-workspace-main && git fetch && git worktree add ~/Desktop/agents-ui -b agent/ui-office origin/docs/roadmap
```

```bash
cd ~/Desktop/agents-workspace-main && git fetch && git worktree add ~/Desktop/agents-runtime -b agent/runtime-core origin/docs/roadmap
```

Runtime uchun spike natijalari `docs/roadmap/00-yagona-reja.md` §3 da jamlangan (kod PR #9 git tarixida).

Agentni ochish (har biri alohida terminalda):

```bash
cd ~/Desktop/agents-ui && claude
```

```bash
cd ~/Desktop/agents-runtime && claude
```

`pnpm` topilmasa, hamma `pnpm ...` buyrug'i o'rniga `npx pnpm@12.25.1 ...` ishlating.

## Agentga yoziladigan matn

UI:

```text
docs/roadmap/00-yagona-reja.md mavjudligini tekshir (yo'q bo'lsa to'xta va ayt). Keyin uni o'qi, so'ng docs/roadmap/01-ui-ux-agent.md ni bajar. Faqat o'z papkangda ishla. git add -A ishlatma.
```

Runtime:

```text
docs/roadmap/00-yagona-reja.md (§3 spike natijalari bilan) mavjudligini tekshir (yo'q bo'lsa to'xta va ayt). Keyin uni o'qi, so'ng docs/roadmap/02-runtime-agent.md ni bajar. Faqat o'z papkangda ishla. git add -A ishlatma.
```

## Tartib

UI va Runtime bir vaqtda ishlaydi. UI 3-bosqichda to'xtab Runtime interfeysini kutadi. Tugagan ishlar Pull Request bilan `main` ga qo'shiladi.
