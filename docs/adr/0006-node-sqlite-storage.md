# 0006: `node:sqlite` orqali mahalliy saqlash

**Holat:** qabul qilingan (2026-12-03).  
**Manba:** [`docs/adr/0001-desktop.md`](0001-desktop.md), PR #11 va #15 ([`docs/reports/runtime-B-C.md`](../reports/runtime-B-C.md), [`docs/reports/runtime-G0-G3.md`](../reports/runtime-G0-G3.md)).

## Kontekst

Ishchilar, oxirgi loyiha papkalari, sozlamalar, chat tarixi, rejalar, vazifalar va fayl o'zgarishlari ilova yopilib ochilganda saqlanib qolishi kerak. `better-sqlite3` kabi qo'shimcha native modul qo'shish Electron ABI uchun yana bir kompilyatsiya bog'liqligini va build murakkabligini oshirardi.

## Qaror

- Electron 45 tarkibidagi Node 24 da o'rnatilgan `node:sqlite` (`DatabaseSync`) ishlatiladi (`apps/desktop/src/main/store.ts`).
- Baza `<userData>/agentlounge.db` faylida `PRAGMA journal_mode = WAL` rejimida ochiladi; barcha yozuvlar sinxron va hodisa sodir bo'lgan zahoti bajariladi.
- `claimTask` poygasiz atomik tranzaksiya (`BEGIN IMMEDIATE`) bilan ishlaydi.

## Oqibatlar

- Yangi npm/native bog'liqlik qo'shilmaydi (`pnpm-lock.yaml` tozaroq va AppImage yig'ish osonroq).
- `node:sqlite` Vitest (Node 22+) va Electron 45 (Node 24) muhitlarida bir xil ishlaydi.
- Ilova to'satdan qulasa ham ishchilar ro'yxati va chat tarixi saqlanib qoladi (`smoke:reopen` bilan tasdiqlangan).
