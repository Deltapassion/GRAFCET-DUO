/* =====================================================================
   GRAFCET DUO — traduction en Python pour Raspberry Pi (gpiozero) et
   Raspberry Pi Pico (MicroPython), transfert direct vers le Pico par le
   câble USB (REPL brut), lancement direct sur le Raspberry Pi (version
   installée). Jacques Branas, avec Claude.ai — GPL v3
   ===================================================================== */
var PY = (function () {
  'use strict';
  // broches par défaut (numéros GPIO / GP) : ni I2C, ni SPI, ni UART
  const DEF = {
    pi: { IN: [17, 27, 22, 5, 6, 13, 19, 26, 16, 20, 21, 4], OUT: [18, 23, 24, 25, 12, 7, 8, 11] },
    pico: { IN: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13], OUT: [16, 17, 18, 19, 20, 21, 22, 15] },
    // ESP32 DevKit (WROOM-32) : ni broches de démarrage (0, 2, 12, 15), ni 34 à 39 (entrées sans résistance de tirage)
    esp32: { IN: [32, 33, 25, 26, 27, 14, 13, 4], OUT: [23, 22, 21, 19, 18, 5, 17, 16] },
    // ESP32-S3 DevKitC-1 : ni USB (19, 20), ni démarrage (0, 3, 45, 46), ni mémoire PSRAM octale (35 à 37), ni UART0 (43, 44)
    esp32s3: { IN: [4, 5, 6, 7, 15, 16, 17, 18], OUT: [8, 9, 10, 11, 12, 13, 14, 21] },
    // module Waveshare ESP32-S3-ETH-8DI-8RO : entrées DI1 à DI8 (GPIO4 à 11), relais CH1 à CH8 (TCA9554)
    esp8: { IN: ['DI1', 'DI2', 'DI3', 'DI4', 'DI5', 'DI6', 'DI7', 'DI8'], OUT: ['CH1', 'CH2', 'CH3', 'CH4', 'CH5', 'CH6', 'CH7', 'CH8'] },
  };
  const TARGETS = { pi: 'Raspberry Pi (Python, gpiozero)', pico: 'Raspberry Pi Pico (MicroPython)', esp32: 'ESP32 DevKit WROOM-32 (MicroPython)',
    esp32s3: 'ESP32-S3 DevKitC-1 (MicroPython)', esp8: 'Module ESP32-S3 8 entrées / 8 relais, Waveshare ETH-8DI-8RO (MicroPython)' };
  const ESP = ['esp32', 'esp32s3', 'esp8'];
  const isESP = (t) => ESP.includes(t);
  const isMP = (t) => t !== 'pi'; // MicroPython
  const MAPKEY = { pi: 'rpi', pico: 'pico', esp32: 'esp32', esp32s3: 'esp32s3', esp8: 'esp8' };
  // broches utilisables (sorties) et entrées seules
  const VALID = {
    esp32: [4, 5, 13, 14, 16, 17, 18, 19, 21, 22, 23, 25, 26, 27, 32, 33, 34, 35, 36, 39, 2, 12, 15, 0],
    esp32s3: [1, 2, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 21, 38, 39, 40, 41, 42, 47, 48],
  };
  const INONLY = { esp32: [34, 35, 36, 39] };
  // repère écrit dans l'affectation → numéro (ESP32 : D23, GPIO23, VP = 36, VN = 39 ; module : DI3, CH5)
  function norm(v, t) {
    let s = String(v).trim().toUpperCase();
    if (t === 'esp8') { const m = s.match(/^(DI|IN|CH|RELAIS|R|K)?\s*(\d)$/); return m ? ((m[1] === 'DI' || m[1] === 'IN') ? 'DI' : m[1] ? 'CH' : '') + m[2] : s; }
    if (s === 'VP') return '36'; if (s === 'VN') return '39';
    return s.replace(/^(GPIO|GP|IO|D)/, '');
  }
  const id = (n) => n.replace(/\+$/, '_plus').replace(/-$/, '_moins').replace(/[^A-Za-z0-9_]/g, '_');
  const q = (s) => JSON.stringify(String(s));
  function pins(comp, mapping, target) {
    let mp = (mapping && mapping[MAPKEY[target] || 'rpi']) || {};
    // module choisi aussi comme automate (onglet Affectation) : mêmes repères que le schéma de raccordement
    if (mapping && typeof GC !== 'undefined' && GC.ZELIO_MODELS[mapping.zelioModel] && GC.ZELIO_MODELS[mapping.zelioModel].target === target) mp = GC.syncedOverrides(comp, mapping, GC.ZELIO_MODELS[mapping.zelioModel]);
    const d = DEF[target] || DEF.pi, p = {};
    const given = (n) => mp[n] !== undefined && mp[n] !== '';
    // les repères imposés ne sont pas redonnés aux autres variables
    const taken = new Set(comp.inputs.concat(comp.outputs).filter(given).map((n) => { const v = isESP(target) ? norm(mp[n], target) : String(mp[n]).replace(/^(GPIO|GP)/i, ''); return target === 'esp8' && /^\d$/.test(v) ? (comp.inputs.includes(n) ? 'DI' : 'CH') + v : v; }));
    const next = (list) => { while (list.length && taken.has(String(list[0]))) list.shift(); const v = list.shift(); if (v !== undefined) taken.add(String(v)); return v === undefined ? '?' : String(v); };
    const fi = d.IN.slice(), fo = d.OUT.slice();
    const fix = (v, pre) => (target === 'esp8' && /^\d$/.test(v) ? pre + v : v); // module : « 3 » = DI3 en entrée, CH3 en sortie
    comp.inputs.forEach((n) => (p[n] = given(n) ? fix(isESP(target) ? norm(mp[n], target) : String(mp[n]).replace(/^(GPIO|GP)/i, ''), 'DI') : next(fi)));
    comp.outputs.forEach((n) => (p[n] = given(n) ? fix(isESP(target) ? norm(mp[n], target) : String(mp[n]).replace(/^(GPIO|GP)/i, ''), 'CH') : next(fo)));
    return p;
  }
  function check(comp, mapping, target) {
    const p = pins(comp, mapping, target), errs = [], used = {};
    const max = target === 'pico' ? 28 : 27;
    if (target === 'esp8') {
      if (comp.inputs.length > 8) errs.push('Le module a 8 entrées (DI1 à DI8) : le programme en utilise ' + comp.inputs.length + '.');
      if (comp.outputs.length > 8) errs.push('Le module a 8 relais (CH1 à CH8) : le programme en utilise ' + comp.outputs.length + '.');
    }
    comp.inputs.concat(comp.outputs).forEach((n) => {
      const v = p[n], isOut = comp.outputs.includes(n);
      let bad;
      if (target === 'esp8') bad = isOut ? !/^CH[1-8]$/.test(v) : !/^DI[1-8]$/.test(v);
      else if (isESP(target)) bad = !/^\d+$/.test(v) || !VALID[target].includes(+v) || (isOut && (INONLY[target] || []).includes(+v));
      else bad = !/^\d+$/.test(v) || +v > max || (target === 'pico' && +v >= 23 && +v <= 25);
      if (bad) errs.push(n + ' : ' + (target === 'esp8' ? 'repère' : 'broche') + ' « ' + v + ' » invalide pour ' + TARGETS[target] + (target === 'esp8' ? (isOut ? ' (relais CH1 à CH8).' : ' (entrées DI1 à DI8).') : isOut && (INONLY[target] || []).includes(+v) ? ' (34 à 39 = entrées seulement).' : '.'));
      else if (used[v]) errs.push((target === 'esp8' ? 'Le repère ' : 'La broche ') + v + ' est utilisé' + (target === 'esp8' ? '' : 'e') + ' deux fois.');
      used[v] = 1;
    });
    const net = netCfg(mapping, target);
    const ipOK = x => /^(?:\d{1,3}\.){3}\d{1,3}$/.test(x) && x.split('.').every(v=>+v<=255);
    if(net.mode!=='off' && net.ip && (!ipOK(net.mask)||!/^1*0*$/.test(net.mask.split('.').map(v=>(+v).toString(2).padStart(8,'0')).join(''))||!ipOK(net.gw))) errs.push('IP fixe : renseignez un masque valide et une passerelle explicite.');
    if(net.mode!=='off' && net.dns && !ipOK(net.dns))errs.push('Adresse DNS invalide.');
    if(net.mode!=='off' && net.code && !/^\d{4,8}$/.test(net.code))errs.push('Code réseau invalide (4 à 8 chiffres).');
    if (net.mode === 'wifi' && !net.ssid) errs.push('Wi-Fi : indiquez le nom du réseau (SSID) dans les réglages réseau, ou choisissez « USB seulement ».');
    if (net.mode !== 'off' && net.ip && !ipOK(net.ip)) errs.push('Adresse IP fixe « ' + net.ip + ' » invalide (par exemple 192.168.1.50).');
    if (comp.errors && comp.errors.length) errs.push('Le programme contient des erreurs : corrigez-les avant le transfert.');
    // actions d'affichage : les broches de l'écran (SDA, SCL) ou du 7 segments (CLK, DIO) ne doivent pas servir d'entrée / sortie
    if (comp.hasDisp && typeof BLKPY !== 'undefined' && BLKPY.DISP[target]) {
      const d = dispPins(mapping, target), devs = new Set();
      comp.steps.forEach((s) => (s.disp || []).forEach((x) => devs.add(x.dev.replace(/\d$/, ''))));
      const want = [];
      if (devs.has('LCD') || devs.has('OLED')) want.push(+d.sda, +d.scl);
      if (devs.has('SEG')) want.push(+d.clk, +d.dio);
      Object.keys(p).forEach((n) => { if (want.includes(+p[n])) errs.push('La broche ' + (target === 'pico' ? 'GP' : 'GPIO') + p[n] + ' de « ' + n + ' » sert aussi à l\'afficheur : changez l\'affectation de « ' + n + ' ».'); });
    }
    return errs;
  }
  // liaison réseau (ESP32) : supervision et transfert par WebSocket, port 8765
  const NET_PORT = 8765;
  function netCfg(mapping, target) {
    const n = Object.assign({}, (mapping && mapping.net) || {});
    if (!isESP(target)) return { mode: 'off' };
    if (!n.mode) n.mode = target === 'esp8' ? 'eth' : 'off';
    if (n.mode === 'eth' && target !== 'esp8') n.mode = 'off';
    n.ip = (n.ip || '').trim(); n.mask = (n.mask || '255.255.255.0').trim(); n.gw = (n.gw || '').trim();
    // adresse fixe = celle de la passerelle (box ou téléphone) : impossible, la carte prend une adresse automatique
    if (n.ip && n.ip === n.gw) { n.ip = ''; n.gw = ''; }
    n.code = String(n.code || '').trim();
    return n;
  }
  // ------------------------------------------------------------------ liaison réseau (ESP32) : serveur WebSocket non bloquant
  function netCode(L, n, target, title) {
    const P = (x) => L.push(x);
    P('# ---------------------------------------------------------------- liaison réseau GRAFCET DUO');
    P('# Supervision en direct et transfert par le réseau : ws://<adresse IP>:' + NET_PORT + ' (code d\'accès pour le transfert)');
    P('import socket, network, hashlib, binascii, os, machine');
    P('NET_CODE = ' + q(n.code));
    P('NET_LIMIT = 524288; net_auth_t = None; net_auth_fail = 0');
    // réponse HTTP simple (recherche des cartes sur le réseau) : carte, programme, adresse
    P("NET_INFO = " + q('CARTE=' + target) + " + '\\r\\nPROG=' + " + q(String(title || '').replace(/[\r\n]/g, ' ').slice(0, 60)) + " + '\\r\\n'");
    if (n.mode === 'wifi') P('NET_SSID = ' + q(n.ssid || '') + '; NET_PASS = ' + q(n.pass || ''));
    P('nic = None; srv = None; clients = []; net_ip = \'\'; net_t = 0; net_tw = 0; net_tc = 0; net_boot = False');
    P('def net_start():');
    P('    global nic');
    P('    try:');
    if (n.mode === 'eth') {
      P('        from machine import SPI');
      P('        # Ethernet W5500 : SCLK GPIO15, MOSI GPIO13, MISO GPIO14, CS GPIO16, INT GPIO12');
      P('        spi = SPI(1, sck=Pin(15), mosi=Pin(13), miso=Pin(14))');
      P('        nic = network.LAN(spi=spi, phy_type=network.PHY_W5500, phy_addr=0, cs=Pin(16), int=Pin(12))');
      P('        nic.active(True)');
    } else {
      P('        nic = network.WLAN(network.STA_IF)');
      P('        nic.active(True)');
      P('        try:');
      P('            nic.config(reconnects=-1)   # reconnexion automatique (box ou téléphone redémarré)');
      P('        except Exception:');
      P('            pass');
      P('        try:');
      P('            nic.config(pm=nic.PM_NONE)   # pas de mise en veille du Wi-Fi : réponses rapides (recherche, supervision)');
      P('        except Exception:');
      P('            pass');
    }
    if (n.ip) {
      P('        try:');
      P('            nic.ifconfig((' + q(n.ip) + ', ' + q(n.mask || '255.255.255.0') + ', ' + q(n.gw) + ', ' + q(n.dns || n.gw) + '))   # adresse fixe');
      P('        except Exception:');
      P('            pass');
    }
    if (n.mode === 'wifi') P('        net_connecte()   # Wi-Fi');
    P('    except Exception as e:');
    P("        print('GD;NET=ERREUR ' + str(e))");
    P('        nic = None');
    if (n.mode === 'wifi') {
      P('def net_connecte():');
      P('    global net_tc');
      P('    net_tc = maintenant()');
      P('    try:');
      P('        if NET_PASS:');
      P('            nic.connect(NET_SSID, NET_PASS)');
      P('        else:');
      P('            nic.connect(NET_SSID)   # réseau ouvert (sans mot de passe)');
      P('    except Exception as e:');
      P("        print('GD;NET=ERREUR ' + str(e))");
    }
    P('def net_lien():');
    P('    try:');
    P('        return nic.isconnected()');
    P('    except Exception:');
    P('        return True');
    P('# état de la liaison, envoyé sur l\'USB tant que la carte n\'est pas sur le réseau');
    P('def net_etat():');
    P('    try:');
    P('        s = nic.status()');
    P('    except Exception:');
    P("        return 'ATTENTE'");
    P("    for k, t in (('STAT_NO_AP_FOUND', 'INTROUVABLE'), ('STAT_WRONG_PASSWORD', 'MOTDEPASSE'), ('STAT_HANDSHAKE_TIMEOUT', 'MOTDEPASSE'), ('STAT_CONNECTING', 'CONNEXION'), ('STAT_ASSOC_FAIL', 'REFUS'), ('STAT_CONNECT_FAIL', 'REFUS'), ('STAT_BEACON_TIMEOUT', 'PERDU'), ('STAT_IDLE', 'ATTENTE'), ('ETH_DISCONNECTED', 'CABLE'), ('ETH_STARTED', 'CABLE'), ('ETH_STOPPED', 'CABLE'), ('ETH_CONNECTED', 'DHCP')):");
    P('        if s == getattr(network, k, -9999):');
    P('            return t');
    P("    return 'ETAT ' + str(s)");
    P('def net_attente():');
    P('    global net_tw');
    P('    if ecoule(net_tw) < 4000:');
    P('        return');
    P('    net_tw = maintenant(); e = net_etat()');
    P("    print('GD;NET=ATTENTE ' + e" + (n.mode === 'wifi' ? " + ' ' + NET_SSID" : '') + ')');
    if (n.mode === 'wifi') {
      P("    if e not in ('CONNEXION', 'DHCP') and ecoule(net_tc) >= 15000:   # nouvel essai de connexion");
      P('        try:');
      P('            nic.disconnect()');
      P('        except Exception:');
      P('            pass');
      P('        net_connecte()');
    }
    P('def net_adresse():');
    P('    try:');
    P('        return nic.ifconfig()[0]');
    P('    except Exception:');
    P("        return '0.0.0.0'");
    P('def net_details():');
    P('    try:');
    P('        a = nic.ifconfig()');
    P("        r = 'IP=' + a[0] + '\\r\\nMASK=' + a[1] + '\\r\\nGW=' + a[2] + '\\r\\nDNS=' + a[3] + '\\r\\n'");
    P('        try:');
    P("            r += 'MAC=' + binascii.hexlify(nic.config('mac'), ':').decode() + '\\r\\n'");
    P('        except Exception:'); P('            pass');
    P("        return r + 'PORT=8765\\r\\nMODE=" + n.mode + "\\r\\nAUTH=2\\r\\n'");
    P('    except Exception:'); P("        return 'IP=' + net_ip + '\\r\\n'");
    P('def ws_envoi(c, t):');
    P('    d = t.encode(); n = len(d)');
    P('    h = bytes((0x81, n)) if n < 126 else bytes((0x81, 126, n >> 8, n & 255))');
    P('    try:');
    P('        c[0].send(h + d)');
    P('    except OSError:');
    P('        net_ferme(c)');
    P('def net_ferme(c):');
    P('    try:');
    P('        c[0].close()');
    P('    except OSError:');
    P('        pass');
    P('    if c[3]:');
    P('        try:');
    P('            c[3].close()');
    P('        except OSError:');
    P('            pass');
    P('    if c in clients:');
    P('        clients.remove(c)');
    P('def net_trame(t):');
    P('    for c in clients[:]:');
    P('        if c[2]:');
    P('            ws_envoi(c, t)');
    P('def net_message(c, m):');
    P('    global net_boot, net_auth_t, net_auth_fail');
    P("    if m.startswith('DATA '):");
    P('        if c[3]:');
    P('            if c[5] + len(m[5:].encode()) > NET_LIMIT:');
    P("                ws_envoi(c, 'ERR LIMIT'); net_ferme(c); return");
    P('            c[5] += len(m[5:].encode()); c[3].write(m[5:])');
    P("            ws_envoi(c, 'OK DATA')");
    P('        return');
    P("    if m.startswith('GD'):");
    P('        if c[4]:');
    P('            commande(m)   # entrées virtuelles authentifiées');
    P('        return');
    P('    a = m.split()');
    P('    if not a:');
    P('        return');
    P("    if a[0] in ('AUTH', 'BEGIN'):");
    P('        if net_auth_t is not None and ecoule(net_auth_t) < 1000:');
    P("            ws_envoi(c, 'ERR RATE'); return");
    P('        if not NET_CODE or len(a) != 2 or a[1] != NET_CODE:');
    P('            c[4] = False; net_auth_t = maintenant()');
    P("            ws_envoi(c, 'ERR CODE'); return");
    P('        c[4] = True');
    P("        if a[0] == 'AUTH':"); P("            ws_envoi(c, 'OK AUTH'); return");
    P('        if any(x[3] for x in clients):'); P("            ws_envoi(c, 'ERR BUSY'); return");
    P("        c[3] = open('main.new', 'w'); c[5] = 0");
    P("        ws_envoi(c, 'OK BEGIN')");
    P("    elif a[0] == 'END' and c[3]:");
    P('        c[3].close(); c[3] = None');
    P("        if len(a) != 2 or not a[1].isdigit() or os.stat('main.new')[6] != int(a[1]):");
    P("            ws_envoi(c, 'ERR TAILLE')");
    P('            return');
    P('        try:');
    P("            os.remove('main.bak')");
    P('        except OSError:'); P('            pass');
    P("        os.rename('main.py', 'main.bak')");
    P('        try:'); P("            os.rename('main.new', 'main.py')");
    P('        except OSError:'); P("            os.rename('main.bak', 'main.py'); raise");
    P("        ws_envoi(c, 'OK END')");
    P('        net_boot = True   # redémarrage : le nouveau programme se lance');
    P("    elif a[0] == 'HELLO':");
    P("        ws_envoi(c, 'GD;RT=PY;NET=1;IP=' + net_ip)");
    P('def net_lire(c):');
    P('    try:');
    P('        d = c[0].recv(1024)');
    P('    except OSError:');
    P('        return');
    P('    if not d:');
    P('        net_ferme(c)');
    P('        return');
    P('    c[6] = maintenant(); c[1] += d');
    P('    if not c[2]:');
    P("        i = c[1].find(b'\\r\\n\\r\\n')");
    P('        if i < 0:');
    P('            if len(c[1]) > 4096:');
    P('                net_ferme(c)');
    P('            return');
    P("        h = c[1][:i].decode(); c[1] = c[1][i + 4:]; k = ''");
    P("        if not h.startswith('GET / HTTP/'):"); P('            net_ferme(c); return');
    P("        for l in h.split('\\r\\n'):");
    P("            if l.lower().startswith('sec-websocket-key:'):");
    P("                k = l.split(':', 1)[1].strip()");
    P('        try:');
    P('            if not k:');
    P("                c[0].send(b'HTTP/1.1 200 OK\\r\\nContent-Type: text/plain; charset=utf-8\\r\\nAccess-Control-Allow-Origin: *\\r\\nConnection: close\\r\\n\\r\\nGRAFCET DUO\\r\\n' + (NET_INFO + net_details()).encode())");
    P('                net_ferme(c)');
    P('                return');
    P("            r = binascii.b2a_base64(hashlib.sha1((k + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').encode()).digest()).strip()");
    P("            c[0].send(b'HTTP/1.1 101 Switching Protocols\\r\\nUpgrade: websocket\\r\\nConnection: Upgrade\\r\\nSec-WebSocket-Accept: ' + r + b'\\r\\n\\r\\n')");
    P('        except OSError:');
    P('            net_ferme(c)');
    P('            return');
    P('        c[2] = True');
    P("        ws_envoi(c, 'GD;RT=PY;NET=1;IP=' + net_ip)");
    P('    b = c[1]');
    P('    while len(b) >= 2:');
    P('        op = b[0] & 15; n = b[1] & 127; i = 2');
    P('        if n == 126:');
    P('            if len(b) < 4:');
    P('                break');
    P('            n = (b[2] << 8) | b[3]; i = 4');
    P('        elif n == 127:');
    P('            net_ferme(c)');
    P('            return');
    P('        if not (b[1] & 128) or not (b[0] & 128) or n > 4096:');
    P('            net_ferme(c); return');
    P('        if len(b) < i + 4 + n:');
    P('            break');
    P('        m = b[i:i + 4]; d = bytearray(b[i + 4:i + 4 + n]); b = b[i + 4 + n:]');
    P('        for j in range(n):');
    P('            d[j] ^= m[j & 3]');
    P('        if op == 8:');
    P('            net_ferme(c)');
    P('            return');
    P('        if op == 1:');
    P('            try:');
    P('                net_message(c, d.decode())');
    P('            except Exception as e:');
    P("                ws_envoi(c, 'ERR ' + str(e))");
    P('    c[1] = b');
    P('def net_poll():');
    P('    global srv, net_ip, net_t, net_tw');
    P('    if nic is None:');
    P('        return');
    P('    if srv is None:');
    P('        if ecoule(net_t) < 1000:');
    P('            return');
    P('        net_t = maintenant()');
    P('        if not net_lien():');
    P('            net_attente()');
    P('            return');
    P('        a = net_adresse()');
    P("        if a == '0.0.0.0':");
    P('            net_attente()');
    P('            return');
    P('        net_ip = a');
    P('        try:');
    P('            srv = socket.socket(socket.AF_INET, socket.SOCK_STREAM)');
    P('            srv.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)');
    P("            srv.bind(('0.0.0.0', " + NET_PORT + '))');
    P('            srv.listen(2)');
    P('            srv.setblocking(False)');
    P('        except OSError as e:');
    P("            print('GD;NET=ERREUR ' + str(e)); srv = None");
    P('            return');
    P("        print('GD;IP=' + net_ip)");
    P('    try:');
    P('        s, x = srv.accept()');
    P('        s.setblocking(False)');
    P('        if len(clients) >= 3:');
    P('            net_ferme(clients[0])');
    P("        clients.append([s, b'', False, None, False, 0, maintenant()])");
    P('    except OSError:');
    P('        pass');
    P('    for c in clients[:]:');
    P('        if (not c[2] or c[3]) and ecoule(c[6]) > 15000:'); P('            net_ferme(c); continue');
    P('        try:'); P('            net_lire(c)'); P('        except Exception:'); P('            net_ferme(c)');
    P('    if ecoule(net_t) >= 5000:   # rappel de l\'adresse sur l\'USB toutes les 5 s');
    P('        net_t = maintenant()');
    P('        if net_lien():');
    P("            print('GD;IP=' + net_ip)");
    P('        else:');
    P('            net_tw = 0; net_attente()');
    P('    if net_boot:');
    P('        time.sleep_ms(300)');
    P('        machine.reset()');
    P('net_start()');
    P('');
  }
  // empreinte du programme (envoyée dans les trames : H=…)
  function hash(s) { let h = 0x1d0f; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) & 0xffff; return h; }

  // ------------------------------------------------------------------ en-tête commun : entrées / sorties / horloge / trame
  function head(L, comp, mapping, target, title, kind) {
    const p = pins(comp, mapping, target), pico = isMP(target), esp8 = target === 'esp8';
    const PFX = { pi: 'GPIO', pico: 'GP', esp32: 'GPIO', esp32s3: 'GPIO', esp8: '' }[target];
    const gpio = (v) => (esp8 ? 3 + +String(v).slice(2) : v); // DI1 = GPIO4 … DI8 = GPIO11
    L.push('# ' + String(title || kind).replace(/[\r\n]/g, ' ') + ' — programme ' + kind + ' traduit en Python par GRAFCET DUO (Jacques Branas)');
    L.push('# Cible : ' + TARGETS[target] + '. Envoyé par le bouton « Transférer » de GRAFCET DUO.');
    if (esp8) {
      L.push('# Entrées DI1 à DI8 optocouplées (5 à 36 V) ; sorties : relais CH1 à CH8 (contacts NO / COM / NC, 10 A max).');
    } else {
      L.push('# Entrées : bouton ou contact entre la broche et le 0 V (GND), résistance de tirage interne activée.');
      L.push('# Attention : 3,3 V maximum sur les broches. En 24 V, passer par un module à optocoupleurs ou des relais.');
    }
    L.push('import time');
    if (pico) {
      L.push('from machine import Pin' + (esp8 ? ', I2C' : ''));
      L.push('def maintenant(): return time.ticks_ms()');
      L.push('def ecoule(t0): return time.ticks_diff(time.ticks_ms(), t0)');
      L.push('def trame(s):');
      L.push('    print(s)');
      if (netCfg(mapping, target).mode !== 'off') L.push('    net_trame(s)');
    } else {
      L.push('from gpiozero import DigitalInputDevice, DigitalOutputDevice');
      L.push('def maintenant(): return int(time.monotonic() * 1000)');
      L.push('def ecoule(t0): return maintenant() - t0');
      L.push('def trame(s): print(s, flush=True)');
    }
    L.push('');
    L.push('# Entrées et sorties');
    comp.inputs.forEach((n) => {
      const nf = typeof RT !== 'undefined' && RT.isNF(mapping, n);
      const io34 = target === 'esp32' && +p[n] >= 34;
      L.push((pico ? 'in_' + id(n) + ' = Pin(' + gpio(p[n]) + ', Pin.IN' + (io34 ? '' : ', Pin.PULL_UP') + ')' : 'in_' + id(n) + ' = DigitalInputDevice(' + p[n] + ', pull_up=True)') + '   # ' + n + ' → ' + (esp8 ? p[n] + ' (GPIO' + gpio(p[n]) + ')' : PFX + p[n]) + (nf ? ' (contact à ouverture NF)' : '') + (io34 ? ' — sans résistance de tirage interne : en ajouter une de 10 kΩ vers le 3,3 V' : ''));
    });
    if (esp8) {
      L.push('# Relais par le circuit TCA9554 (bus I2C : SDA GPIO42, SCL GPIO41, adresse 0x20)');
      L.push('i2c = I2C(0, sda=Pin(42), scl=Pin(41), freq=100000)');
      L.push('relais = -1');
      L.push('def relais_ecrire(v):');
      L.push('    global relais');
      L.push('    if v != relais:');
      L.push('        try:');
      L.push('            i2c.writeto_mem(0x20, 1, bytes([v]))');
      L.push('            relais = v');
      L.push('        except OSError:');
      L.push('            relais = -1');
      L.push('try:');
      L.push("    i2c.writeto_mem(0x20, 1, b'\\x00')   # relais au repos");
      L.push("    i2c.writeto_mem(0x20, 3, b'\\x00')   # 8 broches du TCA9554 en sorties");
      L.push('except OSError:');
      L.push("    print('GD;ERREUR=I2C relais')");
      L.push('relais_ecrire(0)');
      comp.outputs.forEach((n) => L.push('# ' + n + ' → relais ' + p[n]));
    } else comp.outputs.forEach((n) => L.push((pico ? 'out_' + id(n) + ' = Pin(' + p[n] + ', Pin.OUT, value=0)' : 'out_' + id(n) + ' = DigitalOutputDevice(' + p[n] + ', initial_value=False)') + '   # ' + n + ' → ' + PFX + p[n]));
    L.push('');
    if (pico) forceCode(L, comp.inputs.length);
    L.push('def lire():');
    if (pico) L.push('    commandes()');
    else if (!comp.inputs.length) L.push('    pass');
    comp.inputs.forEach((n, k) => {
      const nf = typeof RT !== 'undefined' && RT.isNF(mapping, n);
      // avec la résistance de tirage, le contact fermé donne 0 V : actionné = niveau bas
      const raw = pico ? '(in_' + id(n) + '.value() == 0)' : 'bool(in_' + id(n) + '.value)';
      L.push('    global v_' + id(n));
      L.push('    v_' + id(n) + ' = ' + (pico ? 'force_v[' + k + '] if force else ' : '') + (nf ? 'not ' : '') + raw + (nf ? '   # NF : ' + n + ' = 1 quand le circuit s\'ouvre' : ''));
    });
    L.push('');
    L.push('def ecrire():');
    if (esp8) L.push('    relais_ecrire(' + (comp.outputs.length ? comp.outputs.map((n) => '(' + (1 << (+p[n].slice(2) - 1)) + ' if v_' + id(n) + ' else 0)').join(' | ') : '0') + ')');
    else {
      if (!comp.outputs.length) L.push('    pass');
      comp.outputs.forEach((n) => L.push(pico ? '    out_' + id(n) + '.value(1 if v_' + id(n) + ' else 0)' : '    out_' + id(n) + '.value = 1 if v_' + id(n) + ' else 0'));
    }
    L.push('');
    if (netCfg(mapping, target).mode !== 'off') netCode(L, netCfg(mapping, target), target, title);
  }
  // forçage des entrées depuis GRAFCET DUO (entrées virtuelles) : commandes reçues par l'USB ou le réseau
  function forceCode(L, N) {
    L.push('# Entrées virtuelles : GRAFCET DUO peut forcer les entrées pour les essais sans câblage.');
    L.push('# Commandes (câble USB ou réseau) : GDF1 / GDF0 marche / arrêt, GDE<rang>=<0 ou 1>, GDK présence.');
    L.push('# Sécurité : sans nouvelle de GRAFCET DUO pendant 3 s, les entrées physiques reprennent la main.');
    L.push('import sys, select');
    L.push('force = False; force_t = 0; force_v = [False] * ' + N + "; _cmd_b = ''");
    L.push('try:');
    L.push('    _cmd_p = select.poll(); _cmd_p.register(sys.stdin, select.POLLIN)');
    L.push('except Exception:');
    L.push('    _cmd_p = None');
    L.push('def commande(m):');
    L.push('    global force, force_t');
    L.push('    m = m.strip()');
    L.push("    if not m.startswith('GD'):");
    L.push('        return');
    L.push('    force_t = maintenant()');
    L.push("    if m == 'GDF1':");
    L.push('        force = True');
    L.push("    elif m == 'GDF0':");
    L.push('        force = False');
    L.push('        for i in range(' + N + '):');
    L.push('            force_v[i] = False');
    L.push("    elif m.startswith('GDE') and '=' in m:");
    L.push("        a, v = m[3:].split('=', 1)");
    L.push('        try:');
    L.push('            i = int(a)');
    L.push('        except ValueError:');
    L.push('            return');
    L.push('        if 0 <= i < ' + N + ':');
    L.push("            force_v[i] = v == '1'");
    L.push('def commandes():');
    L.push('    global _cmd_b, force');
    L.push('    if _cmd_p is not None:');
    L.push('        try:');
    L.push('            while _cmd_p.poll(0):');
    L.push('                ch = sys.stdin.read(1)');
    L.push('                if not ch:');
    L.push('                    break');
    L.push("                if ch in '\\r\\n':");
    L.push("                    commande(_cmd_b); _cmd_b = ''");
    L.push('                else:');
    L.push('                    _cmd_b = (_cmd_b + ch)[-40:]');
    L.push('        except Exception:');
    L.push('            pass');
    L.push('    if force and ecoule(force_t) > 3000:');
    L.push('        force = False');
    L.push('');
  }
  const b = (x) => "('1' if " + x + " else '0')";
  const fpart = (target) => (isMP(target) ? " + ';F=' + ('1' if force else '0')" : '');
  // broches des afficheurs pour le programme GRAFCET (réglées dans l'onglet Blocs / Python, sinon par défaut)
  function dispPins(mapping, target) { return Object.assign({}, (typeof BLKPY !== 'undefined' && BLKPY.DISP[target]) || {}, (mapping && mapping.disp && mapping.disp[target]) || {}); }
  // texte d'une action d'affichage en Python
  function dispExpr(d, comp) {
    const parts = d.items.map((it) => {
      if (it.t === 's') return q(it.v);
      if (GC.isStepName(it.v)) { const s = comp.byNum[+it.v.slice(1)]; return s ? "('1' if X[" + comp.steps.indexOf(s) + "] else '0')" : "'0'"; }
      if (/^C\d+$/i.test(it.v)) return 'str(c_' + id(it.v) + ')';
      return "('1' if v_" + id(it.v) + " else '0')";
    });
    return parts.length ? parts.join(' + ') : "''";
  }

  // ------------------------------------------------------------------ GRAFCET
  function pExpr(a, comp) {
    switch (a.op) {
      case 'const': return a.v ? 'True' : 'False';
      case 'and': return a.a.map((x) => (x.op === 'or' ? '(' + pExpr(x, comp) + ')' : pExpr(x, comp))).join(' and ');
      case 'or': return a.a.map((x) => (x.op === 'and' ? '(' + pExpr(x, comp) + ')' : pExpr(x, comp))).join(' or ');
      case 'not': return 'not ' + (['and', 'or'].includes(a.x.op) ? '(' + pExpr(a.x, comp) + ')' : pExpr(a.x, comp));
      case 'var': {
        if (GC.isStepName(a.name)) { const s = comp.byNum[+a.name.slice(1)]; return s ? 'X[' + comp.steps.indexOf(s) + ']' : 'False'; }
        return 'v_' + id(a.name);
      }
      case 'rise': case 'fall': return '(edgeOK and edge_' + comp.edges.findIndex(e=>e.kind===a.op&&e.name===a.name) + ')';
      case 'timer': { const s = comp.byNum[a.step]; const i = comp.steps.indexOf(s); return i < 0 ? 'False' : '(X[' + i + '] and ecoule(tAct[' + i + ']) >= ' + a.ms + ')'; }
      case 'cmp': return '(c_' + id(a.name) + ' ' + (a.cmp === '=' ? '==' : a.cmp === '<>' ? '!=' : a.cmp) + ' ' + a.val + ')';
    }
    return 'False';
  }
  function genGrafcet(comp, mapping, target, title, H) {
    const L = [], N = comp.steps.length;
    const idx = (sid) => comp.steps.findIndex((s) => s.id === sid);
    head(L, comp, mapping, target, title, 'GRAFCET');
    const vars = comp.inputs.concat(comp.outputs, comp.internals);
    L.push('# Variables (valeur et valeur au cycle précédent pour les fronts)');
    vars.forEach((n) => L.push('v_' + id(n) + ' = False; p_' + id(n) + ' = False'));
    const stored = new Set();
    comp.steps.forEach((s) => s.acts.forEach((a) => { if (a.type === 'set' || a.type === 'reset') stored.add(a.name); }));
    stored.forEach((n) => L.push('m_' + id(n) + ' = False   # action mémorisée'));
    comp.counters.forEach((n) => L.push('c_' + id(n) + ' = 0'));
    L.push('X = [False] * ' + N + '; XP = [False] * ' + N + '; tAct = [0] * ' + N);
    if (comp.hasDisp) {
      L.push('');
      L.push('# Afficheurs (actions LCD1, LCD2, OLED1 à 8, SEG, MSG)');
      if (isMP(target) && typeof BLKPY !== 'undefined') L.push(BLKPY.drivers(target, dispPins(mapping, target)));
      else { L.push('def _lcd_out(l): print(l[0]); print(l[1])'); L.push("def _oled_out(l): print('|'.join(l))"); L.push('def _seg_out(t): print(t)'); }
      L.push("_lcdl = [' ' * 16, ' ' * 16]; _oledl = [''] * 8; _segt = [None]");
      L.push('def _aff(k, t):');
      L.push("    if k == 'SEG':");
      L.push('        if t != _segt[0]:');
      L.push('            _segt[0] = t; _seg_out(t)');
      L.push("    elif k.startswith('LCD'):");
      L.push("        i = int(k[3]) - 1; v = (t + ' ' * 16)[:16]");
      L.push('        if v != _lcdl[i]:');
      L.push('            _lcdl[i] = v; _lcd_out(_lcdl)');
      L.push('    else:');
      L.push('        i = int(k[4]) - 1; v = t[:16]');
      L.push('        if v != _oledl[i]:');
      L.push('            _oledl[i] = v; _oled_out(_oledl)');
    }
    const logical=comp.outputs.concat(comp.internals);
    const calc=(ind)=>{
      logical.forEach(n=>L.push(ind+'v_'+id(n)+' = '+(stored.has(n)?'m_'+id(n):'False')));
      logical.forEach(n=>{const terms=[];comp.steps.forEach((s,i)=>s.acts.forEach(a=>{if(a.name===n&&a.type==='cont')terms.push('X['+i+']');if(a.name===n&&a.type==='cond')terms.push('(X['+i+'] and ('+pExpr(a.cond,comp)+'))');}));L.push(ind+'next_'+id(n)+' = '+['v_'+id(n),...terms].join(' or '));});
      logical.forEach(n=>L.push(ind+'v_'+id(n)+' = next_'+id(n)));
    };
    const activate=(s,i,ind)=>{L.push(ind+'tAct['+i+'] = maintenant()');s.acts.forEach(a=>{const n=id(a.name),cmd={set:'m_'+n+' = True',reset:'m_'+n+' = False',inc:'c_'+n+' += 1',creset:'c_'+n+' = 0'}[a.type];if(cmd)L.push(ind+cmd);});(s.disp||[]).filter(d=>d.dev==='MSG').forEach(d=>L.push(ind+'print('+dispExpr(d,comp)+')'));};
    L.push('edgeOK = False');comp.edges.forEach((e,i)=>L.push('edge_'+i+' = False'));
    comp.steps.forEach((s,i)=>{if(s.initial)L.push('X['+i+'] = True');});
    comp.steps.forEach((s,i)=>{if(s.initial)activate(s,i,'');});calc('');
    L.push('dernier = maintenant()', 'trame('+q('GD;RT=PY;PROG=OK')+')','while True:','    lire()');
    comp.edges.forEach((e,i)=>{const j=comp.steps.indexOf(comp.byNum[+e.name.slice(1)]),v=GC.isStepName(e.name)?'X['+j+']':'v_'+id(e.name),p=GC.isStepName(e.name)?'XP['+j+']':'p_'+id(e.name);L.push('    edge_'+i+' = '+(e.kind==='rise'?v+' and not '+p:'not '+v+' and '+p));});
    vars.forEach(n=>L.push('    p_'+id(n)+' = v_'+id(n)));
    L.push('    XP = X[:]','    edgeOK = True','    # Recherche de stabilité (100 évolutions maximum)','    for guard in range(100):');
    comp.trans.forEach(t=>L.push('        t'+t.num+' = '+(t.up.length?t.up.map(u=>'X['+idx(u)+']').join(' and ')+' and ('+pExpr(t.ast,comp)+')':'False')));
    L.push('        if not ('+(comp.trans.map(t=>'t'+t.num).join(' or ')||'False')+'):', '            break');
    comp.trans.forEach(t=>{if(t.up.length)L.push('        if t'+t.num+':\n'+t.up.map(u=>'            X['+idx(u)+'] = False').join('\n'));});
    comp.trans.forEach(t=>{if(t.down.length)L.push('        if t'+t.num+':\n'+t.down.map(u=>'            X['+idx(u)+'] = True').join('\n'));});
    comp.steps.forEach((s,i)=>{const inc=comp.trans.filter(t=>t.down.includes(s.id)).map(t=>'t'+t.num);if(inc.length){L.push('        if '+inc.join(' or ')+':');activate(s,i,'            ');}});
    L.push('        edgeOK = False');calc('        ');L.push('    edgeOK = False');calc('    ');
    L.push('    ecrire()');
    if(comp.hasDisp)comp.steps.forEach((s,i)=>(s.disp||[]).filter(d=>d.dev!=='MSG').forEach(d=>L.push('    if X['+i+']: _aff('+q(d.dev)+', '+dispExpr(d,comp)+')')));
    L.push('    # 6) Trame de supervision (toutes les 100 ms)');
    L.push('    if ecoule(dernier) >= 100:');
    L.push('        dernier = maintenant()');
    L.push("        trame('G;X=' + ''.join('1' if x else '0' for x in X)");
    L.push("              + ';I=' + " + (comp.inputs.length ? comp.inputs.map((n) => b('v_' + id(n))).join(' + ') : "''"));
    L.push("              + ';V=' + " + (comp.outputs.length + comp.internals.length ? comp.outputs.concat(comp.internals).map((n) => b('v_' + id(n))).join(' + ') : "''"));
    L.push("              + ';C=' + " + (comp.counters.length ? "','.join(str(c) for c in (" + comp.counters.map((n) => 'c_' + id(n)).join(', ') + ',))' : "''"));
    L.push("              + ';E=' + ','.join(str(ecoule(tAct[i]) if X[i] else 0) for i in range(" + N + '))');
    L.push("              + ';T='" + fpart(target) + " + ';H=" + H + "')");
    if (netCfg(mapping, target).mode !== 'off') L.push('    net_poll()');
    L.push(isMP(target) ? '    time.sleep_ms(1)' : '    time.sleep(0.001)');
    return L.join('\n');
  }

  // ------------------------------------------------------------------ ladder
  function genLadder(comp, mapping, target, title, H) {
    const L = [], ld = comp.ld, prog = LD.program(comp);
    const P = (n) => (ld.C[n] ? +ld.C[n].preset || 0 : 0);
    const leaf = (e) => {
      let s;
      if (comp.ldTimers.includes(e.n)) s = 'tq_' + id(e.n);
      else if (comp.counters.includes(e.n)) s = '(c_' + id(e.n) + ' >= ' + P(e.n) + ')';
      else s = 'v_' + id(e.n);
      return e.neg ? 'not ' + s : s;
    };
    const pr = (e) => {
      switch (e.k) {
        case '1': return 'True'; case '0': return 'False'; case 'v': return leaf(e);
        case 'and': return e.a.map((x) => (x.k === 'or' ? '(' + pr(x) + ')' : pr(x))).join(' and ');
        case 'or': return e.a.map((x) => (x.k === 'and' ? '(' + pr(x) + ')' : pr(x))).join(' or ');
      }
      return 'False';
    };
    head(L, comp, mapping, target, title, 'ladder');
    comp.inputs.concat(comp.outputs, comp.internals).forEach((n) => L.push('v_' + id(n) + ' = False'));
    comp.ldTimers.forEach((n) => { const d = ld.T[n] || {}; L.push('tq_' + id(n) + ' = False; tc_' + id(n) + ' = False; tt_' + id(n) + ' = 0; te_' + id(n) + ' = 0   # tempo ' + n + ' type ' + (d.type || 'A') + ', ' + (+d.ms || 0) + ' ms'); });
    comp.counters.forEach((n) => L.push('c_' + id(n) + ' = 0   # compteur ' + n + ', présélection ' + P(n)));
    prog.forEach((g) => g.coils.forEach((c) => L.push('P' + (c.row + 1) + ' = False; PP' + (c.row + 1) + ' = False')));
    L.push('');
    L.push('dernier = maintenant()');
    L.push('trame(' + q('GD;RT=PY;PROG=OK') + ')');
    L.push('while True:');
    L.push('    lire()');
    if (!prog.length) L.push('    pass');
    prog.forEach((g) => {
      L.push('    # ' + (g.b > g.a ? 'lignes ' : 'ligne ') + String(g.a + 1).padStart(3, '0') + (g.b > g.a ? ' à ' + String(g.b + 1).padStart(3, '0') : '') + (g.coils.some((c) => c.com) ? ' : ' + g.coils.map((c) => c.com).filter(Boolean).join(' / ') : ''));
      g.coils.forEach((c) => L.push('    P' + (c.row + 1) + ' = ' + pr(c.p)));
      g.coils.forEach((c) => {
        const n = id(c.coil.n), p = 'P' + (c.row + 1), pp = 'PP' + (c.row + 1);
        const d = ld.T[c.coil.n] || {}, ms = Math.max(0, Math.round(+d.ms || 0));
        const I = (s) => '    ' + s;
        const t = {
          '[': [I('v_' + n + ' = ' + p)], ']': [I('v_' + n + ' = not ' + p)],
          S: [I('if ' + p + ': v_' + n + ' = True')], R: [I('if ' + p + ': v_' + n + ' = False')],
          '↑': [I('if ' + p + ' and not ' + pp + ': v_' + n + ' = not v_' + n)],
          CC: [I('if ' + p + ' and not ' + pp + ': c_' + n + ' += 1')], RC: [I('if ' + p + ': c_' + n + ' = 0')],
          RT: [I('if ' + p + ':'), I('    tq_' + n + ' = False; tt_' + n + ' = maintenant(); te_' + n + ' = 0')],
          TT: ({
            A: [I('if ' + p + ':'), I('    if not tc_' + n + ': tt_' + n + ' = maintenant()'), I('    te_' + n + ' = min(' + ms + ', ecoule(tt_' + n + '))'), I('    tq_' + n + ' = te_' + n + ' >= ' + ms), I('else:'), I('    tq_' + n + ' = False; te_' + n + ' = 0')],
            C: [I('if ' + p + ':'), I('    tq_' + n + ' = True; te_' + n + ' = 0'), I('else:'), I('    if tc_' + n + ': tt_' + n + ' = maintenant()'), I('    if tq_' + n + ':'), I('        te_' + n + ' = ecoule(tt_' + n + ')'), I('        if te_' + n + ' >= ' + ms + ': tq_' + n + ' = False')],
            B: [I('if ' + p + ' and not tc_' + n + ':'), I('    tq_' + n + ' = True; tt_' + n + ' = maintenant()'), I('if tq_' + n + ':'), I('    te_' + n + ' = ecoule(tt_' + n + ')'), I('    if te_' + n + ' >= ' + ms + ': tq_' + n + ' = False')],
            L: [I('if ' + p + ':'), I('    if not tc_' + n + ':'), I('        tq_' + n + ' = True; tt_' + n + ' = maintenant()'), I('    elif ' + ms + ' and ecoule(tt_' + n + ') >= ' + ms + ':'), I('        tq_' + n + ' = not tq_' + n + '; tt_' + n + ' = maintenant()'), I('    te_' + n + ' = ecoule(tt_' + n + ')'), I('else:'), I('    tq_' + n + ' = False; te_' + n + ' = 0')],
          })[d.type || 'A'].concat([I('tc_' + n + ' = ' + p)]),
        }[c.coil.t] || [];
        t[0] += '   # ' + c.coil.t + ' ' + c.coil.n;
        L.push(...t);
        L.push('    ' + pp + ' = ' + p);
      });
    });
    L.push('    ecrire()');
    L.push('    if ecoule(dernier) >= 100:');
    L.push('        dernier = maintenant()');
    L.push("        trame('G;X=;I=' + " + (comp.inputs.length ? comp.inputs.map((n) => b('v_' + id(n))).join(' + ') : "''"));
    L.push("              + ';V=' + " + (comp.outputs.length + comp.internals.length ? comp.outputs.concat(comp.internals).map((n) => b('v_' + id(n))).join(' + ') : "''"));
    L.push("              + ';C=' + " + (comp.counters.length ? "','.join(str(c) for c in (" + comp.counters.map((n) => 'c_' + id(n)).join(', ') + ',))' : "''"));
    L.push("              + ';E=' + " + (comp.ldTimers.length ? "','.join(str(e) for e in (" + comp.ldTimers.map((n) => 'te_' + id(n)).join(', ') + ',))' : "''"));
    L.push("              + ';T=' + " + (comp.ldTimers.length ? comp.ldTimers.map((n) => b('tq_' + id(n))).join(' + ') : "''") + fpart(target) + " + ';H=" + H + "')");
    if (netCfg(mapping, target).mode !== 'off') L.push('    net_poll()');
    L.push(isMP(target) ? '    time.sleep_ms(1)' : '    time.sleep(0.001)');
    return L.join('\n');
  }
  // programme complet ; l'empreinte H est calculée sur le texte sans elle
  function generate(comp, mapping, target, title) {
    const g = comp.lang === 'ladder' ? genLadder : genGrafcet;
    const h = hash(g(comp, mapping || {}, target, title, 0));
    return { code: g(comp, mapping || {}, target, title, h), hash: h };
  }

  // ------------------------------------------------------------------ transfert vers le Pico (REPL brut MicroPython)
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const enc = (s) => new TextEncoder().encode(s);
  // délai maximal pour une opération sur le port (certains pilotes Windows bloquent l'écriture indéfiniment)
  const within = (p, ms, tag) => Promise.race([p, new Promise((res, rej) => setTimeout(() => rej(new Error(tag)), ms))]);
  // io = { write(Uint8Array), readUntil(text, timeoutMs) → texte lu ou null, drain() }
  // files : autres fichiers à écrire avant main.py (ex. { 'gd.py': texte } pour les programmes par blocs)
  async function picoUpload(io, code, progress, files, expect) {
    progress = progress || (() => {});
    progress(0, 'Arrêt du programme en cours…');
    // plusieurs essais : à l'ouverture du port, certaines cartes ESP32 redémarrent (circuit DTR / RTS)
    // et ne reçoivent pas les premiers caractères pendant leur démarrage
    let repl = null;
    for (let k = 0; k < 3 && repl == null; k++) {
      if (k) progress(0, 'Recherche de MicroPython dans la carte… (essai ' + (k + 1) + ' / 3)');
      try {
        await io.write(enc('\r\x03\x03')); await sleep(150); await io.write(enc('\x03')); await sleep(150); await io.drain();
        await io.write(enc('\r\x01'));
      } catch (er) {
        // écriture bloquée : la carte ne lit pas ce port (pas de MicroPython, carte en attente, pilote…)
        const e = new Error('REPL'); e.seen = io.seen ? io.seen() : ''; e.blocked = true; e.noMpy = true; throw e;
      }
      repl = await io.readUntil('raw REPL; CTRL-B to exit\r\n>', k ? 1200 : 1800);
    }
    if (repl == null) { const e = new Error('REPL'); e.seen = io.seen ? io.seen() : ''; e.noMpy = true; throw e; } // noMpy : pas de MicroPython détecté (≠ coupure en cours de transfert)
    const exec = async (src) => {
      const d = enc(src);
      for (let i = 0; i < d.length; i += 256) { await io.write(d.slice(i, i + 256)); await sleep(10); }
      await io.write(enc('\x04'));
      const ok = await io.readUntil('OK', 3000); if (ok == null) throw new Error('REPL');
      const out = await io.readUntil('\x04', 10000); const err = await io.readUntil('\x04', 3000);
      if (out == null || err == null) throw new Error('REPL');
      if (err.replace('\x04', '').trim()) throw new Error('PY ' + err.replace('\x04', '').trim().split('\n').slice(-1)[0]);
      await io.readUntil('>', 2000);
      return out;
    };
    // sécurité : sorties et relais du programme interrompu mis au repos
    // (programme par blocs : la supervision par minuterie de gd.py est arrêtée d'abord, sinon ses trames se mêlent aux réponses)
    try { await exec("try:\n import sys\n m=sys.modules.get('gd')\n if m:\n  m._tim.deinit()\n  m._arret()\nexcept Exception:\n pass"); } catch (e) { /* rien */ }
    try { await exec("try:\n for k,v in globals().items():\n  if k.startswith('out_'): v.value(0)\n relais_ecrire(0)\nexcept Exception:\n pass"); } catch (e) { /* rien */ }
    // carte branchée = carte choisie ? (un programme pour une autre carte s'arrête sur une broche absente)
    if (expect) {
      let mach = '';
      try { mach = String(await exec("import os;print(os.uname().machine)")).replace(/\x04/g, '').trim(); } catch (e) { mach = ''; }
      const s3 = /S3/i.test(mach), e32 = /ESP32/i.test(mach), rp = /RP2|Pico/i.test(mach);
      const ok = !mach || (expect === 'esp32' ? e32 && !s3 : expect === 'esp32s3' || expect === 'esp8' ? s3 : expect === 'pico' ? rp : true);
      if (!ok) throw new Error('BOARD ' + mach);
    }
    const all = Object.assign({}, files || {}, { 'main.py': code }), names = Object.keys(all);
    const CH = 400, total = names.reduce((a, k) => a + (Math.ceil(all[k].length / CH) || 1), 0);
    let done = 0;
    for (const name of names) {
      const txt = all[name];
      await exec("f=open('" + name + "','w')");
      const n = Math.ceil(txt.length / CH) || 1;
      for (let i = 0; i < n; i++) {
        await exec('f.write(' + JSON.stringify(txt.slice(i * CH, (i + 1) * CH)) + ')');
        progress(++done / (total + 1), (name === 'main.py' ? 'Écriture de main.py ' : 'Écriture de la bibliothèque ' + name + ' ') + (i + 1) + ' / ' + n);
      }
      await exec('f.close()');
      // vérification : taille du fichier écrit
      const sz = await exec("import os;print(os.stat('" + name + "')[6])");
      if (+String(sz).replace(/\D/g, '') !== enc(txt).length) throw new Error('VERIFY');
    }
    await io.write(enc('\x02')); await sleep(100);
    await io.write(enc('\x04')); // redémarrage logiciel : main.py se lance
    progress(1, 'Transfert terminé');
  }
  // ------------------------------------------------------------------ port série partagé (GRAFCET, blocs, transferts)
  // chaque partie qui garde un port ouvert indique comment le libérer : un autre mode peut alors le reprendre
  // sans débrancher le câble (un lecteur non libéré laisse le port « occupé »)
  const HOLD = new Map();
  function portHold(port, release) { if (port) HOLD.set(port, release); }
  function portDrop(port) { HOLD.delete(port); }
  async function portClose(port, reader) {
    if (reader) { try { await within(reader.cancel(), 1500, 'CANCEL'); } catch (e) { /* rien */ } try { reader.releaseLock(); } catch (e) { /* rien */ } }
    for (let k = 0; k < 15; k++) {
      if (!port.readable && !port.writable) break;
      try { await within(port.close(), 1500, 'CLOSE'); break; } catch (e) { await sleep(100); }
    }
    HOLD.delete(port);
  }
  async function portOpen(port, opts) {
    try { await port.open(opts); return; } catch (e) {
      if (!/already open|InvalidState/i.test(String(e && (e.name + ' ' + e.message)))) throw e;
    }
    // déjà ouvert par une autre partie de GRAFCET DUO : on le lui reprend
    const rel = HOLD.get(port); HOLD.delete(port);
    if (rel) { try { await within(Promise.resolve(rel()), 4000, 'RELEASE'); } catch (e) { /* rien */ } }
    for (let k = 0; k < 20 && (port.readable || port.writable); k++) { try { await port.close(); } catch (e) { await sleep(150); } }
    await port.open(opts);
  }
  function webIO(port) {
    let reader = null, buf = '', all = '';
    const dec = new TextDecoder();
    const pump = async () => {
      reader = port.readable.getReader();
      try { for (;;) { const { value, done } = await reader.read(); if (done) break; if (value) { const t = dec.decode(value, { stream: true }); buf += t; all = (all + t).slice(-1500); } } } catch (e) { /* fermé */ } finally { try { reader.releaseLock(); } catch (e) { /* rien */ } }
    };
    const writer = port.writable.getWriter();
    let stuck = false;
    const io = {
      pumping: pump(),
      async write(d) { try { await within(writer.write(d), 3000, 'WRITE'); } catch (e) { stuck = true; throw e; } },
      async readUntil(t, to) { const t0 = Date.now(); for (;;) { const i = buf.indexOf(t); if (i >= 0) { const r = buf.slice(0, i + t.length); buf = buf.slice(i + t.length); return r; } if (Date.now() - t0 > to) return null; await sleep(5); } },
      async drain() { await sleep(30); buf = ''; },
      seen() { return all; },
      async close() {
        // écriture restée bloquée : on l'abandonne, sinon le port ne peut pas être fermé
        if (stuck) { try { await within(writer.abort(), 1500, 'ABORT'); } catch (e) { /* rien */ } }
        try { writer.releaseLock(); } catch (e) { /* rien */ }
        try { await within(reader.cancel(), 1500, 'CANCEL'); } catch (e) { /* rien */ }
        try { await within(io.pumping, 1500, 'PUMP'); } catch (e) { /* rien */ }
      },
    };
    return io;
  }
  async function transferPico(port, code, progress, esp, files, expect) {
    try { await portOpen(port, { baudRate: 115200 }); } catch (e) { throw new Error('OPEN ' + e.message); }
    // ESP32 : DTR et RTS au même niveau (ni redémarrage, ni mode téléchargement), puis temps de démarrage
    if (esp) { try { await port.setSignals({ dataTerminalReady: true, requestToSend: true }); } catch (e) { /* rien */ } await sleep(600); }
    const io = webIO(port);
    try { await picoUpload(io, code, progress, files, expect); } finally { await io.close(); try { await within(port.close(), 3000, 'CLOSE'); } catch (e) { /* rien */ } }
  }
  // ------------------------------------------------------------------ liaison réseau côté GRAFCET DUO (WebSocket)
  // onLine(texte) reçoit les trames ; les réponses « OK … » / « ERR … » vont aux demandes en attente
  // version de bureau : la liaison WebSocket est ouverte par l'application (pas de restriction de la page sur le réseau local)
  let deskWs = null, deskEarly = {};
  function DeskWS(url) {
    const D = window.gdDesktop, self = this;
    if (!deskWs) {
      deskWs = new Map();
      D.onWs((id, type, data) => { const w = deskWs.get(id); if (w) w.ev(type, data); else (deskEarly[id] = deskEarly[id] || []).push([type, data]); });
    }
    this.readyState = 0;
    D.wsOpen(url).then((r) => {
      if (!r || !r.id) { self.ev('error'); self.ev('close'); return; }
      self.id = r.id; deskWs.set(r.id, self);
      (deskEarly[r.id] || []).forEach((x) => self.ev(x[0], x[1])); delete deskEarly[r.id];
      if (self.closing) D.wsClose(r.id);
    }, () => { self.ev('error'); self.ev('close'); });
  }
  DeskWS.prototype.ev = function (type, data) {
    if (type === 'open') { this.readyState = 1; if (this.onopen) this.onopen(); }
    else if (type === 'message') { if (this.onmessage) this.onmessage({ data }); }
    else if (type === 'error') { if (this.onerror) this.onerror(); }
    else if (type === 'close') { if (this.readyState === 3) return; this.readyState = 3; if (deskWs) deskWs.delete(this.id); if (this.onclose) this.onclose(); }
  };
  DeskWS.prototype.send = function (d) { if (this.id) window.gdDesktop.wsSend(this.id, d); };
  DeskWS.prototype.close = function () { if (this.id) window.gdDesktop.wsClose(this.id); else this.closing = true; };
  const WSX = () => (typeof window !== 'undefined' && window.gdDesktop && window.gdDesktop.wsOpen ? DeskWS : WebSocket);
  function netOpen(ip, onLine, onClose) {
    return new Promise((res, rej) => {
      let ws;
      try { ws = new (WSX())('ws://' + ip + ':' + NET_PORT + '/'); } catch (e) { rej(new Error('NETURL ' + e.message)); return; }
      const link = { ws, ip, wait: [], closed: false, authenticated:false };
      const t = setTimeout(() => { try { ws.close(); } catch (e) { /* rien */ } rej(new Error('NETTIMEOUT')); }, 6000);
      ws.onopen = () => { clearTimeout(t); res(link); };
      ws.onerror = () => { clearTimeout(t); rej(new Error('NETFAIL')); };
      ws.onclose = () => { link.closed = true; link.wait.splice(0).forEach((w) => w.rej(new Error('NETCLOSED'))); if (onClose) onClose(); };
      ws.onmessage = (e) => {
        String(e.data).split('\n').forEach((l) => {
          l = l.replace(/\r$/, ''); if (!l) return;
          if (/^(OK|ERR)\b/.test(l) && link.wait.length) { const w = link.wait.shift(); clearTimeout(w.t); w.res(l); } else if (onLine) onLine(l);
        });
      };
    });
  }
  function netAsk(link, msg, to) {
    return new Promise((res, rej) => {
      if (link.closed) { rej(new Error('NETCLOSED')); return; }
      const w = { res, rej, t: setTimeout(() => { const i=link.wait.indexOf(w);if(i>=0)link.wait.splice(i,1); try{link.ws.close();}catch(e){} rej(new Error('NETTIMEOUT')); }, to || 4000) };
      link.wait.push(w); link.ws.send(msg);
    });
  }
  async function netUpload(link, code, key, progress) {
    progress = progress || (() => {});
    const r0 = await netAsk(link, 'BEGIN ' + (key || '-'));
    if (r0 === 'ERR CODE') throw new Error('CODE');
    if (!/^OK/.test(r0)) throw new Error('NET ' + r0);
    const CH = 600, chars=Array.from(code), n = Math.ceil(chars.length / CH) || 1; if(enc(code).length>524288)throw Error('LIMIT');
    for (let i = 0; i < n; i++) {
      const r = await netAsk(link, 'DATA ' + chars.slice(i * CH, (i + 1) * CH).join(''));
      if (!/^OK/.test(r)) throw new Error('NET ' + r);
      progress((i + 1) / (n + 1), 'Envoi par le réseau ' + (i + 1) + ' / ' + n);
    }
    const r1 = await netAsk(link, 'END ' + enc(code).length, 6000);
    if (r1 === 'ERR TAILLE') throw new Error('VERIFY');
    if (!/^OK END/.test(r1)) throw new Error('NET ' + r1);
    progress(1, 'Transfert terminé');
  }
  return { portOpen, portClose, portHold, portDrop, DEF, TARGETS, ESP, isESP, NET_PORT, netCfg, norm, pins, check, generate, hash, picoUpload, transferPico, webIO, netOpen, netAsk, netUpload };
})();
