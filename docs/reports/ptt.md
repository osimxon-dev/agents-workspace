# Ovozli kiritish (PTT), 2-bosqich: hisobot

Sana: 2026-12-10. Branch: `agent/voice-ptt`, asos: `origin/main` @ `5c1fcad` (reja PR #78 birlashtirilgan). Reja: `docs/reports/ptt-plan.md`. Egasi 2026-12-09 da 10 qarorni tasdiqladi; ular §1 da.

## 1. Egasi qarorlari va qanday bajarildi

| Qaror                                                               | Bajarilishi                                                                                                                                                                                                |
| ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Uchala zip'ni bir marta yuklab xesh hisoblash                       | Bajarildi (§3.1). Xeshlar `apps/desktop/src/main/voice/catalog.ts` da. Zip'lar vaqtinchalik papkada qoldi, repoga kirmadi.                                                                                 |
| libvosk AppImage ichida                                             | Bajarildi: `resources/vosk/libvosk.so`, `asarUnpack`, `pnpm fetch:libvosk` (xesh bilan). Haqiqiy `dist:linux` da tekshirildi (§3.4).                                                                       |
| Mikrofon ruxsati va "qolgan xavf"                                   | Bajarildi, xavf §5 da ochiq yozilgan.                                                                                                                                                                      |
| Litsenziya manbasi alphacephei.com                                  | `LICENSES.md` ga yozildi; **modellarning o'z `README` fayllarida litsenziya matni yo'qligi** ham aytilgan (§6).                                                                                            |
| `~/Desktop` dagi WAV'lar 2a sinovida                                | Ishlatildi (uz, en) fayllar mavjud paytida; keyin fayllar yo'qolgan (§7). Ovoz fayllari repoga kirmadi.                                                                                                    |
| Global tezkor tugma keyinroq                                        | Qilinmadi: faqat tugma (+ fokusdagi Space/Enter).                                                                                                                                                          |
| **Bufer bilan yuborish, oqim emas**                                 | Bajarildi: renderer yozuvni xotirada yig'adi, qo'yib yuborilganda bitta `voice.transcribe` chaqiriladi. **Rejadan farq:** rejadagi `voice:chunk` kanali va `voice.begin/end` **yo'q**, preload o'zgarmadi. |
| `electron.vite.config.ts`, `pnpm-workspace.yaml` faqat zarur bo'lsa | Zarur bo'ldi va kichik: §2 "Release ga tegishli o'zgarishlar" alohida ko'rsatilgan.                                                                                                                        |
| Bosh harf avtomatik qo'yilmasin                                     | Bajarildi: matn aynan aniqlanganidek tushadi (`voice-insert.test.ts`).                                                                                                                                     |
| Ru "beta" bilan                                                     | Bajarildi: til tanlagichda `RU β`, tooltip, yuklash dialogida "Beta: ..." matni.                                                                                                                           |

## 2. Nima qilindi

**Runtime** (`apps/desktop/src/main/voice/`, `packages/shared`):

- `unzip.ts`: qat'iy zip o'quvchi (yangi bog'liqliksiz): yo'l hujumi, symlink, shifrlangan, zip64, takroriy nom, yozuvlar soni, jami hajm, siqish nisbati, **yolg'on sarlavha** (oqimda sanaladi), crc.
- `download.ts`: faqat `https` + `alphacephei.com`, ≤3 redirect (faqat shu xostga), aniq hajm va sha256 (ochishdan oldin), 30 s jimlik, bekor qilish, bo'sh joy tekshiruvi, vaqtinchalik papka + `rename`, `.ok` belgisi, xatoda hamma yarim fayl o'chadi.
- `catalog.ts`, `models.ts`, `service.ts` (`VoiceService`: holat, bitta yuklash, bitta tanish, jurnalda faqat meta), `permission.ts`, `engine.ts`.
- `sttProcess.ts` + `sttWorker.ts` + `vosk.ts`: Electron `utilityProcess` ichida libvosk (`koffi` orqali 8 funksiya); 5 daqiqa bo'sh tursa o'ldiriladi, qulasa faqat shu jarayon o'ladi.
- `packages/shared`: `voice.ts` va 5 yangi buyruq, `settings` ga `voiceLang`/`voiceAutoSend`, 9 yangi xato sababi (`docs/contract-requests/runtime-voice.md`).
- `main/index.ts`: `setPermissionRequestHandler(... done(false))` o'rniga `installMicPermission`.

**UI** (`apps/desktop/src/renderer/`):

- `chat/voiceController.ts` (holat mashinasi, DOM'siz), `voiceModels.ts`, `voiceSettings.ts`, `voiceDeliver.ts`, `voiceTypes.ts`, `voiceLimits.ts`: sof mantiq.
- `chat/voiceView.ts` (pointer capture, Space/Enter, Esc, blur, `visibilitychange`), `voiceCapture.ts` + `public/pcm-worklet.js` (AudioWorklet **o'z faylidan**, CSP o'zgarmadi), `voiceInsert.ts`.
- `index.html` (tugma, `UZ / RU β / EN` tanlagich, daraja `<meter>`, rozilik dialogi, menyuda "Ovoz: avtomatik yuborish"), `styles/voice.css`, uch tilda 51 yangi matn (42 ovoz matni + 9 xato sababi), demo ko'prik.

**Hujjatlar:** `docs/guide/{uz,en,ru}/11-voice.md`, `LICENSES.md`, `docs/contract-requests/runtime-voice.md`, `runtime-voice-release.md`.

**Release ga tegishli o'zgarishlar** (kichik, alohida ko'rsating deb so'ralgan; hammasi `docs/contract-requests/runtime-voice-release.md` da):

1. `apps/desktop/package.json`: `+ "koffi": "^3.4.1"` (dependencies), `+ "fetch:libvosk"` (script), `+ "resources/vosk/**"` (asarUnpack).
2. `pnpm-workspace.yaml`: `allowBuilds` ga `koffi: false` (+2 qator, izoh bilan).
3. `apps/desktop/electron.vite.config.ts`: main uchun ikkinchi kirish nuqtasi `sttWorker`.
4. `knip.json`: `apps/desktop` uchun 2 kirish nuqtasi (aks holda `pnpm knip` 3 "ishlatilmagan fayl" va `koffi` ni xato deb topadi).
5. `.gitignore`: `apps/desktop/resources/vosk/`.

`README.md`, `docs/install.md`, `.github/workflows` ga **tegilmadi**: so'rov faylda (README "ilova tashqi so'rov yubormaydi" jumlasi model yuklash bilan o'zgaradi; CI da `fetch:libvosk` qadami).

## 3. O'lchovlar va buyruqlar

### 3.1. Yuklab olingan fayllar (bir martalik, egasi ruxsati bilan)

| Fayl                                     | Hajm (bayt) | sha256                                                             |
| ---------------------------------------- | ----------- | ------------------------------------------------------------------ |
| `vosk-model-small-uz-0.22.zip`           | 51 061 189  | `ffb77328df64f222a3fac6e368e0baff9dc1258f11b6b5ca5deaa82e5f688e6a` |
| `vosk-model-small-ru-0.22.zip`           | 46 236 750  | `961d5ff98a17f4aa6de69864d0aa71fa5bac682301d2b5d17a3f24c5c99a46d4` |
| `vosk-model-small-en-us-0.15.zip`        | 41 205 931  | `30f26242c4eb449f948e42cb302dd7a686cb29a3423a8367f99ff41780942498` |
| `vosk-linux-x86_64-0.3.45.zip` (libvosk) | 7 185 065   | `bbdc8ed85c43979f6443142889770ea95cbfbc56cffb5c5dcd73afa875c5fbb2` |

Hajmlar rejadagi `HEAD` o'lchovlari bilan bir xil. Har uchala model zip'ida **20 yozuv** (14 fayl + 6 papka). Ochilgan jami: uz 106 833 293, ru 91 289 240, en 70 898 967 bayt (`catalog.ts` dagi `diskBytes`). **Haqiqiy zip'lar `unzip.ts` bilan, ilovadagi aynan shu chegaralar bilan ochildi:** uchalasida 14 fayl, hajm e'lon qilinganiga **baytma-bayt teng**, 1.1-1.5 s.

Ru zip birinchi urinishda yarim yuklandi (vaqt chegarasi) va davom ettirib to'ldirildi; xesh faqat to'liq fayldan hisoblangan. Saboq: sekin serverda to'liq yuklash uzoq ketadi, shuning uchun ilovada umumiy vaqt chegarasi yo'q, faqat 30 soniyalik "jimlik" chegarasi bor.

### 3.2. 2a: dvigatel texnik sinovi (haqiqiy ovoz, Electron 45.5 `utilityProcess`, `koffi` 3.4.1 + libvosk 0.3.45)

| Til | Modelni yuklash | Tanish (20 s audio) | RTF   | Jarayon RSS | Matn                        |
| --- | --------------- | ------------------- | ----- | ----------- | --------------------------- |
| uz  | 759 ms          | 1335 ms             | 0.067 | 328 MB      | spike bilan bir xil xatolar |
| en  | 486 ms          | 2221 ms             | 0.111 | 267 MB      | spike bilan bir xil xatolar |
| ru  | 768 ms          | 1785 ms             | 0.089 | 313 MB      | spike bilan bir xil xatolar |

`koffi` orqali RTF spike'dagi Python o'lchovidan biroz yuqori; birinchi qo'ng'iroq sovuq. WER qayta hisoblanmadi: spike natijasi qabul qilingan, faqat matn xatolari bir xil ekani ko'zda tekshirildi. RSS **shu jarayonniki** (ilova + 3 `claude` bilan jami **o'lchanmagan**).

### 3.3. Butun zanjir, haqiqiy Electron'da, **soxta mikrofon** bilan

Chromium'ning `--use-fake-device-for-media-stream --use-file-for-fake-audio-capture=<wav>` qurilmasi (haqiqiy mikrofon emas) va CDP orqali tugmani bosib turish. Tekshirilgan zanjir: ruxsat predikati → `getUserMedia` → AudioWorklet (`file://`, CSP o'zgarmagan) → `voice.transcribe` IPC (`Uint8Array`) → `utilityProcess` → `koffi` → libvosk → ru model → matn chat maydoniga.

| Muhit                                               | Audio  | Qo'yib yuborgandan matngacha              | Jurnal                                                   |
| --------------------------------------------------- | ------ | ----------------------------------------- | -------------------------------------------------------- |
| Dev build (`electron .`)                            | 27.3 s | 3291 ms (sovuq: jarayon + model + tanish) | `transcribe lang=ru audioMs=27312 tookMs=3185 chars=198` |
| **Qadoqlangan** (`dist/linux-unpacked/agentlounge`) | 19.2 s | 3292 ms                                   | `transcribe lang=ru audioMs=19208 tookMs=3048 chars=134` |

Jurnalda matn **yo'q**, faqat uzunlik. Sinov oynasi fokusni yo'qotganda yozuv bekor bo'lishi ham haqiqiy ilovada ko'rindi (birinchi urinishlar shu sababli "ovoz eshitilmadi" berdi; CDP fokus emulyatsiyasi bilan hal qilindi): bu xulq **loyihalangani**.

### 3.4. Standart tekshiruv

| Buyruq                                          | Natija                                                                                                                                                    |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm install --frozen-lockfile`                | `Lockfile is up to date`                                                                                                                                  |
| `pnpm lint` (`eslint . --max-warnings=0`)       | 0 xato, 0 ogohlantirish                                                                                                                                   |
| `pnpm format:check`                             | `All matched files use Prettier code style!`                                                                                                              |
| `pnpm knip`                                     | bo'sh (xato yo'q)                                                                                                                                         |
| `pnpm typecheck`                                | 7 paketning hammasi toza                                                                                                                                  |
| `pnpm test`                                     | desktop **738 o'tdi, 2 o'tkazib yuborilgan** (74 fayl o'tdi, 1 o'tkazildi), shared 93, worker 125, qolganlari 39 + 5 + 111; **xato yo'q**                 |
| `pnpm build`                                    | 3 ta yig'ma ham muvaffaqiyatli; `out/main/sttWorker.js` alohida fayl                                                                                      |
| `pnpm --filter @agentlounge/desktop dist:linux` | `dist/AgentLounge-0.1.0-x86_64.AppImage` 137 660 309 bayt, 25 s; `libvosk.so` va `@koromix/koffi-linux-x64` `app.asar.unpacked` ichida (o'zi chiqarilgan) |

### 3.5. Yangi testlar (haqiqiy mikrofonsiz, haqiqiy `claude`siz, soxta STT bilan)

| Fayl                                                                 | Testlar | Nima                                                                                                                                                                                                                                                                                             |
| -------------------------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `voice-unzip.test.ts`                                                | 20      | yaxshi zip; `../`, mutlaq, drive, `\`, `.` yo'llari; boshqa yuqori papka; symlink; qurilma fayli; shifrlangan; takroriy nom; ko'p yozuv; katta hajm; bomba (nisbat); **yolg'on sarlavhali bomba**; crc/hajm; zip64; noma'lum usul; abort                                                         |
| `voice-download.test.ts`                                             | 15      | lokal HTTP server: muvaffaqiyat+progress; **xesh mos emas**; katta/kichik tana; yolg'on `Content-Length`; redirect (ichki ha; boshqa xost, `http`, `ftp` yo'q; ko'p redirect); noto'g'ri URL; 404; **bekor**; jimlik; disk yetmasligi; xeshi to'g'ri, lekin yomon arxiv (3 xil); qayta o'rnatish |
| `voice-permission.test.ts`                                           | 27      | predikat: ruxsat + 19 rad etish; dev origin; ikkala handler bir xil qoida; `enginePathFor`                                                                                                                                                                                                       |
| `voice-service.test.ts`                                              | 24      | holat; tanish (chegaralar: min/max/toq); **jurnalda `SENTINEL-voice-text-7731` yo'q**; buferni nollash; bitta tanish; yuklash holatlari; `init` tozalash; `utilityProcess` o'ramasi (qulash, bo'sh turish, vaqt tugashi)                                                                         |
| `voice-controller.test.ts`                                           | 33      | har holat o'tishi; tez qo'yib yuborish; qisqa/jim yozuv; Esc/blur; 50 s ogohlantirish va 60 s avto-to'xtash; mikrofon va tanish xatolari; avto-yuborish (5 holat); yuklash oqimi                                                                                                                 |
| `voice-insert.test.ts`                                               | 11      | kursor, tanlov, bo'shliq qoidalari, `maxlength`, bosh harf qo'shilmasligi                                                                                                                                                                                                                        |
| `renderer-voice-i18n.test.ts` + `packages/shared/test/voice.test.ts` | 6 + 6   | har matn uch tilda, to'ldiruvchilar, har xato sababi; kontrakt qat'iyligi                                                                                                                                                                                                                        |

Test topgan **haqiqiy xato** (tuzatildi): yozuv tugagach `settle()` band holatda holatni o'zgartirmay, tugma "transcribing"da qotib qolardi.

## 4. UI skrinshotlari

`docs/reports/ptt-shots/` (1440x900 va 375px, haqiqiy Electron, bo'sh `HOME` bilan, uz tilida): `ready-*`, `listening-*` (daraja chizig'i, `RU β`, taymer), `inserted-*` (matn qo'yildi, avto-yuborish o'chiq), `nomodel-*`, `dialog-*` (yuklash roziligi). 375 px da qisqa eslatma matni yashiriladi (xato bundan mustasno); tugma, til va daraja ko'rinadi.

## 5. Mikrofon ruxsati va qolgan xavf (egasi so'ragan aniq yozuv)

Ruxsat `setPermissionRequestHandler` va `setPermissionCheckHandler` orqali **bitta sof funksiya** bilan beriladi: `media` + faqat `['audio']` + asosiy freym + bosh oyna + ilovaning **o'z `index.html` fayli** (paketlangan: aniq `file://` yo'li; dev: aniq origin). Kamera, ekran yozish, geolokatsiya, bildirishnoma va boshqalar avvalgidek **rad** (19 holat testda).

**Qolgan xavf:** bosh oynadagi har qanday zararli kod (masalan, kelajakdagi XSS) foydalanuvchi tugmani bosmasdan ham `getUserMedia` ni chaqira oladi; handler "bosildimi" ni bila olmaydi. Ovozni renderer'dan chiqarishning ilova ichidagi yagona yo'li `voice.transcribe`: main uni 60 soniya va bir vaqtda bittadan oshirmaydi, natija faqat matn; sahifa tarmoqqa ham chiqa olmaydi (`connect-src 'none'`). Shunga qaramay buzilgan renderer mikrofonni **eshitish** uchun ocha oladi, va renderer allaqachon yuqori vakolatli (masalan, `permission.answer`). Bu xavf **ilova ichidagi sahifa uchun** real va shunday qoladi: egasi shartlari bilan qabul qildi.

Yon ta'sir (kichik, kuzatish kerak): `setPermissionCheckHandler` oldin o'rnatilmagan edi; endi mikrofondan boshqa hamma tekshiruv `false` qaytaradi. Ilova ishga tushishi va ovoz oqimi sinaldi; boshqa jihatlar (masalan, terminalda `navigator.clipboard`) alohida sinalmadi.

## 6. Litsenziya haqida aniq eslatma

Uchala Vosk modeli uchun "Apache 2.0" faqat https://alphacephei.com/vosk/models sahifasining model ro'yxati jadvalidagi "License" ustunida yozilgan (shu ishda o'qildi). **Modellarning o'z `README` fayllarida litsenziya matni yo'q** (faqat tavsif va xato foizi; en-us'da "Copyright 2020 Alpha Cephei Inc"). Egasi shu manbani qabul qildi; `LICENSES.md` shunday yozilgan. libvosk ichiga statik bog'langan uchinchi tomon komponentlarining bildirishnomalari **tekshirilmadi**.

## 7. Nima qilinmadi va sinalmadi (sabablari bilan)

- **Haqiqiy mikrofon va `.AppImage` faylining o'zi.** Zanjir soxta Chromium qurilmasi va `linux-unpacked` (AppImage bilan bir xil yuk) bilan sinaldi; `.AppImage` o'rami (FUSE) ishga tushirilmadi va jismoniy mikrofon ham. Haqiqiy mikrofonning sezgirligi/shovqini va `autoGainControl: true`, `noiseSuppression: false` tanlovi **o'lchanmadi** (spike mikrofoni past edi; sozlama taxmin).
- **`~/Desktop` dagi WAV fayllar** (`olam-voice-test.wav`, `-en.wav`, `-ru.wav`) ish davomida yo'qoldi: men ularni o'chirmaganman va ko'chirmaganman. 2a ning uz va en qismi ular **mavjud paytda** o'lchandi (§3.2). Butun zanjir sinovi (§3.3) ru uchun spike hisobotida sanalgan vaqtinchalik nusxa bilan o'tdi. **uz va en uchun butun zanjir (UI + IPC) ilovada qayta sinalmadi**, faqat dvigatel (§3.2) va birlik testlari.
- **Ilovaning o'z yuklovchisi haqiqiy serverga qarshi sinalmadi.** Zip'larni xesh uchun `curl` bilan yuklaganman. Yuklovchi faqat lokal soxta server bilan sinaldi (15 test). Ilovaning birinchi haqiqiy `alphacephei.com` yuklashi **isbotlanmagan**. Haqiqiy zip'lar esa `unzip.ts` bilan to'g'ri ochildi (§3.1).
- macOS, Windows (libvosk faqat Linux x64; boshqa platformada tugma "nutq dvigateli yo'q"), `NSMicrophoneUsageDescription`, CI qadami (`fetch:libvosk`), README: Release egasiga so'rov.
- Qisqa/uzun/shovqinli/aralash tilli gap, 60 soniyalik yozuvning haqiqiy tezligi, 3 ta `claude` sessiyasi bilan xotira: o'lchanmadi.
- Ovoz sifati (WER) qayta o'lchanmadi: spike natijasi qabul qilingan (uz 9.1%, en 11.5%, ru 15.0%, bitta odam, bitta jumla).
- `koffi` bugun chiqqan 3.5.0 emas, pnpm yoshi siyosati tanlagan **3.4.1** (`^3.4.1`) ishlatildi.

## 8. Kuzatuvlar (egasiga/boshqa agentga)

- Ish o'rtasida `voice-ptt` worktree papkasi tashqaridan o'chirilgan edi (reja PR #78 birlashgach); men uni xuddi shu papkada, xuddi shu branch uchun qayta yaratdim (`git worktree add`).
- `docs/reports/voice-input.md` §7 dagi vaqtinchalik yo'llar (`/tmp/...`) tozalanishi mumkin; bu ishga bog'liq emas.
- UI egasiga: yangi `styles/voice.css` qismi `renderer-structure.test.ts` dagi `STYLE_ORDER` ga qo'shildi (chat.css 200 qator chegarasidan oshgani uchun alohida qism).
- `docs/CONTRACT.md` v1 ning umumiy hujjati va buyruqlar ro'yxatini o'z ichiga olmaydi, shuning uchun kontrakt o'zgarishi `docs/contract-requests/runtime-voice.md` ga yozildi.
