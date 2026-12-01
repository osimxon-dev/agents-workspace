/* Room mockup. Everything shown is derived from one `view` object, so the world,
   the team list, the chat and the task board can never disagree. */
(() => {
  const { q, pick, t, esc, translate, href, banner, blank, applyState, toolbar } = window.Olam;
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
  const HOME = { oqil: [8, 6], navo: [60, 6], usta: [8, 52], sinchi: [60, 52] };
  const TASKS = [
    { id: 't1', title: 'demo.t1', owner: 'navo', reviewer: 'sinchi', deps: [] },
    { id: 't2', title: 'demo.t2', owner: 'usta', reviewer: 'sinchi', deps: ['t1'] },
    { id: 't3', title: 'demo.t3', owner: 'sinchi', reviewer: 'oqil', deps: ['t2'] },
  ];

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
  let mode = step === 'new' ? 'command' : 'chat';
  let selected = null;
  let micOn = false;
  let speaking = false;
  let playing = q.get('play') === '1';
  let timer;
  // The real product is driven by events; the mockup stands in with a timer.
  const NEXT = { running: 'reviewing', reviewing: 'review', review: 'summarizing', summarizing: 'done' };
  const PACE = 3000;

  function enter(next) {
    step = next;
    view = structuredClone(VIEWS[step]);
    if (state === 'budget') Object.assign(view, { run: 'paused', used: 200000, bots: {} });
    // Whoever the human gave a task to is the one who is seen doing it.
    const as = { navo: owners.t1, usta: owners.t2 };
    view.bots = Object.fromEntries(Object.entries(view.bots).map(([id, s]) => [as[id] || id, s]));
    if (view.near) view.near = view.near.map((id) => as[id] || id);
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
        const auto = $('approval').value === 'auto';
        playing = playing || auto;
        go(auto ? 'running' : 'approval');
      }, 1800);
    } else if (playing && NEXT[step]) timer = setTimeout(() => go(NEXT[step]), PACE);
  }
  const botName = (id) => BOTS[id].name;
  const botStatus = (id) => view.bots[id] || 'idle';
  const statusLabel = (id) => `<span class="status ${botStatus(id)}">${esc(t('status.' + botStatus(id)))}</span>`;
  const pill = (el, kind, key) => { el.className = 'pill ' + kind; el.textContent = t(key); };

  function msg(kind, who, textKey, { label = 'kind.' + kind, extra = '' } = {}) {
    const author = who === 'me'
      ? `<strong>${esc(t('demo.user'))}</strong>`
      : who ? `<button type="button" class="author" data-bot="${who}" aria-pressed="false">${botName(who)}</button>` : '';
    const coord = BOTS[who]?.coordinator ? `<span class="coord">${esc(t('room.coordinator'))}</span>` : '';
    const kindLabel = label === 'kind.chat' ? '' : `<span class="kind">${esc(t(label))}</span>`;
    return `<article class="msg ${kind}${who === 'me' ? ' me' : ''}" ${who && who !== 'me' ? `data-from="${who}"` : ''}>
      <header>${author}${coord}${kindLabel}</header><p>${esc(t(textKey))}</p>${extra}</article>`;
  }

  const fileLink = (key, owner) =>
    `<a class="btn" href="${href('artifact.html' + (key === 'demo.fileText' ? '?kind=md' : ''))}">${esc(t(key))}</a>
     <span class="hint">${esc(t('files.by'))}: ${botName(owner)} · ${esc(t('files.version'))} ${key === 'demo.fileHtml' && view.attempt > 1 ? 2 : 1}</span>`;

  /* One collapsible stream per task keeps long runs readable. */
  function thread(i, messages, open) {
    const task = TASKS[i];
    const status = view.tasks[i];
    return `<details class="thread" ${open ? 'open' : ''} data-task="${task.id}"><summary>
      <strong>${esc(t(task.title))}</strong>
      <span class="pill ${status}">${esc(t('task.' + status))}</span>
      <span class="hint">${messages.length} ${esc(t('task.messages'))}</span></summary>
      <div>${messages.length > 3
        ? `<details class="thread earlier"><summary>${messages.length - 3} ${esc(t('task.earlier'))}</summary><div>${messages.slice(0, -3).join('')}</div></details>`
        : ''}${messages.slice(-3).join('')}</div></details>`;
  }

  function planCard() {
    const editable = view.run === 'awaiting_approval' && state !== 'readonly';
    const items = TASKS.map((task, i) => {
      const gone = removed.has(task.id);
      const deps = task.deps.filter((d) => !removed.has(d)).map((d) => t(TASKS.find((x) => x.id === d).title));
      const owner = editable && !gone
        ? `<select data-owner="${task.id}" aria-label="${esc(t('task.owner') + ': ' + t(task.title))}">${Object.keys(BOTS)
            .map((b) => `<option value="${b}" ${owners[task.id] === b ? 'selected' : ''}>${botName(b)}</option>`).join('')}</select>`
        : `<strong>${botName(owners[task.id])}</strong>`;
      return `<li class="${gone ? 'removed' : ''}">
        <div class="title">${i + 1}. ${esc(t(task.title))}</div>
        <div class="row"><span class="hint">${esc(t('task.owner'))}:</span> ${owner}
          <span class="hint">${esc(t('task.reviewer'))}: ${botName(task.reviewer)}</span>
          ${editable ? `<button type="button" class="btn" data-remove="${task.id}">${esc(t(gone ? 'task.restore' : 'task.remove'))}</button>` : ''}</div>
        ${deps.length ? `<div class="hint">${esc(t('task.dependsOn'))}: ${esc(deps.join(', '))}</div>` : ''}</li>`;
    }).join('');
    const footer = editable
      ? `${removed.size ? `<p class="hint">${esc(t('plan.removedNote'))}</p>` : ''}
         ${removed.size === TASKS.length ? `<p class="error-text" role="alert">${esc(t('plan.needOne'))}</p>` : ''}
         <button type="button" class="btn primary" id="approve" data-write ${removed.size === TASKS.length || state === 'offline' ? 'disabled' : ''}>${esc(t('plan.approve'))}</button>`
      : '';
    // Once approved the card folds away, so it does not push the work out of view.
    return view.run === 'awaiting_approval'
      ? `<section class="plan"><h3>${esc(t('plan.title'))}</h3><ol>${items}</ol>${footer}</section>`
      : `<details class="thread"><summary><strong>${esc(t('plan.title'))}</strong><span class="hint">${esc(t('plan.approved'))}</span></summary><div class="plan"><ol>${items}</ol></div></details>`;
  }

  function feed() {
    if (step === 'new') return blank('room.empty.title', 'room.empty.body');
    let html = msg('command', 'me', 'demo.command');
    if (step === 'planning') return html;
    html += msg('chat', 'oqil', 'demo.planIntro', { label: 'kind.plan' }) + planCard();
    if (step === 'approval') return html + msg('claim', owners.t1, 'demo.claim1') + msg('claim', owners.t2, 'demo.claim2');

    const t1 = [msg('claim', owners.t1, 'demo.claim1')];
    const t2 = [msg('claim', owners.t2, 'demo.claim2')];
    if (['running', 'reviewing'].includes(step)) t2.push(msg('question', owners.t2, 'demo.question'), msg('chat', 'oqil', 'demo.answer'));
    else t1.push(msg('question', owners.t2, 'demo.question'), msg('chat', 'oqil', 'demo.answer'));
    if (['review', 'summarizing', 'done', 'failed'].includes(step)) t2.push(msg('review', 'sinchi', 'demo.review'));
    if (['summarizing', 'done'].includes(step)) t2.push(msg('chat', owners.t2, 'demo.fix'));
    if (step === 'long') for (let i = 0; i < 36; i++) t2.push(msg('chat', owners.t2, 'demo.long'));

    const open = { running: 't2', reviewing: 't2', review: 't2', failed: 't2', long: 't2' }[step];
    html += thread(0, t1, step === 'running') + thread(1, t2, open === 't2');
    if (step === 'running') html += msg('voice_transcript', 'me', 'demo.voiceAsk');
    if (step === 'done') html += msg('result', 'oqil', 'demo.result',
      { extra: `<div class="row">${fileLink('demo.fileText', owners.t1)}</div><div class="row">${fileLink('demo.fileHtml', owners.t2)}</div>` });
    if (step === 'cancelled') html += msg('system', null, 'demo.stopped');
    if (step === 'failed') html += msg('system', null, 'demo.failed');
    return html;
  }

  function board() {
    if (!view.tasks.length) return `<p class="hint">${esc(t('run.' + view.run))}</p>`;
    return TASKS.map((task, i) => {
      const status = removed.has(task.id) ? 'cancelled' : view.tasks[i];
      const attempt = i === 1 && view.attempt && status !== 'claimed' ? ` · ${t('task.attempt')} ${view.attempt}/3` : '';
      return `<article class="taskcard"><strong>${esc(t(task.title))}</strong>
        <div class="row"><span class="pill ${status}">${esc(t('task.' + status))}</span>
        <span class="hint">${botName(owners[task.id])}${esc(attempt)}</span></div></article>`;
    }).join('');
  }

  function results() {
    const files = [];
    if (view.tasks[0] === 'done') files.push(fileLink('demo.fileText', owners.t1));
    if (view.tasks[1] === 'done') files.push(fileLink('demo.fileHtml', owners.t2));
    if (!files.length) return `<p class="hint">${esc(t('files.empty'))}. ${esc(t('room.resultHere'))}</p>`;
    return files.map((f) => `<div class="taskcard row">${f}</div>`).join('');
  }

  function openWorld(open) {
    $('worldcol').classList.toggle('open', open);
    $('worldtoggle').setAttribute('aria-expanded', String(open));
    $('worldtoggle').textContent = t(open ? 'room.hideWorld' : 'room.showWorld');
  }

  function drawWorld() {
    if (!$('world').childElementCount) $('world').innerHTML = Object.entries(HOME).map(([, [x, y]]) => `<span class="desk" style="left:${x + 4}%;top:${y + 26}%"></span>`).join('')
      + Object.keys(BOTS).map((id) =>
        `<button type="button" class="sprite" data-bot="${id}" aria-pressed="false"><b>${botName(id)}</b><i></i></button>`).join('');
    for (const id of Object.keys(BOTS)) {
      let [x, y] = HOME[id];
      if (view.near?.[0] === id) { const [tx, ty] = HOME[view.near[1]]; x = tx + 18; y = ty; }
      const sprite = $('world').querySelector(`.sprite[data-bot="${id}"]`);
      Object.assign(sprite.style, { left: x + '%', top: y + '%' });
      sprite.setAttribute('aria-label', `${botName(id)}, ${t('status.' + botStatus(id))}`);
    }
    $('team').innerHTML = Object.keys(BOTS).map((id) =>
      `<li><button type="button" class="btn" data-bot="${id}" aria-pressed="false">
        <span>${botName(id)} ${BOTS[id].coordinator ? `<span class="coord">${esc(t('room.coordinator'))}</span>` : ''}</span>
        ${statusLabel(id)}</button></li>`).join('');
  }

  function drawVoice() {
    const el = $('voicebody');
    if (state === 'mic') {
      el.innerHTML = `<div class="banner danger" role="alert"><p><strong>${esc(t('state.mic.title'))}</strong> ${esc(t('state.mic.body'))}</p></div>`;
      $('dictate').disabled = true;
      return;
    }
    el.innerHTML = `<button type="button" class="btn" id="mic" aria-pressed="${micOn}" data-write>${esc(t(micOn ? 'voice.micOn' : 'voice.micOff'))}</button>
      ${speaking ? `<p><span class="status talking">Usta ${esc(t('voice.speaking'))}</span></p>
        <p class="transcript"><span class="hint">${esc(t('voice.transcript'))}:</span><br>${esc(t('demo.question'))}</p>
        <button type="button" class="btn" id="interrupt">${esc(t('voice.interrupt'))}</button>` : ''}`;
    $('mic').onclick = () => { micOn = !micOn; drawVoice(); $('mic').focus(); };
    if (speaking) $('interrupt').onclick = () => { speaking = false; drawVoice(); $('mic').focus(); };
  }

  function drawNeeds() {
    const key = view.run === 'awaiting_approval' ? 'room.needsApproval'
      : view.run === 'failed' ? 'room.needsFailed'
        : view.run === 'paused' ? 'state.budget.title' : 'room.needsNothing';
    $('needs').className = 'needs' + (key === 'room.needsNothing' ? ' calm' : '');
    $('needs').innerHTML = `<strong>${esc(t('room.needsYou'))}:</strong> <span>${esc(t(key))}</span>`;
  }

  function setMode(next) {
    mode = next;
    document.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
    $('composer').classList.toggle('command', mode === 'command');
    $('modehint').textContent = t(mode === 'command' ? 'composer.commandHint' : 'composer.chatHint');
    $('send').textContent = t(mode === 'command' ? 'composer.start' : 'composer.send');
  }

  function draw() {
    pill($('runpill'), view.run, 'run.' + view.run);
    $('used').textContent = `${view.used.toLocaleString('ru-RU')} / 200 000 ${t('room.tokens')}`;
    $('budget').value = view.used;
    // Stop stays visible at all times; it is only inert when there is nothing to stop.
    $('stop').disabled = !ACTIVE.includes(view.run) || state === 'offline';
    $('feed').innerHTML = feed();
    $('board').innerHTML = board();
    $('results').innerHTML = results();
    drawWorld();
    drawVoice();
    drawNeeds();
    highlight();
    // Newest message first in view; a plan waiting for approval is read from its top.
    const feedEl = $('feed');
    if (view.run === 'awaiting_approval') feedEl.querySelector('.plan').scrollIntoView({ block: 'start' });
    else feedEl.scrollTop = feedEl.scrollHeight;
    if (state === 'offline') document.querySelectorAll('[data-write]').forEach((el) => { el.disabled = true; });
  }

  /* Selecting a bot marks its messages; selecting it in chat marks it in the world. */
  function highlight() {
    document.querySelectorAll('[data-bot]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.bot === selected)));
    document.querySelectorAll('.msg').forEach((m) => m.classList.toggle('hl', m.dataset.from === selected));
  }

  document.addEventListener('click', (e) => {
    const el = e.target.closest('button');
    if (!el) return;
    if (el.dataset.bot) {
      selected = selected === el.dataset.bot ? null : el.dataset.bot;
      highlight();
      for (let d = document.querySelector('.msg.hl')?.closest('details'); d; d = d.parentElement.closest('details')) d.open = true;
      if (selected && el.classList.contains('author') && matchMedia('(max-width: 760px)').matches) openWorld(true);
      if (!el.classList.contains('author')) document.querySelector('.msg.hl')?.scrollIntoView({ block: 'nearest' });
    } else if (el.dataset.remove) {
      const id = el.dataset.remove;
      removed.has(id) ? removed.delete(id) : removed.add(id);
      draw();
      document.querySelector(`[data-remove="${id}"]`).focus();
    } else if (el.id === 'approve') { playing = true; go('running'); }
    else if (el.id === 'stop') go('cancelled');
    else if (el.id === 'invite' || el.id === 'invite2') $('invitedlg').showModal();
    else if (el.dataset.mode) setMode(el.dataset.mode);
    else if (el.id === 'dictate') {
      setMode('command');
      $('composer-text').value = t('demo.command');
      $('composer-text').focus();
    } else if (el.dataset.tab) {
      document.querySelector('.roomgrid').dataset.tab = el.dataset.tab;
      $('tabs').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === el)));
    } else if (el.id === 'worldtoggle') openWorld(!$('worldcol').classList.contains('open'));
    else if (el.id === 'addbudget') go('running');
  });
  document.addEventListener('change', (e) => {
    if (e.target.dataset.owner) { owners[e.target.dataset.owner] = e.target.value; $('board').innerHTML = board(); }
  });

  $('composer').addEventListener('submit', (e) => {
    e.preventDefault();
    const text = $('composer-text').value.trim();
    if (!text || state === 'offline') return;
    if (mode === 'command') {
      if (ACTIVE.includes(view.run)) { $('queued').hidden = false; $('composer-text').value = ''; return; }
      go('planning');
    } else {
      $('feed').insertAdjacentHTML('beforeend',
        `<article class="msg me"><header><strong>${esc(t('demo.user'))}</strong></header><p>${esc(text)}</p></article>`);
      $('composer-text').value = '';
    }
  });

  translate();
  document.querySelectorAll('a[data-keep]').forEach((a) => a.setAttribute('href', href(a.getAttribute('href'))));
  $('mention').innerHTML = `<option value="">@ ${esc(t('composer.mention'))}</option>`
    + Object.values(BOTS).map((b) => `<option>${b.name}</option>`).join('');
  $('approval').value = q.get('approval') === 'auto' ? 'auto' : 'manual';
  $('approval').addEventListener('change', (e) => {
    const p = new URLSearchParams(location.search);
    p.set('approval', e.target.value);
    history.replaceState(null, '', '?' + p);
  });
  setMode(mode);
  // On a phone the room is collapsed, so voice lives next to the composer instead.
  const phone = matchMedia('(max-width: 760px)');
  const voiceHome = $('voice').parentElement;
  const placeVoice = () => (phone.matches ? $('needs').before($('voice')) : voiceHome.append($('voice')));
  phone.addEventListener('change', placeVoice);
  placeVoice();
  enter(step);
  draw();
  if (step === 'new' && state === 'normal') $('composer-text').value = t('demo.command');

  if (state === 'readonly') document.querySelectorAll('[data-member]').forEach((el) => { el.hidden = true; });
  if (state === 'readonly') $('banners').innerHTML = banner('', 'state.readonly');
  if (state === 'offline') $('banners').innerHTML = banner('warning', 'state.offline');
  document.body.classList.toggle('budget-out', state === 'budget');
  if (state === 'budget') $('banners').innerHTML = banner('danger', 'state.budget.title', 'state.budget.body',
    `<button type="button" class="btn primary" id="addbudget">${esc(t('state.budget.add'))}</button>`);
  if (['loading', 'error', 'forbidden'].includes(state)) {
    document.querySelectorAll('.roombar .budget, .roombar [data-member], #runpill').forEach((el) => { el.hidden = true; });
    applyState(state);
  }
  schedule();

  toolbar([
    { name: 'step', options: STEPS, value: step },
    { name: 'state', options: ['normal', ...STATES], value: state },
  ]);
})();
