/* =====================================================================
   GRAFCET DUO — traduction du GRAFCET ou du ladder pour le moteur Arduino
   (firmware/gdrt.c) et téléversement direct par le bootloader (STK500v1),
   sans logiciel Arduino. Jacques Branas, avec Claude.ai — GPL v3
   Format du programme (petit-boutiste), rangé en flash à 0x4000 :
     'G' 'D' 1 · nbits · nprev · ni + ni × (broche, drapeaux : bit0 tirage interne, bit1 contact NF)
     · no + no × broche · ns · xb (1er bit d'étape) · nc · nlt + nlt × (type 'A'|'C'|'B'|'L', bit Q, durée ms u32)
     · nv + nv × bit (sorties et bits internes envoyés dans V=) · mode (0 GRAFCET, 1 ladder)
     · longueur u16 + code d'initialisation · longueur u16 + code du cycle · empreinte u16 (champ H= des trames)
   Bits : entrées 0..ni-1, sorties ni..ni+no-1 (écrites sur les broches), puis bits internes, étapes, etc.
   Instructions (pile de booléens) : voir OP ci-dessous et la fonction run() de firmware/gdrt.c.
   ===================================================================== */
var RT = (function () {
  'use strict';
  const OP = { PUSHB: 1, PUSHP: 2, NOT: 3, AND: 4, OR: 5, PUSH0: 6, PUSH1: 7, TDONE: 8, CCMP: 9, STB: 10, SETB: 11, RSTB: 12, ACTS: 13, INCC: 14, CLRC: 15, EDGE: 16, LTIM: 17, LRT: 18, TGLB: 19 };
  const CMP = { '=': 0, '<>': 1, '>': 2, '<': 3, '>=': 4, '<=': 5 };
  const PROG = 0x4000, MAXBITS = 224, MAXPREV = 96, MAXSTEPS = 80, MAXCNT = 16, MAXLT = 16;
  const NF_COMPS = ['bp_nf', 'au', 'fc_nf'];
  const LIMIT = 0x7800 - PROG; // place laissée au programme (bootloader ancien modèle à 0x7800)

  // broche Arduino « 2 », « A0 » → numéro 0..19
  function pinNum(p) {
    p = String(p).trim().toUpperCase();
    if (/^A[0-5]$/.test(p)) return 14 + +p[1];
    if (/^D?\d{1,2}$/.test(p)) { const n = +p.replace('D', ''); return n <= 19 ? n : -1; }
    return -1;
  }
  // l'entrée est-elle câblée avec un contact à ouverture (bouton NF, arrêt d'urgence, fin de course NF) ?
  function isNF(mapping, n) {
    const c = typeof Raccord !== 'undefined' ? Raccord.compOf(mapping || {}, n, true) : ((mapping && mapping.comp) || {})[n];
    return NF_COMPS.includes(c);
  }

  // ------------------------------------------------------------------ traduction
  function build(comp, mapping) {
    mapping = mapping || {};
    const errors = [], code = [], init = [];
    if (comp.errors && comp.errors.length) errors.push('Le programme contient des erreurs : corrigez-les avant le transfert.');
    const pins = GC.arduinoPins(comp, mapping);
    const B = {}; let nb = 0;
    const bit = (k) => { if (!(k in B)) B[k] = nb++; return B[k]; };
    comp.inputs.forEach((n) => bit('v:' + n));
    comp.outputs.forEach((n) => bit('v:' + n));
    comp.internals.forEach((n) => bit('v:' + n));
    const nprev = nb;
    const ins = comp.inputs.map((n) => {
      const p = pinNum(pins[n]);
      if (p < 0) errors.push('Entrée ' + n + ' : broche Arduino « ' + pins[n] + ' » invalide.');
      return [p < 0 ? 0 : p, (mapping.pullup ? 1 : 0) | (isNF(mapping, n) ? 2 : 0)];
    });
    const outs = comp.outputs.map((n) => {
      const p = pinNum(pins[n]);
      if (p < 0) errors.push('Sortie ' + n + ' : broche Arduino « ' + pins[n] + ' » invalide.');
      return p < 0 ? 0 : p;
    });
    const used = {};
    ins.concat(outs.map((p) => [p])).forEach(([p], i) => { if (p === 0 || p === 1) errors.push('Les broches 0 et 1 servent à la liaison USB : choisissez une autre broche.'); if (used[p]) errors.push('La broche ' + p + ' est utilisée deux fois.'); used[p] = 1; });
    const cIdx = {}; comp.counters.forEach((n, i) => (cIdx[n] = i));
    const lts = [];
    const E = (arr, ...b) => { arr.push(...b); };
    const u32 = (v) => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255];
    const u16 = (v) => [v & 255, (v >> 8) & 255];
    const isGraf = comp.lang !== 'ladder';
    let ns = 0, xb = 0;
    if (isGraf) {
      ns = comp.steps.length;
      xb = nb; comp.steps.forEach((s) => bit('X:' + s.id));
      const sIdx = {}; comp.steps.forEach((s, i) => (sIdx[s.id] = i));
      const stored = new Set();
      comp.steps.forEach((s) => s.acts.forEach((a) => { if (a.type === 'set' || a.type === 'reset') stored.add(a.name); }));
      stored.forEach((n) => bit('m:' + n));
      comp.trans.forEach((t) => bit('t:' + t.id));
      comp.steps.forEach((s) => bit('a:' + s.id));
      const vb = (n) => ('v:' + n in B ? B['v:' + n] : -1);
      const ex = (out, a) => {
        switch (a.op) {
          case 'const': E(out, a.v ? OP.PUSH1 : OP.PUSH0); break;
          case 'and': case 'or': a.a.forEach((x, i) => { ex(out, x); if (i) E(out, a.op === 'and' ? OP.AND : OP.OR); }); if (!a.a.length) E(out, a.op === 'and' ? OP.PUSH1 : OP.PUSH0); break;
          case 'not': ex(out, a.x); E(out, OP.NOT); break;
          case 'var': {
            if (GC.isStepName(a.name)) { const s = comp.byNum[+a.name.slice(1)]; if (s) E(out, OP.PUSHB, B['X:' + s.id]); else E(out, OP.PUSH0); }
            else if (vb(a.name) >= 0) E(out, OP.PUSHB, vb(a.name)); else E(out, OP.PUSH0);
            break;
          }
          case 'rise': case 'fall': {
            const b = vb(a.name);
            if (b < 0 || b >= nprev) { E(out, OP.PUSH0); break; }
            if (a.op === 'rise') E(out, OP.PUSHB, b, OP.PUSHP, b, OP.NOT, OP.AND); else E(out, OP.PUSHB, b, OP.NOT, OP.PUSHP, b, OP.AND);
            break;
          }
          case 'timer': { const s = comp.byNum[a.step]; if (!s) { E(out, OP.PUSH0); break; } E(out, OP.TDONE, sIdx[s.id], ...u32(a.ms)); break; }
          case 'cmp': { if (!(a.name in cIdx)) { E(out, OP.PUSH0); break; } E(out, OP.CCMP, cIdx[a.name], CMP[a.cmp] || 0, ...u16(a.val & 0xffff)); break; }
          default: E(out, OP.PUSH0);
        }
      };
      const actAct = (out, s, flag) => s.acts.forEach((a) => {
        const op = { set: OP.SETB, reset: OP.RSTB, inc: OP.INCC, creset: OP.CLRC }[a.type];
        if (!op) return;
        flag();
        E(out, op, a.type === 'set' || a.type === 'reset' ? B['m:' + a.name] : cIdx[a.name]);
      });
      // initialisation : étapes initiales actives et leurs actions d'activation
      comp.steps.forEach((s, i) => { if (!s.initial) return; E(init, OP.PUSH1, OP.ACTS, i); actAct(init, s, () => E(init, OP.PUSH1)); });
      // 1) franchissables : étapes amont actives ET réceptivité
      comp.trans.forEach((t) => {
        if (!t.up.length) { E(code, OP.PUSH0, OP.STB, B['t:' + t.id]); return; }
        t.up.forEach((id, i) => { E(code, OP.PUSHB, B['X:' + id]); if (i) E(code, OP.AND); });
        ex(code, t.ast); E(code, OP.AND, OP.STB, B['t:' + t.id]);
      });
      // 2) étapes à activer
      comp.steps.forEach((s) => {
        const inc = comp.trans.filter((t) => t.down.includes(s.id));
        if (!inc.length) return;
        inc.forEach((t, i) => { E(code, OP.PUSHB, B['t:' + t.id]); if (i) E(code, OP.OR); });
        E(code, OP.STB, B['a:' + s.id]);
      });
      // 3) désactivation puis activation (priorité à l'activation)
      comp.trans.forEach((t) => t.up.forEach((id) => E(code, OP.PUSHB, B['t:' + t.id], OP.RSTB, B['X:' + id])));
      comp.steps.forEach((s, i) => {
        if (!comp.trans.some((t) => t.down.includes(s.id))) return;
        E(code, OP.PUSHB, B['a:' + s.id], OP.ACTS, i);
        actAct(code, s, () => E(code, OP.PUSHB, B['a:' + s.id]));
      });
      // 4) sorties et bits internes
      comp.outputs.concat(comp.internals).forEach((n) => {
        let k = 0;
        comp.steps.forEach((s) => s.acts.forEach((a) => {
          if (a.name !== n) return;
          if (a.type === 'cont') { E(code, OP.PUSHB, B['X:' + s.id]); if (k++) E(code, OP.OR); }
          if (a.type === 'cond') { E(code, OP.PUSHB, B['X:' + s.id]); ex(code, a.cond); E(code, OP.AND); if (k++) E(code, OP.OR); }
        }));
        if (stored.has(n)) { E(code, OP.PUSHB, B['m:' + n]); if (k++) E(code, OP.OR); }
        if (!k) E(code, OP.PUSH0);
        E(code, OP.STB, B['v:' + n]);
      });
      if (ns > MAXSTEPS) errors.push('Trop d\'étapes pour l\'Arduino (' + ns + ', maximum ' + MAXSTEPS + ').');
    } else {
      // ------------------------------------------------ ladder
      const ld = comp.ld;
      comp.ldTimers.forEach((n) => { const d = ld.T[n] || {}; lts.push({ n, type: d.type || 'A', ms: Math.max(0, Math.round(+d.ms || 0)), q: bit('q:' + n) }); });
      const tIdx = {}; lts.forEach((t, i) => (tIdx[t.n] = i));
      const leaf = (out, e) => {
        const n = e.n;
        if (n in tIdx) E(out, OP.PUSHB, lts[tIdx[n]].q);
        else if (n in cIdx) E(out, OP.CCMP, cIdx[n], CMP['>='], ...u16((+(ld.C[n] || {}).preset || 0) & 0xffff));
        else if ('v:' + n in B) E(out, OP.PUSHB, B['v:' + n]);
        else E(out, OP.PUSH0);
        if (e.neg) E(out, OP.NOT);
      };
      const ex = (out, e) => {
        switch (e.k) {
          case '1': E(out, OP.PUSH1); break;
          case '0': E(out, OP.PUSH0); break;
          case 'v': leaf(out, e); break;
          case 'and': case 'or': e.a.forEach((x, i) => { ex(out, x); if (i) E(out, e.k === 'and' ? OP.AND : OP.OR); }); break;
          default: E(out, OP.PUSH0);
        }
      };
      LD.program(comp).forEach((g) => {
        const multi = g.coils.length > 1;
        // plusieurs bobines sur le même réseau : on calcule d'abord toutes les alimentations
        if (multi) g.coils.forEach((c) => { ex(code, c.p); E(code, OP.STB, bit('p:' + c.row)); });
        g.coils.forEach((c) => {
          const pw = () => (multi ? E(code, OP.PUSHB, B['p:' + c.row]) : ex(code, c.p));
          const n = c.coil.n, vb = B['v:' + n];
          switch (c.coil.t) {
            case '[': pw(); E(code, OP.STB, vb); break;
            case ']': pw(); E(code, OP.NOT, OP.STB, vb); break;
            case 'S': pw(); E(code, OP.SETB, vb); break;
            case 'R': pw(); E(code, OP.RSTB, vb); break;
            case '↑': pw(); E(code, OP.EDGE, bit('e:' + c.row), OP.TGLB, vb); break;
            case 'CC': pw(); E(code, OP.EDGE, bit('e:' + c.row), OP.INCC, cIdx[n]); break;
            case 'RC': pw(); E(code, OP.CLRC, cIdx[n]); break;
            case 'TT': pw(); E(code, OP.LTIM, tIdx[n]); break;
            case 'RT': pw(); E(code, OP.LRT, tIdx[n]); break;
          }
        });
      });
      if (lts.length > MAXLT) errors.push('Trop de temporisations pour l\'Arduino (maximum ' + MAXLT + ').');
    }
    if (nb > MAXBITS) errors.push('Programme trop grand pour l\'Arduino (' + nb + ' bits, maximum ' + MAXBITS + ').');
    if (nprev > MAXPREV) errors.push('Trop de variables pour l\'Arduino (maximum ' + MAXPREV + ').');
    if (comp.counters.length > MAXCNT) errors.push('Trop de compteurs pour l\'Arduino (maximum ' + MAXCNT + ').');
    if (code.some((b) => b === undefined || b < 0)) errors.push('Traduction impossible : variable inconnue.');
    // ------------------------------------------------ assemblage
    const P = [71, 68, 1, nb, nprev, ins.length];
    ins.forEach(([p, f]) => P.push(p, f));
    P.push(outs.length, ...outs, ns, xb, comp.counters.length, lts.length);
    lts.forEach((t) => P.push(t.type.charCodeAt(0), t.q, ...u32(t.ms)));
    const V = comp.outputs.concat(comp.internals).map((n) => B['v:' + n]);
    P.push(V.length, ...V, isGraf ? 0 : 1);
    P.push(...u16(init.length), ...init, ...u16(code.length), ...code);
    let h = 0x1d0f; P.forEach((b) => { h = ((h << 5) + h + (b & 255)) & 0xffff; });
    P.push(...u16(h));
    if (P.length > LIMIT) errors.push('Programme trop grand pour l\'Arduino (' + P.length + ' octets).');
    return { bytes: new Uint8Array(P.map((b) => b & 255)), hash: h, errors: [...new Set(errors)], pins, size: P.length };
  }

  // ------------------------------------------------------------------ image mémoire : moteur + programme
  function parseHex(txt) {
    const mem = new Uint8Array(0x8000).fill(0xff);
    let base = 0, max = 0;
    txt.split(/\r?\n/).forEach((l) => {
      if (l[0] !== ':') return;
      const n = parseInt(l.substr(1, 2), 16), a = parseInt(l.substr(3, 4), 16), ty = parseInt(l.substr(7, 2), 16);
      if (ty === 0) for (let i = 0; i < n; i++) { const p = base + a + i; mem[p] = parseInt(l.substr(9 + i * 2, 2), 16); max = Math.max(max, p + 1); }
      else if (ty === 2) base = parseInt(l.substr(9, 4), 16) * 16;
      else if (ty === 4) base = parseInt(l.substr(9, 4), 16) * 65536;
    });
    return { mem, size: max };
  }
  function image(prog) {
    const fw = parseHex(RT.FIRMWARE_HEX);
    const mem = fw.mem;
    mem.set(prog.bytes, PROG);
    // pages de 128 octets à écrire : le moteur puis le programme
    const pages = [];
    for (let a = 0; a < fw.size; a += 128) pages.push(a);
    for (let a = PROG; a < PROG + prog.bytes.length; a += 128) pages.push(a);
    return { mem, pages };
  }

  // ------------------------------------------------------------------ téléversement STK500v1 (Optiboot)
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  // io = { write(Uint8Array), read(n, timeoutMs) → Uint8Array|null, drain(), reset() }
  async function stk(io, cmd, nAns, to) {
    await io.write(new Uint8Array(cmd));
    const r = await io.read(nAns + 2, to || 1000);
    if (!r || r.length < nAns + 2 || r[0] !== 0x14 || r[r.length - 1] !== 0x10) throw new Error('Pas de réponse du bootloader');
    return r.slice(1, 1 + nAns);
  }
  async function sync(io) {
    for (let i = 0; i < 12; i++) {
      await io.drain();
      await io.write(new Uint8Array([0x30, 0x20]));
      const r = await io.read(2, 200);
      if (r && r.length === 2 && r[0] === 0x14 && r[1] === 0x10) { await io.drain(); return true; }
    }
    return false;
  }
  async function upload(io, img, progress) {
    progress = progress || (() => {});
    progress(0, 'Redémarrage de l\'Arduino…');
    await io.reset();
    if (!(await sync(io))) throw new Error('SYNC');
    const sig = await stk(io, [0x75, 0x20], 3);
    if (!(sig[0] === 0x1e && sig[1] === 0x95 && (sig[2] === 0x0f || sig[2] === 0x14))) throw new Error('SIGNATURE ' + [...sig].map((b) => b.toString(16).padStart(2, '0')).join(' '));
    await stk(io, [0x50, 0x20], 0);
    const n = img.pages.length;
    for (let i = 0; i < n; i++) {
      const a = img.pages[i];
      await stk(io, [0x55, (a >> 1) & 255, (a >> 9) & 255, 0x20], 0);
      await stk(io, [0x64, 0, 128, 0x46, ...img.mem.slice(a, a + 128), 0x20], 0, 2000);
      progress((i + 1) / (2 * n), 'Écriture ' + (i + 1) + ' / ' + n);
    }
    for (let i = 0; i < n; i++) {
      const a = img.pages[i];
      await stk(io, [0x55, (a >> 1) & 255, (a >> 9) & 255, 0x20], 0);
      const d = await stk(io, [0x74, 0, 128, 0x46, 0x20], 128, 2000);
      for (let k = 0; k < 128; k++) if (d[k] !== img.mem[a + k]) throw new Error('VERIFY ' + (a + k).toString(16));
      progress(0.5 + (i + 1) / (2 * n), 'Vérification ' + (i + 1) + ' / ' + n);
    }
    await stk(io, [0x51, 0x20], 0);
    progress(1, 'Transfert terminé');
  }
  // adaptateur Web Serial pour le téléversement
  function webIO(port) {
    let reader = null, buf = [];
    const pump = async () => {
      reader = port.readable.getReader();
      try { for (;;) { const { value, done } = await reader.read(); if (done) break; if (value) buf.push(...value); } } catch (e) { /* fermé */ } finally { try { reader.releaseLock(); } catch (e) { /* rien */ } }
    };
    const writer = port.writable.getWriter();
    const io = {
      pumping: pump(),
      async write(b) { await writer.write(b); },
      async read(n, to) { const t0 = Date.now(); while (buf.length < n && Date.now() - t0 < to) await sleep(5); if (buf.length < n) return buf.length ? new Uint8Array(buf.splice(0)) : null; return new Uint8Array(buf.splice(0, n)); },
      async drain() { await sleep(20); buf = []; },
      async reset() { await port.setSignals({ dataTerminalReady: false, requestToSend: false }); await sleep(250); await port.setSignals({ dataTerminalReady: true, requestToSend: true }); await sleep(50); buf = []; },
      async close() { try { writer.releaseLock(); } catch (e) { /* rien */ } try { await reader.cancel(); } catch (e) { /* rien */ } await io.pumping; },
    };
    return io;
  }
  // transfert complet : essaie 115200 bauds (Uno, Optiboot) puis 57600 (Nano ancien bootloader)
  async function transfer(port, prog, progress) {
    const img = image(prog);
    let last = null;
    for (const baud of [115200, 57600]) {
      try { await port.open({ baudRate: baud }); } catch (e) { throw new Error('OPEN ' + e.message); }
      const io = webIO(port);
      try { await upload(io, img, progress); await io.close(); await port.close(); return baud; } catch (e) { last = e; await io.close(); await port.close(); }
      if (!/SYNC/.test(String(last && last.message))) break;
    }
    throw last;
  }
  return { OP, PROG, build, image, parseHex, upload, transfer, webIO, pinNum, isNF, sync, FIRMWARE_HEX: '' };
})();
