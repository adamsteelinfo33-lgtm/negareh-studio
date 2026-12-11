// Negareh Studio desktop shell.
// It opens the live web app, so every update published online appears on the next launch
// (and the app shows a "new version" bar if it is already open). With no internet it opens
// the copy that was cached last time, or the copy bundled inside the installer.
const { app, BrowserWindow, Menu, shell } = require('electron');
const path = require('path');
const { appUrl } = require('./app.config.json');

const appOrigin = new URL(appUrl).origin;
let win = null;

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
  });
  app.whenReady().then(createWindow);
}

function createWindow() {
  if (process.platform !== 'darwin') Menu.setApplicationMenu(null);

  win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    title: 'نگاره استودیو',
    backgroundColor: '#1c1a18',
    icon: path.join(__dirname, 'build', 'icon.png'),
    show: false,
    webPreferences: { contextIsolation: true, sandbox: true, spellcheck: false }
  });

  win.once('ready-to-show', () => win.show());

  let usingOffline = false;
  const openOffline = () => {
    if (usingOffline) return;
    usingOffline = true;
    win.loadFile(path.join(__dirname, 'offline', 'index.html'));
  };
  win.webContents.on('did-fail-load', (_e, code, _desc, url, isMainFrame) => {
    if (isMainFrame && code !== -3 && url.startsWith(appOrigin)) openOffline(); // -3 = navigation aborted
  });
  win.webContents.on('did-navigate', (_e, url, httpCode) => {
    if (url.startsWith(appOrigin) && httpCode >= 400) openOffline(); // site not reachable yet
  });

  // Links to other sites open in the normal browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (url.startsWith(appOrigin) || url.startsWith('file:')) return;
    e.preventDefault();
    shell.openExternal(url);
  });

  // Ctrl/Cmd+R reloads, F11 full screen, Ctrl+Shift+I developer tools.
  win.webContents.on('before-input-event', (e, input) => {
    const mod = input.control || input.meta;
    if (input.type !== 'keyDown') return;
    if (mod && input.key.toLowerCase() === 'r') { win.webContents.reloadIgnoringCache(); e.preventDefault(); }
    else if (input.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
    else if (mod && input.shift && input.key.toLowerCase() === 'i') { win.webContents.toggleDevTools(); e.preventDefault(); }
  });

  win.loadURL(appUrl);
  win.on('closed', () => { win = null; });
}

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('activate', () => { if (!win) createWindow(); });
