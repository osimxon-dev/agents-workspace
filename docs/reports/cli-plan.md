# CLI rejasi: `npx agentlounge` (G bandi, 1-bosqich)

Sana: 2026-12-09. Branch: `agent/cli`, asos: `origin/main` @ `313097e` (`git merge origin/main` → `Already up to date.`).
Bu hujjat **faqat reja**. Kod yozilmagan, hech narsa nashr qilinmagan. Egasi tasdiqlamaguncha 2-bosqich boshlanmaydi.

O'qilgan: `AGENTS.md`, `docs/STATUS.md` (G bandi), `docs/CONTRACT.md`, `apps/desktop/src/main/index.ts`, `agents/manager.ts`, `agents/hooks.ts`, `docs/roadmap/next/06-keyinroq.md`.

## 0. Hozirgi holat (kodda ko'rilgan)

- Ishchilar (`claude` PTY jarayonlari) `AgentManager` ichida, asosiy jarayonda. Ro'yxat: `list()`; yangi ishchi: `spawn({projectPath, name})`; xabar: `sendChat(text, to)`; ruxsat javobi: `answerPermission(requestId, allow)`.
- Saqlash: `node:sqlite` (`<userData>/agentlounge.db`), faqat asosiy jarayon ochadi.
- Hook server (`hooks.ts`): `127.0.0.1`, tasodifiy port, 24 bayt tasodifiy token (`timingSafeEqual`), `Host` tekshiruvi (DNS-rebinding), 1 MB chegara. Bu server **ishchilar uchun**: token har sessiya papkasidagi `hook-header.txt` (0600) da turadi, ya'ni ishchi jarayon uni o'qiy oladi.
- Bitta nusxa qulfi (`requestSingleInstanceLock`) yo'q. Ilova ishlayotganini bilish usuli yo'q.
- `docs/roadmap/next/06-keyinroq.md` da eski reja: `packages/core` ajratish + WebSocket ko'prigi. Quyida bu **kerak emasligi** asoslanadi.

## 1. Tanlov: ilova bilan gaplashish yoki bazani o'zi ochish

### Yo'l A: CLI ishlayotgan ilova bilan gaplashadi (lokal HTTP, token bilan)

Ilova ishga tushganda `127.0.0.1` da kichik boshqaruv serveri ochadi (hook serverga o'xshash, lekin **alohida server va alohida token**). Port va token `<userData>/cli.json` (0600, papka 0700) ga yoziladi, ilova yopilganda o'chiriladi. CLI shu faylni o'qiydi va so'rov yuboradi.

Ustunligi:

- Ishchilar va PTY faqat ilovada bor: `add` va `send` boshqa yo'l bilan mumkin emas.
- Bitta haqiqat manbai: UI va CLI bir xil ro'yxatni ko'radi, ilova `agent.added` hodisasini chiqaradi, ofisda yangi personaj paydo bo'ladi.
- Bazaga ikkinchi yozuvchi yo'q, sxema o'zgarsa CLI buzilmaydi (kontrakt: HTTP JSON).
- Nol bog'liqlik: Node'ning `http`/`fetch` (Node ≥22.18 allaqachon `engines` da).

Xavfi:

- Yangi hujum yuzasi (lokal port). Kamaytirish: faqat `127.0.0.1`, token, `Host` va `Origin` tekshiruvi, CORS yo'q, kichik chegaralar (§4).
- Token faylini shu foydalanuvchining istalgan jarayoni (shu jumladan ishchi `claude`) o'qiy oladi. Shuning uchun API **ruxsat bera olmaydi** va hech qanday maxfiy narsa qaytarmaydi (§4).
- Eskirgan `cli.json` (ilova qulagan): CLI `pid` va ulanishni tekshiradi, o'lik bo'lsa "ilova ishlamayapti" deydi.
- Ilova ishlamasa hech narsa qilib bo'lmaydi (`list` ham). Bu ataylab: `open` shu holat uchun.

### Yo'l B: CLI `agentlounge.db` ni o'zi ochadi

Ustunligi: ilova ishlamasa ham saqlangan ishchilarni ko'rsatadi; server kerak emas.

Xavfi:

- `add` va `send` ishlamaydi: ishchi jarayon (PTY) ilova ichida. Faqat o'qish uchun yaraydi, vazifaning yarmi bajarilmaydi.
- Sxemaga qattiq bog'liq (CLI va ilova versiyalari mos kelmasligi mumkin), `node:sqlite` hali "experimental" (ogohlantirish chiqaradi).
- Ilova bilan bir vaqtda yozish: WAL bo'lsa ham qulf xatolari va yarim yozilgan holat xavfi. Yozish rad etilgani ma'qul, shunda CLI deyarli foydasiz.
- Bazani o'qish ruxsat modelini aylanib o'tadi (diskdagi hamma narsa ochiladi).

### Tavsiya: **Yo'l A**

`list`, `add`, `send`, `status` ilovasiz mumkin emas, B esa ularning yarmini bera olmaydi. A da yangi narsa bitta kichik fayl (`control.ts`) va u mavjud `AgentManager` metodlarini chaqiradi, boshqa joyga tegmaydi. Eski rejadagi `packages/core` ajratish va WebSocket ko'prigi kerak emas: so'rov-javob HTTP yetadi.
Keyingi versiyada, kerak bo'lsa, `list --offline` (faqat o'qish, B) qo'shish mumkin. Hozir qilinmaydi.

## 2. Buyruqlar (1-versiya)

Umumiy: `--json` (list, status), `--help`, `--version`. Chiqish kodlari: `0` muvaffaqiyat, `1` boshqa xato, `2` noto'g'ri argument (papka yo'q ham shu), `3` ilova ishlamayapti, `4` ishchi topilmadi yoki aniq emas, `5` ilova rad etdi (masalan, ishchilar chegarasi). Xato matni stderr ga, natija stdout ga. CLI matnlari inglizcha.

### `agentlounge list`

```
ID        NAME      ROLE         STATUS    FOLDER
3f9a1c2e  Mira      coordinator  working   ~/projects/shop
b71d04aa  Agent 2   worker       idle      ~/projects/shop
c0e55b19  Agent 3   worker       exited    ~/projects/blog
3 workers (2 running)
```

Papka yo'li uy papkasi `~` bilan qisqartiriladi (faqat ko'rsatishda). Bo'sh bo'lsa: `No workers. Add one: agentlounge add <folder>`.

### `agentlounge add <papka> [--name <nom>]`

```
$ agentlounge add ~/projects/api --name Dilnoza
Added Dilnoza (9d2e7b40) in /home/user/projects/api
```

Papka CLI tomonda `path.resolve` qilinadi, mavjudligini ilova tekshiradi (`resolveFolder`). Papka yo'q: `error: project folder not found: api` (kod 2). Ishchilar chegarasi: `error: at most 4 workers can run at once. Stop one first.` (kod 5).

### `agentlounge send <ishchi> "<matn>"`

`<ishchi>`: to'liq id, id boshi (kamida 4 belgi) yoki aniq nom (katta-kichik harf farqsiz). Bir nechta mos kelsa, ro'yxat chiqarib to'xtaydi.

```
$ agentlounge send Dilnoza "run the tests and tell me what fails"
Sent to Dilnoza (9d2e7b40).

$ agentlounge send Agent "hi"
error: "Agent" matches 3 workers: b71d04aa (Agent 2), c0e55b19 (Agent 3), ...
```

`send` jamoa chati orqali ishchiga oddiy xabar yuboradi (`sendChat(text, id, 'chat')`); `mode: command` (reja ochish) **ochilmaydi**, u ilovada tasdiq talab qiladi. Matn ≤ 8000 belgi, bo'sh bo'lmasligi kerak. Xabar chat tarixida "CLI dan" belgisi bilan ko'rinadi (§4). 2-bosqichda tekshiriladi: chat xabari to'xtagan (`exited`) ishchiga qanday yetkaziladi; kerak bo'lsa `send` shunday ishchiga xato beradi.

### `agentlounge status`

```
AgentLounge 0.1.0 (pid 48213), up 2h 14m
Workers: 3 total, 2 running (1 working, 1 idle)
Waiting for your answer in the app: 1 permission request
```

Ruxsat so'rovlari faqat **soni** ko'rsatiladi, mazmuni va javobi yo'q. Ilova ishlamasa: `AgentLounge is not running. Start it: agentlounge open` (kod 3).

### `agentlounge open`

Ilova ishlayotgan bo'lsa, oynani oldinga chiqaradi (`POST /v1/focus`). Ishlamasa, ilovani ajratilgan jarayon sifatida ishga tushiradi. Ilova ikkilik fayli topilishi tartibi: (1) `AGENTLOUNGE_APP` muhit o'zgaruvchisi; (2) standart joylar (Linux: `/opt/AgentLounge/agentlounge`, `~/Applications/AgentLounge*.AppImage`; macOS: `/Applications/AgentLounge.app`; Windows: `%LOCALAPPDATA%\Programs\AgentLounge\AgentLounge.exe`). Topilmasa: `error: AgentLounge app not found. Install it (docs/install.md) or set AGENTLOUNGE_APP.` (kod 1).

```
$ agentlounge open
Started AgentLounge (pid 48213).
```

**Muhim cheklov (halollik):** `npx agentlounge` paketi ilovaning o'zini (≈100 MB AppImage) o'z ichiga olmaydi; u faqat boshqaruv pulti. Ilovani alohida o'rnatish kerak (`docs/install.md`). Windows va macOS yo'llari sinalmaydi (E3 dan keyin).

## 3. Qaysi fayllar o'zgaradi

| Fayl                                                       | O'zgarish                                                                                                                                                   | Egasi                 |
| ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| `apps/desktop/src/main/control.ts` (yangi)                 | Boshqaruv serveri: `GET /v1/status`, `GET /v1/agents`, `POST /v1/agents`, `POST /v1/agents/:id/send`, `POST /v1/focus`; `cli.json` yozish/o'chirish         | Runtime               |
| `apps/desktop/src/main/index.ts`                           | `m.start()` dan keyin serverni yoqish, `before-quit` da yopish va `cli.json` o'chirish, `requestSingleInstanceLock` (ikkinchi nusxa `cli.json` ni buzmasin) | Runtime               |
| `apps/desktop/src/main/agents/manager.ts`                  | Faqat agar kerak bo'lsa: ruxsat kutayotganlar sonini beruvchi kichik getter (hozir `pendingPermissionEvents()` bor, uzunligi yetadi: o'zgarmasligi mumkin)  | Runtime               |
| `apps/desktop/test/control.test.ts` (yangi)                | Server testlari (soxta `AgentManager`)                                                                                                                      | Runtime               |
| `apps/cli/` (yangi paket: `package.json`, `src/`, `test/`) | CLI: `src/cli.ts` (kirish), `src/client.ts` (HTTP + `cli.json`), `src/commands/*.ts`, `src/resolve.ts` (ishchi nomi)                                        | Runtime (yangi papka) |
| `pnpm-workspace.yaml`                                      | O'zgarmaydi (`apps/*` allaqachon bor)                                                                                                                       | -                     |
| `LICENSES.md`                                              | "CLI: yangi bog'liqlik yo'q" qatori (§3.1)                                                                                                                  | Runtime               |
| `docs/guide/cli.md`, `docs/guide/cli.uz.md` (yangi)        | Foydalanish hujjati, ingliz va o'zbek                                                                                                                       | Runtime               |
| `docs/reports/cli.md` (yangi)                              | Yakuniy hisobot                                                                                                                                             | Runtime               |

`README.md`, `docs/install.md`, `.github/workflows`, `apps/desktop/package.json` Release egasiniki: tegmayman, kerak bo'lsa `docs/contract-requests/runtime-cli.md` yozaman (README ga CLI bo'limi; CI ga `npm pack --dry-run` qadami). `packages/shared` o'zgarmaydi: HTTP sxemalari CLI va `control.ts` da zod bilan; agar umumiy sxema kerak bo'lsa, so'rov yozaman. `docs/STATUS.md`, renderer, `packages/world`, `packages/tokens` ga tegilmaydi.

### 3.1. Yangi paket va litsenziya

**Yangi tashqi bog'liqlik kerak emas.** Argumentlar `node:util` `parseArgs` bilan, so'rovlar global `fetch` bilan, jadval chiqarish qo'lda. Sabablari: kichik hajm (`npx` tez yuklaydi), litsenziya/ta'minot zanjiri xavfi yo'q, `commander`/`chalk` kabilar bu 5 buyruq uchun ortiqcha. Dev bog'liqliklar workspace'dagilar (`typescript`, `vitest`, `@types/node`), ular allaqachon tasdiqlangan.
Yangi paket `apps/cli`: nomi `agentlounge` (npm'da), litsenziya MIT (repo bilan bir xil). `LICENSES.md` ga qator: "`apps/cli` (`agentlounge` paketi): bog'liqliksiz, faqat Node ichki modullari; MIT."
**Xavf:** `agentlounge` nomi npm'da band bo'lishi mumkin. Tekshiruv `npm view agentlounge` (faqat o'qish) 2-bosqichda qilinadi; band bo'lsa `@osimxon-dev/agentlounge` kabi scope tavsiya qilaman va egasidan so'rayman. Nashr qilinmaydi.

Build: `tsc` bilan `dist/` ga (`noEmit: false` faqat shu paketda), `bin: { "agentlounge": "dist/cli.js" }`, birinchi qatorda `#!/usr/bin/env node`. `files: ["dist", "README.md", "LICENSE"]`. `engines.node: ">=22.18"`. Paket `private: true` **bo'lmaydi** (nashrga tayyor), lekin 2-bosqichda `npm publish` ishlatilmaydi.

## 4. Xavfsizlik

**Tashqi jarayon ishchilarga ruxsat bera oladimi? Yo'q.** Boshqaruv API'sida ruxsat qarori uchun endpoint **yo'q** (`answerPermission` ga ulanmaydi), ruxsat so'rovining mazmuni ham qaytmaydi, faqat soni. Ruxsat faqat ilova oynasida. Bu testda ham tekshiriladi: ma'lum yo'llardan boshqasi `404`; "permission", "approve", "allow" nomli yo'l yo'q.

Token:

- Hook tokenidan **alohida**, `randomBytes(24)`, har ilova ishga tushganda yangi. Hook tokeni ishchi papkalarida turadi (ishchi o'qiy oladi), shuning uchun u boshqaruvga yaramasligi kerak.
- `<userData>/cli.json`: `{ "port", "token", "pid", "version" }`, fayl 0600. Yozish atomik (vaqtinchalik fayl + `rename`). Ilova yopilganda va `uncaughtException` da o'chiriladi; CLI eskirgan faylni `pid` bo'yicha aniqlaydi.
- Token buyruq qatorida, URL'da yoki muhit o'zgaruvchisida **yuborilmaydi** (`ps`/jurnalda ko'rinmasin): faqat `Authorization: Bearer` sarlavhasi. CLI uni faqat fayldan o'qiydi.
- Windows'da 0600 ma'noga ega emas (fayl foydalanuvchi profilida turadi); `docs/guide/cli.md` da ochiq yoziladi.
- `AGENTLOUNGE_USER_DATA` bo'lsa CLI ham shu papkadan o'qiydi (testlar va qo'lda sinov uchun, ilovaning o'zidagi o'zgaruvchi bilan bir xil).

Server:

- Faqat `127.0.0.1`, tasodifiy port, `Host: 127.0.0.1:<port>` tekshiruvi (DNS-rebinding), `Origin` sarlavhasi bor so'rov rad etiladi (brauzer sahifasi chaqira olmasin), CORS sarlavhalari yo'q, `Content-Type: application/json` majburiy, tana ≤ 64 KB, `text` ≤ 8000, token `timingSafeEqual` bilan solishtiriladi.
- Xatoda token yoki so'rov tanasi qaytarilmaydi; javoblarda stack yo'q.
- `AGENTLOUNGE_NO_CLI=1` serverni butunlay o'chiradi. UI sozlamasi (yoqish/o'chirish) kerak bo'lsa, UI agentiga `docs/contract-requests/runtime-cli-toggle.md` bilan so'rayman.

Jurnal (`agentlounge.log`): har so'rov uchun bir qator: `control POST /v1/agents/:id/send 200`. **Yozilmaydi:** token, `Authorization`, xabar matni, papka yo'li. Faqat metod, shablon yo'l (id o'rniga `:id`), status kodi. `cli.json` mazmuni jurnalga tushmaydi. CLI o'zi hech narsani jurnalga yozmaydi va telemetriya yo'q.

**Qolgan xavf (aytib qo'yaman):** ishchi `claude` shu foydalanuvchi sifatida ishlaydi va `cli.json` ni o'qib, `add`/`send` ni chaqira olishi mumkin. Bu ruxsatni aylanib o'tmaydi (ruxsat so'rovlari baribir ilovada), lekin ishchi boshqa ishchiga xabar yuborishi (prompt-injection yo'li) yoki yangi ishchi qo'shishi mumkin. Kamaytirish: (1) `send` xabarlari chatda "CLI dan" deb belgilanadi, ishchining o'z chat qoidalari (40 xabar limiti) amal qiladi; (2) `add` mavjud chegaradan (`maxWorkers`) o'tmaydi; (3) `send` da tezlik chegarasi (daqiqada 30 so'rov); (4) `send` da `command` rejimi yo'q. Egasi shu xavfni qabul qilishini yoki `send`/`add` ni dastlab o'chirib qo'yishni (faqat `list`/`status`/`open`) tasdiqlashi kerak (§7).

## 5. Reliz

- `npm publish` **qilinmaydi**, teg qo'yilmaydi.
- 2-bosqichda faqat tayyorlash: `pnpm --filter agentlounge build`, so'ng `cd apps/cli && npm pack --dry-run` (fayllar ro'yxati va hajmi hisobotga: faqat `dist/`, `package.json`, `README.md`, `LICENSE`; test, `src`, `.env` yo'q). Mahalliy sinov uchun `npm pack` (haqiqiy `.tgz` yaratiladi, nashr emas), keyin `npx ./agentlounge-0.1.0.tgz status` vaqtinchalik papkada; tarball keyin o'chiriladi va commit qilinmaydi.
- Versiya `0.1.0`, ilova versiyasi bilan bog'lanmagan; `status` ikkala versiyani ko'rsatadi, mos kelmasa (`apiVersion` maydoni) tushunarli xato beradi.

## 6. Test rejasi

Vitest (workspace'dagi bilan bir xil). Hamma testlar vaqtinchalik papkada (`mkdtemp`), `AGENTLOUNGE_USER_DATA` shu papkaga; haqiqiy `~/.config`, `~/.claude` ga tegilmaydi (`HOME` ham sinovda almashtiriladi).

CLI (`apps/cli/test`), soxta HTTP server (`http.createServer`, port 0) bilan:

| Buyruq   | Holatlar                                                                                                                                                                                            |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| umumiy   | `cli.json` yo'q → "AgentLounge is not running", kod 3; eskirgan `cli.json` (pid o'lik) → kod 3; noto'g'ri token → 403 → tushunarli xato; noma'lum buyruq/flag → kod 2, yordam; `--help`/`--version` |
| `list`   | bo'sh ro'yxat; 3 ishchi jadvali (aniq chiqish); `--json`; server 500 → xato                                                                                                                         |
| `add`    | argument yo'q → kod 2; papka yo'q → kod 2; `--name` uzatiladi; ishchilar chegarasi → kod 5; nisbiy yo'l `resolve` qilinadi                                                                          |
| `send`   | ishchi topilmadi → kod 4; ikki ishchiga mos nom → kod 4 va ro'yxat; id boshi bilan topish; bo'sh matn → kod 2; 8000 dan uzun → kod 2; to'xtagan ishchi → xato                                       |
| `status` | to'g'ri chiqish; ruxsat kutayotganlar soni; ilova yo'q → kod 3                                                                                                                                      |
| `open`   | ilova ishlayotgan → `/v1/focus`; topilmadi → xato; `AGENTLOUNGE_APP` bilan: soxta bajariladigan fayl (vaqtinchalik papkada) ishga tushadi va ajratilgan jarayon bo'ladi                             |

Server (`apps/desktop/test/control.test.ts`), soxta `AgentManager`:

- tokensiz, noto'g'ri token, noto'g'ri `Host`, `Origin` bor, noto'g'ri `Content-Type`, 64 KB dan katta tana → mos 401/403/415/413;
- noma'lum yo'l va `permission`/`approve` yo'llari → 404 (ruxsatga yo'l yo'qligi isboti);
- `send` ning `command` rejimini uzata olmasligi (sxema `strict`);
- jurnalda token va xabar matni yo'qligi (yozilgan qatorlarni tekshirish);
- `cli.json` 0600 rejimi va ilova yopilganda o'chirilishi.

Butun tekshiruv: `pnpm install --frozen-lockfile && pnpm lint && pnpm format:check && pnpm typecheck && pnpm test && pnpm build`. Natijalar raqamlari bilan `docs/reports/cli.md` ga.

**Sinalmaydi (va sababi):**

- Haqiqiy `claude` bilan `add`/`send`: egasi limitini sarflaydi, ruxsatsiz ishga tushirilmaydi. `send` ning ishchiga haqiqiy yetib borishi (PTY ga yozilishi, `claude` javobi) faqat soxta manager bilan tekshiriladi.
- Haqiqiy Electron ilova bilan to'liq aylanish (ilova → `cli.json` → CLI → ofisda personaj): qo'lda sinov, egasi ruxsati va yangi AppImage kerak (B bosqichi bilan birga).
- `open` ning haqiqiy ilovani ishga tushirishi (faqat soxta bajariladigan fayl bilan).
- macOS va Windows (yo'llar, fayl ruxsatlari): E3 gacha.
- `npm publish` va `npx agentlounge` ni npm reestridan yuklash: nashr qilinmagani uchun.

## 7. Egasidan kerak bo'lgan qarorlar

1. **Yo'l A** (ilova bilan gaplashish) ma'qulmi? (Tavsiya: ha.)
2. `send` va `add` 1-versiyada yoqilsinmi (qolgan xavf: §4 oxiri), yoki dastlab faqat `list`/`status`/`open`? (Tavsiya: yoqilsin, §4 dagi 4 ta cheklov bilan, `AGENTLOUNGE_NO_CLI=1` o'chirgich bilan.)
3. Paket nomi: `agentlounge` (agar band bo'lmasa) yoki scope bilan.
4. `requestSingleInstanceLock` qo'shilishiga rozimisiz? Hozir ilovani ikki marta ochsa, ikkalasi bitta bazaga yozadi; CLI uchun bitta nusxa bo'lishi kerak. Bu `index.ts` dagi xulq o'zgarishi (ikkinchi ochilish mavjud oynani oldinga chiqaradi).

Tasdiqdan keyin 2-bosqich shu reja bo'yicha; rejadan chetga chiqish kerak bo'lsa avval so'rayman.
