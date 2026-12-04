# UI-next (1-6): hisobot

Branch `agent/ui-next`, 2026-12-03. Papka `~/Desktop/agents-ui-next` (md'dagi `agents-ui` emas: shu papka band edi). `git fetch && git merge origin/main`: "Already up to date" (runtime-next ichida). Faqat renderer, `docs/design`, `docs/reports`, `docs/contract-requests` ga tegildi; `packages/*` va `main/preload` o'zgarmadi.

## Natija
| # | Natija | Isbot |
|---|---|---|
| 1 Ruxsatlar | **Bajarildi (demo + unit; haqiqiy Claude bilan UI sinalmadi).** Pufak ofisda (kichik oynada) va chap panelda "N ruxsat kutyapti". Bosilsa bitta oynada ro'yxat: agent, amal, qisqa matn, Ruxsat/Rad (`permission.answer`). `answerable: false` bo'lsa tugma yo'q, "terminalda javob bering". Xato (`not_found` va h.k.) kartada ko'rinadi. `permission.resolved` va agent o'chishi so'rovni ro'yxatdan olib tashlaydi. | `renderer-ui-next.test.ts` (store, demo ko'prik); skrinshot `permissions-*` |
| 2 O'zgarishlar | **Bajarildi (demo + unit).** Menyu → "O'zgarishlar": agent bo'yicha guruh, fayl, yangi/tahrirlangan, diff (rangli, ochiladigan), "Qaytarish" va "Hammasini qaytarish". **Tasdiq oynasi** nima bo'lishini aytadi: yangi fayl → "o'chiriladi"; tahrir → "N qator o'chadi, M qator qaytadi". `conflict` bo'lsa ogohlantirish va "Majburan" katagi. `git:false` yoki `revertible:false` → tugma o'chiq, sabab yozilgan. Javobdagi `conflicts` ("tegilmadi") ko'rsatiladi. `file.changed` kelsa ro'yxat qayta yuklanadi. Bash orqali o'zgarishlar ko'rinmasligi matnda aytilgan. | unit (`diffStats`, `parseDiff`, demo `change.revert` conflict guard); `changes-*`, `changes-confirm-*`, `changes-nogit-*` |
| 3 Limit | **Qisman.** Chap panelda "Limit: 62% qoldi" yoki "Limit: noma'lum" (maydon yo'q bo'lsa raqam chiqmaydi, store testi). **Qilinmadi:** 5 soat va hafta alohida, qayta tiklanish vaqti: shartnomada `usage` faqat bitta `limitLeftPct` beradi. So'rov: `docs/contract-requests/ui-next.md`. | unit; `office-*`, `limit-unknown-*` |
| 4 Doctor | **Bajarildi.** Menyu → "Tekshiruv": 6 tekshiruv, uch tilda nomlar, `detail` "Texnik ma'lumot" ostida. `global_hooks` muammo bo'lsa "Bu nima?" ochilib: nima bu, nimaga ta'sir qiladi, nima qilish mumkin (o'chir demaydi). Doctor matni runtime'dan inglizcha keladi, tushuntirish UI'da tarjima qilingan. | `doctor-*`, `doctor-explain-*` |
| 5 Dev CSP | **Bajarildi, kod o'zgartirilmadi.** `electron.vite.config.ts` dagi `devCsp` allaqachon bor va to'g'ri ishlaydi: dev'da `style-src 'unsafe-inline'` va `connect-src ws://localhost:*` faqat dev server uchun; `index.html` va production build'dagi CSP o'zgarmagan. Ikkala holatda ofis to'g'ri chiziladi, konsolda CSP buzilishi yo'q. | `csp-dev-*`, `csp-prod-*` skrinshotlari; `curl localhost:5173` da dev CSP, `out/renderer/index.html` da qattiq CSP; Chrome logida "Content Security/Refused" = 0 |
| 6 Muharrir | **Bajarildi (hujjat).** `docs/design/editor.md`: ekran, 4 qatlam, katalog, JSON v1 (misol bilan), tekshiruv, bo'linish, ochiq savollar. Kod yo'q. | hujjat |

## Qanday tekshirildi
- `corepack pnpm -r --workspace-concurrency=1 run typecheck`: xatosiz.
- `... run test`: worker 49, shared 37, world 22, desktop **128** (oldin 120; 8 yangi: ruxsat store, limit store, file.changed, diff yordamchilari, demo ko'prik). i18n uz/en/ru parity testi o'tdi.
- `... run build`: o'tdi.
- Skrinshotlar: Chrome headless, `docs/reports/ui-next-shots/` (1440x900 va 375x800: ofis, ruxsatlar, o'zgarishlar, tasdiq, git'siz, doctor, doctor tushuntirish, limit noma'lum). Production: `electron-vite build` → `out/renderer` ni statik serverda; dev: `electron-vite dev --rendererOnly` (Electron o'rniga soxta ishga tushirgich, chunki Electron yuklanmagan). Demo rejimi: `?still&panel=permissions|changes|doctor` (+`&confirm`, `&explain`, `&nogit`, `&nolimit`, `&perms=none`) faqat demo ko'prikda ishlaydi.
- Skrinshotlarda faqat demo ma'lumot va koddan chizilgan grafika: prototip rasm paketlari bu papkada yo'q ("assets: 0/11"), uchinchi tomon rasmi tushmagan.

## Cheklovlar va sinalmagan (halol)
- **Haqiqiy Electron/Claude bilan sinalmadi.** Panellar demo ko'prik va unit bilan tekshirildi; haqiqiy `permission.requested`, `change.list`, `doctor.run` oqimlari UI orqali ko'rilmadi (Electron bu papkada o'rnatilmagan, limit sarflanmadi). Shartnoma turlari `tsc` bilan mos.
- **Tasdiqlash oynasi fokus tuzog'i** `<dialog>.showModal()` ga tayanadi; ekran o'quvchi bilan sinalmadi.
- Ruxsat bildirishnomasi (ovoz/sistem) yo'q; faqat pufak. Limit "5 soat/hafta" alohida va vaqt: yuqoridagi so'rov kutadi.
- `data-waiting` ("N javob kutyapti", agentlar soni) va ruxsat pufagi ("N ruxsat") ikki xil sonni ko'rsatadi: biri agentlar, biri so'rovlar. Chalkash bo'lsa egasi hal qiladi.
- Mobilda (375px) limit qatori faqat "Chat" yorlig'ida ko'rinadi.
- Guruh chati renderer'da hali yo'q (`chat.soon`), shuning uchun `system` chat qatorlarini ko'rsatish bu raundga kirmagan.

---

## Raund 2 (2026-12-04): chat, reja kartasi, dev CSP

Branch `agent/ui-next`, `origin/main` (b409b6a, PR #23 birlashtirilgan) ustida. 5534eb4 qayta qilinmadi. Yangi bo'limlar faqat `apps/desktop/src/renderer`, `apps/desktop/test`, `docs/reports` ga tegdi.

### Natija
| Band | Holat | Isbot |
|---|---|---|
| 1. Dev CSP | **Tuzatilgan oldin (kod o'zgartirilmadi).** `electron.vite.config.ts` dagi `devCsp` plagini (`apply: 'serve'`) dev'da `style-src 'unsafe-inline'` va `connect-src ws://localhost:*` qo'shadi. Production CSP HEAD bilan bayt-bayt bir xil. | Quyida "Qanday tekshirildi" |
| 2a. Chat paneli | **Yo'q edi, qurildi.** Oldin `chat.soon` matni bor edi. Endi xabar yozish (Suhbat / Reja tuzish rejimi, Ctrl+Enter), xabarlar ro'yxati, yuborilgan xabar darhol ko'rinadi. | Chrome DevTools: "Sinov xabari 123" yozildi, "Yuborish" bosildi, ro'yxatda paydo bo'ldi, maydon tozalandi |
| 2b. Saqlanish | **Backend bor, UI'da yo'q edi, qurildi.** Backend SQLite'ga yozadi (`chat.test.ts`: "history survives a restart" o'tadi). Renderer ochilganda `chat.history` dan tarixni yuklaydi, `chat.message` hodisalarini qo'shadi, ikkalasini id bo'yicha birlashtiradi. | `chat.test.ts` (backend, o'tadi); `renderer-chat.test.ts` (birlashtirish). **Haqiqiy Electron'da qayta ishga tushirib sinalmadi.** Demo bridge xotirada saqlaydi. |
| 2c. Reja kartasi | **Yo'q edi, qurildi.** Backend `plan.updated` yuboradi, UI yo'q edi. Endi karta: sarlavha, holat, vazifalar (sarlavha, holat, qisqa tavsif, qabul sharti), "Tasdiqlash" tugmasi faqat `proposed` holatda. Tasdiqlangach tugma yo'qoladi. | Chrome DevTools: "Tasdiqlash" bosildi, holat "tasdiqlangan" bo'ldi. Backend qoida: `team.test.ts` (tasdiqlanmagan rejada vazifa olinmaydi). |
| 3. Umumiy tekshiruv | Typecheck, test, build o'tdi (quyida). | Quyida |
| 4. i18n (uz/en/ru) | Har kalit uchala tilda bor, bo'sh qiymat yo'q. `chat.soon` olib tashlandi. | Skript natijasi quyida |

### Qanday tekshirildi (buyruq va natija)
- `pnpm typecheck` → exit 0.
- `pnpm test` → exit 0: worker 49 ✓, shared 37 ✓, world 22 ✓, desktop 135 ✓ (2 o'tkazib yuborilgan). Oldingi raund 128 edi; 7 ta yangi (chat model, demo chat/reja oqimi).
  - Eslatma: birinchi to'liq yurishda `test/chat.test.ts` ning "to=<id> reaches only that worker" (G3/G4) testi bir marta yiqildi. Alohida 3 marta va to'liq suite qayta ishga tushirilganda o'tdi. Bu vaqtga bog'liq (flaky) test, men backendga tegmaganman; kuzatuv sifatida qoldirildi.
- `pnpm build` → exit 0 (`electron-vite build`, renderer 3 marta "built").
- i18n skripti (`key sets` solishtirish, `DICTS` dan): `uz=147 en=147 ru=147; missing=0`, `empty values: none`.
- Production CSP: `git show HEAD:apps/desktop/src/renderer/index.html` dagi CSP va `apps/desktop/out/renderer/index.html` dagi CSP — bir xil (`IDENTICAL`). Manba `index.html` da CSP qatori o'zgarmagan (`git diff` 0 qator).
- Dev CSP: `pnpm dev` (renderer-only, soxta Electron ishga tushirgich) `http://localhost:5173/` da `style-src 'self' 'unsafe-inline'; connect-src 'self' ws://localhost:* http://localhost:*`. Chrome headless: CSP buzilishi 0, ofis uslubda chiqdi.
- Production (`out/renderer`, statik server): CSP buzilishi 0, ofis uslubda chiqdi. Konsolda `assets: 0/11 loaded`: uchinchi tomon (MetroCity) rasmi yuklanmagan, skrinshotlarda faqat kodda chizilgan grafika.

### Skrinshotlar (`docs/reports/ui-next-shots/`)
- `chat-plan-1440x900.png`, `chat-plan-375x800.png`: reja kartasi, tasdiqlash tugmasi bilan (demo ma'lumot).
- `csp-dev-office-1440x900.png`, `csp-prod-office-1440x900.png`: ikki holat, bir xil ofis. Eski `csp-*` fayllari shu bilan yangilandi.

### Nima qilinmadi / cheklovlar
- **Haqiqiy Electron ishga tushirilmadi.** `node_modules/electron` ichida ikkilik fayl yo'q (yuklab olinmadi). Dev server uchun `ELECTRON_EXEC_PATH` bilan soxta ishga tushirgich ishlatildi (repoga yozilmadi). CSP brauzerda (Chromium) tekshirildi; Electron ham shu meta tegni qo'llaydi, lekin oyna ichida sinalmadi.
- **Haqiqiy `claude` bilan chat/reja oqimi sinalmadi** (limit sarflanmasin). Koordinatorning haqiqiy reja tuzishi, vazifalarning holat o'zgarishi ko'rinmadi. Demo'da reja har doim `proposed` ko'rinadi.
- **Qayta ochishdan keyingi saqlanish** renderer tomonida haqiqiy ilovada sinalmadi; backend testi bor.
- 1440x900'da xabarlar reja kartasidan pastda: ro'yxatni aylantirish kerak (`max-height: 50vh`). Keyingi raundda joylashuvni ko'rib chiqish mumkin.
- Limit: 5 soatlik va haftalik alohida ko'rsatkich bu raundga kirmadi (avvalgi raunddagi so'rov kutadi).
- Ofis muharriri kodi: yo'q (faqat `docs/design/editor.md`, avvalgi raund).
