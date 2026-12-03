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
