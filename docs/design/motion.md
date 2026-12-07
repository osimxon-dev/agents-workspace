# Harakat qoidalari

## Asosiy qoida

Harakat faqat haqiqiy holatdan chiqadi. Hodisa kelmagan bo'lsa bot "ishlayotgandek" ko'rsatilmaydi. Taymer bilan tasodifiy yurish, "band" animatsiyasi yo'q.

| `bot.status`            | Dunyoda                                      | Ro'yxatda                  |
| ----------------------- | -------------------------------------------- | -------------------------- |
| idle                    | joyida turadi                                | doira, "Bo'sh"             |
| thinking                | joyida, fikr belgisi                         | "O'ylayapti"               |
| working                 | stolida yozadi                               | kvadrat, "Ishlayapti"      |
| talking (`targetBotId`) | nishon botning yoniga boradi, keyin gapiradi | "Gaplashyapti"             |
| reviewing               | tekshirilayotgan ish stolida o'qiydi         | romb, "Tekshiryapti"       |
| blocked                 | to'xtab turadi, belgi                        | chiziq, "To'siqqa uchradi" |

- Run `paused`, `cancelled`, `failed`, `done` yoki ulanish uzilganda barcha ish animatsiyasi to'xtaydi.
- Yo'l tugamasdan holat o'zgarsa, sprite yangi nishonga buriladi; eski harakat oxirigacha o'ynalmaydi.
- Chat dunyoni kutmaydi: xabar darhol chiqadi.

## Davomiylik

| Token                       | Qiymat | Qayerda                        |
| --------------------------- | ------ | ------------------------------ |
| `--motion-duration-fast`    | 120ms  | hover, bosish                  |
| `--motion-duration-base`    | 200ms  | panel, banner, karta ochilishi |
| `--motion-duration-slow`    | 320ms  | maketdagi sprite ko'chishi     |
| `--motion-ease-out` / `-in` |        | kirish / chiqish               |

Haqiqiy dunyoda yurish davomiyligi masofaga bog'liq (07 belgilaydi), piksel qadamli (`steps`). Faqat `transform` va `opacity` animatsiya qilinadi; maket `left/top` ishlatadi, buni ko'chirmang.

## `prefers-reduced-motion`

Davomiyliklar 1ms bo'ladi (`tokens.css`), skeleton pulsatsiyasi o'chadi, sprite yurmasdan yangi joyda paydo bo'ladi. Ma'lumot yo'qolmaydi: holat matni doim bor. PixiJS CSS o'zgaruvchisini o'qimaydi, 07 `matchMedia` ni o'zi tekshiradi.

## Ovoz bilan bog'liq

"Gapiryapti" belgisi faqat `voice.speaking{on:true}` paytida.
