/* =====================================================================
   GRAFCET DUO — automate RX03T (contrôleur à 16 boucles de commandes)
   Traduction du GRAFCET en boucles, fichier .mrx du logiciel du constructeur,
   transfert direct par USB (WebHID). Jacques Branas, avec Claude.ai — GPL v3
   ---------------------------------------------------------------------
   Format (relevé sur l'application du constructeur) : image de 9216 octets.
     0..11 en-tête 'PQRSTUVWXYZ[' · 12..20 version (texte) · 24 = 1 · 34 = 1 · 40..83 : 16,0 ×22
     boucle t (0..15) à 1024 + 512 t : octet 0 = 0x0A si activée, 1..2 nombre de lignes,
     lignes à +62 : 3 octets [commande, paramètre bas, paramètre haut]
   Commandes : 2 attendre X (bits 0-6 n°, bit 7 marche, bits 8-14 durée d'appui ×0,1 s)
     3 attendre B · 4 tempo (×0,1 s) · 16 sortie Y (bit 7 marche, bit 8 basculer) · 17 relais B
     32 saut (bits 8-15 ligne, bits 0-5 n° ou 63 sans condition, bit 7 X sinon B, bit 6 si marche)
     50 / 66 attendre plusieurs X en ET / OU (4 quartets : bit 3 marche, bits 0-2 n°, F = inutilisé)
     160 réinitialiser la boucle n (255 toutes) · 162 pause (bit 7) / reprise de la boucle n (127 toutes)
     192 comptage X00 (0 = RAZ, sinon attendre ≥) · 196 compteur interne (0 RAZ, 65535 +1, sinon attendre ≥)
   USB HID 64 octets : AA cmd lg données… somme (complément à 1 de la somme des octets 1..lg+2)
     3 = lire les informations (réponse 0x83) · 4 = transfert par paquets de 52 octets (réponse 0x84)
   ===================================================================== */
var RX = (function () {
  'use strict';
  const C = { waitX: 2, waitB: 3, delay: 4, out: 16, ctrlB: 17, jump: 32, waitAnd: 50, waitOr: 66, reset: 160, pause: 162, cntX: 192, cntIn: 196 };
  const SIZE = 9216, MAXL = 150, MAXB = 24, MAXT = 16;
  const pad2 = (n) => String(n).padStart(2, '0');
  const ascii = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\x20-\x7e]/g, '?');

  // repères X00…X07 / Y00…Y06 (affectation imposée si elle a la forme RX, sinon attribution dans l'ordre)
  function addresses(comp, mapping) {
    const ovr = {};
    Object.entries((mapping && mapping.zelio) || {}).forEach(([k, v]) => { if (/^[XY]0[0-7]$/.test(v)) ovr[k] = v; });
    return GC.allocate(Object.assign({}, comp, { counters: [], timers: [], edges: [], steps: [], trans: [] }), Object.assign({}, mapping, { zelio: ovr, zelioModel: 'RX03T' }), 'direct');
  }

  // ------------------------------------------------------------------ traduction GRAFCET → boucles
  function compile(comp, mapping, title) {
    const r = compile0(comp, mapping, title);
    r.errors = [...new Set(r.errors)]; r.warnings = [...new Set(r.warnings)];
    return r;
  }
  function compile0(comp, mapping, title) {
    mapping = mapping || {};
    const E = [], W = [];
    const res = { tasks: [], errors: E, warnings: W, bits: [], al: null };
    if (comp.lang === 'ladder') { E.push('L\'automate RX03T se programme en séquences (boucles de commandes), pas en ladder : dessinez un GRAFCET pour lui.'); return res; }
    if (comp.errors && comp.errors.length) { E.push('Le GRAFCET contient des erreurs : corrigez-les avant le transfert.'); return res; }
    if (!comp.steps.length) { E.push('Le GRAFCET est vide.'); return res; }
    const al = addresses(comp, mapping); res.al = al;
    (al.limits || []).forEach((n) => E.push('Plus de place pour « ' + n + ' » : le RX03T a 8 entrées (X00 à X07) et 7 sorties (Y00 à Y06).'));
    const inX = (n) => (al.in[n] && al.in[n] !== '—' ? +al.in[n].slice(1) : -1);
    const outY = (n) => (al.out[n] && al.out[n] !== '—' ? +al.out[n].slice(1) : -1);
    const nf = (n) => typeof RT !== 'undefined' && RT.isNF(mapping, n);
    // relais internes B00…B23
    const bits = res.bits, B = {};
    const newB = (why) => { if (bits.length >= MAXB) { E.push('Plus de relais internes libres (24 au maximum, B00 à B23).'); return 0; } bits.push(why); return bits.length - 1; };
    comp.internals.forEach((n) => (B[n] = newB('variable ' + n)));
    if (comp.counters.length > 1) E.push('Le RX03T n\'a qu\'un compteur interne : le GRAFCET en utilise ' + comp.counters.length + ' (' + comp.counters.join(', ') + ').');
    const sById = {}; comp.steps.forEach((s) => (sById[s.id] = s));
    // séquences indépendantes (graphes connexes) : une boucle principale chacune
    const par = {}; comp.steps.forEach((s) => (par[s.id] = s.id));
    const find = (a) => (par[a] === a ? a : (par[a] = find(par[a])));
    comp.trans.forEach((t) => t.up.concat(t.down).forEach((x, i, arr) => { if (i) par[find(x)] = find(arr[0]); }));
    const groups = {}; comp.steps.forEach((s) => (groups[find(s.id)] = groups[find(s.id)] || []).push(s));
    const comps = Object.values(groups);
    comp.trans.forEach((t) => {
      if (t.up.length !== 1 || t.down.length !== 1) E.push('Transition ' + t.num + ' : les divergences et convergences en ET (séquences simultanées) ne sont pas prises en charge par le RX03T. Faites des GRAFCET séparés.');
    });
    // propriétaire de chaque sortie / variable commandée en continu
    const owner = {};
    comps.forEach((g, gi) => g.forEach((s) => s.acts.forEach((a) => {
      if (a.type === 'inc' || a.type === 'creset') return;
      if (owner[a.name] !== undefined && owner[a.name] !== gi) E.push('« ' + a.name + ' » est commandée par deux GRAFCET différents : le RX03T ne peut pas combiner leurs actions.');
      owner[a.name] = gi;
    })));
    if (E.length) return res;

    const tasks = res.tasks;
    const helpers = []; // boucles auxiliaires (temporisations, seuils du compteur)
    const nMain = comps.length;
    const cntHelpers = {}; // seuil → { b, task }
    const getCnt = (v) => {
      if (!cntHelpers[v]) { const b = newB('compteur ≥ ' + v), k = nMain + helpers.length; cntHelpers[v] = { b, k }; helpers.push({ name: 'Compteur >= ' + v, lines: [[C.ctrlB, b, 'B' + pad2(b) + ' = 0'], [C.cntIn, v, 'attendre compteur >= ' + v], [C.ctrlB, b | 128, 'B' + pad2(b) + ' = 1 (seuil atteint)'], [C.waitB, b, 'attendre la RAZ du compteur']] }); }
      return cntHelpers[v];
    };
    const tmHelpers = {};
    const getTm = (s, ms) => {
      const key = s.id + '/' + ms;
      if (!tmHelpers[key]) {
        const b = newB('tempo ' + GC.fmtMs(ms) + '/X' + s.num), k = nMain + helpers.length, d = tenth(ms);
        tmHelpers[key] = { b, k, s };
        helpers.push({ name: 'Tempo ' + ascii(GC.fmtMs(ms)) + '/X' + s.num, lines: [[C.ctrlB, b, 'B' + pad2(b) + ' = 0'], [C.delay, d, 'tempo ' + ascii(GC.fmtMs(ms))], [C.ctrlB, b | 128, 'B' + pad2(b) + ' = 1 (tempo ecoulee)'], [C.waitB, b, 'attendre la relance']] });
      }
      return tmHelpers[key];
    };
    function tenth(ms) {
      const d = Math.round(ms / 100);
      if (ms % 100) W.push('Temporisation ' + GC.fmtMs(ms) + ' arrondie à ' + (d / 10).toLocaleString('fr-FR') + ' s (le RX03T compte en dixièmes de seconde).');
      return Math.max(1, Math.min(65535, d));
    }
    // littéral → test simple { k: 'X'|'B', n, on } (valeur attendue pour « vrai »)
    function simple(lit, where) {
      const l = lit.leaf, neg = !!lit.neg;
      if (l.op === 'var') {
        if (GC.isStepName(l.name)) { E.push(where + ' : la condition sur l\'étape ' + l.name + ' n\'est pas prise en charge par le RX03T.'); return null; }
        if (inX(l.name) >= 0) return [{ k: 'X', n: inX(l.name), on: !(neg ^ nf(l.name)) }];
        if (l.name in B) return [{ k: 'B', n: B[l.name], on: !neg }];
        if (outY(l.name) >= 0) { E.push(where + ' : le RX03T ne peut pas tester l\'état de la sortie « ' + l.name + ' ». Utilisez une variable interne (M1…).'); return null; }
        E.push(where + ' : variable « ' + l.name + ' » inconnue.'); return null;
      }
      return null;
    }
    // littéral testable par saut (mode scrutation) : entrées, variables internes, seuils du compteur, tempo de l'étape
    function pollable(lit, s, where) {
      const l = lit.leaf, neg = !!lit.neg;
      if (l.op === 'var') return simple(lit, where);
      if (l.op === 'timer') {
        if (l.step !== s.num) { E.push(where + ' : temporisation sur une autre étape (X' + l.step + '), non prise en charge par le RX03T.'); return null; }
        return [{ k: 'B', n: getTm(s, l.ms).b, on: !neg }];
      }
      if (l.op === 'cmp') {
        let v = +l.val, op = l.cmp;
        if (neg) op = { '>=': '<', '<': '>=', '>': '<=', '<=': '>', '=': '<>', '<>': '=' }[op];
        const ge = (x) => (x <= 0 ? null : { k: 'B', n: getCnt(x).b, on: true });
        const lt = (x) => (x <= 0 ? { k: 'F' } : { k: 'B', n: getCnt(x).b, on: false });
        switch (op) {
          case '>=': return [ge(v)].filter(Boolean);
          case '>': return [ge(v + 1)].filter(Boolean);
          case '<': return [lt(v)];
          case '<=': return [lt(v + 1)];
          case '=': return [ge(v), lt(v + 1)].filter(Boolean);
          default: E.push(where + ' : la comparaison « différent de » sur le compteur n\'est pas prise en charge.'); return null;
        }
      }
      if (l.op === 'rise' || l.op === 'fall') { E.push(where + ' : front ' + (l.op === 'rise' ? 'montant ↑' : 'descendant ↓') + l.name + ' dans un choix entre plusieurs transitions (ou avec une action conditionnelle), non pris en charge par le RX03T.'); return null; }
      E.push(where + ' : condition non prise en charge.'); return null;
    }

    comps.forEach((g, gi) => {
      const init = g.filter((s) => s.initial);
      if (init.length !== 1) { E.push('Chaque GRAFCET doit avoir une seule étape initiale (' + 'trouvées : ' + (init.length ? init.map((s) => 'X' + s.num).join(', ') : '—') + ').'); return; }
      const outs = (s) => comp.trans.filter((t) => t.up[0] === s.id);
      const preds = (s) => comp.trans.filter((t) => t.down[0] === s.id).map((t) => sById[t.up[0]]);
      // ordre des blocs : parcours depuis l'étape initiale
      const order = [], seen = new Set();
      const visit = (s) => { if (!s || seen.has(s.id)) return; seen.add(s.id); order.push(s); outs(s).forEach((t) => visit(sById[t.down[0]])); };
      visit(init[0]); g.forEach((s) => visit(s));
      // sorties et variables gérées en continu par cette séquence
      const contOf = (s, n) => s.acts.some((a) => a.type === 'cont' && a.name === n);
      const managed = [...new Set(g.flatMap((s) => s.acts.filter((a) => a.type === 'cont' || a.type === 'cond').map((a) => a.name)))];
      const condManaged = new Set(g.flatMap((s) => s.acts.filter((a) => a.type === 'cond').map((a) => a.name)));
      const L = []; // { cmd, para, com } | { label } | { jump: label, k, n, on, com }
      let lab = 0;
      const newLab = () => 'L' + gi + '_' + lab++;
      const setOut = (n, on, why) => {
        if (outY(n) >= 0) L.push({ cmd: C.out, para: outY(n) | (on ? 128 : 0), com: n + (on ? ' = 1' : ' = 0') + (why ? ' (' + why + ')' : '') });
        else if (n in B) L.push({ cmd: C.ctrlB, para: B[n] | (on ? 128 : 0), com: n + (on ? ' = 1' : ' = 0') + (why ? ' (' + why + ')' : '') });
        else E.push('« ' + n + ' » n\'est ni une sortie ni une variable interne.');
      };
      const jumpIfNot = (t, label) => L.push({ jump: label, k: t.k, n: t.n, on: !t.on, com: 'si ' + (t.k === 'X' ? 'X' : 'B') + pad2(t.n) + (t.on ? ' = 0' : ' = 1') + ' : condition fausse' });
      const jumpTo = (label, com) => L.push({ jump: label, k: null, com });
      // termes en ET de tests simples : saute vers « target » si l'un des termes est vrai
      function testTerms(terms, target, com) {
        terms.forEach((term) => {
          if (term.some((t) => t.k === 'F')) return;
          const next = newLab();
          term.forEach((t) => jumpIfNot(t, next));
          jumpTo(target, com);
          L.push({ label: next });
        });
      }
      order.forEach((s, si) => {
        const where = 'Étape X' + s.num;
        L.push({ label: 'S' + s.id, step: s.num });
        // 1) actions à l'activation
        managed.forEach((n) => {
          if (contOf(s, n)) setOut(n, true, 'X' + s.num);
          else if (condManaged.has(n) || preds(s).some((p) => p && contOf(p, n))) setOut(n, false, 'X' + s.num);
        });
        s.acts.forEach((a) => {
          if (a.type === 'set' || a.type === 'reset') setOut(a.name, a.type === 'set', 'mémorisée');
          if (a.type === 'inc') { L.push({ cmd: C.cntIn, para: 65535, com: a.name + ' + 1' }); L.push({ cntInc: true }); }
          if (a.type === 'creset') { L.push({ cmd: C.cntIn, para: 0, com: a.name + ' = 0' }); L.push({ cntReset: true }); }
        });
        const ts = outs(s);
        const conds = s.acts.filter((a) => a.type === 'cond');
        // 2) attente de la transition : directe (commandes d'attente) si une seule transition sans action conditionnelle
        let blocking = ts.length === 1 && !conds.length;
        const plan = blocking ? planBlocking(ts[0], s) : null;
        if (blocking && !plan) blocking = false;
        if (blocking) {
          const t = ts[0], tgt = 'S' + t.down[0];
          plan(L, newLab, jumpIfNot, jumpTo, where + ', transition ' + t.num);
          const nxt = order[si + 1];
          if (!(nxt && nxt.id === t.down[0])) jumpTo(tgt, 'vers X' + sById[t.down[0]].num);
        } else {
          // scrutation : temporisations de l'étape relancées, puis tests en boucle
          const P = newLab();
          const pre = L.length;
          const tests = ts.map((t) => ({ t, terms: termsOf(t.ast, s, where + ', transition ' + t.num) }));
          const ct = conds.map((a) => ({ a, terms: termsOf(a.cond, s, where + ', action « ' + a.name + ' »') }));
          // relance des boucles de temporisation propres à l'étape
          const tms = Object.values(tmHelpers).filter((h) => h.s === s);
          const ins = [];
          tms.forEach((h) => { ins.push({ cmd: C.ctrlB, para: h.b, com: 'B' + pad2(h.b) + ' = 0' }); ins.push({ cmd: C.reset, para: h.k, com: 'relance de la tempo (boucle ' + pad2(h.k + 1) + ')' }); });
          L.splice(pre, 0, ...ins);
          L.push({ label: P });
          ct.forEach(({ a, terms }) => { const on = newLab(), nx = newLab(); testTerms(terms, on, a.name + ' si condition'); setOut(a.name, false, 'condition fausse'); jumpTo(nx); L.push({ label: on }); setOut(a.name, true, 'condition vraie'); L.push({ label: nx }); });
          tests.forEach(({ t, terms }) => testTerms(terms, 'S' + t.down[0], 'transition ' + t.num + ' vers X' + sById[t.down[0]].num));
          if (!ts.length) W.push(where + ' : aucune transition en sortie, le GRAFCET s\'y arrête.');
          jumpTo(P, 'attente des conditions');
        }
      });
      tasks.push({ name: 'GRAFCET ' + (gi + 1) + ' : X' + order.map((s) => s.num).join(', X'), main: true, L });
    });

    // conditions en forme ET/OU de tests simples (mode scrutation)
    function termsOf(ast, s, where) {
      return GC.dnf(ast).map((term) => term.flatMap((lit) => pollable(lit, s, where) || []));
    }
    // attente directe d'une seule transition ; null si elle doit passer en scrutation
    function planBlocking(t, s) {
      const terms = GC.dnf(t.ast), where = 'Étape X' + s.num + ', transition ' + t.num;
      if (!terms.length) return (L, nl, jin, jto) => { const me = nl(); L.push({ label: me }); jto(me, 'condition toujours fausse'); };
      if (terms.length > 1) {
        // OU de littéraux simples sur X00…X06 : une commande « attendre plusieurs entrées »
        const lits = terms.every((tm) => tm.length === 1 && tm[0].leaf.op === 'var') ? terms.map((tm) => simple(tm[0], where)) : null;
        if (lits && lits.every((x) => x && x[0].k === 'X' && x[0].n <= 6) && lits.length <= 4) {
          return (L) => L.push({ cmd: C.waitOr, para: quad(lits.map((x) => x[0])), com: 'attendre ' + lits.map((x) => 'X' + pad2(x[0].n) + (x[0].on ? '=1' : '=0')).join(' OU ') });
        }
        return null;
      }
      const term = terms[0];
      const tms = term.filter((l) => l.leaf.op === 'timer'), cps = term.filter((l) => l.leaf.op === 'cmp');
      const eds = term.filter((l) => l.leaf.op === 'rise' || l.leaf.op === 'fall'), pl = term.filter((l) => l.leaf.op === 'var');
      if (tms.some((l) => l.leaf.step !== s.num || l.neg) || eds.length > 1) return null;
      if (cps.some((l) => l.neg || !['>=', '>', '='].includes(l.leaf.cmp))) return null;
      const plain = pl.map((l) => simple(l, where));
      if (plain.some((x) => !x)) return null;
      const P = plain.map((x) => x[0]);
      return (L, nl, jin, jto) => {
        tms.forEach((l) => L.push({ cmd: C.delay, para: tenth(l.leaf.ms), com: 'tempo ' + GC.fmtMs(l.leaf.ms) + '/X' + s.num }));
        cps.forEach((l) => {
          let v = +l.leaf.val; if (l.leaf.cmp === '>') v++;
          if (l.leaf.cmp === '=') W.push(where + ' : « ' + l.leaf.name + '=' + l.leaf.val + ' » est traduit par « ' + l.leaf.name + '≥' + l.leaf.val + ' » (attente du compteur).');
          if (v > 0) L.push({ cmd: C.cntIn, para: Math.min(65534, v), com: 'attendre ' + l.leaf.name + ' >= ' + v });
        });
        let again = null;
        if (eds.length) {
          const e = eds[0].leaf, x = simple({ leaf: { op: 'var', name: e.name }, neg: false }, where);
          if (!x) return;
          const xi = x[0], first = e.op === 'rise' ? !xi.on : xi.on; // état avant le front
          again = nl(); L.push({ label: again });
          waitOne({ k: xi.k, n: xi.n, on: first }, L, '(avant le front)');
          waitOne({ k: xi.k, n: xi.n, on: !first }, L, (e.op === 'rise' ? 'front montant ' : 'front descendant ') + e.name);
          P.forEach((p) => jin(p, again));
          return;
        }
        if (!P.length) return;
        if (P.length === 1) { waitOne(P[0], L, ''); return; }
        if (P.length <= 4 && P.every((p) => p.k === 'X' && p.n <= 6)) { L.push({ cmd: C.waitAnd, para: quad(P), com: 'attendre ' + P.map((p) => 'X' + pad2(p.n) + (p.on ? '=1' : '=0')).join(' ET ') }); return; }
        const me = nl(); L.push({ label: me }); P.forEach((p) => jin(p, me));
      };
    }
    function waitOne(p, L, why) {
      if (p.k === 'X') L.push({ cmd: C.waitX, para: p.n | (p.on ? 128 : 0), com: 'attendre X' + pad2(p.n) + (p.on ? ' = 1' : ' = 0') + (why ? ' ' + why : '') });
      else L.push({ cmd: C.waitB, para: p.n | (p.on ? 128 : 0), com: 'attendre B' + pad2(p.n) + (p.on ? ' = 1' : ' = 0') + (why ? ' ' + why : '') });
    }
    function quad(ps) { let v = 0; for (let i = 0; i < 4; i++) { const p = ps[i]; v |= (p ? (p.n & 7) | (p.on ? 8 : 0) : 15) << (i * 4); } return v; }

    if (E.length) return res;
    // RAZ du compteur : remettre aussi à zéro les seuils et relancer leurs boucles
    tasks.forEach((tk) => {
      tk.L = tk.L.flatMap((x) => (x.cntInc ? (helpers.some((h) => /^Compteur/.test(h.name)) ? [{ cmd: C.delay, para: 1, com: 'laisse les boucles de seuil se mettre a jour' }] : []) : x.cntReset ? Object.entries(cntHelpers).flatMap(([v, h]) => [{ cmd: C.ctrlB, para: h.b, com: 'B' + pad2(h.b) + ' = 0 (seuil ' + v + ')' }, { cmd: C.reset, para: h.k, com: 'relance du seuil ' + v }]) : [x]));
    });
    helpers.forEach((h) => tasks.push({ name: h.name, main: false, L: h.lines.map(([cmd, para, com]) => ({ cmd, para, com })) }));
    if (tasks.length > MAXT) { E.push('Programme trop grand : ' + tasks.length + ' boucles nécessaires, le RX03T en a 16.'); return res; }
    // résolution des étiquettes → numéros de ligne
    tasks.forEach((tk, ti) => {
      const pos = {}; let n = 0;
      tk.L.forEach((x) => { if (x.label) pos[x.label] = n; else n++; });
      tk.lines = [];
      tk.L.forEach((x) => {
        if (x.label) { if (x.step !== undefined) tk.stepAt = Object.assign(tk.stepAt || {}, { [tk.lines.length]: x.step }); return; }
        if (x.jump) {
          const line = pos[x.jump];
          const cond = x.k === null || x.k === undefined ? 63 : (x.n & 63) | (x.k === 'X' ? 128 : 0) | (x.on ? 64 : 0);
          tk.lines.push([C.jump, ((line & 255) << 8) | cond, x.com || '']);
        } else tk.lines.push([x.cmd, x.para & 65535, x.com || '']);
      });
      if (tk.lines.length > MAXL) E.push('Boucle ' + pad2(ti + 1) + ' : ' + tk.lines.length + ' lignes, le RX03T en accepte 150 au maximum.');
      tk.lines.forEach(([cmd, para], i) => { if (cmd === C.jump && (para >> 8) >= tk.lines.length) E.push('Boucle ' + pad2(ti + 1) + ' : saut hors de la boucle (ligne ' + i + ').'); });
    });
    return res;
  }

  // ------------------------------------------------------------------ texte lisible d'une commande
  function cmdText(cmd, p) {
    const X = (n) => 'X' + pad2(n), Bn = (n) => 'B' + pad2(n);
    switch (cmd) {
      case C.waitX: return 'Attendre ' + X(p & 127) + (p & 128 ? ' activée' : ' désactivée') + ((p >> 8) & 127 ? ' pendant ' + (((p >> 8) & 127) / 10).toLocaleString('fr-FR') + ' s' : '');
      case C.waitB: return 'Attendre ' + Bn(p & 127) + (p & 128 ? ' = 1' : ' = 0');
      case C.delay: return 'Attendre ' + (p / 10).toLocaleString('fr-FR') + ' s';
      case C.out: return 'Sortie Y' + pad2(p & 127) + (p & 256 ? ' basculée' : p & 128 ? ' activée' : ' désactivée');
      case C.ctrlB: return 'Relais interne ' + Bn(p & 127) + (p & 256 ? ' basculé' : p & 128 ? ' = 1' : ' = 0');
      case C.jump: return 'Aller à la ligne ' + String(p >> 8).padStart(3, '0') + ((p & 63) === 63 ? '' : ' si ' + ((p & 128) ? X(p & 63) : Bn(p & 63)) + ((p & 64) ? ' = 1' : ' = 0'));
      case C.waitAnd: case C.waitOr: { const a = []; for (let i = 0; i < 4; i++) { const v = (p >> (i * 4)) & 15; if (v !== 15) a.push(X(v & 7) + (v & 8 ? ' = 1' : ' = 0')); } return 'Attendre ' + a.join(cmd === C.waitAnd ? ' ET ' : ' OU '); }
      case C.reset: return p === 255 ? 'Réinitialiser toutes les boucles' : 'Réinitialiser la boucle ' + pad2(p + 1);
      case C.pause: return ((p & 128) ? 'Pause' : 'Reprise') + ' de ' + ((p & 127) === 127 ? 'toutes les boucles' : 'la boucle ' + pad2((p & 127) + 1));
      case C.cntX: return p ? 'Attendre comptage X00 ≥ ' + p : 'Comptage X00 = 0';
      case C.cntIn: return p === 0 ? 'Compteur interne = 0' : p === 65535 ? 'Compteur interne + 1' : 'Attendre compteur interne ≥ ' + p;
    }
    return 'Commande ' + cmd;
  }
  function listing(res, comp) {
    const out = [];
    if (res.errors.length) return res.errors.map((e) => '⚠ ' + e).join('\n');
    out.push('Programme pour l\'automate RX03T : ' + res.tasks.length + ' boucle(s) sur 16, ' + res.bits.length + ' relais interne(s) sur 24.');
    const al = res.al;
    out.push('Entrées : ' + comp.inputs.map((n) => n + ' → ' + al.in[n]).join(', ') + (comp.inputs.length ? '' : '—'));
    out.push('Sorties : ' + comp.outputs.map((n) => n + ' → ' + al.out[n]).join(', ') + (comp.outputs.length ? '' : '—'));
    if (res.bits.length) out.push('Relais internes : ' + res.bits.map((w, i) => 'B' + pad2(i) + ' ' + w).join(', '));
    res.warnings.forEach((w) => out.push('⚠ ' + w));
    res.tasks.forEach((tk, i) => {
      out.push('');
      out.push('Loop_' + pad2(i + 1) + ' — ' + (tk.main ? 'GRAFCET' : 'boucle auxiliaire') + ' : ' + tk.name);
      tk.lines.forEach(([cmd, para, com], j) => {
        const st = tk.stepAt && tk.stepAt[j] !== undefined ? '   ◄ étape X' + tk.stepAt[j] : '';
        out.push('  ' + String(j).padStart(3, '0') + '  ' + cmdText(cmd, para).padEnd(44) + (com ? ' ; ' + com : '') + st);
      });
    });
    return out.join('\n');
  }

  // ------------------------------------------------------------------ image mémoire et fichier .mrx
  function image(res, version) {
    const b = new Uint8Array(SIZE);
    [80, 81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 91].forEach((v, i) => (b[i] = v));
    const v = new TextEncoder().encode(ascii(version || '').slice(0, 9));
    b.set(v, 12);
    b[24] = 1; b[34] = 1;
    for (let f = 0; f < 22; f++) b[40 + f * 2] = 16;
    res.tasks.forEach((tk, n) => {
      const k = 1024 + n * 512, L = tk.lines;
      if (L.length) b[k] = 10;
      b[k + 1] = L.length & 255; b[k + 2] = L.length >> 8;
      L.slice(0, MAXL).forEach(([cmd, para], s) => { b[k + 62 + s * 3] = cmd; b[k + 63 + s * 3] = para & 255; b[k + 64 + s * 3] = (para >> 8) & 255; });
    });
    return b;
  }
  function mrx(res, version) {
    const img = image(res, version);
    let com = '';
    for (let t = 0; t < 16; t++) {
      const tk = res.tasks[t];
      const cl = (x) => ascii(x).replace(/\|/g, '/').slice(0, 40);
      com += t + '|A|' + (tk ? cl(tk.name) : '') + '\r\n';
      (tk ? tk.lines : []).forEach(([, , c], i) => (com += t + '|' + i + '|' + cl(c) + '\r\n'));
    }
    const tail = new TextEncoder().encode('\r\nAAAA5555\r\n' + com);
    const f = new Uint8Array(img.length + tail.length); f.set(img); f.set(tail, img.length);
    return f;
  }

  // ------------------------------------------------------------------ USB HID
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  function frame(cmd, data) {
    const f = new Uint8Array(64);
    f[0] = 0xaa; f[1] = cmd; f[2] = data.length; f.set(data, 3);
    let s = 0; for (let i = 1; i < data.length + 3; i++) s = (s + f[i]) & 255;
    f[data.length + 3] = s ^ 255; return f;
  }
  function check(r) {
    if (r[0] !== 0xaa || r[2] > 60) return false;
    let s = 0; for (let i = 1; i < r[2] + 3; i++) s = (s + r[i]) & 255;
    return r[r[2] + 3] === (s ^ 255);
  }
  async function open() {
    if (!(typeof navigator !== 'undefined' && 'hid' in navigator)) throw new Error('NOHID');
    let d = (await navigator.hid.getDevices()).find((x) => x.vendorId === 0x0510 && x.productId === 5);
    if (!d) { try { d = (await navigator.hid.requestDevice({ filters: [{ vendorId: 0x0510, productId: 5 }] }))[0]; } catch (e) { d = null; } }
    if (!d) throw new Error('NODEV');
    if (!d.opened) await d.open();
    const q = [];
    d.oninputreport = (e) => { const r = new Uint8Array(e.data.buffer); if (check(r)) q.push(r); };
    return {
      async ask(cmd, data, want, to) {
        q.length = 0;
        await d.sendReport(0, frame(cmd, data));
        const t0 = Date.now();
        while (Date.now() - t0 < (to || 1500)) { const i = q.findIndex((r) => r[1] === want); if (i >= 0) return q.splice(i, 1)[0]; await sleep(5); }
        return null;
      },
      async close() { d.oninputreport = null; try { await d.close(); } catch (e) { /* rien */ } },
    };
  }
  const txt = (a) => new TextDecoder().decode(new Uint8Array(a)).replace(/\0/g, '').trim();
  async function info(io) {
    const r = await io.ask(3, [0, 0, 0], 0x83);
    if (!r) return null;
    return { boot: txt(r.slice(3, 12)), name: txt(r.slice(12, 28)), app: txt(r.slice(28, 37)), user: txt(r.slice(37, 46)), type: ((r[47] << 8) | r[46]).toString(16).toUpperCase().padStart(4, '0'), active: !!(r[48] & 1) };
  }
  async function download(io, img, prog) {
    const total = Math.ceil(img.length / 52);
    let idx = 0;
    for (let guard = 0; guard < total * 3; guard++) {
      const n = Math.min(52, img.length - idx * 52);
      const r = await io.ask(4, [total & 255, total >> 8, idx & 255, idx >> 8, ...img.slice(idx * 52, idx * 52 + n)], 0x84, 2000);
      if (!r) throw new Error('NOANSWER ' + idx);
      if (r[3] === 1) throw new Error('TXERR ' + idx);
      const next = r[4] | (r[5] << 8);
      prog && prog(Math.min(1, next / total), 'Envoi ' + Math.min(next, total) + ' / ' + total);
      if (next >= total) return total;
      idx = next;
    }
    throw new Error('ABORT');
  }
  // transfert complet : lecture des informations, envoi, relecture de la version
  async function transfer(res, version, prog) {
    const io = await open();
    try {
      prog && prog(0, 'Lecture des informations de l\'automate…');
      const i = await info(io);
      if (!i) throw new Error('NOINFO');
      await download(io, image(res, version), prog);
      const j = await info(io);
      return { before: i, after: j };
    } finally { await io.close(); }
  }
  return { compile, listing, cmdText, image, mrx, transfer, info, open, frame, check, addresses, C };
})();
