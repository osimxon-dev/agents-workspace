// Q3: 3 parallel real sessions: time to SessionStart / Stop, memory (RSS of each pty process tree), Fact-Forcing gate interference.
const { start, sleep } = require('./h'); const fs = require('fs'), path = require('path'), cp = require('child_process');
const N = +process.argv[2] || 3;
const runDir = path.join(__dirname, 'runs', 'q3-' + N); fs.rmSync(runDir, { recursive: true, force: true });
const rssOf = pid => { try { const all = cp.execSync('ps -eo pid=,ppid=,rss=').toString().trim().split('\n').map(l => l.trim().split(/\s+/).map(Number));
  const kids = new Map(); for (const [p, pp, r] of all) { (kids.get(pp) || kids.set(pp, []).get(pp)).push([p, r]); }
  let sum = 0; const walk = (p) => { for (const [c, r] of kids.get(p) || []) { sum += r; walk(c); } }; const self = all.find(x => x[0] === pid); if (self) sum += self[2]; walk(pid); return sum / 1024; } catch { return 0; } };
const avail = () => +cp.execSync("free -m | awk 'NR==2{print $7}'").toString();
(async () => {
  const base = avail(), t0 = Date.now(), ss = [];
  for (let i = 0; i < N; i++) { const proj = path.join(runDir, 'p' + i); fs.mkdirSync(proj, { recursive: true });
    ss.push(await start({ cwd: proj, runDir, name: 's' + i, args: ['--permission-mode', 'default'], onEvent: async ev => { if (ev.event === 'PermissionRequest') { await sleep(800); return { hookSpecificOutput: { hookEventName: 'PermissionRequest', decision: { behavior: 'allow' } } }; } } })); }
  let peak = 0; const iv = setInterval(() => { peak = Math.max(peak, ss.reduce((a, s) => a + rssOf(s.pid), 0)); }, 1000);
  await sleep(4000);
  ss.forEach((s, i) => s.say(`Create a file f${i}.txt containing ${i}, then say done.`));
  // permission prompts are answered by the PermissionRequest hook (see start() above)
  const pv = setInterval(() => {}, 1e6);
  await Promise.all(ss.map(s => s.waitEvent('Stop', 150000).catch(() => null)));
  clearInterval(iv); clearInterval(pv);
  const minAvail = avail();
  console.log(`N=${N}: total ${((Date.now() - t0) / 1000).toFixed(0)}s; peak RSS sum of claude trees: ${peak.toFixed(0)} MB; MemAvailable ${base} -> ${minAvail} MB`);
  ss.forEach((s, i) => console.log(`s${i}: SessionStart ${(s.events.find(e => e.event === 'SessionStart') || {}).t}ms, Stop ${(s.events.find(e => e.event === 'Stop') || {}).t}ms, file:`, fs.existsSync(path.join(runDir, 'p' + i, `f${i}.txt`))));
  ss.forEach(s => s.stop()); process.exit(0);
})();
