# Tomorrow's work: 2026-12-03 (payshanba)

Yagona umumiy reja: `docs/roadmap/00-yagona-reja.md`. Bu fayl faqat ertangi kun uchun.

## 1. Referens (faqat ilhom, nusxa emas)
Pinterest'dagi "web designing 2026" video pin'i (18 soniya). Men uning faqat 4-5 ta past sifatli kadrini ko'rdim, shuning uchun quyidagi tavsif to'liq emas.
- **Ko'ringani:** qorong'i, sinematik 3D sahna; zarrachalar bilan yasalgan personaj; yozuvlar sahnada suzib yuradi; pastda iliq chiroq nuri tushgan yog'och pol; oxirida agentlikning kontakt kartasi.
- **Sizning shartingiz:** "bir xil bo'lsin demadim, shunchaki referens". Shuning uchun uni ko'chirmaymiz, faqat kayfiyatini olamiz.

### Referensdan olamiz
- Qorong'i, sokin umumiy fon
- Yorug'lik bilan e'tiborni boshqarish: faol agent atrofi yorug', qolgani biroz xira
- Chuqurlik: chetlarda qorayish (vignette), silliq kamera harakati
- Katta, toza tipografiya, kam matn
- Kam rang: qora + bitta iliq urg'u

### Olmaymiz
- Haqiqiy 3D va og'ir zarrachalar: kompyuteringiz 7 GB, Electron va bir nechta `claude` agenti allaqachon og'ir
- Ko'p animatsiya: "minimal va murakkab emas" talabingizga zid, `prefers-reduced-motion` ni ham buzadi
- Piksel uslubni almashtirish

## 2. O'zgartirish va qilish kerak bo'lgan dizayn ishlari (UI agent)
| # | Ish | Tayyor mezoni |
|---|---|---|
| 1 | **Art bosqichi** (qatlamli personajlar, zonali ofis): `docs/roadmap/01-ui-ux-agent.md` dagi "Art bosqichi" | 1440×900 skrinshot, 3 marta yaxshilangan, har agent boshqacha ko'rinadi |
| 2 | **Atmosfera qatlami:** qorong'i xona, monitor va lampa yorug'ligi (faqat holatdan: ishlayotganda monitor yoqiq), derazadan iliq nur, chetlarda qorayish | ofis jonli, lekin 30 fps dan past tushmaydi |
| 3 | **Faol agentga e'tibor:** tanlanganda kamera silliq yaqinlashadi, qolganlari biroz xira | chatda agent tanlansa ofis javob beradi |
| 4 | **Palitra:** qora fon + bitta iliq urg'u (amber) yoki sovuq (ko'k). Ikkisini maketda yonma-yon ko'rsat, egasi tanlaydi | `packages/tokens` da bitta joyda almashadi |
| 5 | **Tipografiya:** bitta zamonaviy shrift, katta sarlavha, kam matn; chat paneli qora, nozik chiziqlar | kontrast AA |
| 6 | **Mikro-harakat:** pufaklar silliq chiqadi | `reduced-motion` da hammasi o'chadi, ma'lumot yo'qolmaydi |
| 7 | **Ixtiyoriy:** birinchi ochilish ekrani ("Olam" va kichik ofis kadri) | faqat 1-6 tayyor bo'lgach |

Ish tartibi: avval 1, keyin 2, qolganlari. Har bosqichda skrinshot va hisobot.

## 3. Ertalab sizdan
- [ ] `docs/art-plan` branchini `main` ga qo'shish (Pull Request); u UI agentning art vazifasini o'z ichiga oladi
- [ ] UI agentning natijasini ko'rish: `cd ~/Desktop/agents-workspace-main && git pull && npx pnpm@12.25.1 dev`
- [ ] Palitra tanlovi: iliq (amber) yoki sovuq (ko'k)
- [ ] MetroCity litsenziyasini tasdiqlash (rasmlar git'da emas, shuning uchun shoshilinch emas, chiqarishdan oldin)

## 4. Agentlar (bir vaqtda bitta, limit uchun)
1. **UI agent:** art bosqichi, keyin atmosfera qatlami. Matn: `docs/roadmap/01-ui-ux-agent.md` dagi "Art bosqichi" va shu fayldagi 2-bo'lim.
2. **Runtime agent:** B bosqich (haqiqiy holat), keyin C (saqlash va `--resume`). Matn: `docs/roadmap/02-runtime-agent.md`.
Limit: haftalik ~60% edi. Ikkalasi parallel emas.

## 5. Keyingi katta qadamlar
D guruh chati, E ruxsatlar markazi va o'zgarishlar, E+ ofis muharriri. Ular `docs/roadmap/00-yagona-reja.md` da.

## 6. Shoshilmaydigan qarorlar
- [ ] Nom: "Olam" band emasligini tekshirish
- [ ] Litsenziya va README
- [ ] Yakuniy ko'rinish uchun pullik to'plam (LimeZu Modern Office) olinadimi: rasmlar ochiq repo'ga qo'shilmaydi
