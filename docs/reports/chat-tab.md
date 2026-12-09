# Chat alohida tab (agent/chat-tab)

PR #80 chatni o'ngga qo'ygan edi, ofis va terminal esa chapda ikki tab bo'lib qolgan edi. Egasi chatni ofis va terminal bilan bir qatorda alohida tab sifatida xohlaydi. Endi bitta tab paneli bor: **Ofis | Terminal | Chat**. Tanlangan tab oynaning to'liq kengligini va balandligini egallaydi.

## Nima o'zgardi

- `.split` bitta ustunli bo'ldi. #80 dagi ikki ustunli joylashuv (`minmax(340px, 400px)` ustuni, 901-1100 px uchun tor ustun, `border-left`) olib tashlandi.
- `#pane-chat` `.stage` ichiga ko'chdi, `#pane-office` va `#pane-terminal` bilan yonma-yon. U `view-chat` tabiga bog'langan (`aria-labelledby="view-chat"`).
- `.view-tabs` ga uchinchi tugma `#view-chat` qo'shildi. Tartibi: Ofis, Terminal, Chat.
- Mavjud tab tizimi ishlatildi: `setupTabs`, `data-tab-btn`, `#app[data-tab]`. Yangi tab tizimi yaratilmadi. Ko'rinadigan pane faqat `#app[data-tab='...']` qoidasi bilan tanlanadi, qolganlari `display: none` bilan sahifada qoladi. Shu sababli yozilmagan matn, rejim (suhbat/reja) va tanlangan agent tab almashganda saqlanadi.
- Ikkinchi, tor oynadagi tab paneli (`.tabs`, `#tab-chat`, `#tab-office`, `#tab-terminal`) olib tashlandi. U `.view-tabs` bilan bir xil ishni qilar edi va boshqa tartibda (Chat | Ofis | Terminal) edi. Endi barcha kenglikda bitta panel.
- `tabs.ts` dan `matchMedia(min-width: 901px)` kuzatuvchisi olib tashlandi. U keng oynada Chat tabini Ofisga almashtirar edi, endi Chat har qanday kenglikda tab.
- Tor oynada tablar: tugma `min-width: max-content` va `white-space: nowrap`, ya'ni matn qisqarmaydi va qatorga o'tmaydi. Tugmalar `flex: 1 1 auto`, balandligi 44 px. Juda tor oynada panel gorizontal skroll qiladi (`overflow-x: auto`), tugmalar ustma-ust tushmaydi.

## Fayllar

- `apps/desktop/src/renderer/index.html`
- `apps/desktop/src/renderer/styles/layout.css`
- `apps/desktop/src/renderer/styles/responsive.css`
- `apps/desktop/src/renderer/styles/motion.css`, `polish.css` (eski `.tabs` selektorlari olib tashlandi)
- `apps/desktop/src/renderer/app/tabs.ts`, `labels.ts`
- `apps/desktop/test/renderer-tabs.test.ts`, `renderer-labels.test.ts`
- `e2e/tests/guests.spec.ts` (jamoa ro'yxati endi Chat tabida, test avval `#view-chat` ni bosadi), `e2e/tests/language.spec.ts` (`#view-chat` yorlig'i)

## Tekshiruv

| Buyruq                           | Natija                                                                    |
| -------------------------------- | ------------------------------------------------------------------------- |
| `pnpm install --frozen-lockfile` | "Lockfile is up to date", o'rnatildi (o'zgarishsiz)                       |
| `pnpm lint`                      | exit 0, 0 ogohlantirish                                                   |
| `pnpm format:check`              | "All matched files use Prettier code style!"                              |
| `pnpm typecheck`                 | exit 0 (barcha paketlar)                                                  |
| `pnpm test`                      | 67 fayl o'tdi, 1 o'tkazib yuborildi; 607 test o'tdi, 2 o'tkazib yuborildi |
| `pnpm build`                     | exit 0 (alohida ishga tushirib tekshirildi; main, preload, renderer)      |

Yangi test: `renderer-tabs` endi Chat tabi ishchi tanlanmasa ham ochilishini, boshqa tabning `aria-selected` qiymati o'chishini va ishchi yo'qolganda Chat tabi Ofisga tushmasligini tekshiradi.

## Ilova bilan tekshirish

Ilova `electron-vite dev` (`pnpm dev` ishga tushiradigan buyruq) bilan ishga tushirildi, Playwright CDP orqali ulandi. Foydalanuvchining Claude limiti sarflanmasligi uchun: alohida vaqtinchalik `HOME` va `AGENTLOUNGE_USER_DATA`, tarmoqsiz soxta `claude` (versiya va login javobini beradi, sessiyada banner chiqarib uxlaydi). Haqiqiy `claude` ishga tushmadi. Linux'da `chrome-sandbox` sozlanmagani uchun `--no-sandbox` bilan ochildi (faqat shu tekshiruv uchun).

Natijalar (1440x900 va 375 kenglikda):

- Uchala tab almashadi, har safar faqat bittasi ko'rinadi (Chat tabida `office: none, terminal: none, chat: flex`).
- Chatga "yozilmagan matn" yozilib, rejim "Reja tuzish" qilindi, Ofis, Terminal, Chat tabiga aylanib kelindi: matn va rejim joyida, tanlangan agent (`aria-pressed=true`) saqlandi.
- Tab tugmalari 375 px da: Ofis 114, Terminal 143, Chat 118 px, hech biri kesilmagan va qatorga o'tmagan, bir-birining ustiga tushmagan. 320 px da ham sig'adi (96, 125, 99 px), panel skrollga muhtoj bo'lmadi.
- Yuborish tugmasi, ovoz tugmasi va agentlar ro'yxati Chat tabida ko'rinadi.

Skrinshotlar (`docs/reports/chat-tab-shots/`):

- `office-1440.png`, `terminal-1440.png`, `chat-1440.png`: 1440x900
- `office-375.png`, `terminal-375.png`, `chat-375.png`: 375x800

## Nima sinalmadi, nima qilinmadi

- **`pnpm e2e` ishga tushirilmadi.** `chrome-sandbox` sozlanmagani sabab Electron bu mashinada `--no-sandbox`siz ochilmaydi. E2E selektorlari (`guests.spec.ts`, `language.spec.ts`) kod bo'yicha yangilandi, lekin ishga tushirib tekshirilmadi.
- **Haqiqiy `claude` bilan chat yuborish sinalmadi.** Yuborish tugmasining ko'rinishi tekshirildi; xabar jo'natilmadi (limit sarflamaslik uchun).
- **Ovoz tugmasi bosilmadi**, faqat joyida ekani ko'rindi. Voice logikasiga tegilmadi.

## Topilgan, lekin tegilmagan narsalar

- **Sarlavhadagi limit tooltip'i (`#lim-tip-1`) 375 px da gorizontal skroll hosil qiladi** (`scrollWidth` 473, `innerWidth` 375). Uchala tabda bir xil, tab o'zgarishiga aloqasi yo'q. Skrinshotlarda skroll nolga qaytarilgan. UI agentiga alohida vazifa bo'lishi kerak (sarlavha/limit paneli).
- **Agent ro'yxatidagi agentni bosish terminal tabiga o'tkazadi** (`select()` ichidagi `tabs.setTab('terminal')`). Bu #80 dan oldin ham shunday edi (ro'yxat har doim ko'rinib turardi). Endi ro'yxat Chat tabida, shuning uchun agentni tanlash chatdan chiqarib yuboradi. Bu xatti-harakatni o'zgartirish egasi qarori: agent tanlanganda Chat tabida qolish yoki terminalga o'tish.
- **Terminal tabida soxta `claude` banneri ikki marta chiqdi** (`terminal-1440.png`). Soxta jarayon va sessiya boshlangandan keyin sahifa yangilanishi bilan bog'liq ko'rinadi; haqiqiy `claude` bilan tekshirilmagan.
- Chat tabida kontent to'liq kenglikda cho'ziladi (1440 px da xabar maydoni juda keng). Egasi "to'liq kenglik" so'ragani uchun `max-width` qo'yilmadi. Keyinroq o'qish qulayligi uchun cheklash mumkin.
