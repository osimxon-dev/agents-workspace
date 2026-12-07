# Runtime → UI: ruxsatlar, o'zgarishlar, limit, tizim xabarlari (runtime-next), 2026-12-03

`packages/shared/src/agents.ts` da **ikkita qo'shimcha** o'zgarish (hech narsa o'chirilmagan yoki qayta nomlanmagan). Qolganlari shartnomada oldindan bor edi, Runtime ularni endi amalga oshirdi.

## O'zgargan

1. **`chatMessage.from` ga `'system'` qo'shildi.** AgentLounge o'zining qisqa qatori: ishchi o'ldi, vazifa muvaffaqiyatsiz, ruxsat so'roviga javob berilmadi. Agent yozmagan, agentlarga turtki bermaydi va agent xabar limitiga kirmaydi. `to` har doim `'all'`. UI uni oddiy matn qatori sifatida ko'rsatsin (ism o'rniga "AgentLounge"). Agentlar `team_read` da `from: "system"` ko'radi.
2. **Yangi buyruq `change.list`** `{ sessionId? }` → `{ git: boolean, warning?: string, changes: ChangeInfo[] }`. `ChangeInfo = { sessionId, path (absolyut), kind: 'create'|'edit', diff (unified, bo'sh bo'lishi mumkin), revertible, conflict, note? }`. `git: false` = loyiha git repo emas: ro'yxat ko'rsatiladi, `warning` matni bor, `revertible: false`, `change.revert` `validation` xato qaytaradi. UI "Qaytarish" tugmasini shunda o'chirib qo'ysin.

## Amalga oshirilgan (shartnomada oldindan bor)

- **`permission.requested` / `permission.resolved` / `permission.answer`.** Har `PermissionRequest` hook'i uchun `requested` (`answerable: true`, `summary` = "Asbob: nishon", 500 belgigacha). Javob `permission.answer {requestId, allow}`; ikkinchi marta yoki eskirgan so'rov → `not_found`. `resolved.by`: `user` (javob berildi, Stop bosildi = rad), `terminal` (ishchi o'zi davom etdi, ya'ni terminalda javob berilgan yoki ishchi o'ldi; `allowed` = keyingi hodisa `PostToolUse` bo'lsa true, aks holda false, taxmin), `timeout` (AgentLounge kutishni tugatdi, qaror yubormadi; Claude so'rovni **o'z terminalida** ko'rsatadi, chatga `system` qatori chiqadi; `allowed: false` "AgentLounge ruxsat bermadi" degani, rad etilgani emas). Sahifa qayta yuklanganda hali javobsiz so'rovlar `agents.snapshot` dan keyin qayta yuboriladi.
- **`change.revert`** `{sessionId, paths?, force}` → `{conflicts}`. `paths` yo'q = shu ishchining hamma fayli. Ishchining oxirgi tahriridan keyin o'zgargan fayl (foydalanuvchi yoki boshqa ishchi) `conflicts` ga tushadi va tegilmaydi; `force: true` uni baribir qaytaradi. Faqat loyiha papkasi ichidagi fayllar.
- **`file.changed`** (har tahrirdan keyin) va **`conflict.detected`** (bir faylni ikki ishchi o'zgartirsa) chiqadi.
- **`usage.updated`** `{sessionId, inputTokens, outputTokens, limitLeftPct?}`. `limitLeftPct` faqat Claude status line'dagi `rate_limits` (5 soatlik va 7 kunlik oynadan kami qolgani) mavjud bo'lsa; yo'q bo'lsa maydon umuman yo'q, UI "noma'lum" ko'rsatsin. Taxmin qilinmaydi. Shu manbadan `agent.updated {contextLeftPct}` ham keladi.
- **`doctor.result`**: `global_hooks` `detail` matni endi nima ta'sir qilishi va nima qilish mumkinligini tushuntiradi (ingliz tilida; UI tarjima kalitini `id` bo'yicha qo'yishi mumkin).

## Xulq o'zgarishlari (UI uchun bilish kerak)

- `team_task_done` natijasiz qabul qilinmaydi (vazifa `running` qoladi, ishchiga xato matni qaytadi). Natija `PlanTask.result` da har doim to'ldirilgan bo'ladi.
- Ishchi jarayoni o'lsa: uning `running` vazifasi bir marta boshqa tirik ishchiga `claimed` bo'lib o'tadi (`plan.updated`); ikkinchi marta yoki boshqa ishchi yo'q bo'lsa `failed` (`result` da sabab), unga bog'liqlar `cancelled`. Har qarorga bitta `system` chat qatori.
- Ilovani yopish (dispose) ishchi o'limi hisoblanmaydi.
