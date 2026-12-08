# Sub-agentlar ofisda (agent/subagents)

Ishchi `Agent` (eski nomi `Task`) asbobi bilan sub-agent ishga tushirsa, u ofisda ishchi stolining oldida kichik personaj bo'lib chiqadi. Sub-agent tugaganda yoki ishchi to'xtaganda yo'qoladi.

## 1. Tadqiqot: sub-agent boshlanishini qaysi hook bildiradi

Manba: o'rnatilgan `claude` **2.1.339** (`claude --version`). Bajariladigan fayl ichidagi `/hooks` menyusi yordam matni `strings` bilan o'qildi. `claude` sessiyasi ishga tushirilmadi.

| Hook                                   | Yordam matni (2.1.339)                                             | Payload                                                                                                         |
| -------------------------------------- | ------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| `SubagentStart`                        | "When a subagent (Agent tool call) is started"                     | "Input to command is JSON with agent_id and agent_type." Exit 0 bo'lsa `additionalContext` sub-agentga beriladi |
| `SubagentStop`                         | "Right before a subagent (Agent tool call) concludes its response" | "JSON with agent_id, agent_type, and agent_transcript_path."                                                    |
| `PreToolUse` / `PostToolUse` (`Agent`) | Oddiy asbob hook'lari                                              | `tool_name`, `tool_input` (`description`, `prompt`, `subagent_type`), `tool_use_id`                             |

Xulosa:

1. **`SubagentStart` bor**, lekin unda **tavsif yo'q**. Tavsif faqat `PreToolUse` dagi `tool_input.description` da keladi. Ikki hookni bog'laydigan umumiy id yo'q: Start'da `agent_id` bor, `tool_use_id` yo'q; PreToolUse'da esa aksincha.
2. **Fon rejimi.** 2.1.x da `Agent` asbobi sub-agentni fonda ishga tushiradi (Claude Code'ning o'z asbob tavsifida "Subagents run in the background; you'll be notified when one completes" deb yozilgan). Bunda `PostToolUse` ishga tushgan zahoti keladi, sub-agent esa hali ishlayotgan bo'ladi. Shuning uchun tugash belgisi faqat `PostToolUse` bo'la olmaydi: `SubagentStop` kerak. **Sinalmadi:** bu xulosa haqiqiy ishchi bilan tekshirilmadi, manba faqat asbob tavsifi.
3. Shu sababli gibrid qoida tanlandi: `PreToolUse` (tavsif) → `SubagentStart` (bog'lash) → `SubagentStop` (tugash). `PostToolUse` faqat bog'lanmagan yozuvni o'chiradi. Bu `SubagentStart` siz eski `claude` uchun va muvaffaqiyatsiz chaqiruv uchun. Batafsil jadval: `docs/architecture/hooks.md`, "Sub-agentlar" bo'limi.
4. `SubagentStart` ishchining `--settings` fayliga qo'shildi (`HOOK_EVENTS`, endi 10 ta hodisa). **Xavf, sinalmadi:** `SubagentStart` ni bilmaydigan eski `claude` noma'lum hook kalitli settings faylini rad etishi mumkin. 2.1.339 bu kalitni biladi.
5. Mavjud spike hisobotlarida sub-agent haqida faqat bitta topilma bor edi: `SubagentStop` asosiy agentning `idle` bo'lgani degani emas (`docs/adr/0004-hooks-for-agent-state.md`). U saqlandi: `statusForHook('SubagentStart')` ham `null`.

## 2. Nima qilindi

**Shartnoma (`packages/shared/src/agents.ts`):**

- Qat'iy `subAgent` turi qo'shildi: `{ id ≤ 100, parentId: sessionId, description ≤ 80, status: 'starting' | 'running' }`.
- `SUBAGENT_DESCRIPTION_MAX = 80` qo'shildi.
- Yangi hodisa: `subagents.updated { parentId, subagents[] }`. U bitta ishchining to'liq ro'yxatini yuboradi, `[]` = qolmadi.
- Fixture'ga bitta namuna hodisa qo'shildi (shartnoma testi har hodisa turini talab qiladi).
- **Nega `AgentSession.parentId` qatori emas:** sub-agent id'lari UUID emas (`tool_use_id`, `agent_id`). Ular `AgentSession` bo'lsa `list()`, chat qabul qiluvchilari, jamoa asboblari, `agent.kill`, terminal va `summarize` ga tushib qolardi. Shuning uchun alohida yozuv ishlatildi, lekin maydon nomi va sxemasi (`parentId: sessionId`) o'sha. `AgentSession.parentId` o'zgartirilmadi.

**Main (`apps/desktop/src/main/agents/`):**

- `subagents.ts` (yangi):
  - sof `subagentSignal(event, payload)`: noto'g'ri payload uchun `null` qaytaradi, xato otmaydi;
  - `shortDescription`: bitta qator, 80 belgi, `…` ham shu 80 ga kiradi;
  - `SubagentTracker`: ishchi bo'yicha ro'yxat, ko'pi bilan 20 ta. Juftlash avval `agent_type` bo'yicha, keyin tartib bo'yicha.
- `manager.ts`:
  - har hook'da tracker yangilanadi va o'zgarsa `subagents.updated` yuboriladi (`try/catch`: hook hech qachon to'xtamaydi);
  - `remove()` da ishchining barcha sub-agentlari o'chadi va bo'sh ro'yxat yuboriladi;
  - `SubagentStart` ochiq ruxsat so'rovini yopmaydi;
  - `subagentEvents()` qo'shildi (sahifa qayta yuklanganda).
- `hooks.ts`: `SubagentStart` qo'shildi.
- `index.ts`: `did-finish-load` da sub-agentlar yana yuboriladi.

**Renderer:**

- `agents/subagents.ts` (yangi, sof):
  - `SubagentBoard`: `subagents.updated`, `agent.removed` va `agents.snapshot` ni qo'llaydi;
  - `visibleSubagents` (4 + `+N`);
  - demo ma'lumot.
- `office/subagents.ts` (yangi): ofis chizilgandan keyin har kadrda overlay chizadi.
  - Ishchi bilan bir xil ko'rinish: `OfficeRenderer` ning `Wardrobe` i yopiq, shuning uchun o'sha tartibda so'raladi.
  - Taxminan yarim o'lchamda, stol oldida.
  - `starting` holatidagisi xira, `running` holatidagisi joyida yuradi (`prefers-reduced-motion` da harakatsiz).
  - Rasm yuklanmagan bo'lsa, ishchining ranglarida koddan chizilgan kichik figura chiqadi.
  - `+N` sariq matn.
- `office/subagentTip.ts` (yangi): tavsif kartasi.
  - Hover'da chiqadi, bosilsa keyingi bosishgacha qotib turadi.
  - `+N` kartasida yashirin sub-agentlar tavsiflari ro'yxati.
- `office/office.ts`:
  - `setSubagents` qo'shildi;
  - har kadrda overlay chiziladi;
  - kichik personaj ishchi stolidan **oldin** tekshiriladi: uni bosish ishchining terminalini ochmaydi.

**`office/` va `agents/` dan tashqaridagi minimal o'zgarishlar** (ularsiz funksiya ishlamaydi; `panels/` ga tegilmadi):

| Fayl                                    | Nima                                                                           |
| --------------------------------------- | ------------------------------------------------------------------------------ |
| `renderer/app/main.ts`                  | +4 qator: `SubagentBoard` yaratish, `apply(e)`, `office.setSubagents(...)`     |
| `renderer/ipc/demoBridge.ts`            | +2 qator: demo rejimda namuna sub-agentlar (`?subagents=none` o'chiradi)       |
| `renderer/i18n/locales/{uz,en,ru}.json` | Har birida +3 kalit: `subagent.tag`, `subagent.more`, `subagent.noDescription` |
| `apps/desktop/test/hooks.test.ts`       | Settings'dagi hook soni 9 → 10                                                 |
| `packages/shared/test/agents.test.ts`   | `statusForHook('SubagentStart')` → `null`                                      |

`state/store.ts` ga tegilmadi: sub-agent holati alohida `SubagentBoard` da.

## 3. Testlar (`apps/desktop/test/subagents.test.ts`, 18 ta, haqiqiy `claude` siz)

Hook'lar ishchining `curl` i kabi haqiqiy lokal HTTP serverga (token, `Host` tekshiruvi bilan) yuboriladi. Payload'lar 2.1.339 yordam matnidagi shaklda.

- **Boshlanish va tugash:**
  - oldingi plan: `Pre → Start → Stop → Post`;
  - fon: `Pre → Start → Post (hali bor) → Stop (navbat) → SubagentStop (yo'q)`;
  - eski `claude`: `Pre → Post`, `Pre → Stop`;
  - `subagents.updated` hodisalari `agentEvent` sxemasidan o'tadi;
  - sahifa qayta yuklanganda `subagentEvents()` qayta yuboradi.
- **Parallel:**
  - bitta ishchida 3 ta turli `agent_type`. Start'lar boshqa tartibda keladi va tur bo'yicha to'g'ri bog'lanadi, teskari tartibda tugaydi;
  - ikki ishchining sub-agentlari aralashmaydi;
  - 20 ta cheklov.
- **Ishchi to'xtaganda:** ishchining 2 ta sub-agenti bor, PTY yopiladi (`137`), bo'sh ro'yxat keladi va `subagentEvents()` bo'sh qaytadi.
- **Tavsif 80 belgidan uzun:** 200 belgi 80 ga kesiladi, `…` bilan tugaydi. Roppa-rosa 80 belgi kesilmaydi. Qator uzilishlari bitta bo'shliqqa aylanadi.
- **Noto'g'ri payload** ilovani yiqitmaydi:
  - quyidagilar `null` qaytaradi va xato otilmaydi: `null`, matn, massiv, `tool_use_id` yo'q, 500 belgilik yoki raqamli `tool_use_id`, bo'sh yoki obyekt `agent_id`;
  - HTTP orqali yuborilganda `200 {}` qaytadi, hodisa chiqmaydi, keyingi to'g'ri hook ishlaydi.
- **Qo'shimcha:**
  - `SubagentStart`/`Stop` ochiq ruxsat so'rovini yopmaydi;
  - renderer `SubagentBoard` (`[]`, `agent.removed`, snapshot);
  - `+N` kartasi uz/en/ru tillarida.

## 4. Buyruqlar va natijalar

| Buyruq                                    | Natija                                                                                                                                      |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `git fetch && git merge origin/main`      | "Already up to date." (`05d5649`)                                                                                                           |
| `pnpm install --frozen-lockfile`          | 0, lockfile o'zgarmadi, yangi paket yo'q                                                                                                    |
| `pnpm lint`                               | 0 (`eslint . --max-warnings=0`)                                                                                                             |
| `pnpm typecheck`                          | 0 (6 loyiha)                                                                                                                                |
| `pnpm test`                               | 0: 125 + 87 (shared) + 5 + 59 + desktop **250 o'tdi, 2 o'tkazib yuborildi (252)**. Desktop'da 18 tasi yangi (`main` da 234 ta edi)          |
| `pnpm build`                              | 0                                                                                                                                           |
| `pnpm format:check`, `pnpm knip`          | 0, 0                                                                                                                                        |
| `pnpm e2e` (CI'dagi kabi, soxta `claude`) | **14 passed** (41.5 s), jumladan CSP testi: karta uslubi CSSOM orqali, CSP buzilmaydi. CI'da `xvfb-run`, lokal esa ekranda ishga tushirildi |

Birinchi `pnpm test` da 2 ta test yiqildi, ikkalasi tuzatildi:

- shartnoma fixture'ida yangi hodisa turi yo'q edi;
- `hooks.test.ts` 9 ta hook kutardi.

## 5. Skrinshotlar (`docs/reports/subagents-shots/`)

Demo rejimda olindi: oddiy `pnpm build` (`copied 0/11 prototype images`), yig'ilgan renderer lokal HTTP orqali ochildi, `?still`, headless Chrome (e2e paketidagi Playwright). `claude` ishlatilmadi. Skrinshotlarda **faqat koddan chizilgan grafika** bor: uchinchi tomon rasmi (MetroCity) yo'q, chunki uning litsenziyasi hali egasining qarori. Kichik personajlar ham koddan chizilgan zaxira figura: ishchining soch, teri, kiyim va shim ranglarida.

Rasm (MetroCity) bilan chizilgan yo'l faqat lokal tekshirildi. Git'dan tashqaridagi rasmlar bilan yig'ilganda kichik personajlar ishchi bilan bir xil sprite'da chiqdi. Bu skrinshotlar commit qilinmadi.

- `subagents-1440-office.png` (1440x900):
  - Ali'da 5 ta sub-agent: 4 tasi ko'rinadi va `+1`. Birinchisi `starting` holatida, xira;
  - Nur'da 2 ta, Sara'da 1 ta sub-agent;
  - kichik personajlar ishchi bilan bir xil ranglarda: Nur yashil, Ali qizil, Sara ko'k.
- `subagents-1440-hover.png`: sichqon Ali'ning sub-agenti ustida, kartada "Sub-agent / Check the colour contrast of the new buttons".
- `subagents-1440-more.png`: `+1` bosilgan, kartada "Yana 1 ta sub-agent / List CSS variables that are never used". Tab `office` da qoldi (terminal ochilmadi).
- `subagents-375-office.png`, `subagents-375-tap.png` (375x800): telefon o'lchamida ofis, Sara'ning sub-agenti bosilgan.

## 6. Nima sinalmadi

- **Haqiqiy `claude` bilan sinov qilinmadi** (vazifada taqiqlangan, limit sarflaydi). Quyidagilar faqat yordam matni va soxta payload'larga asoslangan:
  - `SubagentStart`/`SubagentStop` ning haqiqiy payload maydonlari va kelish tartibi;
  - 2.1.339 da `Agent` asbobi standart holda fonda ishlashi va `PostToolUse` ning ishga tushgan zahoti kelishi;
  - sub-agent ichidagi asboblar hook'lari (`PreToolUse` va h.k.) asosiy ishchining holatiga ta'sir qilishi. Bu oldingi xatti-harakat, bu PR uni o'zgartirmadi. Agar ularda `agent_id` bo'lsa, keyinchalik ajratish mumkin.
- **Parallel juftlash taxminiy.** Bir xil `agent_type` li bir nechta parallel ishga tushirishda `SubagentStart` → `PreToolUse` juftligi tartib bo'yicha tanlanadi. Xato bo'lsa ikki kichik personajning tavsiflari almashadi, soni esa to'g'ri qoladi.
- **Eski `claude` versiyalari** (`SubagentStart` ni bilmaydiganlari) settings faylini qabul qilishi sinalmadi.
- `PostToolUseFailure` hook'i ulanmagan. Muvaffaqiyatsiz `Agent` chaqiruvi bog'lanmagan bo'lsa navbat oxiridagi `Stop` da tozalanadi. Bog'langan bo'lsa `SubagentStop` yoki ishchi to'xtaganda tozalanadi.
- Ko'rinishning ishchi bilan bir xilligi `Wardrobe` so'rov tartibiga tayanadi (`OfficeRenderer` ichidagi `Wardrobe` yopiq, `packages/world` ga tegilmadi). 6 ishchi va 1 mehmonli demo'da ko'z bilan tekshirildi. Agar `packages/world` keyinchalik o'z tartibini o'zgartirsa, ranglar farq qilib qolishi mumkin. Tavsiya (UI agentiga): `OfficeRenderer` ga ochiq `appearanceOf(id)` qo'shish.
- Ishchi to'xtatilsa (Esc yoki `team.stop`) bog'langan sub-agent uchun `SubagentStop` kelmasligi mumkin. Unda kichik personaj ishchi jarayoni tugaguncha qoladi. Sinalmadi.
- Karta sarlavhasi `--color-accent` rangida. Hozir bu token `#f2f2f2` (oq): amber yoki ko'k palitra hali egasining qarori. Token o'zgarsa karta ham o'zgaradi.
- Tavsif kartasi faqat sichqoncha va bosish bilan ishlaydi. Ofis `canvas` i `aria-hidden`, klaviatura bilan sub-agent tavsifiga yetib bo'lmaydi. Ro'yxat panelida sub-agentlar ko'rsatilmaydi.

## Haqiqiy sinov uchun buyruq (egasi ishga tushiradi, limit sarflaydi)

AgentLounge'da bitta ishchi oching va unga yozing:

```
Use the Agent tool twice in parallel: one sub-agent lists the files in src/, another counts lines in README.md. Then summarise.
```

Kutilgan natija:

- ishchi stoli oldida 2 ta kichik personaj chiqadi;
- ustiga olib borilganda tavsifi ko'rinadi;
- ikkalasi tugagach personajlar yo'qoladi.
