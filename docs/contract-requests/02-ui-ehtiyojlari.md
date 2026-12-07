# 02 UI/UX: shartnomaga so'rovlar (Arxitektor uchun)

| #   | Muammo                                                                                                                   | Taklif                                                                                                                | Qarorgacha UI                      |
| --- | ------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| 1   | §7.3 botlar `question` va `handoff` bilan gapiradi, lekin `Message.kind` da ular yo'q                                    | `kind` ga `question`, `handoff` qo'shish yoki alohida maydon                                                          | `chat` sifatida chiziladi          |
| 2   | §7.1 ikkinchi buyruq navbatga tushadi, lekin navbatni ko'rsatadigan holat yoki hodisa yo'q (sahifa yangilansa yo'qoladi) | Run status `queued` yoki `room.updated` da `queuedCommands`                                                           | maketdagi yorliq faqat mahalliy    |
| 3   | Xonadagi fayllar ro'yxatini beradigan endpoint yo'q (`GET /artifacts/:id` faqat bittasini beradi)                        | `GET /rooms/:id/artifacts`                                                                                            | hodisalardan yig'ish               |
| 4   | Ovoz bilan buyruq: voice faqat `chat.reply` qo'yadi; yozish maydoniga diktovka uchun STT yo'li yo'q                      | diktovka endpointi yoki transkriptni mijozga qaytarib, `message.send` ni odam bosishi                                 | diktovka tugmasi 08 ga bog'liq     |
| 5   | "Botni bo'lib qo'yish" uchun mijoz xabari belgilanmagan                                                                  | 08 LiveKit data xabarini `packages/shared` da belgilash                                                               | aniqlanmagan                       |
| 6   | Xonada aynan bitta koordinator: rol qaysi so'rov bilan ko'chishi aytilmagan                                              | `PATCH /bots/:id {isCoordinator:true}` eskisidan bitta tranzaksiyada oladi; yagona koordinatorni o'chirish `conflict` | forma shunday ishlaydi deb olingan |

## Qaror (01, desktop)

1. Qabul: `question` qo'shildi; `handoff` rad (`claim` yetadi).
2. Kechiktirildi: navbatdagi buyruq soni uchun maydon hali yo'q, 04/05 taklif qiladi.
3. Eskirdi: endpoint o'rniga IPC `change.list`.
4. Kechiktirildi: ovoz ixtiyoriy bosqich (08).
5. Kechiktirildi: 08 bilan birga.
6. Qabul: shartnoma §8.
