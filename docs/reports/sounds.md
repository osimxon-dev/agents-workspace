# Ovozli signallar hisoboti (`agent/sounds`)

## Nima qilindi

1. **Sozlama sxemasi va saqlash:**
   - `packages/shared/src/agents.ts`: `settings.get` va `settings.set` sxemalariga `sounds: z.boolean().optional()` qo'shildi.
   - `apps/desktop/src/main/store.ts`: `Settings` interfeysi va `DEFAULT_SETTINGS` ga `sounds: false` (standart holatda o'chiq) qo'shildi, `getSettings()` va `setSettings()` orqali SQLite'da saqlanadi.
   - `apps/desktop/src/renderer/ipc/demoBridge.ts`: `settings.get` javobiga `sounds: false` qo'shildi.

2. **Web Audio API sintezatori (`apps/desktop/src/renderer/app/sound.ts`):**
   - Tashqi audio fayllarsiz (`mp3`/`wav`) va yangi npm paketlarsiz Web Audio API (`OscillatorNode` + `GainNode`) orqali qisqa (210–260 ms) signallar yaratildi.
   - Balandlik `gain <= 0.14` (maksimal chegara `0.2`) bilan cheklandi.
   - Bir xil turdagi signal 5 soniyada (`5000 ms`) bir martadan ko'p chalinmaydi.
   - Sozlama o'chiq bo'lsa (`enabled === false`), `AudioContext` umuman yaratilmaydi.

3. **Renderer UI va hodisalarga ulash:**
   - `apps/desktop/src/renderer/app/main.ts`: `onEvent` ichida `sound.handleEvent(e)` ulandi, `settings.get` dan `sounds` qiymati o'qilib `#menu-sounds` katakchasi va `sound.setEnabled(...)` sinxronlandi.
   - `apps/desktop/src/renderer/index.html`, `menu.ts`, `labels.ts`: menyudagi bildirishnomalar katakchasi yoniga `#menu-sounds` ("Ovozli signal") katakchasi qo'shildi.
   - `apps/desktop/src/renderer/i18n/locales/{uz,en,ru}.json`: `menu.sounds` tarjimalari qo'shildi (`Ovozli signal`, `Sound cues`, `Звуковые сигналы`).

4. **Testlar (`apps/desktop/test/sound.test.ts`, `apps/desktop/test/persistence.test.ts`):**
   - Soxta `AudioContext` bilan hodisa→signal xaritasi, o'chiq holatda `AudioContext` yaratilmasligi, 5 soniyalik cheklov, `gain <= 0.2`, davomiylik (150–300 ms) va `SqliteStore` standart qiymati (`false`) tekshirildi.

## Signallar jadvali

| Signal (`SoundKind`) | Hodisa                                   | To'lqin    | Chastotalar (Hz) | Davomiylik | Gain | Cheklov |
| -------------------- | ---------------------------------------- | ---------- | ---------------- | ---------- | ---- | ------- |
| `permission`         | `permission.requested`                   | `sine`     | 587.33 → 880     | 210 ms     | 0.14 | 5 s     |
| `plan`               | `plan.updated` (`status === 'proposed'`) | `sine`     | 523.25 → 659.25  | 240 ms     | 0.12 | 5 s     |
| `failed`             | `task.updated` (`status === 'failed'`)   | `triangle` | 329.63 → 220     | 260 ms     | 0.14 | 5 s     |

## Tekshirish buyruqlari va natijalar

- `pnpm lint`: `eslint . --max-warnings=0` — 0 ta ogohlantirish/xato (o'tdi).
- `pnpm format:check`: `prettier --check .` — barcha fayllar mos (o'tdi).
- `pnpm typecheck`: barcha 7 ta workspace paketi — 0 ta xato (o'tdi).
- `pnpm test`:
  - `apps/worker`: 26 ta fayl, 125 ta test o'tdi.
  - `packages/shared`: 7 ta fayl, 87 ta test o'tdi.
  - `packages/tokens`: 1 ta fayl, 5 ta test o'tdi.
  - `packages/world`: 10 ta fayl, 59 ta test o'tdi.
  - `apps/desktop`: 25 ta fayl o'tdi, 1 ta o'tkazib yuborildi (`real.test.ts`); 247 ta test o'tdi, 2 ta o'tkazib yuborildi.
- `pnpm build`: `tsc` + `electron-vite build` (main `341.83 kB`, preload `210.38 kB`, renderer `594.14 kB`) — muvaffaqiyatli yakunlandi.

## Nima sinalmadi

- **Haqiqiy quloq bilan tinglash (real audio playback):** Muhitda jonli Electron oynasini ochib, karnay orqali ovoz balandligi va ohangini quloq bilan tinglab tekshirish amalga oshirilmadi; Web Audio API chaqiruvlari Vitest'da soxta `AudioContext` orqali tekshirildi.
