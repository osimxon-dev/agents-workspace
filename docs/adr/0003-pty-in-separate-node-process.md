# 0003: `node-pty` va PTY jarayoni modeli

**Holat:** qabul qilingan (2026-12-02, PR #9), Runtime A da yangilangan (PR #11).  
**Manba:** PR #9 ([`docs/roadmap/00-yagona-reja.md`](../roadmap/00-yagona-reja.md) §3), PR #11 ([`docs/reports/runtime-A.md`](../reports/runtime-A.md), "PTY qarori").

## Kontekst

`claude` CLI interaktiv TUI dasturi bo'lgani uchun oddiy pipe (`stdin`/`stdout`) o'rniga psevdoteerminal (`node-pty`) talab qiladi. PR #9 spike'ida `@electron/rebuild` tarmoq xatosi bergani uchun `node-pty` ni Electron main'dan tashqarida — oddiy `node` jarayonida (`ptyhost.js`) ishga tushirib, `fork()` orqali bog'lash sinovdan o'tgan edi.

## Qaror

1. **Spike (PR #9):** `node-pty` ni alohida `ptyhost.js` Node jarayonida yuritish vaqti-vaqti bilan ishlagan vaqtinchalik yechim bo'ldi.
2. **Yangilanish (PR #11, amaldagi kod):** `@electron/rebuild` xatosining sababi `https://www.electronjs.org/headers` yo'naltirishida ekani aniqlandi. `apps/desktop/scripts/rebuild-pty.mjs` to'g'ridan-to'g'ri `node-gyp` ni `--dist-url=https://electronjs.org/headers` ("www" siz) bilan chaqiradi. Natijada `node-pty` Electron ABI'si uchun yig'ilib, `apps/desktop/src/main/agents/pty.ts` orqali bevosita Electron main ichida yuklanadi (`ptyhost.js` kerak bo'lmay qoldi).
3. `pnpm-workspace.yaml` da `node-pty: false` (`allowBuilds`) qo'yilgan, chunki pnpm `node-pty` ni oddiy Node uchun yig'masligi kerak.
4. Qadoqlangan ilovada `node-pty` `asarUnpack` orqali `app.asar.unpacked` ichiga ochiladi; tashqi Node jarayoni esa faqat `team-mcp.cjs` (`ELECTRON_RUN_AS_NODE=1`) uchun ishlatiladi.

## Oqibatlar

- Alohida `ptyhost` jarayoni va IPC/fork ko'prigi kerak emas — terminal oqimi tezroq va sodda.
- `node-pty` Electron ABI uchun kompilyatsiya qilingani sababli Vitest unit testlari oddiy Node'da `PtyProc`/`SpawnPty` interfeysining soxta (fake) nusxasi bilan ishlaydi; haqiqiy `node-pty` esa Electron ichida (`smoke:agent`, doctor `ptyProbe`, AppImage) tekshiriladi.
- CI (`release.yml`) yig'ishdan oldin `pnpm --filter @agentlounge/desktop run rebuild:pty` ni qat'iy (xatosiz) ishga tushiradi.
