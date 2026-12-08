// Timeline view: chronological feed of tasks, file changes, chat messages, and permission requests.
import type { AgentEvent } from '@agentlounge/shared';
import { getLocale, t } from '../i18n';
import { el } from '../utils/dom';
import type { PanelContext } from './context';
import {
  TIMELINE_MAX_ROWS,
  buildTimelineRows,
  filterTimelineRows,
  type TimelineKind,
  type TimelineRow,
} from './timelineModel';

export interface TimelineView {
  render(): void;
  open(): void;
  handleEvent(e: AgentEvent): void;
}

const TIMELINE_EVENTS = new Set<string>(['task.updated', 'file.changed', 'chat.message', 'permission.requested']);
const KINDS: readonly TimelineKind[] = ['task', 'file', 'chat', 'permission'];

const fmtTime = (at: string): string => {
  if (!at) return '';
  const d = new Date(at);
  return Number.isNaN(d.getTime())
    ? ''
    : d.toLocaleTimeString(getLocale(), { hour: '2-digit', minute: '2-digit', second: '2-digit' });
};

export function createTimelineView(ctx: PanelContext): TimelineView {
  const { title, body, bridge, store, nameOf } = ctx;
  const events: unknown[] = [];
  let filterWorker = 'all';
  let filterKind: TimelineKind | 'all' = 'all';
  let historyLoaded = false;

  const pushEvent = (ev: unknown): void => {
    events.push(ev);
    if (events.length > TIMELINE_MAX_ROWS * 2) {
      events.splice(0, events.length - TIMELINE_MAX_ROWS);
    }
  };

  const seedOpenPermissions = (): void => {
    for (const p of store.permissions()) {
      pushEvent({ v: 1, seq: 0, ts: p.requestedAt, type: 'permission.requested', payload: p });
    }
  };

  function makeSelect(
    label: string,
    options: readonly { value: string; text: string }[],
    current: string,
    onChange: (value: string) => void,
  ): HTMLSelectElement {
    const sel = el('select');
    sel.setAttribute('aria-label', label);
    for (const opt of options) {
      const o = document.createElement('option');
      o.value = opt.value;
      o.textContent = opt.text;
      if (opt.value === current) o.selected = true;
      sel.append(o);
    }
    sel.addEventListener('change', () => onChange(sel.value));
    return sel;
  }

  function renderRow(row: TimelineRow): HTMLLIElement {
    const li = el('li', 'timeline-row');
    const head = el('div', 'row-head');
    const time = el('time', 'timeline-time muted', fmtTime(row.at));
    if (row.at) time.dateTime = row.at;
    head.append(
      time,
      el('strong', 'timeline-worker', row.workerName),
      el('span', 'timeline-kind', t(`timeline.kind.${row.kind}`)),
    );
    li.append(head, el('p', 'timeline-text', row.text));
    return li;
  }

  function render(): void {
    title.textContent = t('timeline.title');
    const prevScrollTop = body.scrollTop;

    const rows = buildTimelineRows(events, {
      nameOf,
      userLabel: t('chat.from.user'),
      systemLabel: t('chat.from.system'),
      unassignedLabel: t('timeline.unassigned'),
      translate: (key, vars) => t(key as Parameters<typeof t>[0], vars),
    });

    const workerMap = new Map<string, string>();
    for (const r of rows) workerMap.set(r.workerId, r.workerName);
    if (filterWorker !== 'all' && !workerMap.has(filterWorker)) filterWorker = 'all';

    const workerOpts = [
      { value: 'all', text: t('timeline.allWorkers') },
      ...[...workerMap.entries()].map(([value, text]) => ({ value, text })),
    ];
    const kindOpts = [
      { value: 'all', text: t('timeline.allKinds') },
      ...KINDS.map((k) => ({ value: k, text: t(`timeline.kind.${k}`) })),
    ];

    const wrap = el('div', 'panel-section');
    const filters = el('div', 'timeline-filters');
    filters.append(
      makeSelect(t('timeline.filterWorker'), workerOpts, filterWorker, (v) => {
        filterWorker = v;
        body.scrollTop = 0;
        render();
      }),
      makeSelect(t('timeline.filterKind'), kindOpts, filterKind, (v) => {
        filterKind = v as TimelineKind | 'all';
        body.scrollTop = 0;
        render();
      }),
    );
    wrap.append(filters);

    const visible = filterTimelineRows(rows, { workerId: filterWorker, kind: filterKind });
    if (visible.length === 0) {
      wrap.append(el('p', 'muted', rows.length === 0 ? t('timeline.empty') : t('timeline.emptyFiltered')));
    } else {
      const ul = el('ul', 'plain-list timeline-list');
      ul.append(...visible.map(renderRow));
      wrap.append(ul);
    }

    body.replaceChildren(wrap);
    if (prevScrollTop > 0) body.scrollTop = prevScrollTop;
  }

  return {
    render,
    open() {
      seedOpenPermissions();
      if (historyLoaded) return;
      historyLoaded = true;
      void bridge.invoke('chat.history', { limit: 200 }).then((r) => {
        if (!r.ok) return;
        for (const m of r.data) {
          pushEvent({ v: 1, seq: 0, ts: m.at, type: 'chat.message', payload: m });
        }
        if (ctx.kind() === 'timeline') render();
      });
    },
    handleEvent(e: AgentEvent) {
      if (!TIMELINE_EVENTS.has(e.type)) return;
      pushEvent(e);
      if (ctx.kind() === 'timeline') render();
    },
  };
}
