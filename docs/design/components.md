# Komponentlar

Rang, oraliq, radius, harakat faqat `@agentlounge/tokens` dan. Komponentda xom hex yozilmaydi.

## Umumiy qoidalar

- Interaktiv element: haqiqiy `button`, `a`, `input`, `select`, `summary`. `div`ga click qo'yilmaydi.
- Fokus: 3px `--color-focus` halqa, 2px bo'shliq. Hech qayerda o'chirilmaydi.
- Bosish maydoni kamida 44×44px. Istisno: matn ichidagi havola va chatdagi muallif nomi (kamida 24×24, WCAG 2.5.8).
- Holat hech qachon faqat rang bilan berilmaydi: matn bor, ustiga shakl.
- Piksel shrift (`--font-world-pixel`) faqat dunyodagi qisqa yorliqda.
- Ikonka: inline SVG, `aria-hidden`; yolg'iz ikonkali tugmada `aria-label`. Emoji yo'q.

## Xona joylashuvi

| Kenglik    | Joylashuv                                                                                                |
| ---------- | -------------------------------------------------------------------------------------------------------- |
| > 1180px   | dunyo+jamoa+ovoz · chat · vazifalar+natijalar                                                            |
| 761–1180px | chapda dunyo, ostida vazifalar; o'ngda chat                                                              |
| ≤ 760px    | sarlavha 2 qator; yig'iladigan dunyo; `Chat / Vazifalar / Natijalar` tablari; ovoz yozish maydoni ustida |

Mobilda chat balandligi ekranning kamida 30% (banner bor holatlarda 22%).

## Sarlavha va "To'xtat"

- "To'xtat" doim ko'rinadi, `danger` rang, ikonka + matn. Faol run yo'q yoki offline bo'lsa `disabled`.
- Tasdiq oynasi so'ralmaydi: to'xtatish shoshilinch amal, tayyor fayllar saqlanadi.
- Byudjet: `progress` + "ishlatilgan / limit token".
- Mobilda xona nomi sig'masa `…` bilan qisqaradi.

## Yozish maydoni

- Ikki holatli tanlagich: **Xabar** | **Buyruq** (`aria-pressed`). Buyruq rejimida maydon chegarasi va foni o'zgaradi, tugma matni "Ishni boshlash" bo'ladi. Desktopda bir qatorlik izoh ham bor.
- Bo'sh xonada standart rejim Buyruq, boshqa payt Xabar.
- @mention: tanlagich.
- Mikrofon tugmasi (diktovka): matnni maydonga qo'yadi, o'zi yubormaydi.

## Reja kartasi

- Har qatorda: raqam, vazifa, egasi, tekshiruvchi, "Avval: …" (bog'liqlik).
- `awaiting_approval`: vazifalar `claimed`; egasi `select`, "Vazifani o'chirish/qaytarish", "Tasdiqlab boshlash". Kamida bitta vazifa qolishi shart.
- O'chirilgan qator chizib ko'rsatiladi (`cancelled`); unga bog'liqlik boshqa qatorlardan olinadi va izoh chiqadi.
- Tasdiqdan keyin bitta yig'ilgan qatorga aylanadi.
- Tekshiruvchini odam o'zgartirmaydi.
- Sarlavhadagi vazifa soni maketda qat'iy "3"; mahsulotda ICU plural kerak.

## Chat xabarlari

| `Message.kind`   | Ko'rinish                        | Yorliq        |
| ---------------- | -------------------------------- | ------------- |
| command          | accent fon va chiziq             | Buyruq        |
| plan             | oddiy xabar + reja kartasi       | Reja          |
| claim            | yashil chiziq                    | Vazifani oldi |
| review           | sariq fon                        | Tekshiruv     |
| result           | 2px accent ramka, fayl tugmalari | Natija        |
| voice_transcript | `surface2` fon                   | Ovoz bilan    |
| system           | kichik, so'lg'in                 | —             |
| chat             | neytral                          | —             |

"Savol" ko'rinishi (`.msg.question`) maketda bor, lekin shartnomada bunday `kind` yo'q: `../contract-requests/02-ui-ehtiyojlari.md`. Qaror bo'lguncha oddiy `chat` sifatida chiziladi.

### Vazifa oqimi (uzun chat)

- `taskId` li xabarlar bitta `details` ichida: sarlavhada vazifa nomi, holat, xabar soni.
- Standart: hozir ishlanayotgan yoki e'tibor talab qiladigan vazifa ochiq, qolgani yig'iq. Foydalanuvchi ochgan/yopgan holat yangi hodisada o'zgarmaydi.
- `command`, `plan`, `result`, `system` oqimdan tashqarida, doim ko'rinadi.
- Yangi xabarda pastga suriladi. Foydalanuvchi yuqorida o'qiyotgan bo'lsa surilmaydi (maketda bu shart modellanmagan).
- `step=long`: 37 xabarli oqim, yig'iq holda.

## Chat ↔ dunyo bog'lanishi

Botni dunyoda, jamoa ro'yxatida yoki xabar muallifida bosish → sprite va ro'yxat qatori belgilanadi, uning xabarlari ramkalanadi, yig'iq oqim ochiladi. Qayta bosish bekor qiladi.

## Jamoa ro'yxati va dunyo

Ikkalasi bitta `bot.status` manbasidan. Holatlar: idle (doira), thinking, talking, working (kvadrat), reviewing (romb), blocked (chiziq). Koordinator yorliq bilan belgilanadi; xonada aynan bitta.

## Vazifa doskasi

Karta: nom, holat yorlig'i (`proposed, claimed, running, review, done, failed, blocked, cancelled`), egasi, qayta urinishda "Urinish 2/3".

## Ovoz paneli

Mikrofon o'chiq holda boshlanadi · kim gapiryapti · jonli transkript (mobilda yashirin) · "Botni gapirishdan to'xtatish" · "Ovoz saqlanmaydi" izohi · rad etilsa qizil banner, yozish ishlayveradi. Ovozli oddiy suhbatda faqat nomi aytilgan bot javob beradi.

## Artefakt

Ko'rinish / manba kodi / nusxalash / yuklab olish. HTML faqat `sandbox="allow-scripts"` iframe ichida (`allow-same-origin` hech qachon), alohida origindagi imzolangan havoladan. Maket `srcdoc` ishlatadi.

## Bot formasi

Ism (majburiy), vazifa, ko'rsatma, model, sprite, ovoz, asboblar, koordinator, yoqilgan. Koordinatorni yoqish rolni hozirgisidan ko'chiradi.

## Sozlamalar

API kalit (faqat last4), sarf jadvali, til, mavzu, ovoz, akkauntni o'chirish (tasdiq oynasi, fokus "Bekor qilish"da).

## Banner va bo'sh holat

`loading`: skeleton + `aria-busy`. `error`: `role="alert"` + qayta urinish. `offline`: sariq banner, yozish amallari o'chiq. `forbidden`: izoh + xonalarga qaytish.
