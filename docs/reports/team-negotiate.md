# team-negotiate: ishchilar o'zaro ishni bo'lishadi

## Mavjud mexanizm (qisqa)

- **Chat rejimlari**: `chat.send` `mode: 'chat'` (hammaga yoki bitta ishchiga) va `mode: 'command'` (faqat koordinatorga, bo'sh reja qoralamasi ochadi; reja tasdiqlanmaguncha hech kim vazifa ola olmaydi).
- **Nudge**: xabar saqlangach manager ishchi terminaliga bir qator yozadi (`nudgeLine` / `teamUpdateLine`). Ishchi band, yozilayotgan yoki muzlatilgan (Stop) bo'lsa kutadi; ikki nudge orasida `nudgeMinMs`.
- **Jamoa MCP vositalari**: `team_read`, `team_post`, `team_task_claim`, `team_task_done`, koordinator uchun `team_task_create`. Yangisi: `team_claim_topic`.
- **allocate/claim**: `allocate` faqat reja tasdiqlanganda (`approve`) vazifalarni ishchilarga beradi; `claim` bazada atomik. Cheklovlar: 40 agent xabari, savol chuqurligi 4, takror va ping-pong aniqlanadi.

## Yangi "bo'lishish" protokoli

Foydalanuvchi hammaga umumiy xabar yuborganda (`to: all`, command emas) va 2+ ishchi ishlab turgan bo'lsa protokol boshlanadi. Koordinatordan boshqa ishchilar 2+ bo'lsa faqat ular qatnashadi.

1. `team_read` javobiga "WORK SPLIT" bloki qo'shiladi: kim nimani olgan, qaysi til, nima qilish kerak (chat o'qiladi).
2. Ishchi `team_claim_topic` bilan bitta qismni oladi. Server o'zi chatga "Men buni olaman: X" (uz/en/ru, sozlamadagi til) deb yozadi.
3. **Kim oldi, o'sha oladi**: server so'rovlarni birma-bir qayta ishlaydi, shuning uchun bir mavzuni ikki kishi ola olmaydi. Teng vaqtdagi poyga ham shu tartib bilan hal bo'ladi (kichik id qoidasi kerak emas: tartib serverda aniq).
4. Olingan mavzuga o'xshash (so'zlari bir xil yoki biri ikkinchisini o'z ichiga olgan) mavzu rad etiladi; rad etilgan ishchi boshqasini tanlaydi yoki yordam taklif qiladi.
5. Hamma olganda chatga bitta "Ish bo'lindi: ..." tizim qatori chiqadi (kim nimani oldi ro'yxati, mavjud chat oqimida).
6. **Cheklovlar**: har ishchi bo'lishishni ko'pi bilan 2 marta ko'radi (`TOPIC_LIMITS.rounds`), mavzusiz ishchi ko'pi bilan 2 marta nudge qilinadi (`TOPIC_LIMITS.nudges`), keyin "gap tugadi, ishni boshla". Mavjud xabar/chuqurlik/loop cheklovlari ham amal qiladi.
7. Bitta ishchi bo'lsa, bitta ishchiga yoki command yuborilsa, protokol yoqilmaydi; `team_claim_topic` "no work split" deb rad etadi.

## O'zgargan fayllar

- `apps/desktop/src/main/agents/teamTopics.ts` (yangi): qoidalar (sof kod).
- `apps/desktop/src/main/agents/team.ts`: `claimTopic`, `fromUser` da boshlash/tugatish, `read` da blok, system prompt, HTTP yo'li `topic_claim`, `TEAM_TOOLS`.
- `apps/desktop/src/main/agents/manager.ts`: uchta hook (`liveWorkers`, `locale`, `nudge`).
- `apps/desktop/resources/team-mcp.cjs`: `team_claim_topic` vositasi.
- Testlar: `test/team-negotiate.test.ts` (yangi, 8 ta), `chat.test.ts`, `main-team-chat.test.ts`, `main-team-server.test.ts` (vosita ro'yxati yangilandi).
- `packages/shared`, renderer, world, tokens, styles, STATUS.md ga tegilmadi. Chatdagi matnlar main'dan keladi (i18n kalitisiz), shuning uchun renderer o'zgarmadi.

## Natijalar

`pnpm install --frozen-lockfile && pnpm lint && pnpm format:check && pnpm typecheck && pnpm test && pnpm build`: hammasi o'tdi; desktop testlari 580 o'tdi, 2 o'tkazib yuborildi (avvaldan, haqiqiy `claude` talab qiladi).
Yangi testlar (soxta PTY + haqiqiy MCP skripti, `vi.waitFor`): 3 ishchi turli qismni oladi; takror mavzu rad etiladi; nudge va raund limiti; 1 ishchida protokol yo'q; bitta ishchiga xabar protokolni tugatadi.

## Sinalmadi

Haqiqiy `claude` bilan haqiqiy muhokama (limitni sarflaydi, ruxsat yo'q). Modelning promptga amal qilishi faqat shunda ko'rinadi.

### AppImage'da qo'lda sinash

1. 3 ishchi qo'shing (koordinatorsiz, masalan hammasi `dev`), hammasi bo'sh turganda.
2. Jamoa chatiga hammaga umumiy buyruq yozing (command tugmasisiz): "Bu loyihada login sahifasi, ma'lumotlar bazasi va testlarni qiling".
3. Kutiladi: har ishchi chatni o'qiydi, chatda 3 ta "Men buni olaman: ..." paydo bo'ladi (turli mavzu), keyin "Ish bo'lindi:" ro'yxati, so'ng har kim o'z qismini boshlaydi.
4. Ikki ishchi bir mavzuni olmoqchi bo'lsa ikkinchisi serverdan rad javobini oladi va boshqasini tanlaydi. Cheksiz suhbat bo'lmasligi kerak (har ishchida 2 raund).
