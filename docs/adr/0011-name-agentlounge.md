# 0011: loyiha nomi — Olam → AgentLounge

**Holat:** qabul qilingan (2026-12-06).  
**Manba:** R bandi ([`docs/reports/rename.md`](../reports/rename.md), [`docs/STATUS.md`](../STATUS.md)).

## Kontekst

Loyiha dastlab "Olam" ishchi nomi bilan boshlangan. Ommaviy tarqatishdan oldin loyihaning vazifasini xalqaro auditoriyaga aniqroq anglatadigan nom tanlash va barcha paketlar, oyna sarlavhalari, ma'lumot papkalari hamda hujjatlarni shu nomga o'tkazish kerak edi. Egasi nomga "Claude" so'zini qo'shmaslikni ham belgiladi.

## Qaror

- Rasmiy nom **AgentLounge** (`productName: "AgentLounge"`, `appId: "dev.agentlounge.desktop"`, `executableName: "agentlounge"`).
- Workspace paketlari `@olam/*` dan `@agentlounge/*` ga (`shared`, `tokens`, `world`, `assets`, `worker`, `desktop`), IPC kanallari `agentlounge:*` ga, `window.agentlounge` ko'prigi va `AGENTLOUNGE_*` muhit o'zgaruvchilariga o'tkazildi.
- Eski foydalanuvchilar ma'lumotlari yo'qolmasligi uchun bir martalik moslik qatlami (`src/main/legacy.ts`, `src/renderer/legacy.ts`) qo'shildi: `~/.config/@olam/desktop` → `~/.config/@agentlounge/desktop`, `olam.db` → `agentlounge.db`, `olam.log` → `agentlounge.log`, `localStorage` `olam.*` → `agentlounge.*`, va bir versiya davomida `OLAM_*` env qo'llovi.
- Eski tarixiy hujjatlar (`docs/roadmap/`, oldingi hisobotlar) tarixiy iz sifatida o'zgartirilmadi.

## Oqibatlar

- Yangi relizlar `AgentLounge-<version>-x86_64.AppImage` nomi bilan chiqadi.
- Eski versiyadan o'tgan foydalanuvchilar ma'lumotlari asl papkani o'chirmasdan avtomatik ko'chiriladi (`legacy-migration.test.ts`).
- `0.2.0` versiyasidan keyin `legacy.ts` va `OLAM_*` env mosligini olib tashlash rejalashtirilishi mumkin.
