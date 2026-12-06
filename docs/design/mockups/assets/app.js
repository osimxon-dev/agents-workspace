/* Shared mockup behaviour: language, theme, screen states, mockup toolbar. */
(() => {
  const q = new URLSearchParams(location.search);
  const pick = (name, allowed, fallback) => (allowed.includes(q.get(name)) ? q.get(name) : fallback);
  const lang = pick('lang', ['uz', 'en', 'ru'], 'uz');
  const theme = pick('theme', ['light', 'dark'], 'dark');
  const dict = window.AGENTLOUNGE_I18N[lang];
  const t = (key) => {
    if (!(key in dict)) console.error('missing i18n key: ' + key);
    return dict[key] ?? key;
  };
  document.documentElement.lang = lang;
  if (theme) document.documentElement.dataset.theme = theme;

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  function translate(root = document) {
    root.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
    for (const attr of ['placeholder', 'aria-label', 'value', 'title']) {
      root.querySelectorAll(`[data-i18n-${attr}]`).forEach((el) => {
        el.setAttribute(attr, t(el.getAttribute(`data-i18n-${attr}`)));
      });
    }
  }

  /* Keep lang/theme while moving between screens. */
  function href(url) {
    const [path, search = ''] = url.split('?');
    const p = new URLSearchParams(search);
    if (q.get('lang')) p.set('lang', lang);
    if (q.get('theme')) p.set('theme', theme);
    const s = p.toString();
    return s ? `${path}?${s}` : path;
  }

  function reload(name, value) {
    const p = new URLSearchParams(location.search);
    p.set(name, value);
    location.search = p.toString();
  }

  const banner = (cls, title, body, action) =>
    `<div class="banner ${cls}" role="status"><p><strong>${esc(t(title))}</strong>${body ? ' ' + esc(t(body)) : ''}</p>${action || ''}</div>`;

  const blank = (title, body, action) =>
    `<div class="blank"><h2>${esc(t(title))}</h2>${body ? `<p>${esc(t(body))}</p>` : ''}${action || ''}</div>`;

  /* Replaces main content for blocking states, adds a banner for the rest. */
  function applyState(state, opts = {}) {
    const main = document.querySelector('[data-main]');
    const retry = `<button class="btn" type="button" data-retry>${esc(t('common.retry'))}</button>`;
    if (state === 'loading') {
      main.innerHTML = `<div aria-busy="true"><p class="hint">${esc(t('state.loading'))}</p>${'<div class="skeleton"></div>'.repeat(5)}</div>`;
    } else if (state === 'error') {
      main.innerHTML = `<div role="alert">${blank('state.error.title', 'state.error.body', retry)}</div>`;
    } else if (state === 'forbidden') {
      main.innerHTML = blank('state.forbidden.title', 'state.forbidden.body',
        `<a class="btn" href="${href('world.html')}">${esc(t('nav.rooms'))}</a>`);
    } else if (state === 'empty' && opts.empty) {
      main.innerHTML = blank(...opts.empty);
    } else if (state === 'offline') {
      main.insertAdjacentHTML('afterbegin', banner('warning', 'state.offline'));
      main.querySelectorAll('[data-write]').forEach((el) => { el.disabled = true; });
    }
    main.querySelector('[data-retry]')?.addEventListener('click', () => reload('state', 'normal'));
  }

  function toolbar(controls) {
    if (q.get('embed')) return;
    const bar = document.createElement('details');
    bar.className = 'mockbar';
    bar.innerHTML = '<summary>mockup</summary>';
    const all = [...controls, { name: 'lang', options: ['uz', 'en', 'ru'], value: lang },
      { name: 'theme', options: ['light', 'dark'], value: theme }];
    for (const c of all) {
      const label = document.createElement('label');
      label.textContent = c.name + ' ';
      const select = document.createElement('select');
      select.name = c.name;
      c.options.forEach((o) => select.add(new Option(o, o, false, o === c.value)));
      select.addEventListener('change', () => reload(c.name, select.value));
      label.append(select);
      bar.append(label);
    }
    document.body.append(bar);
  }

  /* Standard page boot: translate, links, state, toolbar. */
  function page({ states = [], empty, controls = [] } = {}) {
    translate();
    document.querySelectorAll('a[data-keep]').forEach((a) => { a.setAttribute('href', href(a.getAttribute('href'))); });
    const state = pick('state', states, 'normal');
    applyState(state, { empty });
    toolbar([{ name: 'state', options: ['normal', ...states], value: state }, ...controls]);
    return state;
  }

  window.AgentLounge = { q, pick, t, lang, esc, translate, href, reload, banner, blank, applyState, toolbar, page };
})();
