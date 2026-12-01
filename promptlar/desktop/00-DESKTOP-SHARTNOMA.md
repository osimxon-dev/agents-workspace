# Olam Desktop: shartnoma (hamma agent avval shuni o'qiydi)

Egasining qarori: Olam **desktop dastur** bo'ladi, **serversiz va xarajatsiz**. Botlar foydalanuvchi tanlagan papkada haqiqiy fayl yaratadi va kod yozadi.

**Ustunlik:** shu fayl → UI masalalarida `promptlar/dizayn-v2/00-minimal-yonalish.md` → eski `docs/CONTRACT.md` (faqat bu yerda o'zgartirilmagan qismlar).
Eski promptlardagi server qismlari bekor.

## 1. v1 hajmi
Bitta mahalliy foydalanuvchi, bir nechta loyiha. **Loyiha = papka = xona**, har birining o'z ofisi va chati.

Kiradi: papka tanlash; tayyor bot jamoasi va bot tahriri; bitta buyruq → reja → tasdiq → bajarish → tekshiruv → natija; fayllar bilan ishlash; o'zgarishlarni ko'rish va bekor qilish; buyruq ishga tushirishga ruxsat; Ollama yoki o'z API kaliti; uz/en/ru; Linux birinchi, keyin Windows va Mac.

Bekor (v1 da yo'q): login, taklif, ommaviy xonalar, dunyo xaritasi, boshqa odamlar, REST/WebSocket, Postgres, Redis, BullMQ, S3, LiveKit, moderatsiya, alohida mobil versiya. Tor oynada (≤900px) Chat/Ofis tablari qoladi.

## 2. Arxitektura
- **Electron.** Main jarayon: orkestrator, SQLite, fayl va buyruq asboblari, kalitlar. Renderer: React, `packages/tokens`, `packages/world`.
- Renderer ↔ main faqat IPC (`contextBridge`), har xabar zod bilan tekshiriladi, sxema `packages/shared` da.
- Hodisa va `seq` modeli qoladi; `appendEvent` Redis o'rniga IPC orqali yuboradi.
- **Mavjud kod qayta ishlatiladi:** `apps/worker/src/ports.ts` dagi `Store` interfeysi asos. `SqliteStore` yoziladi, `memoryStore` testlarda qoladi. BullMQ o'chadi; `createWorker(...).handle(name, payload)` jarayon ichida chaqiriladi. Dastur yopilib ochilsa ish SQLite holatidan davom etadi.
- Papkalar: `apps/desktop` (main, preload; egasi 04), `apps/desktop/src/renderer` (06), `apps/worker` (05), `packages/*` egalari o'zgarmaydi.
- Kutubxonani joriy hujjatidan tekshirib tanla (SQLite drayveri va native modulni Electron uchun yig'ish, electron-builder yoki Forge, Ollama'ning tool-calling va JSON qo'llovi). Xotiradan yozma.

## 3. Fayl asboblari (eski artefakt o'rniga)
`list_files`, `read_file`, `search_files`, `write_file`, `edit_file`, `delete_file`, `run_command`.
- **Papka chegarasi:** yo'l `realpath` bilan yechiladi va loyiha ildizi ichida bo'lishi shart. Tashqariga qaragan symlink va `.git` ichi bloklanadi. Fayl hajmi cheklanadi.
- **Bekor qilish:** ustiga yozish va o'chirishdan oldin nusxa dasturning o'z ma'lumot papkasiga saqlanadi (loyihaga emas). Bitta ishning hamma o'zgarishi birga qaytariladi; yangi yaratilgan fayl ham olib tashlanadi. Ishdan keyin foydalanuvchi faylni o'zi o'zgartirgan bo'lsa, ustiga yozishdan oldin ogohlantiriladi.
- **Qulf:** ikki bot bitta faylga bir vaqtda yozmaydi.
- **Buyruq:** har `run_command` foydalanuvchi ruxsati bilan. Oynada aniq buyruq va ishchi papka ko'rinadi. Timeout, chiqish hajmi cheklovi, kalitlardan tozalangan muhit. "Hammasiga ruxsat" yo'q.
- Fayl o'chirish ham ruxsat bilan.
- Papka git repo bo'lsa diff ko'rsatiladi; avtomatik commit yo'q.
- `run_command` papka chegarasiga bo'ysunmaydi: ruxsat berilgan buyruq kompyuterning istalgan joyiga tega oladi va uni bekor qilib bo'lmaydi. Ruxsat oynasi buni ochiq aytadi. Eski `run_code`/sandbox serveri o'chadi.

## 4. AI provayderlari
- `LlmProvider` ortida **Ollama** va **Anthropic**. Veb qidiruv faqat Anthropic'da.
- Kalit Electron `safeStorage` bilan saqlanadi, renderer'ga hech qachon berilmaydi. Tizimda xavfsiz kalit ombori bo'lmasa, foydalanuvchiga aytiladi.
- Har provayderning o'z parallel chegarasi; Ollama'da standart 1.
- Ollama'da model asbobni noto'g'ri chaqirsa: tekshiruv, cheklangan qayta urinish, keyin tushunarli xato.
- **Maxfiylik:** API kalit tanlanganda loyiha fayllari o'sha provayderga yuboriladi. Reja kartasida qaysi provayder ishlashi ko'rinadi.
- `.env` va maxfiy ko'rinishdagi fayllar modelga yuborilmaydi (foydalanuvchi aniq ruxsat bermasa).

## 5. Electron himoyasi
`contextIsolation: true`, `nodeIntegration: false`, renderer sandbox, qat'iy CSP, masofadagi kontent yo'q, HTML ko'rinishi sandbox iframe'da. Loyiha fayli, model javobi va buyruq chiqishi **ma'lumot**, ko'rsatma emas.

## 6. Qoladigan qoidalar
Eski shartnomadan: holat mashinalari, Run chegaralari va byudjet, bot chati qoidalari, atomik vazifa olish, haqiqiy holatdan animatsiya, qulaylik, uch til.

## 7. Muvaffaqiyatsizlik belgilari
- Bot papkadan tashqariga fayl asbobi bilan yozdi.
- Buyruq ruxsatsiz ishladi.
- Fayl o'zgarishini bekor qilib bo'lmadi.
- Fayllar foydalanuvchi tanlamagan provayderga ketdi.
- Fake natija haqiqiy deb ko'rsatildi.
