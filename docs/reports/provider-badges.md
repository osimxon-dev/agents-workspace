# Provayder belgisi: har ishchi qaysi AI bilan ishlashi ko'rinadi

Branch: `feat/provider-badges`. Egasining g'oyasi: Codex, Gemini va boshqa AI'lar ham ishlatilganda (#88) har ishchining qaysi AI'da ishlashi rang bilan ko'rinsin.

## Qaror

Ilovaning urg'u rangi **amber** qoladi. Har ishchi o'z provayderi rangidagi kichik belgini (chip) oladi: rangli kvadrat va AI nomi. Sabablar:

- Bitta ofisda bir vaqtda turli provayderli ishchilar bo'lishi mumkin. Butun tema rangini almashtirsak, qaysi rang bo'lishi kerakligi noaniq qoladi.
- Qorong'i temada qora urg'u ko'rinmaydi, oq urg'u esa oddiy matndan ajralmaydi.
- Rang hech qachon yagona belgi emas: chipda AI nomi matn bilan yoziladi (status belgisidagi qoida kabi).

| Provayder   | Qorong'i tema | Yorug' tema | Izoh                          |
| ----------- | ------------- | ----------- | ----------------------------- |
| Claude      | `#e0896a`     | `#b04a26`   | marjon, amber urg'udan farqli |
| Codex       | `#f5f5f5`     | `#171717`   | neytral: oq / qora            |
| Gemini      | `#7aa7ff`     | `#1f5fcc`   | ko'k                          |
| Antigravity | `#6fd3a6`     | `#12784f`   | yashil                        |

Provaydersiz saqlangan ishchi (#88 dan oldingi) Claude ishchisi deb ko'rsatiladi. Cursor hozir qo'llanmaydi (`agentProviders`: claude, codex, gemini, agy), shuning uchun unga rang berilmadi.

## Nima qilindi

- `packages/tokens/src/index.ts`: ikkala temaga `providerClaude`, `providerCodex`, `providerGemini`, `providerAgy`. `tokens.css` qayta generatsiya qilindi.
- `packages/tokens/scripts/contrast.mjs`: provayder kvadratlari fon, sirt va tanlangan qator (`accentSoft`) ustida 3:1 (matn bo'lmagan element, WCAG 1.4.11) tekshiruviga qo'shildi: har temada 16 juft.
- `apps/desktop/src/renderer/agents/providerBadge.ts` (yangi): `providerBadge()` va `providerName()`. `@teamhouse/shared` dan faqat tip import qilinadi.
- Belgi ko'rinadigan joylar:
  - Chat'dagi jamoa ro'yxati (`agentList.ts`): ism yonida. Tugmaning `aria-label` iga AI nomi qo'shildi.
  - Terminal sarlavhasi (`terminal.ts`, `main.ts`): `Terminal · Sara · o'qiyapti [Codex]`.
  - Ofisdagi ishchi kartasi va hover yorlig'i (`agentCard.ts`).
- `styles/agents.css`: `.provider-badge`, `.provider-square`.
- Tarjima: `provider.runs` (uz: "Bu ishchi {name} bilan ishlaydi", en: "This worker runs {name}", ru: "Этот работник использует {name}"), chipning `title` i.
- Demo ma'lumoti (`fixtures/demo.ts`): Sara = Codex, Dilya = Gemini, Omon = Antigravity, qolganlari Claude.
- Test: `apps/desktop/test/renderer-provider-badge.test.ts` (4 test).

## Tekshiruv

| Buyruq                                 | Natija                                                                                                                                                                 |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm install --frozen-lockfile`       | exit 0                                                                                                                                                                 |
| `pnpm typecheck`                       | exit 0 (9 paket)                                                                                                                                                       |
| `pnpm test`                            | exit 0: desktop 769 o'tdi + 2 o'tkazib yuborildi (`TEAMHOUSE_REAL=1` talab qiladi), worker 125, shared 111, world 44, tokens (84 juft, hammasi AA), boshqalar 105 va 5 |
| `pnpm build`                           | exit 0                                                                                                                                                                 |
| `pnpm lint`                            | exit 0                                                                                                                                                                 |
| `pnpm knip`                            | exit 0                                                                                                                                                                 |
| `prettier --check` (o'zgargan fayllar) | toza                                                                                                                                                                   |

Skrinshotlar (`provider-badges-shots/`): qurilgan renderer preload'siz Electron oynasida ochildi (demo rejim, haqiqiy `claude` yo'q), Playwright bilan olindi.

- `chat-1440.png`, `chat-1440-light.png`, `chat-375.png`: jamoa ro'yxati, qorong'i va yorug' tema, telefon kengligi.
- `terminal-1440.png`, `terminal-375.png`: terminal sarlavhasidagi belgi.
- `office-card-1440.png`: ofisda ishchi kartasi.
- `office-1440.png`: canvas o'zgarmagani.

## Nima qilinmadi

- **Canvas'dagi ism yorlig'i o'zgarmadi.** U yerdagi kvadrat ishchining ko'ylagi rangi (`packages/world/src/draw.ts`, `shirtFor`), ya'ni ishchini taniydigan rang. Uni provayder rangiga almashtirish bu ma'noni buzadi. Canvas'da ham provayder ko'rinishi kerakmi, buni egasi hal qiladi.
- Haqiqiy Codex, Gemini yoki Antigravity ishchilari bilan yig'ilgan ilovada sinalmadi: limit sarflaydi va o'sha CLI'lar o'rnatilishini talab qiladi. Sinalgani faqat demo rejim.
- `AGENTS.md` dagi "bitta urg'u rangi (amber)" qoidasi saqlandi: provayder ranglari urg'u emas, faqat belgi ichida ishlatiladi.
