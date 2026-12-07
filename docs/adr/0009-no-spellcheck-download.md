# 0009: Chromium imlo tekshiruvi va lug'at yuklashni o'chirish

**Holat:** qabul qilingan (2026-12-06).  
**Manba:** C4 bandi ([`docs/reports/ui-c3-c4-d2.md`](../reports/ui-c3-c4-d2.md), `apps/desktop/src/main/index.ts`).

## Kontekst

AgentLounge maxfiylik va'dasiga ko'ra ilova o'zi hech qanday tashqi serverga so'rov yubormaydi. Biroq AppImage tarmoq jurnalini (`--log-net-log`) tekshirish paytida Chromium Linux'da ishga tushganda Google serveridan (`redirector.gvt1.com`) Hunspell imlo tekshiruvi lug'atini (`en-US-10-2.bdic`) yuklab olayotgani aniqlandi — hatto `webPreferences.spellcheck: false` va `session.setSpellCheckerEnabled(false)` yoqilganida ham.

## Qaror

`apps/desktop/src/main/index.ts` da uchta himoya birgalikda qo'llanadi:

1. `BrowserWindow` `webPreferences.spellcheck: false`.
2. `session.defaultSession.setSpellCheckerEnabled(false)`.
3. `session.defaultSession.setSpellCheckerLanguages([])` (bo'sh tillar ro'yxati).

## Oqibatlar

- Bo'sh til ro'yxati bilan Chromium yuklab olish uchun lug'at topmaydi: yakuniy AppImage tarmoq sinovida (`--log-net-log`, 30+ s) tashqi hostlar soni **0** ga tushdi va `Dictionaries` papkasi bo'sh qoldi.
- Chat va dialog kiritish maydonlarida brauzerning qizil imlo chiziqlari chiqmaydi (loyiha uch tilda bo'lgani uchun bu kutilgan xatti-harakat).
- "Ilova o'zi hech qayerga ma'lumot yubormaydi" bayonoti (README, `install.md`, ilovadagi "Ma'lumot" paneli) texnik jihatdan haqiqatga mos bo'ladi.
