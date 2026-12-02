/* =====================================================================
   GRAFCET DUO — programmation directe en langage à contacts (ladder)
   Grille fidèle au Zelio Logic : 5 colonnes de contacts + 1 colonne de bobines.
   Modèle : model.ld = { rows: [{ c:[cellule×5], coil, v:[liaison verticale×5], com }], T:{}, C:{} }
     cellule : null (vide) | { t:'no'|'nc', n } | { t:'h' } (liaison horizontale)
     bobine  : { t:'['|']'|'S'|'R'|'↑'|'TT'|'RT'|'CC'|'RC', n }
     v[k]    : liaison verticale vers la ligne suivante, au nœud situé à droite de la cellule k
   Exécution comme l'automate : les lignes reliées par des liaisons verticales forment un
   réseau évalué d'un bloc (de gauche à droite), puis ses bobines sont écrites ; les réseaux
   sont traités de haut en bas à chaque cycle.
   ===================================================================== */
var LD = (function () {
  'use strict';
  const COLS = 5;
  const COILS = {
    '[': 'Bobine (contacteur)', ']': 'Bobine inverse', S: 'Mise à 1 (SET)', R: 'Mise à 0 (RESET)', '↑': 'Télérupteur (bascule)',
    TT: 'Commande de temporisation (TT)', RT: 'Remise à zéro de temporisation (RT)', CC: 'Comptage (CC)', RC: 'Remise à zéro du compteur (RC)',
  };
  const TTYPES = { A: 'A — retard à l\'enclenchement (travail)', C: 'C — retard au déclenchement (repos)', B: 'B — impulsion calibrée', L: 'L — clignotant' };
  const newRow = () => ({ c: [null, null, null, null, null], coil: null, v: [0, 0, 0, 0, 0], com: '' });
  const empty = () => ({ rows: [newRow(), newRow(), newRow(), newRow()], T: {}, C: {} });
  const isOn = (m) => m && m.lang === 'ladder';
  const NAME_RE = /^[A-Za-z0-9_]+[+-]?$/;

  function fix(ld) {
    ld = ld || empty();
    ld.rows = (ld.rows || []).map((r) => ({ c: [0, 1, 2, 3, 4].map((k) => (r.c && r.c[k]) || null), coil: r.coil || null, v: [0, 1, 2, 3, 4].map((k) => (r.v && r.v[k] ? 1 : 0)), com: r.com || '' }));
    if (!ld.rows.length) ld.rows.push(newRow());
    ld.T = ld.T || {}; ld.C = ld.C || {};
    return ld;
  }
  // réseaux : suites de lignes reliées par au moins une liaison verticale
  function groups(ld) {
    const G = [];
    let s = 0;
    ld.rows.forEach((r, i) => { if (!r.v.some(Boolean) || i === ld.rows.length - 1) { G.push([s, i]); s = i + 1; } });
    return G;
  }

  // ------------------------------------------------------------------ analyse du programme
  function compile(model) {
    const ld = fix(model.ld);
    const types = (model.mapping && model.mapping.types) || {};
    const errors = [], warnings = [];
    const outN = new Set(), tim = new Set(), cnt = new Set(), cont = new Set();
    const coilCount = {};
    ld.rows.forEach((r, i) => {
      const where = 'Ligne ' + String(i + 1).padStart(3, '0');
      r.c.forEach((c) => {
        if (!c || c.t === 'h') return;
        if (!c.n) errors.push({ where, msg: 'contact sans variable' });
        else if (!NAME_RE.test(c.n)) errors.push({ where, msg: 'nom de variable invalide « ' + c.n + ' »' });
        else cont.add(c.n);
      });
      if (r.coil) {
        const n = r.coil.n;
        if (!n) { errors.push({ where, msg: 'bobine sans variable' }); return; }
        if (!NAME_RE.test(n)) { errors.push({ where, msg: 'nom de variable invalide « ' + n + ' »' }); return; }
        if (r.coil.t === 'TT' || r.coil.t === 'RT') tim.add(n);
        else if (r.coil.t === 'CC' || r.coil.t === 'RC') cnt.add(n);
        else { outN.add(n); if (r.coil.t === '[' || r.coil.t === ']') coilCount[n] = (coilCount[n] || 0) + 1; }
        if (!hasPath(ld, i)) warnings.push({ where, msg: 'la bobine ' + n + ' n\'est reliée à aucun contact' });
      }
    });
    Object.keys(coilCount).forEach((n) => { if (coilCount[n] > 1) warnings.push({ where: n, msg: 'bobine écrite sur ' + coilCount[n] + ' lignes : seule la dernière compte (utilisez S / R ou mettez les contacts en parallèle)' }); });
    tim.forEach((n) => { if (!ld.rows.some((r) => r.coil && r.coil.t === 'TT' && r.coil.n === n)) warnings.push({ where: n, msg: 'temporisation sans bobine de commande TT' }); });
    cnt.forEach((n) => { if (!ld.rows.some((r) => r.coil && r.coil.t === 'CC' && r.coil.n === n)) warnings.push({ where: n, msg: 'compteur sans bobine de comptage CC' }); });
    const nat = typeof GC !== 'undefined' ? GC.natCmp : (a, b) => a.localeCompare(b);
    const outputs = [], internals = [];
    [...outN].filter((n) => !tim.has(n) && !cnt.has(n)).sort(nat).forEach((n) => ((types[n] || (/^(M|B)\d/i.test(n) ? 'internal' : 'output')) === 'internal' ? internals : outputs).push(n));
    const inputs = [...cont].filter((n) => !outN.has(n) && !tim.has(n) && !cnt.has(n)).sort(nat);
    return {
      lang: 'ladder', ld, steps: [], trans: [], byId: {}, byNum: {}, edges: [], timers: [],
      inputs, outputs, internals, counters: [...cnt].sort(nat), ldTimers: [...tim].sort(nat), errors, warnings,
    };
  }
  // la ligne i (ou son réseau) part-elle de la barre de gauche ?
  function hasPath(ld, i) {
    const g = groups(ld).find(([a, b]) => i >= a && i <= b);
    return g ? ld.rows.slice(g[0], g[1] + 1).some((r) => r.c[0]) : false;
  }

  // ------------------------------------------------------------------ évaluation d'un réseau (valeurs ou expressions)
  // passVal(cell) → valeur ; or/and fournis par l'appelant : même parcours pour la simulation et la génération de code
  function flow(ld, a, b, pass, AND, OR, TRUE, FALSE) {
    const n = b - a + 1;
    let node = new Array(n).fill(TRUE); // nœud 0 = barre de gauche
    const nodes = [node.slice()], cells = [];
    for (let k = 0; k < COLS; k++) {
      const out = [], pc = [];
      for (let i = 0; i < n; i++) {
        const c = ld.rows[a + i].c[k];
        if (!c) { out.push(FALSE); pc.push(null); continue; }
        const p = c.t === 'h' ? TRUE : pass(c);
        pc.push(p);
        out.push(AND(node[i], p));
      }
      // fusion des nœuds reliés verticalement (OU)
      let i = 0;
      while (i < n) {
        let j = i;
        while (j < n - 1 && ld.rows[a + j].v[k]) j++;
        if (j > i) { const m = OR(out.slice(i, j + 1)); for (let q = i; q <= j; q++) out[q] = m; }
        i = j + 1;
      }
      node = out; nodes.push(out.slice()); cells.push(pc);
    }
    return { nodes, cells }; // nodes[k][i] : nœud à gauche de la colonne k (k = 5 : entrée de la bobine)
  }

  // ------------------------------------------------------------------ simulation (même interface que GC.Sim)
  class Sim {
    constructor(comp) { this.c = comp; this.inputs = {}; comp.inputs.forEach((n) => (this.inputs[n] = 0)); this.reset(); }
    reset() {
      const c = this.c;
      this.time = 0; this.X = new Set(); this.tAct = {}; this.active = {}; this.trState = {}; this.lastEdge = {};
      this.prevIn = {}; this.prevVals = {}; this.initDone = true; this.store = {};
      this.vals = {}; c.outputs.concat(c.internals).forEach((n) => (this.vals[n] = 0));
      this.cnt = {}; c.counters.forEach((n) => (this.cnt[n] = 0));
      this.tm = {}; c.ldTimers.forEach((n) => (this.tm[n] = { q: 0, el: 0, cmd: 0 }));
      this.edge = {}; this.view = [];
      this.scan(0);
    }
    val(n) {
      if (n in this.inputs) return this.inputs[n] ? 1 : 0;
      if (n in this.tm) return this.tm[n].q ? 1 : 0;
      if (n in this.cnt) return this.cnt[n] >= this.preset(n) ? 1 : 0;
      return this.vals[n] ? 1 : 0;
    }
    preset(n) { const d = this.c.ld.C[n]; return d ? +d.preset || 0 : 0; }
    timerDone() { return 0; } timerElapsed() { return 0; } cmpVal() { return 0; } ev() { return 0; } updateTrState() {}
    cycle(dt) { this.time += dt || 0; this.scan(dt || 0); }
    scanView() { this.scan(0, true); }
    scan(dt, viewOnly) {
      const ld = this.c.ld;
      const pass = (c) => { const v = this.val(c.n); return c.t === 'nc' ? !v : !!v; };
      groups(ld).forEach(([a, b]) => {
        const f = flow(ld, a, b, pass, (x, y) => x && y, (l) => l.some(Boolean), true, false);
        for (let i = a; i <= b; i++) this.view[i] = { nodes: f.nodes.map((col) => col[i - a]), cells: f.cells.map((col) => col[i - a]) };
        if (!viewOnly) for (let i = a; i <= b; i++) { const r = ld.rows[i]; if (r.coil && r.coil.n) this.coil(r.coil, f.nodes[COLS][i - a], i, dt); }
      });
    }
    coil(k, p, row, dt) {
      const n = k.n, prev = !!this.edge[row];
      this.edge[row] = p;
      switch (k.t) {
        case '[': this.vals[n] = p ? 1 : 0; break;
        case ']': this.vals[n] = p ? 0 : 1; break;
        case 'S': if (p) this.vals[n] = 1; break;
        case 'R': if (p) this.vals[n] = 0; break;
        case '↑': if (p && !prev) this.vals[n] = this.vals[n] ? 0 : 1; break;
        case 'CC': if (p && !prev) this.cnt[n] = (this.cnt[n] || 0) + 1; break;
        case 'RC': if (p) this.cnt[n] = 0; break;
        case 'RT': if (p && this.tm[n]) { this.tm[n].q = 0; this.tm[n].el = 0; } break;
        case 'TT': {
          const t = this.tm[n]; if (!t) break;
          const d = this.c.ld.T[n] || {}, ms = Math.max(0, +d.ms || 0), ty = d.type || 'A';
          if (ty === 'A') { if (p) { t.el = t.cmd ? Math.min(ms, t.el + dt) : 0; t.q = t.el >= ms ? 1 : 0; } else { t.el = 0; t.q = 0; } }
          else if (ty === 'C') { if (p) { t.q = 1; t.el = 0; } else if (t.q) { t.el = t.cmd ? 0 : t.el + dt; if (t.el >= ms) t.q = 0; } }
          else if (ty === 'B') { if (p && !t.cmd) { t.q = 1; t.el = 0; } else if (t.q) { t.el += dt; if (t.el >= ms) t.q = 0; } }
          else if (ty === 'L') { if (p) { if (!t.cmd) { t.q = 1; t.el = 0; } else { t.el += dt; while (ms > 0 && t.el >= ms) { t.el -= ms; t.q = t.q ? 0 : 1; } } } else { t.q = 0; t.el = 0; } }
          t.cmd = p ? 1 : 0;
          break;
        }
      }
    }
  }

  // ------------------------------------------------------------------ expressions symboliques (génération de code)
  const T1 = { k: '1' }, F0 = { k: '0' };
  const key = (e) => JSON.stringify(e);
  function AND(x, y) {
    if (x.k === '0' || y.k === '0') return F0;
    if (x.k === '1') return y; if (y.k === '1') return x;
    return { k: 'and', a: [].concat(x.k === 'and' ? x.a : [x], y.k === 'and' ? y.a : [y]) };
  }
  function OR(list) {
    const a = [], seen = new Set();
    for (const x of list) {
      if (x.k === '1') return T1;
      if (x.k === '0') continue;
      (x.k === 'or' ? x.a : [x]).forEach((y) => { const s = key(y); if (!seen.has(s)) { seen.add(s); a.push(y); } });
    }
    return !a.length ? F0 : a.length === 1 ? a[0] : { k: 'or', a };
  }
  function pr(e, lang, leaf) {
    const A = lang === 'st' ? ' AND ' : ' && ', O = lang === 'st' ? ' OR ' : ' || ';
    switch (e.k) {
      case '1': return lang === 'st' ? 'TRUE' : 'true';
      case '0': return lang === 'st' ? 'FALSE' : 'false';
      case 'v': return leaf(e);
      case 'and': return e.a.map((x) => (x.k === 'or' ? '(' + pr(x, lang, leaf) + ')' : pr(x, lang, leaf))).join(A);
      case 'or': return e.a.map((x) => pr(x, lang, leaf)).join(O);
    }
    return '?';
  }
  const ident = (n) => n.replace(/\+$/, '_plus').replace(/-$/, '_moins').replace(/[^A-Za-z0-9_]/g, '_');
  const stId = (n) => (/^\d/.test(n) ? '_' : '') + ident(n);
  // programme sous forme de suite d'instructions : { p: expression, coil, row }
  function program(comp) {
    const ld = comp.ld, out = [];
    groups(ld).forEach(([a, b]) => {
      const f = flow(ld, a, b, (c) => ({ k: 'v', n: c.n, neg: c.t === 'nc' }), AND, OR, T1, F0);
      const coils = [];
      for (let i = a; i <= b; i++) { const r = ld.rows[i]; if (r.coil && r.coil.n) coils.push({ row: i, coil: r.coil, p: f.nodes[COLS][i - a], com: r.com }); }
      if (coils.length) out.push({ a, b, coils });
    });
    return out;
  }
  function leafOf(comp, lang) {
    const P = (n) => (comp.ld.C[n] ? +comp.ld.C[n].preset || 0 : 0);
    return (e) => {
      const n = e.n, neg = e.neg;
      let s;
      if (comp.ldTimers.includes(n)) s = lang === 'st' ? stId(n) + '_Q' : 'tq_' + ident(n);
      else if (comp.counters.includes(n)) s = '(' + (lang === 'st' ? stId(n) + '_CV >= ' : 'c_' + ident(n) + ' >= ') + P(n) + ')';
      else s = lang === 'st' ? stId(n) : 'v_' + ident(n);
      return neg ? (lang === 'st' ? 'NOT ' : '!') + s : s;
    };
  }

  // ------------------------------------------------------------------ texte structuré (OpenPLC)
  function genST(comp, mapping, title) {
    mapping = mapping || {};
    const oa = mapping.openplc || {}, ld = comp.ld, L = [], leaf = leafOf(comp, 'st');
    const prog = program(comp);
    L.push('(* ' + (title || 'Ladder') + ' — programme ladder converti par GRAFCET DUO (Jacques Branas) *)');
    L.push('PROGRAM ladder');
    L.push('VAR');
    comp.inputs.forEach((n, i) => L.push('  ' + stId(n) + ' AT ' + (oa[n] || '%IX' + Math.floor(i / 8) + '.' + (i % 8)) + ' : BOOL;  (* entrée *)'));
    comp.outputs.forEach((n, i) => L.push('  ' + stId(n) + ' AT ' + (oa[n] || '%QX' + Math.floor(i / 8) + '.' + (i % 8)) + ' : BOOL;  (* sortie *)'));
    L.push('END_VAR');
    L.push('VAR');
    comp.internals.forEach((n) => L.push('  ' + stId(n) + ' : BOOL;  (* bit interne *)'));
    comp.ldTimers.forEach((n) => {
      const d = ld.T[n] || {}, ty = d.type || 'A';
      L.push('  ' + stId(n) + '_FB : ' + ({ A: 'TON', C: 'TOF', B: 'TP', L: 'TON' }[ty]) + ';  ' + stId(n) + '_Q : BOOL;  ' + stId(n) + '_RST : BOOL;  (* tempo type ' + ty + ' *)');
    });
    comp.counters.forEach((n) => L.push('  ' + stId(n) + '_CV : INT := 0;  (* compteur, présélection ' + ((ld.C[n] || {}).preset || 0) + ' *)'));
    prog.forEach((g) => g.coils.forEach((c) => { if (['↑', 'CC', 'TT'].includes(c.coil.t)) L.push('  P' + (c.row + 1) + ' : BOOL;  PP' + (c.row + 1) + ' : BOOL;'); else if (g.coils.length > 1) L.push('  P' + (c.row + 1) + ' : BOOL;'); }));
    L.push('END_VAR');
    prog.forEach((g) => {
      L.push('');
      L.push('(* ' + (g.b > g.a ? 'Lignes ' : 'Ligne ') + String(g.a + 1).padStart(3, '0') + (g.b > g.a ? ' à ' + String(g.b + 1).padStart(3, '0') : '') + (g.coils.some((c) => c.com) ? ' : ' + g.coils.map((c) => c.com).filter(Boolean).join(' / ') : '') + ' *)');
      const multi = g.coils.length > 1;
      const pw = (c) => (multi || ['↑', 'CC', 'TT'].includes(c.coil.t) ? 'P' + (c.row + 1) : '(' + pr(c.p, 'st', leaf) + ')');
      g.coils.forEach((c) => { if (multi || ['↑', 'CC', 'TT'].includes(c.coil.t)) L.push('P' + (c.row + 1) + ' := ' + pr(c.p, 'st', leaf) + ';'); });
      g.coils.forEach((c) => {
        const n = stId(c.coil.n), p = pw(c), r = c.row + 1;
        switch (c.coil.t) {
          case '[': L.push(n + ' := ' + (multi ? p : pr(c.p, 'st', leaf)) + ';'); break;
          case ']': L.push(n + ' := NOT ' + p + ';'); break;
          case 'S': L.push('IF ' + p + ' THEN ' + n + ' := TRUE; END_IF;'); break;
          case 'R': L.push('IF ' + p + ' THEN ' + n + ' := FALSE; END_IF;'); break;
          case '↑': L.push('IF ' + p + ' AND NOT PP' + r + ' THEN ' + n + ' := NOT ' + n + '; END_IF;'); L.push('PP' + r + ' := ' + p + ';'); break;
          case 'CC': L.push('IF ' + p + ' AND NOT PP' + r + ' THEN ' + n + '_CV := ' + n + '_CV + 1; END_IF;'); L.push('PP' + r + ' := ' + p + ';'); break;
          case 'RC': L.push('IF ' + p + ' THEN ' + n + '_CV := 0; END_IF;'); break;
          case 'RT': L.push(n + '_RST := ' + p + ';'); break;
          case 'TT': {
            const d = ld.T[c.coil.n] || {}, ty = d.type || 'A', ms = Math.max(0, Math.round(+d.ms || 0));
            if (ty === 'L') {
              L.push(n + '_FB(IN := ' + p + ' AND NOT ' + n + '_FB.Q AND NOT ' + n + '_RST, PT := T#' + ms + 'ms);');
              L.push('IF ' + p + ' AND NOT PP' + r + ' THEN ' + n + '_Q := TRUE; ELSIF ' + n + '_FB.Q THEN ' + n + '_Q := NOT ' + n + '_Q; END_IF;');
              L.push('IF NOT ' + p + ' OR ' + n + '_RST THEN ' + n + '_Q := FALSE; END_IF;');
            } else {
              L.push(n + '_FB(IN := ' + p + ' AND NOT ' + n + '_RST, PT := T#' + ms + 'ms);');
              L.push(n + '_Q := ' + n + '_FB.Q AND NOT ' + n + '_RST;');
            }
            L.push('PP' + r + ' := ' + p + ';');
            break;
          }
        }
      });
    });
    L.push('END_PROGRAM');
    L.push('');
    L.push('CONFIGURATION Config0');
    L.push('  RESOURCE Res0 ON PLC');
    L.push('    TASK TaskMain(INTERVAL := T#20ms, PRIORITY := 0);');
    L.push('    PROGRAM Inst0 WITH TaskMain : ladder;');
    L.push('  END_RESOURCE');
    L.push('END_CONFIGURATION');
    return L.join('\n').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[—–]/g, '-').replace(/[^\x00-\x7F]/g, '?');
  }

  // ------------------------------------------------------------------ Arduino (avec trame de supervision)
  function genArduino(comp, mapping, title) {
    mapping = mapping || {};
    const pull = !!mapping.pullup, pins = GC.arduinoPins(comp, mapping), ld = comp.ld, leaf = leafOf(comp, 'c'), L = [];
    const prog = program(comp);
    L.push('// ' + (title || 'Ladder') + ' — programme ladder converti par GRAFCET DUO (Jacques Branas)');
    L.push('// Supervision : laisser le câble USB branché et cliquer « Connecter » dans GRAFCET DUO (115200 bauds).');
    L.push('');
    comp.inputs.forEach((n) => L.push('bool v_' + ident(n) + ' = false;   // entrée ' + n + ' → broche ' + pins[n]));
    comp.outputs.forEach((n) => L.push('bool v_' + ident(n) + ' = false;   // sortie ' + n + ' → broche ' + pins[n]));
    comp.internals.forEach((n) => L.push('bool v_' + ident(n) + ' = false;   // bit interne'));
    comp.ldTimers.forEach((n) => { const d = ld.T[n] || {}; L.push('bool tq_' + ident(n) + ' = false, tc_' + ident(n) + ' = false; unsigned long tt_' + ident(n) + ' = 0;   // tempo ' + n + ' type ' + (d.type || 'A') + ', ' + (+d.ms || 0) + ' ms'); });
    comp.counters.forEach((n) => L.push('int c_' + ident(n) + ' = 0;   // compteur ' + n + ', présélection ' + ((ld.C[n] || {}).preset || 0)));
    prog.forEach((g) => g.coils.forEach((c) => L.push('bool P' + (c.row + 1) + ' = false, PP' + (c.row + 1) + ' = false;')));
    L.push('unsigned long lastFrame = 0;');
    L.push('');
    L.push('void setup() {');
    comp.inputs.forEach((n) => L.push('  pinMode(' + pins[n] + ', ' + (pull ? 'INPUT_PULLUP' : 'INPUT') + ');'));
    comp.outputs.forEach((n) => L.push('  pinMode(' + pins[n] + ', OUTPUT);'));
    L.push('  Serial.begin(115200);');
    L.push('}');
    L.push('');
    L.push('void loop() {');
    L.push('  unsigned long now = millis();');
    L.push('  // 1) Lecture des entrées');
    comp.inputs.forEach((n) => { const nf = typeof RT !== 'undefined' && RT.isNF(mapping, n); L.push('  v_' + ident(n) + ' = (digitalRead(' + pins[n] + ') ' + (nf ? '!=' : '==') + ' ' + (pull ? 'LOW' : 'HIGH') + ');' + (nf ? '   // contact à ouverture (NF) : ' + n + ' = 1 quand le circuit s\'ouvre' : '')); });
    L.push('  // 2) Programme ladder, réseau par réseau');
    prog.forEach((g) => {
      L.push('  // ' + (g.b > g.a ? 'lignes ' : 'ligne ') + String(g.a + 1).padStart(3, '0') + (g.b > g.a ? ' à ' + String(g.b + 1).padStart(3, '0') : '') + (g.coils.some((c) => c.com) ? ' : ' + g.coils.map((c) => c.com).filter(Boolean).join(' / ') : ''));
      g.coils.forEach((c) => L.push('  P' + (c.row + 1) + ' = ' + pr(c.p, 'c', leaf) + ';'));
      g.coils.forEach((c) => {
        const n = ident(c.coil.n), p = 'P' + (c.row + 1), pp = 'PP' + (c.row + 1);
        const d = ld.T[c.coil.n] || {}, ms = Math.max(0, Math.round(+d.ms || 0)) + 'UL';
        const t = { '[': 'v_' + n + ' = ' + p + ';', ']': 'v_' + n + ' = !' + p + ';', S: 'if (' + p + ') v_' + n + ' = true;', R: 'if (' + p + ') v_' + n + ' = false;',
          '↑': 'if (' + p + ' && !' + pp + ') v_' + n + ' = !v_' + n + ';', CC: 'if (' + p + ' && !' + pp + ') c_' + n + '++;', RC: 'if (' + p + ') c_' + n + ' = 0;',
          RT: 'if (' + p + ') { tq_' + n + ' = false; tt_' + n + ' = now; }',
          TT: ({
            A: 'if (' + p + ') { if (!tc_' + n + ') tt_' + n + ' = now; tq_' + n + ' = (now - tt_' + n + ' >= ' + ms + '); } else tq_' + n + ' = false;',
            C: 'if (' + p + ') tq_' + n + ' = true; else { if (tc_' + n + ') tt_' + n + ' = now; if (tq_' + n + ' && now - tt_' + n + ' >= ' + ms + ') tq_' + n + ' = false; }',
            B: 'if (' + p + ' && !tc_' + n + ') { tq_' + n + ' = true; tt_' + n + ' = now; } if (tq_' + n + ' && now - tt_' + n + ' >= ' + ms + ') tq_' + n + ' = false;',
            L: 'if (' + p + ') { if (!tc_' + n + ') { tq_' + n + ' = true; tt_' + n + ' = now; } else if (now - tt_' + n + ' >= ' + ms + ') { tq_' + n + ' = !tq_' + n + '; tt_' + n + ' += ' + ms + '; } } else tq_' + n + ' = false;',
          })[d.type || 'A'] + ' tc_' + n + ' = ' + p + ';' }[c.coil.t];
        L.push('  ' + t + '   // ' + c.coil.t + ' ' + c.coil.n);
        L.push('  ' + pp + ' = ' + p + ';');
      });
    });
    L.push('  // 3) Écriture des sorties');
    comp.outputs.forEach((n) => L.push('  digitalWrite(' + pins[n] + ', v_' + ident(n) + ' ? HIGH : LOW);'));
    L.push('  // 4) Trame de supervision (toutes les 100 ms)');
    L.push('  if (now - lastFrame >= 100) {');
    L.push('    lastFrame = now;');
    L.push('    Serial.print("G;X=;I=");');
    comp.inputs.forEach((n) => L.push('    Serial.print(v_' + ident(n) + ' ? \'1\' : \'0\');'));
    L.push('    Serial.print(";V=");');
    comp.outputs.concat(comp.internals).forEach((n) => L.push('    Serial.print(v_' + ident(n) + ' ? \'1\' : \'0\');'));
    L.push('    Serial.print(";C=");');
    comp.counters.forEach((n, i) => L.push('    ' + (i ? 'Serial.print(\',\'); ' : '') + 'Serial.print(c_' + ident(n) + ');'));
    L.push('    Serial.print(";T=");');
    comp.ldTimers.forEach((n) => L.push('    Serial.print(tq_' + ident(n) + ' ? \'1\' : \'0\');'));
    L.push('    Serial.println();');
    L.push('  }');
    L.push('}');
    return L.join('\n');
  }

  // ------------------------------------------------------------------ équations logiques (HTML, NON = barre)
  function equations(comp) {
    const e = (x) => String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const leaf = (v) => (v.neg ? '<span class="ov">' + e(v.n) + '</span>' : e(v.n));
    const P = (x, top) => {
      switch (x.k) {
        case '1': return '1'; case '0': return '0'; case 'v': return leaf(x);
        case 'and': return x.a.map((y) => (y.k === 'or' ? '(' + P(y) + ')' : P(y))).join(' · ');
        case 'or': return x.a.map((y) => P(y)).join(' + ');
      }
      return '?';
    };
    const L = ['<h4>Équations des bobines (dans l\'ordre du programme)</h4>'];
    program(comp).forEach((g) => g.coils.forEach((c) => {
      const n = e(c.coil.n), p = P(c.p);
      // notation neutre (sans mots) : ⇒ « si … alors », ↑( ) front montant
      const q = '(' + p + ')';
      const t = { '[': n + ' = ' + p, ']': n + ' = <span class="ov">' + p + '</span>', S: q + ' ⇒ ' + n + ' := 1', R: q + ' ⇒ ' + n + ' := 0', '↑': '↑' + q + ' ⇒ ' + n + ' := <span class="ov">' + n + '</span>',
        TT: 'TT ' + n + ' = ' + p, RT: q + ' ⇒ RT ' + n, CC: '↑' + q + ' ⇒ ' + n + ' := ' + n + ' + 1', RC: q + ' ⇒ ' + n + ' := 0' }[c.coil.t];
      L.push('<div class="eq"><small>' + String(c.row + 1).padStart(3, '0') + '</small> &nbsp;' + t + '</div>');
    }));
    if (comp.ldTimers.length || comp.counters.length) {
      L.push('<h4>Blocs fonctions</h4>');
      comp.ldTimers.forEach((n) => { const d = comp.ld.T[n] || {}; L.push('<div class="eq">' + e(n) + ' : ' + e(TTYPES[d.type || 'A']) + ' · ' + GC.fmtMs(+d.ms || 0) + '</div>'); });
      comp.counters.forEach((n) => L.push('<div class="eq">' + e(n) + ' : présélection ' + (+(comp.ld.C[n] || {}).preset || 0) + '</div>'));
    }
    return L.join('');
  }

  // ------------------------------------------------------------------ adresses automate et texte de saisie
  function addresses(comp, al, model) {
    const A = {};
    comp.inputs.forEach((n) => (A[n] = al.in[n]));
    comp.outputs.forEach((n) => (A[n] = al.out[n]));
    comp.internals.forEach((n) => (A[n] = al.internal[n]));
    const brand = (model && model.brand) || 'Schneider';
    const used = { T: new Set(), C: new Set() };
    const pick = (kind, list) => {
      list.forEach((n) => { if (new RegExp('^' + kind + '\\d+$', 'i').test(n)) used[kind].add(n.toUpperCase()); });
      let i = 1;
      list.forEach((n) => {
        if (new RegExp('^' + kind + '\\d+$', 'i').test(n)) { A[n] = n.toUpperCase(); return; }
        while (used[kind].has(kind + i)) i++;
        A[n] = kind + i; used[kind].add(kind + i);
      });
    };
    pick('T', comp.ldTimers); pick('C', comp.counters);
    if (brand === 'Siemens') Object.keys(A).forEach((n) => { if (/^[TC]\d+$/.test(A[n])) A[n] = A[n][0] + A[n].slice(1).padStart(3, '0'); });
    return A;
  }
  // grille en caractères (fiche de saisie) : NF en minuscules comme sur le Zelio
  function gridText(comp, A) {
    const ld = comp.ld, W = 7, out = [];
    const lab = (n, nc) => { const a = (A && A[n]) || n; return nc ? a.toLowerCase() : a; };
    const coilTxt = (k) => (k ? ({ '[': '[', ']': ']', S: 'S', R: 'R', '↑': '↑', TT: 'T', RT: 'R', CC: 'C', RC: 'R' }[k.t]) + lab(k.n) : '');
    const box = (u, d, l, r) => (u && d ? (l && r ? '┼' : l ? '┤' : r ? '├' : '│') : u ? (l && r ? '┴' : l ? '┘' : r ? '└' : '│') : d ? (l && r ? '┬' : l ? '┐' : r ? '┌' : '│') : l || r ? '─' : ' ');
    ld.rows.forEach((r, i) => {
      const empty = !r.c.some(Boolean) && !r.coil && !r.v.some(Boolean) && !(i && ld.rows[i - 1].v.some(Boolean));
      if (empty) return;
      let s = String(i + 1).padStart(3, '0') + ' ┤';
      r.c.forEach((c, k) => {
        const t = !c ? ' '.repeat(W - 1) : c.t === 'h' ? '─'.repeat(W - 1) : ('─' + lab(c.n, c.t === 'nc') + '─'.repeat(W)).slice(0, W - 1);
        const up = i > 0 && ld.rows[i - 1].v[k], dn = r.v[k];
        const right = k < COLS - 1 ? !!r.c[k + 1] : !!r.coil;
        s += t + box(up, dn, !!c, right);
      });
      s += r.coil ? '── ' + coilTxt(r.coil) : '';
      if (r.com) s += '   ; ' + r.com;
      out.push(s);
      if (r.v.some(Boolean)) { let b = '     '; r.v.forEach((v) => { b += ' '.repeat(W - 1) + (v ? '│' : ' '); }); out.push(b.replace(/\s+$/, '')); }
    });
    return out.join('\n');
  }
  // exemple : marche / arrêt avec auto-maintien + voyant temporisé
  function example() {
    const ld = empty();
    const R = (c, coil, v, com) => ({ c: c.concat([null, null, null, null, null]).slice(0, 5), coil, v: (v || []).concat([0, 0, 0, 0, 0]).slice(0, 5), com: com || '' });
    ld.rows = [
      R([{ t: 'no', n: 'dcy' }, { t: 'nc', n: 'ar' }, { t: 'h' }, { t: 'h' }, { t: 'h' }], { t: '[', n: 'KM1' }, [1], 'Marche / arrêt avec auto-maintien'),
      R([{ t: 'no', n: 'KM1' }]),
      R([{ t: 'no', n: 'KM1' }, { t: 'h' }, { t: 'h' }, { t: 'h' }, { t: 'h' }], { t: 'TT', n: 'T1' }, [], 'Temporisation de 3 s après la mise en marche'),
      R([{ t: 'no', n: 'T1' }, { t: 'h' }, { t: 'h' }, { t: 'h' }, { t: 'h' }], { t: '[', n: 'H1' }, [], 'Voyant : moteur lancé depuis 3 s'),
      newRow(),
    ];
    ld.T.T1 = { type: 'A', ms: 3000 };
    return ld;
  }
  return { program, equations, COLS, COILS, TTYPES, newRow, empty, fix, isOn, groups, compile, Sim, flow, genST, genArduino, addresses, gridText, example, NAME_RE };
})();
