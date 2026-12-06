# Runtime → UI: `packages/shared` o'zgarishlari (B/C bosqich, 2026-12-03)

Faqat `packages/shared/src/agents.ts`. Hammasi qo'shimcha (mavjud kod buzilmaydi; renderer `typecheck` o'tadi).

| O'zgarish | Nega | UI nima qilishi kerak |
|---|---|---|
| Yangi buyruq `agents.list` (kirish `{}`, chiqish `AgentSession[]`) | `agents.snapshot` push'i renderer obuna bo'lishidan oldin kelsa yo'qoladi. Pull varianti poygasiz. | Ochilganda obuna bo'l, so'ng bir marta `agents.list` chaqirib `store.upsert` / snapshot sifatida qo'lla. |
| `terminal.replay` chiqishiga `seq` (optional, main har doim beradi) | Replay'dan oldin kelgan `terminal.data` replay ichida allaqachon bor; navbatga qo'yilsa ikki marta yoziladi. | `pending` dagi `terminal.data` hodisalardan `seq <= replay.seq` bo'lganlarini tashla. `terminal.ts` hozir `queued` ni string sifatida saqlaydi; `seq` bilan saqlash kerak. |
| Yangi buyruq `projects.pick` (kirish `{}`, chiqish `string \| null`) | Tizim papka dialogi. Bekor qilinsa `null`. Yo'l `realpath`. Loyihani ro'yxatga **qo'shmaydi** (qo'shish `projects.add` yoki `agent.spawn` orqali). | `addDialog` da "Papka tanlash" tugmasi; qo'lda yozish ixtiyoriy qolsin. |
| `agent.resume` / `projects.list|add` / `settings.get|set` | Avvalgi `not implemented yet` o'rniga ishlaydi. Sxema o'zgarmadi. | `settings.set {skipPermissions:true}` **rad etiladi** (`validation`): AgentLounge hech qachon ruxsatsiz rejimda ishga tushirmaydi. UI bu tugmani ko'rsatmasin. |

`agents.snapshot` ma'nosi: ishlayotgan ishchilar (hook'dan kelgan holat bilan) + oldingi ishga tushirishda ro'yxatda bo'lgan, lekin hozir ishlamayotganlar (`status: 'exited'`). Ularni `agent.resume {sessionId: id}` bilan davom ettirish, `agent.kill {id}` bilan ro'yxatdan olib tashlash mumkin. Resume `agent.added` yuboradi (xuddi shu `id`, `status: 'starting'`) — mavjud `store.apply` uni to'g'ri almashtiradi.
