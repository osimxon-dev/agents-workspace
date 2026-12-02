// Run 3a: message typed while agent is busy; 3b: typed while permission prompt open; 3c: claude -w
const { startSession } = require('./session');
const fs = require('fs'), path = require('path'), cp = require('child_process');
const mode = process.argv[2];
const runDir = path.join(__dirname, "runs", "run3" + mode); if (mode !== "c") fs.rmSync(runDir, { recursive: true, force: true });
const proj = mode === "c" ? __dirname : path.join(runDir, "proj"); fs.mkdirSync(proj, { recursive: true });
if (mode === "c" && !fs.existsSync(path.join(proj, ".git"))) ;
const strip = s => s.replace(/\x1b\[[0-9;?]*[ -\/]*[@-~]|\x1b\][^\x07]*\x07/g, '');
let buf = '', t0 = Date.now(), step = 0;
const log = (...a) => console.log(((Date.now()-t0)/1000).toFixed(1)+'s', ...a);
const say = (s, t) => { log('SEND>', s); t.write(s); setTimeout(() => t.write('\r'), 400); };
(async () => {
  const extra = mode === 'c' ? ['--permission-mode', 'default', '-w', 'spikewt'] : ['--permission-mode', 'default'];
  const s = await startSession({ cwd: proj, runDir, extraArgs: extra,
    onEvent: e => { log('HOOK', e.event, e.payload.tool_name || '', e.payload.prompt ? 'prompt='+e.payload.prompt.slice(0,40) : '', mode==='c'&&e.event==='SessionStart'?'cwd='+e.payload.cwd:''); if (e.event === 'Stop') next(); },
    onData: d => { buf = (buf + strip(d)).slice(-4000); } });
  const t = s.term;
  const next = () => { step++;
    if (mode === 'c' && step === 1) { log('git worktrees:', cp.execSync('git worktree list', { cwd: proj }).toString().replace(/\n/g,' | ')); fin(); }
    if (mode === 'b' && step === 2) fin(); if (mode === 'a' && step === 2) fin(); };
  const iv = setInterval(() => {
    if (/Yes, I trust|trust this folder/i.test(buf)) { buf = ''; t.write('\r'); }
    if (step === 0 && !t.__sent && (/❯/.test(buf) || Date.now()-t0 > 12000)) { t.__sent = 1;
      if (mode === 'a') { say('Run the bash command: sleep 8; echo hi. Then say finished.', t); setTimeout(() => say('SECOND MESSAGE: reply with the word pong', t), 4000); }
      if (mode === 'b') { say('Create file q.txt containing 1', t); setTimeout(() => { log('buf at +8s:', buf.slice(-120).replace(/\s+/g,' ')); say('INTERRUPT: reply pong', t); }, 8000); }
      if (mode === 'c') say('Create file w.txt containing 1 and then say done', t); }
    if (mode === 'c' && /Do you want to (create|proceed)/i.test(buf)) { buf=''; t.write('\r'); }
    if (mode === 'a' && /Do you want to (create|proceed)/i.test(buf)) { buf=''; t.write('\r'); }
  }, 600);
  const fin = () => { clearInterval(iv); log('files:', cp.execSync('find . -name "*.txt" -not -path "./.git/*" | head', { cwd: proj }).toString().replace(/\n/g,' ')); s.stop(); process.exit(0); };
  setTimeout(() => { log('TIMEOUT'); fin(); }, 100000);
})();
