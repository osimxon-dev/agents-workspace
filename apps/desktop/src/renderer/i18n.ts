// uz / en / ru. Every user-visible string of the renderer lives here. Parity is checked by a unit test.
import type { AgentStatus } from '@olam/shared';

export type Locale = 'uz' | 'en' | 'ru';
export const LOCALES: readonly Locale[] = ['uz', 'en', 'ru'];

type Dict = Record<string, string>;

const uz: Dict = {
  'app.title': 'Olam',
  'app.demo': 'namuna',
  'bar.add': 'Ishchi qo‘shish',
  'bar.stop': 'To‘xtatish',
  'bar.menu': 'Menyu',
  'bar.language': 'Til',
  'tab.chat': 'Chat',
  'tab.office': 'Ofis',
  'tab.list': 'Jamoa',
  'summary.toggle': 'Agentlar roʻyxatini ochish yoki yopish',
  'summary.none': 'Agent yoʻq',
  'summary.waiting': '{n} javob kutyapti',
  'list.empty': 'Hali agent yoʻq. «Ishchi qo‘shish» tugmasini bosing.',
  'list.select': '{name} ni tanlash',
  'office.label': 'Ofis. Agentlar ro‘yxati chap tomonda matn ko‘rinishida ham bor.',
  'chat.soon': 'Guruh chati keyingi bosqichda.',
  'status.starting': 'ishga tushmoqda',
  'status.thinking': 'oʻylayapti',
  'status.typing': 'yozyapti',
  'status.reading': 'oʻqiyapti',
  'status.running': 'buyruq bajaryapti',
  'status.waiting_permission': 'ruxsat kutyapti',
  'status.waiting_input': 'savol bor',
  'status.idle': 'dam olyapti',
  'status.exited': 'chiqib ketdi',
  'status.error': 'xato',
  'role.coordinator': 'Koordinator',
  'role.frontend': 'Frontend',
  'role.backend': 'Backend',
  'role.tests': 'Testlar',
  'role.reviewer': 'Tekshiruvchi',
  'role.docs': 'Hujjatlar',
  'term.title': 'Terminal',
  'term.collapse': 'Terminalni yigʻish',
  'term.expand': 'Terminalni ochish',
  'term.close': 'Terminalni yopish',
  'term.failed': 'Terminalni ochib boʻlmadi: {msg}',
  'add.title': 'Ishchi qo‘shish',
  'add.folder': 'Papka',
  'add.folderHint': 'Loyiha papkasining toʻliq yoʻli',
  'add.folderPick': 'Oxirgi papkalar',
  'add.role': 'Rol',
  'add.name': 'Ism (ixtiyoriy)',
  'add.sprite': 'Personaj',
  'add.submit': 'Qo‘shish',
  'add.cancel': 'Bekor qilish',
  'add.busy': 'Ishga tushmoqda…',
  'add.errorFolder': 'Papka yoʻlini kiriting.',
  'add.errorSpawn': 'Ishchini qoʻshib boʻlmadi: {msg}',
  'add.projectsUnavailable': 'Oxirgi papkalar hali mavjud emas; yoʻlni qoʻlda kiriting.',
  'sprite.lead': 'Boshliq',
  'sprite.worker-1': 'Moviy',
  'sprite.worker-2': 'Yashil',
  'sprite.worker-3': 'Qum',
  'sprite.worker-4': 'Binafsha',
  'sprite.worker-5': 'Pushti',
  'sprite.worker-6': 'Firuza',
  'sprite.worker-7': 'Qizil',
  'live.changed': '{name}: {status}',
  'live.added': '{name} ofisga keldi',
  'live.removed': '{name} ofisdan ketdi',
  'conn.stale': 'Maʼlumot eskirgan bo‘lishi mumkin.',
};

const en: Dict = {
  'app.title': 'Olam',
  'app.demo': 'demo',
  'bar.add': 'Add worker',
  'bar.stop': 'Stop',
  'bar.menu': 'Menu',
  'bar.language': 'Language',
  'tab.chat': 'Chat',
  'tab.office': 'Office',
  'tab.list': 'Team',
  'summary.toggle': 'Show or hide the agent list',
  'summary.none': 'No agents',
  'summary.waiting': '{n} waiting for you',
  'list.empty': 'No agents yet. Press “Add worker”.',
  'list.select': 'Select {name}',
  'office.label': 'Office. The agent list is also available as text on the left.',
  'chat.soon': 'Group chat arrives in a later stage.',
  'status.starting': 'starting',
  'status.thinking': 'thinking',
  'status.typing': 'typing',
  'status.reading': 'reading',
  'status.running': 'running a command',
  'status.waiting_permission': 'waiting for permission',
  'status.waiting_input': 'has a question',
  'status.idle': 'resting',
  'status.exited': 'left',
  'status.error': 'error',
  'role.coordinator': 'Coordinator',
  'role.frontend': 'Frontend',
  'role.backend': 'Backend',
  'role.tests': 'Tests',
  'role.reviewer': 'Reviewer',
  'role.docs': 'Docs',
  'term.title': 'Terminal',
  'term.collapse': 'Collapse terminal',
  'term.expand': 'Expand terminal',
  'term.close': 'Close terminal',
  'term.failed': 'Could not open the terminal: {msg}',
  'add.title': 'Add worker',
  'add.folder': 'Folder',
  'add.folderHint': 'Full path of the project folder',
  'add.folderPick': 'Recent folders',
  'add.role': 'Role',
  'add.name': 'Name (optional)',
  'add.sprite': 'Character',
  'add.submit': 'Add',
  'add.cancel': 'Cancel',
  'add.busy': 'Starting…',
  'add.errorFolder': 'Enter a folder path.',
  'add.errorSpawn': 'Could not add the worker: {msg}',
  'add.projectsUnavailable': 'Recent folders are not available yet; type the path.',
  'sprite.lead': 'Lead',
  'sprite.worker-1': 'Blue',
  'sprite.worker-2': 'Green',
  'sprite.worker-3': 'Sand',
  'sprite.worker-4': 'Violet',
  'sprite.worker-5': 'Pink',
  'sprite.worker-6': 'Teal',
  'sprite.worker-7': 'Red',
  'live.changed': '{name}: {status}',
  'live.added': '{name} joined the office',
  'live.removed': '{name} left the office',
  'conn.stale': 'The data may be out of date.',
};

const ru: Dict = {
  'app.title': 'Olam',
  'app.demo': 'демо',
  'bar.add': 'Добавить работника',
  'bar.stop': 'Остановить',
  'bar.menu': 'Меню',
  'bar.language': 'Язык',
  'tab.chat': 'Чат',
  'tab.office': 'Офис',
  'tab.list': 'Команда',
  'summary.toggle': 'Показать или скрыть список агентов',
  'summary.none': 'Нет агентов',
  'summary.waiting': '{n} ждут вас',
  'list.empty': 'Агентов пока нет. Нажмите «Добавить работника».',
  'list.select': 'Выбрать: {name}',
  'office.label': 'Офис. Список агентов также доступен текстом слева.',
  'chat.soon': 'Групповой чат появится на следующем этапе.',
  'status.starting': 'запускается',
  'status.thinking': 'думает',
  'status.typing': 'пишет',
  'status.reading': 'читает',
  'status.running': 'выполняет команду',
  'status.waiting_permission': 'ждёт разрешения',
  'status.waiting_input': 'есть вопрос',
  'status.idle': 'отдыхает',
  'status.exited': 'ушёл',
  'status.error': 'ошибка',
  'role.coordinator': 'Координатор',
  'role.frontend': 'Фронтенд',
  'role.backend': 'Бэкенд',
  'role.tests': 'Тесты',
  'role.reviewer': 'Ревьюер',
  'role.docs': 'Документация',
  'term.title': 'Терминал',
  'term.collapse': 'Свернуть терминал',
  'term.expand': 'Развернуть терминал',
  'term.close': 'Закрыть терминал',
  'term.failed': 'Не удалось открыть терминал: {msg}',
  'add.title': 'Добавить работника',
  'add.folder': 'Папка',
  'add.folderHint': 'Полный путь к папке проекта',
  'add.folderPick': 'Недавние папки',
  'add.role': 'Роль',
  'add.name': 'Имя (необязательно)',
  'add.sprite': 'Персонаж',
  'add.submit': 'Добавить',
  'add.cancel': 'Отмена',
  'add.busy': 'Запускается…',
  'add.errorFolder': 'Укажите путь к папке.',
  'add.errorSpawn': 'Не удалось добавить работника: {msg}',
  'add.projectsUnavailable': 'Недавние папки пока недоступны; введите путь вручную.',
  'sprite.lead': 'Лидер',
  'sprite.worker-1': 'Синий',
  'sprite.worker-2': 'Зелёный',
  'sprite.worker-3': 'Песочный',
  'sprite.worker-4': 'Фиолетовый',
  'sprite.worker-5': 'Розовый',
  'sprite.worker-6': 'Бирюзовый',
  'sprite.worker-7': 'Красный',
  'live.changed': '{name}: {status}',
  'live.added': '{name} пришёл в офис',
  'live.removed': '{name} ушёл из офиса',
  'conn.stale': 'Данные могли устареть.',
};

export const DICTS: Record<Locale, Dict> = { uz, en, ru };

/** "{n} agent · {m} working", with each language's plural form. */
export function summaryText(locale: Locale, total: number, working: number): string {
  if (total === 0) return DICTS[locale]['summary.none'] as string;
  if (locale === 'uz') return `${total} agent · ${working} ishlayapti`;
  if (locale === 'en') return `${total} ${total === 1 ? 'agent' : 'agents'} · ${working} working`;
  const word = (n: number, one: string, few: string, many: string): string => {
    const m10 = n % 10, m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return one;
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
    return many;
  };
  return `${total} ${word(total, 'агент', 'агента', 'агентов')} · ${working} ${word(working, 'работает', 'работают', 'работают')}`;
}

let current: Locale = 'uz';
export function setLocale(l: Locale): void { current = l; }
export function getLocale(): Locale { return current; }
export function detectLocale(stored: string | null | undefined, navLang: string | undefined): Locale {
  if (stored === 'uz' || stored === 'en' || stored === 'ru') return stored;
  const n = (navLang ?? '').slice(0, 2).toLowerCase();
  return n === 'ru' ? 'ru' : n === 'en' ? 'en' : 'uz';
}

export function t(key: string, vars: Record<string, string | number> = {}): string {
  const raw = DICTS[current][key] ?? DICTS.en[key] ?? key;
  return raw.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`));
}
export const statusLabel = (s: AgentStatus): string => t(`status.${s}`);
