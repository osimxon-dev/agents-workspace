const { app, BrowserWindow, ipcMain } = require('electron');
const { fork } = require('child_process');
const path = require('path'), fs = require('fs');
const SELFTEST = process.argv.includes('--selftest');
const runDir = path.join(__dirname, 'runs', SELFTEST ? 'electron-selftest' : 'electron');
let win, host;
function log(...a) { const l = new Date().toISOString().slice(11,23) + ' ' + a.join(' '); console.log(l); fs.appendFileSync(path.join(runDir, 'app.log'), l + '\n'); }
app.whenReady().then(() => {
  fs.rmSync(runDir, { recursive: true, force: true }); fs.mkdirSync(runDir, { recursive: true });
  win = new BrowserWindow({ width: 1100, height: 640, webPreferences: { preload: path.join(__dirname, 'preload.js') } });
  win.webContents.on('console-message', (_e, ...a) => log('RENDERER', JSON.stringify(a).slice(0,200)));
  win.loadFile('index.html');
  // plain node, not Electron's ABI
  host = fork(path.join(__dirname, 'ptyhost.js'), { execPath: process.env.SPIKE_NODE || 'node', env: { ...process.env, ELECTRON_RUN_AS_NODE: '' } });
  const proj = path.join(runDir, 'proj'); fs.mkdirSync(proj, { recursive: true });
  host.on('message', m => {
    if (m.type === 'data') win.webContents.send('pty-data', m.d);
    if (m.type === 'event') { win.webContents.send('hook', m.ev); log('HOOK', m.ev.event, m.ev.payload.tool_name || ''); }
    if (m.type === 'started') log('claude started', m.args.join(' '));
  });
  win.webContents.once('did-finish-load', () => host.send({ type: 'start', cwd: proj, runDir, extraArgs: ['--permission-mode', 'default'] }));
  ipcMain.on('pty-write', (_, d) => host.send({ type: 'write', d }));
  ipcMain.on('pty-resize', (_, c, r) => host.send({ type: 'resize', cols: c, rows: r }));
  ipcMain.on('is-selftest', e => { e.returnValue = SELFTEST; });
  ipcMain.on('state', (_, st) => log('CHARACTER STATE ->', st));
  ipcMain.handle('shot', async (_, name) => { const img = await win.webContents.capturePage(); fs.writeFileSync(path.join(runDir, name + '.png'), img.toPNG()); return name; });
  ipcMain.on('quit', () => { host.send({ type: 'stop' }); setTimeout(() => app.quit(), 300); });
});
app.on('window-all-closed', () => { host && host.send({ type: 'stop' }); app.quit(); });
