# Ovozli kiritish: `packages/shared` o'zgarishi, 2026-12-10

Faqat **qo'shimcha**: hech narsa o'chmagan va nomi o'zgarmagan. (Runtime ham, UI ham shu vazifada bitta agentniki: reja `docs/reports/ptt-plan.md`.)

- **Yangi fayl `packages/shared/src/voice.ts`:** `VOICE_SAMPLE_RATE` (16000), `VOICE_MIN_MS` (400), `VOICE_MAX_MS` (60000), `VOICE_MIN_BYTES`, `VOICE_MAX_BYTES`, `voicePcm`, `voiceStatus` va tur nomlari.
- **Yangi buyruqlar (`agentCommands`):** `voice.status`, `voice.download {lang}`, `voice.cancelDownload`, `voice.remove {lang}`, `voice.transcribe {lang, pcm}` (`pcm` = `Uint8Array`, 16 kHz mono 16-bit, 60 soniyadan oshmaydi). Hammasi `strictObject`. Yangi hodisa yo'q: yuklash jarayoni `voice.status` ni so'rash bilan olinadi.
- **`settings.get` / `settings.set`:** ixtiyoriy `voiceLang` (`uz|en|ru`) va `voiceAutoSend` (boolean, yo'q bo'lsa o'chiq).
- **`agentErrorReason`:** `voice_engine_missing`, `voice_model_missing`, `voice_busy`, `voice_failed`, `voice_download_failed`, `voice_model_corrupt`, `voice_no_space`, `voice_too_short`, `voice_too_long`. Renderer ularni `err.<sabab>` matni bilan aytadi (uch tilda).
- **Renderer** konstantalarning nusxasini `apps/desktop/src/renderer/chat/voiceLimits.ts` da saqlaydi (renderer `@agentlounge/shared` dan faqat tur import qiladi, aks holda zod bundle'ga tushadi). Tengligini `apps/desktop/test/voice-controller.test.ts` tekshiradi.
- Preload o'zgarmadi: yangi buyruqlar mavjud oq ro'yxatga (`agentCommands` kalitlari) o'zi tushadi.
