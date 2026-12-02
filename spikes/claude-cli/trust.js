// Pre-accept the folder trust dialog once (needed before `claude -w` works in a fresh repo).
const pty = require('node-pty'); let b = '';
const t = pty.spawn('claude', [], { cwd: process.argv[2], env: process.env, cols: 120, rows: 30 });
t.onData(d => { b += d; if (/trust/i.test(b)) { b = ''; setTimeout(() => t.write('\r'), 300); } });
setTimeout(() => { t.kill(); process.exit(0); }, 8000);
