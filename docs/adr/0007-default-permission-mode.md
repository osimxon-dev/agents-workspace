# 0007: ishchilar uchun majburiy `default` ruxsat rejimi

**Holat:** qabul qilingan (2026-12-05).  
**Manba:** PR #28 ([`docs/reports/quickfix.md`](../reports/quickfix.md) T1, [`docs/STATUS.md`](../STATUS.md)).

## Kontekst

Sinovlar davomida Claude Code ayrim muhitlarda **"auto mode"** da ishga tushib, fayl yozish va shell buyruqlarini foydalanuvchidan so'ramasdan bajarayotgani aniqlandi (`docs/reports/runtime-next.md`, `release-next.md`). Natijada `PermissionRequest` hook'i kelmas va AgentLounge'ning Ruxsatlar markazi bo'sh qolar edi.

## Qaror

- Har bir ishchi `launch()` da `--permission-mode <mode>` bayrog'i bilan ishga tushiriladi; standart rejim — `default` (Claude xavfli amallardan oldin ruxsat so'raydi).
- Ruxsat etilgan rejimlar (`workerPermissionMode`): `default`, `acceptEdits`, `plan`.
- `bypassPermissions`, `auto`, `dontAsk` va `skipPermissions: true` `settings.set` da `validation` (`unsafe_permissions`) bilan rad etiladi; bazadagi noto'g'ri qiymatlar ham `default` ga qaytariladi.
- `--dangerously-skip-permissions` bayrog'i hech qachon berilmaydi.

## Oqibatlar

- Ruxsatlar markazi haqiqiy ishda faollashadi: Claude fayl yaratish yoki buyruq bajarishdan oldin foydalanuvchi tasdig'ini kutadi (`quickfix.md` T1 da AppImage'da tasdiqlangan).
- `claude` 2.1.x `--help` ro'yxatida `default` ko'rsatilmasa ham (`manual` ko'rsatiladi), CLI `--permission-mode default` ni qabul qiladi va terminalda `manual mode on` ko'rinishida ishlaydi.
- Hozircha UI'da `permissionMode` ni o'zgartirish ekrani yo'q (faqat `settings.set` IPC va baza standarti `default`).
