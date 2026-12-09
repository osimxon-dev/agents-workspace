# Ovoz kiritish rejasi: chatda "bosib turib gapirish" (PTT), 1-bosqich

Sana: 2026-12-09. Branch: `agent/voice-ptt`, asos: `origin/main` @ `55f6108` (`git fetch && git merge origin/main` → `Already up to date.`).
Bu hujjat **faqat reja**. Kod yozilmagan, model yuklanmagan, npm paket qo'shilmagan, PR ochilmagan. Egasi tasdiqlamaguncha 2-bosqich boshlanmaydi.

O'qilgan: `AGENTS.md`, `docs/reports/voice-input.md` (spike), `docs/reports/cli-plan.md` (format namunasi), `apps/desktop/src/main/index.ts`, `apps/desktop/src/preload/index.ts`, `apps/desktop/src/renderer/index.html` (CSP, yozish maydoni), `renderer/chat/chatView.ts`, `apps/desktop/test/csp.test.ts`, `apps/desktop/package.json`, `pnpm-workspace.yaml`, `packages/shared/src/agents.ts` (`settings.get/set`), `LICENSES.md`, `main/log.ts`.

## 0. Belgilar va nimalar o'lchandi

Reja ichida har da'vo uch xil belgilanadi: **[o'lchandi]** shu sessiyada buyruq bilan ko'rilgan; **[spike]** `voice-input.md` dan olingan; **[sinalmagan]** taxmin yoki xotiradan, 2-bosqichda tekshiriladi.

Reja uchun bajarilgan tashqi so'rovlar (hech biri maxfiy ma'lumot yubormagan: loyiha nomi, yo'l, email yo'q; faqat o'qish):

- `npm view` (metadata): `vosk-browser`, `vosk`, `vosk-koffi`, `koffi`, `sherpa-onnx-node`.
- `npm pack vosk-koffi` va `npm pack koffi@3.5.0`: tarball vaqtinchalik papkaga olinib ochildi va o'qildi (o'rnatilmadi, loyihaga qo'shilmadi).
- `HEAD` so'rovlari: uchala model zip'i va libvosk zip'i (faqat sarlavhalar, fayl yuklanmadi).
- `GET https://alphacephei.com/vosk/models` (HTML sahifa; litsenziya va xesh borligini tekshirish uchun).
- Oldingi spike'dan qolgan, ochilgan model papkalarining hajmi (`du`) va `README` fayllari o'qildi. `~/Desktop` dagi ovoz fayllariga tegilmadi.

Haqiqiy `claude`, mikrofon va model yuklash ishga tushirilmadi.

## 1. Qabul qilingan boshlang'ich shartlar (egasidan)

- Dvigatel: Vosk small. **[spike]** uz `uz-0.22` WER 9.1%, en `en-us-0.15` 11.5%, ru `ru-0.22` 15.0% ("beta" belgisi bilan). RTF 0.033-0.057 (real vaqtdan 18-30 baravar tez). Bitta odam, bitta jumla, 20-26 so'z: bitta xato ≈ 4-5 punkt, raqamlar statistik jihatdan zaif.
- Modellar AppImage ichiga kirmaydi; birinchi ishlatishda foydalanuvchi roziligi bilan yuklanadi.
- Ovoz hech qayerga yuborilmaydi, diskka yozilmaydi (faqat xotirada), jurnalga matn tushmaydi.

## 2. Arxitektura

### 2.1. STT qayerda ishlaydi: `utilityProcess` (tavsiya)

| Variant                                       | Ma'nosi                                                                                          | Baho                                                                                                                                                                                                                          |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **A. Electron `utilityProcess` + libvosk**    | Alohida Node jarayoni; unda `koffi` orqali `libvosk` chaqiriladi. Main va renderer bloklanmaydi. | **Tavsiya.** Native kutubxona qulasa (segfault) faqat shu jarayon o'ladi, `claude` sessiyalari (PTY) tirik qoladi. Bo'sh turganda jarayonni o'ldirib xotirani qaytarish mumkin (spike: alohida Python+Vosk ≈ 200-264 MB RSS). |
| B. `worker_thread` asosiy jarayon ichida      | Xuddi shu kutubxona, lekin main ichida.                                                          | Native xato butun ilovani va barcha ishchilarni yiqitadi; xotira main bilan umumiy. Rad.                                                                                                                                      |
| C. `vosk-browser` (WASM, renderer Web Worker) | Vosk'ning WASM build'i, brauzerda.                                                               | Rad (§2.2).                                                                                                                                                                                                                   |
| D. Python `vosk` (spike'dagi)                 | Foydalanuvchida Python bo'lishi kerak.                                                           | Rad: o'rnatish talabi.                                                                                                                                                                                                        |

`apps/worker` bu variantga **kirmaydi**: u BullMQ/LLM paketi (`bullmq`, `@anthropic-ai/sdk`), STT'ga aloqasi yo'q. Yangi kod `apps/desktop/src/main/voice/` ga qo'yiladi.

### 2.2. Nega boshqa paketlar emas (npm tekshiruvi, **[o'lchandi]** metadata)

| Paket              | Litsenziya | Holat                                                                                                                                                                      | Qaror                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ------------------ | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `vosk-browser`     | Apache-2.0 | 0.0.8, oxirgi nashr 2022-12-25, 5.8 MB                                                                                                                                     | **Rad.** WASM kompilyatsiya uchun CSP `script-src` ga `'wasm-unsafe-eval'` kerak bo'lishi mumkin (**[sinalmagan]**), model yuklash esa `connect-src 'none'` bilan to'qnashadi. `csp.test.ts` aynan shu qiymatlarni qotirib qo'ygan. Renderer ichida ishlaydi (izolyatsiya yo'q), paket 4 yildan beri yangilanmagan.                                                                                                                                                                                                                    |
| `vosk` (rasmiy)    | Apache-2.0 | 0.3.39, oxirgi nashr 2022-05-24, 85.8 MB; `ffi-napi`, `ref-napi`, `mic`, `wav` ga bog'liq                                                                                  | **Rad.** `ffi-napi`/`ref-napi` ning Electron 45 va Node 22 bilan yig'ilishi **[sinalmagan]**, lekin eskirgan; hajm katta.                                                                                                                                                                                                                                                                                                                                                                                                              |
| `vosk-koffi`       | MIT        | 1.1.1, 2025-05, 30 KB; `koffi ^2.8.6`, `nodejs-file-downloader`, `yauzl`                                                                                                   | **Rad (bog'liqlik sifatida).** `postinstall` libvosk'ni o'rnatish paytida GitHub'dan **xeshsiz** yuklaydi (`scripts/postinstall.js` o'qildi), pnpm esa o'rnatish skriptlarini sukut bo'yicha bloklaydi (`allowBuilds`). Butun o'ram: 8 ta FFI funksiya, ~20 qator. Shuning uchun **o'zimiz yozamiz** (§2.5, `vosk.ts`).                                                                                                                                                                                                                |
| `koffi`            | MIT        | 3.5.0 (bugun nashr), 1.9 MB ochilgan, 91 fayl; `scripts.install` = `cnoke ... --prebuild`; platforma ikkiliklari `optionalDependencies` (`@koromix/koffi-linux-x64` va b.) | **Yagona yangi npm bog'liqlik (tavsiya).** Sabab: libvosk C kutubxona, unga chaqiruv uchun FFI kerak; `koffi` N-API, MIT, faol. Ammo: (1) `install` skripti bor, `pnpm-workspace.yaml` dagi `allowBuilds` ga qo'shish kerak, "tayyor ikkilik, kompilyatsiya yo'q" ekani **[sinalmagan]**; (2) 3.5.0 bugun chiqqan, `minimumReleaseAge` siyosatiga tushishi mumkin: 2a da yoshi yetgan versiya tanlanadi; (3) Electron 45 `utilityProcess` va AppImage ichida yuklanishi **[sinalmagan]**: shuni 2a qadamida (§9) birinchi tekshiraman. |
| `sherpa-onnx-node` | Apache-2.0 | 2.0.4, 75 KB (+ platforma ikkiliklari)                                                                                                                                     | Hozir **ko'rilmaydi.** Vosk modellari bilan mos emas (boshqa model oilasi), spike'da o'lchanmagan.                                                                                                                                                                                                                                                                                                                                                                                                                                     |

Natija: **yangi npm paket bitta (`koffi`, MIT)**, undan tashqari bitta **native kutubxona** `libvosk` (Apache-2.0).

### 2.3. libvosk qanday yetkaziladi (egasi hal qiladi, §11-savol 2)

- Manba: `alphacep/vosk-api` GitHub relizi `v0.3.45`. Linux x86_64 zip: **7 185 065 bayt** **[o'lchandi, HEAD]** (aarch64: 2 367 582 bayt). Ochilgan hajmi o'lchanmadi.
- **Variant 1 (tavsiya): AppImage ichiga kiritish.** `resources/vosk/` ga, `asarUnpack` bilan. Reliz CI'si zip'ni pinlangan sha256 bilan yuklab tekshiradi, repo'ga ikkilik fayl commit qilinmaydi. Offlayn ishlaydi, kod yuklash yo'li bitta (faqat modellar yuklanadi).
- Variant 2: modellar bilan bir xil rozilik oqimida yuklash. AppImage kichikroq, lekin foydalanuvchi mashinasida yuklangan **bajariladigan kod** bo'ladi; xesh bilan bo'lsa ham yuzasi kattaroq.
- Qamrov: faqat Linux x64 (hozirgi AppImage). macOS/Windows E3 dan keyin; libvosk yo'q bo'lsa holat `unavailable` (§4), tugma o'chiq, tushuntirish bilan.
- `vosk_set_log_level(-1)`: kutubxona o'z jurnalini o'chiradi.

### 2.4. Ma'lumot oqimi

```
[renderer]                         [main]                                [utilityProcess]
tugma bosildi
  getUserMedia({audio}) ──────────► setPermissionRequestHandler (§3)
  AudioContext(16 kHz) + AudioWorklet
  Int16 PCM, ~100 ms (3200 bayt)
  ─ ipcRenderer.send(voice:chunk) ─► VoiceService: sessiya, hajm chegarasi ─► postMessage(chunk) ─► libvosk.accept_waveform
tugma qo'yib yuborildi
  voice.end (invoke) ─────────────► VoiceService.end ───────────────────────► final_result()
  ◄─ { text } ────────────────────◄────────────────────────────────────────◄
textarea ga qo'yiladi
```

- Ovoz **oqimli** yuboriladi (tugma bosilganda): dekodlash gapirish bilan bir vaqtda ketadi, qo'yib yuborgandan keyin kutish faqat yakuniy natija va (birinchi martada) model yuklash. Spike RTF 0.033-0.057 ga ko'ra buferlab, qo'yib yuborilganda hammasini dekodlash ham ishlardi (20 soniya ≈ 0.7-1.2 s, **[spike]**-dan hisoblangan; 60 soniya o'lchanmagan); oqimli yo'l kechikishni kamaytiradi va **maksimal uzunlikni main'da majburlaydi**. Soddaroq muqobil (buferlash, bitta `invoke`): §11-savol 7.
- Oraliq (partial) matn **ko'rsatilmaydi** (V1 oddiy: gapirish, qo'yib yuborish, matn tushadi).
- Daraja ko'rsatkichi (level meter) renderer ichida hisoblanadi (AudioWorklet'da RMS), IPC kerak emas.
- Audio diskka yozilmaydi: PCM faqat renderer, main va utility xotirasida. Sessiya tugagach buferlar `fill(0)` qilinadi, ammo JS'da xotiradan to'liq o'chirish kafolatlanmaydi, shuning uchun hujjatda faqat "diskka yozilmaydi" deyiladi.
- `utilityProcess` bo'sh turganda (taklif: 5 daqiqa) o'ldiriladi; keyingi bosishda qayta ishga tushadi. Birinchi bosishda model yuklash vaqti **[sinalmagan]**, 2a da o'lchanib hisobotga yoziladi.

### 2.5. Qaysi fayllar qo'shiladi / o'zgaradi

| Fayl                                                                                          | O'zgarish                                                                                                                                                                  | Egasi                  |
| --------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| `apps/desktop/src/main/voice/permission.ts` (yangi)                                           | Sof funksiya `isAppMicRequest(...)` va ikkala handler'ni o'rnatuvchi `installMicPermission(session, ...)` (§3)                                                             | Runtime                |
| `.../main/voice/service.ts` (yangi)                                                           | `VoiceService`: sessiya holati, chunk chegaralari, bitta faol sessiya, bo'sh turish taymeri, `SttEngine` porti                                                             | Runtime                |
| `.../main/voice/sttProcess.ts`, `.../main/voice/sttWorker.ts` (yangi)                         | `utilityProcess` boshqaruvi (ishga tushirish, bo'sh turganda o'ldirish, qulaganda qayta tiklash) va uning kirish nuqtasi (koffi + libvosk)                                 | Runtime                |
| `.../main/voice/vosk.ts` (yangi)                                                              | libvosk uchun `koffi` o'rami (~8 funksiya), `vosk_set_log_level(-1)`                                                                                                       | Runtime                |
| `.../main/voice/models.ts` (yangi)                                                            | Katalog `{lang, name, url, bytes, sha256, unpackedBytes, license, beta}`; yo'llar `<userData>/voice/models/`; "o'rnatilgan" tekshiruvi                                     | Runtime                |
| `.../main/voice/download.ts`, `.../main/voice/unzip.ts` (yangi)                               | Yuklash + xesh + chegaralar + ochish (§7)                                                                                                                                  | Runtime                |
| `apps/desktop/src/main/index.ts`                                                              | 116-qatordagi `setPermissionRequestHandler(... done(false))` ni `installMicPermission(...)` bilan almashtirish; `VoiceService` yaratish, `before-quit` da to'xtatish       | Runtime                |
| `.../main/voice/ipc.ts` (yangi; yoki `main/agents/ipc.ts`)                                    | `voice.*` buyruqlari va `voice:chunk` kanali; yuboruvchi (`event.senderFrame`) tekshiruvi                                                                                  | Runtime                |
| `apps/desktop/src/preload/index.ts`                                                           | Oq ro'yxatli `voice` ko'prigi: `invoke(cmd)`, `sendChunk(ArrayBuffer)`, `onEvent`                                                                                          | Runtime                |
| `packages/shared/src/voice.ts` (yangi), `agents.ts`, `index.ts`                               | `voiceCommands` (zod) va hodisalar; `settings.get/set` ga `voiceLang`, `voiceAutoSend` (ixtiyoriy maydonlar); `docs/CONTRACT.md` yangilanadi                               | Runtime                |
| `.../renderer/chat/voiceButton.ts`, `voiceCapture.ts` (yangi)                                 | Tugma holat mashinasi, mikrofon yozuvi, daraja                                                                                                                             | UI                     |
| `.../renderer/chat/voiceInsert.ts` (yangi)                                                    | Matnni kursor joyiga qo'yish (sof funksiya)                                                                                                                                | UI                     |
| `.../renderer/chat/pcm-worklet.js` (yangi, alohida fayl)                                      | AudioWorklet: Float32 → Int16, ~100 ms bo'laklar, RMS. `blob:` URL **ishlatilmaydi** (CSP `script-src 'self'` o'zgarmasin; paketlanganda yuklanishi 2a/2c da tekshiriladi) | UI                     |
| `.../renderer/chat/chatView.ts`, `renderer/index.html`                                        | Yozish maydoni yoniga mikrofon tugmasi, til belgisi, daraja chizig'i, yuklash roziligi dialogi                                                                             | UI                     |
| `.../renderer/styles/chat.css`, `dialogs.css`                                                 | Stil (qora fon, faqat amber urg'u, ichma-ich karta yo'q)                                                                                                                   | UI                     |
| `.../renderer/i18n/locales/{uz,en,ru}.json`                                                   | `voice.*` matnlari uch tilda                                                                                                                                               | UI                     |
| `.../renderer/ipc/demoBridge.ts`, `renderer/app/menu.ts`, `renderer/app/labels.ts`            | Demo ko'prik `voice.*` va yangi sozlamalar; menyuda "Ovoz: avtomatik yuborish" belgisi                                                                                     | UI                     |
| `apps/desktop/test/voice-*.test.ts`, `renderer-voice-*.test.ts` (yangi)                       | §10                                                                                                                                                                        | Runtime / UI           |
| `LICENSES.md`                                                                                 | Vosk modellari, libvosk, koffi qatorlari (§7.5)                                                                                                                            | Runtime                |
| `docs/guide/{uz,en,ru}/voice.md`, `docs/reports/ptt.md` (yangi)                               | Foydalanish hujjati, yakuniy hisobot (1440x900 va 375px skrinshot)                                                                                                         | Runtime / UI           |
| `apps/desktop/package.json`, `pnpm-workspace.yaml` (`allowBuilds`), `electron.vite.config.ts` | `koffi` bog'liqligi, `asarUnpack` (koffi, `resources/vosk/`), `utilityProcess` uchun alohida kirish nuqtasi (`sttWorker`) va tashqi (external) modul sozlamasi             | **Release** (kelishuv) |
| `README.md` ("Maxfiylik"), `docs/install.md`, `.github/workflows`                             | "Ilova tashqi so'rov yubormaydi" jumlasi endi to'g'ri emas (model yuklash). libvosk'ni xesh bilan CI'da yuklash qadami. macOS uchun `NSMicrophoneUsageDescription` (E3)    | **Release** (kelishuv) |

Release egasiga tegishlilarga tegmayman: `docs/contract-requests/runtime-voice-release.md` yozaman. `electron.vite.config.ts` va `pnpm-workspace.yaml` jadvalda aniq egasi yo'q: §11-savol 8.

## 3. Mikrofon ruxsati

**Hozir** (`main/index.ts:116`): `session.defaultSession.setPermissionRequestHandler((_contents, _permission, done) => done(false))`: hamma ruxsat rad. `setPermissionCheckHandler` o'rnatilmagan.

**Taklif.** `done(true)` faqat quyidagilarning **hammasi** bajarilsa; boshqa hamma holatda `done(false)`:

1. `permission === 'media'`;
2. `details.mediaTypes` aniq `['audio']` (kamera `video` va ekran yozish `display-capture` rad);
3. `details.isMainFrame === true`;
4. `webContents` bosh oynaning `webContents`'i (boshqa `webContents` emas);
5. `details.requestingUrl`: paketlangan ilovada ilovaning o'z `index.html` fayli (`pathToFileURL(join(__dirname, '../renderer/index.html')).href`, `#`/`?` siz), dev rejimida `ELECTRON_RENDERER_URL` ning aniq origin'i.

`setPermissionCheckHandler` ham xuddi shu predikat bilan (`navigator.permissions.query` va qurilma ro'yxati so'rovlari uchun). Ikkalasi bitta sof funksiyadan chaqiriladi, shunda ular ajralib ketmaydi.

**Xavf va nega yetarli:**

- Boshqa sahifalar/oynalar: `setWindowOpenHandler` rad, `will-navigate` bekor, `will-attach-webview` bekor (`index.ts` 101-104); iframe: CSP `frame-src 'none'`. Predikatdagi 3-5 shartlar shularning ustiga ikkinchi qatlam. Tashqi URL ilovaga yuklanmaydi, shuning uchun u yerdan so'rov kelmaydi; kelsa, 5-shart rad etadi.
- `file://` origin barcha lokal fayllar uchun bitta: shu sababli origin emas, **aniq fayl yo'li** solishtiriladi.
- **Qolgan xavf (halol):** bosh oynadagi kod (masalan, XSS bo'lsa) `getUserMedia` ni foydalanuvchi bosmasdan ham chaqira oladi, handler "bosilganmi" ni bilmaydi. Kamaytirish: (a) CSP qattiq (`script-src 'self'`, `connect-src 'none'`); (b) yozilgan audio renderer'dan chiqishning yagona yo'li bizning `voice:chunk` kanali, uni main **faqat faol sessiya** bo'lsa va chegaradan oshmasa qabul qiladi (sessiya `voice.begin` bilan ochiladi, 60 soniyada main o'zi yopadi); (c) mikrofon faqat tugma bosilganda ochiladi, qo'yib yuborilganda treklar `stop()` qilinadi (OS indikatori o'chadi); (d) renderer allaqachon yuqori vakolatli (`answerPermission` va hk. chaqira oladi), ya'ni bu yangi toifadagi xavf emas, lekin **eshitish** vakolati qo'shiladi. Egasi shuni qabul qilishi kerak (§11-savol 3).
- OS darajasi: Linux'da (PipeWire/PulseAudio) Chromium odatda alohida so'ramaydi; macOS (`askForMediaAccess`, Info.plist matni) va Windows (maxfiylik sozlamasi) **[sinalmagan]**, E3 gacha.

## 4. Holatlar

Bitta tugma, bitta holat mashinasi (`voiceButton.ts`; sof o'tishlar, `SttEngine`/`getUserMedia` soxta bilan sinaladi):

| Holat          | Ma'nosi                                    | Ko'rinishi                                                                            | Qanday chiqiladi                                                                       |
| -------------- | ------------------------------------------ | ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `unavailable`  | libvosk yo'q (dev build, boshqa platforma) | Tugma o'chiq, `title`: sababi                                                         | Yo'q (qayta yuklash)                                                                   |
| `no-model`     | Tanlangan til modeli o'rnatilmagan         | Tugma faol, belgisi "yuklash kerak"; bosilsa rozilik dialogi (§7)                     | Yuklash boshlanadi                                                                     |
| `downloading`  | Model yuklanmoqda                          | Chiziq (progress, %) + "Bekor qilish"                                                 | Tugadi → `ready`; xato/bekor → `no-model` (+ xato matni)                               |
| `ready`        | Hammasi tayyor                             | Mikrofon belgisi, til belgisi                                                         | Bosildi → `starting`                                                                   |
| `starting`     | Ruxsat/mikrofon ochilmoqda                 | Belgi "kutilmoqda" (hali yozmayapti)                                                  | Oqim tayyor → `listening`; rad/topilmadi → `error`; qo'yib yuborildi → bekor, `ready`  |
| `listening`    | Yozilmoqda                                 | Amber urg'u, **daraja chizig'i**, taymer; "tinglayapti" faqat oqim **jonli** bo'lgach | Qo'yib yuborildi → `transcribing` (yoki "qisqa" maslahati → `ready`); Esc/blur → bekor |
| `transcribing` | Yakuniy natija kutilmoqda                  | Aylanuvchi belgi, tugma bosilmaydi                                                    | Natija → matn qo'yiladi → `ready`; xato → `error`                                      |
| `error`        | Vaqtinchalik xato                          | Qisqa matn (`role="alert"`), `chat.error` uslubida                                    | Keyingi bosish yoki 6 soniya → `ready`/`no-model`                                      |

Xato kodlari: `mic-denied`, `mic-not-found`, `mic-busy`, `engine-crash`, `model-corrupt`, `download-failed`, `no-speech`, `too-short` (xato emas, maslahat). Har biri uch tilda.

### Bosib turish / qo'yib yuborish semantikasi

- **Sichqoncha/sensor:** `pointerdown` + `setPointerCapture` (tugmadan tashqariga sudralsa ham yozuv davom etadi); `pointerup` yoki `pointercancel` = qo'yib yuborish.
- **Klaviatura (a11y):** fokusdagi tugmada `Space`/`Enter` bosib turish; takrorlanadigan `keydown` (`e.repeat`) e'tiborsiz; `keyup` = qo'yib yuborish. Global tezkor tugma **hozir yo'q** (§11-savol 6).
- **Esc** = bekor: yozilgan ovoz tashlanadi, matn qo'yilmaydi.
- **Oyna fokusni yo'qotsa (`blur`) yoki yashirilsa (`visibilitychange`)** = bekor (foydalanuvchi bilmagan holda yozilib qolmasin).
- **Tugma tez qo'yib yuborildi** (oqim hali ochilmagan): sessiya bekor, treklar yopiladi.
- `transcribing` paytida yangi bosish e'tiborsiz (bir vaqtda bitta sessiya). Boshqa chat vazifalari bloklanmaydi.
- **Minimal uzunlik: 400 ms** (6400 namuna = 12 800 bayt). Qisqasi tasodifiy bosish: matn qo'yilmaydi, "Bosib turing va gapiring" maslahati. Qiymat **[sinalmagan]**, 2-bosqichda real bosishlar bilan sozlanadi.
- **Maksimal uzunlik: 60 soniya** (1 920 000 bayt PCM). 50-soniyada taymer ogohlantiradi; 60 da main o'zi sessiyani yopadi va shu paytgacha yozilganini dekodlaydi, renderer "chegaraga yetdi" deydi. Spike faqat 20 soniyalik namunalarni o'lchadi; 60 soniya **[sinalmagan]**.
- Ovoz juda past (butun yozuv bo'ylab RMS shovqin darajasida): `no-speech`, matn qo'yilmaydi.
- Mikrofon har bosishda ochilib, qo'yib yuborilganda yopiladi (maxfiylik). Birinchi so'zning boshi kesilishi mumkin (ochilish kechikishi **[sinalmagan]**, 2a da o'lchanadi); shuning uchun "tinglayapti" oqim jonli bo'lgandan keyin ko'rsatiladi.

## 5. Til

- Ovoz tili: **alohida sozlama** `voiceLang` (`uz`/`ru`/`en`, `settings.set` ning qat'iy sxemasiga ixtiyoriy maydon). Qiymat yo'q bo'lsa interfeys tili (`locale`) olinadi; foydalanuvchi qo'lda tanlagach interfeys tiliga bog'lanmaydi.
- Qo'lda almashtirish: yozish maydoni yonidagi kichik til belgisi (`UZ`/`RU β`/`EN`), bosilsa uch variantli ro'yxat. Almashtirilgan til modeli o'rnatilmagan bo'lsa holat `no-model`.
- Bir vaqtda **bitta model** xotirada; til almashganda recognizer qayta quriladi (model yuklash vaqti **[sinalmagan]**).
- **Ru "beta" belgisi** (spike: WER 15%, "разделите"→"родили" kabi ma'noni buzadigan xatolar): (1) til ro'yxatida va yozish maydoni yonidagi belgida `RU β`, (2) yuklash roziligi dialogida "Beta: sifat past, natijani tekshiring", (3) `title`/tooltip. Har natijada chiqmaydi. "Beta" so'zi uch tilda tarjima qilinadi.
- Vosk chiqishi **bosh harf va tinish belgisiz** (spike'dagi WER ham shunday o'lchangan). Hujjatda va dialogda aytiladi; avtomatik bosh harf: §11-savol 9.

## 6. Natija chat maydoniga

- Matn `textarea[name="text"]` ga **kursor joyiga** qo'yiladi (tanlangan qism almashtiriladi), mavjud matn o'chirilmaydi. Oldida/ketida bo'shliq yo'q bo'lsa, kerak joyida bitta bo'shliq qo'shiladi; boshi/oxiri trim. Qo'yilgach `input` hodisasi chiqadi, fokus `textarea` ga qaytadi; `#live` orqali "Ovozdan matn qo'yildi" e'lon qilinadi.
- `maxlength=20000`: sig'masa so'z chegarasida qirqib qo'yiladi va "qisman qo'yildi" maslahati chiqadi (ovoz yo'qolmasin).
- **"Avtomatik yuborish" standart O'CHIQ** (`voiceAutoSend`, menyuda belgi). Yoqilgan bo'lsa ham: faqat `chat` rejimida, **`command` rejimida hech qachon** (u reja ochadi; 9-15% xatoli matndan reja yaratilmasin; cli-plan'dagi `send` bilan bir xil qoida).
- Ovozdan matn Claude'ga **yozilgan matn kabi** ketadi (README "Maxfiylik": so'rovlar Anthropic'ga yuboriladi). Hujjatda ochiq yoziladi: **ovoz** tashqariga chiqmaydi, **matn** esa yuborilganda chiqadi.

## 7. Model yuklash va xavfsizlik

### 7.1. Katalog (manba **[o'lchandi]**: `alphacephei.com/vosk/models` sahifasi va HEAD)

| Til | Model                         | Zip (Content-Length) | Ochilgan (`du -sb`) | Fayllar | Litsenziya (sahifada) |
| --- | ----------------------------- | -------------------- | ------------------- | ------- | --------------------- |
| uz  | `vosk-model-small-uz-0.22`    | 51 061 189 bayt      | 106.8 MB            | 14      | Apache 2.0            |
| en  | `vosk-model-small-en-us-0.15` | 41 205 931 bayt      | 70.9 MB             | 14      | Apache 2.0            |
| ru  | `vosk-model-small-ru-0.22`    | 46 236 750 bayt      | 91.3 MB             | 14      | Apache 2.0            |

URL: `https://alphacephei.com/vosk/models/<model>.zip`. Model `README` fayllarida litsenziya matni **yo'q** (faqat tavsif/WER; en'da "Copyright 2020 Alpha Cephei Inc"): litsenziya manbasi model ro'yxati sahifasi; `LICENSES.md` ga sahifa havolasi bilan yoziladi, egasi tasdiqlaydi (§11-savol 4). Modellar spike'dagilar bilan bir xil nom va versiya. Uchalasi birga ≈139 MB zip / ≈269 MB diskda; foydalanuvchi odatda bittasini oladi.

### 7.2. Oqim

1. **Rozilik dialogi** (renderer, uch tilda): til, hajm (zip va diskdagi), manba (`alphacephei.com`), litsenziya (Apache-2.0), ru uchun "beta", "Ovoz yuborilmaydi; faqat model fayli yuklanadi". Tugmalar: "Yuklash" / "Bekor". Rozilikdan oldin **hech qanday tarmoq so'rovi yo'q**.
2. Yuklash **main** jarayonida (`node:https`), shuning uchun renderer CSP o'zgarmaydi (`connect-src 'none'` qoladi).
3. Faqat `https:`; faqat katalogdagi aniq URL (renderer URL bera olmaydi: faqat `lang` yuboradi). Redirect faqat **shu xostga** (`alphacephei.com`), ko'pi bilan 3 ta; boshqa xost yoki `http:` rad.
4. Diskdagi bo'sh joy tekshiriladi (`fs.statfs`): kamida `zip + ochilgan + 20%`.
5. Oqim `<userData>/voice/tmp/<lang>.zip.part` ga yoziladi va **shu paytda** sha256 hisoblanadi. Qattiq chegara: katalogdagi hajm + 1 MB dan oshsa to'xtatiladi (yolg'on `Content-Length` ham, cheksiz oqim ham). 30 soniya hech narsa kelmasa vaqt tugadi.
6. **Xesh tekshiruvi ochishdan OLDIN**: katalogdagi pinlangan sha256 bilan mos kelmasa fayl o'chiriladi, ochilmaydi, xato `model-corrupt` ("fayl kutilgan fayl emas").
7. Ochish: vaqtinchalik papkaga (`<model>.tmp`), so'ng `rename` bilan `<userData>/voice/models/<model>`; oxirida `.ok` belgisi (ichida xesh). Ochilmagan yoki `.ok` siz papka "o'rnatilmagan" hisoblanadi.
8. **Bekor qilish:** `AbortController`; `.part` va `.tmp` o'chiriladi, holat `no-model`. Ilova yopilsa ham shu tozalash (`before-quit`). Qayta boshlanganda yarim fayllar topilib o'chiriladi (faqat `<userData>/voice/tmp`, boshqa joyga tegilmaydi).
9. Yuklash xatosi (tarmoq yo'q, vaqt tugadi, disk to'ldi, xesh mos emas, rad etilgan redirect) → `download-failed`/`model-corrupt` + tushunarli matn, "Qayta urinish" tugmasi. Qisman davom ettirish (resume) 1-versiyada **yo'q**.
10. Modelni o'chirish (sozlamada): faqat o'zimiz yaratgan `<userData>/voice/models/<model>` papkasi.

### 7.3. Xesh qayerdan keladi (muhim cheklov)

`alphacephei.com` sahifasida xesh (sha256/md5/checksum) **topilmadi** **[o'lchandi]**. Shuning uchun xeshni biz o'zimiz belgilaymiz: 2-bosqichda uchala zip'ni **bir marta** yuklab (egasi ruxsati bilan, §11-savol 1) sha256 hisoblab, `models.ts` ga qat'iy yozaman. Bu "birinchi ko'rishga ishonch" (TOFU): fayl bizning yuklaganimiz bilan bir xil ekanini kafolatlaydi, alphacephei'ning o'zi tomonidan o'zgartirilmaganini emas. HEAD'dagi `Last-Modified` sanalari (2020-12, 2021-10, 2023-01) fayllar uzoq vaqt o'zgarmaganini ko'rsatadi **[o'lchandi]**, bu ishonchni oshiradi, isbot emas.

### 7.4. Zip-bomba va yo'l hujumlaridan himoya (chuqur himoya)

Xesh to'g'ri bo'lsa fayl aynan biz ko'rgan fayl: bomba yoki `..` yo'li bo'lishi mumkin emas. Shunga qaramay ochuvchi qattiq bo'ladi (testlanadi, §10):

- Yangi bog'liqlik **qo'shilmaydi**: `node:zlib` (`inflateRaw`) bilan ~100 qatorli qat'iy o'quvchi (`unzip.ts`). Transitiv `unzipper` lockfile'da bor, lekin u tasdiqlangan bog'liqlik emas va ishlab chiqarish paketiga kirmaydi.
- Yozuvlar soni ≤ 64 (modelda 14 fayl **[o'lchandi]**); jami ochilgan hajm ≤ 150 MB (eng kattasi 106.8 MB) va katalogdagi `unpackedBytes` dan 10% dan ko'p oshmasligi; har yozuvning real (sarlavhaga ishonmasdan, oqimda sanalgan) hajmi sarlavhadagidan oshmasligi; siqish nisbati > 20:1 rad.
- Yo'l: mutlaq (`/`, `C:`), `..`, `\`, bo'sh, NUL rad; yagona kutilgan yuqori papka (`<model>/`); symlink/qurilma/ZIP64/shifrlangan/ko'p qismli rad; takroriy yo'l rad; faqat oddiy fayl va papka.
- Yozish: chiqish yo'li `path.resolve` dan keyin vaqtinchalik papka ichida ekani tekshiriladi; fayllar `0600`, papkalar `0700`.
- Ochilgandan keyin: `am/final.mdl`, `conf/model.conf`, `graph/`, `ivector/` mavjudligi (model tuzilmasi **[o'lchandi]**: `am conf graph ivector README`).

### 7.5. Litsenziyalar (`LICENSES.md` ga)

- Vosk modellari (uz/en/ru small): Apache-2.0, manba model ro'yxati sahifasi. Repoga **qo'shilmaydi** (foydalanuvchi yuklaydi).
- libvosk (Alpha Cephei): Apache-2.0 (V0 hisoboti va `vosk` paketi metadata'sidan). Ichiga statik bog'langan uchinchi tomon kutubxonalar bildirishnomalari **[sinalmagan]**, AppImage ichiga kirsa 2a da tekshiriladi.
- `koffi`: MIT (`LICENSE.txt` o'qildi).
- Yangi grafika/shrift/rasm yo'q (tugma belgisi kodda chiziladi, `packages/world` uslubida).

## 8. Maxfiylik va jurnal

- Ovoz: faqat xotira; hech qayerga yuborilmaydi; diskka yozilmaydi (model fayllari bundan mustasno).
- `agentlounge.log`: faqat meta: `voice start lang=uz`, `voice end ms=3200 bytes=102400`, `voice result chars=41` (**uzunlik**, matn emas), `voice error code=mic-denied`, `voice download uz ok|failed`. **Yozilmaydi:** matn, qisman matn, ovoz, xesh (`redact` 32+ belgili hex'ni baribir yashiradi), foydalanuvchi yo'li (`~` ga almashadi).
- `utilityProcess` ning `stdout`/`stderr` si jurnalga **ulanmaydi** (libvosk/Kaldi yozishi mumkin); `vosk_set_log_level(-1)`.
- Qulash hisobotlari: `crashReporter` loyihada ishlatilmaydi (`grep` **[o'lchandi]**: topilmadi). Utility jarayon qulasa faqat `engine-crash` kodi va chiqish kodi jurnalga tushadi.
- Test: soxta STT matni sifatida kontrol qator (masalan `SENTINEL-voice-text-7731`) beriladi; jurnal fayli va barcha `logger.*` chaqiruvlarida bu qator **yo'qligi** tekshiriladi.

## 9. Bosqichlar (tasdiqdan keyin)

- **2a. Dvigatel texnik sinovi (kichik, tashlab yuborilishi mumkin):** `koffi` + libvosk `utilityProcess` ichida (dev Electron'da, so'ng paketlangan AppImage'da) yuklanadimi; `allowBuilds`/`minimumReleaseAge` bilan o'rnatish; model yuklash va birinchi tanish vaqti; **ilova darajasida RSS** (spike'da o'lchanmagan edi); AudioWorklet'ning CSP ostida o'z fayldan yuklanishi. Natija salbiy bo'lsa to'xtab, rejaga qaytaman va egasiga aytaman: B yo'li (`vosk-browser`) CSP o'zgarishini talab qiladi, shuning uchun egasi qarorisiz boshlanmaydi.
- **2b.** `packages/shared` (`voice.ts`, sozlamalar) + main (`permission.ts`, `service.ts`, `models.ts`, `download.ts`, `unzip.ts`, `sttProcess.ts`, `vosk.ts`) + testlar.
- **2c.** Renderer (tugma, holat mashinasi, rozilik dialogi, i18n, stil, demoBridge) + testlar.
- **2d.** Hujjat, `LICENSES.md`, `docs/contract-requests/runtime-voice-release.md`, hisobot `docs/reports/ptt.md` (buyruq natijalari raqamlar bilan, 1440x900 va 375px skrinshot).

Tekshiruv: `pnpm install --frozen-lockfile && pnpm typecheck && pnpm test && pnpm build` (+ loyihadagi `lint` va `format:check`); `pnpm` topilmasa `npx pnpm@12.25.1 ...`.

## 10. Test rejasi (haqiqiy mikrofonsiz va haqiqiy `claude`siz)

Vitest (loyihadagi bilan bir xil). Fayl testlari `mkdtemp` ichida; haqiqiy `~/.config` va `~/.claude` ga tegilmaydi. `SttEngine` porti soxta (`FakeStt`): berilgan baytlar uzunligiga qarab oldindan belgilangan matn qaytaradi, kechiktirish/xato/qulash simulyatsiyasi bor.

| Qism                           | Holatlar                                                                                                                                                                                                                                                                                                                |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ruxsat predikati (sof)         | `media`+`['audio']`+asosiy freym+bosh oyna+o'z `file://` yo'li → ruxsat; `video`, `['audio','video']`, `display-capture`, `notifications`, `geolocation` → rad; iframe; boshqa `webContents`; boshqa `file://` yo'l; `https://...` URL; `#`/`?` bilan o'z yo'li; dev origin faqat dev'da; `check` handler xuddi shunday |
| `VoiceService`                 | bitta faol sessiya (ikkinchi `begin` rad); sessiyasiz `chunk` tashlanadi; 60 soniyadan oshganda avto-yopish; chunk o'lchami chegarasi; `end` natijasi; bekor; sessiya tugagach tozalash; `FakeStt` qulashi → `engine-crash`, keyingi sessiya qayta tiklaydi; bo'sh turish taymeri (soxta soat)                          |
| Tugma holat mashinasi          | har o'tish (§4 jadvali); tez qo'yib yuborish (oqim ochilmasdan); `< 400 ms` → maslahat; blur/Esc → bekor; `transcribing` paytida bosish e'tiborsiz; `Space` takrori; pointer capture yo'qolishi; xato → `ready`; `unavailable`/`no-model`                                                                               |
| Matn qo'yish (sof)             | bo'sh maydon; o'rtada kursor; tanlangan matn almashadi; bo'shliq qoidasi; `maxlength` da qirqish; juda uzun; bo'sh natija; avtomatik yuborish: `chat` yuboradi, `command` hech qachon, standart o'chiq                                                                                                                  |
| Katalog                        | hajm/xesh maydonlari to'g'ri formatda; faqat `https://alphacephei.com/` URL                                                                                                                                                                                                                                             |
| Yuklash (lokal HTTP server)    | muvaffaqiyat (kichik soxta zip, soxta katalog); **xesh mos emas** → o'chiriladi, ochilmaydi; **hajmdan oshdi**; **yolg'on `Content-Length`**; **bekor**: `.part` o'chdi; boshqa xostga redirect rad; `http:` rad; vaqt tugashi; disk yetmasligi (soxta `statfs`); qayta boshlashda yarim fayllarni tozalash             |
| Ochuvchi (testda yasalgan zip) | to'g'ri zip; `../` va mutlaq yo'l; symlink; takroriy nom; 64 dan ko'p yozuv; **zip-bomba** (kichik zip, katta oqim) hajm chegarasida to'xtaydi; ZIP64/shifrlangan rad; noto'g'ri yuqori papka; kerakli fayl yo'q (`am/final.mdl`) → o'rnatilmagan                                                                       |
| Jurnal                         | kontrol qator (`SENTINEL-voice-text-7731`) jurnalda va `logger` chaqiruvlarida yo'q; faqat meta qatorlar                                                                                                                                                                                                                |
| Shartnoma/i18n                 | `voice.*` buyruqlari zod'da qat'iy (`strictObject`); `settings.set` yangi maydonlar; preload oq ro'yxati noma'lum buyruqni rad etadi; `voice.*` kalitlari `uz`/`en`/`ru` da bor (mavjud `renderer-i18n-locales` testi kabi); `demoBridge`; **`csp.test.ts` o'zgarmaydi va o'tadi**                                      |

**Sinalmaydi (va sababi):**

- Paketlangan **AppImage'da mikrofon** va haqiqiy `getUserMedia`: CI'da qurilma yo'q; qo'lda sinov, egasi bilan.
- **Tugma holatlari** haqiqiy qurilmada (sensor, haqiqiy bosib turish, ochilish kechikishi, birinchi so'z kesilishi): faqat sof mantiq sinaladi, qurilma qismi qo'lda.
- Haqiqiy `libvosk` va `koffi` CI'da: ikkilik CI'da yo'q; haqiqiy dvigatel faqat 2a da qo'lda va (egasi ruxsatida) haqiqiy WAV bilan.
- macOS va Windows: ruxsat so'rovi, `NSMicrophoneUsageDescription` (Release), E3 gacha.
- Haqiqiy model yuklash tarmog'i: avtomatik testlarda faqat lokal soxta server; haqiqiy yuklash 2-bosqichda xesh hisoblash uchun (§11-savol 1).
- Shovqin, aksent, 60 soniyalik gap, aralash til, 3 ta `claude` sessiyasi bilan bir vaqtda xotira: spike ham o'lchamagan.
- Vosk sifati (WER) qayta o'lchanmaydi: spike natijasi qabul qilingan. `~/Desktop` dagi ovoz fayllari 2-bosqichda ham **ruxsatsiz o'qilmaydi** (§11-savol 5).

## 11. Tavsiya, xavflar, ochiq savollar

**Tavsiya (qisqa):** STT `utilityProcess` ichida libvosk + `koffi` (o'zimizning ~8 funksiyali o'ram), ovoz main orqali oqim bilan; yagona yangi npm paket `koffi` (MIT); libvosk AppImage ichida, xesh bilan pinlangan; modellar rozilik bilan, xesh va qat'iy ochuvchi bilan yuklanadi; ruxsat faqat o'z oynamiz, faqat `audio`, aniq fayl yo'li; avtomatik yuborish o'chiq va `command` rejimida hech qachon yo'q.

**Xavflar:**

1. `koffi` + libvosk Electron 45 `utilityProcess`/AppImage ichida ishlashi **hali isbotlanmagan**: 2a qadami aynan shu uchun, birinchi bo'ladi.
2. Xesh TOFU (§7.3): alphacephei xesh bermaydi.
3. Bosh oynadagi kod mikrofonni bosishsiz ochishi mumkin (§3 "qolgan xavf").
4. "Ilova tashqi so'rov yubormaydi" va'dasi buziladi (`index.ts` izohi va README): README yangilanishi shart (Release).
5. Sifat: uz 9.1%, en 11.5%, ru 15.0% **bitta odam, bitta jumla**; tinish va bosh harf yo'q; foydalanuvchi natijani tekshirishi kerak. Avtomatik yuborish shuning uchun o'chiq.
6. Xotira: dvigatel ~200-264 MB (alohida o'lchov); ilova + 3 `claude` bilan **o'lchanmagan**. Bo'sh turganda o'ldirish bilan kamaytiriladi.
7. `koffi` 3.5.0 bugun chiqqan, o'rnatish skripti bor: versiya tanlovi va `allowBuilds` 2a da hal qilinadi.
8. Birinchi bosishda mikrofon ochilishi va model yuklash kechikishi **[sinalmagan]**.

**Egasidan kerak bo'lgan qarorlar:**

1. **2-bosqichda uchala model zip'ini (≈139 MB jami) bir marta yuklashga ruxsat** (xeshni hisoblash va katalogga yozish uchun; repoga qo'shilmaydi, tekshiruvdan keyin o'chiriladi). Ruxsatsiz xesh qo'yib bo'lmaydi.
2. **libvosk qanday yetkaziladi:** AppImage ichida (tavsiya) yoki modellar bilan birga yuklab (§2.3).
3. **Mikrofon ruxsati** §3 dagi shartlar va "qolgan xavf" bilan qabul qilinadimi?
4. **Litsenziya manbasi:** model litsenziyasi (Apache-2.0) faqat model ro'yxati sahifasida yozilgan, model `README` fayllarida emas. Shu yetarlimi yoki alohida tasdiq kerakmi?
5. **`~/Desktop` dagi ovoz fayllari** (`olam-voice-*.wav`): 2a da haqiqiy dvigatelni sinash uchun o'qilsinmi? Rad etsangiz, sinov faqat soxta/sintetik namuna bilan bo'ladi.
6. **Global tezkor tugma** (masalan, `Ctrl+Shift+Space`) keyingi versiyaga qoldiriladimi? Hozirgi reja: faqat tugma + fokusdagi Space/Enter.
7. **Oqimli (tavsiya) yoki buferli** yuborish? Buferli yo'l soddaroq (bitta `invoke`, kamroq kontrakt), lekin 60 soniyalik gapda kutish ~2-3.5 s (RTF'dan hisoblangan, **[sinalmagan]**) va chegarani main emas, yuk hajmi bilan majburlaydi.
8. **Egalik:** `apps/desktop/electron.vite.config.ts` (qo'shimcha kirish nuqtasi) va `pnpm-workspace.yaml` (`allowBuilds`) o'zgarishini men qilamanmi yoki Release agentiga so'rov (`docs/contract-requests/runtime-voice-release.md`) yozaymi?
9. **Bosh harf:** natijaning birinchi harfini (bo'sh maydonda) avtomatik bosh harfga o'tkazamizmi? Hozir: yo'q, Vosk chiqishi o'zgartirilmaydi.
10. **Ru "beta"** shundayligicha qabul qilinadimi (spike tavsiyasi) yoki ru ni 1-versiyadan chiqarib tashlaymizmi?

Tasdiqdan keyin 2-bosqich shu reja bo'yicha; rejadan chetga chiqish kerak bo'lsa (ayniqsa 2a salbiy chiqsa) avval so'rayman.
