// Q2: --resume works? Q4: SessionEnd fires on /exit and on pty kill?
const { start, sleep } = require('./h'); const fs = require('fs'), path = require('path');
const runDir = path.join(__dirname, 'runs', 'q2'); fs.rmSync(runDir, { recursive: true, force: true });
const proj = path.join(runDir, 'proj'); fs.mkdirSync(proj, { recursive: true });
const show = (s, from = 0) => s.events.slice(from).map(e => `${(e.t/1000).toFixed(1)}s ${e.event}${e.payload.source ? '(' + e.payload.source + ')' : ''}${e.payload.reason ? '[reason=' + e.payload.reason + ']' : ''}`).join(' | ');
(async () => {
  const a = await start({ cwd: proj, runDir, name: 'a', args: ['--permission-mode', 'default'] });
  await sleep(3000); a.say('Remember this secret word: PINEAPPLE-42. Reply only with ok.');
  await a.waitEvent('Stop', 60000); console.log('A events:', show(a));
  a.say('/exit'); await sleep(8000);
  console.log('A after /exit:', show(a), '| pty exited:', JSON.stringify(a.exited));
  const id = a.sessionId; a.stop(); await sleep(1000);
  const b = await start({ cwd: proj, runDir, name: 'b', sessionId: id, resume: true, args: ['--permission-mode', 'default'] });
  await sleep(4000); b.say('What was the secret word I told you? Answer with just the word.');
  await b.waitEvent('Stop', 60000);
  const last = b.events.find(e => e.event === 'Stop').payload.last_assistant_message;
  console.log('B events:', show(b)); console.log('B session_id same:', b.events[0].payload.session_id === id, '| last_assistant_message:', JSON.stringify(last));
  // kill without /exit
  b.term.kill(); await sleep(5000); console.log('B after kill:', show(b), '| exited:', JSON.stringify(b.exited));
  b.stop(); process.exit(0);
})().catch(e => { console.log('ERR', e.message); process.exit(1); });
