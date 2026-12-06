# Xavfsizlik va maxfiylik arxitekturasi

AgentLounge mahalliy ish stoli ilovasi sifatida hujum yuzasini minimallashtirish va foydalanuvchi roziligisiz hech qanday xavfli amal yoki tashqi tarmoq so'rovini bajarmaslik tamoyillariga tayanadi.

## 1. Electron izolyatsiyasi (`main/index.ts`, `preload/index.ts`, `main/agents/ipc.ts`)

- `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`.
- Renderer oynasi yangi oyna ocha olmaydi (`setWindowOpenHandler(() => ({ action: 'deny' }))`), boshqa manzilga o'ta olmaydi (`will-navigate`) va `webview` qo'sha olmaydi (`will-attach-webview`).
- Kamera, mikrofon, joylashuv va bildirishnoma ruxsatlari `setPermissionRequestHandler` orqali doim rad etiladi.
- Preload `contextBridge` orqali faqat `packages/shared` dagi `agentCommands` oq ro'yxatini eksport qiladi.
- Main IPC har bir so'rovda `isOwnFrame` (aniq `file:` yoki dev server `URL.origin`) va `zod` `safeParse` tekshiruvini o'tkazadi.

## 2. Content Security Policy (CSP)

Manba: `apps/desktop/src/renderer/index.html` va `apps/desktop/electron.vite.config.ts`.

Production CSP:
```text
default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'
```

- **Nima uchun `style-src 'self' 'unsafe-inline'`?** `@xterm/xterm` 6 ning DOM renderer'i terminal ranglari, shrift va kursorni inline `style` atributi va dinamik `<style>` teglari orqali qo'llaydi (`docs/reports/terminal-csp.md`). `style-src 'self'` bo'lganda terminal matni oq rangda va buzilgan ko'rinardi.
- **Himoya darajasi:** `script-src 'self'`, `connect-src 'none'`, `img-src 'self' data:` qattiq qolgani uchun tashqi skript, tarmoq chiqishi yoki CSS `url()` orqali ma'lumot sizib chiqishi bloklanadi. Dev rejimida (`apply: 'serve'`) `agentlounge-dev-csp` faqat `connect-src` ga Vite WebSocket'ini qo'shadi.
- `apps/desktop/test/csp.test.ts` boshqa direktivalar tasodifan bo'shatilmasligini tekshiradi.

## 3. Ruxsat rejimi (`default`) va tokenlar himoyasi

- Har bir `claude` ishchisi `--permission-mode <mode>` bilan ishga tushiriladi; standart va majburiy xavfsiz rejim — `default` (`workerPermissionMode`: `default | acceptEdits | plan`).
- `--dangerously-skip-permissions`, `bypassPermissions`, `auto`, `dontAsk` qat'iyan taqiqlangan: `settings.set` ularni `validation` (`unsafe_permissions`) bilan rad etadi, `store.getSettings()` esa bazadagi noma'lum qiymatni ham `default` ga tushiradi.
- Hook va jamoa serveri faqat `127.0.0.1` da tinglaydi, `Host` sarlavhasini tekshiradi (DNS-rebinding himoyasi) va tasodifiy 24 baytli tokenni `timingSafeEqual` bilan solishtiradi.
- Tokenlar hech qachon CLI argumentlarida (`argv`) uzatilmaydi (`ps` da ko'rinmasligi uchun `0600` huquqli `hook-header.txt` va `mcp.json` fayllarida turadi).

## 4. Tashqi ulanishlar yo'qligi va imlo tekshiruvi

- AgentLounge'ning o'zida telemetriya, statistika, `crashReporter` yuklash manzili yoki `autoUpdater` yo'q.
- **Imlo tekshiruvi o'chirilgan (`main/index.ts`):** Linux va Windows'da Chromium sukut bo'yicha Hunspell lug'atini `redirector.gvt1.com` dan yuklaydi. `webPreferences.spellcheck: false` va `setSpellCheckerEnabled(false)` yetarli bo'lmagani tufayli `setSpellCheckerLanguages([])` ham qo'shilgan — shundan keyingina AppImage tarmoq jurnalida tashqi hostlar soni 0 ga tushgan (`docs/reports/ui-c3-c4-d2.md`).
- Ishchilar rasmiy `claude` CLI orqali ishlagani uchun foydalanuvchi so'rovlari va ishchi o'qigan fayllar Anthropic serverlariga boradi; AgentLounge esa Claude'ning kirish ma'lumotlarini o'qimaydi va `~/.claude/settings.json` ga tegmaydi.

## 5. Fayl chegarasi va jurnal niqoblashi

- `ChangeTracker` (`src/main/agents/changes.ts`) faqat ishchi loyiha ildizi ichidagi (`realpath` bilan yechilgan) tahrirlarni kuzatadi va symlinksiz chegarani tekshiradi. Qaytarish (`revert`) faqat `git` repoda ishlaydi va foydalanuvchining keyingi tahririni `after_hash` orqali saqlaydi (`force` bo'lmasa tegmaydi).
- `log.ts` dagi `redact()` foydalanuvchi uy papkasini `~` ga, API kalitlar (`sk-...`), `Bearer`/`Basic` tokenlar, `x-agentlounge-token`, uzun hex/base64 satrlar va elektron pochta manzillarini niqoblaydi (`[key]`, `[token]`, `[email]`).
- CI'da `.github/workflows/gitleaks.yml` sirli kalitlar sizib chiqishini skanerlaydi.
