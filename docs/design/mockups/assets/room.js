/* Room mockup. Everything shown is derived from one `view` object, so the office,
   the bot row, the chat and the plan card can never disagree. */
(() => {
  const { q, pick, t, esc, translate, href, banner, applyState, toolbar } = window.Olam;
  const Office = window.OlamOffice;
  const $ = (id) => document.getElementById(id);

  const STEPS = ['new', 'planning', 'approval', 'running', 'reviewing', 'review', 'summarizing', 'done', 'cancelled', 'failed', 'long'];
  const STATES = ['empty', 'loading', 'error', 'offline', 'forbidden', 'readonly', 'budget', 'mic'];
  const state = pick('state', STATES, 'normal');
  let step = pick('step', STEPS, 'new');
  if (state === 'budget') step = 'running';
  if (state === 'empty') step = 'new';

  const BOTS = {
    oqil: { name: 'Oqil', coordinator: true },
    navo: { name: 'Navo' },
    usta: { name: 'Usta' },
    sinchi: { name: 'Sinchi' },
  };
  const TASKS = [
    { id: 't1', title: 'demo.t1', owner: 'navo', reviewer: 'sinchi', deps: [] },
    { id: 't2', title: 'demo.t2', owner: 'usta', reviewer: 'sinchi', deps: ['t1'] },
    { id: 't3', title: 'demo.t3', owner: 'sinchi', reviewer: 'oqil', deps: ['t2'] },
  ];
  const LIMIT = 200000;

  /* status per bot, task status, attempt, tokens, and who walked to whom */
  const VIEWS = {
    new:         { run: 'none', used: 0, bots: {}, tasks: [] },
    planning:    { run: 'planning', used: 3100, bots: { oqil: 'thinking' }, tasks: [] },
    approval:    { run: 'awaiting_approval', used: 7400, bots: {}, tasks: ['claimed', 'claimed', 'claimed'] },
    running:     { run: 'running', used: 41800, bots: { navo: 'working', usta: 'talking' }, near: ['usta', 'navo'], tasks: ['running', 'claimed', 'claimed'] },
    reviewing:   { run: 'running', used: 82100, bots: { sinchi: 'reviewing' }, tasks: ['done', 'review', 'claimed'] },
    review:      { run: 'running', used: 96500, bots: { usta: 'working', sinchi: 'talking' }, near: ['sinchi', 'usta'], tasks: ['done', 'running', 'claimed'], attempt: 2 },
    summarizing: { run: 'summarizing', used: 151200, bots: { oqil: 'thinking' }, tasks: ['done', 'done', 'done'], attempt: 2 },
    done:        { run: 'done', used: 158900, bots: {}, tasks: ['done', 'done', 'done'], attempt: 2 },
    cancelled:   { run: 'cancelled', used: 58300, bots: {}, tasks: ['done', 'cancelled', 'cancelled'] },
    failed:      { run: 'failed', used: 183000, bots: { sinchi: 'blocked' }, tasks: ['done', 'failed', 'blocked'], attempt: 3 },
    long:        { run: 'running', used: 120400, bots: { usta: 'working' }, tasks: ['done', 'running', 'claimed'] },
  };

  let view;
  const removed = new Set();
  const owners = Object.fromEntries(TASKS.map((x) => [x.id, x.owner]));
  const ACTIVE = ['planning', 'awaiting_approval', 'running', 'summarizing', 'paused'];
  const active = () => ACTIVE.includes(view.run);
  let selected = null;
  let micOn = false;
  let speaking = null;
  let queued = false;
  let approval = q.get('approval') === 'auto' ? 'auto' : 'manual';
  let playing = q.get('play') === '1';
  let timer;
  const opened = {}; // task streams the person opened or closed by hand
  // The real product is driven by events; the mockup stands in with a timer.
  const NEXT = { running: 'reviewing', reviewing: 'review', review: 'summarizing', summarizing: 'done' };
  const PACE = 3000;

  function enter(next) {
    step = next;
    view = structuredClone(VIEWS[step]);
    if (state === 'budget') Object.assign(view, { run: 'paused', used: LIMIT, bots: {}, near: null });
    if (state === 'offline') Object.assign(view, { bots: {}, near: null }); // unknown, so nobody is shown working
    // Whoever the human gave a task to is the one who is seen doing it.
    const as = { navo: owners.t1, usta: owners.t2 };
    view.bots = Object.fromEntries(Object.entries(view.bots).map(([id, s]) => [as[id] || id, s]));
    if (view.near) view.near = view.near.map((id) => as[id] || id);
    if (view.near && view.near[0] === view.near[1]) view.near = null;
    speaking = step === 'running' && state === 'normal' ? owners.t2 : null;
    if (speaking) micOn = true;
    if (!active()) queued = false;
    if (view.near && view.near[0] === view.near[1]) {
      view.bots[view.near[0]] = 'working';
      delete view.near;
    }
    speaking = step === 'running' && state === 'normal';
  }

  function go(next) {
    if (state !== 'normal') { // leaving a special state needs a clean page
      const p = new URLSearchParams(location.search);
      p.set('step', next);
      p.delete('state');
      location.search = p.toString();
      return;
    }
    clearTimeout(timer);
    enter(next);
    const p = new URLSearchParams(location.search);
    p.set('step', next);
    history.replaceState(null, '', '?' + p);
    document.querySelector('.mockbar select[name=step]')?.replaceChildren(...STEPS.map((s) => new Option(s, s, false, s === next)));
    draw();
    schedule();
  }

  function schedule() {
    if (state !== 'normal' || q.get('hold')) return;
    if (step === 'planning') {
      timer = setTimeout(() => {
        playing = playing || approval === 'auto';
        go(approval === 'auto' ? 'running' : 'approval');
      }, 1800);
    } else if (playing && NEXT[step]) timer = setTimeout(() => go(NEXT[step]), PACE);
  }

  const botName = (id) => BOTS[id].name;
  const botStatus = (id) => view.bots[id] || 'idle';
  const fill = (key, values) => Object.entries(values).reduce((s, [k, v]) => s.replace(`{${k}}`, v), t(key));
  const chev = '<svg class="icon chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';

  /* --- chat --- */
  function msg(kind, who, textKey, { label = 'kind.' + kind, extra = '' } = {}) {
    const author = who === 'me'
      ? `<strong>${esc(t('demo.user'))}</strong>`
      : who ? `<button type="button" class="author" data-bot="${who}" aria-pressed="false">${botName(who)}</button>` : '';
    const kindLabel = ['kind.chat', 'kind.system'].includes(label) ? '' : `<span class="meta">${esc(t(label))}</span>`;
    return `<article class="msg ${kind}" data-from="${who ?? ''}">
      ${author ? `<header>${author}${kindLabel}</header>` : ''}<p>${esc(t(textKey))}</p>${extra}</article>`;
  }

  const FILES = () => [
    ['demo.fileText', owners.t1, 0, 'artifact.html?kind=md', 1],
    ['demo.fileHtml', owners.t2, 1, 'artifact.html', view.attempt > 1 ? 2 : 1],
  ].filter(([, , i]) => view.tasks[i] === 'done' && !removed.has(TASKS[i].id));
  const files = () => FILES().map(([key, owner, , url, version]) =>
    `<a href="${href(url)}"><span>${esc(t(key))}</span><span class="meta">${botName(owner)} · v${version}</span></a>`).join('');

  /* One collapsible stream per task keeps long runs readable. Its status lives in the plan card. */
  function thread(i, messages, open) {
    const task = TASKS[i];
    const isOpen = opened[task.id] ?? open;
    return `<details class="thread" ${isOpen ? 'open' : ''} data-task="${task.id}"><summary>${chev}
      <span>${esc(t(task.title))} · ${messages.length} ${esc(t('task.messages'))}</span></summary>
      <div>${messages.length > 3
        ? `<details class="thread earlier"><summary>${chev}<span>${messages.length - 3} ${esc(t('task.earlier'))}</span></summary><div>${messages.slice(0, -3).join('')}</div></details>`
        : ''}${messages.slice(-3).join('')}</div></details>`;
  }

  /* The only task board: statuses change in place after approval. */
  function planCard() {
    const editable = view.run === 'awaiting_approval' && state !== 'readonly';
    const items = TASKS.map((task, i) => {
      const gone = removed.has(task.id);
      const status = gone ? 'cancelled' : view.tasks[i];
      const deps = task.deps.filter((d) => !removed.has(d)).map((d) => TASKS.findIndex((x) => x.id === d) + 1);
      let body;
      if (editable) {
        body = `<div class="edit">
          ${gone ? '' : `<select data-owner="${task.id}" aria-label="${esc(t('task.owner') + ': ' + t(task.title))}">${Object.keys(BOTS)
            .map((b) => `<option value="${b}" ${owners[task.id] === b ? 'selected' : ''}>${botName(b)}</option>`).join('')}</select>`}
          <span class="facts">${gone ? '' : `<span>${esc(t('task.reviewer'))}: ${botName(task.reviewer)}</span>
            ${deps.length ? `<span>${esc(t('task.dependsOn'))}: ${deps.join(', ')}</span>` : ''}`}</span>
          <button type="button" class="btn quiet" data-remove="${task.id}" aria-label="${esc(t(gone ? 'task.restore' : 'task.remove') + ': ' + t(task.title))}" title="${esc(t(gone ? 'task.restore' : 'task.remove'))}">
            <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${gone ? 'M9 7L4 12l5 5M4 12h11a5 5 0 010 10' : 'M6 6l12 12M18 6L6 18'}"/></svg></button></div>`;
      } else {
        const tone = ['running', 'review'].includes(status) ? 'now' : ['failed', 'blocked'].includes(status) ? 'bad' : '';
        const attempt = i === 1 && view.attempt && !gone ? `<span>${esc(t('task.attempt'))} ${view.attempt}/3</span>` : '';
        body = `<div class="facts"><span>${botName(owners[task.id])}</span><span class="${tone}" data-status="${status}">${esc(t('task.' + status))}</span>${attempt}</div>`;
      }
      return `<li class="${gone ? 'removed' : ''}" data-plan="${task.id}"><span class="n">${i + 1}</span><div><div class="title">${esc(t(task.title))}</div>${body}</div></li>`;
    }).join('');
    const none = removed.size === TASKS.length;
    const footer = editable
      ? `${none ? `<p class="error-text note" role="alert">${esc(t('plan.needOne'))}</p>` : removed.size ? `<p class="hint note">${esc(t('plan.removedNote'))}</p>` : ''}
         <button type="button" class="btn primary approve" id="approve" data-write ${none || state === 'offline' ? 'disabled' : ''}>${esc(t('plan.approve'))}</button>`
      : '';
    return `<section class="plan" id="plan" aria-label="${esc(t('kind.plan'))}"><ol>${items}</ol>${footer}</section>`;
  }

  function feed() {
    if (step === 'new') return '';
    let html = msg('command', 'me', 'demo.command');
    if (step === 'planning') return html + `<p class="msg wait">${esc(t('run.planning'))}…</p>`;
    html += msg('chat', 'oqil', 'demo.planIntro', { label: 'kind.plan' }) + planCard();
    if (step === 'approval') return html + msg('claim', owners.t1, 'demo.claim1') + msg('claim', owners.t2, 'demo.claim2');

    const t1 = [msg('claim', owners.t1, 'demo.claim1')];
    const t2 = [msg('claim', owners.t2, 'demo.claim2')];
    const asked = [msg('question', owners.t2, 'demo.question'), msg('chat', 'oqil', 'demo.answer')];
    (['running', 'reviewing'].includes(step) ? t2 : t1).push(...asked);
    if (['review', 'summarizing', 'done', 'failed'].includes(step)) t2.push(msg('review', 'sinchi', 'demo.review'));
    if (['summarizing', 'done'].includes(step)) t2.push(msg('chat', owners.t2, 'demo.fix'));
    if (step === 'long') for (let i = 0; i < 36; i++) t2.push(msg('chat', owners.t2, 'demo.long'));

    const openT2 = ['running', 'reviewing', 'review', 'failed', 'long'].includes(step);
    html += thread(0, t1, false) + thread(1, t2, openT2);
    if (step === 'running') html += msg('voice_transcript', 'me', 'demo.voiceAsk');
    if (step === 'summarizing') html += `<p class="msg wait">${esc(t('run.summarizing'))}…</p>`;
    if (step === 'done') html += msg('result', 'oqil', 'demo.result', { extra: `<div class="files">${files()}</div>` });
    if (step === 'cancelled') html += msg('system', null, 'demo.stopped');
    if (step === 'failed') html += msg('system', null, 'demo.failed');
    return html;
  }

  /* Picking a character, a row or an author narrows the chat to that bot. */
  function applyFilter() {
    document.querySelectorAll('[data-bot]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.bot === selected)));
    document.querySelectorAll('.tag').forEach((g) => g.classList.toggle('selected', g.dataset.tag === selected));
    $('feed').classList.toggle('filtered', Boolean(selected));
    const all = [...$('feed').querySelectorAll('.msg')];
    all.forEach((m) => { m.hidden = Boolean(selected) && m.dataset.from !== selected; });
    $('feed').querySelectorAll('.thread').forEach((d) => {
      const has = [...d.querySelectorAll('.msg')].some((m) => !m.hidden);
      d.hidden = Boolean(selected) && !has;
      // Opening it here is only for the filter; it is not the person's own choice.
      if (selected && has) d.open = true;
    });
    const plan = $('plan');
    // A plan that waits for the person is never filtered away.
    if (plan) plan.hidden = Boolean(selected) && view.run !== 'awaiting_approval';
    $('filter').hidden = !selected;
    if (selected) {
      const some = all.some((m) => !m.hidden);
      $('filter').innerHTML = `<span>${esc(fill(some ? 'room.filter' : 'room.filterEmpty', { name: botName(selected) }))}</span>
        <button type="button" class="btn quiet" id="showall">${esc(t('room.showAll'))}</button>`;
    }
  }

  function scrollFeed() {
    const el = $('feed');
    if (view.run === 'awaiting_approval' && !selected) el.scrollTop = Math.max(0, $('plan').offsetTop - el.offsetTop - 64);
    else el.scrollTop = el.scrollHeight;
  }

  /* --- bot row: the text copy of the office --- */
  function drawBots() {
    const total = Object.keys(BOTS).length;
    const busy = Object.keys(BOTS).filter((id) => !['idle', 'blocked'].includes(botStatus(id))).length;
    $('botsummary').innerHTML = `<span>${esc(fill(busy ? 'room.summary' : 'room.summaryIdle', { total, busy }))}</span>${chev}`;
    $('botlist').innerHTML = Object.keys(BOTS).map((id) =>
      `<li><button type="button" data-bot="${id}" aria-pressed="false">
        <span>${botName(id)}${BOTS[id].coordinator ? ` <span class="meta">${esc(t('room.coordinator'))}</span>` : ''}</span>
        <span class="meta">${esc(t('status.' + botStatus(id)))}</span></button></li>`).join('');
  }

  /* --- office --- */
  let room;
  let frame = false;
  function drawOffice() {
    const box = $('office').getBoundingClientRect();
    if (!box.width || !box.height) return;
    room = Office.layout(box.width, box.height);
    Office.paintRoom($('floor'), $('desks'), room, getComputedStyle(document.body));
    if (!$('sprites').childElementCount) {
      $('sprites').innerHTML = Object.keys(BOTS).map((id) =>
        `<button type="button" class="sprite" data-bot="${id}" aria-pressed="false"><canvas></canvas></button>`).join('');
      $('tags').innerHTML = Object.keys(BOTS).map((id) => `<div class="tag" data-tag="${id}"></div>`).join('');
    }
    for (const id of Object.keys(BOTS)) {
      const near = view.near?.[0] === id ? view.near[1] : null;
      const at = Office.spot(room, id, near);
      const w = Office.SPRITE_W * room.scale;
      const h = Office.SPRITE_H * room.scale;
      const hit = Math.max(w, 44);
      const x = Math.round(at.x) * room.scale;
      const y = Math.round(at.y) * room.scale;
      const status = botStatus(id);
      const sprite = $('sprites').querySelector(`[data-bot="${id}"]`);
      sprite.setAttribute('aria-label', `${botName(id)}, ${t('status.' + status)}`);
      Object.assign(sprite.style, { width: hit + 'px', height: h + 'px', transform: `translate(${x - (hit - w) / 2}px, ${y}px)` });
      const cv = sprite.firstChild;
      Object.assign(cv.style, { width: w + 'px', height: h + 'px' });
      cv.dataset.typing = String(at.seated && status === 'working');
      cv.dataset.seated = String(at.seated);
      Office.paintSprite(cv, id, { seated: at.seated });

      const tag = $('tags').querySelector(`[data-tag="${id}"]`);
      tag.className = `tag ${status}`;
      tag.style.transform = `translate(${x + w / 2}px, ${y}px)`;
      // The name sits on the desk front, or under the feet of a visitor.
      const nameAt = (at.seated ? 34 : Office.SPRITE_H + 1) * room.scale;
      const ring = 26 * room.scale;
      tag.innerHTML = `${speaking === id ? `<span class="ring" style="width:${ring}px;height:${ring}px;top:${-5 * room.scale}px"></span>` : ''}
        ${status === 'idle' ? '' : `<span class="bubble" style="top:${(speaking === id ? -6 : -1) * room.scale - 4}px">${Office.icon(status)}</span>`}
        <b style="top:${nameAt}px">${botName(id)}</b>`;
    }
  }
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    setInterval(() => {
      if (document.hidden) return;
      frame = !frame;
      document.querySelectorAll('.sprite canvas[data-typing="true"]').forEach((cv) =>
        Office.paintSprite(cv, cv.parentElement.dataset.bot, { seated: true, typing: frame }));
    }, 320);
  }

  /* --- one-line notices --- */
  function drawNotice() {
    const pct = Math.round((view.used / LIMIT) * 100);
    const parts = [];
    if (view.run === 'failed') parts.push(t('room.needsFailed'));
    if (queued) parts.push(t('room.queued'));
    if (view.run !== 'paused' && pct >= 80) parts.push(fill('room.budgetLow', { n: pct }));
    $('notice').hidden = !parts.length || state === 'readonly';
    $('notice').innerHTML = `<p>${esc(parts.join(' '))}</p>`;
  }

  function drawVoice() {
    const line = $('voiceline');
    $('mic').setAttribute('aria-pressed', String(micOn));
    $('mic').setAttribute('aria-label', t(micOn ? 'voice.micOn' : 'voice.micOff'));
    line.className = 'line' + (state === 'mic' ? ' error' : '');
    line.hidden = state === 'readonly' || !(state === 'mic' || micOn);
    if (state === 'mic') line.innerHTML = `<p>${esc(t('state.mic.title'))}. ${esc(t('state.mic.body'))}</p>`;
    else if (speaking) {
      line.innerHTML = `<p class="one">${botName(speaking)}: ${esc(t('demo.question'))}</p>
        <button type="button" class="btn quiet" id="interrupt" aria-label="${esc(t('voice.interrupt'))}" title="${esc(t('voice.interrupt'))}">
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4zM17 9l4 6M21 9l-4 6"/></svg></button>`;
    } else line.innerHTML = `<p>${esc(t('voice.micOn'))}. ${esc(t('voice.privacy'))}</p>`;
    drawComposer();
  }

  /* Contract §7 is unchanged: command starts a run, chat does not.
     No active work: the main button starts work, "message only" is the small way out.
     Active work: the main button sends a message, queueing a command is the small way out. */
  function drawComposer() {
    const typed = Boolean($('composer-text').value.trim());
    const main = active() ? 'chat' : 'command';
    $('send').textContent = t(main === 'command' ? 'composer.start' : 'composer.send');
    $('send').dataset.mode = main;
    $('alt').textContent = t(main === 'command' ? 'composer.onlyMessage' : 'composer.queue');
    $('alt').dataset.mode = main === 'command' ? 'chat' : 'command';
    $('alt').hidden = !typed;
    $('sendrow').hidden = active() && !typed;
    $('mic').hidden = typed && !micOn;
    $('mic').disabled = state === 'mic' || state === 'offline';
    $('send').disabled = !typed || state === 'offline';
  }

  /* --- menu: everything that used to have its own panel --- */
  function drawMenu() {
    const member = state !== 'readonly';
    const list = files();
    const link = (url, key) => `<a href="${href(url)}">${esc(t(key))}</a>`;
    $('menu').innerHTML = `
      ${list ? `<details open><summary>${esc(t('room.files'))}${chev}</summary><div>${list}</div></details>` : ''}
      ${member ? `<details><summary>${esc(t('room.bots'))}${chev}</summary><div>
        ${Object.values(BOTS).map((b) => `<a href="${href('bot.html')}">${b.name}</a>`).join('')}${link('bot.html?new=1', 'bot.new')}</div></details>
      <button type="button" id="invite">${esc(t('room.invite'))}</button>
      <label class="stacked"><span>${esc(t('room.approval'))}</span><select id="approval">
        ${['manual', 'auto'].map((v) => `<option value="${v}" ${approval === v ? 'selected' : ''}>${esc(t('approval.' + v))}</option>`).join('')}</select></label>
      <details><summary>${esc(t('voice.title'))}${chev}</summary><div>
        <label class="stacked"><span>${esc(t('settings.input'))}</span><select><option>${esc(t('settings.defaultDevice'))}</option></select></label>
        <label><input type="checkbox" checked> ${esc(t('settings.botSpeech'))}</label></div></details>
      <p class="fact"><span>${esc(t('room.spent'))}</span><span class="meta">${view.used.toLocaleString('ru-RU')} / 200 000 ${esc(t('room.tokens'))}</span></p>` : ''}
      <hr>
      ${member ? link('settings.html', 'nav.settings') : ''}${link('world.html', 'nav.rooms')}`;
  }
  function openMenu(open) {
    if (open) drawMenu();
    $('menu').hidden = !open;
    $('menubtn').setAttribute('aria-expanded', String(open));
  }

  function drawTabs() {
    const needs = view.run === 'awaiting_approval' && state !== 'readonly';
    const tab = $('tabs').querySelector('[data-tab=chat]');
    tab.textContent = t('room.chat') + (needs ? ' · 1' : '');
    if (needs) tab.setAttribute('aria-label', `${t('room.chat')}: ${t('room.needsApproval')}`);
    else tab.removeAttribute('aria-label');
  }

  function draw() {
    $('stop').hidden = !active() || state === 'readonly';
    $('stop').disabled = state === 'offline';
    $('feed').innerHTML = feed();
    drawBots();
    drawOffice();
    drawNotice();
    drawVoice();
    drawTabs();
    if (!$('menu').hidden) drawMenu();
    applyFilter();
    scrollFeed();
    if (state === 'offline') document.querySelectorAll('[data-write]').forEach((el) => { el.disabled = true; });
  }

  function showTab(name) {
    document.querySelector('.roomgrid').dataset.tab = name;
    $('tabs').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tab === name)));
    drawOffice();
    applyFilter();
    if (name === 'chat') scrollFeed();
  }

  function select(id) {
    selected = selected === id ? null : id;
    if (!selected) $('feed').innerHTML = feed();
    applyFilter();
    scrollFeed();
  }

  document.addEventListener('click', (e) => {
    const el = e.target.closest('button');
    if (!e.target.closest('#menu, #menubtn')) openMenu(false);
    const stream = e.target.closest('.thread[data-task] > summary')?.parentElement;
    if (stream && !selected) opened[stream.dataset.task] = !stream.open;
    if (!el) return;
    if (el.dataset.bot) {
      select(el.dataset.bot);
      if (selected && el.classList.contains('sprite') && phone.matches) showTab('chat');
      if (!document.contains(el) || !el.checkVisibility()) $('showall')?.focus();
    } else if (el.id === 'showall') { select(selected); $('feed').focus(); }
    else if (el.dataset.remove) {
      const id = el.dataset.remove;
      removed.has(id) ? removed.delete(id) : removed.add(id);
      draw();
      document.querySelector(`[data-remove="${id}"]`).focus();
    } else if (el.id === 'approve') { playing = true; go('running'); $('feed').focus(); }
    else if (el.id === 'stop') { go('cancelled'); $('feed').focus(); }
    else if (el.id === 'menubtn') openMenu($('menu').hidden);
    else if (el.id === 'invite') { openMenu(false); $('invitedlg').showModal(); }
    else if (el.id === 'mic') { micOn = !micOn; if (!micOn) speaking = null; drawOffice(); drawVoice(); applyFilter(); }
    else if (el.id === 'interrupt') { speaking = null; drawOffice(); drawVoice(); applyFilter(); $('mic').focus(); }
    else if (el.dataset.tab) showTab(el.dataset.tab);
    else if (el.id === 'addbudget') go('running');
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('menu').hidden) { openMenu(false); $('menubtn').focus(); }
  });
  document.addEventListener('change', (e) => {
    if (e.target.dataset.owner) owners[e.target.dataset.owner] = e.target.value;
    if (e.target.id === 'approval') {
      approval = e.target.value;
      const p = new URLSearchParams(location.search);
      p.set('approval', approval);
      history.replaceState(null, '', '?' + p);
    }
  });
  $('composer-text').addEventListener('input', drawComposer);

  $('composer').addEventListener('submit', (e) => {
    e.preventDefault();
    const text = $('composer-text').value.trim();
    if (!text || state === 'offline') return;
    const mode = (e.submitter ?? $('send')).dataset.mode;
    $('composer-text').value = '';
    $('composer-text').focus();
    if (mode === 'command') {
      if (active()) { queued = true; drawNotice(); drawComposer(); return; }
      go('planning');
    } else {
      selected = null;
      $('feed').insertAdjacentHTML('beforeend',
        `<article class="msg chat" data-from="me"><header><strong>${esc(t('demo.user'))}</strong></header><p>${esc(text)}</p></article>`);
      drawComposer();
      applyFilter();
      $('feed').scrollTop = $('feed').scrollHeight;
    }
  });

  translate();
  document.querySelectorAll('a[data-keep]').forEach((a) => a.setAttribute('href', href(a.getAttribute('href'))));
  // On a phone the bot row belongs to the office tab, above the canvas.
  const phone = matchMedia('(max-width: 900px)');
  const bots = $('bots');
  const chatcol = bots.parentElement;
  const officecol = $('officecol');
  const placeBots = () => (phone.matches ? officecol : chatcol).prepend(bots);
  phone.addEventListener('change', () => { placeBots(); drawOffice(); });
  placeBots();
  enter(step);
  if (step === 'new' && state === 'normal' && !q.get('blank')) $('composer-text').value = t('demo.command');

  if (state === 'readonly') document.querySelectorAll('[data-member]').forEach((el) => { el.hidden = true; });
  if (state === 'readonly') $('banners').innerHTML = banner('', 'state.readonly');
  if (state === 'offline') $('banners').innerHTML = banner('warning', 'state.offline');
  if (state === 'budget') $('banners').innerHTML = banner('danger', 'state.budget.title', '',
    `<button type="button" class="btn" id="addbudget">${esc(t('state.budget.add'))}</button>`);
  if (['loading', 'error', 'forbidden'].includes(state)) {
    document.querySelectorAll('.roombar [data-member], #menubtn, #tabs').forEach((el) => { el.hidden = true; });
    applyState(state);
  } else {
    draw();
    schedule();
    new ResizeObserver(() => { drawOffice(); applyFilter(); }).observe($('office'));
  }

  toolbar([
    { name: 'step', options: STEPS, value: step },
    { name: 'state', options: ['normal', ...STATES], value: state },
  ]);
})();
