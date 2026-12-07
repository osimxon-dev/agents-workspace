# Worker xatolarini tuzatish (P2a topilmalari)

Branch: `agent/worker-fixes` · PR: #51
Qamrov: faqat `apps/worker` va `docs/reports`. Haqiqiy `claude` yoki LLM chaqiruvi ishga tushirilmadi: barcha testlar `createMemoryStore` va soxta provider bilan ishlaydi.

## Nima o'zgardi

| Fayl                                   | O'zgarish                                                                                                                                                                                                                            |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `apps/worker/src/safety.ts`            | `toSpeech` dagi URL regexi `/https?:\/\/\S+/g` → `/https?:\/\/\S*[^\s.,!?;:]/g`. URL oxiridagi `.,!?;:` endi URL'ga kirmaydi, gap tugashi saqlanadi. URL ichidagi tinish belgilari (masalan `?b=1`) URL bilan birga o'chiriladi.     |
| `apps/worker/test/safety.test.ts`      | `// KNOWN:` izohi va xatoga moslangan kutilgan qiymat olib tashlandi. Test yana to'g'ri natijani kutadi: `'Heading Check this doc and . Second sentence!'`. Yana 2 ta holat qo'shildi: URL ichidagi `?`, URL ortidan keladigan `,`.  |
| `apps/worker/src/llm/metered.ts`       | `once()` ning `finally` blokida tartib o'zgardi: avval `await store.settleBudget(...)`, keyin ichki `finally` da `inFlight--` va kutuvchilarni uyg'otish. `settleBudget` xato otsa ham `inFlight` kamayadi va kutuvchilar uyg'onadi. |
| `apps/worker/test/llm/metered.test.ts` | Yangi `describe` bloki ("parallel calls near the budget limit"), 3 ta test (pastda).                                                                                                                                                 |

## Avval yiqildi → keyin o'tdi

### Xato 1 — `toSpeech`

Avval faqat test o'zgartirildi, `src/safety.ts` ga tegilmadi:

```
$ pnpm exec vitest run test/safety.test.ts
 FAIL  test/safety.test.ts > toSpeech and clip > strips code blocks, markdown links, bare URLs, headings, and limits to 2 sentences and 300 chars
Expected: "Heading Check this doc and . Second sentence!"
Received: "Heading Check this doc and Second sentence! Third sentence?"
 Test Files  1 failed (1)
      Tests  1 failed | 4 passed (5)
```

Regex tuzatilgandan keyin (`test/unit.test.ts` dagi `toSpeech` holati ham birga ishga tushirildi):

```
$ pnpm exec vitest run test/safety.test.ts test/unit.test.ts
 Test Files  2 passed (2)
      Tests  13 passed (13)
```

### Xato 2 — `metered.ts` dagi `inFlight` poygasi

Yangi testlar (byudjet `E = estimateTokens(baseReq)` va `u = totalTokens(baseUsage)` dan hisoblanadi, raqamlar qattiq yozilmagan):

1. **`a waiter woken by one settle does not give up while another call is still settling`**: A va X parallel ishlaydi, B kutadi. Byudjet `2E + u - 1`. Shunday qilib B faqat A va X ikkalasi settle bo'lgach sig'adi. A ning `settleBudget` i darvozada ushlab turiladi, X settle bo'lib B ni uyg'otadi. B A hali band qilib turgan byudjetni ko'radi.
2. **`a call arriving while the only in-flight call is settling waits instead of giving up`**: byudjet `E + u`. A settle bo'layotgan paytda C keladi.
3. **`a failing settleBudget still releases its in-flight slot`**: `settleBudget` xato otadi, keyingi chaqiruv osilib qolmasdan `BudgetExceeded` oladi. **Bu test tuzatishdan oldin ham o'tadi**, chunki eski kod ham `inFlight` ni settle'dan oldin kamaytirardi. U yangi `try/finally` uchun himoya testi, poyga isboti emas.

Tuzatishdan oldin (`src/llm/metered.ts` o'zgarmagan holda):

```
$ pnpm exec vitest run test/llm/metered.test.ts
     × a waiter woken by one settle does not give up while another call is still settling
     × a call arriving while the only in-flight call is settling waits instead of giving up
AssertionError: expected BudgetExceeded: budget exceeded to be 'ok'
 Test Files  1 failed (1)
      Tests  2 failed | 7 passed (9)
```

Ikkala test ham timeout bilan emas, aynan `BudgetExceeded` bilan yiqildi. Ketma-ket 10 marta ishga tushirildi: **0/10 o'tdi**, ya'ni qizil natija barqaror.

Tuzatishdan keyin:

```
$ pnpm exec vitest run test/llm/metered.test.ts
 Test Files  1 passed (1)
      Tests  9 passed (9)
```

Ketma-ket 10 marta ishga tushirildi: **10/10 o'tdi** (beqarorlik yo'q).

## To'liq tekshiruv

`pnpm install --frozen-lockfile && pnpm typecheck && pnpm test && pnpm build`: **chiqish kodi 0**.

| Paket                  |                   Test fayllari |                           Testlar |
| ---------------------- | ------------------------------: | --------------------------------: |
| `@agentlounge/worker`  |                            `26` |     `125` (avval `122`, +3 yangi) |
| `@agentlounge/shared`  |                             `7` |                              `85` |
| `@agentlounge/tokens`  |                             `1` |                               `5` |
| `@agentlounge/world`   |                            `10` |                              `58` |
| `@agentlounge/desktop` | `21` passed, `1` skipped (`22`) | `205` passed, `2` skipped (`207`) |

`typecheck`: 5 ta paketning hammasida `tsc` xatosiz. `build`: hammasi o'tdi (`electron-vite build` ham).

`grep -rn "KNOWN:" apps/worker`: bo'sh.

## Nima qilinmadi

- **Qolgan tor oyna (bu PR'da tuzatilmadi).** Tuzatishdan keyin ham nazariy holat qoladi: B ning `reserveBudget` i A hali band qilib turganda `null` qaytaradi, lekin B davomi `inFlight` ni o'qishidan oldin A settle bo'lib `inFlight--` qiladi. Unda B `0` ni ko'rib `BudgetExceeded` otadi. Oyna ancha tor, lekin sekin store'da (masalan haqiqiy DB) mumkin. Keyingi qadam uchun g'oya: `settle` hisoblagichi saqlab, `reserveBudget` dan oldin va keyin solishtirish, o'zgargan bo'lsa `throw` o'rniga qayta urinish. Vazifa aniq tartibni tuzatishni so'ragani uchun bu yerda qilinmadi.
- `toSpeech` URL o'rnida `'and .'` kabi bo'sh joy + tinish belgisi qoldiradi. Bu P2a hisobotida kutilgan natija sifatida yozilgan, shuning uchun o'zgartirilmadi.
