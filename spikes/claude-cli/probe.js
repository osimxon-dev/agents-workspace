// Headless probe (no Electron): drives a real interactive claude, auto-answers
// the trust dialog and ONE edit-permission prompt, logs every hook event.
const { startSession } = require('./session');
const fs = require('fs'), path = require('path');
const runDir = path.join(__dirname, 'runs', process.argv[2] || 'run1');
fs.rmSync(runDir, { recursive: true, force: true });
const proj = path.join(runDir, 'proj'); fs.mkdirSync(proj, { recursive: true });
const strip = s => s.replace(/\x1b\[[0-9;?]*[ -\/]*[@-~]|\x1b\][^\x07]*\x07/g, '');
let buf = '', answered = new Set(), sentTask = false, t0 = Date.now();
const log = (...a) => console.log(((Date.now()-t0)/1000).toFixed(1)+'s', ...a);
(async () => {
  const s = await startSession({ cwd: proj, runDir,
    onEvent: e => log('HOOK', e.event, JSON.stringify(e.payload).slice(0, 160)),
    onData: d => { buf = (buf + strip(d)).slice(-3000); } });
  log('spawned', s.sessionId, s.args.join(' '));
  const iv = setInterval(() => {
    const tail = buf;
    const once = (k, re, keys) => { if (!answered.has(k) && re.test(tail)) { answered.add(k); log('PTY prompt:', k); buf=''; setTimeout(() => s.term.write(keys), 400); } };
    once('trust', /trust the files|Do you trust|Yes, I trust/i, '\r');
    once('perm', /Do you want to (create|make this edit|proceed)/i, '\r');
    if (!sentTask && /❯|> /.test(tail) && answered.has('trust') || (!sentTask && Date.now()-t0 > 15000)) {
      sentTask = true; log('typing task');
      s.term.write('Create a file hello.txt containing the word spike, then say done.');
      setTimeout(() => s.term.write('\r'), 500);
    }
  }, 500);
  setTimeout(() => { clearInterval(iv); log('timeout, stopping'); s.stop(); process.exit(0); }, +process.argv[3]*1000 || 90000);
})();
