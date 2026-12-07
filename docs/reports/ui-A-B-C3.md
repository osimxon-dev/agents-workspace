# UI hisobot: 1–3 bosqich (ofis, terminal paneli, ishchi qo'shish)

Branch `agent/ui-office`. **Shu yerda to'xtadim**: 4–8 bosqichlar Runtime interfeysi tasdiqlanishini kutadi (`docs/contract-requests/ui-agents-bridge.md`).

## Nima qilindi

- `packages/world`: holat→harakat jadvali (`behavior.ts`), bitta ofis joylashuvi (`layout.ts`: pol butun canvas'ni to'ldiradi), sahna holati (`scene.ts`: kirish/chiqish yurishi, birinchi snapshotda darhol o'tirish), original piksel chizish (`draw.ts`, tashqi sprite yo'q, pufaklar: o'ylash, buyruq, ruxsat, savol, xato).
- Renderer: `store.ts` (hodisalar → ro'yxat, `seq` bo'shlig'i → eskirgan belgisi), `bridge.ts` (`window.olam.agents`; yo'q bo'lsa demo fixture), `office.ts`, `agentList.ts` ("N agent · M ishlayapti" + matnli ro'yxat), `terminal.ts` (xterm.js + fit, `terminal.input/resize/replay`), `addDialog.ts` (papka → rol → personaj → Qo'shish), `i18n.ts` (uz/en/ru).
- Sarlavha: xona nomi + Qo'shish + To'xtatish (faqat tanlangan agent bilan) + ⋯ (til). ≤900px: Chat/Ofis tablari.

## Qanday tekshirildi

- `pnpm typecheck && pnpm test && pnpm build` — o'tdi (world 15, desktop 39 test va boshqalar).
- Unit testlar: holat→harakat (barcha 10 holat), joylashuv to'liq to'ldirishi (1440×900, 800×560, 375×640), slot saqlanishi, sahna kirish/chiqish, store reducer, i18n kalit tengligi va ko'plik shakllari.
- Skrinshotlar (headless Chrome, demo fixture, 6 agent): `docs/reports/ui-assets/ui-1440x900.png`, `ui-800x900.png` (balandlik to'la), `ui-terminal-1440.png`, `ui-add-dialog-1440.png`.

## Nima qilinmadi / sinalmagan

- **Haqiqiy Electron oynasida ishga tushirilmadi** (electron binari o'rnatilmagan, `--ignore-scripts`); haqiqiy `claude` bilan sinalmadi. Faqat demo bridge bilan brauzerda ko'rildi.
- "Holat o'zgarishi 500 ms ichida chizilgan": chizish har kadrda sahnadan o'qiydi, lekin vaqt o'lchovi qilinmadi.
- Demo bridge'da fixture 6 agent o'ynaydi; `packages/shared/fixtures/agents-demo.json` (3 agent) ishlatilmadi.
- Chat paneli, 4–8 bosqichlar boshlanmadi. 375px skrinshot olinmadi (800px olindi). Klaviatura bilan ofisda harakat yo'q (ro'yxat orqali tanlanadi).
- Papka tanlash: yo'l qo'lda yoziladi (Runtime'da `projects.pick` yo'q).
