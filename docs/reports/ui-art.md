# UI hisobot: art bosqichi (bepul to'plamlar, zonali ofis, atmosfera)

Branch `agent/ui-office`. Avval `git fetch && git merge origin/main`: konfliktsiz (faqat `docs/roadmap/01-ui-ux-agent.md` o'zgargan). `packages/shared` va main jarayonga tegilmadi; `docs/contract-requests/` ga yangi so'rov kerak bo'lmadi.

## Natija (qisqa)

| Mezon                                                                                            | Holat                                                                                                               |
| ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| Dev CSP: `pnpm dev` da uslub bloklanmasin, production o'zgarmasin                                | **Ishladi.** Haqiqiy Electron'da dev va build ikkalasida ofis uslub bilan chiqdi                                    |
| 1440×900 va 375px skrinshot, jonli kadrlar                                                       | **Bor** (yurish 2 kadr, yozish/idle 2 kadr)                                                                         |
| Personaj qatlamlardan (tana + soch + kiyim), agent id bo'yicha bir xil                           | **Ishladi**, 6 demo agent bir-biridan kamida 2 belgi bo'yicha farq qiladi (test)                                    |
| Ofis zonalari, simmetriya yo'q                                                                   | **Ishladi** (qo'l bilan tekshirilgan, pastdagi "yoqmagan joylar"ga qarang)                                          |
| Atmosfera: qorong'i fon, faol agent atrofida yorug'lik, chetlarda qorayish, monitor yoqiq/o'chiq | **Ishladi**                                                                                                         |
| 30 fps dan past tushmasin                                                                        | **Deyarli**: o'rtacha 59 fps, lekin 12 agentda 2 ta kadr 33 ms dan oshdi (eng yomoni 50 ms = 20 fps). Pastga qarang |
| Holat o'zgarishi 500 ms ichida                                                                   | **p50 11.9 ms, p95 18.6 ms, max 18.8 ms** (n=30), pastga qarang                                                     |

## 1. Dev rejim CSP

`apps/desktop/electron.vite.config.ts` da `devCsp()` plagini, `apply: 'serve'`: faqat dev serverda `style-src` ga `'unsafe-inline'` va `connect-src` ga `ws://localhost:*` qo'shiladi (Vite CSS ni inline `<style>` bilan, HMR ni websocket bilan beradi). `index.html` o'zgarmadi, build'da plagin ishlamaydi.

Tekshiruv (haqiqiy Electron 45, `--remote-debugging-port` orqali o'qildi):

- **dev** (`electron-vite dev`): `styled=flex`, CSP `style-src 'self' 'unsafe-inline'`, rasmlar 12/12 → `ui-assets/art-electron-dev.png`
- **build** (`out/renderer` file:// da): `styled=flex`, CSP `style-src 'self'` (o'zgarmagan), rasmlar 12/12 → `ui-assets/art-electron-build.png`
  Aytib o'tish kerak: tuzatishdan oldingi buzilgan holatni qayta tiklab ko'rmadim; reja faylidagi tavsifga tayandim.

## 2. Rasmlar qanday ulangan

- Rasmlar `packages/assets/prototype/` da qoladi, **git'da yo'q** (`.git/info/exclude`). `.rar` arxivlar hech qachon nusxalanmaydi.
- `electron.vite.config.ts` dagi `protoAssets()` plagini: **oq ro'yxat** (11 fayl, nomlardagi bo'sh joy olib tashlangan). Dev'da `/proto/*` middleware, build'da `out/renderer/proto/` ga nusxa. Manba papka `$OLAM_PROTO_DIR` bilan almashtiriladi.
- Renderer ularni **ishga tushganda** `new Image()` bilan yuklaydi (`apps/desktop/src/renderer/assets.ts`), `import` yo'q, shuning uchun rasmsiz klonda `pnpm build` buzilmaydi. Yetishmasa `loadAssets()` `null` qaytaradi va ofis avvalgi kod bilan chizilgan odamlar bilan ishlaydi.
- Holat ko'rinadi: `document.documentElement.dataset.assets` va konsol `assets: 11/11 loaded` (Chrome, dev Electron, build Electron'da tekshirilgan).
- `@olam/world` toza qoldi: yuklashni renderer qiladi, `DrawOptions.assets` orqali beradi.

## 3. Personaj

`packages/world/src/sprites.ts`: qatlam tartibi **tana (6 teri) → kiyim → soch** (MetroCity 1: 8 soch, MetroCity 2.0: 4 soch, 4 kiyim), 24 kadrli varaq (S/E/N/W × 6). Ko'rinish agent **id** bo'yicha (spriteKey emas): FNV + aralashtirish; `Wardrobe` yaqin ko'rinishlarni (≥2 belgi farq qilmasa) qayta tuzlab chiqaradi va berilgan ko'rinishni o'zgartirmaydi. Oyoqsiz kiyimlarga kod bilan shim bo'yaladi. Yurish: 4 yo'nalish, 6 kadr. O'tirish: yon tomondan profil kadri, belgacha, oyoqlarni stol yashiradi; yozishda 0/2-kadrlar almashadi.

## 4. Ofis zonalari

Simmetriya olib tashlandi. Chapda stollar (toq qatorlar o'ngga siljigan), o'ngda umumiy zona (yig'ilish stoli, qahva, sandiq/o'simlik/server), oradagi yo'lak eshikka olib boradi, stollar tagida o'qish burchagi (divan, shkaf, o'simlik, kitoblar, rack, axlat). Devor: javon + vazifalar doskasi stollar tepasida, tuynuk + korkboard zonada. Bepul tilemap'dan o'simlik, kitob, shkaf, rack, korkboard ishlatilgan (stol va monitor kod bilan, chunki tilemap'dagilar old ko'rinish).

## 5. Atmosfera va monitor

Past piksel kanvasida: qorong'i qatlam, `destination-out` radial yorug'liklar (faol monitor, tuynuklar, eshik, divan chirog'i, yurayotgan personaj) va chetlarda vignette; keyin butun songa kattalashtirish. Faol agent atrofida monitor rangida (yashil/sariq ruxsat/qizil xato) yorug'lik, bo'sh turgan stolda xira halo. `prefers-reduced-motion` da miltillash o'chadi.
Monitor jadvali (`monitorOn`, unit test): **yoqiq** thinking, typing, reading, running, waiting_permission, waiting_input, error; **o'chiq** idle, starting (qora oyna, xira indikator).
**Palitra qoidasi (≤32 rang) endi personajlar va yangi narsalar uchun amal qilmaydi**; eski kod bilan chizilgan qismlar hanuz `PAL` dan.

## 6. O'lchovlar (headed Chrome, 1440×900, `?perf`)

Headless emas: u dasturiy GL va throttling beradi. Skript: `scratchpad/perf.mjs` (repoda emas), natijalar shu yerda.

**FPS** (12 s oyna, rAF kadr vaqtlari):

|                                                                                                                                                                                                        | kadrlar | o'rtacha | eng past   | p99 kadr | >33 ms kadrlar | max kadr  |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------- | -------- | ---------- | -------- | -------------- | --------- |
| 6 agent                                                                                                                                                                                                | 711     | 59.3 fps | 29.9 fps   | 33.3 ms  | 0              | 33.4 ms   |
| 12 agent                                                                                                                                                                                               | 709     | 59.1 fps | **20 fps** | 33.3 ms  | **2**          | **50 ms** |
| "30 fps dan past tushmasin" mezoni 12 agentda **bitta-ikkita kadr uchun buzildi**. Sababini aniqlamadim (GC yoki ro'yxat DOM'i bo'lishi mumkin). Doimiy emas, lekin "hech qachon" deb aytib bo'lmaydi. |

**Holat o'zgarishi** = renderer `paint()` (hodisa kelganda) dan yangi holat chizilgan birinchi rAF kadrigacha, 30 ta demo o'tish (`performance.now`):
**p50 11.9 ms, p95 18.6 ms, max 18.8 ms.** Mezon (500 ms) bajarildi, katta zaxira bilan.
Cheklovlar:

1. Bu faqat **UI tomoni**. Hook → main → IPC yo'li Runtime'niki va o'lchanmagan.
2. O'tirib bo'lmagan agentning holati (kirish yurishi 1800 ms) o'tirgandan keyingina ko'rinadi, bu 500 ms dan oshishi mumkin. Demo o'lchovida bunday holat tushmadi (hammasi o'tirgan).
3. Demo hodisalari bir xil oraliqda (1.8 s), real yuk emas.

## 7. Iteratsiyalar (1440×900) va o'z tanqidim

| #     | Skrinshot                                                                                        | Nima qilindi / topildi                                                                                                                                                                                                                                 |
| ----- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1     | `art-iter1-1440.png`                                                                             | Birinchi yig'ish: sprite, atmosfera, zonalar ishladi. **Topildi:** koordinator "formasi" yuzni yopib ko'k dog' qildi; eski nuqtali yorug'lik dog'i shovqinli; rug juda baland va yorqin; stollar tagida bo'sh joy; katakchalar haddan ortiq cho'zilgan |
| 2     | `art-iter2-1440.png`                                                                             | Forma olib tashlandi, nuqtali yorug'lik olib tashlandi, stollar tagiga o'qish burchagi (tilemap rekvizitlari), rug yumshatildi. **Topildi:** burchakdagi narsalar pastga yopishgan, orada o'lik bo'sh joy; yurayotgan personaj qorong'ida ko'rinmaydi  |
| 3     | `art-iter3-1440.png`                                                                             | Burchak narsalari yuqoriroq, zona pastiga rack, yurayotgan personajga yorug'lik; terminal yopilib yurish kadrlari olindi. **Topildi:** 375px da rug juda baland cho'zilgan; oq kiyim + oq soch + och teri "arvoh" bo'lib ko'rindi                      |
| 4     | `art-iter4-1440.png`                                                                             | Rug balandligi cheklandi (375px tuzaldi).                                                                                                                                                                                                              |
| final | `art-final-1440.png`, `-375.png`, `-frameA/B.png` (yozish/idle/o'ylash), `-walk1/2.png` (yurish) | Oq kiyim ro'yxatdan olib tashlandi (arvoh muammosi); suit varag'i butunlay olib tashlandi (11 fayl)                                                                                                                                                    |

## 8. Yoqmagan joylar (halol)

- **Uslublar aralash.** Tilemap rekvizitlari (kulrang old ko'rinish, katta) va MetroCity (3/4 ko'rinish) bilan suv ostidagi kod-chizma xona bir-biriga to'liq mos emas; qorong'ilik buni yashiradi, lekin yo'qotmaydi. Shkaf va rack yassi/zerikarli ko'rinadi.
- **O'tirgan personaj** yon profil, chunki to'plamda o'tirish kadri yo'q. Qo'l, shim kod bilan qo'shilgan; ruxsat kutayotganda ko'tarilgan qo'l kulrang "tayoq"ga o'xshaydi. Yuzlar kichik, kayfiyat bilinmaydi.
- **Koordinatorning farqi** faqat tayoq (cho'p). Kiyim yoki forma bilan ajratish yuzni yo'qotgani uchun olib tashlandi.
- **Pastki burchak** hali "do'kon javoni"ga o'xshaydi: narsalar bir qatorda, farqi kam. Bo'sh qora joy ko'p, ayniqsa 3 qatorli holatda va bo'sh ofisda (u juda qorong'i; faqat stol atrofi bir oz ko'rinadi).
- **Qo'shish oynasidagi "personaj" tanlovi** (`spriteKey`) endi ko'rinishga ta'sir qilmaydi, chunki ko'rinish agent id'dan olinadi. Tugma hali turibdi; olib tashlash yoki shartnoma bilan kelishish kerak (Runtime/egasi qarori).
- **Real `claude` bilan sinalmadi** va haqiqiy Electron'da personajlar tekshirilmadi: Electron'da demo yo'q (bo'sh ofis), personajlar faqat Chrome'dagi demo bilan ko'rilgan. Stol/zona/rekvizit, aktivlar, CSP Electron'da tasdiqlangan.
- 12+ agent va juda tor/past oynalarda burchak/zona yo'qolishi to'liq sinalmagan; 12 agent faqat fps uchun ochilgan, skrinshot qilinmagan.
- Skrinshotlar **uchinchi tomon rasmlarini** ko'rsatadi (MetroCity litsenziyasi hali tasdiqlanmagan). Repo ochiq bo'lgani uchun, egasi xohlasa `docs/reports/ui-assets/art-*.png` ni olib tashlaydi.

## 9. Testlar

`pnpm typecheck && pnpm test && pnpm build` o'tdi: jami **147 test** (shared 49, tokens 37, world 22, desktop 39). O'zgarish: eski **simmetriya testi ataylab almashtirildi** (zonalar, yo'lak, toq/juft qator siljishi); yangi testlar: `monitorOn` jadvali (har holat), `Wardrobe` (6 demo + 12 agent juft farq ≥2, qayta so'rovda o'zgarmaydi), `hitTest`. Yo'l (`routeTo`), to'liq qoplash va chiqish testlari saqlangan.

## 10. Keyingi qadamlar

Haqiqiy `claude` bilan Electron'da sinash; MetroCity litsenziyasi (egasi); 12 agent kadr tushishini topish; o'tirgan personaj uchun (pullik yoki o'zimiz chizgan) o'tirish kadrlari; `spriteKey` tanlovini ko'rib chiqish.
