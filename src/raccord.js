/* =====================================================================
   GRAFCET DUO — schéma de raccordement de l'automate
   Symboles : bibliothèque de PDF DUO (fil horizontal, NO sous le fil),
   tournés de 90° pour les fils verticaux (lame et tête à gauche).
   ===================================================================== */
const Raccord = (function () {
  'use strict';
  const SYM = Object.assign({}, typeof PDFDUO_SYMBOLS !== 'undefined' ? PDFDUO_SYMBOLS : {}, typeof EXTRA_SYMBOLS !== 'undefined' ? EXTRA_SYMBOLS : {});
  const FONT = 'Helvetica, Arial, sans-serif';
  const ON = '#15803d', INK = '#111827', MUT = '#64748b';
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // composants proposés
  const IN_COMPS = [
    ['bp_no', 'Bouton poussoir NO'], ['bp_nf', 'Bouton poussoir NF'], ['au', 'Arrêt d\'urgence (NF)'], ['inter_maintenu', 'Commutateur'],
    ['fc_no', 'Fin de course à galet NO'], ['fc_nf', 'Fin de course à galet NF'], ['ils', 'Capteur magnétique ILS'],
    ['ind', 'Détecteur inductif (3 fils)'], ['cap', 'Détecteur capacitif (3 fils)'], ['photo', 'Détecteur photoélectrique / infrarouge (3 fils)'], ['pir', 'Détecteur de mouvement (3 fils)'],
    ['ultrason', 'Détecteur à ultrasons (3 fils)'], ['flotteur', 'Interrupteur à flotteur'], ['pressostat', 'Pressostat'], ['thermostat', 'Thermostat'],
  ];
  const OUT_COMPS = [['km', 'Bobine de contacteur KM'], ['ev', 'Bobine d\'électrovanne (vérin)'], ['voyant', 'Voyant'], ['sonnerie', 'Sonnerie / klaxon']];
  const OUT_SYM = { km: 'bobine_km', ev: 'ev_bobine', voyant: 'voyant_marche', sonnerie: 'sonnerie' };
  const SUPPLIES = [['tr230', '24 V ∼ par transformateur 230 V / 24 V'], ['tr400', '24 V ∼ par transformateur 400 V / 24 V'], ['dc', '24 V ⎓ (alimentation de l\'automate)'], ['ac230', '230 V ∼ direct']];

  function guessIn(n) {
    const s = n.toLowerCase();
    if (/^(au|aru|urg)/.test(s)) return 'au';
    if (/^(ar$|arr|stop)/.test(s)) return 'bp_nf';
    if (/^(bp|dcy|marche|ma$|m$|rc$|start|valid|acq)/.test(s)) return 'bp_no';
    if (/^ils/.test(s)) return 'ils';
    if (/^(ind)/.test(s)) return 'ind';
    if (/^(cap)/.test(s)) return 'cap';
    if (/^(ir|cel|photo|bar)/.test(s)) return 'photo';
    if (/^(pir|pres|det|mvt)/.test(s)) return 'pir';
    if (/^(flot|niv)/.test(s)) return 'flotteur';
    if (/^(pss|press)/.test(s)) return 'pressostat';
    if (/^(th|temp)/.test(s)) return 'thermostat';
    if (/^(us|ultra)/.test(s)) return 'ultrason';
    return 'fc_no';
  }
  function guessOut(n) {
    if (/^K[MA]/i.test(n)) return 'km';
    if (/^H/i.test(n)) return 'voyant';
    if (/^(Y|EV)|[+-]$/i.test(n)) return 'ev';
    if (/^(SIR|KL|SON|BZ)/i.test(n)) return 'sonnerie';
    return 'km';
  }
  const compOf = (mp, n, isIn) => (mp.comp && mp.comp[n]) || (isIn ? guessIn(n) : guessOut(n));

  // ---- placement des symboles
  function body(id, col) { const s = SYM[id]; return s ? s.b.replace(/CC/g, col) : ''; }
  function g(col, inner, extra) { return '<g fill="none" stroke="' + col + '" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"' + (extra || '') + '>' + inner + '</g>'; }
  // fil vertical : borne d'entrée en haut (x, y), sortie en (x, y + 40)
  function symV(id, x, y, col) { return '<g transform="translate(' + (x + 10) + ',' + y + ') rotate(90)">' + g(col, body(id, col)) + '</g>'; }
  function symH(id, x, y, col) { return '<g transform="translate(' + x + ',' + (y - 10) + ')">' + g(col, body(id, col)) + '</g>'; }
  function symAt(id, x, y, col) { return '<g transform="translate(' + x + ',' + y + ')">' + g(col, body(id, col)) + '</g>'; }
  const wire = (pts, col, w) => '<path d="M' + pts.map((p) => p[0] + ' ' + p[1]).join(' L') + '" fill="none" stroke="' + (col || INK) + '" stroke-width="' + (w || 1.3) + '" stroke-linejoin="round"/>';
  const dot = (x, y) => '<circle cx="' + x + '" cy="' + y + '" r="2.3" fill="' + INK + '"/>';
  const txt = (x, y, s, size, opts) => '<text x="' + x + '" y="' + y + '" font-size="' + (size || 8) + '" font-family="' + FONT + '" fill="' + ((opts && opts.col) || INK) + '"' + (opts && opts.anchor ? ' text-anchor="' + opts.anchor + '"' : '') + (opts && opts.bold ? ' font-weight="700"' : '') + '>' + esc(s) + '</text>';
  const screw = (x, y) => '<circle cx="' + x + '" cy="' + y + '" r="5.5" fill="#d1d5db" stroke="#4b5563" stroke-width="1"/><path d="M' + (x - 3.2) + ' ' + (y + 3.2) + 'L' + (x + 3.2) + ' ' + (y - 3.2) + '" stroke="#4b5563" stroke-width="1.2"/>';

  // ------------------------------------------------------------------
  function draw(comp, mp, al, probe, title) {
    mp = mp || {};
    const model = al.model || {};
    const supply = mp.outSupply || 'tr230';
    const P = [];
    // bornes
    const insT = model.in ? model.in.slice() : uniq(comp.inputs.map((n) => al.in[n]).filter((x) => x && x !== '—'));
    const outsT = model.out ? model.out.slice() : uniq(comp.outputs.map((n) => al.out[n]).filter((x) => x && x !== '—'));
    const varIn = {}, varOut = {};
    comp.inputs.forEach((n) => { if (al.in[n]) varIn[al.in[n]] = n; });
    comp.outputs.forEach((n) => { if (al.out[n]) varOut[al.out[n]] = n; });
    const PI = 52, PO = 76;
    const x0 = 330;
    const xT = (i) => x0 + 40 + i * PI;                 // borne du haut (+, −, entrées)
    const xQ1 = (j) => x0 + 40 + j * PO, xQ2 = (j) => xQ1(j) + 30;
    const nTop = 2 + insT.length;
    const x1 = Math.max(xT(nTop - 1) + 40, xQ2(outsT.length - 1) + 40, x0 + 330);
    const RAILP = 46, RAILM = 66, SY = 140, TOPY = 262, BOX0 = 244, BOX1 = 446, BOTY = 428, BUS = 492, ILK = 520, COIL = 580, RET = 676;
    const any3 = comp.inputs.some((n) => SYM[compOf(mp, n, true)] && SYM[compOf(mp, n, true)].three);
    const isOn = (name, isIn) => (probe ? (isIn ? !!probe.inputs[name] : !!probe.vals[name]) : false);

    // ---------------- alimentation de l'automate (230 V ∼ → 24 V ⎓)
    const NX = 46, LX = 66;
    P.push(txt(NX, 14, 'N', 9, { anchor: 'middle', bold: true }), txt(LX, 14, 'L', 9, { anchor: 'middle', bold: true }), txt(LX + 14, 14, '230 V ∼ 50 Hz', 8));
    P.push(wire([[NX, 18], [NX, 40]]), wire([[LX, 18], [LX, 40]]));
    P.push(symAt('pia_fn', NX - 20, 40, INK), txt(NX - 26, 66, 'Q1', 9, { anchor: 'end', bold: true }), txt(NX - 26, 76, '2 A', 7, { anchor: 'end', col: MUT }));
    const tapN = 112, tapL = 106;
    // vers G1
    P.push(wire([[NX, 100], [NX, tapN], [150, tapN], [150, 128]]), dot(NX, tapN));
    P.push(wire([[LX, 100], [LX, tapL], [180, tapL], [180, 128]]), dot(LX, tapL));
    P.push('<rect x="130" y="128" width="80" height="56" rx="3" fill="#fff" stroke="' + INK + '" stroke-width="1.4"/>');
    P.push(txt(170, 146, 'G1', 9, { anchor: 'middle', bold: true }), txt(170, 158, 'Alimentation', 7, { anchor: 'middle' }), txt(170, 168, '230 V ∼ / 24 V ⎓', 7, { anchor: 'middle' }));
    P.push(txt(146, 138, 'N', 6, { col: MUT }), txt(176, 138, 'L', 6, { col: MUT }), txt(214, RAILP + 2 + 0, '', 6));
    // sorties de G1 vers les barres + et −
    P.push(wire([[210, 146], [222, 146], [222, RAILP], [x0 - 10, RAILP]]), txt(214, 143, '+', 8, { bold: true }));
    P.push(wire([[210, 168], [234, 168], [234, RAILM], [xT(1), RAILM]]), txt(214, 178, '−', 9, { bold: true }));
    // + automate par F2, entrées par F3
    P.push(wire([[x0 - 10, RAILP], [xT(0), RAILP]]), dot(xT(0), RAILP));
    P.push(wire([[xT(0), RAILP], [xT(0), 150]]), symV('fusible', xT(0), 150, INK), wire([[xT(0), 190], [xT(0), TOPY - 6]]));
    P.push(txt(xT(0) + 9, 168, 'F2', 8, { bold: true }), txt(xT(0) + 9, 177, '1 A', 7, { col: MUT }));
    P.push(wire([[xT(1), RAILM], [xT(1), TOPY - 6]]), dot(xT(1), RAILM));
    P.push(txt(xT(0) - 6, RAILP - 5, '+24 V', 8, { anchor: 'end', bold: true }), txt(246, RAILM - 4, '0 V', 8, { bold: true }));
    // barre des entrées (après F3)
    const fx = xT(1) + 8;
    P.push(wire([[xT(0), RAILP], [fx, RAILP]]), symH('fusible', fx, RAILP, INK), txt(fx + 20, RAILP - 9, 'F3', 8, { anchor: 'middle', bold: true }), txt(fx + 20, RAILP + 15, '0,5 A', 7, { anchor: 'middle', col: MUT }));
    const railEnd = Math.max(xT(nTop - 1) + 20, fx + 60);
    P.push(wire([[fx + 40, RAILP], [railEnd, RAILP]]), txt(railEnd + 4, RAILP + 3, '+24 V entrées', 7, { col: MUT }));
    if (any3) P.push(wire([[xT(1), RAILM], [railEnd, RAILM]]), txt(railEnd + 4, RAILM + 3, '0 V capteurs', 7, { col: MUT }));

    // ---------------- entrées
    insT.forEach((t, i) => {
      const x = xT(i + 2), n = varIn[t];
      if (!n) { P.push(txt(x, TOPY - 14, 'nc', 7, { anchor: 'middle', col: MUT })); return; }
      const cid = compOf(mp, n, true), s = SYM[cid];
      const on = isOn(n, true), col = on ? ON : INK;
      P.push(wire([[x, RAILP], [x, SY]]), dot(x, RAILP), symV(cid, x, SY, col), wire([[x, SY + 40], [x, TOPY - 6]], on ? ON : INK, on ? 2 : 1.3));
      P.push(txt(x + 8, SY + 16, n, 9, { bold: true, col }), txt(x + 8, SY + 26, t, 7, { col: MUT }));
      if (s && s.three) {
        // capteur 3 fils : BN (+), BK (signal), BU (0 V)
        P.push(wire([[x - 27, SY + 19], [x - 34, SY + 19], [x - 34, RAILM]], '#2563eb', 1.1), dot(x - 34, RAILM));
        P.push(txt(x - 32, SY + 31, 'BU', 6, { col: '#2563eb' }), txt(x + 3, SY - 4, 'BN', 6, { col: '#92400e' }), txt(x + 3, SY + 52, 'BK', 6, { col: MUT }));
      }
    });

    // ---------------- automate « réaliste »
    P.push('<rect x="' + x0 + '" y="' + BOX0 + '" width="' + (x1 - x0) + '" height="' + (BOX1 - BOX0) + '" rx="8" fill="#f3f4f6" stroke="#6b7280" stroke-width="1.6"/>');
    P.push('<rect x="' + (x0 + 6) + '" y="' + (BOX0 + 6) + '" width="' + (x1 - x0 - 12) + '" height="34" rx="4" fill="#e5e7eb" stroke="#9ca3af"/>');
    P.push('<rect x="' + (x0 + 6) + '" y="' + (BOX1 - 40) + '" width="' + (x1 - x0 - 12) + '" height="34" rx="4" fill="#e5e7eb" stroke="#9ca3af"/>');
    ['+', '−'].concat(insT).forEach((t, i) => { P.push(screw(xT(i), TOPY), txt(xT(i), TOPY + 20, t, 8, { anchor: 'middle', bold: true })); });
    P.push(txt(xT(0) + 26, TOPY + 31, '24 V DC', 7, { anchor: 'middle', col: '#374151' }));
    if (insT.length) {
      const an = model.analog || [];
      const firstAn = insT.findIndex((t) => an.includes(t));
      const nDig = firstAn < 0 ? insT.length : firstAn;
      if (nDig) P.push(txt((xT(2) + xT(2 + nDig - 1)) / 2, TOPY + 31, 'Entrées ' + insT[0] + '…' + insT[nDig - 1] + ' : 24 V DC', 7, { anchor: 'middle', col: '#374151' }));
      if (firstAn >= 0) P.push(txt((xT(2 + firstAn) + xT(2 + insT.length - 1)) / 2, TOPY + 31, insT[firstAn] + '…' + insT[insT.length - 1] + ' : analogique ou 24 V DC', 7, { anchor: 'middle', col: '#374151' }));
    }
    // écran : état des entrées / sorties comme sur l'afficheur
    const lx = x0 + 22, ly = BOX0 + 62, lw = Math.min(250, x1 - x0 - 160);
    P.push('<rect x="' + lx + '" y="' + ly + '" width="' + lw + '" height="64" rx="3" fill="#cfe8cf" stroke="#4b5563"/>');
    const dig = (list, varOf, isIn, y) => {
      let x = lx + 10;
      list.forEach((t) => {
        const n = varOf[t], v = n ? isOn(n, isIn) : false, ch = t.slice(1);
        if (v) P.push('<rect x="' + (x - 1) + '" y="' + (y - 9) + '" width="10" height="12" fill="#1f2937"/>');
        P.push(txt(x + 4, y, ch, 9, { anchor: 'middle', col: v ? '#cfe8cf' : '#1f2937', bold: true }));
        x += 13;
      });
    };
    dig(insT, varIn, true, ly + 18);
    P.push(txt(lx + lw - 8, ly + 38, probe ? 'RUN' : 'STOP', 8, { anchor: 'end', bold: true, col: '#1f2937' }));
    dig(outsT, varOut, false, ly + 56);
    const bx = lx + lw + 26;
    P.push(txt(bx, ly + 4, (model.brand || '') + (model.range ? ' · ' + model.range : ''), 8, { bold: true, col: '#374151' }));
    P.push(txt(bx, ly + 16, model.ref || (model.label || '').split(' — ')[0], 8, { col: '#374151' }));
    ['#3b82f6', '#3b82f6', '#3b82f6', '#3b82f6', '#10b981'].forEach((c, i) => P.push('<circle cx="' + (bx + 8 + i * 22) + '" cy="' + (ly + 44) + '" r="7" fill="' + c + '" stroke="#1f2937" stroke-width="0.8"/>'));
    // sorties relais
    outsT.forEach((t, j) => {
      const a = xQ1(j), b = xQ2(j);
      P.push(screw(a, BOTY), screw(b, BOTY), txt((a + b) / 2, BOTY - 26, t, 8, { anchor: 'middle', bold: true }));
      const n = varOut[t], on = n ? isOn(n, false) : false;
      P.push('<path d="M' + a + ' ' + (BOTY - 10) + 'V' + (BOTY - 16) + 'H' + (a + 8) + 'M' + (b - 8) + ' ' + (BOTY - 16) + 'H' + b + 'V' + (BOTY - 10) + 'M' + (b - 8) + ' ' + (BOTY - 16) + (on ? 'L' + (a + 8) + ' ' + (BOTY - 16) : 'L' + (a + 9) + ' ' + (BOTY - 22)) + '" fill="none" stroke="' + (on ? ON : '#374151') + '" stroke-width="1.2"/>');
      P.push(txt(a, BOTY + 16, '1', 6, { anchor: 'middle', col: MUT }), txt(b, BOTY + 16, '2', 6, { anchor: 'middle', col: MUT }));
    });
    P.push(txt(x1 - 10, BOX1 - 46, 'Sorties relais 8 A', 7, { anchor: 'end', col: '#374151' }));

    // ---------------- alimentation des sorties
    const sup = {}; // {bus: [x,y], ret: [x,y], label}
    if (supply === 'tr230' || supply === 'tr400') {
      const TX = 46, TY = 470;
      if (supply === 'tr230') {
        P.push(wire([[NX, tapN], [NX, TY + 10]]), wire([[LX, tapL], [LX, TY - 20], [TX + 40, TY - 20], [TX + 40, TY + 10]]));
        P.push(txt(TX + 46, TY + 4, '230 V / 24 V', 7, { col: MUT }));
      } else {
        P.push(txt(TX, 330, 'L1', 9, { bold: true, anchor: 'middle' }), txt(TX + 20, 330, 'L2', 9, { bold: true, anchor: 'middle' }), txt(TX + 32, 330, '400 V', 8));
        P.push(wire([[TX, 334], [TX, 350]]), wire([[TX + 20, 334], [TX + 20, 350]]));
        P.push(symAt('ccpf_2', TX - 20, 350, INK));
        P.push(wire([[TX, 410], [TX, TY + 10]]), wire([[TX + 20, 410], [TX + 20, TY - 20], [TX + 40, TY - 20], [TX + 40, TY + 10]]));
        P.push(txt(TX - 10, 384, 'Q2', 9, { anchor: 'end', bold: true }), txt(TX + 46, TY + 4, '400 V / 24 V', 7, { col: MUT }));
      }
      P.push(symAt('transfo_cmd', TX, TY, INK), txt(TX - 6, TY + 22, 'T1', 9, { anchor: 'end', bold: true }));
      P.push(wire([[TX + 40, TY + 30], [TX + 40, BUS]]), wire([[TX, TY + 30], [TX, RET]]));
      sup.from = [TX + 40, BUS]; sup.retFrom = [TX, RET]; sup.lab = ['24 V ∼', '0 V ∼'];
    } else if (supply === 'dc') {
      P.push(wire([[300, RAILP], [300, BUS]]), dot(300, RAILP), wire([[286, RAILM], [286, RET]]), dot(286, RAILM));
      sup.from = [300, BUS]; sup.retFrom = [286, RET]; sup.lab = ['+24 V', '0 V'];
    } else {
      P.push(wire([[LX, tapL], [LX, BUS]]), wire([[NX, tapN], [NX, RET]]));
      sup.from = [LX, BUS]; sup.retFrom = [NX, RET]; sup.lab = ['L', 'N'];
    }
    const used = outsT.map((t, j) => ({ t, j, n: varOut[t] })).filter((o) => o.n);
    const lastX = used.length ? xQ2(used[used.length - 1].j) : x0 + 60;
    // fusible F4 puis commun
    const f4x = Math.max(sup.from[0] + 20, 120);
    P.push(wire([sup.from, [f4x, BUS]]), symH('fusible', f4x, BUS, INK), txt(f4x + 20, BUS - 9, 'F4', 8, { anchor: 'middle', bold: true }), txt(f4x + 20, BUS + 15, '2 A', 7, { anchor: 'middle', col: MUT }));
    P.push(wire([[f4x + 40, BUS], [Math.max(lastX - 30, f4x + 60), BUS]]), txt(f4x + 44, BUS - 4, sup.lab[0], 8, { bold: true }));
    P.push(wire([sup.retFrom, [lastX + 20, RET]]), txt(lastX + 24, RET + 3, sup.lab[1], 8, { bold: true }));
    // charges
    const locks = mp.locks || {};
    const coilX = {};
    used.forEach(({ t, j, n }) => {
      const a = xQ1(j), b = xQ2(j);
      P.push(wire([[a, BOTY + 6], [a, BUS]]), dot(a, BUS));
      const cid = compOf(mp, n, false), on = isOn(n, false), col = on ? ON : INK;
      const lk = locks[n];
      let y = BOTY + 6;
      if (lk && lk.with && comp.outputs.includes(lk.with)) {
        P.push(wire([[b, y], [b, ILK]]));
        const lon = !isOn(lk.with, false);
        P.push(symV('contact_nf_6162', b, ILK, INK), txt(b + 8, ILK + 18, lk.with, 8, { bold: true }), txt(b + 8, ILK + 27, '61-62', 6, { col: MUT }));
        y = ILK + 40;
        P.push(wire([[b, y], [b, COIL]], probe && on && lon ? ON : INK));
      } else P.push(wire([[b, y], [b, COIL]], on ? ON : INK, on ? 2 : 1.3));
      P.push(symV(OUT_SYM[cid] || 'bobine_km', b, COIL, col), wire([[b, COIL + 40], [b, RET]], on ? ON : INK), dot(b, RET));
      P.push(txt(b + 12, COIL + 10, n, 9, { bold: true, col }), txt(b + 12, COIL + 36, { km: 'bobine', ev: 'électrovanne', voyant: 'voyant', sonnerie: 'sonnerie' }[cid] || '', 6, { col: MUT }));
      if (cid === 'km' || cid === 'ev') P.push(txt(b - 5, COIL - 2, 'A1', 6, { anchor: 'end', col: MUT }), txt(b - 5, COIL + 47, 'A2', 6, { anchor: 'end', col: MUT }));
      coilX[n] = b;
    });
    // verrouillages mécaniques (▽ centré entre les deux bobines)
    const done = {};
    Object.keys(locks).forEach((n) => {
      const lk = locks[n];
      if (!lk || !lk.meca || !coilX[n] || !coilX[lk.with]) return;
      const k = [n, lk.with].sort().join('|');
      if (done[k]) return; done[k] = 1;
      const a = Math.min(coilX[n], coilX[lk.with]) + 10, b = Math.max(coilX[n], coilX[lk.with]) - 10, m = (a + b) / 2, y = COIL + 20;
      P.push('<path d="M' + a + ' ' + y + 'H' + (m - 7) + 'M' + (m + 7) + ' ' + y + 'H' + b + '" stroke="' + INK + '" stroke-width="1.2" stroke-dasharray="3 2.5"/>');
      P.push('<path d="M' + (m - 7) + ' ' + (y - 5) + 'H' + (m + 7) + 'L' + m + ' ' + (y + 6) + 'Z" fill="none" stroke="' + INK + '" stroke-width="1.3"/>');
    });
    // cartouche
    const W = Math.max(x1 + 120, lastX + 90, railEnd + 110), H = RET + 40;
    P.push(txt(W - 12, H - 12, 'Schéma de raccordement' + (title ? ' — ' + title : ''), 9, { anchor: 'end', bold: true }));
    P.push(txt(W - 12, H - 2, 'GRAFCET DUO — symboles PDF DUO', 6, { anchor: 'end', col: MUT }));
    return { svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" width="' + W * 1.5 + '" height="' + H * 1.5 + '" font-family="' + FONT + '"><rect width="' + W + '" height="' + H + '" fill="#fff"/>' + P.join('') + '</svg>', w: W, h: H };
  }
  function uniq(a) { return [...new Set(a)]; }
  return { draw, IN_COMPS, OUT_COMPS, SUPPLIES, compOf, guessIn, guessOut };
})();
