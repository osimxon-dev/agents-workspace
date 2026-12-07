# 09. Muammolarni hal qilish (Doctor va jurnal)

Ilova ishlamay qolsa yoki ishchilar kutilmagan xato bersa, **Tekshiruv** oynasi va xato jurnalidan foydalaning.

## Tizim tekshiruvi (Doctor)

Yuqori o'ngdagi menyu (**⋯**) → **Tekshiruv** ni oching. Unda 6 ta tekshiruv ko'rsatiladi:

| Tekshiruv                           | Nima tekshiriladi                           | Muammo chiqsa                                                                                                              |
| ----------------------------------- | ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| **Claude oʻrnatilgan**              | `claude --version`                          | `claude.com/claude-code` dan o'rnating; `PATH` ni tekshiring                                                               |
| **Claude akkauntga kirgan**         | `claude auth status` (`loggedIn`)           | Oddiy terminalda `claude` ni ochib akkauntingizga kiring                                                                   |
| **pnpm oʻrnatilgan**                | `pnpm --version`                            | Faqat koddan yig'uvchilar uchun; oddiy foydalanuvchida ogohlantirish chiqishi normal                                       |
| **AgentLounge hooklari ishlayapti** | Lokal `127.0.0.1` hook sinovi               | Ilovani qayta ishga tushiring                                                                                              |
| **Terminal moduli (node-pty)**      | Kichik PTY jarayon ochilishi                | Paket buzilgan bo'lishi mumkin: AppImage'ni qayta yuklang                                                                  |
| **Umumiy hooklar**                  | `~/.claude/settings.json` dagi hooklar soni | **Bu nima?** tugmasi tushuntiradi: bloklovchi global hook ishchilarni sekinlashtirishi mumkin; AgentLounge ularga tegmaydi |

Har tekshiruv ostida **Texnik maʼlumot** tugmasini ochib batafsil chiqishni ko'rishingiz mumkin.

## Xato jurnali

- **Tekshiruv** oynasida **Jurnalni ochish** tugmasi bor — u tizim fayl menejerida `~/.config/@agentlounge/desktop/logs/agentlounge.log` faylini ko'rsatadi. _(Eslatma: tugma orqali tashqi fayl menejeri ochilishi avtomatik testlarda bosib sinalmagan.)_
- Jurnalda faqat qisqa diagnostik JSON qatorlar saqlanadi; chat matni, fayl mazmuni, tokenlar va elektron pochta manzillari niqoblanadi (`redact`).

## Ko'p uchraydigan xatolar

- **`libfuse2` yo'q (`dlopen(): error loading libfuse.so.2`):** `./AgentLounge-0.1.0-x86_64.AppImage --appimage-extract-and-run` bilan oching yoki `libfuse2` (`libfuse2t64`) o'rnating.
- **Papka topilmadi:** kiritilgan yo'l mavjud katalog ekanini tekshiring yoki **Papka tanlash** tugmasidan foydalaning.
- **Bir vaqtda ko'pi bilan 3 ta ishchi:** xotira cheklovi; avval ishchilardan birini to'xtating.
- **Koordinator yo'q / ishlamayapti:** Reja tuzish rejimida yuborishdan oldin **Koordinator** rolida ishchi qo'shing.
- **Faol reja bor:** yangi reja so'rashdan oldin joriy rejani tasdiqlang yoki tugashini kuting.
- **`--ozone-platform=wayland is not compatible with Vulkan`:** konsoldagi ogohlantirish, ilova ishlashiga xalaqit bermaydi.
