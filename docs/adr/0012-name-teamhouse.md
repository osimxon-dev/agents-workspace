# 0012: loyiha nomi — AgentLounge → TeamHouse

**Holat:** qabul qilingan (2026-12-10).  
**Manba:** [`docs/reports/rename-teamhouse.md`](../reports/rename-teamhouse.md), oldingi qaror: [0011](0011-name-agentlounge.md).

## Kontekst

"AgentLounge" nomi egasi tomonidan "TeamHouse" ga almashtirildi. Ilova ma'lumotlari Electron `userData` papkasida turadi, uning nomi `apps/desktop/package.json` dagi `name` maydonidan olinadi (`@teamhouse/desktop`). Shuning uchun nom o'zgarishi foydalanuvchi profilini yangi papkaga "ko'chirib yuboradi": ko'chirish qo'lda yozilmasa, ishchilar va chat tarixi yo'qolgandek ko'rinadi.

## Qaror

- Rasmiy nom **TeamHouse**: `productName: "TeamHouse"` (faqat `build` ichida, yuqori darajadagi `productName` yo'q, aks holda `userData` papkasi o'zgaradi), `appId: "dev.teamhouse.desktop"`, `executableName: "teamhouse"`, `desktopName: "teamhouse.desktop"`, AppImage `TeamHouse-<version>-x86_64.AppImage`.
- Paketlar `@agentlounge/*` dan `@teamhouse/*` ga, CLI buyrug'i `agentlounge` dan `teamhouse` ga, `AGENTLOUNGE_*` env `TEAMHOUSE_*` ga, `window.agentlounge` ko'prigi `window.teamhouse` ga, IPC kanallari `teamhouse:*` ga, `x-agentlounge-token` sarlavhasi `x-teamhouse-token` ga o'tdi.
- Profil: `~/.config/@agentlounge/desktop` → `~/.config/@teamhouse/desktop` **nusxalanadi** (nomi o'zgartirilmaydi, eski papka o'chirilmaydi). Nusxadan keyin `agentlounge.db` (+`-wal`, `-shm`) → `teamhouse.db`, `logs/agentlounge.log` → `logs/teamhouse.log`. Mantiq `src/main/legacy.ts` (`migrateProfile`) da; belgi "yangi baza yo'q" (papka emas: Electron uni kodimizdan oldin yaratadi). `localStorage` `agentlounge.*` → `teamhouse.*` (`src/renderer/legacy/legacy.ts`).
- Moslik qatlami bir versiya davomida `AGENTLOUNGE_*` va `OLAM_*` env o'zgaruvchilarini ham qabul qiladi.
- CLI faqat yangi profilni o'qiydi (`~/.config/@teamhouse/desktop/cli.json`); eski profildagi `cli.json` e'tiborga olinmaydi.
- Tarixiy hujjatlar (`docs/reports/`, `docs/adr/0001-0011`, `docs/contract-requests/`, eski CHANGELOG yozuvlari) o'zgartirilmadi.
- GitHub repo nomi va npm'ga e'lon qilish bu qarorga kirmaydi.

## Oqibatlar

- Yangi relizlar `TeamHouse-<version>-x86_64.AppImage` nomi bilan chiqadi.
- Birinchi ochilishdan keyin eski va yangi profil papkalari yonma-yon turadi (disk joyi ikki baravar); eskisini foydalanuvchi o'zi o'chiradi.
- Ikonka: `apps/desktop/resources/icons/<N>x<N>.png` hali oldingi vaqtinchalik rasm. Yangi logo kelganda shu PNG'lar almashtiriladi va `scripts/make-icons.mjs` hamda uni tekshiradigan `test/release-icons.test.ts` moslanadi yoki olib tashlanadi.
- `0.2.0` dan keyin `legacy.ts` va eski env mosligini olib tashlash mumkin.
