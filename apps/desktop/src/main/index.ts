// Main process shell (CONTRACT §5). IPC handlers, storage and tools are added by 04.
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { app, BrowserWindow, ipcMain, session } from 'electron';
import { AgentManager } from './agents/manager.js';
import { broadcast, registerAgentIpc } from './agents/ipc.js';
import { nodePtySpawn } from './agents/pty.js';

/** Set OLAM_SMOKE=/path/shot.png to open the window, save a screenshot and quit. */
const smoke = process.env['OLAM_SMOKE'];
/** Set OLAM_AGENT_SMOKE=/path/to/project to spawn one real claude, watch its events, kill it and quit. */
const agentSmoke = process.env['OLAM_AGENT_SMOKE'];

let manager: AgentManager | null = null;

function createWindow(): BrowserWindow {
  const window = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 375,
    backgroundColor: '#000000',
    autoHideMenuBar: true,
    title: 'Olam',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  // No remote content and no new windows.
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', (event) => event.preventDefault());
  window.webContents.on('will-attach-webview', (event) => event.preventDefault());

  const devUrl = process.env['ELECTRON_RENDERER_URL'];
  if (!app.isPackaged && devUrl) void window.loadURL(devUrl);
  else void window.loadFile(join(__dirname, '../renderer/index.html'));

  return window;
}

void app.whenReady().then(() => {
  // The app needs no camera, microphone, location or notification permission yet.
  session.defaultSession.setPermissionRequestHandler((_contents, _permission, done) => done(false));
  const window = createWindow();

  manager = new AgentManager({
    dataDir: join(app.getPath('userData'), 'sessions'),
    spawnPty: nodePtySpawn(),
    emit: (event) => { for (const w of BrowserWindow.getAllWindows()) broadcast(w.webContents)(event); if (agentSmoke) smokeLog(event); },
  });
  void manager.start().then(() => {
    registerAgentIpc(ipcMain, manager as AgentManager, { devUrl: process.env['ELECTRON_RENDERER_URL'] });
    if (agentSmoke) void runAgentSmoke(manager as AgentManager, agentSmoke);
  });

  if (smoke) {
    window.webContents.once('did-finish-load', () => {
      setTimeout(() => {
        void window.webContents.capturePage().then(async (image) => {
          await writeFile(smoke, image.toPNG());
          console.log('smoke: window loaded');
          app.quit();
        });
      }, 500);
    });
    window.webContents.once('did-fail-load', (_event, code, description) => {
      console.error(`smoke: load failed ${code} ${description}`);
      app.exit(1);
    });
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('before-quit', () => { void manager?.dispose(); });

function smokeLog(event: { type: string; seq: number; payload: unknown }): void {
  if (event.type === 'terminal.data') {
    if (!smokeFirstData) { smokeFirstData = true; console.log(`agent-smoke first terminal data at ${Date.now() - smokeT0}ms`); }
    return;
  }
  const p = event.payload as { status?: string; patch?: { status?: string }; reason?: string; id?: string };
  console.log(`agent-smoke ${Date.now() - smokeT0}ms seq=${event.seq} ${event.type} ${p.patch?.status ?? p.status ?? p.reason ?? ''}`);
}
const smokeT0 = Date.now();
let smokeFirstData = false;

async function runAgentSmoke(m: AgentManager, project: string): Promise<void> {
  let bytes = 0;
  const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
  const agent = await m.spawn({ projectPath: project });
  console.log(`agent-smoke spawned ${agent.id} at ${Date.now() - smokeT0}ms`);
  await sleep(2500);
  bytes = m.replay(agent.id).length;
  console.log(`agent-smoke terminal bytes after 2.5s: ${bytes}`);
  m.resize(agent.id, 100, 40);
  m.kill(agent.id);
  await sleep(2500);
  console.log(`agent-smoke agents left: ${m.list().length}`);
  app.exit(bytes > 0 && m.list().length === 0 ? 0 : 1);
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
