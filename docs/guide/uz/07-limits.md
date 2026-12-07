# 07. Limitlar

Chap panelda, jamoa ro'yxatining tepasida Claude obunangizning qolgan limiti ko'rsatiladi.

## Qanday ko'rinadi

Claude Code har bir ishchi sessiyasining `statusLine` chiqishi orqali obuna limitlarini yuboradi (`five_hour` va `seven_day` oynalari). Shunga qarab qator quyidagicha ko'rinadi:

- **Qolgan limit: 5 soat 77% (yangilanish 01:36) · hafta 62% (yangilanish 9-dek)**
- Agar qayta tiklanish vaqti 24 soat ichida bo'lsa — mahalliy soat (`01:36`), undan uzoq bo'lsa — sana (`9-dek`) ko'rsatiladi.
- Agar Claude faqat bitta oynani bersa, faqat o'sha oyna chiqadi.
- Agar Claude hali limit haqida xabar bermagan bo'lsa (masalan, birinchi javobdan oldin yoki API kalit bilan ishlayotganda), **«Limit: nomaʼlum»** deb yoziladi. AgentLounge hech qachon taxminiy raqam o'ylab topmaydi.

## Qaydlar va cheklovlar

- Oyna muddati tugagach, matn avtomatik o'zgarmaydi — yangi qiymat keyingi `statusLine` hodisasi kelganda yangilanadi.
- _Sinalganlik eslatmasi:_ `rate_limits.*.used_percentage` haqiqiy `claude` da olingan (`docs/reports/runtime-next.md` B7), ammo alohida 5 soatlik va haftalik oynalar hamda `resets_at` vaqtini ko'rsatish (`docs/reports/limits.md` C7) unit testlar va demo rejimida tekshirilgan — haqiqiy `claude` sessiyasida `resets_at` bilan qayta sinalmagan.
