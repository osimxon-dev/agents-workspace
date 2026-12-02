// Q1: can a hook ANSWER a permission prompt? Hook server holds PermissionRequest, then returns allow / deny.
const { start, sleep } = require('./h'); const fs = require('fs'), path = require('path');
const mode = process.argv[2] || 'allow';           // allow | deny
const runDir = path.join(__dirname, 'runs', 'q1-' + mode); fs.rmSync(runDir, { recursive: true, force: true });
const proj = path.join(runDir, 'proj'); fs.mkdirSync(proj, { recursive: true });
(async () => {
  let answeredAt = null, decisionSentAt = null;
  const s = await start({ cwd: proj, runDir, args: ['--permission-mode', 'default'], hookTimeout: 120,
    onEvent: async (ev) => { if (ev.event === 'PermissionRequest') { await sleep(3000); decisionSentAt = ev.t + 3000;
      return { hookSpecificOutput: { hookEventName: 'PermissionRequest', decision: mode === 'allow' ? { behavior: 'allow' } : { behavior: 'deny', message: 'denied by Olam UI test' } } }; } } });
  await sleep(3000);
  s.say('Create a file called q1.txt containing ' + mode + '.');
  try { await s.waitEvent('Stop', 90000); } catch (e) { console.log('no Stop', e.message); }
  const ev = s.events.map(e => `${(e.t/1000).toFixed(1)}s ${e.event}${e.payload.tool_name ? ':' + e.payload.tool_name : ''}`);
  console.log(ev.join('\n')); console.log('trust dialog accepted by probe:', !!s.trusted);
  console.log('decision sent at', decisionSentAt, 'ms; file exists:', fs.existsSync(path.join(proj, 'q1.txt')), fs.existsSync(path.join(proj, 'q1.txt')) && fs.readFileSync(path.join(proj, 'q1.txt'), 'utf8').trim());
  console.log('screen tail:', s.buf.slice(-400).replace(/\s+/g, ' '));
  s.stop(); process.exit(0);
})();
