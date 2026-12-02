// GRAFCET DUO — pont entre la page et la version de bureau (Raspberry Pi : lancement du programme Python)
const { contextBridge, ipcRenderer } = require('electron');
const info = ipcRenderer.sendSync('gd-info');
contextBridge.exposeInMainWorld('gdDesktop', {
  version: info.version,
  platform: info.platform,
  arch: info.arch,
  isPi: info.isPi,
  model: info.model,
  // enregistre le programme Python et le lance (les trames de supervision reviennent ligne par ligne)
  pyRun: (code, title) => ipcRenderer.invoke('gd-py-run', code, title),
  pyStop: () => ipcRenderer.invoke('gd-py-stop'),
  pyAutostart: (on) => ipcRenderer.invoke('gd-py-autostart', on),
  onLine: (cb) => ipcRenderer.on('gd-py-line', (e, l) => cb(l)),
  onExit: (cb) => ipcRenderer.on('gd-py-exit', (e, r) => cb(r)),
});
