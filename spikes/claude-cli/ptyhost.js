// Runs under PLAIN node (node-pty prebuilt for node ABI works; rebuilding for Electron failed offline).
// Electron main talks to it over fork() IPC.
const { startSession } = require('./session');
const path = require('path');
let s;
process.on('message', async m => {
  if (m.type === 'start') {
    s = await startSession({ cwd: m.cwd, runDir: m.runDir, extraArgs: m.extraArgs || [],
      onEvent: ev => process.send({ type: 'event', ev }), onData: d => process.send({ type: 'data', d }) });
    process.send({ type: 'started', sessionId: s.sessionId, args: s.args });
  } else if (m.type === 'write' && s) s.term.write(m.d);
  else if (m.type === 'resize' && s) s.term.resize(m.cols, m.rows);
  else if (m.type === 'stop') { s && s.stop(); process.exit(0); }
});
process.on('disconnect', () => { s && s.stop(); process.exit(0); });
