const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('spike', {
  selftest: ipcRenderer.sendSync('is-selftest'),
  onData: f => ipcRenderer.on('pty-data', (_, d) => f(d)),
  onHook: f => ipcRenderer.on('hook', (_, e) => f(e)),
  write: d => ipcRenderer.send('pty-write', d), resize: (c, r) => ipcRenderer.send('pty-resize', c, r),
  state: s => ipcRenderer.send('state', s), shot: n => ipcRenderer.invoke('shot', n), quit: () => ipcRenderer.send('quit'),
});
