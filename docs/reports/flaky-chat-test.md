# Flaky Chat Test (`chat.test.ts`) Hisoboti

## Sabab

`apps/desktop/test/chat.test.ts` dagi testlar qat'iy `wait(...)` taymerlariga tayanar edi. Sekin mashinada yoki CPU yuki ostida:

1. `to=<id> reaches only that worker; an agent post does not nudge other agents (G4)` testida `setup()` standart `FAST.turnTimeoutMs = 400` qiymati bilan ishlaydi. Test `pb` ishchisini nudge qilgandan so'ng `UserPromptSubmit` yubormaydi (`pb.awaitingTurn = true`), shuning uchun `400ms` dan keyin `AgentManager` nudge'ni qayta urinadi. CPU yuki ostida `t.mcp(pa)` (real Node child process) + `team_post` + `wait(100)` 524–606ms vaqt olib, `turnTimeoutMs` ishga tushib ketar va `nudges(pb)` uzunligi `1` o'rniga `2` bo'lib yiqilar edi.
2. Boshqa testlarda ham `wait(50)` / `wait(60)` / `wait(80)` / `wait(100)` / `wait(120)` / `wait(FAST.turnTimeoutMs + 150)` kabi qat'iy taymerlar hodisa yoki holat o'zgarishini kutish uchun ishlatilgan edi.

## Qanday tuzatildi

Faqat `apps/desktop/test/chat.test.ts` yangilandi (`src/` va assertion mazmuni o'zgartirilmadi):

- Ijobiy shartlar (`nudges(pty)` uzunligi, `pty.written.at(-1) === '\r'`, `waiting_permission` holati, `turnTimeoutMs` qayta urinishi) `vi.waitFor(() => expect(...))` shart kutishiga almashtirildi.
- Salbiy tekshiruvlar ("hodisa kelmadi / yozilmadi") uchun avval ijobiy signal kutiladi yoki qisqa settle (`FAST.readySettleMs + 20` / `+ 30`, typing testida `30ms < typingQuietMs`) bilan tekshiriladi.
- `to=<id> reaches only that worker; an agent post does not nudge other agents (G4)` testida `setup(undefined, { timing: { turnTimeoutMs: 10_000 } })` berildi, shunda sekin muhitda MCP jarayoni ishga tushayotganda `turnTimeoutMs` soxta qayta urinishni keltirib chiqarmaydi.

## Natijalar (oldin / keyin)

| Tekshiruv                                                                  | Oldin               | Keyin               |
| -------------------------------------------------------------------------- | ------------------- | ------------------- |
| `vitest run test/chat.test.ts` (oddiy, 20 marta)                           | 0 / 20 yiqilish     | 0 / 20 yiqilish     |
| `vitest run test/chat.test.ts` (CPU yuki `12 x yes > /dev/null`, 10 marta) | **7 / 10 yiqilish** | **0 / 10 yiqilish** |

## To'liq tekshiruv buyruqlari

```bash
pnpm install --frozen-lockfile && pnpm lint && pnpm format:check && pnpm typecheck && pnpm test && pnpm build
```

Natija: barcha bosqichlar muvaffaqiyatli o'tdi (`Test Files 58 passed | 1 skipped (59)`, `Tests 522 passed | 2 skipped (524)`).

## Qo'shimcha: team.test.ts (PR #69 CI)

PR #69 dagi birinchi CI'da `release / build AppImage` job'i yiqildi: `test/team.test.ts` > "G4: ... an agent message to a teammate nudges only that teammate, and not more often than the minimum gap" (`expected [ …(2) ] to have a length of 1 but got 2`, 355-qator). Sabab `chat.test.ts` dagi bilan bir xil turdagi: `nudgeMinMs: 700` oralig'i `wait(300)` va uchta `turn` chaqiruvidan keyin sekin CI'da o'tib ketadi, 2-turtki erta chiqadi.

Tuzatish (faqat test): `nudgeMinMs` 700 → 2000, ikkinchi turtki `vi.waitFor(..., { timeout: 4000 })` bilan kutiladi. Assertion'lar o'zgarmadi: oraliq ichida 1 ta turtki, keyin 2 ta; boshqalar 1 tadan.

Tekshiruv: `team.test.ts` + `chat.test.ts` (38 test) 5 marta oddiy va 5 marta 4 ta `yes` CPU yuki ostida: 10/10 o'tdi. `pnpm lint`, `prettier --check`, `pnpm typecheck` toza.
