# Vaqt chizig‘i (Timeline) paneli hisoboti

## Nima qilindi

1. **Sof model (`apps/desktop/src/renderer/panels/timelineModel.ts`)**:
   - `task.updated`, `file.changed`, `chat.message` va `permission.requested` hodisalarini yagona `TimelineRow` qatoriga aylantiruvchi `eventToTimelineRow` funksiyasi yozildi (noma'lum yoki noto‘g‘ri hodisalar ilovani yiqitmasdan `null` qaytaradi).
   - `buildTimelineRows`: ID bo‘yicha dublikatlarni olib tashlaydi, vaqt (`atMs`) va `seq` bo‘yicha xronologik tartiblaydi, ko‘pi bilan oxirgi `500` qatorni saqlab eskilarini tashlaydi.
   - `truncateTimelineText`: matnni `120` belgigacha qisqartiradi va kesilganda oxiriga `…` qo‘yadi.
   - `filterTimelineRows`: ishchi (`workerId`) va hodisa turi (`kind`) bo‘yicha filtrlaydi (`all` hammasini qaytaradi).
2. **UI paneli (`apps/desktop/src/renderer/panels/timeline.ts`)**:
   - Mavjud `chat.history` chaqiruvi, `store.permissions()` va jonli `AgentEvent` oqimidan foydalanadi (yangi IPC chaqiruvi qo‘shilmadi).
   - Ishchi va tur bo‘yicha `<select>` filtrlari, minimal qora dizayn, ichma-ich kartasiz ro‘yxat va bitta urg‘u rangi (`--color-accent`) bilan yaratildi.
   - Yangi hodisa kelganda ro‘yxat yangilanadi; foydalanuvchi pastga aylantirgan bo‘lsa (`body.scrollTop > 0`), joyi saqlanadi.
3. **Ulanish va uslublar**:
   - `apps/desktop/src/renderer/panels/context.ts`, `panels.ts`, `app/main.ts`, `app/menu.ts`, `app/labels.ts`, `index.html`, `styles/panels.css` orqali menyuga va `?panel=timeline` demo parametriga ulandi.
4. **Uch tilli tarjimalar (`uz`, `en`, `ru`)**:
   - `apps/desktop/src/renderer/i18n/locales/{uz,en,ru}.json` fayllariga 15 ta yangi kalit (`menu.timeline` va `timeline.*`) qo‘shildi.
5. **Testlar (`apps/desktop/test/timeline.test.ts`)**:
   - 8 ta vitest testi yozildi: 4 xil hodisa, noma'lum/noto‘g‘ri hodisa, vaqt + `seq` tartiblash, dublikat, 600 dan oxirgi 500 ta chegara, 200 belgidan 120 belgiga kesish, filtrlar va kalitli tizim xabari tarjimasi.

## O‘zgargan va yangi fayllar

- `apps/desktop/src/renderer/panels/timelineModel.ts` (yangi)
- `apps/desktop/src/renderer/panels/timeline.ts` (yangi)
- `apps/desktop/src/renderer/panels/context.ts`
- `apps/desktop/src/renderer/panels/panels.ts`
- `apps/desktop/src/renderer/app/main.ts`
- `apps/desktop/src/renderer/app/menu.ts`
- `apps/desktop/src/renderer/app/labels.ts`
- `apps/desktop/src/renderer/index.html`
- `apps/desktop/src/renderer/styles/panels.css`
- `apps/desktop/src/renderer/i18n/locales/uz.json`
- `apps/desktop/src/renderer/i18n/locales/en.json`
- `apps/desktop/src/renderer/i18n/locales/ru.json`
- `apps/desktop/test/timeline.test.ts` (yangi)
- `docs/reports/timeline-shots/timeline-1440x900.png` (yangi)
- `docs/reports/timeline-shots/timeline-375x800.png` (yangi)
- `docs/reports/timeline.md` (yangi)

## Tekshirish buyruqlari va natijalar

| Buyruq                           | Natija         | Tafsilot                                                                                                                                                                                                                                                 |
| -------------------------------- | -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm install --frozen-lockfile` | O‘tdi (exit 0) | Lockfile dolzarb, 508 paket qayta ishlatildi                                                                                                                                                                                                             |
| `pnpm lint`                      | O‘tdi (exit 0) | `eslint . --max-warnings=0`, 0 ogohlantirish                                                                                                                                                                                                             |
| `pnpm format:check`              | O‘tdi (exit 0) | `prettier --check .` (`pnpm format` dan keyin)                                                                                                                                                                                                           |
| `pnpm typecheck`                 | O‘tdi (exit 0) | Barcha workspace paketlari                                                                                                                                                                                                                               |
| `pnpm test`                      | O‘tdi (exit 0) | `packages/shared`: 26 fayl (125 test), `packages/world`: 7 fayl (87 test), `packages/assets`: 1 fayl (5 test), `packages/tokens`: 10 fayl (59 test), `apps/desktop`: 24 fayl o‘tdi / 1 fayl o‘tkazib yuborildi (240 test o‘tdi, 2 ta o‘tkazib yuborildi) |
| `pnpm build`                     | O‘tdi (exit 0) | main (341.60 kB), preload (210.31 kB), renderer (590.26 kB JS, 26.30 kB CSS)                                                                                                                                                                             |

## Skrinshotlar

Demo rejimda (`?panel=timeline&still`) Playwright + Google Chrome orqali olindi (har ikkalasida 13 ta qator va `Vaqt chizig‘i` sarlavhasi ko‘rindi):

- [timeline-1440x900.png](timeline-shots/timeline-1440x900.png)
- [timeline-375x800.png](timeline-shots/timeline-375x800.png)

## Nima sinalmadi

- Haqiqiy `claude` CLI va to‘liq Electron oynasi bilan jonli sessiya ishga tushirilmadi (foydalanuvchi ruxsati va Claude limitini tejash sababli); UI va hodisalar oqimi vitest birlik testlari hamda demo ko‘prik (`demoBridge`) orqali tekshirildi.
