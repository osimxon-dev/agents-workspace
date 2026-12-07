# Chat tizim xabarlarini uch tilga (uz/en/ru) o‘tkazish hisoboti

## Nima qilindi

- `packages/shared/src/agents.ts`: `chatMessage` sxemasiga ixtiyoriy `key` va `params` maydonlari qo‘shildi (`text` inglizcha zaxira sifatida saqlandi).
- `apps/desktop/src/main/store.ts`: `messages` jadvaliga `i18n_key` va `i18n_params` ustunlari qo‘shildi (eski bazadagi xabarlar uchun migratsiya yozilmadi — ular `key`siz qolib `text` orqali ko‘rsatiladi).
- `apps/desktop/src/main/agents/team.ts`, `teamBoard.ts`, `manager.ts`: barcha tizim chat xabarlari (`this.chat?.system(...)` va `this.deps.say(...)`) endi inglizcha `text` bilan birga `{ key, params }` ham yuboradi.
- `apps/desktop/src/renderer/i18n/locales/{uz,en,ru}.json`: 6 ta yangi kalit uch tilda qo‘shildi.
- `apps/desktop/src/renderer/chat/chatModel.ts` va `chatView.ts`: `formatChatMessageText` yordamida kalitli tizim xabarlari joriy tilda tarjima qilinadi; kalit bo‘lmagan (eski) yoki noma’lum kalitli xabarlar `text` bilan ko‘rsatiladi.
- `apps/desktop/test/renderer-chat.test.ts` va `apps/desktop/test/team.test.ts`: main (`chat.message` va `chat.history` da `key`/`params`) hamda renderer (3 tilda tarjima va kalitsiz fallback) testlari qo‘shildi.

## O‘zgargan tizim xabarlari ro‘yxati

| Kalit                             | Parametrlar               | UZ                                                                                                                                                                            | EN                                                                                                                                                                    | RU                                                                                                                                                         |
| --------------------------------- | ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `chat.system.notStarted`          | `name`                    | `{name} hali ishga tushmadi: Claude {name} terminalida nimadir so‘rayapti (masalan, jildga ishonish kerakmi). {name} terminalini ochib, o‘sha yerda javob bering.`            | `{name} has not started yet: Claude is asking something in {name}'s terminal (for example whether to trust the folder). Open {name}'s terminal and answer there.`     | `{name} ещё не запустился: Claude спрашивает что-то в терминале {name} (например, доверять ли папке). Откройте терминал {name} и ответьте там.`            |
| `chat.system.permissionTimeout`   | `name`, `summary`         | `{name} ruxsat so‘radi ({summary}), lekin vaqtida hech kim javob bermadi. AgentLounge kutishni to‘xtatdi: savol {name} terminalida hali ham ochiq, o‘sha yerda javob bering.` | `{name} asked for permission ({summary}) and nobody answered in time. AgentLounge stopped waiting: the question is still open in {name}'s terminal, answer it there.` | `{name} запросил разрешение ({summary}), но никто не ответил вовремя. AgentLounge перестал ждать: вопрос всё ещё открыт в терминале {name}, ответьте там.` |
| `chat.system.taskFailedSecondTry` | `key`, `name`             | `"{key}" vazifasi bajarilmadi: {name} ishchisi yakunlandi va bu uning ikkinchi urinishi edi.`                                                                                 | `Task "{key}" failed: worker {name} ended and this was already its second try.`                                                                                       | `Задача "{key}" не выполнена: работник {name} завершился, а это уже была его вторая попытка.`                                                              |
| `chat.system.taskFailedNoWorker`  | `key`, `name`             | `"{key}" vazifasi bajarilmadi: {name} ishchisi yakunlandi va boshqa ishlayotgan ishchi yo‘q.`                                                                                 | `Task "{key}" failed: worker {name} ended and no other worker is running.`                                                                                            | `Задача "{key}" не выполнена: работник {name} завершился, а других работающих работников нет.`                                                             |
| `chat.system.taskReassignedRetry` | `name`, `key`, `nextName` | `{name} ishchisi "{key}" vazifasini bajarayotganda yakunlandi. "{key}" vazifasi {nextName} ga berildi (bitta qayta urinish).`                                                 | `Worker {name} ended while running task "{key}". Task "{key}" was given to {nextName} (one retry).`                                                                   | `Работник {name} завершился во время выполнения задачи "{key}". Задача "{key}" передана {nextName} (одна повторная попытка).`                              |
| `chat.system.taskReassigned`      | `name`, `key`, `nextName` | `{name} ishchisi yakunlandi. "{key}" vazifasi {nextName} ga berildi.`                                                                                                         | `Worker {name} ended. Task "{key}" was given to {nextName}.`                                                                                                          | `Работник {name} завершился. Задача "{key}" передана {nextName}.`                                                                                          |

## Tekshirish buyruqlari va natijalari

Buyruq: `pnpm install --frozen-lockfile && pnpm typecheck && pnpm test && pnpm build` (barcha bosqichlar `exit code 0`):

- `pnpm typecheck`: barcha workspace loyihalarida xatosiz o‘tdi.
- `pnpm test`:
  - `apps/worker`: 26 fayl, 125 test o‘tdi.
  - `packages/*`: 7 fayl / 85 test, 1 fayl / 5 test, 10 fayl / 58 test o‘tdi.
  - `apps/desktop`: 21 fayl o‘tdi, 1 fayl o‘tkazib yuborildi (`real.test.ts` — haqiqiy `claude` sinovi); 208 test o‘tdi, 2 test o‘tkazib yuborildi (210 jami).
- `pnpm build`: `tsc` va `electron-vite build` xatosiz yakunlandi (`out/main/index.js` 325.97 kB, `out/preload/index.js` 209.23 kB, `out/renderer/assets/index-aXGTMwsj.js` 570.72 kB).

## Qilinmadi

- Haqiqiy `claude` bilan sinov (`test:real`) ishga tushirilmadi (foydalanuvchi limiti va ko‘rsatma bo‘yicha).
- Bazadagi eski xabarlarni o‘zgartiruvchi migratsiya yozilmadi (eski xabarlar `text` orqali ko‘rsatiladi).
