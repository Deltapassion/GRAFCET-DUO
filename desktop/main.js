// GRAFCET DUO — version de bureau (Windows, macOS, Linux)
// Le logiciel reste le fichier GRAFCET-DUO.html ; Electron l'affiche dans sa propre fenêtre,
// avec la liaison série (Web Serial) pour la supervision Arduino.
const { app, BrowserWindow, Menu, dialog, session, shell, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { spawn, spawnSync } = require('child_process');
const net = require('net');
const { pathToFileURL, fileURLToPath } = require('url');
const trustedURL = pathToFileURL(path.join(__dirname,'app','GRAFCET-DUO.html')).href;
// Chromium can report the local origin as file:// or file:/// (not the document URL).
function trustedDocument(url) {
  try {
    const u = new URL(url); if (u.protocol !== 'file:' || u.search) return false;
    const norm = p => process.platform === 'win32' ? path.normalize(p).toLowerCase() : path.normalize(p);
    return norm(fileURLToPath(u)) === norm(fileURLToPath(trustedURL));
  } catch { return false; }
}
const fileOrigin = u => u === 'file://' || u === 'file:///';
const ownWindow = wc => !!(win && !win.isDestroyed() && wc === win.webContents && trustedDocument(wc.getURL()));
const trusted = e => !!(ownWindow(e.sender) && e.senderFrame && trustedDocument(e.senderFrame.url));
function allowedPermission(wc, permission, origin, details = {}) {
  const OK = ['serial', 'hid', 'fullscreen', 'clipboard-sanitized-write', 'local-network', 'loopback-network', 'local-network-access'];
  if (!ownWindow(wc) || !OK.includes(permission) || details.isMainFrame === false) return false;
  const origins = [origin, details.securityOrigin, details.requestingUrl].filter(Boolean);
  return origins.every(u => fileOrigin(u) || trustedDocument(u));
}
const v4 = ip => net.isIPv4(ip) ? ip.split('.').reduce((n,x)=>((n<<8)|Number(x))>>>0,0) : null;
function localIP(ip){
  const a=v4(ip); if(a===null || a===0 || a===0xffffffff || (a>>>24)===127 || (a>>>28)>=14)return false;
  return Object.values(os.networkInterfaces()).flat().some(n=>{
    if(!n||n.internal||n.family!=='IPv4')return false;
    const b=v4(n.address),m=v4(n.netmask);if(b===null||m===null||m===0)return false;
    return (a&m)===(b&m)&&a!==b&&a!==((b&m)>>>0)&&a!==((b|~m)>>>0);
  });
}
const portOK = p => Number.isInteger(p)&&p>=1&&p<=65535;
const bounded = (n,def,max) => Number.isFinite(n)?Math.max(100,Math.min(max,n)):def;
function handle(channel, fn){ipcMain.handle(channel,(e,...args)=>{if(!trusted(e))throw Error('IPC denied');return fn(e,...args);});}


const T = {
  fr: { title: 'Choisir le port COM / USB', msg: 'Sélectionnez le port série de votre carte ou automate :', none: 'Aucun port série détecté. Vérifiez le câble USB de données et les ports COM dans le Gestionnaire de périphériques Windows, puis réessayez.', cancel: 'Annuler' },
  en: { title: 'Choose the COM / USB port', msg: 'Select the serial port of your board or controller:', none: 'No serial port found. Check the USB data cable and device driver, then try again.', cancel: 'Cancel' },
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
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: true, preload: path.join(__dirname, 'preload.js') },
  });
  win.once('ready-to-show', () => win.show());

  // la langue du système sert au premier lancement ; ensuite le choix fait dans le logiciel est mémorisé
  win.loadFile(path.join(__dirname, 'app', 'GRAFCET-DUO.html'));

  // liens externes (site, ko-fi, YouTube…) : navigateur habituel
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:|^mailto:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-attach-webview', e=>e.preventDefault());
  win.webContents.on('context-menu', (e, params) => spellMenu(params));
  win.webContents.on('will-navigate', (e, url) => {
    e.preventDefault(); if (/^https?:|^mailto:/.test(url)) shell.openExternal(url);
  });
}

function setupSerial() {
  const ses = session.defaultSession;
  // réseau local (cartes ESP32 en Wi-Fi / Ethernet) : autorisé sans question
  ses.setPermissionCheckHandler((wc, permission, origin, details) => allowedPermission(wc, permission, origin, details));
  ses.setPermissionRequestHandler((wc, permission, cb, details) => cb(allowedPermission(wc, permission, undefined, details)));
  // The trusted application is the only permitted local document. Keep HID limited to RX03T.
  ses.setDevicePermissionHandler(details => !!(win && ownWindow(win.webContents) && (fileOrigin(details.origin) || trustedDocument(details.origin)) && (details.deviceType === 'serial' || (details.deviceType === 'hid' && details.device && details.device.vendorId === 0x0510 && details.device.productId === 5))));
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
    if (!ownWindow(wc)) return callback('');
    const t = tr();
    let chosen = '';
    try {
      if (!portList.length) await dialog.showMessageBox(win, { type: 'info', title: t.title, message: t.none });
      else {
        const names = portList.map(p => [p.portName, p.displayName].filter(Boolean).join(' — ') || p.portId);
        // Always show the chooser, even for one port. Cancel is the safe default.
        const r = await dialog.showMessageBox(win, { type: 'question', title: t.title, message: t.msg, buttons: [...names, t.cancel], defaultId: names.length, cancelId: names.length, noLink: true });
        if (ownWindow(wc) && r.response >= 0 && r.response < names.length) chosen = portList[r.response].portId;
      }
    } catch (e) { console.error('Serial chooser:', e); }
    callback(chosen);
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
  // réseaux de cet ordinateur (IPv4) : pour chercher les cartes GRAFCET DUO
  handle('gd-nets', () => {
    const out = [];
    Object.entries(os.networkInterfaces()).forEach(([name, l]) => (l || []).forEach((a) => { if (a.family === 'IPv4' && !a.internal) out.push({ name, address: a.address, netmask: a.netmask }); }));
    return out;
  });
  // table ARP du système : tous les appareils avec lesquels l'ordinateur a échangé (les essais de connexion la remplissent,
  // même pour les appareils protégés par un pare-feu) → adresse IP + adresse matérielle (MAC)
  handle('gd-arp', () => {
    const out = [], seen = new Set();
    const add = (ip, mac) => { mac = String(mac || '').toLowerCase().replace(/-/g, ':'); if (!/^\d+\.\d+\.\d+\.\d+$/.test(ip) || !/^([0-9a-f]{1,2}:){5}[0-9a-f]{1,2}$/.test(mac) || /^ff:ff:ff|^01:00:5e|^00:00:00/.test(mac) || seen.has(ip)) return; seen.add(ip); out.push({ ip, mac: mac.split(':').map((x) => x.padStart(2, '0')).join(':') }); };
    const run = (cmd, args) => { try { const r = spawnSync(cmd, args, { encoding: 'utf8', timeout: 4000, windowsHide: true }); return r.stdout || ''; } catch (e) { return ''; } };
    let t = run('arp', ['-a']);
    t.split(/\r?\n/).forEach((l) => {
      let m = l.match(/\((\d+\.\d+\.\d+\.\d+)\)\s+at\s+([0-9a-fA-F:]+)/); // macOS / Linux
      if (m) return add(m[1], m[2]);
      m = l.match(/^\s*(\d+\.\d+\.\d+\.\d+)\s+([0-9a-fA-F]{2}(?:-[0-9a-fA-F]{2}){5})/); // Windows
      if (m) add(m[1], m[2]);
    });
    if (!out.length && process.platform === 'linux') run('ip', ['neigh']).split('\n').forEach((l) => { const m = l.match(/^(\d+\.\d+\.\d+\.\d+) .*lladdr ([0-9a-f:]+)/); if (m) add(m[1], m[2]); });
    return out;
  });
  // passerelle(s) par défaut : la box, ou le téléphone qui partage sa connexion
  handle('gd-gw', () => {
    const out = new Set();
    const run = (cmd, args) => { try { const r = spawnSync(cmd, args, { encoding: 'utf8', timeout: 4000, windowsHide: true }); return r.stdout || ''; } catch (e) { return ''; } };
    if (process.platform === 'win32') run('route', ['print', '-4', '0.0.0.0']).split(/\r?\n/).forEach((l) => { const m = l.match(/^\s*0\.0\.0\.0\s+0\.0\.0\.0\s+(\d+\.\d+\.\d+\.\d+)/); if (m) out.add(m[1]); });
    else if (process.platform === 'darwin') { const m = run('route', ['-n', 'get', 'default']).match(/gateway:\s*(\d+\.\d+\.\d+\.\d+)/); if (m) out.add(m[1]); }
    else run('ip', ['route', 'show', 'default']).split('\n').forEach((l) => { const m = l.match(/via (\d+\.\d+\.\d+\.\d+)/); if (m) out.add(m[1]); });
    return [...out];
  });
  // essai d'une adresse : réponse HTTP « GRAFCET DUO » sur le port de supervision, ou appareil présent (connexion refusée)
  handle('gd-probe', (e, ip, port, ms) => new Promise((res) => {
    if(!localIP(ip)||port!==8765)return res({ip,none:true,denied:true});
    const http = require('http');
    let done = false; const end = (r) => { if (!done) { done = true; res(r); } };
    const req = http.get({ host: ip, port, path: '/', timeout: bounded(ms,900,4500) }, (r) => { let t = ''; r.setEncoding('utf8'); r.on('data', (d) => { t += d; if (t.length > 2000) r.destroy(); }); r.on('end', () => end({ ip, gd: /^GRAFCET DUO(?:\r?\n|$)/.test(t), text: t.slice(0, 500) })); r.on('error', () => end({ ip, gd: /^GRAFCET DUO(?:\r?\n|$)/.test(t), text: t.slice(0, 500) })); });
    req.on('timeout', () => { req.destroy(); end({ ip, none: true }); });
    req.on('error', (x) => end(x.code === 'ECONNREFUSED' || x.code === 'ECONNRESET' ? { ip, host: true } : { ip, none: true }));
  }));
  // liaison réseau avec la carte (WebSocket) ouverte par l'application : aucune restriction de la page sur le réseau local
  const wsMap = new Map(); let wsN = 0;
  handle('gd-ws-open', (e, url) => {
    if (typeof WebSocket === 'undefined') return { error: 'NOWS' };
    let u;try{u=new URL(url);}catch{return {error:'URL'};}
    if(u.protocol!=='ws:'||!localIP(u.hostname)||u.port!=='8765'||u.username||u.password||u.pathname!=='/'||u.search||u.hash||wsMap.size>=8)return {error:'NETWORK_DENIED'};
    const id = ++wsN, wc = e.sender, ev = (type, data) => { if (!wc.isDestroyed()) wc.send('gd-ws-ev', id, type, data); };
    let ws;
    try { ws = new WebSocket(url); } catch (x) { return { error: String(x && x.message || x) }; }
    wsMap.set(id, ws);
    ws.onopen = () => ev('open');
    ws.onerror = () => ev('error');
    ws.onclose = () => { wsMap.delete(id); ev('close'); };
    ws.onmessage = (m) => ev('message', typeof m.data === 'string' ? m.data : Buffer.from(m.data).toString('utf8'));
    return { id };
  });
  handle('gd-ws-send', (e, id, d) => { const ws = wsMap.get(id); if (ws && ws.readyState === 1 && typeof d==='string' && Buffer.byteLength(d)<=8192) ws.send(d); });
  handle('gd-ws-close', (e, id) => { const ws = wsMap.get(id); if (ws) { try { ws.close(); } catch (x) { /* rien */ } } });
  // automates du commerce (LOGO! 8…) : client Modbus TCP, une connexion par automate, requêtes l'une après l'autre
  const mbMap = new Map(); let mbN = 0;
  handle('gd-mb-open', (e, ip, port, ms) => new Promise((res) => {
    if(!localIP(ip)||!portOK(port||502)||mbMap.size>=8)return res({error:'NETWORK_DENIED'});
    const s = net.createConnection({ host: ip, port: port || 502 });
    let done = false; const end = (r) => { if (!done) { done = true; clearTimeout(t); res(r); } };
    const t = setTimeout(() => { s.destroy(); end({ error: 'TIMEOUT' }); }, bounded(ms,3000,6000));
    s.on('connect', () => { const id = ++mbN; mbMap.set(id, { s, tid: 0, wait: null, buf: Buffer.alloc(0) }); s.setNoDelay(true); end({ id }); });
    s.on('error', (x) => { end({ error: x.code || String(x.message || x) }); });
    s.on('data', (d) => {
      const c = [...mbMap.values()].find((v) => v.s === s); if (!c) return;
      c.buf = Buffer.concat([c.buf, d]);
      while (c.buf.length >= 7) {
        const len = c.buf.readUInt16BE(4); if(c.buf.readUInt16BE(2)!==0||len<2||len>254){s.destroy();return;} if (c.buf.length < 6 + len) break;
        const fr = c.buf.subarray(0, 6 + len); c.buf = c.buf.subarray(6 + len);
        if (c.wait && fr.readUInt16BE(0) === c.wait.tid && fr[6]===c.wait.unit) { const w = c.wait; c.wait = null; clearTimeout(w.t); w.ok([...fr.subarray(7)]); }
      }
    });
    s.on('close', () => { for (const [id, c] of mbMap) if (c.s === s) { mbMap.delete(id); if (c.wait) { clearTimeout(c.wait.t); c.wait.ok(null); } } });
  }));
  // pdu : [code fonction, données…] ; réponse : pdu de l'automate, ou { error }
  handle('gd-mb-req', (e, id, unit, pdu, ms) => new Promise((res) => {
    if(!Number.isInteger(unit)||unit<0||unit>255||!Array.isArray(pdu)||pdu.length<1||pdu.length>253||!pdu.every(x=>Number.isInteger(x)&&x>=0&&x<=255))return res({error:'INVALID'});
    const c = mbMap.get(id); if (!c) return res({ error: 'CLOSED' });
    if (c.wait) return res({ error: 'BUSY' });
    c.tid = (c.tid + 1) & 0xffff;
    const h = Buffer.alloc(7); h.writeUInt16BE(c.tid, 0); h.writeUInt16BE(0, 2); h.writeUInt16BE(pdu.length + 1, 4); h.writeUInt8(unit & 0xff, 6);
    c.wait = { tid: c.tid, unit, ok: (p) => res(p ? { pdu: p } : { error: 'CLOSED' }), t: setTimeout(() => { if (c.wait) { c.wait = null; res({ error: 'TIMEOUT' }); } }, bounded(ms,1500,6000)) };
    c.s.write(Buffer.concat([h, Buffer.from(pdu)]));
  }));
  handle('gd-mb-close', (e, id) => { const c = mbMap.get(id); if (c) { mbMap.delete(id); try { c.s.destroy(); } catch (x) { /* rien */ } } });
  handle('gd-py-run', async (e, code, title) => {
    if(!/raspberry pi/i.test(PI_MODEL)||typeof code!=='string'||code.length>524288)return {ok:false,err:'Plateforme ou programme invalide'};
    const confirmation=await dialog.showMessageBox(win,{type:'warning',message:'Exécuter le programme Python local sur le Raspberry Pi ? Mettre les actionneurs en sécurité.',buttons:['Annuler','Exécuter'],defaultId:0,cancelId:0});if(confirmation.response!==1)return {ok:false,err:'Annulé'};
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
  handle('gd-py-stop', () => { stopPy(); return true; });
  // démarrage automatique du programme à l'ouverture de la session du Raspberry Pi
  handle('gd-py-autostart', (e, on) => {
    if(!/raspberry pi/i.test(PI_MODEL)||typeof on!=='boolean')return {ok:false,err:'Plateforme invalide'};
    const dir = path.join(os.homedir(), '.config', 'autostart'), f = path.join(dir, 'grafcet-duo-programme.desktop');
    try {
      if (on) { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(f, '[Desktop Entry]\nType=Application\nName=Programme GRAFCET DUO\nExec=python3 ' + PY_FILE + '\nX-GNOME-Autostart-enabled=true\n'); }
      else if (fs.existsSync(f)) fs.unlinkSync(f);
      return { ok: true, file: f };
    } catch (x) { return { ok: false, err: x.message }; }
  });
  app.on('before-quit', stopPy);
  // correcteur orthographique : langue choisie dans le logiciel (ou désactivé)
  handle('gd-spell', (e, lang, on, ui) => {
    const ses = session.defaultSession;
    if (typeof ui === 'string' && SPELL_T[ui]) spellUi = ui;
    spellOn = !!on; ses.setSpellCheckerEnabled(spellOn);
    const c = spellCodes(String(lang || ''));
    if (spellOn && c.length) ses.setSpellCheckerLanguages(c);
    return { ok: !spellOn || c.length > 0, langs: c, local: !!dictURL, state: c.map((x) => spellState[x] || 'attente') };
  });
  // MicroPython fourni avec le logiciel (dossier app/firmware) : lu sur le disque, sans Internet
  handle('gd-firmware', (e, name) => {
    if (!/^[A-Za-z0-9_.-]+\.bin$/.test(String(name || ''))) return null;
    try { return fs.readFileSync(path.join(__dirname, 'app', 'firmware', name)); } catch (x) { return null; }
  });
}

// ---------------------------------------------------------------- correcteur orthographique
// Dictionnaires Hunspell fournis avec le logiciel (dossier dicts) : servis en local, sans Internet.
const http = require('http');
const DICT_DIR = path.join(__dirname, 'dicts');
const SPELL_CODES = { fr: ['fr', 'fr-FR'], en: ['en-GB', 'en-US'], es: ['es', 'es-ES'], pt: ['pt-PT', 'pt-BR'], de: ['de', 'de-DE'], it: ['it', 'it-IT'], el: ['el', 'el-GR'], ru: ['ru', 'ru-RU'], uk: ['uk', 'uk-UA'], sq: ['sq'] };
const SPELL_T = {
  fr: { add: 'Ajouter « {} » au dictionnaire', none: 'Aucune suggestion', cut: 'Couper', copy: 'Copier', paste: 'Coller', all: 'Tout sélectionner' },
  en: { add: 'Add “{}” to dictionary', none: 'No suggestions', cut: 'Cut', copy: 'Copy', paste: 'Paste', all: 'Select all' },
  es: { add: 'Añadir «{}» al diccionario', none: 'Sin sugerencias', cut: 'Cortar', copy: 'Copiar', paste: 'Pegar', all: 'Seleccionar todo' },
  pt: { add: 'Adicionar «{}» ao dicionário', none: 'Sem sugestões', cut: 'Cortar', copy: 'Copiar', paste: 'Colar', all: 'Selecionar tudo' },
  de: { add: '„{}“ zum Wörterbuch hinzufügen', none: 'Keine Vorschläge', cut: 'Ausschneiden', copy: 'Kopieren', paste: 'Einfügen', all: 'Alles auswählen' },
  it: { add: 'Aggiungi «{}» al dizionario', none: 'Nessun suggerimento', cut: 'Taglia', copy: 'Copia', paste: 'Incolla', all: 'Seleziona tutto' },
  el: { add: 'Προσθήκη «{}» στο λεξικό', none: 'Καμία πρόταση', cut: 'Αποκοπή', copy: 'Αντιγραφή', paste: 'Επικόλληση', all: 'Επιλογή όλων' },
  zh: { add: '将“{}”添加到词典', none: '无建议', cut: '剪切', copy: '复制', paste: '粘贴', all: '全选' },
  ru: { add: 'Добавить «{}» в словарь', none: 'Нет вариантов', cut: 'Вырезать', copy: 'Копировать', paste: 'Вставить', all: 'Выделить всё' },
  uk: { add: 'Додати «{}» до словника', none: 'Немає варіантів', cut: 'Вирізати', copy: 'Копіювати', paste: 'Вставити', all: 'Виділити все' },
  ar: { add: 'إضافة «{}» إلى القاموس', none: 'لا توجد اقتراحات', cut: 'قص', copy: 'نسخ', paste: 'لصق', all: 'تحديد الكل' },
  sq: { add: 'Shto «{}» në fjalor', none: 'Asnjë sugjerim', cut: 'Prit', copy: 'Kopjo', paste: 'Ngjit', all: 'Zgjidh të gjitha' },
};
let spellUi = 'fr', spellOn = true, dictURL = null;
const spellState = {};   // langue → 'ok' (dictionnaire chargé) ou 'erreur'
// Windows : correcteur de Chromium avec les dictionnaires fournis (et non celui de Windows, qui dépend des
// modules de langue installés sur le poste)
if (process.platform === 'win32') app.commandLine.appendSwitch('disable-features', 'WinUseBrowserSpellChecker');
function startDictServer() {
  return new Promise((res) => {
    let files = [];
    try { files = fs.readdirSync(DICT_DIR).filter((f) => /\.bdic$/i.test(f)); } catch (x) { return res(null); }
    const byLower = new Map(files.map((f) => [f.toLowerCase(), f]));
    const srv = http.createServer((req, rsp) => {
      const name = decodeURIComponent(String(req.url || '').split('?')[0].replace(/^\/+/, '')).toLowerCase();
      const f = req.method === 'GET' && byLower.get(name);
      if (!f) { rsp.writeHead(404); return rsp.end(); }
      fs.readFile(path.join(DICT_DIR, f), (err, buf) => { if (err) { rsp.writeHead(500); return rsp.end(); } rsp.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': buf.length }); rsp.end(buf); });
    });
    srv.on('error', () => res(null));
    srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port + '/'));
  });
}
function spellCodes(lang) {
  const ses = session.defaultSession, av = ses.availableSpellCheckerLanguages || [];
  return (SPELL_CODES[lang] || []).filter((c) => av.includes(c)).slice(0, 1);
}
function setupSpell() {
  const ses = session.defaultSession;
  ses.on('spellcheck-dictionary-download-failure', (e, lang) => { spellState[lang] = 'erreur'; console.error('Dictionnaire indisponible :', lang); });
  ses.on('spellcheck-dictionary-initialized', (e, lang) => { spellState[lang] = 'ok'; });
  return startDictServer().then((u) => {
    dictURL = u;
    if (u) ses.setSpellCheckerDictionaryDownloadURL(u);
    const l = (app.getLocale() || 'fr').slice(0, 2), c = spellCodes(SPELL_CODES[l] ? l : 'fr');
    if (c.length) ses.setSpellCheckerLanguages(c);
  });
}
function spellMenu(params) {
  if (!win || !ownWindow(win.webContents)) return;
  const t = SPELL_T[spellUi] || SPELL_T.en, wc = win.webContents, items = [];
  if (params.misspelledWord) {
    (params.dictionarySuggestions || []).slice(0, 6).forEach((s) => items.push({ label: s, click: () => wc.replaceMisspelling(s) }));
    if (!items.length) items.push({ label: t.none, enabled: false });
    items.push({ type: 'separator' }, { label: t.add.replace('{}', params.misspelledWord), click: () => session.defaultSession.addWordToSpellCheckerDictionary(params.misspelledWord) }, { type: 'separator' });
  }
  if (params.isEditable) items.push({ label: t.cut, role: 'cut', enabled: !!params.selectionText }, { label: t.copy, role: 'copy', enabled: !!params.selectionText }, { label: t.paste, role: 'paste' }, { type: 'separator' }, { label: t.all, role: 'selectAll' });
  else if (params.selectionText) items.push({ label: t.copy, role: 'copy' });
  if (items.length) Menu.buildFromTemplate(items).popup({ window: win });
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
  app.whenReady().then(async () => {
    try { await setupSpell(); } catch (x) { console.error(x); }
    setupSerial();
    setupPython();
    setupMenu();
    createWindow();
    app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
  });
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
}
