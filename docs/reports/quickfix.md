# Quickfix (T1–T6): hisobot

Branch `agent/quickfix`, papka `~/Desktop/olam-agents/quickfix`, 2026-12-05. Asos: `main` @ `d7ab176` (`git fetch && git merge origin/main`: "Already up to date"). Shartnoma o'zgarishlari: [`docs/contract-requests/quickfix.md`](../contract-requests/quickfix.md). Nom (Olam) o'zgartirilmadi.

## Muhim topilma (egasi bilsin): ilovadagi terminal ranglari CSP tufayli ko'rinmaydi

T4 taxmini (`COLORTERM` yo'q, 16 ANSI rang yo'q) **qisman to'g'ri**, lekin asosiy sabab boshqa. Yig'ilgan ilovada (AppImage, `out/`) sahifa CSP'si `style-src 'self'`. xterm 6 ning DOM renderer'i esa har bir rangni ikki yo'l bilan beradi:

- inline `style` atributi orqali: `setAttribute("style", "color:#...")`;
- o'zi yaratadigan `<style>` elementlari orqali: palitra klasslari, shrift, kursor, belgilash.

CSP ikkalasini ham bloklaydi. Natijada terminal matni faqat `body` rangini (oq) oladi. Monospace shrift, `white-space: pre`, kursor va belgilash qoidalari ham ishlamaydi, shuning uchun Claude logotipi qiyshiq chiqadi.

**Dalillar** (ishlayotgan ilovada, CDP orqali, claude'siz):

- xterm yaratgan 3 ta `<style>` (105, 54 821, 267 belgi) ning `sheet` qiymati `null`, ya'ni qo'llanmagan.
- Sinov uchun `setAttribute('style','color: rgb(215, 119, 87)')` qilingan element `rgb(242, 242, 242)` (oq) bo'lib qoldi.
- Brauzer `securitypolicyviolation` hodisalarini berdi: `style-src-attr enforce`, `style-src-elem enforce`.
- xterm manbasida (`lib/xterm.js`): `_addStyle(e,t){e.setAttribute("style",...)}` va `createElement("style")`.

**Nega oldin sezilmagan:** `electron.vite.config.ts` dagi `olam-dev-csp` plagini **faqat `pnpm dev` da** `style-src` ga `'unsafe-inline'` qo'shadi. Dev rejimda terminal to'g'ri ko'rinadi, yig'ilgan ilovada esa yo'q.

**Yangilanish (2026-12-05):** egasi (a) variantni tanladi va u keyingi PR'da bajarildi. Yig'ilgan ilovada ranglar endi ko'rinadi, qarang [`terminal-csp.md`](terminal-csp.md).

**Bu PR CSP'ni o'zgartirmadi.** Bu xavfsizlik qarori, egasiniki (`style.css` boshida "No inline styles: the CSP forbids them" deb yozilgan). `git diff origin/main -- apps/desktop/src/renderer/index.html` da CSP qatori o'zgarmagan, faqat dialog belgilanishi o'zgargan.

**Variantlar** (CSP ikki joyda: `index.html` meta va dev uchun `olam-dev-csp`):

- **(a)** Ishlab chiqarishda `style-src 'self' 'unsafe-inline'`.
  - Afzalligi: bitta qator, dev bilan bir xil bo'ladi.
  - Xavfi past: `connect-src 'none'`, `img-src 'self' data:`, tashqi kontent yo'q, sessiya matni hech qachon HTML'ga aylanmaydi (xterm faqat matn chizadi).
  - Kamchiligi: himoyaning bir qatlami olinadi va `style.css` qoidasiga zid.
- **(b)** `@xterm/addon-webgl`: matn canvas'da chiziladi, CSP qattiq qoladi.
  - Kamchiligi: yangi bog'liqlik, lockfile o'zgaradi.
  - WebGL konteksti yo'qolsa DOM'ga qaytish (fallback) kerak; bu mashinada VA-API va Vulkan xatolari jurnalda bor.
  - xterm yadrosining kichik `<style>` lari (scrollbar va hokazo) baribir bloklanadi, buni tekshirish kerak.
- **Tavsiya: (a)**. Tez, dev bilan bir xil, real xavf past. Qattiq CSP muhim bo'lsa, (b) alohida PR'da, fallback bilan.

## Natija jadvali

| #   | Holat                                             | Qisqacha                                                                                                                                         |
| --- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| T1  | **Bajarildi, haqiqiy sinovda isbotlandi**         | Ishchilar `--permission-mode default` bilan ochiladi (sozlama, standart `default`). Ruxsat pufagi 13,3 s da chiqdi, Ruxsat bosildi, fayl yozildi |
| T2  | **Bajarildi** (tizim oynasi qo'lda bosilmadi)     | "Papka tanlash" tugmasi, `projects.pick`, bekor qilinsa maydon o'zgarmaydi                                                                       |
| T3  | **Bajarildi, haqiqiy ilovada ko'rildi**           | `reason` + `detail` (to'liq yo'l), uz/en/ru matn, hamma xato joylarida                                                                           |
| T4  | **Qisman**                                        | `COLORTERM=truecolor` va 16 ANSI rang qo'shildi, baytlar darajasida isbotlandi. Lekin ilovada ranglar **ko'rinmaydi**: sabab CSP (yuqorida)      |
| T5  | **Bajarildi** (fayl menejeri ochilishi sinalmadi) | `logs.open` IPC, "Jurnalni ochish" tugmasi                                                                                                       |
| T6  | **Bajarildi**                                     | `0.1.0`, `Olam-0.1.0-x86_64.AppImage` lokal va PR #28 CI'da yig'ildi                                                                             |

## T1. Ishchilar `default` ruxsat rejimida

**Nima qilindi**

- `manager.ts` `launch()` (spawn va resume uchun bitta joy): `--permission-mode <mode>` argv'ga qo'shiladi, `--settings` dan oldin.
- Rejim store sozlamasidan olinadi (`settings.permissionMode`, standart `default`). Store bo'lmasa `opts.permissionMode`, u ham bo'lmasa `default`.
- `store.ts`: `permissionMode` saqlanadi. Bazadagi noto'g'ri yoki bo'shroq qiymat (`bypassPermissions` va hokazo) `default` ga qaytadi.
- `settings.get` / `settings.set` da `permissionMode` bor. Ruxsat etilgan qiymatlar: `default | acceptEdits | plan`. `bypassPermissions`, `auto`, `dontAsk` rad etiladi (`validation`).
- `launch()` dagi "No permission flags, ever" izohi yangilandi: yagona flag so'raydigan rejim, so'rovni o'tkazib yuboradigan flag hech qachon berilmaydi.

**Topilma:** `claude` 2.1.337 `--help` da `default` yo'q (`acceptEdits, auto, bypassPermissions, manual, dontAsk, plan`). Lekin `claude --permission-mode default --version` xatosiz ishladi (`bogus` esa "argument 'bogus' is invalid" bilan rad etildi). Haqiqiy sinovda ishchi pastida **"manual mode on"** chiqdi, ya'ni `default` = `manual` (eski nom). Batafsil: shartnoma faylida.

**Qanday tekshirildi**

- Unit (`test/quickfix.test.ts`, T1, 4 test):
  - argv'da `--permission-mode default` bir marta va `--settings` dan oldin;
  - saqlangan rejim spawn'da ham, keyingi ishga tushirishdagi `--resume` da ham ishlatiladi;
  - `bypassPermissions/auto/dontAsk/manual/''` → `validation`, hech narsa saqlanmaydi;
  - bazaga qo'lda yozilgan `bypassPermissions` → `default`.
- Mavjud `persistence.test.ts` testi ("argv never carry a permission flag") yangi xulqqa moslandi: so'rovni o'tkazib yuboradigan flag yo'q, `--permission-mode default` aynan bir marta.
- **Haqiqiy** (1 sessiya, 1 so'rov): yig'ilgan `Olam-0.1.0-x86_64.AppImage --appimage-extract-and-run`, vaqtinchalik `OLAM_USER_DATA`, `COLORTERM` o'chirilgan muhit, ilova CDP orqali boshqarildi. Ishchi `~/Desktop/olam-test` da ochildi, terminalga "Create a file named t1.txt containing the word ok. Do nothing else." yuborildi.
  - **Natija:** `T1 bubble after 13299 ms: 1 ruxsat kutyapti`.
  - Panelda: `Agent 1 · Write — Write: /home/<user>/Desktop/olam-test/t1.txt` [Ruxsat] [Rad].
  - Ruxsat bosildi → `t1.txt` = `"ok\n"`. Terminalda: `Allowed by PermissionRequest hook`.
  - Sinovdan keyin `t1.txt` o'chirildi.

![Ruxsatlar paneli](quickfix-shots/t1-permissions-panel.png)
![Ruxsatdan keyin terminal: "Allowed by PermissionRequest hook", "manual mode on"](quickfix-shots/t1-terminal-allowed.png)

**Sinalmadi:** Rad tugmasi haqiqiyda (unit va oldingi A3 sinovida bor), `acceptEdits`/`plan` rejimlari haqiqiyda. Sozlamani o'zgartiradigan UI yo'q (faqat `settings.set`).

- `test/real.test.ts` ishga tushirilmadi. Uning wrapper skripti endi `--permission-mode default` ni ikki marta beradi: zararsiz, oxirgisi olinadi. Keyingi Runtime ishida wrapper'ni olib tashlash mumkin.

## T2. "Papka tanlash" tugmasi

**Nima qilindi**

- `index.html`: papka maydoni yonida `type="button"` tugma (formani yubormaydi). Yorliq `<label for>` bilan.
- `addDialog.ts`: `pickFolder(bridge, current)` → `projects.pick {}`.
  - Tanlansa → maydonga yo'l yoziladi.
  - `null` (bekor) → maydon o'zgarmaydi.
  - Xato → maydon o'zgarmaydi, tushunarli matn chiqadi.
- Uch tilda: "Papka tanlash" / "Choose folder" / "Выбрать папку". Demo bridge `projects.pick` ga javob beradi (`?pick=cancel` bekor qilishni o'ynaydi).
- `projects.add` avvalgidek faqat muvaffaqiyatli spawn'dan keyin chaqiriladi, oxirgi papkalar ro'yxati oyna har ochilganda yangilanadi (o'zgartirilmadi, tekshirildi).

**Qanday tekshirildi:** unit (T2, 5 test). Tanlash, bekor qilish (to'ldirilgan va bo'sh maydon), xato matni, `{}` qat'iy sxemaga mosligi, demo bridge, uch tilda yorliq va T3 matni tugma nomini aytishi tekshirildi. Haqiqiy ilovada tugma ko'rindi (skrinshot T3 da).

**Sinalmadi:** tugmani bosib tizim (GTK) oynasini ochish va undan papka tanlash, chunki avtomatlashtirib bo'lmaydi. Backend `projects.pick` ning o'zi oldingi raundda unit bilan sinalgan.

## T3. Aniq va tanlangan tildagi xato matni

**Nima qilindi**

- `AgentError` ga ixtiyoriy `reason` va `detail` qo'shildi, IPC ularni renderer'ga uzatadi.
- `resolveFolder` endi `not_found` + `folder_not_found` + `detail` = `path.resolve(yo'l)` (to'liq absolyut yo'l) qaytaradi. `message` avvalgidek faqat papka nomi (jurnal uchun). Bu oldingi qarorni o'zgartiradi (izohda "names only the folder" edi): egasi to'liq yo'lni so'radi.
- Boshqa sabablar ham belgilandi: `too_many_workers` (son bilan), `already_running`, `no_transcript`, `agent_gone`, `permission_closed`, `no_coordinator`, `coordinator_stopped`, `plan_active`, `claude_not_started` (tizim xatosi bilan), `unsafe_permissions`.
- `renderer/errors.ts` → `errorText()`: sabab bo'yicha uch tilda matn, sabab bo'lmasa kod bo'yicha umumiy matn (`validation/not_found/conflict/permission_denied/internal/other`) + texnik `message`.
- Hamma xato joylariga ulandi: ishchi qo'shish, papka tanlash, chat, reja tasdiqlash, ruxsat javobi, o'zgarishlar ro'yxati va qaytarish, tekshiruv, terminal, To'xtatish. Panel xatolari obyekt sifatida saqlanadi, til almashsa qayta tarjima bo'ladi.

**Qanday tekshirildi**

- Unit (T3, 6 test):
  - IPC orqali yo'q papka → `{code:'not_found', reason:'folder_not_found', detail:<to'liq yo'l>}`, nisbiy yo'l ham absolyut bo'ladi, `projects.add` ham shunday;
  - uz/en/ru matnlari aynan;
  - `too_many_workers` (detail `"1"`), `unsafe_permissions`, `permission_closed`, `claude_not_started` (`spawn claude ENOENT`);
  - sababsiz xato shakli `{code, message}` bo'lib qoladi;
  - `detail` kelmasa `{detail}` ko'rinmaydi;
  - har sababning uch tilda matni bor (mavjud i18n parity testi ham o'tdi).
- **Haqiqiy ilovada** (T1 sessiyasida, claude'siz qism): `/home/<user>/Desktop/olam-yoq-papka` kiritildi. Chiqqan matn: `Ishchini qoʻshib boʻlmadi. Papka topilmadi: /home/<user>/Desktop/olam-yoq-papka. «Papka tanlash» tugmasini bosing yoki yoʻlni tekshiring.`

![Ishchi qo'shish: Papka tanlash tugmasi va xato matni](quickfix-shots/t2-t3-add-dialog-error.png)

**Sinalmadi:** ru va en matnlari haqiqiy ilovada (faqat unit). `conflict`, `no_transcript` va boshqa sabablarning UI'da ko'rinishi haqiqiyda.

## T4. Terminal ranglari

**Nima qilindi**

- `env.ts`: ishchi muhitiga `COLORTERM=truecolor` qo'shildi (`TERM=xterm-256color` yonida).
- `terminal.ts`: `terminalTheme()` 16 ta ANSI rangni beradi. Token bor joyda token: black `--color-border`, red `--color-danger`, yellow `--color-warning`, magenta `--color-status-talking`, white `--color-text-muted`, brightBlack `--color-border-strong`, brightWhite `--color-text`. Green, blue, cyan uchun token yo'q, ular qorong'i fonda o'qiladigan qat'iy qiymatlar.

**Qanday tekshirildi (baytlar darajasida, so'rovsiz)**

- `script` bilan `~/Desktop/olam-test` da `claude` ishga tushirildi (faqat boshlang'ich ekran, xabar yuborilmadi), toza muhit `env -i HOME PATH USER LANG TERM=xterm-256color`:

| Muhit                                                | Claude chiqargan kodlar                                                                  |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `COLORTERM` **yo'q** (eski Olam)                     | faqat 256 rang: `38;5;174` ×3 (logotip), `38;5;220`, `38;5;244`, `38;5;246`              |
| `COLORTERM=truecolor` (oddiy terminal bilan bir xil) | aniq RGB: `38;2;215;119;87` ×3 (Claude to'q sariq), `38;2;255;204;0`, `38;2;153;153;153` |

- 256 rang jadvalida 174 = rgb(215,135,135), ya'ni xira pushti. Demak `COLORTERM` siz to'q sariq pushtiga yaxlitlanardi.
- Claude mavzusi `dark-daltonized` (`~/.claude/settings.json`). Bu `*-ansi` mavzu emas, shuning uchun Claude'ning o'z ranglari 16 ANSI jadvaldan o'tmaydi. Jadval boshqa dasturlar (git, test natijalari) va `*-ansi` mavzular uchun.
- **Ilovada** (T1 sessiyasi, ilova `COLORTERM` siz ochilgan): `terminal.replay` da `38;2;215;119;87` ×3, `38;5;174` ×0. Demak `cleanEnv` `COLORTERM` ni qo'shdi va Claude aniq to'q sariqni yubordi.
- **Lekin ekranda oq.** Sabab CSP (yuqoridagi "Muhim topilma"). Skrinshotda logotip oq va qiyshiq, matn proporsional shriftda. Hisob qatori ("model · obuna") qora bilan yopilgan.

![Ilovadagi terminal: logotip oq, chunki CSP xterm ranglarini bloklaydi](quickfix-shots/t4-terminal-white.png)

- Unit (T4, 2 test): `cleanEnv` `COLORTERM` beradi, theme'da 16 rang hammasi `#rrggbb`, tokenlar ishlatiladi. Mavjud `env.test.ts` va `manager.test.ts` dagi to'liq muhit taqqoslash testlariga `COLORTERM` qo'shildi (kutilgan o'zgarish).

**Sinalmadi:**

- Tuzatish (CSP yoki WebGL) qilinmadi, egasi qarori. Shuning uchun "ilova va oddiy terminal yonma-yon bir xil" natijasiga erishilmadi.
- Oddiy terminal skrinshoti olinmadi (Wayland'da boshqa oynani suratga olish avtomatlashtirilmadi); uning o'rniga yuqoridagi kodlar taqqoslandi.
- Yorug' mavzu yo'q (ilova faqat qorong'i), qat'iy green/blue/cyan qiymatlari yorug' fonda tekshirilmagan.

## T5. "Jurnalni ochish"

**Nima qilindi**

- Shartnomada `logs.open` buyrug'i. `ipc.ts` da `openLogs` opsiyasi; yo'q bo'lsa yoki xato bersa `internal`.
- `main/index.ts`: `shell.showItemInFolder(<userData>/logs/olam.log)`. Fayl hali yo'q bo'lsa, `shell.openPath(<logs papkasi>)`.
- "Tekshiruv" oynasida "Qayta tekshirish" yonida "Jurnalni ochish" / "Open log" / "Открыть журнал" tugmasi, xato bo'lsa matn chiqadi. Demo bridge javob beradi.

**Qanday tekshirildi:** unit (T5, 2 test): buyruq shartnomada (preload ro'yxati shundan olinadi), opener chaqiriladi, ortiqcha kirish `validation`, opener yo'q yoki xato → `internal`. Haqiqiy ilovada tugma ko'rindi: `T5 buttons: Qayta tekshirish | Jurnalni ochish`. Jurnal fayli yaratilgan: `{"level":"info","area":"app","msg":"start 0.1.0 electron 45.5.0"}`.

![Tekshiruv: Jurnalni ochish tugmasi](quickfix-shots/t5-doctor-open-log.png)

**Sinalmadi:** tugmani bosib fayl menejeri ochilishi (avtomat sinovda tashqi oyna ochmaslik uchun bosilmadi).

## T6. Versiya `0.1.0`

**Nima qilindi**

- `apps/desktop/package.json`: `0.0.0` → `0.1.0`.
- README o'rnatish qadamlarida `Olam-<versiya>-x86_64.AppImage` → `Olam-0.1.0-x86_64.AppImage` (5 joy) va "boshqa versiyada raqam boshqacha" izohi.
- `docs/install.md` holat qatori yangilandi (2026-12-04 sinovida versiya hali `0.0.0` edi, deb aniq yozildi).
- **CI:** `release.yml` da teg bo'lmagan yig'ish `version=0.0.0` ni qattiq yozardi, ya'ni PR artefakti baribir `Olam-0.0.0` bo'lardi. Endi versiya `jq -r .version apps/desktop/package.json` dan olinadi. Teg yig'ishi o'zgarmadi (teg nomidan).

**Qanday tekshirildi**

- `pnpm --filter @olam/desktop exec electron-builder --linux AppImage --publish never` → `building ... file=dist/Olam-0.1.0-x86_64.AppImage`, 129 372 954 bayt.
- Shu AppImage ishga tushganda jurnalda `start 0.1.0`.
- `jq -r .version apps/desktop/package.json` → `0.1.0`.

- CI (PR #28, `build AppImage` = pass, 1m18s, https://github.com/osimxon-dev/agents-workspace/actions/runs/47533616539): `building target=AppImage arch=x64 file=dist/Olam-0.1.0-x86_64.AppImage`.

**Sinalmadi:** teg (`v0.1.0`) bilan draft release yig'ishi (teg qo'yilmadi).

## Umumiy tekshiruv (buyruqlar)

- `pnpm -r --workspace-concurrency=1 run typecheck` → exit 0, `error TS` yo'q.
- `pnpm -r --workspace-concurrency=1 run test` → exit 0: worker 49, shared 37, world 22, **desktop 154** (oldin 135; 19 yangi test `test/quickfix.test.ts` da; 4 mavjud test yangi xulqqa moslandi: `env.test.ts` 1, `manager.test.ts` 1, `persistence.test.ts` 2). 2 ta `real.test.ts` odatdagidek o'tkazib yuborildi.
- `pnpm --filter @olam/desktop run build` → exit 0.

## Haqiqiy `claude` sarfi (halol)

- **1 ta ilova sessiyasi, 1 ta so'rov** (T1 va T4 birga): ishchi ochildi, boshlang'ich ekran (T4), bitta fayl yozish so'rovi (T1), keyin ishchi o'chirildi.
- T4 sababini topish uchun yana **2 ta qisqa ishga tushirish** `script` orqali (har biri ~9 s, faqat boshlang'ich ekran, **xabar yuborilmadi**).
- CSP tekshiruvi claude'siz qilindi.

## Muhit eslatmalari

- Worktree'dagi dev Electron (`electron .`) ishga tushmadi: `chrome-sandbox` SUID sozlanmagan (`FATAL ... setuid_sandbox_host.cc`). `--no-sandbox` ishlatilmadi, o'rniga yig'ilgan AppImage `--appimage-extract-and-run` bilan sinaldi (release-next sinovidagidek).
- Skrinshotlar faqat UI qismlari (dialog, panel, terminal). Ofis rasmlari kesib tashlangan: ularning litsenziyasi hali ochiq qaror.
