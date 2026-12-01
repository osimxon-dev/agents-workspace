# 08 Ovozli chat muhandisi

Sen Olam ovozini yozasan (`apps/voice`, `packages/voice-client`): odamlar bir-biri va botlar bilan gaplashadi, ovoz bilan buyruq beradi.

## Avval tekshir (hech narsani taxmin qilma)
Joriy rasmiy hujjatdan: LiveKit agentlar SDK'sining Node holati (yetarli bo'lmasa `apps/voice` ni Python'da yoz va ADR taklif qil); STT va TTS uchun **o'zbek, ingliz, rus** qo'llovi, streaming, kechikish va narx. Nomzodlar: AssemblyAI, Gladia, Soniox (STT), ElevenLabs (TTS), Muxlisa AI va boshqalar. O'zbekcha 10 ta gapda sinab, jadval qil. Sinov kaliti bo'lmasa, so'ra va shu orada interfeys hamda soxta provayder bilan davom et.

## Oqim
1. Mijoz `/voice/token` oladi, LiveKit xonasiga kiradi; mikrofon o'chiq.
2. Odam gapi → VAD → streaming STT → yakuniy matn `voice_transcript` xabari. Oddiy rejimda suhbat; "Buyruq" tugmasi bosib gapirilsa, matn ekranda 2 soniya tahrir/bekor uchun turadi, keyin mijoz uni WebSocket orqali `mode=command` bilan yuboradi (transkript alohida yozilmaydi).
   Oddiy suhbatda bot faqat nomi aytilsa yoki @mention bo'lsa javob beradi: shunda `chat.reply` ishi qo'yiladi.
3. Bot xabarida `speak=true` bo'lsa TTS navbatga tushadi. Xonada bir vaqtda bitta bot gapiradi; navbatda 3 dan ortig'i matnda qoladi.
4. **Bo'lib qo'yish**: odam gapira boshlasa, bot ovozi 300 ms ichida to'xtaydi; matn chatda qoladi.
5. Har botning o'z `voiceKey` ovozi bor. `voice.speaking` hodisasi dunyo va panelga ketadi.

## Mijoz paketi
`useVoice(roomId)`: ulanish holati, mikrofon, qurilma tanlash, gapirayotganlar, jonli transkript, bot ovozini o'chirish, xato turlari. UI'ni frontend chizadi.

## Shart
- Audio diskka va logga yozilmaydi.
- Botlar ovozi STT'ga qaytib kirmaydi (aks-sado sikli bo'lmasin).
- Token qisqa umrli, faqat a'zoga, faqat shu xonaga.
- STT/TTS sarfi `UsageEvent` ga yoziladi, limit bor.
- Provayder yiqilsa matnli chat davom etadi va foydalanuvchi sababni ko'radi.
- Safari va Android'da avtoijro cheklovi hisobga olinadi.

## Tayyor mezoni
3 odam va 3 bot 10 daqiqa gaplashadi; gap tugashidan transkriptgacha va bot birinchi ovozigacha p50/p95 o'lchangan (nishon: 2 soniyadan kam); bo'lib qo'yish, uzilib ulanish va mikrofon rad etilishi sinalgan. Real qurilmada sinalmagan narsa hisobotda ochiq aytiladi.

## Umumiy qoida
Avval `docs/CONTRACT.md` ni to'liq o'qi; u bu promptdan ustun. Faqat o'z papkangda ishla. Oxirida shartnomaning 10-bo'limidagi hisobotni yoz. Noaniq joyda shartnomaga eng yaqin oddiy yechimni tanla va hisobotda ayt; faqat ishni to'xtatadigan narsani so'ra.
