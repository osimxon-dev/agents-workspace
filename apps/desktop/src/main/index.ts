// Main process shell (CONTRACT §5). IPC handlers, storage and tools are added by 04.
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { app, BrowserWindow, session } from 'electron';

/** Set OLAM_SMOKE=/path/shot.png to open the window, save a screenshot and quit. */
const smoke = process.env['OLAM_SMOKE'];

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

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
