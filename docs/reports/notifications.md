# Hisobot: Ish stoli bildirishnomalari (`agent/notifications`)

## Nima qilindi

1. **Main bildirishnoma moduli (`apps/desktop/src/main/notify.ts`):**
   - `formatNotification(event, locale)` sof funksiyasi yaratildi: 4 ta hodisani (`permission_requested`, `not_started`, `plan_proposed`, `task_failed`) `uz`, `en`, `ru` tillariga o'giradi. Matnda faqat ishchi nomi va qisqa sabab bo'ladi; buyruq matni, fayl yo'li yoki ruxsat tafsilotlari kiritilmaydi.
   - `createNotifier(deps)` faqat uchta shart birga bajarilganda bildirishnoma ko'rsatadi: `Notification.isSupported()`, oyna fokusda emas (`!isFocused()`), sozlama yoqilgan (`isEnabled()`).
   - Bitta ishchi va hodisa turi (`workerId:kind`) uchun 30 soniyalik cheklov (cooldown) qo'yildi.
   - Bildirishnoma bosilganda oyna ochiladi/tiklanadi va fokusga chiqariladi (`focusWindow`).
2. **Hodisalarni ulash (`apps/desktop/src/main/agents/manager.ts`, `apps/desktop/src/main/index.ts`):**
   - `ManagerOptions.notify` orqali 4 ta nuqta ulandi:
     - `askPermission` (`permission.requested` chiqarilganda);
     - `startupPrompt` (`chat.system.notStarted` chiqarilganda);
     - `emitPlan` (`plan.status === 'proposed'` bo'lganda);
     - `emitTask` (`task.status === 'failed'` bo'lganda).
3. **Sozlama va saqlash (`packages/shared/src/agents.ts`, `apps/desktop/src/main/store.ts`, `apps/desktop/src/main/agents/ipc.ts`, `apps/desktop/src/renderer/ipc/demoBridge.ts`):**
   - `settings.get` va `settings.set` sxemalariga ixtiyoriy `notifications: boolean` qo'shildi (standart qiymati `true`).
   - `SqliteStore` va `demoBridge` yangilandi.
4. **Renderer UI (`apps/desktop/src/renderer/`):**
   - `⋯` menyusiga «Bildirishnomalar» (`#menu-notifications`) belgilash katakchasi qo'shildi (`index.html`, `layout.css`, `menu.ts`, `labels.ts`, `main.ts`).
   - `uz.json`, `en.json`, `ru.json` lug'atlariga `menu.notifications` kaliti qo'shildi.
5. **Hujjat va testlar:**
   - `docs/architecture/security.md` ga «Bildirishnomalar» bo'limi qo'shildi.
   - `apps/desktop/test/notify.test.ts` (8 ta test) yozildi va `apps/desktop/test/persistence.test.ts` yangilandi.

## Hodisalar va matnlar jadvali

| Hodisa                 | `uz` (sarlavha / matn)                                   | `en` (title / body)                                          | `ru` (заголовок / текст)                                |
| ---------------------- | -------------------------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------- |
| `permission_requested` | **Ruxsat kerak** — `{name} ruxsat so‘rayapti`            | **Permission needed** — `{name} is asking for permission`    | **Нужно разрешение** — `{name} запрашивает разрешение`  |
| `not_started`          | **Terminalda savol bor** — `{name} javob kutyapti`       | **Question in terminal** — `{name} is waiting for an answer` | **Вопрос в терминале** — `{name} ждёт ответа`           |
| `plan_proposed`        | **Reja tayyor** — `{name} reja tasdiqlanishini kutyapti` | **Plan ready** — `{name} is waiting for plan approval`       | **План готов** — `{name} ждёт подтверждения плана`      |
| `task_failed`          | **Vazifa bajarilmadi** — `{name}: vazifa bajarilmadi`    | **Task failed** — `{name}: task failed`                      | **Задача не выполнена** — `{name}: задача не выполнена` |

## Tekshirish buyruqlari va natijalari

| Buyruq                           | Natija         | Tafsilotlar                                                                                                                                                                                                                                                                                         |
| -------------------------------- | -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm install --frozen-lockfile` | O'tdi (exit 0) | Lockfile dolzarb                                                                                                                                                                                                                                                                                    |
| `pnpm typecheck`                 | O'tdi (exit 0) | 6 ta workspace loyihasida `tsc -p tsconfig.json` xatosiz                                                                                                                                                                                                                                            |
| `pnpm test`                      | O'tdi (exit 0) | `apps/worker`: 26 fayl, 125 test; `packages/shared`: 7 fayl, 85 test; `packages/tokens`: 1 fayl, 5 test; `packages/world`: 10 fayl, 58 test; `apps/desktop`: 22 o'tgan / 1 o'tkazib yuborilgan (23 fayl), 216 o'tgan / 2 o'tkazib yuborilgan (218 test), jumladan `test/notify.test.ts` (8/8 o'tdi) |
| `pnpm build`                     | O'tdi (exit 0) | `out/main/index.js` (330.18 kB), `out/preload/index.js` (209.31 kB), `out/renderer` (571.24 kB JS, 24.43 kB CSS)                                                                                                                                                                                    |

## Nima sinalmadi

- Haqiqiy ish stolida Electron oynasini orqa fonga o'tkazib, OS darajasidagi haqiqiy `Notification` ko'rinishi va bildirishnomani bosganda oynaning fokusga chiqishi qo'lda sinovdan o'tkazilmadi (testlarda `Notification` obyekti soxta/mock qilindi).
