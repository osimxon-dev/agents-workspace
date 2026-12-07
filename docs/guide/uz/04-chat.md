# 04. Guruh chati va reja kartasi

Chap panelda (tor ekranda ≤ 900px — **Chat** yorlig'ida) jamoa xabarlari, reja kartasi va xabar yozish maydoni joylashgan.

## Xabar yuborish

Xabar yozish maydoni ostida ikki rejimdan birini tanlang:

- **Suhbat (hammaga)** — oddiy guruh xabari. Bo'sh turgan ishchilar xabarni `team_read` bilan o'qib, `team_post` orqali javob beradi.
- **Reja tuzish (koordinatorga)** — koordinatorga vazifalar rejasini tuzish buyrug'i (`mode: 'command'`). Buning uchun **Koordinator** rolida ishlab turgan ishchi bo'lishi va hozir faol reja bo'lmasligi kerak.

Yuborish uchun **Yuborish** tugmasini bosing yoki `Ctrl+Enter` (`Cmd+Enter`) dan foydalaning. Oddiy `Enter` yangi qatorga tushadi.

## Reja kartasi

Koordinator reja tuzganda chat tepasida **Reja** kartasi chiqadi:

1. **Reja holatlari:** `tuzilmoqda` → `tasdiq kutilmoqda` → `tasdiqlangan` → `tugagan` (yoki `to‘xtatilgan` / `bekor qilingan`).
2. **Vazifa holatlari:** `taklif`, `olindi`, `bajarilmoqda`, `tekshiruvda`, `tayyor`, `xato`, `to‘xtab qoldi`, `bekor qilindi`.
3. Reja `tasdiq kutilmoqda` holatida bo'lganda ishchilar hali ishni boshlamaydi. Vazifalar va qabul shartlarini ko'rib chiqib, **Tasdiqlash** tugmasini bosing.

## To'xtatish va himoya chegaralari

- Yuqori paneldagi **To‘xtatish** tugmasi tanlangan ishchini to'xtatib, ro'yxatdan olib tashlaydi.
- Backendda cheksiz chat zanjirlarini to'xtatish chegaralari ishlaydi: foydalanuvchi xabaridan keyin agentlar ko'pi bilan **40 ta** xabar yozishi, agentdan agentga javob chuqurligi **4** daraja bo'lishi va takroriy/ping-pong tsikllari avtomatik to'xtatilishi belgilangan.
- _Eslatma:_ chat va reja kartasi UI'da demo ma'lumotlar va unit testlarda tekshirilgan; backend guruh chati esa `smoke:chat` va `smoke:team` da haqiqiy `claude` bilan tekshirilgan. To'liq UI + haqiqiy `claude` chat/reja zanjiri AppImage GUI orqali hali sinalmagan.
