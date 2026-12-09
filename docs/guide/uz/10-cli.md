# Terminaldan boshqarish: `agentlounge`

Ishlayotgan AgentLounge ilovasini boshqaradigan kichik buyruq qatori vositasi. Ishchilarni o'zi ishga tushirmaydi: ishchilar ilovada yashaydi, CLI faqat ilova bilan gaplashadi.

```
npx agentlounge <buyruq>
```

Paketda faqat boshqaruv vositasi bor, ilovaning o'zi yo'q. Avval ilovani o'rnating (`docs/install.md`). CLI matnlari inglizcha (terminal uchun).

## Buyruqlar

| Buyruq                               | Nima qiladi                                                                                  |
| ------------------------------------ | -------------------------------------------------------------------------------------------- |
| `agentlounge list [--json]`          | Ishchilar va ularning holati                                                                 |
| `agentlounge add <papka> [--name N]` | Papkada ishchi ishga tushiradi (ilovadagi ishchilar chegarasi shu yerda ham amal qiladi)     |
| `agentlounge send <ishchi> "<matn>"` | Bitta ishchiga chat xabari yuboradi. `<ishchi>`: id, id boshi (kamida 4 belgi) yoki aniq nom |
| `agentlounge status [--json]`        | Ilova versiyasi, ishchilar soni, kutayotgan ruxsat so'rovlari soni                           |
| `agentlounge open`                   | Ilovani ishga tushiradi yoki ishlayotgan bo'lsa oynasini oldinga chiqaradi                   |

```
$ agentlounge list
ID        NAME     ROLE    STATUS   FOLDER
3f9a1c2e  Mira     worker  working  ~/projects/shop
b71d04aa  Agent 2  worker  idle     ~/projects/shop
2 workers (2 running)

$ agentlounge send Mira "run the tests and tell me what fails"
Sent to Mira (3f9a1c2e).
```

Shu yo'l bilan yuborilgan har xabar guruh chatida va ishchida **`[from CLI]`** bilan boshlanadi: uni sizning o'z so'zingiz deb o'tkazib bo'lmaydi.

`open` ilovani avval `AGENTLOUNGE_APP` (yo'l) da, keyin standart joylarda qidiradi (Linux: `/opt/AgentLounge/agentlounge`, `~/Applications/AgentLounge*.AppImage`). Faqat Linux sinalgan.

## Chiqish kodlari

`0` muvaffaqiyat, `1` boshqa xato, `2` noto'g'ri argument (papka topilmasa ham), `3` ilova ishlamayapti, `4` ishchi topilmadi yoki nom bir nechtasiga mos, `5` ilova rad etdi (ishchilar chegarasi, ishchi ishlamayapti, daqiqada 30 dan ortiq so'rov).

## Xavfsizlik

- Ilova faqat `127.0.0.1` da tinglaydi, har ishga tushishda yangi tasodifiy token bilan. Port va token ilova profil papkasidagi `cli.json` da (Linux va macOS da 0600; Windows da fayl shunchaki foydalanuvchi profilida). CLI shu faylni o'qiydi, token buyruq qatoriga yozilmaydi.
- **Ruxsat so'rovlariga faqat ilova oynasida javob beriladi.** CLI hech narsaga ruxsat bera olmaydi va rad ham eta olmaydi; `status` faqat nechta so'rov kutayotganini ko'rsatadi.
- `send` reja ocha olmaydi (`command` rejimi yo'q). Daqiqada 30 dan ortiq `add`/`send` so'rovi rad etiladi.
- `cli.json` ni shu foydalanuvchi sifatida ishlayotgan istalgan dastur, shu jumladan ishchi ham o'qiy oladi. Shuning uchun u ham `add` yoki `send` qila oladi, lekin hech narsani tasdiqlay olmaydi, xabarlari esa `[from CLI]` bilan belgilanadi. Butun interfeysni o'chirish uchun ilovani `AGENTLOUNGE_NO_CLI=1` bilan ishga tushiring.
- Ilova so'rovlar jurnalini yuritadi (faqat metod, yo'l va holat). Xabar matni, papkalar va token jurnalga yozilmaydi.

Bitta profilda bitta AgentLounge ishlaydi: ikkinchi marta ochilsa, birinchisining oynasi oldinga chiqadi.
