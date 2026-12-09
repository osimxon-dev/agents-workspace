# P2b — Renderer uchun unit testlar hisoboti

Branch: `agent/tests-renderer`  
Qamrov: `apps/desktop/test/` va `docs/reports/tests-renderer.md` (`apps/desktop/src/**`, `packages/*/src`, va `docs/STATUS.md` fayllariga tegilmadi).

## Natijalar (oldin → keyin)

| Paket                  | Test fayllari (oldin → keyin) | Testlar soni (oldin → keyin) | Eslatma                                                                                             |
| ---------------------- | ----------------------------: | ---------------------------: | --------------------------------------------------------------------------------------------------- |
| `@agentlounge/desktop` |                     `28 → 45` |                  `286 → 328` | `44 passed \| 1 skipped (45)` fayl, `326 passed \| 2 skipped (328)` test (+17 yangi fayl, +42 test) |

Eslatma: `test/real.test.ts` (1 fayl, 2 test) haqiqiy `claude` CLI talab qilgani uchun avvalgidek `skipped` holatda qoldi.

## Qo'shilgan yangi test fayllari (17 ta)

1. `apps/desktop/test/renderer-i18n.test.ts` — `src/renderer/i18n/index.ts` va `locales/{uz,en,ru}.json`: uch tilda `{param}` nomlari mosligi, ochilmagan/bo'sh qavslar yo'qligi, `detectLocale`, `t()` interpolatsiyasi va fallback, `summaryText` (uz/en/ru ko'plik shakllari), `statusLabel`.
2. `apps/desktop/test/renderer-dom.test.ts` — `src/renderer/utils/dom.ts`: `$`, `el` (bo'sh matn bilan ham), `button` (`type="button"` va click handler).
3. `apps/desktop/test/renderer-demo-bridge.test.ts` — `src/renderer/ipc/demoBridge.ts`: `onEvent` snapshot va query parametrlari (`?subagents=none`, `?guests=none`, `?perms=none`, `?nolimit`), `agent.spawn` / `agent.kill`, `permission.answer` (`not_found`), `change.list` (`?nogit`) / `change.revert` (`conflict` va `force`), `chat.send` / `plan.approve` (`conflict`, `not_found`), `doctor.run` (`?doctor=noclaude`), `projects.pick` (`?pick=cancel`), noma'lum buyruq xatosi.
4. `apps/desktop/test/renderer-labels.test.ts` — `src/renderer/app/labels.ts`: `applyLabels` (`lang`, demo/non-demo sarlavha, barcha UI matnlari, `aria-label`, `[data-lang]` uchun `aria-pressed`, barcha `relabel()` va `paint()` chaqiruvlari).
5. `apps/desktop/test/renderer-tabs.test.ts` — `src/renderer/app/tabs.ts`: `setupTabs` (tab almashtirish, ishchi tanlanmaganda `terminal` bloklanishi, `syncTabs` bilan `office` ga qaytish, `min-width: 901px` media o'zgarishida `chat → office`).
6. `apps/desktop/test/renderer-menu.test.ts` — `src/renderer/app/menu.ts`: `setupMenu` (menyu ochish/yopish, panel tugmalari, `[data-lang]`, bildirishnoma/ovoz checkboxlari, `Escape` va tashqi click bilan yopish).
7. `apps/desktop/test/renderer-plan-card.test.ts` — `src/renderer/chat/planCard.ts`: `mountPlanCard` (vazifalar, `brief`/`acceptance`, `proposed` holatida tasdiqlash tugmasi, ketma-ket bosishni bloklash, xato holatida `announce()`).
8. `apps/desktop/test/renderer-change-parts.test.ts` — `src/renderer/panels/changeParts.ts`: `KIND`, `REASON` kalitlari va `renderDiff` (bo'sh diff vs `+`/`−`/` ` qatorlari).
9. `apps/desktop/test/renderer-panel-about.test.ts` — `src/renderer/panels/about.ts`: `renderAbout` (sarlavha, 4 ta maxfiylik bandi, eski DOM tozalanishi).
10. `apps/desktop/test/renderer-panel-guest.test.ts` — `src/renderer/panels/guest.ts`: `renderGuest` (topilmagan mehmon holati va mavjud mehmon ma'lumotlari).
11. `apps/desktop/test/renderer-panel-permissions.test.ts` — `src/renderer/panels/permissions.ts`: `createPermissionsView` (bo'sh ro'yxat, `answerable` vs `terminalOnly`, `permission.answer` va xato `role="alert"`).
12. `apps/desktop/test/renderer-panel-doctor.test.ts` — `src/renderer/panels/doctor.ts`: `createDoctorView` (`open()` bir marta ishga tushishi, `global_hooks` izohini ochish/yopish, `doctor.run` va `logs.open` xato alertlari).
13. `apps/desktop/test/renderer-panel-changes.test.ts` — `src/renderer/panels/changes.ts`: `createChangesView` (`open()`, non-git ogohlantirish, `changeVersion` bo'yicha `refresh()`, revert tasdiqlash va `force` checkbox, xato alerti).
14. `apps/desktop/test/renderer-panel-timeline.test.ts` — `src/renderer/panels/timeline.ts`: `createTimelineView` (`open()` ruxsatlarni seed qilishi va `chat.history` ni bir marta yuklashi, `handleEvent` filtri, ishchi va tur bo'yicha select filtrlar).
15. `apps/desktop/test/renderer-panels-shell.test.ts` — `src/renderer/panels/panels.ts`: `createPanels` (`open`, `openGuest`, `close`, `current`, backdrop/close tugmasi, `refresh`, `handleEvent`, `relabel`).
16. `apps/desktop/test/renderer-office-assets.test.ts` — `src/renderer/office/assets.ts`: `loadAssets` (barcha 11 ta rasm yuklanganda `AssetPack`, majburiy rasm yetishmaganda `null`, ixtiyoriy rasmlar yetishmaganda ham ishlashi, `assetReport`).
17. `apps/desktop/test/renderer-office-subagents.test.ts` — `src/renderer/office/subagents.ts`: `createSubagentPainter` va `subagentAt` (yurayotgan/ketayotgan agentlarni o'tkazib yuborish, `SUBAGENTS_SHOWN` dan oshganda `+N` tegi, hit-testing).

## Testsiz qolgan renderer modullari

| Fayl                                | Sababi                                                                        |
| ----------------------------------- | ----------------------------------------------------------------------------- |
| `src/renderer/app/main.ts`          | Ilova kirish nuqtasi; barcha DOM, IPC va komponentlarni bog'laydi.            |
| `src/renderer/agents/agentList.ts`  | Keng DOM ro'yxat manipulyatsiyasi va `AgentStore` + panel bog'lanishlari.     |
| `src/renderer/chat/chatView.ts`     | DOM chat oqimi, skroll va forma hodisalari (`chatModel.ts` alohida testda).   |
| `src/renderer/office/office.ts`     | `requestAnimationFrame`, `ResizeObserver`, `HTMLCanvasElement` ga bog'liq.    |
| `src/renderer/terminal/terminal.ts` | `@xterm/xterm` va `@xterm/addon-fit` brauzer terminal instansiyasiga bog'liq. |
| `src/renderer/state/types.ts`       | Faqat TypeScript tip ta'riflari.                                              |

## Topilgan xatolar

- `apps/desktop/src/renderer/` da yangi testlar orqali kod xatosi aniqlanmadi (`// KNOWN:` izohi talab qilinmadi).

## Tekshiruv buyruqlari va natijalar

- `pnpm install --frozen-lockfile`: **o'tdi** (chiqish kodi `0`).
- `pnpm lint` (`eslint . --max-warnings=0`): **o'tdi** (`0` ogohlantirish, chiqish kodi `0`).
- `pnpm format:check` (`prettier --check .`): **o'tdi** (chiqish kodi `0`).
- `pnpm typecheck`: **o'tdi** (chiqish kodi `0`).
- `pnpm test`: **o'tdi** (`@agentlounge/desktop`: `44 passed | 1 skipped (45)` fayl, `326 passed | 2 skipped (328)` test; boshqa paketlar ham yashil, chiqish kodi `0`).
- `pnpm build`: **o'tdi** (chiqish kodi `0`).

## Nima qilinmadi

- `apps/desktop/src/**`, `packages/*/src`, va `docs/STATUS.md` fayllariga tegilmadi.
- Haqiqiy `claude` CLI ishga tushiradigan `real.test.ts` va E2E/skrinshot testlari ishga tushirilmadi.
