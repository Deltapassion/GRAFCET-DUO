// GRAFCET DUO — version de bureau (Windows, macOS, Linux)
// Le logiciel reste le fichier GRAFCET-DUO.html ; Electron l'affiche dans sa propre fenêtre,
// avec la liaison série (Web Serial) pour la supervision Arduino.
const { app, BrowserWindow, Menu, dialog, session, shell } = require('electron');
const path = require('path');

const T = {
  fr: { title: 'Choisir la carte Arduino', msg: 'Plusieurs ports série sont disponibles :', none: 'Aucune carte Arduino détectée. Branchez-la en USB puis réessayez.', cancel: 'Annuler' },
  en: { title: 'Choose the Arduino board', msg: 'Several serial ports are available:', none: 'No Arduino board found. Plug it in over USB and try again.', cancel: 'Cancel' },
};
const tr = () => T[(app.getLocale() || 'fr').slice(0, 2)] || T.en;

let win = null;

function createWindow() {
  win = new BrowserWindow({
    width: 1500, height: 920, minWidth: 1000, minHeight: 640,
    title: 'GRAFCET DUO',
    icon: path.join(__dirname, 'icon.png'),
    backgroundColor: '#ffffff',
    show: false,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false },
  });
  win.once('ready-to-show', () => win.show());

  // la langue du système sert au premier lancement ; ensuite le choix fait dans le logiciel est mémorisé
  win.loadFile(path.join(__dirname, 'app', 'GRAFCET-DUO.html'));

  // liens externes (site, ko-fi, YouTube…) : navigateur habituel
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:|^mailto:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (/^https?:|^mailto:/.test(url)) { e.preventDefault(); shell.openExternal(url); }
  });
}

function setupSerial() {
  const ses = session.defaultSession;
  ses.setPermissionCheckHandler((wc, permission) => permission === 'serial' || permission === 'fullscreen' || permission === 'clipboard-sanitized-write');
  ses.setDevicePermissionHandler((details) => details.deviceType === 'serial');
  ses.on('select-serial-port', async (event, portList, wc, callback) => {
    event.preventDefault();
    const t = tr();
    if (!portList.length) { await dialog.showMessageBox(win, { type: 'info', title: t.title, message: t.none }); return callback(''); }
    if (portList.length === 1) return callback(portList[0].portId);
    const names = portList.map((p) => (p.displayName ? p.displayName + ' — ' : '') + p.portName);
    const r = await dialog.showMessageBox(win, { type: 'question', title: t.title, message: t.msg, buttons: [...names, t.cancel], cancelId: names.length, noLink: true });
    callback(r.response < names.length ? portList[r.response].portId : '');
  });
}

function setupMenu() {
  if (process.platform !== 'darwin') { Menu.setApplicationMenu(null); return; }
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { role: 'appMenu' }, { role: 'editMenu' },
    { label: 'Affichage', submenu: [{ role: 'reload' }, { role: 'togglefullscreen' }, { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }] },
    { role: 'windowMenu' },
  ]));
}

// une seule fenêtre : un second lancement ramène la fenêtre existante
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    setupSerial();
    setupMenu();
    createWindow();
    app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
  });
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
}
