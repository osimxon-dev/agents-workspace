# 03. Ofis ko'rinishi va personajlar holati

**Ofis** yorlig'ida barcha ishchilar bitta umumiy piksel xonada ko'rinadi.

## Grafika va joylashuv

- Xona, mebellar, vazifalar doskasi, personajlar va holat pufaklari 32 rangli palitra bilan to'g'ridan-to'g'ri kodda chiziladi (`packages/world`). Tashqi rasm yoki sprite paketlari ilovaga kiritilmagan.
- Har bir personajda rol belgisi bor (masalan, koordinator — doska ko'rsatkichi, tekshiruvchi/testlar — lupa, frontend/backend — naushnik/kapyushon).
- Devordagi **vazifalar doskasi** faol rejadagi vazifalarning holatiga qarab rangli yopishqoq qog'ozlarni ko'rsatadi.
- Chap paneldagi **Jamoa** ro'yxati barcha agentlar, ularning roli, holati va faoliyatini matn ko'rinishida ham ko'rsatadi (ekran o'quvchi va klaviatura uchun qulay).

## Personaj holatlari jadvali

Holatlar Claude Code'ning haqiqiy hook hodisalaridan keladi:

| Holat (UI)          | Ma'nosi                                                           | Ofisdagi ko'rinish      |
| ------------------- | ----------------------------------------------------------------- | ----------------------- |
| `ishga tushmoqda`   | Sessiya endi ochilmoqda                                           | Eshikdan kiradi         |
| `oʻylayapti`        | So'rovni tahlil qilmoqda yoki asbobdan keyingi qadam              | O'ylash pufagi, stolida |
| `yozyapti`          | Fayl yaratmoqda yoki tahrirlamoqda (`Edit`/`Write`)               | Stolida yozish harakati |
| `oʻqiyapti`         | Fayl yoki kod qidirmoqda (`Read`/`Grep`/`Glob`)                   | Ekranga qarash harakati |
| `buyruq bajaryapti` | Shell buyrug'ini (`Bash`) bajarmoqda                              | Buyruq pufagi           |
| `ruxsat kutyapti`   | Foydalanuvchi tasdig'ini kutmoqda                                 | Ruxsat pufagi           |
| `savol bor`         | Terminalda javob kutmoqda (`idle_prompt` yoki boshlang'ich savol) | Savol pufagi            |
| `dam olyapti`       | Hozircha bo'sh (`Stop` kelgan)                                    | Stolida dam oladi       |
| `chiqib ketdi`      | Jarayon tugagan / avvalgi sessiyadan qolgan                       | Eshik tomon ketadi      |
| `xato`              | Xato yuz berdi                                                    | Ogohlantirish pufagi    |

_(Eslatma: hisobotlarda jonli yurish va animatsiya kadrlari kodda va unit testlarda tekshirilgan, ammo statik demo skrinshotlarda jonli harakat ko'z bilan tekshirilmagan.)_
