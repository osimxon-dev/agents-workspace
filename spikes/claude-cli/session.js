// Shared by probe.js (plain node) and main.js (Electron): starts one real
// interactive `claude --session-id` in a node-pty and receives hook events.
const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const pty = require('node-pty');

const EVENTS = ['SessionStart','UserPromptSubmit','PreToolUse','PostToolUse','PermissionRequest',
  'Notification','Stop','SubagentStop','SessionEnd'];

async function startSession({ cwd, runDir, onEvent, onData, extraArgs = [], cols = 120, rows = 30 }) {
  fs.mkdirSync(runDir, { recursive: true });
  const token = crypto.randomBytes(16).toString('hex');
  const sessionId = crypto.randomUUID();
  const server = http.createServer((req, res) => {
    if (req.headers['x-spike-token'] !== token) { res.writeHead(403).end(); return; }
    let b = ''; req.on('data', d => b += d);
    req.on('end', () => {
      let j; try { j = JSON.parse(b); } catch { j = { raw: b }; }
      const ev = { t: Date.now(), event: req.url.slice(1), payload: j };
      fs.appendFileSync(path.join(runDir, 'events.jsonl'), JSON.stringify(ev) + '\n');
      onEvent && onEvent(ev); res.writeHead(200).end('{}');
    });
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  // hook = curl posting stdin JSON to our local server; URL path = event name
  const hooks = {};
  for (const e of EVENTS) hooks[e] = [{ hooks: [{ type: 'command', timeout: 5,
    command: `curl -s -m 3 -H "x-spike-token: ${token}" --data-binary @- http://127.0.0.1:${port}/${e} || true` }] }];
  const settings = { hooks };
  const settingsFile = path.join(runDir, 'settings.json');
  fs.writeFileSync(settingsFile, JSON.stringify(settings, null, 2));
  const args = ['--session-id', sessionId, '--settings', settingsFile, ...extraArgs];
  // do not leak a parent Claude Code session's markers into the worker (CLAUDE_CODE_CHILD_SESSION turns transcript saving off)
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^CLAUDE_CODE_|^CLAUDECODE$|^AI_AGENT$/.test(k)));
  const term = pty.spawn('claude', args, { name: 'xterm-256color', cols, rows, cwd, env });
  term.onData(d => { fs.appendFileSync(path.join(runDir, 'pty.log'), d); onData && onData(d); });
  return { term, sessionId, port, settingsFile, args, stop() { try { term.kill(); } catch {} server.close(); } };
}
module.exports = { startSession };
