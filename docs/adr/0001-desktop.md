# 0001: serversiz desktop

**Holat:** qabul qilingan (2026-12-01).

## Qaror

Electron ilovasi. Orkestrator, saqlash, fayl asboblari va kalitlar main tomonda; renderer faqat IPC orqali. Redis, Postgres, BullMQ, WebSocket yo'q.

## Versiyalar (npm'dan tekshirilgan)

pnpm 12.25.1, Electron 45.5.0, electron-vite 6.0.0, Vite 7.3, TypeScript 5.9.3, zod 4, Vitest 5.

- TypeScript 7 chiqqan, lekin worker 5.9 da yozilgan va sinalgan; hozircha butun repo 5.9.
- pnpm bog'liqliklarning o'rnatish skriptlarini bloklaydi: ruxsat `pnpm-workspace.yaml` dagi `allowBuilds` da.
- Electron 45 binar faylni o'zi yuklamaydi: `apps/desktop` ning `postinstall` skripti `install-electron` ni chaqiradi.
- Sandbox'li preload CommonJS bo'lishi uchun `apps/desktop` da `"type": "module"` yo'q.

## Electron ichidagi muhit (bu kompyuterda o'lchangan)

Node 24.22.3, Chrome 156. `node:sqlite` ishlaydi (SQLite 3.54.1). Demak `SqliteStore` uchun native modul shart bo'lmasligi mumkin; tanlov 04 da.
