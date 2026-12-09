# 01. Boshlash va o'rnatish

TeamHouse — bir nechta haqiqiy Claude Code (`claude`) ishchisini bitta ofis oynasida boshqaradigan ish stoli ilovasi.

> **Holat:** alfa. Hozircha faqat **Linux x86_64 AppImage** yig'iladi. Windows va macOS paketlari hali yig'ilmagan va sinalmagan.

## Talablar

1. **Claude Code o'rnatilgan** (`claude --version` terminalda ishlashi kerak).
2. **Claude Code akkauntiga kirilgan** (`claude auth status` chiqishida `"loggedIn": true`).
3. **Linux x86_64**, taxminan 130 MB bo'sh joy.

TeamHouse Claude hisobi yoki API kalit bermaydi: ishchilar sizning kompyuteringizdagi rasmiy `claude` CLI orqali ishlaydi.

## O'rnatish (Linux AppImage)

1. Relizlar sahifasidan `TeamHouse-0.1.0-x86_64.AppImage` va `SHA256SUMS` fayllarini yuklab oling (boshqa versiyada raqam boshqacha bo'ladi).
2. Ikkala faylni bitta papkaga qo'yib, nazorat yig'indisini tekshiring:
   ```bash
   sha256sum -c SHA256SUMS
   ```
   Natija `TeamHouse-0.1.0-x86_64.AppImage: OK` bo'lishi kerak.
3. Ishga tushirish ruxsatini bering va oching:
   ```bash
   chmod +x TeamHouse-0.1.0-x86_64.AppImage
   ./TeamHouse-0.1.0-x86_64.AppImage
   ```
   Agar `libfuse.so.2` yo'qligi haqida xato chiqsa:
   ```bash
   ./TeamHouse-0.1.0-x86_64.AppImage --appimage-extract-and-run
   ```

## Birinchi ochilish ekrani ("Xush kelibsiz")

Yangi foydalanuvchi ilovani birinchi marta ochganda **Xush kelibsiz** oynasi chiqadi va tizimni tekshiradi:

1. **Claude Code o'rnatilgan** — topilmasa, `claude.com/claude-code` manzili va **Manzilni nusxalash** tugmasi ko'rinadi (ilova oynasida tashqi havolalar ochilmaydi; eslatma: nusxalash tugmasi yig'ilgan ilovada qo'lda bosib sinalmagan).
2. **Claude Code ga kirilgan** — kirilmagan bo'lsa, terminalda `claude` ni ishga tushirib kirish so'raladi.
3. **Loyiha papkasini tanlash** — **Ishchi qo‘shish** tugmasi faqat 1- va 2-qadamlar tayyor bo'lganda yoqiladi.

Qolgan tekshiruvlarda (`hooks`, `node-pty`) muammo bo'lsa, **Tekshiruvni ochish** havolasi chiqadi. Oyna yopilsa (**Keyinroq**, `Escape` yoki **Ishchi qo‘shish**), belgi saqlanadi va oyna qayta chiqmaydi. _(Eslatma: AppImage'da "kirilmagan" va "tayyor" holatlari demo va unit testlarda tekshirilgan, haqiqiy `claude` bilan alohida sinalmagan.)_

## Maxfiylik va ma'lumot joylashuvi

Menyu (**⋯**) → **Maʼlumot** bo'limida qisqa eslatma bor:

- TeamHouse o'zi hech qayerga ma'lumot yubormaydi (telemetriya, avto-yangilanish va imlo lug'ati yuklash o'chirilgan).
- Ishchilar rasmiy Claude Code orqali ishlagani uchun so'rovlar, chat va o'qilgan fayllar Anthropic'ga boradi.
- Baza va jurnallar faqat shu kompyuterda saqlanadi: `~/.config/@teamhouse/desktop/` (`teamhouse.db`, `logs/teamhouse.log`).
- Ilova ilgari **AgentLounge** (undan oldin **Olam**) deb atalgan; eski `~/.config/@agentlounge/desktop/` (yoki `@olam/desktop/`) profili birinchi ochilishda avtomatik nusxalanadi (asl papka saqlanib qoladi).
