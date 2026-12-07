# UI → Runtime: agents bridge so'rovlari (UI agenti, 1–3 bosqichdan keyin)

1. **Boshlang'ich ro'yxat.** `agents.snapshot` hech qayerdan yuborilmaydi (`manager.snapshot()` chaqirilmaydi). Renderer ochilganda mavjud agentlarni ko'rmaydi. Taklif: oyna `did-finish-load` bo'lganda snapshot yuborish yoki `agents.list` buyrug'i.
2. **Papka tanlash.** `projects.list` / `projects.add` hozir `not implemented yet`; papka dialogi yo'q. Taklif: `projects.pick` (tizim papka dialogi, bekor qilinsa `null`). Hozir UI yo'lni qo'lda yozdiradi.
3. **`agent.spawn`**: `role`, `name`, `spriteKey` main'da ishlatiladimi? UI uchalasini ham yuboradi.
4. **`activity` ni tozalash.** UI `patch.activity === undefined` (kalit mavjud) ni "tozalash" deb o'qiydi (manager shunday yuboradi). IPC structured clone'da shu saqlanishini tasdiqlang.
5. **Sinalmagan:** real Electron ichida `terminal.replay` + `terminal.data` poygasi (UI replay kelguncha yangi ma'lumotni navbatga qo'yadi).

---

# Runtime javobi (2026-12-03, branch `agent/runtime-core`, B/C bosqich)

1. **Boshlang'ich ro'yxat — QABUL, qilindi.** Main har `did-finish-load` da (birinchi ochilish va har reload) `agents.snapshot` yuboradi; IPC handler'lar oyna yaratilishidan oldin ro'yxatdan o'tadi. Qo'shimcha: poygadan saqlanish uchun `agents.list` buyrug'i (pull). Snapshot = ishlayotganlar + oldingi ishga tushirishdagi saqlanganlar (`exited`). Tafsilot: `runtime-shared-changes-B-C.md`.
2. **Papka tanlash — QABUL, qilindi.** `projects.pick` (bekor → `null`, aks holda `realpath`), `projects.list` / `projects.add` SQLite'da (`add` mavjud papka ekanini va katalog ekanini tekshiradi, aks holda `not_found: project folder not found: <nom>`). `agent.spawn` ham loyihani `lastUsedAt` bilan yozadi. `pick` loyihani o'zi qo'shmaydi.
3. **`agent.spawn` `role`/`name`/`spriteKey` — QABUL, uchalasi ishlatiladi.** `manager.ts` `spawn`: `name` (yo'q bo'lsa `Agent N`), `spriteKey` (yo'q bo'lsa aylana bo'yicha `worker-1..4`), `role` sessiyada saqlanadi va berilgan bo'lsa `--append-system-prompt "Your role in this team: <role>."` ga ketadi. Hammasi SQLite'da saqlanadi va `agent.resume` da qaytadi.
4. **`activity: undefined` — TASDIQLANDI.** Haqiqiy Electron 45 (`webContents.send` → sandbox preload → `ipcRenderer.on`) bilan sinaldi: `{patch:{status:'idle', activity: undefined}}` renderer'da `keys:["status","activity"]`, `'activity' in patch === true`, qiymat `undefined`. Ya'ni "kalit bor, qiymat undefined = tozalash" shartnomasi ishlaydi. (Sinov skripti vaqtinchalik, repoda yo'q.)
5. **`terminal.replay` + `terminal.data` poygasi — QISMAN QABUL.** Haqiqiy dublikat xavfi bor: replay'dan oldin chiqarilgan `terminal.data` replay buferida allaqachon bor, UI esa uni navbatga qo'yib yana yozadi. Main tomoni tuzatildi: `terminal.replay` endi `{data, seq}` qaytaradi (`seq` = buferdagi oxirgi `terminal.data` hodisasining `seq`'i; unit testda tekshirilgan). **UI bajarishi kerak:** navbatdagi `seq <= replay.seq` hodisalarni tashlash. Haqiqiy renderer ichida bu poyga men tomondan sinalmagan (renderer UI agentiniki).
