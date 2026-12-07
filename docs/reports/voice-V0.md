# Ovozli chat V0: lokal STT/TTS variantlari (2026-12-03)

Reja: `agetnts-workspace-tomorrow's-plan.md` 7.4, qadam V0. Kod yozilmadi, modellar o'rnatilmadi, **hech narsa shu kompyuterda o'lchanmadi**. Quyidagi raqamlar model kartalari va uchinchi tomon maqolalaridan olingan; ular turli test to'plamlarida va turli kompyuterlarda o'lchangan, shuning uchun o'zaro solishtirib bo'lmaydi. Ishonchsiz joylar "?" yoki "xotiradan" bilan belgilangan.

## 0. Cheklovlar (shu kompyuter)

- Intel i5-1235U, 12 oqim, **GPU yo'q** (`nvidia-smi` topilmadi), jami ~6 GB RAM (`free`); `runtime-open-questions.md` sinovi paytida bo'sh xotira ~1.5-1.9 GB edi.
- 3 ta `claude` sessiyasi ~1.6 GB oladi (runtime-open-questions.md, 3-bo'lim). Demak STT/TTS uchun amaliy byudjet **~1 GB atrofida, tepa chegara ~1.5 GB**; ishlatilmayotganda model xotiradan tushirilishi kerak.
- Natija: katta modellar (Whisper medium/large, Parakeet 0.6B, LLM-asosli TTS) agentlar bilan birga ishlashga xavfli. "Xotira" ustuni shu byudjetga nisbatan baholangan.

## 1. STT (nutq → matn)

| Variant                                                                                                                          | uz                                                                                                                          | ru      | en      | Hajm / xotira                                            | Tezlik (CPU)                                                                                        | Litsenziya                                                                                 | Izoh                                                                                                                                                   |
| -------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ------- | ------- | -------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Vosk small** (`vosk-model-small-uz-0.22`, `-ru-0.22`, `-en-us`)                                                                | bor                                                                                                                         | bor     | bor     | ~40-50 MB har biri                                       | tez, oqimli                                                                                         | Apache-2.0                                                                                 | Sifati past, tahrir kerak bo'ladi. O'zbek uchun katta Vosk modeli topilmadi.                                                                           |
| Vosk katta (`ru-0.22` ~1.5 GB, `en-us-0.22` ~1.8 GB)                                                                             | yo'q                                                                                                                        | bor     | bor     | 1.5-1.8 GB disk, RAM undan ko'p                          | o'rtacha                                                                                            | Apache-2.0                                                                                 | Byudjetga sig'maydi.                                                                                                                                   |
| **Whisper original** (`whisper.cpp` / `faster-whisper`)                                                                          | **juda yomon**: large-v3 FLEURS WER ~87% (Ovoz kartasi)                                                                     | yaxshi? | yaxshi? | tiny ~0.4 GB ... medium 1.5-5 GB? (manbalar farq qiladi) | whisper.cpp fp32 ~6x real-vaqt, ~1 GB; faster-whisper int8 ~7.6x, ~1.5 GB (model o'lchami noma'lum) | MIT (xotiradan)                                                                            | Rus/ingliz uchun asos variant. O'zbek uchun original yaramaydi.                                                                                        |
| **Whisper, o'zbekcha fine-tune** (medium): `islomov/*` (Ovoz, Navai, Rubai), `aisha-org/whisper-medium-uz`, `Kotib/uzbek_stt_v1` | **yaxshiroq**: FLEURS WER 17-27% (kartalardagi; har xil to'plam, ba'zilari 20 qisqa klipda); Common Voice 17: 31.8% (aisha) | ?       | ?       | medium ~0.8B parametr: int8 ~1-1.5 GB?                   | CPU'da real vaqtdan sekin bo'lishi mumkin?                                                          | asosan Apache-2.0 (har birini tekshirish kerak; Kotib uchun faqat uchinchi tomon ro'yxati) | **O'zbek uchun eng real nomzod**, lekin xotira/tezlik chegarada. `whisper-small-uz` yengilroq, ammo WER 35-47%. Ovoz modeli vaqt belgilarini bermaydi. |
| **NVIDIA Parakeet-tdt-0.6b-v3**                                                                                                  | **yo'q** (25 Yevropa tili)                                                                                                  | bor     | bor     | 0.6B parametr                                            | CPU'da og'ir?                                                                                       | CC-BY-4.0 (HF/NGC); NVIDIA kartasi "Open Model License" deydi: manbalar ziddiyatli         | O'zbekni qoplamaydi, 7 GB uchun og'ir.                                                                                                                 |
| Meta MMS / SeamlessM4T                                                                                                           | bor                                                                                                                         | bor     | bor     | katta                                                    | sekin                                                                                               | CC-BY-NC (xotiradan)                                                                       | Notijorat.                                                                                                                                             |
| **Brauzer `SpeechRecognition`** (Electron)                                                                                       | ?                                                                                                                           | ?       | ?       | 0                                                        | tarmoqqa bog'liq                                                                                    | xizmat shartlari                                                                           | 3-bo'limga qarang.                                                                                                                                     |

## 2. TTS (matn → ovoz)

| Variant                                         | uz                 | ru                                                          | en   | Hajm / xotira                   | Tezlik                                           | Litsenziya                                                            | Izoh                                                                                                                                     |
| ----------------------------------------------- | ------------------ | ----------------------------------------------------------- | ---- | ------------------------------- | ------------------------------------------------ | --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| **Piper**                                       | **ovoz topilmadi** | bor (denis CC0; ruslan CC-BY-NC-SA; irina "ko'rsatilmagan") | bor  | ~60-110 MB har ovoz (xotiradan) | CPU uchun yaratilgan (xotiradan)                 | **dvigatel GPL-3.0**; ovozlar alohida: CC0/CC-BY/MIT/Apache va NC bor | Har ovozning MODEL_CARD'ini tekshirish shart. GPL dvigatelni alohida jarayon sifatida ishga tushirish (yuridik jihat alohida ko'rilsin). |
| **Ovoz TTS v1** (`ali10x/ovoz-tts-v1`)          | bor                | ?                                                           | ?    | ~4.5M parametr, CPU/brauzer     | ehtimol tez?                                     | Apache-2.0 (kartada)                                                  | Juda kichik; sifati eshitilmagan.                                                                                                        |
| **Gapiring v2** (gapi.uz)                       | bor                | ?                                                           | ?    | ?                               | ?                                                | kod MIT, model/ovozlar CC BY 4.0 (saytda)                             | Saytda "to'liq oflayn". Hajm va tezlik topilmadi.                                                                                        |
| **Nano uzbek TTS** (`repli-ai`)                 | bor                | yo'q                                                        | yo'q | kichik, noldan o'qitilgan       | ?                                                | Apache-2.0                                                            | Eshitilmagan.                                                                                                                            |
| MMS-TTS `uzb-script_cyrillic` / latin           | bor                | -                                                           | -    | ~100-150 MB?                    | maqbul?                                          | **CC-BY-NC 4.0**                                                      | Notijorat; mahsulotga mos emas.                                                                                                          |
| Navoiy TTS (AISHA)                              | bor                | -                                                           | -    | CosyVoice2-0.5B asosida: og'ir  | GPU kerak bo'lishi mumkin                        | Apache-2.0, asos modeli litsenziyasi aniqlanmadi                      | GPU'siz kompyuter uchun og'ir.                                                                                                           |
| Uzbek F5-TTS (`mrmuminov`)                      | bor                | -                                                           | -    | 335M                            | CPU'da real vaqtdan 8-25 baravar sekin (muallif) | ?                                                                     | CPU uchun yaramaydi.                                                                                                                     |
| Vosen-TTS, Anadil (VoxCPM2 LoRA), Chatterbox uz | bor                | -                                                           | -    | og'ir                           | ?                                                | OpenRAIL-M / MIT (asos modeli noaniq)                                 | Vosen Tiny "ishlab chiqarish uchun emas".                                                                                                |
| **Silero TTS**                                  | ?                  | bor                                                         | bor  | ~50-100 MB?                     | tez?                                             | **CC BY-NC 4.0** (repo)                                               | Notijorat. O'zbek ovozi borligi tasdiqlanmadi.                                                                                           |
| Kokoro (~82M)                                   | yo'q               | yo'q                                                        | bor  | kichik                          | tez                                              | Apache-2.0 (xotiradan)                                                | Bu sessiyada tekshirilmagan. Ingliz uchun nomzod.                                                                                        |
| espeak-ng                                       | bor?               | bor                                                         | bor  | juda kichik                     | juda tez                                         | GPL-3.0 (xotiradan)                                                   | Robotsimon ovoz; faqat zaxira. O'zbek tekshirilmagan.                                                                                    |

## 3. Brauzerning o'rnatilgan nutqni aniqlashi (Electron)

Reja "sinalmagan" degan edi, hozir ham **sinalmagan**; faqat qidiruv natijasi: Electron Chromium'ga asoslangan va Google API kalitlari yo'q, shuning uchun `webkitSpeechRecognition` odatda `network` xatosi beradi. Kalit/`GOOGLE_API_KEY` haqidagi gaplar ziddiyatli, rasmiy tasdiq yo'q. Ishlagan taqdirda ham audio Google serveriga ketadi. **Tavsiya etilmaydi** (ishonchsiz va maxfiy emas).

## 4. Bulut xizmatlar (faqat ma'lumot, tavsiya emas)

Misollar: Google Cloud STT/TTS, Azure Speech, ElevenLabs (o'zbek TTS taklif qiladi), OpenAI Whisper API, brauzerning Google'ga ulanuvchi `SpeechRecognition`'i.
Maxfiylik xavflari:

- Mikrofon audiosi (ovoz biometrik ma'lumot) uchinchi tomon serveriga ketadi; saqlanishi, o'qitishda ishlatilishi, jurnalga yozilishi xizmat shartlariga bog'liq.
- Ovoz buyruqlari **kodni boshqaradigan agentlar**ga ketadi: aytilgan mazmun (loyiha nomlari, fayl yo'llari, tasodifan aytilgan kalitlar) tashqariga chiqadi.
- Tarmoq uzilsa funksiya ishlamaydi; kalit va kvota boshqaruvi kerak; ma'lumotni chegaradan chiqarish cheklovlari bo'lishi mumkin.
- 7.4 V4 talabi ("ovoz saqlanmaydi", mikrofon standart o'chiq) bulutda kafolatlanmaydi.

## 5. Tavsiya

1. **Ingliz va rus STT:** `whisper.cpp` (`small` yoki kichikroq, kvantlangan) yoki Vosk small. Avval o'lchang; kompyuter band bo'lsa Vosk small zaxira.
2. **O'zbek STT:** o'zbekcha fine-tune Whisper (medium) eng yaxshi sifat beradi, lekin xotira/tezlik **o'lchanishi shart**; sig'masa `whisper-small-uz` yoki Vosk `uz-0.22` (sifat past). V1 diktovka bo'lgani uchun (odam tahrirlab, o'zi yuboradi) xatolar toqat qilsa bo'ladi.
3. **TTS (V3, ixtiyoriy):** rus/ingliz uchun Piper (CC0/CC-BY ovozlar, alohida jarayon) yoki Kokoro (ingliz). O'zbek uchun hozircha **tasdiqlangan yaroqli yechim yo'q**; Apache/CC-BY nomzodlar (Ovoz TTS v1, Gapiring, Nano) avval eshitib baholanishi kerak, bo'lmasa V3 o'zbekchada qoldiriladi.
4. Brauzer `SpeechRecognition`idan va bulutdan voz kechish.
5. Amalga oshirish: STT'ni Electron main'dan alohida jarayon sifatida ishga tushirish, ishlatilmaganda tushirish. V1 dan oldin quyidagi 6-bo'limdagi qisqa o'lchov o'tkazilsin.
6. Vosk small xotiraga sig'ishi aniq, shuning uchun "umuman yaroqli yechim yo'q" holati kutilmaydi; **o'zbek sifati** esa shartli.

## 6. Nima sinalmagan

- Hech bir model shu kompyuterda ishga tushirilmadi: haqiqiy RAM cho'qqisi (RSS), real-vaqt koeffitsienti (RTF), sovuq ishga tushish vaqti.
- O'zbek WER: raqamlar turli to'plamlardan (FLEURS, Common Voice, 20 kliplik tanlov). Bizning sohada (kod, loyiha nomlari, ingliz so'zlari aralash nutq) sifat noma'lum.
- Mikrofondagi real shovqin, aksent, qisqa buyruq (2-5 soniya) sifati; Whisper'ning qisqa audioda "gallyutsinatsiya"si.
- 3 ta `claude` sessiyasi + Electron bilan band bo'lganda STT/TTS ishlashi (xotira bosimi, swap).
- O'zbek TTS ovozlarining eshitilgan sifati; Gapiring/Ovoz/Nano hajmi va tezligi.
- Litsenziyalar faqat kartalar va qidiruvdan o'qildi; tasdiqlanmaganlar: Kotib, Gapiring, har bir Piper ovozi, Silero (o'zbek), Kokoro, MMS, Whisper. Mahsulotga kiritishdan oldin asl LICENSE/MODEL_CARD o'qilsin; GPL (Piper, espeak-ng) va NC (MMS, Silero) cheklovlari alohida ko'rilsin.
- Brauzer `SpeechRecognition`ining joriy Electron versiyasida ishlashi.
- Aks-sado sikli (bot ovozi STT'ga kirishi) va mikrofon ruxsati oqimi (V4 sohasi).

## Manbalar

- Ovoz Whisper medium uz: https://huggingface.co/rahimjonkomiljonov/ovoz-whisper-medium-uz
- aisha-org Whisper uz: https://huggingface.co/aisha-org/whisper-medium-uz
- Kotib: https://huggingface.co/Kotib/uzbek_stt_v1 (litsenziya tekshirilmagan)
- Rubai: https://huggingface.co/islomov/rubaistt_v2_medium
- Vosk modellari: https://alphacephei.com/vosk/models
- Parakeet v3: https://huggingface.co/nvidia/parakeet-tdt-0.6b-v3
- Piper ovozlari: https://github.com/rhasspy/piper/blob/master/VOICES.md
- MMS-TTS uz: https://huggingface.co/facebook/mms-tts-uzb-script_cyrillic
- Ovoz TTS: https://huggingface.co/ali10x/ovoz-tts-v1
- Nano: https://huggingface.co/repli-ai/nano-uzbek-tts
- Gapiring: https://gapi.uz/en/gapiring/
- Navoiy TTS: https://aisha.group/en/blog/navoiy-tts-open-source-uzbek-text-to-speech
- Uzbek F5-TTS: https://huggingface.co/mrmuminov/f5-tts-uzbek
- Silero: https://github.com/snakers4/silero-models
- Whisper tezlik/xotira (ikkilamchi): https://www.ssdnodes.com/learn/self-hosted-speech-to-text-and-tts
- Electron nutq xatosi: https://groups.google.com/a/chromium.org/g/chromium-dev/c/RBZXqc0Zvmc
