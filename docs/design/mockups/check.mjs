// Opens every mockup in headless Chrome (DevTools protocol, no dependencies) and
// checks: console errors, horizontal overflow, unnamed or unfocusable controls,
// target size, and the clickable 7-step scenario.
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
    if (!visible(el) || el.closest('.mockbar, .skip, pre')) continue;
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
    const voice = document.getElementById('voice');
    if (!/state=(readonly|empty)/.test(location.search) && !visible(voice)) out.push('voice hidden on phone');
  }
  for (const el of document.querySelectorAll('[onclick]')) out.push('inline handler on ' + el.tagName);
  return [...new Set(out)];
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
    const at = await evaluate(`(() => { const el = document.activeElement; return el?.dataset?.tab_ === undefined ? null : [Number(el.dataset.tab_), getComputedStyle(el).outlineStyle]; })()`);
    if (!at) continue;
    seen.add(at[0]);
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

for (const [width, height] of [[1280, 800], [375, 740]]) {
  await size(width, height);
  for (const lang of ['uz', 'en', 'ru']) {
    for (const url of urls) {
      const full = `${url}lang=${lang}`;
      await open(full);
      const found = await evaluate(AUDIT);
      report(`${width}px ${full}`, [...found, ...logs]);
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
await expect('1 sign in, room, 4-bot team', `location.pathname.endsWith('room.html') && document.querySelectorAll('#team li').length === 4`);
await expect('2 command typed in command mode', `document.querySelector('[data-mode=command]').ariaPressed === 'true' && document.querySelector('#composer-text').value.length > 0`);
await click('#send');
await sleep(2200);
await expect('3 coordinator posts a plan with dependencies', `${at('approval')} && document.querySelectorAll('.plan li').length === 3`);
await click('[data-remove="t3"]');
await evaluate(`(() => { const s = document.querySelector('[data-owner="t2"]'); s.value = 'navo'; s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
await expect('4a plan can be edited', `document.querySelectorAll('.plan li.removed').length === 1 && document.querySelector('#board').textContent.includes('Navo')`);
await click('#approve');
const waitFor = async (what, expression) => {
  for (let i = 0; i < 40 && !(await evaluate(expression)); i++) await sleep(200);
  await expect(what, expression);
};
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
await expect('7b plan edits survived to the end', `document.querySelector('#board').textContent.includes('Bekor qilingan') && !document.querySelector('#results').textContent.includes('Usta')`);
await click('.msg.result a[href="artifact.html?lang=uz"] ');
await expect('7c HTML artifact opens sandboxed', `document.querySelector('iframe.preview')?.getAttribute('sandbox') === 'allow-scripts'`);

// Stop in the middle of the same chain.
await open('room.html?step=approval&lang=uz');
await click('#approve');
await waitFor('work reaches review', `!!document.querySelector('.msg.review')`);
await click('#stop');
await expect('7d Stop cancels during review', `${at('cancelled')} && document.querySelector('#stop').disabled`);
await sleep(3500);
await expect('7e nothing advances after Stop', at('cancelled'));

await open('room.html?step=long&lang=uz');
await expect('long run: open task shows only its newest messages', `document.querySelector('[data-task=t2]').open && [...document.querySelectorAll('.msg')].filter((m) => m.checkVisibility()).length <= 6`);
report('scenario', logs);

console.log(`${checked} page renders and ${walked} keyboard walks checked, ${problems} problems`);
ws.close();
chrome.kill();
await new Promise((r) => chrome.on('exit', r));
rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
process.exit(problems ? 1 : 0);
