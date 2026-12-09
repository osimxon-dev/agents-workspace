# Saqlash tizimi (`node:sqlite` va `<userData>`)

TeamHouse tashqi ma'lumotlar bazasi serverisiz (Postgres/Redis yo'q) ishlaydi. Barcha holat Node.js 24 (Electron 45 ichidagi) tarkibidagi o'rnatilgan `node:sqlite` (`DatabaseSync`) orqali sinxron tarzda saqlanadi (`apps/desktop/src/main/store.ts`).

## `<userData>` papkasi tuzilishi

Linux'da standart manzil: `~/.config/@teamhouse/desktop/` (test va smoke sinovlarida `TEAMHOUSE_USER_DATA` bilan almashtiriladi).

| Yo'l                              | Vazifasi                                                                                                     |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `teamhouse.db` (+ `-wal`, `-shm`) | SQLite bazasi (`PRAGMA journal_mode = WAL`)                                                                  |
| `logs/teamhouse.log` (+ `.1`)     | Qisqa JSON qatorli xato va diagnostika jurnali                                                               |
| `sessions/<uuid>/`                | Vaqtinchalik sessiya fayllari (`hook-header.txt`, `settings.json`, `mcp.json`), ishchi tugaganda o'chiriladi |
| `sessions/changes/<session-id>/`  | `ChangeTracker` saqlagan fayllarning tahrirdan oldingi nusxalari (5 MB gacha)                                |

## SQLite jadvallari (`SqliteStore`)

Yozuvlar sinxron va har hodisa paytida (masalan, `spawn` da, yopilishda emas) yoziladi, shuning uchun ilova kutilmaganda to'xtasa ham ma'lumot yo'qolmaydi.

| Jadval         | Saqlanadigan ma'lumot                                                                                                                                                                                                                                         |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sessions`     | Ishchilar: `id` (Claude sessiya UUID), `name`, `role`, `project_path`, `sprite_key`, `is_coordinator`, `started_at`, `active` (`1` = ro'yxatda ko'rinadi, `0` = chiqib ketgan/o'chirilgan, lekin `agent.resume` uchun qator qoladi), `ended_at`, `end_reason` |
| `projects`     | Foydalanilgan loyiha papkalari: `path` (PK, `realpath`), `name`, `last_used_at`                                                                                                                                                                               |
| `settings`     | Kalit-qiymat sozlamalari: `locale` (`uz`/`en`/`ru`), `skipPermissions` (har doim `false` qoladi), `permissionMode` (`default`/`acceptEdits`/`plan`; noto'g'ri qiymatlar `default` ga qaytadi)                                                                 |
| `messages`     | Guruh chati xabarlari: `n` (autoincrement), `id`, `from_id`, `to_id`, `text`, `at`, `kind` (`command` yoki `NULL`), `depth`                                                                                                                                   |
| `read_cursors` | Har bir ishchi uchun oxirgi o'qilgan xabar tartib raqami (`session_id`, `n`)                                                                                                                                                                                  |
| `plans`        | Rejalar: `id`, `status` (`draft`/`proposed`/`approved`/`done`/`stopped`/`cancelled`), `created_at`                                                                                                                                                            |
| `tasks`        | Reja vazifalari: `id`, `plan_id`, `pos`, `key`, `title`, `brief`, `acceptance`, `depends` (JSON), `assignee`, `status`, `result`, `attempts`                                                                                                                  |
| `changes`      | Ishchilar o'zgartirgan fayllar: `(session_id, path)` PK, `existed`, `snapshot` (nusxa yo'li), `after_hash` (sha256), `first_at`, `last_at`                                                                                                                    |

## Jurnal (`apps/desktop/src/main/log.ts`)

- Format: har qator JSON (`{ ts, level, area, msg }`), fayl huquqi `0600`.
- Aylanish (rotation): fayl hajmi 1 MB (`1_000_000` bayt) dan oshsa `teamhouse.log.1` ga ko'chiriladi.
- Qator uzunligi: `msg` 400 belgigacha kesiladi.
- Nima yoziladi: ilova starti, eski profil ko'chirish natijasi, IPC va jamoa xatolari, limit/tsikl/stop hodisalari, doctor muvaffaqiyatsizliklari, `uncaughtException`/`unhandledRejection`.
- **Nima yozilmaydi:** chat matni, loyiha fayllari mazmuni, terminal chiqishi, muhit o'zgaruvchilari.

## Qayta ochish va tiklash qoidasi

- Ilova normal yopilganda (`dispose`) yoki qulaganda ishlab turgan ishchilar bazada `active = 1` bo'lib qoladi. Keyingi ochilishda `agents.snapshot` ularni `status: 'exited'` bilan qaytaradi.
- Ish paytida `agent.kill`, terminal yopilishi yoki `SessionEnd` bo'lsa `deactivate()` `active = 0` qo'yadi; qator o'chmaydi (`agent.resume` ishlashi uchun), lekin ro'yxatdan chiqadi.
- `agent.resume` esa `~/.claude/projects/*/<sessionId>.jsonl` transkript fayli mavjud bo'lgandagina ishlaydi.

## Eski "AgentLounge" va "Olam" profilini ko'chirish (`src/main/legacy.ts`)

"Olam" → "AgentLounge" → "TeamHouse" nomlari almashganda foydalanuvchi ma'lumotlari yo'qolmasligi uchun:

- `migrateProfile(appData, userData)` (ichida `migrateUserData()`) `ready` dan oldin ishlaydi: agar `<userData>/teamhouse.db` hali yo'q bo'lsa va `<appData>/@agentlounge/desktop` (yoki `@olam/desktop`, `Olam`) papkasi mavjud bo'lsa, profil nusxalanadi (`Singleton*` va `lockfile` dan tashqari). Eski papka o'zgartirilmaydi, uning ichidagi fayllar ham o'chirilmaydi. Belgi "papka yo'q" emas, "yangi baza yo'q": Electron `userData` papkasini kod ishga tushishidan oldin yaratib qo'yadi.
- Nusxadan keyin `agentlounge.db` (yoki `olam.db`, +`-wal`, `-shm`) → `teamhouse.db`, `logs/agentlounge.log` → `logs/teamhouse.log` nomiga yangi papkada o'tkaziladi.
- Renderer `src/renderer/legacy/legacy.ts` `localStorage` dagi `agentlounge.*` (va `olam.*`) kalitlarini `teamhouse.*` ga ko'chiradi.
- `applyLegacyEnv` bir versiya davomida `AGENTLOUNGE_*` va `OLAM_*` o'zgaruvchilarini `TEAMHOUSE_*` bo'lmaganda qabul qiladi.
