# P2a — Paketlar uchun unit testlar hisoboti

Branch: `agent/tests-packages`
Qamrov: `packages/shared`, `packages/world`, `packages/tokens`, `apps/worker` (`src/` va `apps/desktop/` fayllariga tegilmadi).

## Paketlar bo'yicha natijalar

| Paket                 | Test fayllari (oldin → keyin) | Testlar soni (oldin → keyin) | Yangi test papkalari / eslatma                                                                                                                                                                                                                                                                      |
| --------------------- | ----------------------------: | ---------------------------: | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@agentlounge/shared` |                       `2 → 7` |                    `37 → 85` | `ipc`, `models`, `ports`, `state`, `tools` testlari qo'shildi                                                                                                                                                                                                                                       |
| `@agentlounge/world`  |                      `1 → 10` |                    `22 → 58` | `behavior`, `desk`, `draw`, `layout`, `palette`, `people`, `room`, `scene`, `sprites` testlari qo'shildi                                                                                                                                                                                            |
| `@agentlounge/worker` |                      `4 → 26` |                   `49 → 122` | Yangi papkalar: `test/llm/` (`anthropic`, `metered`) va `test/orchestrator/` (`allocate`, `ask`, `context`, `execute`, `orchestrator`, `plan`, `planning`, `runtime`, `status`, `summary`); shuningdek `config`, `i18n`, `ids`, `jobs`, `ports`, `pricing`, `prompts`, `queue`, `safety`, `sandbox` |
| `@agentlounge/tokens` |                       `0 → 1` |                      `0 → 5` | Yangi papka: `packages/tokens/test/` (`tokens.test.ts` — `src/index.ts` ↔ `tokens.css` mosligi va 68×2 WCAG 2.2 kontrast tekshiruvi); `vitest` (`^5.1.2`) qo'shildi                                                                                                                                 |
| **Jami (4 paket)**    |                  **`7 → 44`** |              **`108 → 270`** | `apps/desktop` o'zgartirilmadi (`18 passed \| 1 skipped (19)` fayl, `189 passed \| 2 skipped (191)` test)                                                                                                                                                                                           |

## Testsiz qolgan `src` fayllar va sababi

| Paket             | `src` fayli                                                                       | Sababi                                                                                                                      |
| ----------------- | --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `packages/shared` | `src/index.ts`                                                                    | Faqat re-export (barrel) fayli; eksport qilingan modullar alohida testlarda va `shared.test.ts` da tekshirilgan.            |
| `packages/world`  | `src/index.ts`                                                                    | Faqat re-export (barrel) fayli; eksport qilingan modullar alohida testlarda va `world.test.ts` da tekshirilgan.             |
| `packages/tokens` | —                                                                                 | Barcha `src` fayllar (`src/index.ts`, `src/tokens.css`) `test/tokens.test.ts` da tekshirilgan.                              |
| `apps/worker`     | `src/domain.ts`                                                                   | Sof TypeScript tiplari va `TERMINAL_RUN` / `TERMINAL_TASK` konstantalari; boshqa barcha worker testlari orqali ishlatiladi. |
| `apps/worker`     | `src/index.ts`                                                                    | Faqat modul eksportlari (hali mustaqil runnable entrypoint emas; `packages/db` va kalit shifrlashga bog'liq).               |
| `apps/worker`     | `src/testing/fakeLlm.ts`, `src/testing/fixtures.ts`, `src/testing/memoryStore.ts` | Test va eval infratuzilma yordamchilari (`CONTRACT §9`); barcha orchestrator va worker testlari tomonidan qo'llaniladi.     |

## Topilgan xatolar (8 ta yiqilgan worker testi tahlili)

`apps/worker/test/` dagi 8 ta yiqilgan test tekshirildi. Qoidaga ko'ra `src/` fayllariga tegilmadi.

### Kod xatosi (Runtime egasiga)

1. **Tuzatildi (#51).** **`apps/worker/src/safety.ts:33`** (`test/safety.test.ts` — `toSpeech and clip`):
   - **Holat:** `toSpeech` ichida `.replace(/https?:\/\/\S+/g, '')` regexi `https://foo.bar.` ko'rinishidagi gap oxiridagi nuqtani ham `\S+` tarkibida yutib yuboradi.
   - **Kutilgan:** `'Heading Check this doc and . Second sentence!'` (1- va 2-gap qolib, 3-gap kesilishi kerak).
   - **Chiqqan:** `'Heading Check this doc and Second sentence! Third sentence?'` (nuqta o'chgani uchun 1- va 2-gap birlashib ketadi va 3-gap ham qolib ketadi).
   - **Testdagi yechim (P2a paytida):** `// KNOWN:` izohi bilan vaqtincha hozirgi xatti-harakatga moslangan edi. #51 da `// KNOWN:` olib tashlandi, test yana to'g'ri natijani kutadi, regex tuzatildi (`docs/reports/worker-fixes.md`).

2. **Tuzatildi (#51).** **Qo'shimcha kuzatuv — `apps/worker/src/llm/metered.ts:96-97`** (parallel `reserve`/`settleBudget` poygasi; endi `inFlight--` `settleBudget` tugagach bajariladi, poyga uchun 2 ta yangi test bor — `docs/reports/worker-fixes.md`):
   - **Holat:** `once()` `finally` blokida `inFlight--` `await store.settleBudget(...)` dan oldin bajariladi. Parallel chaqiruvlar (`collectBids`) byudjet chegarasiga yaqinlashganda, `settleBudget` hali tugamagan paytda uyg'otilgan kutuvchi `inFlight === 0` ni ko'rib muddatidan oldin `BudgetExceeded` otishi mumkin.

### Test taxminidagi xatolar (7 ta — testlar kodning haqiqiy xatti-harakatiga moslandi)

1. `test/i18n.test.ts:21`: `'unknown_{x}'` kalitiga `{ x: 'ignored' }` uzatilganda `src/i18n.ts:12` `{x}` ni `'ignored'` bilan almashtiradi (`'unknown_ignored'`); test esa noto'g'ri `'unknown_'` kutgan edi.
2. `test/safety.test.ts:9`: `src/safety.ts:3` `/<(\/?)data\b/gi` ni kichik harfli `'<$1data_'` ga almashtiradi (`'<data_>hi</data_> <data_>'`); xavfsizlik nuqtai nazaridan teg neytrallangan, test esa `<DATA_>` saqlanishini kutgan edi.
3. `test/llm/anthropic.test.ts:118-119`: `Anthropic.APIError.generate(undefined, ...)` SDK ichida `APIConnectionError` (`kind: 'network'`) qaytaradi; statussiz mid-stream `APIError` (`kind: 'server'`, `'HTTP stream'`) ni tekshirish uchun `new Anthropic.APIError(undefined, ...)` ishlatilishi kerak edi (shuningdek `500` testi ham qo'shildi).
4. `test/orchestrator/ask.test.ts:92-106`: `fixtures.ts` dagi `team()` ro'yxatida `bot-qa` yo'q va `bots[1]` bu `bot-writer` (`Vali`), `bots[2]` esa `bot-coder` (`Kamol`); test `bots[1]` dan so'rab `bot-coder` va `bot-qa` ni kutgan edi.
5. `test/orchestrator/orchestrator.test.ts:49`: `approve` tahririda mavjud bo'lmagan `'bot-qa'` ishlatilgani uchun `applyEdits` uni rad etib `'awaiting_approval'` da qoldirgan (`'bot-editor'` ga tuzatildi).
6. `test/orchestrator/orchestrator.test.ts:59`: `budgetTokens: 35_000` bilan `fakeLlm` chaqiruvlari (`150` token/chaqiruv) `BudgetExceeded` chegarasiga yetmagan; `executeTasks` bosqichida (`running` holatida) byudjet tugashi uchun ketma-ket 2 vazifa va 1-vazifada `25_000` token sarfi berildi.
7. `test/orchestrator/planning.test.ts:96`: `bid` bosqichida mavjud bo'lmagan `'bot-qa'` tekshirilgani uchun `LlmError` otilmagan (`'bot-writer'` ga tuzatildi).

## Tekshiruv buyruqlari va natijalar

- `pnpm typecheck && pnpm -r run test` (3 marta ketma-ket): **3/3 marta o'tdi** (chiqish kodi `0`):
  - `@agentlounge/tokens`: `1` fayl, `5` test o'tdi
  - `@agentlounge/shared`: `7` fayl, `85` test o'tdi
  - `@agentlounge/world`: `10` fayl, `58` test o'tdi
  - `@agentlounge/worker`: `26` fayl, `122` test o'tdi
  - `@agentlounge/desktop`: `18` fayl (`1` skipped), `189` test (`2` skipped) o'tdi
- `pnpm --filter @agentlounge/tokens run check`: `tokens.css is up to date`, `light: 68 pairs` (min `5.76`), `dark: 68 pairs` (min `6.08`), `all pairs pass WCAG AA`.
- `pnpm install --frozen-lockfile && pnpm build`: **o'tdi** (chiqish kodi `0`).
- `git diff --name-only origin/main...HEAD | grep '/src/'`: **bo'sh** (hech bir `src/` fayliga tegilmagan).

## Nima qilinmadi

- `src/` fayllari va `apps/desktop/` papkasi vazifa shartiga muvofiq o'zgartirilmadi.
- Haqiqiy `claude` CLI yoki tarmoqqa chiqadigan LLM chaqiruvlari ishga tushirilmadi (barcha yangi testlar deterministik va oflayn).
