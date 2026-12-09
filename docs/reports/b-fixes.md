# b-fixes: 0 dan boshlanish, ovoz, boshlash ekrani

Branch `agent/b-fixes`. Egasi AppImage'da sinab 3 muammo topdi.

## 1. Ilova 0 dan boshlanmaydi

**Sabab.** `AgentManager.dispose()` yopishda ishchilarni o'ldirar, lekin `sessions.active = 1` qoldirardi. `list()` esa `store.activeSessions()` dagi hammani `exited` holatida ofisga qo'shardi. Shuning uchun har ochilganda oldingi ishchilar ofisda turardi.

**Nima qilindi.**

- `store.ts`: `sessions.forgotten` ustuni (mavjud `ALTER TABLE` uslubida), `archiveActive()`, `historySessions()`, `forgetSession()`, `markClosed()`. Qator hech qachon o'chirilmaydi: `owns()`, chat nomlari va "O'zgarishlar" unga tayanadi (aks holda eski transkript ofisda "mehmon" bo'lib chiqardi).
- `manager.ts`: `start()` oxirida `archivePreviousRun()` hamma `active=1` qatorni tarixga o'tkazadi (crash bo'lib `dispose()` ishlamagan holat ham). Ularning ochiq vazifalari mavjud `workerLost` orqali boshqasiga beriladi yoki muvaffaqiyatsiz bo'ladi. `dispose()` yopilish vaqtini yozadi ("oxirgi faollik"). Eski xabarlardagi ishchi nomi tarixdan olinadi.
- `packages/shared`: `history.list`, `history.remove`, `historyEntry`. `ipc.ts` va demo bridge ulandi. "Qayta ochish" = mavjud `agent.resume` (`claude --resume <id>`).
- `changes.ts`: loyihalar ro'yxati tarixdagi ishchilarni ham hisobga oladi.
- UI: `panels/history.ts`, menyuda "Tarix": nom, papka, oxirgi faollik, "Qayta ochish", "Tarixdan o'chirish"; xatolar `errorText` orqali.

**Oqibat (ataylab):** ro'yxatda yo'q ishchiga `chat.send to=<id>` endi rad etiladi; `chat.test.ts` dagi "away" testi `to: all` ga o'tkazildi.

## 2. Ovoz

**Sabab.**

- Isbotlangan: ovoz faqat 3 hodisada chalinadi (`permission.requested`, plan `proposed`, task `failed`) va yoqish/o'chirishda hech qanday javob signali yo'q edi. Shu hodisalar bo'lmasa jimlik kutilgan xatti-harakat edi.
- Tekshirildi: Electron 45 `autoplayPolicy` default `no-user-gesture-required` (`electron.d.ts`), `index.ts` da o'zgartirilmagan, demak autoplay sabab emas. `sounds` sozlamasi store va `settings.get/set` orqali aylanadi (#67).
- Haqiqiy kamchilik: AudioContext hodisa paytida yaratilardi va `resume()` kutilmasdan tonlar jadvalga qo'yilardi.
- **Sinalmadi:** Electron'ni ishga tushirish (`--no-sandbox`) ruxsat tizimi tomonidan rad etildi, shuning uchun AppImage'da tovush eshitilishi tekshirilmadi (oddiy Chrome'da `AudioContext` `running` ekani ko'rildi). Egadan AppImage'da tasdiqlash kerak.

**Nima qilindi.** `sound.ts`: `prime()`, tonlar `resume()` tugagach jadvalga qo'yiladi, cooldown'siz `test` signali. `soundControl.ts`: bitta `setSounds()` menyu katakchasini va chat yozish qatoridagi tugmani (`#chat-sound`, `aria-pressed`, ikonka, uz/en/ru) sinxron ushlaydi; yoqilganda bir marta sinov signali; saqlash faqat foydalanuvchi o'zgartirganda.

## 3. Boshlash ekrani

Menyuga "Boshlash ekrani" qo'shildi. `shouldShowWelcome` ga `history` kirdi: avtomatik faqat tarix, papka, ishchi va bayroq umuman bo'lmaganda chiqadi.

## Buyruqlar

| Buyruq                           | Natija                                                                                            |
| -------------------------------- | ------------------------------------------------------------------------------------------------- |
| `pnpm install --frozen-lockfile` | OK                                                                                                |
| `pnpm lint`                      | 0 xato/ogohlantirish                                                                              |
| `pnpm format:check`              | OK                                                                                                |
| `pnpm typecheck`                 | 0 xato                                                                                            |
| `pnpm test`                      | desktop 62 fayl / 543 test o'tdi, 2 test skip (haqiqiy `claude` talab qiladi, ishga tushirilmadi) |
| `pnpm build`                     | OK                                                                                                |

Testlar: `persistence.test.ts` (ro'yxat ishga tushganda bo'sh, crash'dan keyin ham; tarixda qoladi; qayta ochish; o'chirish va `owns()`; ishlayotganini o'chirib bo'lmaydi; eski ikki test qayta yozildi), `renderer-panel-history.test.ts`, `sound-control.test.ts`, `welcome.test.ts`, `renderer-first-open.test.ts`, `renderer-menu.test.ts`, `renderer-labels.test.ts`.

## Skrinshotlar

Demo bridge bilan (Electron emas): `b-fixes-history-1440.png` (1440 kenglik), `b-fixes-sound-375.png` (375px).

## Sinalmadi

- AppImage'da ovoz va "0 dan boshlanish".
- Haqiqiy `claude --resume` (limit sarflamaslik uchun; argv testda tekshirilgan).

Boshqa agentlar papkalariga tegilmadi. Eslatma tokens egasiga: `--color-accent` hozir `#f2f2f2`, amber emas.
