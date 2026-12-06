# AgentLounge hujjatlari mundarijasi

AgentLounge — Electron'da piksel ofis ko'rinishida bir nechta haqiqiy `claude` CLI ishchisini boshqaruvchi ish stoli ilovasi. Ushbu sahifa `docs/` papkasidagi barcha bo'limlar uchun umumiy yo'riqnoma vazifasini bajaradi.

## Foydalanuvchilar uchun

- **[O'rnatish qo'llanmasi](install.md)** — Linux AppImage yuklash, `SHA256SUMS` tekshirish, birinchi ochilish va ma'lumotlar joylashuvi.
- **[Foydalanuvchi qo'llanmasi](guide/README.md)** — uch tilda (`uz`, `en`, `ru`) 9 bo'limli qo'llanma:
  - [O'zbekcha (`guide/uz/`)](guide/uz/01-getting-started.md)
  - [English (`guide/en/`)](guide/en/01-getting-started.md)
  - [Русский (`guide/ru/`)](guide/ru/01-getting-started.md)

## Arxitektura va qarorlar

- **[Arxitektura (`architecture/`)](architecture/README.md)** — jarayonlar (`processes.md`), IPC shartnomasi (`ipc.md`), hook'lar (`hooks.md`), MCP jamoa chati (`team-chat.md`), `node:sqlite` saqlash (`storage.md`), xavfsizlik/CSP (`security.md`) va qadoqlash (`packaging.md`).
- **[Arxitektura qarorlari — ADR (`adr/`)](adr/README.md)** — asosiy qarorlar jurnali (`0001`–`0011`).
- **[Umumiy shartnoma (`CONTRACT.md`)](CONTRACT.md)** — dastlabki umumiy shartnoma (hozirgi bosqich ustunliklari `roadmap/00-yagona-reja.md` va `STATUS.md` da).
- **[Shartnoma so'rovlari (`contract-requests/`)](contract-requests/)** — agentlar o'rtasida `@agentlounge/shared` o'zgarishlari uchun so'rovlar.

## Ishlab chiqish va jarayon

- **[Ishlab chiqish qo'llanmalari (`development/`)](development/setup.md)** — muhitni sozlash ([setup.md](development/setup.md)), testlar va `real.test.ts` ([testing.md](development/testing.md)), reliz jarayoni ([release.md](development/release.md)), agentlar ish tartibi ([agents-workflow.md](development/agents-workflow.md)).
- **[Dizayn (`design/`)](design/README.md)** — oqimlar, komponentlar, harakat qoidalari, ofis muharriri dizayni (`editor.md`) va maketlar.

## Holat, reja va hisobotlar

- **[Loyiha holati (`STATUS.md`)](STATUS.md)** — bajarilgan va qolgan bosqichlar, oxirgi test natijalari va egasi qarorlari.
- **[Yo'l xaritasi (`roadmap/`)](roadmap/README.md)** — yagona reja ([00-yagona-reja.md](roadmap/00-yagona-reja.md)) va keyingi bosqichlar ([next/00-umumiy.md](roadmap/next/00-umumiy.md)).
- **[Hisobotlar (`reports/`)](reports/)** — har bir bosqich bo'yicha texnik sinov hisobotlari va dalillar.
