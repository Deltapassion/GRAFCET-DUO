// GRAFCET DUO — version de bureau (Windows, macOS, Linux)
// Le logiciel reste le fichier GRAFCET-DUO.html ; Electron l'affiche dans sa propre fenêtre,
// avec la liaison série (Web Serial) pour la supervision Arduino.
const { app, BrowserWindow, Menu, dialog, session, shell, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { spawn, spawnSync } = require('child_process');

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
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false, preload: path.join(__dirname, 'preload.js') },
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
  ses.setPermissionCheckHandler((wc, permission) => permission === 'serial' || permission === 'hid' || permission === 'fullscreen' || permission === 'clipboard-sanitized-write');
  // USB HID : seulement l'automate RX03T (VID 0x0510, PID 0x0005)
  ses.setDevicePermissionHandler((details) => details.deviceType === 'serial' || (details.deviceType === 'hid' && details.device && details.device.vendorId === 0x0510 && details.device.productId === 5));
  ses.on('select-hid-device', async (event, details, callback) => {
    event.preventDefault();
    const rx = (details.deviceList || []).find((d) => d.vendorId === 0x0510 && d.productId === 5);
    if (rx) return callback(rx.deviceId);
    const fr = (app.getLocale() || 'fr').startsWith('fr');
    await dialog.showMessageBox(win, { type: 'info', title: 'RX03T', message: fr ? 'Automate RX03T non détecté. Branchez le câble USB (automate hors tension 24 V), puis réessayez.' : 'RX03T controller not found. Plug in the USB cable (24 V supply off), then try again.' });
    callback('');
  });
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

// ------------------------------------------------------------------ Raspberry Pi : programme Python sur les broches GPIO
function piModel() {
  try { return fs.readFileSync('/proc/device-tree/model', 'utf8').replace(/\0/g, '').trim(); } catch (e) { return ''; }
}
const PI_MODEL = process.platform === 'linux' ? piModel() : '';
const PY_DIR = path.join(os.homedir(), 'GRAFCET-DUO');
const PY_FILE = path.join(PY_DIR, 'programme.py');
let py = null;
function stopPy() { if (py) { try { py.kill('SIGTERM'); } catch (e) { /* déjà arrêté */ } py = null; } }
function setupPython() {
  ipcMain.on('gd-info', (e) => { e.returnValue = { version: app.getVersion(), platform: process.platform, arch: process.arch, isPi: /raspberry pi/i.test(PI_MODEL), model: PI_MODEL }; });
  ipcMain.handle('gd-py-run', async (e, code, title) => {
    try {
      stopPy();
      // un programme lancé au démarrage du Raspberry Pi occupe les broches : on l'arrête d'abord
      try { spawnSync('pkill', ['-f', PY_FILE]); } catch (x) { /* rien à arrêter */ }
      fs.mkdirSync(PY_DIR, { recursive: true });
      fs.writeFileSync(PY_FILE, code, 'utf8');
      const child = spawn('python3', ['-u', PY_FILE], { cwd: PY_DIR });
      py = child;
      let buf = '', err = '';
      child.stdout.on('data', (d) => {
        buf += d.toString();
        let i;
        while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (win && !win.isDestroyed()) win.webContents.send('gd-py-line', l); }
      });
      child.stderr.on('data', (d) => { err = (err + d.toString()).slice(-2000); });
      child.on('error', (x) => { err = x.message; });
      // arrêt imprévu seulement : un arrêt demandé (ou un nouveau lancement) ne prévient pas la page
      child.on('exit', (c, sig) => {
        if (py !== child) return;
        py = null;
        const last = err.trim().split('\n').slice(-1)[0] || '';
        if (win && !win.isDestroyed()) win.webContents.send('gd-py-exit', { code: c, signal: sig, err: last });
      });
      return { ok: true, file: PY_FILE, title };
    } catch (x) { return { ok: false, err: x.message }; }
  });
  ipcMain.handle('gd-py-stop', () => { stopPy(); return true; });
  // démarrage automatique du programme à l'ouverture de la session du Raspberry Pi
  ipcMain.handle('gd-py-autostart', (e, on) => {
    const dir = path.join(os.homedir(), '.config', 'autostart'), f = path.join(dir, 'grafcet-duo-programme.desktop');
    try {
      if (on) { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(f, '[Desktop Entry]\nType=Application\nName=Programme GRAFCET DUO\nExec=python3 ' + PY_FILE + '\nX-GNOME-Autostart-enabled=true\n'); }
      else if (fs.existsSync(f)) fs.unlinkSync(f);
      return { ok: true, file: f };
    } catch (x) { return { ok: false, err: x.message }; }
  });
  app.on('before-quit', stopPy);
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
    setupPython();
    setupMenu();
    createWindow();
    app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
  });
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
}
