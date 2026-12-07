# Ofis muharriri: dizayn (kod yo'q, keyingi raund uchun)

Maqsad: foydalanuvchi o'z ofisini qursin: pol, devor, mebel, zonalar. Natija bitta JSON fayl. Hozirgi ofis `packages/world` da koddan chiziladi (`computeLayout`: katak `CELL_W 46 × CELL_H 50`, devor balandligi `WALL_H 40`, joylar `Slot`, `Zone`). Muharrir shu modelni ma'lumotga aylantiradi, chizish kodi o'zgarmaydi.

## 1. Ekran

- Boshqaruv: sarlavhada yangi tugma yo'q. Menyu (⋯) ichida **«Ofisni tahrirlash»**; bosilsa ofis maydoni tahrir rejimiga o'tadi, chap panel o'rniga asboblar ro'yxati chiqadi.
- Tahrir rejimida agentlar ishlashda davom etadi (o'chirilmaydi), faqat ular turgan joy ko'chsa yangi joyga yuradi.
- Pastda: «Saqlash» (urg'u rangi), «Bekor qilish», «Standartga qaytarish». Saqlanmagan o'zgarish bo'lsa chiqishda tasdiq so'raladi.
- Qatlam o'tkazgich: **Pol · Devor · Mebel · Zonalar** (4 ta, bittasi faol). Faol qatlamdan boshqalari xiraroq.
- Klaviatura: strelkalar = kursor, Enter = qo'yish, Delete = o'chirish, Z/Shift+Z = bekor/qaytarish, `[`/`]` = oldingi/keyingi element. Sichqonchasiz to'liq ishlashi shart.
- Mobil (375px): asboblar pastki varaqda, maydon bir barmoq bilan suriladi, element tanlash uzoq bosish bilan.

## 2. Qatlamlar

| Qatlam  | Nima                                                | Qoidalar                                                                   |
| ------- | --------------------------------------------------- | -------------------------------------------------------------------------- |
| Pol     | katak bo'yicha pol turi (yog'och, plitka, gilam, …) | har katakda bitta tur; bo'sh = ofis tashqarisi                             |
| Devor   | katak chetidagi devor bo'laklari, eshik va deraza   | yopiq kontur shart emas; eshik devorda turadi                              |
| Mebel   | stol, stul, javon, o'simlik, divan, …               | katakka tekislanadi; 4 yo'nalish (N/E/S/W); bir katakka bitta asosiy mebel |
| Zonalar | to'rtburchak va nom: ish joyi, dam olish, uchrashuv | zona agent xulqiga ta'sir qiladi (pastda)                                  |

Zona turlari: `work` (stollar, `Slot` shu yerda), `rest` (agent `idle` bo'lsa shu yerga boradi), `meet` (muhokama), `entry` (kirish nuqtasi, agent shu yerdan keladi). Kamida bitta `entry` va bitta `work` kerak, aks holda Saqlash o'chiq va sababi yoziladi.

## 3. Mebel katalogi

Katalog JSON (`furniture.json`) alohida: `id`, `name` (uz/en/ru), `w`, `h` (katak), `sprite` (atlas ichidagi nom), `anchors` (o'tirish/turish nuqtalari), `tags`. Foydalanuvchi mebel qo'shmaydi (xavfsizlik va litsenziya sababli); faqat katalogdan tanlaydi. Katalogdagi rasmlar faqat original yoki litsenziyasi tasdiqlangan bo'lishi shart (`00-umumiy.md`, 4-qaror).

## 4. JSON eksport (`office.json`, versiya 1)

```json
{
  "v": 1,
  "name": "Mening ofisim",
  "grid": { "w": 24, "h": 14 },
  "floor": [{ "x": 0, "y": 0, "w": 24, "h": 14, "tile": "wood-1" }],
  "walls": [
    { "x": 0, "y": 0, "side": "N", "len": 24, "kind": "wall" },
    { "x": 10, "y": 0, "side": "N", "len": 2, "kind": "door" }
  ],
  "furniture": [{ "id": "desk-2", "x": 3, "y": 4, "dir": "S" }],
  "zones": [
    { "kind": "work", "name": "Asosiy", "x": 2, "y": 3, "w": 12, "h": 6 },
    { "kind": "entry", "name": "Kirish", "x": 10, "y": 0, "w": 2, "h": 1 }
  ]
}
```

- Koordinata: katak, boshi chap-yuqori. Hamma qiymat butun son.
- `v` majburiy. Noma'lum `v` bo'lsa import rad etiladi va nima noto'g'riligi aytiladi (jim yutilmaydi).
- Eksport/import: faylga yozish va fayldan o'qish (menyuda «Eksport», «Import»). Import oldin tekshiriladi, keyin ko'rsatiladi, foydalanuvchi tasdiqlagandan so'ng qo'llanadi.
- Saqlash joyi: foydalanuvchi sozlamalar papkasi (`office.json`); xato bo'lsa standart ofisga qaytiladi va sababi ko'rsatiladi.

## 5. Tekshiruv (validatsiya)

Saqlashdan va importdan oldin: panjara chegarasi, mebel ustma-ust tushmasligi, eshik devorda turishi, `entry` dan har bir `work` stoligacha yo'l borligi (BFS), mebel katalogda borligi, `zones` kamida `entry` + `work`. Har xato: qaysi element, nima noto'g'ri, qanday tuzatish (bir jumla, uch tilda).

## 6. Dasturiy bo'linish (keyingi raund)

1. `packages/world`: `OfficeSpec` turi + `fromSpec(spec)` → `Layout`; hozirgi ofis `defaultOffice.json` ga ko'chadi (chiqish bir xil bo'lishi screenshot testi bilan tekshiriladi).
2. `packages/world`: `validateOffice(spec)` (toza funksiya, birlik testlari).
3. Renderer: tahrir rejimi (`editor.ts`): qatlamlar, kursor, bekor/qaytarish (buyruqlar stegi), saqlash.
4. i18n: uch tilda to'liq; xato matnlari ham.

## 7. Ochiq savollar (egasi hal qiladi)

- Mebel katalogi uchun original rasm kerak (hozirgi chizma kod bilan; yuklab olingan paketlar litsenziyasi hal bo'lmagan).
- Bir nechta ofis (loyihaga bittadan) kerakmi yoki global bittami? Tavsiya: avval global bitta.
- Zona turlari to'plami yetarlimi yoki foydalanuvchi o'z turini qo'shsinmi? Tavsiya: yetarli, qo'shilmaydi.
