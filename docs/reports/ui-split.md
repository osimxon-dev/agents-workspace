# Renderer'ni mavzuli papkalarga bo'lish (P3): hisobot

Branch `agent/ui-split`, 2026-12-06. Asos: `main` @ `8dc0d4a` (`git fetch && git merge origin/main`: "Already up to date").
Vazifa: `apps/desktop/src/renderer` dagi 23 ta tekis faylni mavzuli papkalarga bo'lish. Xatti-harakat va ko'rinish o'zgarmaydi.

## 1. Boshlang'ich holat (ko'chirishdan oldin)

| O'lchov | Qiymat |
|---|---|
| `pnpm install --frozen-lockfile` | exit 0 |
| `pnpm typecheck` | exit 0 |
| `pnpm -r --workspace-concurrency=1 run test` | exit 0: worker 49, shared 37, world 22, **desktop 189** (+2 o'tkazib yuborilgan, `real.test.ts`), tokens `--check` va kontrast o'tdi. **Jami vitest: 297** |
| `pnpm --filter @agentlounge/desktop run build` | exit 0 |
| `out/renderer` hajmi (`du -sb`) | **596 907 bayt**: JS 565 635, CSS 24 178, `index.html` 7 094 |
| CSS bundle sha256 | `1e88851b…0e207ec4` |
| Renderer bundle'ida `ZodError` | 0 |
| `find apps/desktop/src/renderer -type d \| wc -l` | **2** (`renderer`, `fixtures`) |
| 200 qatordan uzun fayllar | `i18n.ts` 641, `panels.ts` 289, `main.ts` 215 |

### Skrinshot usuli
- Yig'ilgan `out/renderer` nusxasi `python3 -m http.server` bilan `127.0.0.1` da ochildi.
- Headless Chrome DevTools protokoli orqali boshqarildi: Node 22 ning o'zidagi `WebSocket`, qo'shimcha kutubxona yo'q. Bu `ui-c3-c4-d2.md` dagi usul.
- Natija bir xil chiqishi uchun:
  - sana `2026-12-06T09:00:00Z` ga muzlatildi (limit qatoridagi "yangilanish" vaqti va chat soati shunga bog'liq);
  - vaqt zonasi `Asia/Tashkent`;
  - `prefers-reduced-motion: reduce`, ya'ni ofis animatsiyasi to'xtaydi;
  - `?still` parametri bilan demo skripti ishlamaydi;
  - fokus olib tashlandi.
- Barqarorlik tekshiruvi: bir build'dan ikki marta olingan 32 skrinshot orasidagi farq **0 piksel**.
- Holatlar: 1440x900 va 375x812 da 16 holat:
  - talab qilingan 5 holat (`office`, `welcome`, `about`, `terminal`: Ali tanlangan, `chat`: Chat yorlig'i va bitta yuborilgan xabar);
  - ajratiladigan panellar uchun qo'shimcha holatlar: `permissions`, `changes`, `changes&confirm`, `doctor`, `doctor&explain`, qo'shish dialogi, `welcome&doctor=noclaude`;
  - JSON'ga ko'chiriladigan tarjimalar uchun en va ru holatlari: `office-en`, `changes-en`, `welcome-ru`, `doctor-ru`.
- Repoga faqat talab qilingan 10 tasi saqlandi (`ui-split-shots/before-*.png`). Qolgan 22 tasi piksel solishtiruvida ishlatildi; ularning natijasi pastda raqam bilan berilgan.
