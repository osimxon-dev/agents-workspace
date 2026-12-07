# Runtime → UI: jamoa, reja, To'xtat (G4-G8), 2026-12-03

Shartnoma (`packages/shared/src/agents.ts`) ni UI sessiyasi oldin yozgan (`plan.approve`, `team.stop`, `plan.updated`, `team.notice`, `chatMessage.kind`, `pnpm_installed`); Runtime shu nomlarni o'zgartirmasdan amalga oshirdi. Runtime qo'shgani: faqat `AgentTask`, `PlanInfo`, `TeamNotice` tiplari eksporti.

## Ma'nolar (UI shunga tayanishi mumkin)

- **Koordinator** = `agent.spawn` da `role: 'coordinator'` (katta-kichik harf farqsiz) → `isCoordinator: true`.
- `chat.send {mode:'command'}`: koordinator bo'lmasa `validation`; ishlamayotgan bo'lsa `conflict`; faol reja bo'lsa `conflict` (matn: "a plan is already active..."). `to` bo'sh/`all`/koordinator id. Xabar `to = koordinator`, `kind: 'command'` bilan saqlanadi; `plan.updated {status:'draft', tasks: []}` chiqadi.
- Reja holatlari: `draft` (buyruq berildi) → `proposed` (koordinator `team_task_create` chaqirdi) → `approved` (`plan.approve`) → `done`. `stopped` (To'xtat). `cancelled` ishlatilmaydi.
- Vazifa holatlari: `proposed` (tasdiq kutilmoqda) → tasdiqdan keyin `claimed` (egasi tayinlangan, boshlanmagan) yoki `blocked` (bog'liqlik kutilmoqda) → `running` (egasi `team_task_claim` qildi) → `done` | `failed`. Bog'liqligi bajarilmagan (failed/cancelled) vazifa `cancelled`. `review` ishlatilmaydi.
- **Egasini** `allocate()` tanlaydi: koordinator ismi bilan ko'rsatgan bo'lsa shu, aks holda ishchilar orasida eng kam yuklangani (koordinatorga faqat boshqa ishchi bo'lmasa).
- `plan.updated` har o'zgarishda to'liq reja bilan keladi (UI shuni almashtirsin); `task.updated` o'zgargan bitta vazifa uchun. Sahifa qayta yuklanganda main `agents.snapshot` dan keyin joriy rejani `plan.updated` bilan qayta yuboradi (tugagan reja yuborilmaydi).
- `plan.approve`: reja `proposed` bo'lishi shart (`conflict`), noma'lum id → `not_found`. Tasdiqlashdan keyin xabar hisoblagichlari nolga tushadi.
- `team.stop {kill?}`: jamoa muzlaydi (agent xabar yoza olmaydi, vazifa ola olmaydi), faol reja `stopped`, ochiq vazifalar `cancelled`, kutayotgan turtkilar o'chadi, har ishchi terminaliga **ESC** yuboriladi. `kill:true` jarayonlarni tugatadi, lekin ishchilar ro'yxatda `exited` bo'lib qoladi (`agent.updated {status:'exited'}`, `agent.removed` yo'q; `agent.resume` bilan tiklanadi). `team.notice {kind:'stopped'}` chiqadi. Foydalanuvchining keyingi `chat.send` xabari muzlatishni olib tashlaydi.
- `team.notice` turlari ishlatiladi: `message_limit` (40 agent xabari), `question_depth` (4 daraja), `loop` (bir xil xabar 3 marta yoki ikki agent navbatma-navbat 8 xabar), `plan_problem` (reja tekshiruvidan o'tmadi), `parallel_wait` (3 vazifa allaqachon ishlayapti), `stopped`. Bir tur 30 soniyada bir marta. `parallel_wait` hozircha faqat ishchining 4-parallel urinishida chiqadi.
- Chegaralar: 3 ishchi bir vaqtda (`agent.spawn` / `agent.resume` → `conflict`: "at most 3 workers can run at once"), reja ≤ 8 vazifa, bir vaqtda ≤ 3 vazifa `running`, har ishchida bittadan.
- `doctor.run` ishlaydi; main birinchi sahifa yuklanganda ham o'zi ishga tushiradi va `doctor.result` hodisasini yuboradi (muvaffaqiyatsiz tekshiruvlar xato jurnaliga ham yoziladi). `global_hooks`: foydalanuvchining global Claude sozlamasida hook bo'lsa `ok:false` (faqat soni o'qiladi, mazmuni hech qachon).
- `agent.spawn` natijasi: `isCoordinator` endi `role` ga qarab.

## Xato jurnali

`<userData>/logs/agentlounge.log` (JSON qatorlar, 1 MB da `.1` ga aylanadi, 0600). Faqat bizning qisqa matnlarimiz (soha + xabar), chat matni, fayl mazmuni, terminal chiqishi, muhit qiymatlari yozilmaydi; kalit/token/email/uy papkasi niqoblanadi. UI uchun "jurnalni ko'rsatish" buyrug'i hali yo'q (kerak bo'lsa so'rang).
