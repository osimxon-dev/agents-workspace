# Bash o'zgarishlari (B6 davomi)

Vazifa: ishchi `Bash` bilan o'zgartirgan fayllar (`sed -i`, `rm`, `>`, `mv`, `git checkout` ...) O'zgarishlar panelida ko'rinsin, iloji bo'lganlari qaytarilsin. Oldin faqat `Edit/Write/MultiEdit/NotebookEdit` kuzatilardi.

## Yondashuv (kod yozishdan oldin)

Bash buyrug'i qaysi faylga tegishini oldindan bilib bo'lmaydi (buyruq matnini tahlil qilish ishonchsiz: `sed -i`, skriptlar, `make`, `xargs`...). Shuning uchun **buyruqni emas, natijani** solishtiramiz: Bash'dan oldin va keyin git'dan "nima iflos" deb so'raymiz.

1. **PreToolUse (Bash)**, faqat loyiha git repoda bo'lsa:
   - `git status --porcelain=v1 -z --untracked-files=all -- .` (loyiha papkasi bilan cheklangan) va `git rev-parse -q --verify HEAD` parallel ishlaydi.
   - Iflos fayllarning har biri uchun `lstat` barmoq izi: hajm + `mtime` (nanosekund) + inode. Mazmun o'qilmaydi va nusxalanmaydi, shuning uchun tez.
   - Holat xotirada `tool_use_id` bo'yicha saqlanadi (bitta ishchi parallel Bash yuborsa ham aralashmaydi).
2. **PostToolUse (Bash)**: yana `git status`, farq:
   - oldin toza, endi iflos: shu Bash o'zgartirgan. `??` yoki yangi `A`/`R` bo'lsa yangi fayl, aks holda tahrir yoki o'chirish (fayl yo'q bo'lsa "o'chirildi").
   - oldin iflos, endi barmoq izi boshqacha (yoki fayl yo'qoldi, yoki toza bo'ldi): o'zgargan, lekin oldingi mazmun yo'q, shuning uchun **qaytarib bo'lmaydi** (`note`).
   - oldin iflos, barmoq izi o'sha: tegilmagan.
   - Bu ishchining shu fayl uchun yozuvi allaqachon bo'lsa (masalan oldin `Edit` qilgan), yangi yozuv ochilmaydi, faqat "keyingi holat" xeshi yangilanadi. Birinchi tegishdagi nusxa saqlanib qoladi (Edit bilan bir xil qoida).
   - `PostToolUse` kelmasa (Bash xato bilan tugaganda Claude `PostToolUse` yubormaydi), kutayotgan holat shu ishchining `Stop`/`SessionEnd` hodisasida hisoblanadi.
3. **Qaytarish**:
   - Oldin toza va git kuzatadigan fayl: oldingi mazmun = Bash'dan oldingi `HEAD` dagi blob. Commit sha'si saqlanadi, mazmun kerak bo'lganda (ro'yxat yoki qaytarish) `git cat-file blob <sha>:<yo'l>` bilan olinib, oddiy nusxa sifatida yoziladi. Hook vaqtida hech narsa nusxalanmaydi. Bash o'zi commit qilsa ham sha o'zgarmaydi, shuning uchun to'g'ri mazmun qaytadi.
   - Oldin iflos bo'lgan fayl: "qaytarib bo'lmaydi" (`note`).
   - Yangi fayl: o'chirish orqali qaytariladi.
   - 5 MB chegarasi (blob 5 MB dan katta bo'lsa nusxalanmaydi, `note`) va loyihadan tashqari fayl qoidasi (`inside()`) saqlanadi. Qaytarishdan oldin fayl ishchidan keyin o'zgarganmi (xesh) tekshiruvi ham o'sha.
4. **Tezlik**: har bir bosqich uchun (oldin/keyin) **2 soniya** muddat. Muddat o'tsa shu Bash uchun kuzatish tashlanadi va log'ga `changes` yozuvi tushadi; ishchi kutib qolmaydi. `GIT_OPTIONAL_LOCKS=0`: `git status` `index.lock` olmaydi, ishchining o'z git buyruqlariga xalaqit bermaydi.
5. **Bir papkada ikki ishchi**: har bir tahrirlovchi asbob (Bash va Edit turlari) "oyna" (boshlanish-tugash vaqti) sifatida yoziladi. Bash oynasi boshqa ishchining loyihasi ustma-ust tushadigan (bir xil yoki ichma-ich papka) oynasi bilan vaqt bo'yicha kesishsa, topilgan fayllar **"aniq emas"** deb belgilanadi: `conflict: true`, sabab yoziladi, `conflict.detected` chiqadi va qaytarish faqat `force` (tasdiq belgisi) bilan. Taxmin qilinmaydi.
6. **Xavfsizlik**: hamma git chaqiruvi `execFile('git', [...])`, shell yo'q. Fayl nomlari `-z` chiqishidan olinadi (bo'sh joy, qo'shtirnoq, yangi satr muammo emas) va argument sifatida beriladi. Renderer'ga mazmun yuborilmaydi, faqat mavjud diff.
7. **Git bo'lmasa**: Bash kuzatilmaydi. Panelda doim "Bash o'zgarishlari faqat git repoda ko'rinadi" izohi turadi (uch tilda).

Nega shu yo'l: Bash'dan oldin hamma faylni nusxalash juda qimmat; git allaqachon "nima o'zgardi"ni arzon biladi va toza fayllarning oldingi mazmunini o'zida saqlaydi. Oldin iflos bo'lgan fayllarni nusxalamaslik vazifadagi kelishuv: ularni "qaytarib bo'lmaydi" deymiz.

## Rejadan farq qilgan joylar (kod yozilgach topildi)

Yuqoridagi reja maslahatdan va o'z ko'rigimdan keyin quyidagicha aniqlashtirildi. Hammasi testda avval **xato berdi**, keyin tuzatildi:

- Oldin iflos fayl toza bo'lib qolsa (commit, stash) o'zgarish hisoblanmaydi: faqat barmoq izi bo'yicha.
- HEAD siljisa (`checkout`, `reset --hard`, `pull`, commit) `git diff --name-status <eski> <yangi>` qo'shiladi. Qaytarish manbai baribir buyruqdan oldingi sha.
- **Ma'lumot yo'qotish xavfi (tuzatildi):** `.gitignore` o'zgarib, ilgari ignore qilingan `.env` "yangi fayl" bo'lib chiqsa, qaytarish uni o'chirardi. Endi Bash'dan oldin `--ignored=matching` ro'yxati olinadi, bunday fayl "qaytarib bo'lmaydi". Xuddi shunday `git rm --cached` (fayl diskda qoladi), symlink (qaytarish havola ko'rsatgan faylni o'chirardi) va ichki repo/papkalar (ro'yxatga kirmaydi).
- `git cat-file --filters` (satr oxiri, LFS), `100755` ruxsat biti saqlanadi; symlink/submodule blob'i oddiy fayl bo'lib tiklanmaydi.
- `PostToolUse` kelmagan buyruq (rad etilgan, uzilgan) `Stop`/`SessionEnd` da hisoblanadi, lekin **"aniq emas"** (`uncertain`) deb belgilanadi: o'rtada foydalanuvchi tahriri bo'lishi mumkin, shuning uchun qaytarish faqat `force` bilan.
- 5 MB dan katta fayl xeshi uchun butun faylni o'qimaydi (hajm+mtime).
- `changeInfo.kind` ga `delete`, yangi `via: 'bash'` va `reason` kodi qo'shildi (`packages/shared/src/agents.ts`, faqat `changeInfo`; settings sxemasiga tegilmadi). Matn renderer'da uch tilda, `note` inglizcha zaxira.
- DB: `changes` jadvaliga 6 ta ustun (`ALTER TABLE`, eski bazalar ochiladi).
- Renderer: `panels/changes.ts` 200 qator chegarasidan oshgani uchun belgilar va diff chizish `panels/changeParts.ts` ga ko'chirildi. `renderer/app` va settings UI'ga tegilmadi.

## Cheklovlar

- Faqat git repoda. Git'siz loyihada Bash kuzatilmaydi; panelda "Bash orqali qilingan o'zgarishlar faqat git repoda ko'rinadi" izohi (uz/en/ru).
- Ignore qilingan fayllar (`node_modules`, `.env`, `dist`...) kuzatilmaydi.
- Oldin iflos fayl: o'zgargani ko'rinadi, lekin qaytarib bo'lmaydi.
- `run_in_background` Bash'i: `PostToolUse` darrov keladi, keyingi o'zgarishlar ko'rinmaydi.
- Ishchi o'zi `git commit`/`checkout` qilsa o'zgarish ko'rinadi, lekin buyruqdan oldingi HEAD'dan qaytariladi.
- Bash ketayotganda foydalanuvchi o'sha faylni o'zgartirsa, farqni ajratib bo'lmaydi (inson tahriri ham shu buyruqqa yoziladi). Faqat bir papkada boshqa ishchi bo'lgan holat `uncertain` bo'ladi.
- Ishchi hook'siz o'lsa (jarayon o'ldirildi), kutayotgan holat tashlanadi.
- Bir buyruqda 200 dan ko'p fayl: birinchi 200 tasi, log'ga yoziladi.
- Rename `mv a b`: `a` o'chirilgan, `b` yangi fayl sifatida ikki qator.

## Buyruqlar va natijalar

| Buyruq                              | Natija                                                                                                          |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `pnpm install --frozen-lockfile`    | o'tdi                                                                                                           |
| `pnpm lint`                         | o'tdi (`--max-warnings=0`)                                                                                      |
| `pnpm format:check`                 | o'tdi                                                                                                           |
| `pnpm typecheck`                    | 0 xato                                                                                                          |
| `pnpm test`                         | shared 125, world 87, assets 5, tokens 59, **desktop 278 o'tdi, 2 o'tkazib yuborildi** (oldin 273 + yangi test) |
| `pnpm build`                        | o'tdi (main, preload, renderer)                                                                                 |
| `vitest run test/bash-changes.test` | 19 test o'tdi (shundan 5 tasi ma'lumot yo'qotmaslik testi)                                                      |

Yangi testlar (`apps/desktop/test/bash-changes.test.ts`, haqiqiy `git`, `sed -i`, `rm`, `mv`, vaqtinchalik repo, `GIT_CONFIG_GLOBAL=/dev/null`): `sed -i`, `rm`, `>` yangi fayl, `mv`, bo'sh joy/qo'shtirnoq/`*`/`[` nomli fayl, oldin iflos fayl, iflos faylni commit qilish, HEAD siljishi, `PostToolUse`siz buyruq, ikki ishchi bir vaqtda, git emas, 2 s timeout (soxta sekin `git` skripti, 200 ms limit), `.gitignore`/`git rm --cached`/symlink/ichki repo/exec bit, uch tildagi izoh.

## Skrinshotlar

`docs/reports/bash-changes-shots/`: `changes-1440x900.png`, `changes-375x800.png`. Demo rejim (`?panel=changes&still`), headless Chrome (Playwright). Bash qatorlari uchun `fixtures/demo.ts` vaqtincha o'zgartirildi, suratdan keyin qaytarildi (commit'da yo'q). Gorizontal siljish yo'q (scrollWidth = viewport).

## Nima sinalmadi

- **Haqiqiy `claude`** ishga tushirilmadi (AGENTS.md: limit sarflaydi, ruxsat yo'q). Shuning uchun Claude'ning haqiqiy hook yuklamasida Bash `tool_use_id` har doim kelishi va **xato bilan tugagan Bash uchun `PostToolUse` kelmasligi** tasdiqlanmadi. Ikkala holat ham kod'da hisobga olingan (id yo'q bo'lsa mos kelmaydi va kuzatilmaydi; `PostToolUse` yo'q bo'lsa `Stop`da `uncertain`).
- To'liq Electron oynasi va jonli sessiya: sinalmadi. UI demo ko'prik orqali ko'rildi.
- Katta repo (o'n minglab fayl)da 2 soniyalik chegara: faqat soxta sekin `git` bilan sinaldi, haqiqiy katta repo bilan o'lchanmadi.
- macOS/Windows: CI faqat ubuntu; `sed -i` va shell skriptli soxta git GNU/Linux'ga mo'ljallangan.
- `GIT_OPTIONAL_LOCKS` ishchining parallel `git` buyrug'iga xalaqit bermasligi alohida yuk bilan sinalmadi.

## Boshqa agentga

- Hech narsa topilmadi. `docs/STATUS.md` ga tegilmadi (so'ralgani bo'yicha).
