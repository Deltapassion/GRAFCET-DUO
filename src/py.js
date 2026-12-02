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
  };
  const TARGETS = { pi: 'Raspberry Pi (Python, gpiozero)', pico: 'Raspberry Pi Pico (MicroPython)' };
  const id = (n) => n.replace(/\+$/, '_plus').replace(/-$/, '_moins').replace(/[^A-Za-z0-9_]/g, '_');
  const q = (s) => "'" + String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
  function pins(comp, mapping, target) {
    const mp = (mapping && mapping[target === 'pico' ? 'pico' : 'rpi']) || {};
    const d = DEF[target === 'pico' ? 'pico' : 'pi'], p = {};
    let i = 0, o = 0;
    comp.inputs.forEach((n) => (p[n] = mp[n] !== undefined && mp[n] !== '' ? String(mp[n]).replace(/^(GPIO|GP)/i, '') : String(d.IN[i++] !== undefined ? d.IN[i - 1] : '?')));
    comp.outputs.forEach((n) => (p[n] = mp[n] !== undefined && mp[n] !== '' ? String(mp[n]).replace(/^(GPIO|GP)/i, '') : String(d.OUT[o++] !== undefined ? d.OUT[o - 1] : '?')));
    return p;
  }
  function check(comp, mapping, target) {
    const p = pins(comp, mapping, target), errs = [], used = {};
    const max = target === 'pico' ? 28 : 27;
    comp.inputs.concat(comp.outputs).forEach((n) => {
      const v = p[n];
      if (!/^\d+$/.test(v) || +v > max || (target === 'pico' && +v >= 23 && +v <= 25)) errs.push(n + ' : broche « ' + v + ' » invalide pour ' + TARGETS[target] + '.');
      else if (used[v]) errs.push('La broche ' + v + ' est utilisée deux fois.');
      used[v] = 1;
    });
    if (comp.errors && comp.errors.length) errs.push('Le programme contient des erreurs : corrigez-les avant le transfert.');
    return errs;
  }
  // empreinte du programme (envoyée dans les trames : H=…)
  function hash(s) { let h = 0x1d0f; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) & 0xffff; return h; }

  // ------------------------------------------------------------------ en-tête commun : entrées / sorties / horloge / trame
  function head(L, comp, mapping, target, title, kind) {
    const p = pins(comp, mapping, target), pico = target === 'pico';
    L.push('# ' + (title || kind) + ' — programme ' + kind + ' traduit en Python par GRAFCET DUO (Jacques Branas)');
    L.push('# Cible : ' + TARGETS[target] + '. Envoyé par le bouton « Transférer » de GRAFCET DUO.');
    L.push('# Entrées : bouton ou contact entre la broche et le 0 V (GND), résistance de tirage interne activée.');
    L.push('# Attention : 3,3 V maximum sur les broches. En 24 V, passer par un module à optocoupleurs ou des relais.');
    L.push('import time');
    if (pico) {
      L.push('from machine import Pin');
      L.push('def maintenant(): return time.ticks_ms()');
      L.push('def ecoule(t0): return time.ticks_diff(time.ticks_ms(), t0)');
      L.push('def trame(s): print(s)');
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
      L.push((pico ? 'in_' + id(n) + ' = Pin(' + p[n] + ', Pin.IN, Pin.PULL_UP)' : 'in_' + id(n) + ' = DigitalInputDevice(' + p[n] + ', pull_up=True)') + '   # ' + n + ' → ' + (pico ? 'GP' : 'GPIO') + p[n] + (nf ? ' (contact à ouverture NF)' : ''));
    });
    comp.outputs.forEach((n) => L.push((pico ? 'out_' + id(n) + ' = Pin(' + p[n] + ', Pin.OUT, value=0)' : 'out_' + id(n) + ' = DigitalOutputDevice(' + p[n] + ', initial_value=False)') + '   # ' + n + ' → ' + (pico ? 'GP' : 'GPIO') + p[n]));
    L.push('');
    L.push('def lire():');
    if (!comp.inputs.length) L.push('    pass');
    comp.inputs.forEach((n) => {
      const nf = typeof RT !== 'undefined' && RT.isNF(mapping, n);
      // avec la résistance de tirage, le contact fermé donne 0 V : actionné = niveau bas
      const raw = pico ? '(in_' + id(n) + '.value() == 0)' : 'bool(in_' + id(n) + '.value)';
      L.push('    global v_' + id(n));
      L.push('    v_' + id(n) + ' = ' + (nf ? 'not ' : '') + raw + (nf ? '   # NF : ' + n + ' = 1 quand le circuit s\'ouvre' : ''));
    });
    L.push('');
    L.push('def ecrire():');
    if (!comp.outputs.length) L.push('    pass');
    comp.outputs.forEach((n) => L.push(pico ? '    out_' + id(n) + '.value(1 if v_' + id(n) + ' else 0)' : '    out_' + id(n) + '.value = 1 if v_' + id(n) + ' else 0'));
    L.push('');
  }
  const b = (x) => "('1' if " + x + " else '0')";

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
      case 'rise': return '(v_' + id(a.name) + ' and not p_' + id(a.name) + ')';
      case 'fall': return '(not v_' + id(a.name) + ' and p_' + id(a.name) + ')';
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
    comp.steps.forEach((s, i) => { if (s.initial) L.push('X[' + i + '] = True   # étape initiale X' + s.num); });
    L.push('');
    L.push('dernier = maintenant()');
    L.push('trame(' + q('GD;RT=PY;PROG=OK') + ')');
    L.push('while True:');
    L.push('    lire()');
    L.push('    # 1) Conditions de franchissement');
    comp.trans.forEach((t) => L.push('    t' + t.num + ' = ' + (t.up.length ? t.up.map((u) => 'X[' + idx(u) + ']').join(' and ') + ' and (' + pExpr(t.ast, comp) + ')' : 'False')));
    L.push('    # 2) Évolution : désactivation puis activation');
    comp.trans.forEach((t) => { if (t.up.length) L.push('    if t' + t.num + ':\n' + t.up.map((u) => '        X[' + idx(u) + '] = False').join('\n')); });
    comp.trans.forEach((t) => { if (t.down.length) L.push('    if t' + t.num + ':\n' + t.down.map((u) => '        X[' + idx(u) + '] = True').join('\n')); });
    L.push('    # 3) Activations : départ des temporisations et actions mémorisées');
    comp.steps.forEach((s, i) => {
      const acts = s.acts.filter((a) => !['cont', 'cond'].includes(a.type));
      L.push('    if X[' + i + '] and not XP[' + i + ']:   # X' + s.num);
      L.push('        tAct[' + i + '] = maintenant()');
      acts.forEach((a) => {
        const n = id(a.name);
        if (a.type === 'set' || a.type === 'reset') L.push('        m_' + n + ' = ' + (a.type === 'set' ? 'True' : 'False'));
        if (a.type === 'inc') L.push('        c_' + n + ' += 1');
        if (a.type === 'creset') L.push('        c_' + n + ' = 0');
      });
    });
    L.push('    for i in range(' + N + '):');
    L.push('        XP[i] = X[i]');
    L.push('    # 4) Sorties');
    comp.outputs.concat(comp.internals).forEach((n) => {
      const terms = [];
      comp.steps.forEach((s, i) => s.acts.forEach((a) => {
        if (a.name !== n) return;
        if (a.type === 'cont') terms.push('X[' + i + ']');
        if (a.type === 'cond') terms.push('(X[' + i + '] and (' + pExpr(a.cond, comp) + '))');
      }));
      if (stored.has(n)) terms.push('m_' + id(n));
      L.push('    v_' + id(n) + ' = ' + (terms.length ? terms.join(' or ') : 'False'));
    });
    L.push('    ecrire()');
    L.push('    # 5) Mémoire du cycle précédent (fronts)');
    vars.forEach((n) => L.push('    p_' + id(n) + ' = v_' + id(n)));
    L.push('    # 6) Trame de supervision (toutes les 100 ms)');
    L.push('    if ecoule(dernier) >= 100:');
    L.push('        dernier = maintenant()');
    L.push("        trame('G;X=' + ''.join('1' if x else '0' for x in X)");
    L.push("              + ';I=' + " + (comp.inputs.length ? comp.inputs.map((n) => b('v_' + id(n))).join(' + ') : "''"));
    L.push("              + ';V=' + " + (comp.outputs.length + comp.internals.length ? comp.outputs.concat(comp.internals).map((n) => b('v_' + id(n))).join(' + ') : "''"));
    L.push("              + ';C=' + " + (comp.counters.length ? "','.join(str(c) for c in (" + comp.counters.map((n) => 'c_' + id(n)).join(', ') + ',))' : "''"));
    L.push("              + ';E=' + ','.join(str(ecoule(tAct[i]) if X[i] else 0) for i in range(" + N + '))');
    L.push("              + ';T=;H=" + H + "')");
    L.push(target === 'pico' ? '    time.sleep_ms(1)' : '    time.sleep(0.001)');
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
    L.push("              + ';T=' + " + (comp.ldTimers.length ? comp.ldTimers.map((n) => b('tq_' + id(n))).join(' + ') : "''") + " + ';H=" + H + "')");
    L.push(target === 'pico' ? '    time.sleep_ms(1)' : '    time.sleep(0.001)');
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
  // io = { write(Uint8Array), readUntil(text, timeoutMs) → texte lu ou null, drain() }
  async function picoUpload(io, code, progress) {
    progress = progress || (() => {});
    progress(0, 'Arrêt du programme en cours…');
    await io.write(enc('\r\x03\x03')); await sleep(150); await io.write(enc('\x03')); await sleep(150); await io.drain();
    await io.write(enc('\r\x01'));
    if ((await io.readUntil('raw REPL; CTRL-B to exit\r\n>', 3000)) == null) throw new Error('REPL');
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
    await exec("f=open('main.py','w')");
    const CH = 400, n = Math.ceil(code.length / CH) || 1;
    for (let i = 0; i < n; i++) {
      await exec('f.write(' + JSON.stringify(code.slice(i * CH, (i + 1) * CH)) + ')');
      progress((i + 1) / (n + 1), 'Écriture de main.py ' + (i + 1) + ' / ' + n);
    }
    await exec('f.close()');
    // vérification : taille du fichier écrit
    const sz = await exec("import os;print(os.stat('main.py')[6])");
    if (+String(sz).replace(/\D/g, '') !== enc(code).length) throw new Error('VERIFY');
    await io.write(enc('\x02')); await sleep(100);
    await io.write(enc('\x04')); // redémarrage logiciel : main.py se lance
    progress(1, 'Transfert terminé');
  }
  function webIO(port) {
    let reader = null, buf = '';
    const dec = new TextDecoder();
    const pump = async () => {
      reader = port.readable.getReader();
      try { for (;;) { const { value, done } = await reader.read(); if (done) break; if (value) buf += dec.decode(value, { stream: true }); } } catch (e) { /* fermé */ } finally { try { reader.releaseLock(); } catch (e) { /* rien */ } }
    };
    const writer = port.writable.getWriter();
    const io = {
      pumping: pump(),
      async write(d) { await writer.write(d); },
      async readUntil(t, to) { const t0 = Date.now(); for (;;) { const i = buf.indexOf(t); if (i >= 0) { const r = buf.slice(0, i + t.length); buf = buf.slice(i + t.length); return r; } if (Date.now() - t0 > to) return null; await sleep(5); } },
      async drain() { await sleep(30); buf = ''; },
      async close() { try { writer.releaseLock(); } catch (e) { /* rien */ } try { await reader.cancel(); } catch (e) { /* rien */ } await io.pumping; },
    };
    return io;
  }
  async function transferPico(port, code, progress) {
    try { await port.open({ baudRate: 115200 }); } catch (e) { throw new Error('OPEN ' + e.message); }
    const io = webIO(port);
    try { await picoUpload(io, code, progress); } finally { await io.close(); await port.close(); }
  }
  return { DEF, TARGETS, pins, check, generate, hash, picoUpload, transferPico, webIO };
})();
