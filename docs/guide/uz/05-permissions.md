# 05. Ruxsatlar markazi

AgentLounge ishchilarni doim xavfsiz **`default`** ruxsat rejimida ishga tushiradi: `claude` fayl yozish yoki shell buyrug'ini bajarishdan oldin foydalanuvchidan so'raydi (`--dangerously-skip-permissions` va auto-mode hech qachon yoqilmaydi).

## So'rov kelganda nima bo'ladi

1. Ishchi ruxsat so'raganda ofis ustida va chap panelda **«N ruxsat kutyapti»** pufagi chiqadi.
2. Pufakni bossangiz, **Ruxsatlar** oynasi ochiladi. Har bir qatorda:
   - agent nomi va amal turi (masalan, `Write`, `Bash`),
   - qisqa tavsif (fayl yo'li yoki buyruq),
   - **Ruxsat** va **Rad** tugmalari ko'rinadi.
3. Agar tugma o'rniga _"Bu soʻrovga bu yerdan javob berib boʻlmaydi. Agentning terminalida javob bering"_ yozuvi chiqsa, so'rovni ishchining **Terminal** yorlig'ida tasdiqlang.

## Kutish vaqti (240 soniya)

Agar so'rovga **240 soniya** ichida javob berilmasa, AgentLounge kutishni to'xtatadi:

- chatga tizim xabari tushadi;
- so'rov ishchining o'z terminalida ochiq qoladi va unga terminaldan javob berishingiz mumkin.

## Sinalganlik darajasi

- Yig'ilgan AppImage'da haqiqiy `claude` bilan **Ruxsat** tugmasi orqali fayl yaratish tasdiqlangan (`docs/reports/quickfix.md` T1).
- **Rad** tugmasi va vaqt tugashi (`timeout`) unit testlarda va `real.test.ts` da haqiqiy `claude` bilan tekshirilgan, ammo yig'ilgan ilova GUI oynasida qo'lda bosib sinalmagan.
