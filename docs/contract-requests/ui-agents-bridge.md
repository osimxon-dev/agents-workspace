# UI → Runtime: agents bridge so'rovlari (UI agenti, 1–3 bosqichdan keyin)

1. **Boshlang'ich ro'yxat.** `agents.snapshot` hech qayerdan yuborilmaydi (`manager.snapshot()` chaqirilmaydi). Renderer ochilganda mavjud agentlarni ko'rmaydi. Taklif: oyna `did-finish-load` bo'lganda snapshot yuborish yoki `agents.list` buyrug'i.
2. **Papka tanlash.** `projects.list` / `projects.add` hozir `not implemented yet`; papka dialogi yo'q. Taklif: `projects.pick` (tizim papka dialogi, bekor qilinsa `null`). Hozir UI yo'lni qo'lda yozdiradi.
3. **`agent.spawn`**: `role`, `name`, `spriteKey` main'da ishlatiladimi? UI uchalasini ham yuboradi.
4. **`activity` ni tozalash.** UI `patch.activity === undefined` (kalit mavjud) ni "tozalash" deb o'qiydi (manager shunday yuboradi). IPC structured clone'da shu saqlanishini tasdiqlang.
5. **Sinalmagan:** real Electron ichida `terminal.replay` + `terminal.data` poygasi (UI replay kelguncha yangi ma'lumotni navbatga qo'yadi).
