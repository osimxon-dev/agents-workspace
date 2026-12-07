# Tashqi sessiyalar: terminaldagi `claude` ofisda mehmon bo'lib ko'rinadi

Branch: `agent/external-sessions`. Asos: `main` @ `3bfdba5` (`git fetch && git merge origin/main`: "Already up to date"). Sana: 2026-12-07.

## Natija

Terminalda ochilgan `claude` sessiyasi ofisda "tashqi" mehmon bo'lib chiqadi:

- personaj shaffof (50%) chiziladi, stolining burchagida to'q sariq "↗" belgisi bor;
- nomi ostida to'q sariq rangda "tashqi" so'zi turadi;
- jamoa ro'yxatida ham "↗ tashqi" belgisi bilan ko'rinadi.

Bosilganda faqat ma'lumot oynasi ochiladi: nomi, papka, oxirgi faollik va izoh. Boshqarish tugmasi yo'q.

Renderer'ga faqat 4 maydon o'tadi: `id`, `name`, `projectPath`, `lastActiveAt`. Suhbat matni, asbob natijasi va sarlavha o'tmaydi. Bu unit testlar va haqiqiy Electron ilovasidagi e2e test bilan tekshirildi.

## 2-qadam: mavjud `.jsonl` o'qish nima qaytaradi va nima uchun ko'rinmasdi

`main`da `.jsonl` faqat ikki joyda ishlatiladi. Ikkalasi ham sessiyalar ro'yxatini tuzmaydi va renderer'ga hech narsa yubormaydi:

1. `apps/desktop/src/main/agents/manager.ts`, `claudeTranscriptExists(sessionId)`. Faqat `true`/`false` qaytaradi: `~/.claude/projects/*/<id>.jsonl` bormi? Uni faqat `agent.resume` chaqiradi: transkript bo'lmasa, `no_transcript` xatosi qaytadi.
2. `apps/desktop/src/main/reopenSmoke.ts`. Haqiqiy `claude` bilan qayta ochish smoke testining yordamchisi. Faqat `AGENTLOUNGE_REOPEN_SMOKE` muhitida ishlaydi.

Demak tashqi sessiyani ko'rsatadigan kod umuman yo'q edi: skaner yo'q, IPC hodisasi yo'q, renderer qismi yo'q. Bu PR uchalasini qo'shadi.

## Nima qilindi

### Kontrakt (`packages/shared/src/agents.ts`)

- `guestSession`: `z.strictObject({ id: uuid, name, projectPath, lastActiveAt })`. "Strict" bo'lgani uchun ortiqcha maydon (masalan `text`, `title`) sxemadan o'tmaydi.
- Yangi hodisa `guests.updated { guests: GuestSession[] }`. Har safar to'liq ro'yxat yuboriladi, bo'sh ro'yxat "mehmon yo'q" degani. Hodisa manager'ning `seq` hisoblagichi bilan yasaladi (`manager.guestsEvent`), shuning uchun renderer'da `seq` uzilishi bo'lmaydi.
- Yangi buyruq qo'shilmadi: mehmonni boshqaradigan IPC yo'q.
- `fixtures/agents-demo.json` ga namuna hodisa qo'shildi (shartnoma testi har hodisa turini talab qiladi).

### Main (`apps/desktop/src/main/external/`)

- **`scan.ts`, `scanExternalSessions({ root, now, isOwn, activeMs?, max?, cwdCache? })`.** Holatsiz: hamma kirish parametr orqali keladi, faqat o'qiydi.
  - `root` ichidagi birinchi darajali papkalardan `<uuid>.jsonl` nomli oddiy fayllarni oladi. Qolganlari o'tkazib yuboriladi: `agent-*.jsonl`, papka yoki symlink (`lstat`), ildizdagi boshqa fayllar.
  - Faol deb `now - mtime <= activeMs` bo'lgan fayllar olinadi (standart **10 daqiqa**). Ro'yxat eng yangisidan boshlab tartiblanadi, ko'pi bilan **8 ta**.
  - `isOwn(id)` bo'yicha AgentLounge'ning o'z sessiyalari fayl ochilmasdan oldin chiqarib tashlanadi.
  - Loyiha yo'li sifatida transkriptdagi yuqori darajadagi `cwd` olinadi. Uni qidirish uchun fayl boshidan, topilmasa oxiridan **64 KB** gacha o'qiladi.
  - `cwd` faqat shunday bo'lsa qabul qilinadi: satr, absolyut yo'l, ≤4096 belgi, boshqaruv belgisiz.
  - `cwd` topilmasa, Claude'ning kodlangan papka nomi qanday bo'lsa shunday ko'rsatiladi (masalan `-home-demo-site`). Yo'l taxmin qilinmaydi.
  - `name` = `basename(projectPath)`.
  - Har bir fayl alohida `try/catch` ichida o'qiladi. Buzilgan satr o'tkazib yuboriladi, o'qib bo'lmaydigan fayl papka nomi bilan ko'rsatiladi. Papka yo'q bo'lsa natija `[]`.
- **`claudeProjectsDir(env, home)`.** `~/.claude/projects` ni qaytaradi. `CLAUDE_CONFIG_DIR` absolyut yo'l bo'lsa, o'rniga `$CLAUDE_CONFIG_DIR/projects` olinadi.
- **`watch.ts`, `ExternalSessions`.**
  - Ishga tushganda bitta skan, keyin har **10 s** da bittadan.
  - Qo'shimcha: ildiz papkani rekursiv bo'lmagan `fs.watch` bilan kuzatadi. O'zgarish bo'lsa, **1 s** kutib bitta skan qiladi.
  - Papka hali yo'q bo'lsa, kuzatuvchini keyingi skanda qayta ulashga urinadi.
  - Ikki skan bir vaqtda ishlamaydi: skan paytida kelgan chaqiruvlar keyin bitta qo'shimcha skanga aylanadi.
  - Ro'yxat o'zgargandagina `onChange` chaqiriladi.
  - `cwd` keshi faqat joriy mehmonlarni saqlaydi.
  - `dispose()` taymer va kuzatuvchini to'xtatadi.
- **`manager.ts`.**
  - `owns(id)`: jonli ishchi, bazadagi istalgan sessiya (`active = 0`, ya'ni tugaganlari ham) yoki ishchi hook'i xabar qilgan boshqa `session_id` (taxallus).
  - Taxallus nima uchun kerak: ishchi o'z terminalida `/clear` qilsa, Claude yangi `session_id` bilan yangi transkript ochadi, hook'lar esa ishchining eski URL'iga keladi (ichida yangi `session_id`). Hook payload'idagi `session_id` URL'dagidan farq qilsa, u xotirada "o'zimizniki" deb belgilanadi. Aks holda o'sha ishchi ofisda yana bir marta mehmon bo'lib chiqardi.
  - `guestsEvent(guests)`: hodisani yasaydi.
  - Mehmonlar `list()`ga qo'shilmaydi. `list()` ni jamoa chati va `team-mcp` ham o'qiydi; mehmonlar unga tushsa, nomlari Claude'ga borib qolardi.
- **`index.ts`.** `ExternalSessions` ishga tushiriladi va `onChange` hamma oynalarga hodisa yuboradi. `did-finish-load` da snapshot'dan keyin joriy ro'yxat yuboriladi. `before-quit` da `dispose()` chaqiriladi. Haqiqiy `claude` ishlatadigan smoke rejimlarida (`AGENT_SMOKE`, `REOPEN/CHAT/TEAM_SMOKE`) mehmonlar o'chiq, chunki ular hodisalar sonini tekshiradi.

### Ofis (`packages/world/src/draw.ts`)

- `DrawOptions` ga `guests?: Set<id>` va `guestLabel?: string` qo'shildi.
- Mehmon chizilishi:
  - avval bo'sh stol to'liq ko'rinishda chiziladi;
  - keyin stol va personaj `globalAlpha = 0.5` bilan ustidan chiziladi. Natijada stol to'liq ko'rinadi, odam esa shaffof chiqadi;
  - eshikdan kirish va chiqishda ham shaffof.
- 9x9 to'q sariq "↗" belgi qorong'ilik qatlamidan keyin chiziladi, shuning uchun doim yorqin ko'rinadi.
- Ism `paper` rangida, uning ostida "tashqi" so'zi `orange` rangida (ishchilarda bu qatorda faoliyat ko'rsatiladi).
- Ranglar faqat ofisning 32 rangli palitrasidan olingan.
- Holat har doim `idle`. Terminal sessiyasidan hook kelmaydi, shuning uchun holat to'qib chiqarilmaydi.

### Renderer (`apps/desktop/src/renderer/`)

- `state/store.ts`: mehmonlar ishchilardan alohida saqlanadi (`guests()`, `guest(id)`). Snapshot ularni o'chirmaydi. Ishchi id'si bilan kelgan mehmon e'tiborsiz qoldiriladi.
- `office/office.ts`: mehmonlar ishchilardan keyin bo'sh stollarga o'tiradi (`guestAsSeat`: `role: 'guest'`, `status: 'idle'`).
- `agents/guests.ts` (yangi):
  - `guestRow`: ro'yxat qatori (nom, "N daqiqa oldin", "↗ tashqi");
  - `agoText`: "N daqiqa oldin" matni;
  - `clockText`: ilova tilida 24 soatlik vaqt.
- `agents/agentList.ts`: mehmon qatorlari ishchilardan keyin chiqadi. "N agent · M ishlayapti" xulosasi va oyna sarlavhasi mehmonlarni sanamaydi. Mehmon bo'lsa "agent yo'q" yozuvi yashiriladi.
- `panels/guest.ts` (yangi): ma'lumot oynasi. Unda faqat Turi, Nomi, Papka, Oxirgi faollik va izoh bor. Tugma bitta: yopish. Mehmon ketgan bo'lsa "Bu sessiya endi faol emas" yoziladi.
- `app/main.ts`:
  - ofisda yoki ro'yxatda mehmon bosilsa faqat `panels.openGuest(id)` ochiladi. `select()`, terminal va "To'xtatish" ga yo'l yo'q;
  - mehmon bor paytda "N daqiqa oldin" matni 30 s da bir yangilanadi.
- Tarjimalar: 12 ta yangi kalit (`guest.*`) uz/en/ru da.
- CSS:
  - `agents.css`: mehmon nomi xira, "tashqi" belgisi `--color-warning` (amber);
  - `panels.css`: `dl` jadval, uzun yo'l qatorga sig'adi.
- Demo ko'prikda bitta namuna mehmon bor (skrinshotlar uchun). `?guests=none` uni o'chiradi.

### Hujjatlar

- `docs/architecture/security.md`: "Tashqi (terminal) sessiyalar" bo'limi. Unda nima o'qiladi, nima renderer'ga boradi, nima tashqariga chiqmaydi va nima uchun boshqaruv yo'qligi yozilgan.
- `docs/architecture/ipc.md`: hodisalar jadvaliga `guests.updated` qatori qo'shildi (Prettier jadvalni qayta tekislagani uchun diff kattaroq).
- `docs/STATUS.md` ga tegilmadi.

## Testlar

Yangi: **19 ta unit test va 1 ta e2e test**. Hammasi vaqtinchalik papkada ishlaydi, haqiqiy `~/.claude` ga tegmaydi, `claude` ishga tushmaydi.

`apps/desktop/test/external-sessions.test.ts`, 16 ta test:

| Talab                         | Test                                                                                                                                                                                                                            |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Faol va eskini ajratish       | `mtime` 1, 9 va 11 daqiqa (`utimes`, `now` qat'iy). 10 daqiqalik oynada 2 ta qoladi, 15 daqiqalikda 3 ta. Eng yangisi birinchi, `max` ishlaydi                                                                                  |
| Dublikat filtri               | Haqiqiy `AgentManager` va SQLite bilan: jonli ishchi (`agent.spawn`, soxta pty), bazada tugagan ishchi (`active = 0`) va bitta terminal sessiyasi. Natijada faqat terminal sessiyasi qoladi                                     |
| `/clear` dan keyingi yangi id | Ishchiga `SessionStart` hook'i boshqa `session_id` bilan keladi (`source: clear`). Shundan keyin `owns(yangi id)` rost bo'ladi va skan o'sha transkriptni mehmon qilmaydi                                                       |
| Mazmun qaytmasligi            | Transkriptda `summary`, foydalanuvchi xabari va `tool_result` ichida maxfiy belgi bor. Natija kalitlari aniq 4 ta, `guestSession` dan o'tadi. Na natijada, na `guestsEvent` hodisasida maxfiy belgi bor. `manager.list()` bo'sh |
| Buzilgan `.jsonl`             | Bular sinaldi: JSON bo'lmagan satr, kesilgan satr, bo'sh fayl, ikkilik baytlar, `cwd` son yoki nisbiy yo'l, boshqaruv belgili `cwd`, massiv satr, 128 KB birinchi satr (`cwd` oxiridan topiladi). Hech biri xato tashlamaydi    |
| Buzilgan `.jsonl` (davomi)    | `<uuid>.jsonl` nomli papka, `agent-*.jsonl`, ildizdagi begona fayl o'tkazib yuboriladi                                                                                                                                          |
| O'qib bo'lmaydigan fayl       | `chmod 000` bilan: xato tashlanmaydi, papka nomi bilan ko'rsatiladi (root uchun ikkala natija ham qabul)                                                                                                                        |
| Papka yo'q                    | Natija `[]`                                                                                                                                                                                                                     |
| `cwd` keshi                   | Fayl bir marta ochiladi                                                                                                                                                                                                         |
| `cwdFromLines`                | Faqat yuqori darajadagi absolyut `cwd` olinadi                                                                                                                                                                                  |
| `claudeProjectsDir`           | `CLAUDE_CONFIG_DIR` faqat absolyut bo'lsa olinadi                                                                                                                                                                               |
| Yangilanish (soxta taymer)    | 9 999 ms da skan yo'q, 10 000 ms da bor. Ro'yxat o'zgarmasa hodisa yo'q. Oxirgi mehmon ketsa `[]` yuboriladi. `dispose` dan keyin 60 s da skan yo'q                                                                             |
| Papka o'zgarishi              | Uchta o'zgarish 1 s ichida bitta skanga aylanadi. Papka yo'q paytida kuzatuvchi keyingi skanda ulanadi                                                                                                                          |
| Bir vaqtda ikki skan yo'q     | Uch chaqiruv: bitta skan va keyin bitta qo'shimcha                                                                                                                                                                              |
| Boshidan oxirigacha (main)    | Vaqtinchalik papka, `ExternalSessions`, `guestsEvent`: hodisa kontraktdan o'tadi va maxfiy belgi yo'q                                                                                                                           |
| Renderer store                | Mehmonlar `list()`/`get()` da yo'q, snapshot ularni o'chirmaydi, yangi ro'yxat eskisining o'rnini oladi, `stale` yo'q                                                                                                           |
| Renderer matni                | "hozirgina", "3 daqiqa oldin", "3 min ago", "2 h ago", "3 мин назад", noto'g'ri sana uchun bo'sh satr, `HH:MM`                                                                                                                  |

Boshqa yangi testlar:

- `packages/shared/test/agents.test.ts`, +2 test: `guestSession` faqat 4 kalitni qabul qiladi (`text`, `title`, `agent-1` id va bo'sh nom rad etiladi); `guests.updated` hodisasi kontraktdan o'tadi, ortiqcha maydonli mehmon esa o'tmaydi.
- `packages/world/test/draw.test.ts`, +1 test: mehmonlar to'plami bo'lmasa shaffoflik ham, "tashqi" so'zi ham yo'q. To'plam bilan:
  - `GUEST_ALPHA` bilan chizilgan piksellar bor;
  - to'q sariq belgi to'liq (`alpha = 1`) chiziladi;
  - "tashqi" so'zi `orange` rangda, mehmon ismi `paper` rangda, ishchi ismi `white` rangda;
  - `hitTest` mehmon id'sini qaytaradi.
- `e2e/tests/guests.spec.ts`, 1 test. Haqiqiy yig'ilgan Electron ilovasi ishlatiladi, `HOME` vaqtinchalik papkaga yo'naltiriladi, soxta `claude` qo'yiladi. U yerdagi `~/.claude/projects/-home-demo-site/<uuid>.jsonl` fayli terminal sessiyasi o'rnida turadi. Test tekshiradi:
  - ro'yxatda "site" va "tashqi" chiqadi, xulosa "Agent yoʻq" bo'lib qoladi (mehmon sanalmaydi);
  - bosilganda ma'lumot oynasi ochiladi: sarlavha "site", ichida `/home/demo/site` va "Oxirgi faollik" bor, oynada bitta tugma (yopish), "To'xtatish" tugmasi yashirin;
  - sahifa olgan barcha hodisalar `addInitScript` bilan yozib olinadi. `guests.updated` dagi kalitlar aniq 4 ta. Na hodisalarda, na sahifa HTML'ida maxfiy belgi yo'q;
  - fayl `mtime` vaqti 20 daqiqa orqaga surilganda mehmon 20 s ichida ro'yxatdan chiqadi. Bu haqiqiy 10 s taymer bilan tekshirildi.

## Buyruqlar va natijalar

| Buyruq                               | Natija                                                                                                                                                                                  |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `git fetch && git merge origin/main` | `Already up to date.` (`3bfdba5`)                                                                                                                                                       |
| `pnpm install --frozen-lockfile`     | exit 0                                                                                                                                                                                  |
| `pnpm typecheck`                     | exit 0 (6 ta paket, `e2e` ham)                                                                                                                                                          |
| `pnpm test`                          | exit 0. worker 125/125, shared 87/87, tokens 5/5, world 59/59, desktop 232 o'tdi va 2 tasi o'tkazib yuborildi (`real.test.ts`, `AGENTLOUNGE_REAL=1` siz). Jami **508 o'tdi, 0 yiqildi** |
| `pnpm build`                         | exit 0                                                                                                                                                                                  |
| `pnpm lint`                          | exit 0 (`--max-warnings=0`)                                                                                                                                                             |
| `pnpm knip`                          | exit 0                                                                                                                                                                                  |
| `pnpm format:check`                  | exit 0                                                                                                                                                                                  |
| `pnpm e2e`                           | exit 0, **14/14** (yangi `guests.spec.ts` 12.2 s; Xvfb yo'q edi, oynalar ish stolida qisqa ochilib yopildi)                                                                             |

### Haqiqiy `~/.claude/projects` da faqat o'qib sinash

Fixturelardagi format taxminini tekshirish uchun `scanExternalSessions` haqiqiy papkada bir marta ishga tushirildi. Faqat o'qildi va faqat sonlar yozib olindi (yo'l va mazmun chiqarilmadi). Vaqtinchalik test fayli o'chirildi va commit qilinmadi.

- Ildiz darajasida 147 ta `.jsonl`.
- 10 daqiqalik oyna: 3 ta sessiya, uchalasida ham `cwd` topildi, skan 21 ms.
- 7 kunlik oyna: 125 ta sessiya, hammasida `cwd` topildi (0 ta zaxira), skan 122 ms.

Demak Claude transkriptlarida `cwd` haqiqatan yuqori darajadagi maydon va birinchi 64 KB ichida keladi.

## Skrinshotlar (`docs/reports/external-sessions-shots/`)

Skrinshotlar demo rejimda olindi: yig'ilgan renderer, headless Chrome, `?still`, `claude` ishlatilmadi. Faqat demo ma'lumot va koddan chizilgan grafika bor, uchinchi tomon rasmi yo'q.

- `external-1440-office.png`: 1440x900, ofis. Pastki chapdagi "site" mehmoni shaffof, "↗" belgisi va "tashqi" yozuvi bilan. Ro'yxatda "site · 2 daqiqa oldin · ↗ tashqi".
- `external-1440-info.png`: 1440x900, mehmon bosilgandagi ma'lumot oynasi (faqat yopish tugmasi).
- `external-375-office.png`: 375x800, ofis.
- `external-375-list.png`: 375x800, Chat ichidagi ro'yxat.
- `external-375-info.png`: 375x800, ma'lumot oynasi (to'liq ekran).

## Nima qilinmadi yoki sinalmadi

- **Haqiqiy terminal sessiyasi bilan qo'lda sinov qilinmadi.** Ya'ni terminalda `claude` ochib, ilovada mehmon chiqishini ko'z bilan tekshirish bo'lmadi. Sabab: `claude` ni ishga tushirish limit sarflaydi va bu vazifada taqiqlangan. O'rniga:
  - e2e testda transkript fayli bilan haqiqiy Electron ilovasi sinaldi;
  - haqiqiy `~/.claude/projects` ustida faqat o'qib skan qilindi (yuqorida).

  Egasi tekshirishi kerak: terminalda `claude` ochib bitta xabar yozing. 10 soniya ichida ofisda shaffof mehmon chiqishi kerak. Xabar yozilmaguncha transkript fayli bo'lmasligi mumkin.

- **macOS va Windows sinalmadi.** Yo'l kodlash, `fs.watch` va `isAbsolute` faqat Linux'da sinaldi.
- **Faollik faqat transkriptning yozilish vaqtidan olinadi.**
  - Terminalda ochiq, lekin 10 daqiqa yozilmagan sessiya ofisdan chiqib ketadi.
  - Yopilgan sessiya esa oxirgi yozuvdan keyin 10 daqiqagacha ko'rinib turadi.
  - Jarayon tirikligi tekshirilmaydi: bu `ps` ni o'qishni talab qiladi, u ham boshqa birovning jarayonlariga qarash bo'lardi.
- **`/clear` taxalluslari faqat xotirada saqlanadi.** Ilova qayta ochilsa, ishchi asl id bilan davom etadi. Lekin `/clear` dan keyingi eski transkript, agar oxirgi 10 daqiqada yozilgan bo'lsa, shu 10 daqiqa ichida mehmon bo'lib ko'rinishi mumkin. Bu haqiqiy `claude` bilan sinalmadi. `session_id` maydoni hook payload'ida borligi oldingi spike'larda yozib olingan (`runtime-open-questions.md`, `runtime-next.md` B7).
- **Mehmonlar 8 tadan ko'p bo'lsa, eskilari ko'rsatilmaydi.**
- **Mehmonni o'chirib qo'yadigan sozlama yo'q.** Vazifada so'ralmagan. Kerak bo'lsa, keyingi PR'da "⋯" menyusiga qo'shish mumkin.
- **Ofisdagi mehmon kanvasda tanlangan holatda belgilanmaydi.** Ma'lumot oynasi modal bo'lgani uchun bu kerak bo'lmadi.
- **`e2e/` papkasi egalik jadvalida yo'q.** Unga faqat bitta yangi fayl qo'shildi (`e2e/tests/guests.spec.ts`), mavjud yordamchi fayllarga tegilmadi.

## Boshqa agentlar uchun eslatma

- Runtime: `manager.ts` dagi `claudeTranscriptExists` (resume tekshiruvi) `CLAUDE_CONFIG_DIR` ni hisobga olmaydi, `scan.ts` esa oladi. Bu PR'da o'zgartirilmadi (vazifa doirasidan tashqari). Kerak bo'lsa, `claudeProjectsDir` ni u yerda ham ishlatish mumkin.
