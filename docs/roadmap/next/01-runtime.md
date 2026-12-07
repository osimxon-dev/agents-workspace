# 1-agent: Runtime (ishonchlilik va backend funksiyalari)

Avval `docs/roadmap/next/00-umumiy.md` ni o'qi. Papka: `~/Desktop/agents-runtime` (yangi branch `agent/runtime-next`, `origin/main` dan). Egalik: `apps/desktop/src/main`, `apps/desktop/src/preload`, `apps/worker`, `packages/shared`.

## A. Ishonchlilik (avval)

1. **Natija server tomonda saqlansin.** Koordinator `team_task_done` ga `result` ni majburiy argument qilib bersin. Hozir natija model ko'rsatmaga rioya qilishiga bog'liq. Test: model natija yozmasa ham, vazifa natijasiz `done` bo'lmasin.
2. **Ishchi vazifa ortida o'lsa:** vazifa `running` bo'lib qolmasin. Bir marta qayta tayinlash, keyin `failed` va foydalanuvchiga chatda xabar. Test: ishchi jarayonini o'ldirish.
3. **`waiting_permission` haqiqiy hook bilan:** PermissionRequest keladi, holat o'zgaradi, javob (allow/deny) yuboriladi. Haqiqiy `claude` bilan bitta sinov (limit kam sarflansin).
4. **3 ishchi:** RSS o'lchash (3 jarayon daraxti), tsikl va 40 xabar limitining haqiqiy sinovi. Limit sarfi tufayli egasi ruxsatidan keyin.

## B. Funksiyalar (backend qismi)

5. **Ruxsatlar markazi:** barcha PermissionRequest so'rovlari bitta ro'yxatda (`permission.requested`/`resolved` hodisalari). Javob IPC orqali `permission.answer`. Hook timeout tugasa nima bo'lishi sinalsin va tushunarli xabar chiqsin.
6. **O'zgarishlar va qaytarish:** har ishchi o'zgartirgan fayllar ro'yxati va diff (`change.list`). `change.revert` (agent bo'yicha yoki fayl bo'yicha). Ishdan oldingi holat saqlanadi; foydalanuvchining o'z o'zgarishi yo'qolmasin. Git repo bo'lmasa ogohlantir va qaytarishni o'chir.
7. **Limit ko'rsatkichi:** manbani aniqla (Claude Code status line ma'lumoti yoki boshqa rasmiy yo'l). Manba topilmasa, "noma'lum" deb ko'rsat va taxmin qilma. `usage.updated` hodisasi.
8. **Doctor xabari:** `global_hooks=FAIL` uchun aniq matn: nima ta'sir qilishi va nima qilish mumkin (o'chirish emas, tushuntirish).

## Chegara

Renderer'ga tegma (UI agentniki). `packages/shared` o'zgarsa `docs/contract-requests/runtime-<mavzu>.md` ga ham yoz.

## Tayyor mezoni

A: 4 ta sinov (natija, o'lgan ishchi, ruxsat, 3 ishchi) isbotlangan, hisobotda sonlar bilan. B: 5-8 uchun unit testlar va bitta haqiqiy sinov har biri uchun (yoki sababi bilan "sinalmadi").
Hisobot: `docs/reports/runtime-next.md`. PR: `agent/runtime-next` → `main`.
