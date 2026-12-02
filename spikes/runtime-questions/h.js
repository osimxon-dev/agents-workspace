// Helper for open-question probes. Like claude-cli/session.js but the hook server can ANSWER hooks
// (onEvent may return a JSON body / promise), and cwd/args/env are fully controllable.
const http = require('http'), crypto = require('crypto'), fs = require('fs'), path = require('path');
const pty = require(path.join(__dirname, '..', 'claude-cli', 'node_modules', 'node-pty'));
const EVENTS = ['SessionStart','UserPromptSubmit','PreToolUse','PostToolUse','PermissionRequest','Notification','Stop','SubagentStop','SessionEnd'];
const strip = s => s.replace(/\x1b\[[0-9;?]*[ -\/]*[@-~]|\x1b\][^\x07]*\x07/g, '');
async function start({ cwd, runDir, args = [], sessionId, resume, onEvent, hookTimeout = 120, name = 's' }) {
  fs.mkdirSync(runDir, { recursive: true });
  const token = crypto.randomBytes(16).toString('hex');
  sessionId = sessionId || crypto.randomUUID();
  const t0 = Date.now(), events = [];
  const server = http.createServer((req, res) => {
    if (req.headers['x-spike-token'] !== token) { res.writeHead(403).end(); return; }
    let b = ''; req.on('data', d => b += d);
    req.on('end', async () => {
      let j; try { j = JSON.parse(b); } catch { j = { raw: b }; }
      const ev = { t: Date.now() - t0, event: req.url.slice(1), payload: j }; events.push(ev);
      fs.appendFileSync(path.join(runDir, name + '.events.jsonl'), JSON.stringify(ev) + '\n');
      let out = {}; try { if (onEvent) out = (await onEvent(ev, api)) || {}; } catch (e) { out = {}; }
      res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(out));
    });
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const port = server.address().port, hooks = {};
  for (const e of EVENTS) hooks[e] = [{ hooks: [{ type: 'command', timeout: hookTimeout,
    command: `curl -s -m ${hookTimeout} -H "x-spike-token: ${token}" --data-binary @- http://127.0.0.1:${port}/${e} || true` }] }];
  const sf = path.join(runDir, name + '.settings.json'); fs.writeFileSync(sf, JSON.stringify({ hooks }));
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^CLAUDE_CODE_|^CLAUDECODE$|^AI_AGENT$/.test(k)));
  const a = resume ? ['--resume', sessionId] : ['--session-id', sessionId];
  const term = pty.spawn('claude', [...a, '--settings', sf, ...args], { name: 'xterm-256color', cols: 120, rows: 30, cwd, env });
  let buf = '', exited = null; term.onData(d => { buf = (buf + strip(d)).slice(-6000); fs.appendFileSync(path.join(runDir, name + '.pty.log'), d); });
  term.onExit(e => { exited = { ...e, t: Date.now() - t0 }; });
  const api = { term, sessionId, events, pid: term.pid, get buf() { return buf; }, clearBuf() { buf = ''; }, get exited() { return exited; },
    say(s) { term.write(s); setTimeout(() => term.write('\r'), 400); },
    waitEvent: (name, ms = 60000, from = 0) => new Promise((res, rej) => { const t = Date.now(); const iv = setInterval(() => {
      const e = events.slice(from).find(x => x.event === name); if (e) { clearInterval(iv); res(e); } else if (Date.now() - t > ms) { clearInterval(iv); rej(new Error('timeout ' + name)); } }, 200); }),
    stop() { try { term.kill(); } catch {} server.close(); } };
  // auto-accept ONLY the folder trust dialog, if shown
  api.trustIv = setInterval(() => { if (/trust this folder|Yes, I trust/i.test(buf)) { buf = ''; term.write('\r'); api.trusted = true; } }, 500);
  return api;
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
module.exports = { start, sleep };
