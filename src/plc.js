// ============================================================================
// GRAFCET DUO — supervision des automates du commerce (lecture seule de l'état)
//  • Siemens LOGO! 8 (0BA8, 8.x) : Ethernet, Modbus TCP (version installée de GRAFCET DUO)
//      I1-I24 : entrées TOR (fonction 02, adresses 0…23) ; Q1-Q20 : bobines 8193… (fonction 01, adresse 8192…) ;
//      M1-M64 : bobines 8257… (fonction 01, adresse 8256…) — table d'adresses Modbus de LOGO! 8
//  • Siemens LOGO! 0BA4 / 0BA5 / 0BA6 : câble PC (USB = port COM virtuel), protocole PG
//      9600 bauds 8E1, RTS/DTR à 1 ; « 21 » connexion ; « 55 13 13 00 AA » lecture ; « 06 » pour la suite ;
//      « 55 14 14 AA » arrêt (description communautaire : github.com/brickpool/logo, wiki « PG Protocol »)
//  • Schneider Zelio Logic SR2 / SR3 : câble SR2USB01 (port COM virtuel), 115200 bauds 7E1, trames « : » proches
//      du Modbus ASCII. Seuls les mots de liaison série SL In / SL Out (programme FBD) sont connus à ce jour.
// ============================================================================
const PLC = (function () {
  const KINDS = {
    logo8: { label: 'Siemens LOGO! 8 (Ethernet)', net: true },
    logo6: { label: 'Siemens LOGO! 0BA4 à 0BA6 (câble PC USB)' },
    zelio: { label: 'Schneider Zelio Logic SR2 / SR3 (câble USB SR2USB01)' },
  };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const bitsOf = (bytes, n, base) => { const o = {}; for (let i = 0; i < n; i++) o[(base || 1) + i] = (bytes[i >> 3] >> (i & 7)) & 1; return o; };

  // ------------------------------------------------------------------ Modbus (commun)
  const mbRead = (fc, addr, qty) => [fc, addr >> 8, addr & 255, qty >> 8, qty & 255];
  // réponse d'une lecture de bits (fonctions 01 / 02) → { 1: 0|1, … } ; exception → { exc: code }
  function mbBits(pdu, fc, qty, base) {
    if (!pdu || !pdu.length) return null;
    if (pdu[0] === (fc | 0x80)) return { exc: pdu[1] };
    if (pdu[0] !== fc) return null;
    return bitsOf(pdu.slice(2, 2 + pdu[1]), qty, base);
  }
  const LOGO8 = { I: [2, 0, 24], Q: [1, 8192, 20], M: [1, 8256, 64] };

  // ------------------------------------------------------------------ LOGO! 0BA4 / 0BA5 / 0BA6 (protocole PG)
  // positions (comptées à partir de 1 dans les données) : I (3 octets), Q (2 octets), M (4 octets)
  const PG = { 4: { I: 23, Q: 26, M: 28 }, 5: { I: 23, Q: 26, M: 38 }, 6: { I: 31, Q: 35, M: 37 } };
  // tampon reçu → { frame: { data }, rest } ; la trame est « [06] 55 11 11 nL nH données AA »
  function pgFrame(buf) {
    for (let i = 0; i + 6 <= buf.length; i++) {
      if (buf[i] !== 0x55 || buf[i + 1] !== 0x11 || buf[i + 2] !== 0x11) continue;
      const n = buf[i + 3] | (buf[i + 4] << 8), end = i + 5 + n;
      if (n < 40 || n > 300) continue;
      if (buf.length <= end) return { frame: null, rest: buf.slice(i) };
      if (buf[end] !== 0xaa) continue;
      return { frame: { data: buf.slice(i + 5, end) }, rest: buf.slice(end + 1) };
    }
    return { frame: null, rest: buf.length > 600 ? buf.slice(-300) : buf };
  }
  function pgState(data, ver) {
    const P = PG[ver] || PG[6], at = (p, k) => data.slice(p - 1, p - 1 + k);
    return { I: bitsOf(at(P.I, 3), 24), Q: bitsOf(at(P.Q, 2), 16), M: bitsOf(at(P.M, 4), ver === 6 ? 27 : 24) };
  }

  // ------------------------------------------------------------------ Zelio (port de programmation)
  const hex2 = (n) => (n & 255).toString(16).toUpperCase().padStart(2, '0');
  function lrc(bytes) { let s = 0; bytes.forEach((b) => (s += b)); return (-s) & 255; }
  function zFrame(hex) { const b = hex.match(/../g).map((x) => parseInt(x, 16)); return ':' + hex.toUpperCase() + hex2(lrc(b)) + '\r\n'; }
  // lecture d'un mot de liaison série (SL In 1-24 : adresses 00-17 ; SL Out 25-48 : adresses 18-2F)
  const zReadSL = (n) => zFrame('0103' + '0000FF' + hex2(n - 1) + '02');
  // réponse « :0103…LRC » → { data: [octets], ok }
  function zParse(line) {
    const t = String(line || '').trim(); if (t[0] !== ':' || t.length < 9) return null;
    const b = (t.slice(1).match(/../g) || []).map((x) => parseInt(x, 16)); if (b.some(isNaN)) return null;
    const ok = lrc(b.slice(0, -1)) === b[b.length - 1];
    return { unit: b[0], fc: b[1], data: b.slice(2, -1), ok };
  }

  // ------------------------------------------------------------------ port série (Web Serial) : octets reçus en continu
  function serialIO(port) {
    let buf = [], reader = null, stop = false, wake = null;
    (async () => {
      while (!stop && port.readable) {
        try { reader = port.readable.getReader(); } catch (e) { break; }
        try { for (;;) { const { value, done } = await reader.read(); if (done) break; if (value) { for (const x of value) buf.push(x); if (wake) wake(); } } }
        catch (e) { /* câble débranché ou port fermé */ }
        finally { try { reader.releaseLock(); } catch (e) { /* rien */ } }
        if (!stop) await sleep(50);
      }
    })();
    return {
      take: () => { const b = buf; buf = []; return b; },
      peek: () => buf,
      set: (b) => { buf = b; },
      wait: (ms) => new Promise((r) => { const t = setTimeout(() => { wake = null; r(); }, ms); wake = () => { clearTimeout(t); wake = null; r(); }; }),
      write: async (bytes) => { if (stop || !port.writable) throw new Error('CLOSED'); const w = port.writable.getWriter(); try { await w.write(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)); } finally { w.releaseLock(); } },
      close: async () => { stop = true; try { if (reader) await reader.cancel(); } catch (e) { /* rien */ } },
    };
  }

  // ------------------------------------------------------------------ connexion : cb({ I, Q, M, info }) à chaque lecture, ou cb({ error })
  // o : { ip, port (Modbus), serial (SerialPort), desk (window.gdDesktop), portOpen (PY.portOpen), portClose, every (ms) }
  async function connect(kind, o, cb) {
    const every = o.every || 150;
    let live = true, closeFn = async () => {};
    const h = { kind, close: async () => { if (!live) return; live = false; await closeFn(); } };
    if (kind === 'logo8') {
      const D = o.desk;
      if (!D || !D.mbOpen) throw new Error('NODESK');
      const r = await D.mbOpen(o.ip, o.port || 502, 3000);
      if (!r || r.error) throw new Error('NET ' + ((r && r.error) || '?'));
      const id = r.id; let unit = 1;
      closeFn = async () => { try { await D.mbClose(id); } catch (e) { /* rien */ } };
      const rd = async (k) => {
        const [fc, a, q] = LOGO8[k];
        const p = await D.mbReq(id, unit, mbRead(fc, a, q), 1500);
        if (p && p.error) throw new Error('NET ' + p.error);
        return mbBits(p.pdu, fc, q);
      };
      // premier essai : numéro d'esclave 1, sinon 255 (valeur souvent attendue en Modbus TCP)
      let I = await rd('I').catch((e) => (/TIMEOUT/.test(e.message) ? null : Promise.reject(e)));
      if (!I || I.exc) { unit = 255; I = await rd('I'); }
      if (!I || I.exc) { await closeFn(); throw new Error('MODBUS ' + (I ? 'EXC' + I.exc : 'NOREPLY')); }
      (async () => {
        let fails = 0, noM = false;
        while (live) {
          try {
            const st = { I: await rd('I'), Q: await rd('Q') };
            if (!noM) { const M = await rd('M'); if (M && M.exc) noM = true; else st.M = M; }
            if (st.Q && st.Q.exc) st.Q = null;
            fails = 0; if (live) cb(st);
          } catch (e) { if (++fails >= 3 && live) { live = false; cb({ error: String(e.message || e) }); await closeFn(); return; } }
          await sleep(every);
        }
      })();
      return h;
    }
    // liaisons série
    const port = o.serial;
    const opts = kind === 'zelio' ? { baudRate: 115200, dataBits: 7, parity: 'even', stopBits: 1 } : { baudRate: 9600, dataBits: 8, parity: 'even', stopBits: 1 };
    await o.portOpen(port, opts);
    try { await port.setSignals({ dataTerminalReady: true, requestToSend: true }); } catch (e) { /* adaptateur sans signaux */ }
    const io = serialIO(port);
    closeFn = async () => {
      try { if (kind === 'logo6') await io.write([0x55, 0x14, 0x14, 0xaa]); } catch (e) { /* rien */ }
      await io.close(); await o.portClose(port, null);
    };
    try {
      if (kind === 'logo6') {
        await sleep(200); io.take();
        await io.write([0x21]); await io.wait(600); await sleep(80);
        let b = io.take(), ver = 0;
        if (b[0] === 0x06 && b[1] === 0x03 && b[2] === 0x21) ver = 6;
        else {
          await io.write([0x02, 0x1f, 0x02]); await io.wait(600); await sleep(80); b = io.take();
          const last = b[b.length - 1]; ver = last === 0x42 ? 4 : last === 0x40 ? 5 : 0;
        }
        if (!ver) throw new Error('NOREPLY');
        h.info = 'LOGO! 0BA' + ver;
        (async () => {
          let buf = [], ask = 0, lost = 0;
          while (live) {
            if (Date.now() - ask > 1500) { ask = Date.now(); try { await io.write([0x55, 0x13, 0x13, 0x00, 0xaa]); } catch (e) { break; } }
            await io.wait(300); buf = buf.concat(io.take());
            const r = pgFrame(buf); buf = r.rest;
            if (r.frame) {
              ask = Date.now(); lost = 0;
              const st = pgState(r.frame.data, ver); st.info = h.info; if (live) cb(st);
              await sleep(Math.min(every, 300));
              try { await io.write([0x06]); } catch (e) { break; }
            } else if (Date.now() - ask > 1400 && ++lost > 4 && live) { live = false; cb({ error: 'LOST' }); break; }
          }
        })();
        return h;
      }
      // Zelio : essai de liaison (lecture du mot SL Out 25), puis lecture des mots SL Out 25 à 28
      const ask = async (n) => {
        if (!live) return null;
        io.take(); await io.write(new TextEncoder().encode(zReadSL(n)));
        let s = ''; const t0 = Date.now();
        while (Date.now() - t0 < 700) { await io.wait(100); s += String.fromCharCode(...io.take()); if (/\r?\n/.test(s)) break; }
        return zParse(s);
      };
      const first = await ask(25);
      if (!first) throw new Error('NOREPLY');
      h.info = 'Zelio Logic';
      (async () => {
        let fails = 0;
        while (live) {
          const w = [];
          for (const n of [25, 26, 27, 28]) { const r = await ask(n).catch(() => null); w.push(r && r.ok && r.data.length >= 2 ? (r.data[r.data.length - 2] << 8) | r.data[r.data.length - 1] : null); }
          if (w[0] == null) { if (++fails > 5 && live) { live = false; cb({ error: 'LOST' }); break; } }
          else {
            fails = 0;
            // convention GRAFCET DUO (programme FBD) : SL Out 25 = sorties Q1-Q16, 26 = entrées I1-I16, 27-28 = mémentos M1-M32
            const wb = (v) => (v == null ? null : [v & 255, v >> 8]);
            const st = { Q: bitsOf(wb(w[0]), 16), info: h.info, sl: true };
            if (w[1] != null) st.I = bitsOf(wb(w[1]), 16);
            if (w[2] != null && w[3] != null) st.M = bitsOf(wb(w[2]).concat(wb(w[3])), 32);
            if (live) cb(st);
          }
          await sleep(every);
        }
      })();
      return h;
    } catch (e) { live = false; await closeFn(); throw e; }
  }

  // repère d'automate → numéro : I3 → 3, Q12 → 12, M5 → 5 ; Zelio IB → 11 (I1…I9, IA…IG)
  function refIdx(ref, letter) {
    const t = String(ref || '').toUpperCase(), m = t.match(/^([IQMO])([0-9A-G]+)$/);
    if (!m || (letter && m[1] !== letter && !(letter === 'Q' && m[1] === 'O'))) return 0;
    return /^\d+$/.test(m[2]) ? +m[2] : m[2].length === 1 ? parseInt(m[2], 17) : 0;
  }
  return { KINDS, connect, refIdx, mbRead, mbBits, LOGO8, PG, pgFrame, pgState, lrc, zFrame, zReadSL, zParse };
})();
if (typeof module !== 'undefined') module.exports = PLC;
