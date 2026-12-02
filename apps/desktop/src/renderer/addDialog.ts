// "Add worker": folder -> role -> character -> Add. Real work happens in main; this only collects input and reports errors.
import { SPRITE_KEYS } from '@olam/world';
import type { AgentSession } from '@olam/shared';
import type { Bridge } from './bridge';
import { t } from './i18n';

export const ROLES = ['coordinator', 'frontend', 'backend', 'tests', 'reviewer', 'docs'] as const;
const LAST_FOLDER = 'olam.lastFolder';

export interface AddDialog { open(): void; relabel(): void }

export function createAddDialog(dialog: HTMLDialogElement, bridge: Bridge, onAdded: (a: AgentSession) => void): AddDialog {
  const $ = <T extends HTMLElement>(sel: string): T => dialog.querySelector<T>(sel)!;
  const form = $<HTMLFormElement>('form');
  const folder = $<HTMLInputElement>('[name=folder]');
  const recent = $<HTMLSelectElement>('[name=recent]');
  const role = $<HTMLSelectElement>('[name=role]');
  const name = $<HTMLInputElement>('[name=name]');
  const sprites = $<HTMLElement>('[data-sprites]');
  const error = $<HTMLElement>('[data-error]');
  const submit = $<HTMLButtonElement>('[type=submit]');
  const cancel = $<HTMLButtonElement>('[data-cancel]');
  let sprite: string = SPRITE_KEYS[1];

  const relabel = (): void => {
    $('[data-t=title]').textContent = t('add.title');
    $('[data-t=folder]').textContent = t('add.folder');
    folder.placeholder = t('add.folderHint');
    $('[data-t=recent]').textContent = t('add.folderPick');
    $('[data-t=role]').textContent = t('add.role');
    $('[data-t=name]').textContent = t('add.name');
    $('[data-t=sprite]').textContent = t('add.sprite');
    submit.textContent = t('add.submit');
    cancel.textContent = t('add.cancel');
    const cur = role.value;
    role.replaceChildren(...ROLES.map((r) => new Option(t(`role.${r}`), r)));
    if (cur) role.value = cur;
    sprites.replaceChildren(...SPRITE_KEYS.map((k) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'sprite-choice';
      b.dataset['sprite'] = k;
      b.textContent = t(`sprite.${k}`);
      b.setAttribute('aria-pressed', String(k === sprite));
      b.addEventListener('click', () => { sprite = k; for (const c of Array.from(sprites.children)) c.setAttribute('aria-pressed', String((c as HTMLElement).dataset['sprite'] === k)); });
      return b;
    }));
  };

  recent.addEventListener('change', () => { if (recent.value) folder.value = recent.value; });
  cancel.addEventListener('click', () => dialog.close());

  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const path = folder.value.trim();
    if (!path) { error.hidden = false; error.textContent = t('add.errorFolder'); folder.focus(); return; }
    error.hidden = true;
    submit.disabled = true;
    submit.textContent = t('add.busy');
    const label = name.value.trim();
    void (async () => {
      const r = await bridge.invoke('agent.spawn', { projectPath: path, role: role.value, spriteKey: sprite, ...(label ? { name: label } : {}) });
      submit.disabled = false;
      submit.textContent = t('add.submit');
      if (!r.ok) { error.hidden = false; error.textContent = t('add.errorSpawn', { msg: r.error.message }); return; }
      void bridge.invoke('projects.add', { path }); // best effort; may not exist yet
      try { localStorage.setItem(LAST_FOLDER, path); } catch { /* storage unavailable */ }
      dialog.close();
      onAdded(r.data);
    })();
  });

  async function loadRecent(): Promise<void> {
    recent.replaceChildren(new Option('', ''));
    const r = await bridge.invoke('projects.list', {});
    recent.parentElement!.hidden = !(r.ok && r.data.length > 0);
    if (r.ok) for (const p of r.data) recent.append(new Option(p.name, p.path));
  }

  relabel();
  return {
    relabel,
    open() {
      error.hidden = true;
      let last = '';
      try { last = localStorage.getItem(LAST_FOLDER) ?? ''; } catch { /* storage unavailable */ }
      if (!folder.value) folder.value = last;
      void loadRecent();
      dialog.showModal();
      folder.focus();
    },
  };
}
