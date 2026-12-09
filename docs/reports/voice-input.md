# Ovozli kiritish spike: yakuniy o'lchov (2026-12-09)

Reja: `docs/reports/voice-V0.md` (adabiyot sharhi) davomi. Bu hisobotda uchala til uchun Vosk small **shu kompyuterda, haqiqiy ovozda** o'lchandi. Kod yozilmadi, model yuklanmadi, paket qo'shilmadi, PR ochilmadi.

## 1. Sharoit

- Kompyuter: Intel i5-1235U, GPU yo'q (V0 hisoboti, 0-bo'lim).
- Namuna: 1 kishi, mikrofon `plughw:0,6`, 20 soniya, 16 kHz, mono, 16 bit (`wave` bilan tekshirildi).
- Dvigatel: Python `vosk`, har fayl uchun alohida jarayon (`bench.py`), CPU. Modellar oldindan yuklab qo'yilgan.
- Har fayl 2 marta o'lchandi; matn ikkala marta bir xil chiqdi.

## 2. Yakuniy jadval

| Til | Model                   | Namuna turi  | Xato / so'z | WER       | RTF (2 o'lchov) | Eng baland daraja (peak) |
| --- | ----------------------- | ------------ | ----------- | --------- | --------------- | ------------------------ |
| uz  | Vosk small `uz-0.22`    | haqiqiy ovoz | 2 / 22      | **9.1%**  | 0.033, 0.033    | 5990 = -14.8 dBFS        |
| en  | Vosk small `en-us-0.15` | haqiqiy ovoz | 3 / 26      | **11.5%** | 0.056, 0.057    | 2781 = -21.4 dBFS        |
| ru  | Vosk small `ru-0.22`    | haqiqiy ovoz | 3 / 20      | **15.0%** | 0.053, 0.045    | 3853 = -18.6 dBFS        |

RTF = dekodlash vaqti / audio vaqti (kichik yaxshi). Daraja int16 to'liq shkalasiga (32768) nisbatan; o'rtacha (RMS) -41.1 / -41.6 / -38.3 dBFS (uz / en / ru). Ovoz past, kuchaytirish zaxirasi bor.

WER: so'zma-so'z Levenshtein, kichik harf, tinish belgilarsiz, `ё`=`е`. Bitta odam, bitta jumla (20-26 so'z): **bitta xato ~4-5 punkt**, shuning uchun raqamlar statistik jihatdan zaif.

## 3. Oldingi o'lchov bilan solishtirish

| Til | Oldingi                          | Mening o'lchovim                      | Farq                                                                                                                                  |
| --- | -------------------------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| uz  | 2 xato / 24 so'z, ~8%, RTF ~0.04 | 2 xato / **22** so'z, 9.1%, RTF 0.033 | Xatolar bir xil ("agentlar"→"agentlari", "keyin"→"keng"). Asl matnda men 22 so'z sanadim, 24 emas; shu sabab 9.1%, 8% emas.          |
| en  | 3 xato / 26, ~12%                | 3 xato / 26, 11.5%                    | Mos. Xatolar bir xil ("there is"→"there's" 2 xato, "work"→"war"). RTF oldin berilmagan: 0.056-0.057.                                  |
| ru  | 3 xato / 20, ~15%                | 3 xato / 20, 15.0%                    | Mos. Xatolar bir xil ("в"→"был", "разделите"→"родили", ortiqcha "ты"). RTF oldin berilmagan: 0.045-0.053.                             |

Xato turlari to'liq mos tushdi; farq faqat uz so'z sanashida va yaxlitlashda.

## 4. Tavsiya

- **uz va en: Vosk small.** Real vaqtdan 18-30 baravar tez (RTF 0.03-0.06), model ~40-50 MB, oqimli. V1 diktovka bo'lgani uchun (odam tahrirlab, o'zi yuboradi) 9-12% xato toqat qilsa bo'ladi.
- **ru: Vosk small, "beta" belgisi bilan yoki shundayligicha qabul qilish. Qaror egasiniki.** 15% eng yomoni, "разделите"→"родили" kabi ma'noni buzadigan xato bor. Zaxira yo'l (V0, 5-bo'lim): `whisper.cpp` small, lekin u shu kompyuterda o'lchanmagan.
- Tavsiya faqat bitta odam, bitta toza jumla, bitta mikrofonga asoslangan; ko'proq namunasiz "tayyor" deb bo'lmaydi.

## 5. Xotira (RSS)

**Ilova darajasida RSS o'lchanmadi.** Qo'shimcha: `bench.py` mustaqil Python+Vosk jarayonining cho'qqi RSS'ini chiqaradi: uz 264 MB, en 200 MB, ru 247 MB. Bu Electron va `claude` sessiyalarisiz; V0 dagi ~1 GB byudjetni tekshirish uchun asos emas.

## 6. Sinalmaganlar

- Ilovada (AppImage) mikrofon tugmasi.
- Haqiqiy Electron aylanishi (main → alohida STT jarayoni → renderer) va ilova bilan birga RSS.
- Sintetik `voicelab.uz` namunalari: faqat qo'shimcha tekshiruv, bu jadvalga aralashtirilmadi, alohida ko'riladi.
- Qisqa buyruq (2-5 soniya), shovqin, boshqa ovoz/aksent, kod va ingliz so'zlari aralash nutq.
- 3 ta `claude` sessiyasi bilan bir vaqtda ishlash.
- Whisper variantlari shu kompyuterda o'lchanmadi.

## 7. Fayllar (repoga qo'shilmagan)

- uz: `~/Desktop/olam-voice-test.wav`
- en: `~/Desktop/olam-voice-en.wav`
- ru: `/tmp/claude-1000/s/278425249042/scratchpad/ru-take-latest.wav` (vaqtinchalik papka, tozalanishi mumkin)
- Modellar: `/tmp/claude-1000/s/278425249042/scratchpad/models/vosk-model-small-{uz-0.22,en-us-0.15,ru-0.22}`
- O'lchov skripti: `/tmp/claude-1000/s/278425249042/scratchpad/bench.py`

Audio fayllar repoga qo'shilmadi, o'chirilmadi, ko'chirilmadi.
