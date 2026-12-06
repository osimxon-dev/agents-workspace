# AgentLounge'ga hissa qo'shish / Contributing to AgentLounge

## O'zbekcha

AgentLounge loyihasiga hissa qo'shishga xush kelibsiz! Quyidagi qoidalar barcha ishtirokchilar va kod agentlari uchun amal qiladi.

### Talablar

- **Node.js:** `>=22.18` (`.nvmrc` faylida ko'rsatilgan)
- **pnpm:** `12.25.1` (yoki `npx pnpm@12.25.1`)
- **Claude Code CLI:** haqiqiy ishchi sessiyalarini sinash uchun `claude --version` va `claude auth status` (`"loggedIn": true`) ishlashi kerak

### O'rnatish va tekshirish

```bash
pnpm install --frozen-lockfile
pnpm typecheck
pnpm test
pnpm build
```

> **Eslatma:** Haqiqiy `claude` jarayonini ishga tushiradigan sinovlar (smoke, yuk sinovlari) Claude limitini sarflaydi. Ularni faqat kerak bo'lganda va ruxsat bilan ishga tushiring.

### Branch va PR qoidalari

1. **Sinxronlash:** Ish boshlashdan oldin asosiy branch bilan yangilang:
   ```bash
   git fetch && git merge origin/main
   ```
   Konflikt chiqsa, davom etmasdan muammoni hal qiling.
2. **Bitta vazifa — bitta branch — bitta PR:** `main` branchiga to'g'ridan-to'g'ri push qilmang va `--force` ishlatmang.
3. **Fayl qo'shish:** `git add -A` yoki `git add .` ishlatmang — faqat o'zingiz o'zgartirgan fayllarni nomi bilan qo'shing.
4. **Egalik chegaralari:** Faqat o'z vazifangizga tegishli papkalarda ishlang (`AGENTS.md` dagi jadvalga qarang). `packages/shared` ni faqat Runtime egasi o'zgartiradi; boshqalar so'rovni `docs/contract-requests/` ga yozadi.
5. **Xavfsizlik:** Kalitlar, tokenlar, shaxsiy email yoki `/home/...` kabi shaxsiy yo'llarni commit qilmang.
6. **PR yaratish:** `gh pr create --base main --title "..." --body "..."` orqali PR oching. PR'ni o'zingiz birlashtirmang.

### Commit uslubi

[Conventional Commits](https://www.conventionalcommits.org/) formatidan foydalaning:

- `feat:` — yangi funksiya
- `fix:` — xatoni tuzatish
- `docs:` — hujjatlar
- `chore:` — texnik ishlar, sozlamalar
- `refactor:` — kodni qayta tuzish
- `test:` — testlar
- `ci:` — CI/CD o'zgarishlari
- `build:` — yig'ish (build) tizimi

---

## English

Welcome to contributing to **AgentLounge**! The following guidelines apply to all contributors and coding agents.

### Prerequisites

- **Node.js:** `>=22.18` (see `.nvmrc`)
- **pnpm:** `12.25.1` (or `npx pnpm@12.25.1`)
- **Claude Code CLI:** required only if running live worker session checks (`claude --version` and `claude auth status` with `"loggedIn": true`)

### Setup and Verification

```bash
pnpm install --frozen-lockfile
pnpm typecheck
pnpm test
pnpm build
```

> **Note:** Tests that spawn a real `claude` process consume Claude usage limits. Do not run live smoke/load tests without explicit permission.

### Branch and PR Rules

1. **Stay up to date:** Before starting work, run:
   ```bash
   git fetch && git merge origin/main
   ```
   Stop and resolve any conflicts before continuing.
2. **One task, one branch, one PR:** Never push directly to `main` and never use `--force`.
3. **Staging files:** Do not use `git add -A` or `git add .`; stage only the specific files you changed.
4. **Ownership boundaries:** Only modify directories assigned to your task (see `AGENTS.md`). Changes to `packages/shared` are owned by Runtime; others should open a request under `docs/contract-requests/`.
5. **Security:** Never commit secrets, tokens, personal email addresses, or local paths such as `/home/...`.
6. **Opening a PR:** Use `gh pr create --base main --title "..." --body "..."`. Do not merge your own PR.

### Commit Style

Follow [Conventional Commits](https://www.conventionalcommits.org/):

- `feat:` — new feature
- `fix:` — bug fix
- `docs:` — documentation
- `chore:` — maintenance and tooling
- `refactor:` — code refactoring
- `test:` — tests
- `ci:` — CI/CD workflows
- `build:` — build system changes
