# Ishlab chiqish muhiti (Setup)

AgentLounge pnpm workspace sifatida tuzilgan (`apps/desktop`, `apps/worker`, `packages/shared`, `packages/tokens`, `packages/world`, `packages/assets`).

## Talablar

- **Node.js:** `>= 22.18` (`.nvmrc` da `22.18`).
- **pnpm:** `12.25.1` (`packageManager` maydoni). `pnpm` PATH'da topilmasa `npx pnpm@12.25.1 ...` yoki `corepack pnpm ...` ishlating.
- **Claude Code CLI:** `claude --version` va `claude auth status` (`"loggedIn": true`) — faqat haqiqiy ishchilarni ishga tushiradigan smoke sinovlar va ilovani ishlatish uchun.
- **Linux C++ toolchain (`node-gyp`):** `node-pty` ni Electron ABI'si uchun kompilyatsiya qilish uchun (`make`, `g++`, `python3` va Electron headerlarini yuklash uchun tarmoq).
- **Platforma:** hozircha Linux x86_64 asosiy muhit; Windows va macOS build'lari sozlanmagan.

## O'rnatish

```bash
pnpm install --frozen-lockfile
```

`apps/desktop` ning `postinstall` skripti `install-electron` va `node scripts/rebuild-pty.mjs --soft` ni chaqiradi (`--soft` tufayli C++ toolchain yoki tarmoq bo'lmaganda o'rnatish yiqilmaydi, lekin keyin qo'lda qayta yig'ish kerak bo'ladi).

## Asosiy `pnpm` buyruqlari

| Buyruq                                               | Vazifasi                                                                                               |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `pnpm dev`                                           | Electron desktop ilovasini dev rejimida ishga tushirish (`pnpm --filter @agentlounge/desktop run dev`) |
| `pnpm typecheck`                                     | Barcha paketlarda TypeScript tekshiruvi (`pnpm -r --workspace-concurrency=1 run typecheck`)            |
| `pnpm test`                                          | Barcha paketlarda unit testlar (`pnpm -r --workspace-concurrency=1 run test`)                          |
| `pnpm build`                                         | Barcha paketlarni yig'ish (`pnpm -r --workspace-concurrency=1 run build`)                              |
| `pnpm --filter @agentlounge/desktop run rebuild:pty` | `node-pty` ni Electron ABI'si uchun qat'iy qayta yig'ish                                               |
| `pnpm --filter @agentlounge/desktop run dist:linux`  | `electron-vite build` + Linux AppImage yig'ish (`apps/desktop/dist/`)                                  |

## Muhim eslatmalar

- `pnpm-workspace.yaml` da `node-pty: false` (`allowBuilds`) qo'yilgan: `node-pty` oddiy Node uchun emas, Electron ABI uchun `rebuild-pty.mjs` orqali yig'iladi.
- Worktree ichida `electron .` SUID sandbox (`chrome-sandbox`) tufayli ishga tushmasa, `--no-sandbox` qo'shmang — yig'ilgan AppImage'ni `--appimage-extract-and-run` bilan sinang (`docs/reports/quickfix.md`).
- Haqiqiy `claude` ishga tushiradigan smoke/testlar foydalanuvchining Claude limitini sarflaydi; ularni egasi ruxsatisiz ishlatmang ([AGENTS.md](../../AGENTS.md)).
