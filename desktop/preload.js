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
  // fichier MicroPython fourni (Uint8Array, ou null s'il manque)
  firmware: (name) => ipcRenderer.invoke('gd-firmware', name),
  // recherche des cartes sur le réseau local
  nets: () => ipcRenderer.invoke('gd-nets'),
  probe: (ip, port, ms) => ipcRenderer.invoke('gd-probe', ip, port, ms),
  arp: () => ipcRenderer.invoke('gd-arp'),
  gw: () => ipcRenderer.invoke('gd-gw'),
  // liaison réseau avec la carte (WebSocket ouvert par l'application)
  wsOpen: (url) => ipcRenderer.invoke('gd-ws-open', url),
  wsSend: (id, d) => ipcRenderer.invoke('gd-ws-send', id, d),
  wsClose: (id) => ipcRenderer.invoke('gd-ws-close', id),
  onWs: (cb) => ipcRenderer.on('gd-ws-ev', (e, id, type, data) => cb(id, type, data)),
  // automates du commerce : Modbus TCP (LOGO! 8…)
  mbOpen: (ip, port, ms) => ipcRenderer.invoke('gd-mb-open', ip, port, ms),
  mbReq: (id, unit, pdu, ms) => ipcRenderer.invoke('gd-mb-req', id, unit, pdu, ms),
  mbClose: (id) => ipcRenderer.invoke('gd-mb-close', id),
  // correcteur orthographique (langue : fr, en, es… ; ui : langue des menus)
  spell: (lang, on, ui) => ipcRenderer.invoke('gd-spell', lang, on, ui),
  onLine: (cb) => ipcRenderer.on('gd-py-line', (e, l) => cb(l)),
  onExit: (cb) => ipcRenderer.on('gd-py-exit', (e, r) => cb(r)),
});
