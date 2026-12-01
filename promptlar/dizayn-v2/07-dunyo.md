# 07 Piksel dunyo: o'ng panel

Boshlash sharti: egasi 02 ning maketini tasdiqlagan.

1. Canvas panelni to'ldiradi, o'lcham o'zgarsa butun masshtab bilan moslashadi; ofis markazda.
2. Holat pufagi va ism personaj ustida; ustma-ust tushmaydi.
3. Ustida tugma, minimap, panel yo'q. Faqat surish va masshtab.
4. `onSelectBot` chatni filtrlaydi. Tanlangan personaj ajralib turadi.
5. Gapirayotganga halqa (`voice.speaking`).
6. Keyinga: xona muharriri, dunyo xaritasi, odam avatarining yurishi.
7. `reducedMotion` da yurish yo'q, pufak qoladi. Ismlar va holatlarning matn nusxasini 06 chat qatorida beradi: `WorldState` dan tashqari ma'lumot o'zingda saqlama.

## Tayyor mezoni
Demo sahifada 8 bot, har holat; 4 bot 1440×900 panelda bir qarashda ajraladi; sahifa yashirilganda sikl to'xtaydi.

## Umumiy qoida
Avval `docs/CONTRACT.md` va `promptlar/dizayn-v2/00-minimal-yonalish.md` ni o'qi. Eski promptingdagi egalik va sifat talablari kuchda; dizayn bo'yicha zid joyda yangi yo'nalish ustun. Faqat o'z papkangda ishla, alohida branch yoki worktree'da. Hisobot: `docs/reports/<raqam>-v2.md`.
