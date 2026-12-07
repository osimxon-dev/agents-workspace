# Terminal ranglari: CSP (quickfix T4 davomi): hisobot

Branch `agent/terminal-csp`, papka `~/Desktop/olam-agents/quickfix`, 2026-12-05. Asos: `main` @ `fa7240d` (PR #28 birlashgandan keyin). Muammo va variantlar: [`quickfix.md`](quickfix.md), "Muhim topilma".

## Egasi qarori (2026-12-05)

- **CSP:** (a) variant tanlandi, ya'ni ishlab chiqarishda `style-src 'self' 'unsafe-inline'`. Egasiga oldindan aytilgan edi: bu `docs/roadmap/next/02-ui.md` 5-bandidagi "Production CSP o'zgarmasin" qoidasini va `style.css` boshidagi izohni bekor qiladi.
- **Egasi ko'rib chiqsin:** `docs/CONTRACT.md` §5 "Electron himoyasi" (`00-yagona-reja.md` bo'yicha hali kuchda) "qat'iy CSP" deydi. Uning nusxasi `promptlar/desktop/00-DESKTOP-SHARTNOMA.md` da ham bor. Bu PR'dan keyin CSP faqat uslublar bo'yicha bo'shatilgan, skript, tarmoq va embed qattiq qoladi. Shartnoma matni o'zgartirilmadi: bu egasining hujjati, kerak bo'lsa u istisno qatorini qo'shadi.
- **Ruxsat rejimi:** standart `default` qoladi, hozircha `manual` ga o'tkazilmaydi (`docs/contract-requests/quickfix.md`, ochiq savol).

## Nima qilindi

- `apps/desktop/src/renderer/index.html`: CSP'da `style-src 'self'` → `style-src 'self' 'unsafe-inline'`. Boshqa direktivalar o'zgarmadi: `script-src 'self'`, `connect-src 'none'`, `img-src 'self' data:`, `object-src/base-uri/form-action/frame-src 'none'`.
- `apps/desktop/electron.vite.config.ts`: `olam-dev-csp` plaginidagi `style-src` almashtirishi olib tashlandi, aks holda dev'da `'unsafe-inline'` ikki marta yozilardi. Plagin endi faqat `connect-src` ni (Vite websocket) bo'shatadi. Izoh yangilandi.
- `apps/desktop/src/renderer/style.css` boshidagi izoh: o'z kodimizda inline uslub yo'q qoidasi qoladi, CSP faqat xterm uchun ochilgani yozildi.
- `apps/desktop/src/renderer/terminal.ts`: "egasi tanlaguncha ranglar ko'rinmaydi" izohi yangilandi.
- Yangi test `apps/desktop/test/csp.test.ts`: `style-src` aynan `'self' 'unsafe-inline'`, qolgan direktivalar qattiq. Keyinchalik kimdir `script-src` yoki `connect-src` ni tasodifan bo'shatsa, test yiqiladi.

## Qanday tekshirildi

**Buyruqlar**

- `pnpm -r --workspace-concurrency=1 run typecheck` → exit 0, `error TS` yo'q.
- `pnpm -r --workspace-concurrency=1 run test` → worker 49, shared 37, world 22, **desktop 156** (oldin 154, +2 `csp.test.ts`). 2 ta `real.test.ts` odatdagidek o'tkazib yuborildi.
- `pnpm --filter @olam/desktop run build` → exit 0. `out/renderer/index.html` dagi CSP: `... style-src 'self' 'unsafe-inline'; ... connect-src 'none'; ...`.
- `electron-builder --linux AppImage --publish never` → `dist/Olam-0.1.0-x86_64.AppImage`.

**Yig'ilgan ilovada, claude'siz** (AppImage `--appimage-extract-and-run`, vaqtinchalik `OLAM_USER_DATA`, CDP orqali). Oldin bloklangan uchta tekshiruv qayta o'tkazildi:

| Tekshiruv                                                              | Oldin (quickfix)                   | Endi                |
| ---------------------------------------------------------------------- | ---------------------------------- | ------------------- |
| `setAttribute('style','color: rgb(215, 119, 87)')` qilingan span rangi | `rgb(242, 242, 242)` (oq)          | `rgb(215, 119, 87)` |
| Yangi `<style>` elementining `sheet` qiymati                           | `null`                             | mavjud              |
| `securitypolicyviolation` hodisalari                                   | `style-src-attr`, `style-src-elem` | yo'q                |

**Haqiqiy ishchi bilan, bitta ishga tushirish** (faqat boshlang'ich ekran, **xabar yuborilmadi**, `~/Desktop/olam-test`, `COLORTERM` o'chirilgan muhitdan):

- xterm yaratgan 3 ta `<style>` (105, 54 821, 267 belgi): uchalasida ham `sheet` mavjud, ya'ni qo'llandi. Oldin uchalasi ham `null` edi.
- Terminal qatorlaridagi ranglar: `rgb(215, 119, 87)` ×6 (logotip), `rgb(153, 153, 153)` ×5, `rgb(136, 136, 136)` ×2, `rgb(242, 242, 242)` ×2, `rgba(242, 242, 242, 0.5)` ×2. Oldin hammasi oq edi.
- Shrift `ui-monospace, "JetBrains Mono", ...`, `white-space: pre`: logotip endi qiyshiq emas.
- CSP buzilishlari: 0.
- Ishchi `agent.kill` bilan to'xtatildi, ilova yopildi, ortda jarayon qolmadi, vaqtinchalik profillar o'chirildi. `olam-test` da yangi fayl yo'q.

![Ilovadagi terminal: Claude logotipi to'q sariq, shrift monospace](terminal-csp-shots/terminal-colours.png)

Skrinshotda "model · obuna" qatori qora bilan yopilgan, oldingi hisobotlardagidek.

## Xavfsizlik bahosi (o'zgarmadi)

- `'unsafe-inline'` faqat **uslublarga** beriladi, skriptlarga emas (`script-src 'self'`).
- `default-src 'self'` va `img-src 'self' data:` qolgani uchun, CSS `url()` tashqi manzilga so'rov yubora olmaydi, ya'ni uslub orqali ma'lumot chiqarib yuborib bo'lmaydi. `connect-src 'none'` ham o'zgarmagan.
- Sessiya matni HTML'ga aylanmaydi: xterm faqat matn chizadi, uslublarni xterm o'zi beradi.

## Nima qilinmadi

- WebGL renderer (b) qilinmadi, egasi (a) ni tanladi.
- `docs/roadmap/next/02-ui.md` dagi "Production CSP o'zgarmasin" qatori tahrirlanmadi: bu reja hujjati, tarix sifatida qoldi. Qaror shu hisobotda va `docs/STATUS.md` da.
- Ilova va oddiy terminalni yonma-yon solishtiruvchi skrinshot olinmadi (Wayland'da boshqa oynani avtomatik suratga olib bo'lmaydi). Bayt darajasidagi solishtirish `quickfix.md` T4 da bor.
- Yorug' mavzu yo'q. Qat'iy green/blue/cyan qiymatlari ham yorug' fonda tekshirilmagan.

## Haqiqiy `claude` sarfi

1 ta ishchi, faqat boshlang'ich ekran (~20 s), xabar yuborilmadi.
