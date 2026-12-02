// Run 2: --permission-mode default, --mcp-config, then message delivery tests.
const { startSession } = require('./session');
const fs = require('fs'), path = require('path');
const runDir = path.join(__dirname, 'runs', 'run2'); fs.rmSync(runDir, { recursive: true, force: true });
const proj = path.join(runDir, 'proj'); fs.mkdirSync(proj, { recursive: true });
const mcp = path.join(runDir, 'mcp.json');
fs.writeFileSync(mcp, JSON.stringify({ mcpServers: { team: { command: 'node', args: [path.join(__dirname, 'mcp-team.js')] } } }));
const strip = s => s.replace(/\x1b\[[0-9;?]*[ -\/]*[@-~]|\x1b\][^\x07]*\x07/g, '');
let buf = '', t0 = Date.now(), evs = [], step = 0, stopCount = 0;
const log = (...a) => console.log(((Date.now()-t0)/1000).toFixed(1)+'s', ...a);
const say = (s, t) => { log('SEND>', s); t.write(s); setTimeout(() => t.write('\r'), 400); };
(async () => {
  const s = await startSession({ cwd: proj, runDir, extraArgs: ['--permission-mode', 'default', '--mcp-config', mcp],
    onEvent: e => { evs.push(e); log('HOOK', e.event, e.payload.tool_name || '', e.payload.notification_type || e.payload.message || ''); if (e.event === 'Stop') { stopCount++; next(); } },
    onData: d => { buf = (buf + strip(d)).slice(-4000); } });
  const t = s.term; let answered = 0;
  const next = () => { step++;
    if (step === 1) say('Use the team_read tool and tell me exactly what it returned.', t);
    else if (step === 2) say('Now create file perm.txt containing ok.', t); // should raise permission
    else if (step === 3) { log('done'); finish(); } };
  const iv = setInterval(() => {
    if (/Yes, I trust|trust this folder/i.test(buf)) { buf = ''; log('trust dialog -> Enter'); t.write('\r'); }
    if (/Do you want to (create|make this edit|proceed)|Allow this|MCP server/i.test(buf) && answered < 6) { answered++; log('PERM PROMPT seen:', buf.slice(-300).replace(/\s+/g,' ')); buf = ''; setTimeout(() => t.write('\r'), 500); }
    if (step === 0 && (/❯/.test(buf) || Date.now()-t0 > 12000)) next();
  }, 700);
  const finish = () => { clearInterval(iv); log('mcp tool seen in hooks:', evs.filter(e => /^mcp__/.test(e.payload.tool_name||'')).map(e => e.event+':'+e.payload.tool_name).join(',') || 'NONE');
    log('perm file exists:', fs.existsSync(path.join(proj, 'perm.txt'))); s.stop(); process.exit(0); };
  setTimeout(() => { log('TIMEOUT'); finish(); }, 150000);
})();
