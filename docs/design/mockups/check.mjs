// Opens every mockup in headless Chrome (DevTools protocol, no dependencies) and
// checks: console errors, horizontal overflow, unnamed or unfocusable controls,
// target size, the measurable room rules from promptlar/dizayn-v2, and the 7-step scenario.
// Usage: node check.mjs [screenshot-dir]
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const shots = process.argv[2];
if (shots) mkdirSync(shots, { recursive: true });
const profile = mkdtempSync(join(tmpdir(), 'olam-chrome-'));
const chrome = spawn(process.env.CHROME ?? 'google-chrome', [
  '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
  '--allow-file-access-from-files', '--no-first-run', 'about:blank',
]);
const port = await new Promise((resolve, reject) => {
  chrome.stderr.on('data', (d) => { const m = /ws:\/\/127\.0\.0\.1:(\d+)/.exec(d); if (m) resolve(m[1]); });
  chrome.on('error', reject);
});
const target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type === 'page');
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => { ws.onopen = r; });

let id = 0;
const pending = new Map();
let logs = [];
ws.onmessage = ({ data }) => {
  const m = JSON.parse(data);
  if (m.id) pending.get(m.id)(m);
  else if (m.method === 'Runtime.exceptionThrown') logs.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
  else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') logs.push(m.params.args.map((a) => a.value).join(' '));
};
const send = (method, params = {}) => new Promise((resolve) => {
  pending.set(++id, resolve);
  ws.send(JSON.stringify({ id, method, params }));
});
const evaluate = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true })).result.result.value;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await send('Runtime.enable');
await send('Page.enable');

const base = new URL('./', import.meta.url).href;
const size = (width, height) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 500 });
const open = async (url) => { logs = []; await send('Page.navigate', { url: base + url }); await sleep(250); };

const AUDIT = `(() => {
  const visible = (el) => el.checkVisibility() && el.getBoundingClientRect().width > 0;
  const name = (el) => (el.getAttribute('aria-label') || el.textContent || el.labels?.[0]?.textContent || el.getAttribute('title') || '').trim();
  const out = [];
  const w = document.documentElement.clientWidth;
  if (document.documentElement.scrollWidth > w) out.push('page scrolls sideways: ' + document.documentElement.scrollWidth);
  for (const el of document.querySelectorAll('body *')) {
    // The office canvas is whole art pixels, so its last column is clipped by .office on purpose.
    if (!visible(el) || el.closest('.mockbar, .skip, pre, .office > canvas')) continue;
    const r = el.getBoundingClientRect();
    if (r.right > w + 1 || r.left < -1) { out.push('outside viewport: ' + el.tagName + '.' + el.className); break; }
  }
  for (const el of document.querySelectorAll('button, .btn, input, select, textarea')) {
    if (!visible(el) || el.closest('.mockbar')) continue;
    const desc = el.tagName + (el.id ? '#' + el.id : '') + '.' + el.className;
    if (el.scrollWidth > el.clientWidth + 1 && el.matches('.btn')) out.push('clipped label: ' + desc);
    if (!name(el)) out.push('no accessible name: ' + desc);
    const box = (el.closest('label.choice') ?? el).getBoundingClientRect();
    if (!el.matches('.author') && (box.height < 43.5 || box.width < 43.5)) out.push('target ' + Math.round(box.width) + 'x' + Math.round(box.height) + ': ' + desc);
    if (!el.disabled) { el.focus(); if (document.activeElement !== el) out.push('not focusable: ' + desc); }
  }
  const feed = document.getElementById('feed');
  if (feed && visible(feed) && innerWidth < 500) {
    const need = /state=(budget|offline|readonly|mic)/.test(location.search) ? 0.22 : 0.3;
    if (feed.clientHeight < innerHeight * need) out.push('chat too short: ' + feed.clientHeight + 'px');
    const typed = document.getElementById('composer-text').value.trim();
    if (!/state=readonly/.test(location.search) && !typed && !visible(document.getElementById('mic'))) out.push('mic hidden on phone');
  }
  for (const el of document.querySelectorAll('[onclick]')) out.push('inline handler on ' + el.tagName);
  return [...new Set(out)];
})()`;

/* Measurable rules of 00-minimal-yonalish.md. Every rule reports what it found, so a pass is a count and not an opinion. */
const RULES = `(() => {
  const visible = (el) => el.checkVisibility({ visibilityProperty: true }) && el.getBoundingClientRect().width > 0;
  const all = [...document.querySelectorAll('body *')].filter((el) => visible(el) && !el.closest('.mockbar, .skip, script'));
  const css = (el) => getComputedStyle(el);
  const desc = (el) => el.tagName + (el.id ? '#' + el.id : '') + '.' + (el.getAttribute('class') ?? '');
  const out = [];
  const control = 'button, a[href], input, select, textarea, summary';
  const controls = all.filter((el) => el.matches(control));
  const head = controls.filter((el) => el.closest('.roombar') && !el.closest('.menu'));
  if (head.length > 3) out.push('header controls: ' + head.length);

  const ownText = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) || el.matches('input, select, textarea');
  const sizes = new Set(all.filter(ownText).map((el) => css(el).fontSize));
  if (sizes.size > 4) out.push('text sizes: ' + [...sizes].join(' '));

  const framed = (el) => ['Top', 'Right', 'Bottom', 'Left'].every((s) => parseFloat(css(el)['border' + s + 'Width']) > 0 && css(el)['border' + s + 'Style'] !== 'none' && css(el)['border' + s + 'Color'] !== 'rgba(0, 0, 0, 0)');
  for (const el of all.filter((x) => x.closest('#feed') && !x.matches('.plan'))) {
    if (framed(el) && !el.matches(control)) out.push('frame in chat: ' + desc(el));
  }
  for (const el of all.filter((x) => x.matches('.msg'))) {
    if (css(el).backgroundColor !== 'rgba(0, 0, 0, 0)' || parseFloat(css(el).borderLeftWidth) > 0) out.push('message has fill or edge: ' + desc(el));
  }
  for (const el of all) {
    if (css(el).backgroundImage.includes('gradient')) out.push('gradient: ' + desc(el));
    if (css(el).boxShadow !== 'none') out.push('shadow: ' + desc(el));
    if (ownText(el) && /\\p{Extended_Pictographic}/u.test(el.textContent)) out.push('emoji: ' + desc(el));
  }

  const rgb = (name) => { const s = document.createElement('i'); s.style.color = 'var(--color-' + name + ')'; document.body.append(s); const v = css(s).color; s.remove(); return v; };
  const uses = (el, v) => (ownText(el) && css(el).color === v) || css(el).backgroundColor === v || (parseFloat(css(el).borderTopWidth) > 0 && css(el).borderTopColor === v);
  const red = rgb('danger');
  for (const el of all) if (uses(el, red) && !el.closest('#stop, .bad, .blocked, .line.error, .error-text')) out.push('red outside Stop and errors: ' + desc(el));
  for (const name of ['warning', 'success', 'info', 'status-talking']) {
    const v = rgb(name);
    for (const el of all) if (uses(el, v)) out.push('second accent ' + name + ': ' + desc(el));
  }

  // Controls of the room itself. Characters are excluded by the brief; chat content (authors, files, streams) is content.
  const chrome = controls.filter((el) => !el.closest('#feed, #sprites'));
  const label = (el) => (el.getAttribute('aria-label') || el.textContent || '').trim();
  const names = chrome.map(label).filter(Boolean);
  for (const n of new Set(names)) if (names.filter((x) => x === n).length > 1) out.push('control shown twice: ' + n);
  const stop = document.getElementById('stop');
  window.chrome_ = chrome.length;
  if (stop.hidden && chrome.length > 6) out.push('controls with no work: ' + chrome.length + ' (' + chrome.map(desc).join(', ') + ')');
  const statuses = [...document.querySelectorAll('[data-plan]')].filter((li) => li.querySelectorAll('[data-status]').length > 1);
  if (statuses.length) out.push('task status repeated');
  for (const h of all.filter((x) => x.matches('#feed h2, #feed h3'))) out.push('section heading in chat: ' + desc(h));
  return out;
})()`;

const pages = ['index.html?', 'auth.html?', 'auth.html?at=room&', 'auth.html?at=team&', 'auth.html?at=command&', 'auth.html?invite=1&',
  'world.html?', 'world.html?scope=public&', 'bot.html?', 'bot.html?new=1&', 'artifact.html?', 'artifact.html?kind=md&', 'settings.html?', 'viewer-skip'];
const states = {
  'index.html': ['loading', 'error', 'offline'], 'auth.html': ['loading', 'error', 'offline'],
  'world.html': ['empty', 'loading', 'error', 'offline'], 'bot.html': ['loading', 'error', 'offline', 'forbidden'],
  'artifact.html': ['empty', 'loading', 'error', 'offline', 'forbidden'],
  'settings.html': ['empty', 'loading', 'error', 'offline', 'budget', 'mic'],
};
const urls = [];
for (const p of pages.filter((x) => x !== 'viewer-skip')) urls.push(p);
for (const [file, list] of Object.entries(states)) for (const s of list) urls.push(`${file}?state=${s}&`);
for (const s of ['new', 'planning&hold=1', 'approval', 'running', 'reviewing', 'review', 'summarizing', 'done', 'cancelled', 'failed', 'long']) urls.push(`room.html?step=${s}&`);
for (const s of ['empty', 'loading', 'error', 'offline', 'forbidden', 'readonly', 'budget', 'mic']) urls.push(`room.html?step=running&state=${s}&`);

/* Real Tab presses: every visible control must be reached and show a focus ring. */
const key = async (type) => send('Input.dispatchKeyEvent', { type, key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
const tabWalk = async () => {
  const total = await evaluate(`(() => {
    const all = [...document.querySelectorAll('a[href], button, input, select, textarea, summary, [tabindex]:not([tabindex="-1"])')]
      .filter((el) => !el.closest('.mockbar') && !el.disabled && el.checkVisibility()
        && !(el.type === 'radio' && !el.checked && document.querySelector('input[name="' + el.name + '"]:checked')));
    all.forEach((el, i) => { el.dataset.tab_ = i; });
    window.expected_ = all.map((el) => el.tagName + (el.id ? '#' + el.id : '') + '.' + el.className);
    return all.length;
  })()`);
  const seen = new Set();
  const noRing = new Set();
  // The sample iframe on the landing page has its own tab stops, hence the headroom.
  for (let i = 0; i < total + 60 && seen.size < total; i++) {
    await key('keyDown');
    await key('keyUp');
    const at = await evaluate(`(() => { const el = document.activeElement; return el?.dataset?.tab_ === undefined ? null : [Number(el.dataset.tab_), el.tagName === 'IFRAME' ? 'inner' : getComputedStyle(el).outlineStyle]; })()`);
    if (!at) continue;
    seen.add(at[0]);
    // Inside an iframe the ring is drawn by the inner page, not by the frame element.
    if (at[1] === 'none') noRing.add(at[0]);
  }
  const expected = await evaluate('window.expected_');
  return [
    ...expected.filter((_, i) => !seen.has(i)).map((d) => 'not reachable by Tab: ' + d),
    ...[...noRing].map((i) => 'no focus ring: ' + expected[i]),
  ];
};

let walked = 0;
let problems = 0;
let checked = 0;
const report = (where, list) => { for (const p of list) { problems++; console.log(`${where}: ${p}`); } };

const idle = { 1440: 0, 375: 0 };
for (const [width, height] of [[1440, 900], [1280, 800], [901, 700], [900, 700], [375, 740]]) {
  await size(width, height);
  for (const lang of ['uz', 'en', 'ru']) {
    for (const url of urls) {
      if (![1280, 375].includes(width) && !url.startsWith('room.html')) continue;
      const full = `${url}lang=${lang}`;
      await open(full);
      const found = await evaluate(AUDIT);
      const inRoom = url.startsWith('room.html') && !/state=(loading|error|forbidden)/.test(url);
      const broken = inRoom ? await evaluate(RULES) : [];
      report(`${width}px ${full}`, [...found, ...broken, ...logs]);
      if (inRoom && width in idle && await evaluate(`document.getElementById('stop').hidden`)) {
        idle[width] = Math.max(idle[width], await evaluate('window.chrome_'));
      }
      if (inRoom && width <= 900) {
        await evaluate(`document.querySelector('[data-tab=office]').click()`);
        report(`${width}px office tab ${full}`, await evaluate(AUDIT));
        report(`${width}px office tab ${full}`, await evaluate(RULES));
      }
      checked++;
      if (lang === 'en') {
        await open(full);
        report(`${width}px keyboard ${full}`, await tabWalk());
        walked++;
      }
    }
  }
  if (shots) {
    for (const [label, url] of [['landing', 'index.html?lang=uz'], ['setup', 'auth.html?at=team&lang=uz'], ['rooms', 'world.html?lang=uz'],
      ['room-approval-ru', 'room.html?step=approval&lang=ru'], ['room-running', 'room.html?step=running&lang=uz'],
      ['room-done', 'room.html?step=done&lang=en'], ['room-budget-ru-dark', 'room.html?state=budget&lang=ru&theme=dark'],
      ['bot', 'bot.html?lang=uz'], ['artifact', 'artifact.html?lang=uz'], ['settings-ru', 'settings.html?lang=ru']]) {
      await open(url);
      const png = (await send('Page.captureScreenshot')).result.data;
      writeFileSync(join(shots, `${label}-${width}.png`), Buffer.from(png, 'base64'));
    }
  }
}

/* Rendered contrast in both themes, which token pairs alone cannot prove. */
const CONTRAST = `(() => {
  const rgb = (c) => c.match(/[\\d.]+/g).map(Number);
  const lum = ([r, g, b]) => [r, g, b].map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; })
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  const backdrop = (el) => {
    for (; el; el = el.parentElement) { const c = rgb(getComputedStyle(el).backgroundColor); if (c[3] !== 0) return c; }
    return [255, 255, 255];
  };
  const out = [];
  for (const el of document.querySelectorAll('body *')) {
    if (!el.checkVisibility() || el.closest('.mockbar, .world, :disabled, option')) continue;
    if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
    const style = getComputedStyle(el);
    const [hi, lo] = [lum(rgb(style.color)), lum(backdrop(el))].sort((a, b) => b - a);
    const size = parseFloat(style.fontSize);
    const need = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700) ? 3 : 4.5;
    const ratio = (hi + 0.05) / (lo + 0.05);
    if (ratio < need) out.push('contrast ' + ratio.toFixed(2) + ': ' + el.tagName + '.' + el.className);
  }
  return [...new Set(out)];
})()`;
let themed = 0;
await size(375, 740);
for (const theme of ['light', 'dark']) {
  for (const url of urls) {
    const full = `${url}lang=uz&theme=${theme}`;
    await open(full);
    report(`contrast ${full}`, await evaluate(CONTRAST));
    themed++;
  }
}
console.log(`${themed} renders checked for rendered contrast`);

await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
for (const [url, selector] of [['room.html?step=running&lang=uz', '.sprite'], ['room.html?state=loading&lang=uz', '.skeleton']]) {
  await open(url);
  const still = await evaluate(`(() => { const s = getComputedStyle(document.querySelector('${selector}')); return s.animationName === 'none' && parseFloat(s.transitionDuration) <= 0.001; })()`);
  if (!still) report('reduced motion', [selector + ' still moves']);
  console.log(`reduced motion ${still ? 'ok  ' : 'FAIL'} ${selector}`);
}
await send('Emulation.setEmulatedMedia', { features: [] });

// The scenario, by clicking only.
await size(375, 740);
const click = async (selector) => {
  const ok = await evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el || el.disabled || !el.checkVisibility()) return false; el.click(); return true; })()`);
  if (!ok) report('scenario', [`cannot click ${selector}`]);
  await sleep(300);
};
const expect = async (what, expression) => {
  const ok = await evaluate(expression);
  console.log(`scenario ${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) problems++;
};
const at = (step) => `location.search.includes('step=${step}')`;

await open('index.html?lang=uz');
await click('a.btn.primary');
await click('#google');
await click('[data-step="room"] button');
await click('[data-step="team"] button');
await click('[data-step="command"] button');
await expect('1 sign in, room, 4-bot team', `location.pathname.endsWith('room.html') && document.querySelectorAll('#botlist li').length === 4`);
await expect('2 command is ready, main button starts work', `document.querySelector('#send').dataset.mode === 'command' && document.querySelector('#alt').dataset.mode === 'chat' && document.querySelector('#composer-text').value.length > 0`);
await expect('2b Stop is absent while nothing runs', `!document.querySelector('#stop').checkVisibility()`);
await click('#send');
await sleep(2200);
await expect('3 coordinator posts a plan with dependencies', `${at('approval')} && document.querySelectorAll('.plan li').length === 3`);
await expect('3b approve button is on screen at 375px', `(() => { const b = document.querySelector('#approve').getBoundingClientRect(), f = document.querySelector('#feed').getBoundingClientRect(); return b.top >= f.top && b.bottom <= f.bottom + 1; })()`);
await click('[data-remove="t3"]');
await evaluate(`(() => { const s = document.querySelector('[data-owner="t2"]'); s.value = 'navo'; s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
await click('#approve');
const waitFor = async (what, expression) => {
  for (let i = 0; i < 40 && !(await evaluate(expression)); i++) await sleep(200);
  await expect(what, expression);
};
await expect('4a plan edits are kept after approval', `document.querySelector('[data-plan=t3].removed') && document.querySelector('[data-plan=t2]').textContent.includes('Navo')`);
await expect('4b approved, work runs, Stop appears', `${at('running')} && document.querySelector('#stop').checkVisibility()`);
await expect('4c during work the main button sends a message', `document.querySelector('#send').dataset.mode === 'chat'`);
await click('[data-tab="office"]');
await expect('5 Stop stays on the office tab', `document.querySelector('#stop').checkVisibility()`);
await click('.sprite[data-bot="oqil"]');
await expect('5a a character filters the chat', `[...document.querySelectorAll('.msg')].filter((m) => m.checkVisibility()).every((m) => m.dataset.from === 'oqil') && document.querySelector('#showall').checkVisibility()`);
await click('#showall');
await expect('5b the filter is cleared', `!document.querySelector('#filter').checkVisibility() && !document.querySelector('.msg[hidden]')`);
await evaluate(`(() => { const c = document.querySelector('#composer-text'); c.value = 'x'; c.dispatchEvent(new Event('input')); })()`);
await click('#alt');
await expect('5c second command is queued', `document.querySelector('#notice').checkVisibility() && document.querySelector('#notice').textContent.includes('navbatda')`);
await waitFor('5d a bot reviews, also without canvas', `${at('reviewing')} && document.querySelector('#botlist').textContent.includes('Tekshiryapti')`);
await waitFor('6 review returns defects, attempt 2/3 in the plan card', `!!document.querySelector('.msg.review') && document.querySelector('[data-plan=t2]').textContent.includes('2/3')`);
await expect('4b approved, work runs', `${at('running')} && !document.querySelector('#stop').disabled`);
await click('#worldtoggle');
// Step 4a handed Usta's task to Navo, so Navo is the one with messages and nobody walks to themselves.
await expect('5 one owner for both tasks stays at the desk', `document.querySelector('.sprite[data-bot=navo]').getAttribute('aria-label').includes('Ishlayapti') && document.querySelector('.sprite[data-bot=navo]').style.left === '60%'`);
await click('.sprite[data-bot="navo"]');
await expect('5a world selects chat messages', `document.querySelectorAll('.msg.hl[data-from=navo]').length > 0`);
await click('.sprite[data-bot="navo"]');
await click('#worldtoggle');
await click('.msg .author[data-bot="oqil"]');
await expect('5b chat author opens and selects the sprite', `document.querySelector('.sprite[data-bot=oqil]').ariaPressed === 'true' && document.querySelector('.sprite[data-bot=oqil]').checkVisibility()`);
await click('[data-mode="command"]');
await evaluate(`document.querySelector('#composer-text').value = 'x'`);
await click('#send');
await expect('5c second command is queued', `!document.querySelector('#queued').hidden`);
await waitFor('5d a bot reviews', `${at('reviewing')} && !!document.querySelector('.status.reviewing')`);
await waitFor('6 review returns defects, attempt 2/3', `!!document.querySelector('.msg.review') && document.querySelector('#board').textContent.includes('2/3')`);
await waitFor('7a result and files announced', `!!document.querySelector('.msg.result a[href^="artifact.html"]')`);
await expect('7b plan edits survived to the end', `document.querySelector('[data-plan=t3]').textContent.includes('Bekor qilingan') && !document.querySelector('.msg.result .files').textContent.includes('Usta')`);
await click('#menubtn');
await expect('menu holds files, bots, invite, approval, voice, spend, settings, rooms', `['artifact.html', 'bot.html?', 'settings.html', 'world.html'].every((u) => document.querySelector('#menu a[href^="' + u + '"]')) && document.querySelector('#menu #invite') && document.querySelector('#menu #approval') && document.querySelectorAll('#menu select').length === 2 && document.querySelector('#menu input[type=checkbox]') && document.querySelector('#menu .fact').textContent.includes('158')`);
await click('#menubtn');
await click('.msg.result a[href="artifact.html?lang=uz"] ');
await expect('7c HTML artifact opens sandboxed', `document.querySelector('iframe.preview')?.getAttribute('sandbox') === 'allow-scripts'`);

// Stop in the middle of the same chain.
await open('room.html?step=approval&lang=uz');
await click('#approve');
await waitFor('work reaches review', `!!document.querySelector('.msg.review')`);
await click('#stop');
await expect('7d Stop cancels during review', `${at('cancelled')} && !document.querySelector('#stop').checkVisibility()`);
await sleep(3500);
await expect('7e nothing advances after Stop', at('cancelled'));

await open('room.html?step=long&lang=uz');
await expect('long run: open task shows only its newest messages', `document.querySelector('[data-task=t2]').open && [...document.querySelectorAll('.msg')].filter((m) => m.checkVisibility()).length <= 6`);
await size(1440, 900);
await open('room.html?step=failed&lang=uz');
await expect('budget line above 80%', `document.querySelector('#notice').textContent.includes('92%')`);
await open('room.html?step=done&lang=uz');
await expect('no budget line below 80%', `document.querySelector('#notice').hidden`);
await open('room.html?step=running&lang=uz');
await expect('desktop: character click filters in place', `(() => { document.querySelector('.sprite[data-bot=usta]').click(); return document.querySelector('.tag.selected')?.dataset.tag === 'usta' && document.querySelector('#showall').checkVisibility(); })()`);
await open('room.html?step=running&lang=uz');
await evaluate(`document.querySelector('#officecol').style.display = 'none'; document.querySelector('#bots').open = true;`);
await expect('without canvas every bot name and status is text', `['Oqil', 'Navo', 'Usta', 'Sinchi', 'Ishlayapti', 'Gaplashyapti'].every((x) => document.querySelector('#botlist').innerText.includes(x))`);
await open('room.html?step=new&blank=1&lang=uz');
await click('#mic');
await expect('turning the mic on says audio is not saved', `document.querySelector('#voiceline').textContent.includes('saqlanmaydi')`);
report('scenario', logs);
console.log(`most controls with no work: 1440px ${idle[1440]}, 375px chat tab ${idle[375]}`);

console.log(`${checked} page renders and ${walked} keyboard walks checked, ${problems} problems`);
ws.close();
chrome.kill();
await new Promise((r) => chrome.on('exit', r));
// Chrome helpers can still be writing here; a leftover temp profile must not fail the run.
try { rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch {}
rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
process.exit(problems ? 1 : 0);
