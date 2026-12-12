# Personaj tanlovi endi ofisda ko'rinadi (fix/sprite-choice)

## Muammo

"Ishchi qo'shish" oynasidagi "Personaj" tanlovi (Boshliq, Moviy, Yashil, Qum, Binafsha, Pushti, Firuza, Qizil) `spriteKey` sifatida saqlanardi, lekin ofis uni ishlatmasdi. `packages/world/src/draw.ts` dagi `lookOf` tanani ishchi id'sidan (`lookFor(a.id)`), ko'ylak rangini ismdan (`shirtFor(a.name)`) olardi. "Moviy" tanlagan foydalanuvchi ko'k ko'ylakli personajni ko'rmasdi. Unslop polish ko'rib chiqishida topildi (`unslop-polish.md`).

`LOOKS` dagi ko'ylak ranglari tanlov nomlariga allaqachon mos edi (lead oq, worker-1 ko'k, worker-2 yashil, worker-3 qum, worker-4 binafsha, worker-5 pushti, worker-6 firuza, worker-7 qizil). Faqat chizish ularni ishlatmasdi.

## Nima qilindi

- `packages/world/src/tone.ts`: yangi `lookOf(agent)`. `spriteKey` ma'lum kalit bo'lsa, o'sha personaj ko'ylagi bilan birga chiziladi. Mehmon sessiyalari (`spriteKey: 'guest'`) va kaliti yo'q yozuvlar avvalgidek tanani id'dan, ko'ylakni ismdan oladi, shuning uchun ular bir-biridan farq qilishda davom etadi.
- `packages/world/src/draw.ts`: lokal `lookOf` olib tashlandi, `tone.ts` dagisi ishlatiladi. Ism yonidagi kvadrat (`dot`) ham endi personajning ko'ylak rangida, shuning uchun yorliq va personaj bir xil rangda.
- `apps/desktop/src/renderer/dialogs/addDialog.ts`: yangi `freeSprite(used)`. Dialog har ochilganda hali hech bir ishchi kiymagan birinchi personajdan boshlanadi (Boshliq oxirida). Hammasi band bo'lsa, tartib bilan takrorlanadi. Ilgari doim "Moviy" edi, endi tanlov ishlagani uchun hamma bir xil ko'rinib qolmaydi.
- `apps/desktop/src/renderer/app/main.ts`: dialogga ishlayotgan ishchilarning `spriteKey` lari beriladi (qatorlar soni o'zgarmadi, 198).
- Testlar: `packages/world/test/look.test.ts` (2 ta), `apps/desktop/test/renderer-add-sprite.test.ts` (3 ta).

## Tekshiruv

| Buyruq                                 | Natija                                                                                                                         |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `pnpm typecheck`                       | exit 0                                                                                                                         |
| `pnpm test`                            | exit 0: desktop 772 o'tdi + 2 o'tkazib yuborildi (haqiqiy `claude` kerak), world 113, worker 125, shared 105, cli 44, tokens 5 |
| `pnpm build`                           | exit 0                                                                                                                         |
| `pnpm lint`, `pnpm knip`               | exit 0                                                                                                                         |
| `prettier --check` (o'zgargan fayllar) | toza                                                                                                                           |

Skrinshotlar `sprite-choice/` da. `before-office-1440.png` da ko'ylaklar ismdan olingan, `after-office-1440.png` da tanlovdan: Nur oq (Boshliq), Ali ko'k, Vali yashil, Sara qum rangida, Dilya binafsha, Omon pushti. `after-add-1440.png`: demo ofisda 6 ta ishchi bor, dialog birinchi bo'sh personajdan ("Firuza") boshlandi. `after-office-375.png`: telefon kengligi. Demo rejim, qurilgan renderer, Electron + Playwright.

## Bilish kerak bo'lgan narsalar

- **Eski ishchilar.** Ilgari dialog doim "Moviy" (`worker-1`) dan boshlanardi, shuning uchun tanlovga tegilmagan eski ishchilar `worker-1` bilan saqlangan. Ular Tarixdan qayta ochilsa, endi bir xil ko'rinadi (tana ham, ko'ylak ham), chunki tanlov butun ko'rinishni belgilaydi. Yangi qo'shilgan ishchilar bunga duch kelmaydi (`freeSprite`). Haqiqiy profilda sinalmadi.
- Ixtiyoriy art-pack yo'li (`sprites.ts`, `appearanceFor`) hamon id'dan oladi. Art-pack repo bilan birga kelmaydi (litsenziya), shuning uchun u yerga tegilmadi va sinalmadi.
- Haqiqiy `claude` ishga tushirilmadi.
