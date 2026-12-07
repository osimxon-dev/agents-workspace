# 0008: production CSP da `style-src 'self' 'unsafe-inline'`

**Holat:** qabul qilingan (2026-12-05).  
**Manba:** PR #29 ([`docs/reports/terminal-csp.md`](../reports/terminal-csp.md), [`docs/reports/quickfix.md`](../reports/quickfix.md) "Muhim topilma", [`docs/STATUS.md`](../STATUS.md)).

## Kontekst

Yig'ilgan ilovada (production build) `apps/desktop/src/renderer/index.html` dagi qat'iy CSP `style-src 'self'` edi. `@xterm/xterm` 6 ning DOM renderer'i esa terminal ranglari, shrifti, kursori va belgilashini inline `style` atributi (`setAttribute("style", ...)`) va dinamik `<style>` teglari bilan beradi. Natijada yig'ilgan ilovada barcha terminal matni oq rangda va buzilgan shriftda chiqar edi (`dev` da esa `devCsp` plagini `'unsafe-inline'` qo'shgani uchun sezilmagan).

## Qaror

- Egasi qarori bilan production CSP `style-src 'self'` dan `style-src 'self' 'unsafe-inline'` ga o'zgartirildi (`index.html`), `agentlounge-dev-csp` plaginidagi takroriy `style-src` almashtiruvi olib tashlandi.
- Qolgan barcha CSP direktivalari qattiq qoladi: `default-src 'self'`, `script-src 'self'`, `img-src 'self' data:`, `connect-src 'none'`, `object-src 'none'`, `base-uri 'none'`, `form-action 'none'`, `frame-src 'none'`.
- Loyihaning o'z CSS/renderer kodida inline style ishlatmaslik qoidasi saqlanadi; `apps/desktop/test/csp.test.ts` bu chegarani avtomatik tekshiradi.

## Oqibatlar

- Yig'ilgan AppImage'da terminal truecolor/ANSI ranglari va monospace shrift to'g'ri ko'rinadi (`terminal-csp.md` da tasdiqlangan).
- WebGL renderer (`@xterm/addon-webgl`) va GPU/Vulkan fallback muammolarini qo'shishga hojat qolmadi.
- `connect-src 'none'` va `img-src 'self' data:` saqlangani sababli CSS orqali tashqi manzilga so'rov yuborish imkonsiz. `docs/roadmap/next/02-ui.md` dagi eski qoida o'rnini shu qaror egalladi.
