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
    ['ind', 'Détecteur inductif (3 fils)'], ['cap', 'Détecteur capacitif (3 fils)'], ['ind2', 'Détecteur inductif (2 fils)'], ['cap2', 'Détecteur capacitif (2 fils)'], ['photo', 'Détecteur photoélectrique / infrarouge (3 fils)'], ['pir', 'Détecteur de mouvement (3 fils)'],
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
  const S3 = { ind: 'ind3', cap: 'cap3', photo: 'photo3', pir: 'pir3', ultrason: 'us3' };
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

  // ------------------------------------------------------------------ face avant de l'automate, selon la marque
  // o = { top:[{x,t}], outs:[{a,b,t,on}], ins:[repères], inOn(t), outOn(t), run } — coordonnées locales, boîtier de 0 à H
  const STY = {
    Schneider: { body: '#eef0f1', edge: '#7b8790', strip: '#dfe3e6', acc: '#3dcd58', lcd: '#cfe8cf', key: '#4b5563', name: 'Zelio Logic' },
    Crouzet: { body: '#f6f7f9', edge: '#8190a0', strip: '#e3e8ee', acc: '#0067b1', lcd: '#d6e6cd', key: '#0067b1', name: 'millenium 3' },
    Siemens: { body: '#d9dde1', edge: '#6e7a84', strip: '#c6ccd2', acc: '#009999', lcd: '#c8dcc2', key: '#5b6670', name: 'LOGO!' },
  };
  const SUPTXT = { dc: '24 V DC', ac: '100-240 V AC', logo: '12/24 V DC', rx: '12-24 V DC' };
  const supPins = (model) => ({ ac: ['L', 'N'], logo: ['L+', 'M'], rx: ['VCC', 'GND', 'GND', 'XCOM'] }[(model && model.sup) || 'dc'] || ['+', '−']);
  // bornes du bas : sorties relais (2 bornes chacune) ou sorties transistor (1 borne + communs YCOM par groupe de 4)
  function botPins(model, outs) {
    if (model && model.outT === 'npn') {
      const L = [];
      outs.forEach((t, j) => { if (j % 4 === 0) L.push({ t: 'YCOM', com: true }); L.push({ t }); });
      return L;
    }
    return null;
  }
  // automate « carte » RX03T : boîtier beige, plaque bleue, borniers verts
  function faceRX(model, W, H, o) {
    const t = (x, y, s2, sz, op) => txt(x, y, s2, sz, Object.assign({ col: '#1f2937' }, op || {}));
    const lab = (x, y, s2, bg, fg) => '<rect x="' + (x - 15) + '" y="' + (y - 8) + '" width="30" height="11" fill="' + bg + '" stroke="#1f2937" stroke-width=".6"/>' + t(x, y, s2, 6.5, { anchor: 'middle', bold: true, col: fg });
    let s = '<rect x="0" y="0" width="' + W + '" height="' + H + '" rx="6" fill="#ebe5d6" stroke="#9c937f" stroke-width="1.6"/>';
    s += '<rect x="6" y="4" width="' + (W - 12) + '" height="28" rx="3" fill="#3fae5a" stroke="#1f6e35" stroke-width=".8"/><rect x="6" y="' + (H - 32) + '" width="' + (W - 12) + '" height="28" rx="3" fill="#3fae5a" stroke="#1f6e35" stroke-width=".8"/>';
    s += '<rect x="10" y="36" width="' + (W - 20) + '" height="' + (H - 72) + '" fill="#bfe3f2" stroke="#7fb3c9"/>';
    o.top.forEach((p) => { s += screw(p.x, 18) + lab(p.x, 47, p.t, p.t === 'VCC' ? '#dc2626' : /GND|COM/.test(p.t) ? '#1f2937' : '#e0f2fe', /VCC|GND|COM/.test(p.t) ? '#fff' : '#1f2937'); });
    const ins = o.top.filter((p) => /^X\d/.test(p.t));
    if (ins.length) s += t((ins[0].x + ins[ins.length - 1].x) / 2, 62, 'Entrées NPN : contact entre X et XCOM (0 V)', 6.5, { anchor: 'middle', col: '#374151' });
    s += t((o.top[0].x + o.top[1].x) / 2, 62, SUPTXT.rx, 6.5, { anchor: 'middle', col: '#374151' });
    // voyants
    const led = (x, y, on, name) => '<circle cx="' + x + '" cy="' + y + '" r="3.2" fill="' + (on ? '#ef4444' : '#f5c2d8') + '" stroke="#9d5b78" stroke-width=".5"/>' + t(x, y + 10, name, 5.5, { anchor: 'middle' });
    s += led(26, 76, true, 'PWR').replace('#f5c2d8', '#ef4444');
    o.ins.forEach((n, i) => { s += led(56 + i * 22, 76, o.inOn(n), n); });
    (o.bot || []).filter((q) => !q.com).forEach((q, i) => { s += led(56 + i * 22, 98, q.on, q.t); });
    s += led(W - 120, 76, !!o.run, 'RUN').replace('#f5c2d8', o.run ? '#22c55e' : '#f5c2d8') + led(W - 120, 98, false, 'ERR');
    s += t(W - 140, 92, 'RX03T', 10, { anchor: 'end', bold: true }) + '<rect x="' + (W - 64) + '" y="68" width="48" height="40" fill="#bfe3f2" stroke="#1f2937"/>' + t(W - 40, 93, 'USB', 10, { anchor: 'middle', bold: true });
    (o.bot || []).forEach((q) => {
      const y = H - 18;
      s += screw(q.x, y) + lab(q.x, y - 22, q.t, q.com ? '#1f2937' : '#e0f2fe', q.com ? '#fff' : '#1f2937');
      if (!q.com && q.on) s += '<circle cx="' + q.x + '" cy="' + y + '" r="7.5" fill="none" stroke="' + ON + '" stroke-width="1.6"/>';
    });
    s += t(16, H - 50, 'Sorties transistor NPN : charge entre + et Y, YCOM au 0 V', 6.5, { col: '#374151' });
    return s;
  }
  function face(model, W, H, o) {
    model = model || {};
    if (model.sup === 'rx') return faceRX(model, W, H, o);
    const st = STY[model.brand] || STY.Schneider, sup = model.sup || 'dc';
    const t = (x, y, s, sz, op) => txt(x, y, s, sz, Object.assign({ col: '#1f2937' }, op || {}));
    let s = '<rect x="0" y="0" width="' + W + '" height="' + H + '" rx="8" fill="' + st.body + '" stroke="' + st.edge + '" stroke-width="1.6"/>';
    s += '<rect x="6" y="5" width="' + (W - 12) + '" height="32" rx="4" fill="' + st.strip + '" stroke="' + st.edge + '" stroke-width=".8"/><rect x="6" y="' + (H - 37) + '" width="' + (W - 12) + '" height="32" rx="4" fill="' + st.strip + '" stroke="' + st.edge + '" stroke-width=".8"/>';
    o.top.forEach((p) => { s += screw(p.x, 18) + t(p.x, 44, p.t, 8, { anchor: 'middle', bold: true }); });
    if (o.top.length > 1) s += t((o.top[0].x + o.top[1].x) / 2, 54, SUPTXT[sup], 6.5, { anchor: 'middle', col: '#374151' });
    const ins = o.top.slice(supPins(model).length);
    if (ins.length) {
      const an = (model.analog || []).filter((a) => ins.some((p) => p.t === a));
      const cap = 'Entrées ' + (sup === 'ac' ? '230 V AC' : sup === 'logo' ? '12/24 V DC' : '24 V DC') + (an.length ? ' · ' + an.join(', ') + ' : aussi 0-10 V' : '');
      s += t((ins[0].x + ins[ins.length - 1].x) / 2, 54, cap, 6.5, { anchor: 'middle', col: '#374151' });
      an.forEach((a) => { const p = ins.find((q) => q.t === a); s += '<rect x="' + (p.x - 9) + '" y="35" width="18" height="12" rx="2" fill="none" stroke="' + st.acc + '" stroke-width=".9"/>'; });
    }
    const my = 64, lw = Math.min(model.display === false ? 0 : 240, W - 190);
    let bx = 22;
    if (model.display !== false) {
      s += '<rect x="22" y="' + my + '" width="' + lw + '" height="60" rx="3" fill="' + st.lcd + '" stroke="#4b5563"/>';
      const dig = (list, on, y) => { let x = 32; list.forEach((n) => { const v = on(n); if (v) s += '<rect x="' + (x - 1) + '" y="' + (y - 9) + '" width="10" height="12" fill="#1f2937"/>'; s += t(x + 4, y, n.slice(1), 9, { anchor: 'middle', bold: true, col: v ? st.lcd : '#1f2937' }); x += 13; }); };
      dig(o.ins, o.inOn, my + 18); dig(o.outs.map((q) => q.t), o.outOn, my + 52);
      s += t(22 + lw - 6, my + 36, o.run ? 'RUN' : 'STOP', 8, { anchor: 'end', bold: true });
      bx = 22 + lw + 18;
    } else {
      s += '<circle cx="34" cy="' + (my + 14) + '" r="4.5" fill="' + (o.run ? '#22c55e' : '#d1d5db') + '" stroke="#374151" stroke-width=".8"/>' + t(44, my + 17, 'RUN', 7, { bold: true });
      bx = 80;
    }
    if (model.brand === 'Siemens') {
      s += t(bx, my + 8, 'SIEMENS', 9, { bold: true, col: st.acc }) + t(bx, my + 26, 'LOGO!', 15, { bold: true, col: st.acc }) + t(bx + 52, my + 26, (model.ref || '').replace('LOGO! ', ''), 8);
      ['◀', '▲', '▼', '▶'].forEach((k, i) => { s += '<rect x="' + (bx + i * 19) + '" y="' + (my + 36) + '" width="16" height="13" rx="2" fill="#eef0f2" stroke="' + st.key + '" stroke-width=".8"/>' + t(bx + 8 + i * 19, my + 45.5, k, 7, { anchor: 'middle', col: st.key }); });
      ['ESC', 'OK'].forEach((k, i) => { s += '<rect x="' + (bx + 82 + i * 26) + '" y="' + (my + 36) + '" width="23" height="13" rx="2" fill="#eef0f2" stroke="' + st.key + '" stroke-width=".8"/>' + t(bx + 93.5 + i * 26, my + 45.5, k, 6, { anchor: 'middle', col: st.key, bold: true }); });
    } else {
      s += t(bx, my + 6, model.brand === 'Crouzet' ? 'crouzet' : 'Schneider', 8.5, { bold: true, col: model.brand === 'Crouzet' ? st.acc : '#15803d' }) + t(bx, my + 19, st.name, 9, { bold: true, col: model.brand === 'Crouzet' ? st.acc : '#374151' });
      s += t(bx, my + 31, model.ref || (model.label || '').split(' — ')[0], 7.5);
      if (model.brand === 'Crouzet') s += '<rect x="' + bx + '" y="' + (my + 34) + '" width="70" height="3" fill="' + st.acc + '"/>';
      if (model.display !== false) ['#3b82f6', '#3b82f6', '#3b82f6', '#3b82f6', '#10b981', '#ef4444'].forEach((c, i) => { s += '<circle cx="' + (bx + 7 + i * 17) + '" cy="' + (my + 48) + '" r="5.8" fill="' + (model.brand === 'Crouzet' ? (i < 4 ? '#e5e7eb' : c) : c) + '" stroke="#1f2937" stroke-width=".8"/>'; });
    }
    o.outs.forEach((q) => {
      const a = q.a, b = q.b, y = H - 18;
      s += screw(a, y) + screw(b, y) + t((a + b) / 2, y - 26, q.t, 8, { anchor: 'middle', bold: true });
      s += '<path d="M' + a + ' ' + (y - 8) + 'V' + (y - 14) + 'H' + (a + 8) + 'M' + (b - 8) + ' ' + (y - 14) + 'H' + b + 'V' + (y - 8) + 'M' + (b - 8) + ' ' + (y - 14) + (q.on ? 'L' + (a + 8) + ' ' + (y - 14) : 'L' + (a + 9) + ' ' + (y - 20)) + '" fill="none" stroke="' + (q.on ? ON : '#374151') + '" stroke-width="' + (q.on ? 1.8 : 1.2) + '"/>';
      s += t(a, y + 14, '1', 6, { anchor: 'middle', col: MUT }) + t(b, y + 14, '2', 6, { anchor: 'middle', col: MUT });
    });
    s += t(W - 10, H - 44, 'Sorties relais ' + (model.outA || 8) + ' A', 7, { anchor: 'end', col: '#374151' });
    return s;
  }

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
    const any3w = comp.inputs.some((n) => { const c = compOf(mp, n, true); return SYM[c] && SYM[c].three; });
    const PI = any3w ? 64 : 52, PO = 76;
    const NS = supPins(model).length, RX = model.sup === 'rx', NPN = model.outT === 'npn';
    const x0 = 330;
    const xT = (i) => x0 + 40 + i * PI;                 // borne du haut (alimentation, entrées)
    const xQ1 = (j) => x0 + 40 + j * PO, xQ2 = (j) => xQ1(j) + 30;
    const bot = botPins(model, outsT), xB = (k) => x0 + 40 + k * 52; // sorties transistor
    const nTop = NS + insT.length;
    const x1 = Math.max(xT(nTop - 1) + 40, bot ? xB(bot.length - 1) + 40 : xQ2(outsT.length - 1) + 40, x0 + (RX ? 520 : 380));
    const RAILP = 46, RAILM = 66, SY = 140, TOPY = 262, BOX0 = 244, BOX1 = 446, BOTY = 428, BUS = 492, ILK = 520, COIL = 580, RET = 676;
    const any3 = comp.inputs.some((n) => SYM[compOf(mp, n, true)] && SYM[compOf(mp, n, true)].three);
    const any2 = comp.inputs.some((n) => SYM[compOf(mp, n, true)] && SYM[compOf(mp, n, true)].s2);
    const isOn = (name, isIn) => (probe ? (isIn ? !!probe.inputs[name] : !!probe.vals[name]) : false);

    // ---------------- alimentation de l'automate (230 V ∼ → 24 V ⎓)
    const NX = 46, LX = 66;
    P.push(txt(NX, 14, 'N', 9, { anchor: 'middle', bold: true }), txt(LX, 14, 'L', 9, { anchor: 'middle', bold: true }), txt(LX + 14, 14, '230 V ∼ 50 Hz', 8));
    P.push(wire([[NX, 18], [NX, 40]]), wire([[LX, 18], [LX, 40]]));
    P.push(symAt('pia_fn', NX - 20, 40, INK), txt(NX - 26, 66, 'Q1', 9, { anchor: 'end', bold: true }), txt(NX - 26, 76, '2 A', 7, { anchor: 'end', col: MUT }));
    const tapN = 112, tapL = 106;
    // vers G1
    const AC = model.sup === 'ac';
    const LP = AC ? 'L' : '+24 V', LM = AC ? 'N' : '0 V';
    if (AC) {
      // automate alimenté directement en 230 V ∼ : les entrées sont commandées par la phase
      P.push(wire([[NX, 100], [NX, tapN], [234, tapN], [234, RAILM], [xT(1), RAILM]]), dot(NX, tapN));
      P.push(wire([[LX, 100], [LX, tapL], [222, tapL], [222, RAILP], [x0 - 10, RAILP]]), dot(LX, tapL));
    } else {
      P.push(wire([[NX, 100], [NX, tapN], [150, tapN], [150, 128]]), dot(NX, tapN));
      P.push(wire([[LX, 100], [LX, tapL], [180, tapL], [180, 128]]), dot(LX, tapL));
      P.push('<rect x="130" y="128" width="80" height="56" rx="3" fill="#fff" stroke="' + INK + '" stroke-width="1.4"/>');
      P.push(txt(170, 146, 'G1', 9, { anchor: 'middle', bold: true }), txt(170, 158, 'Alimentation', 7, { anchor: 'middle' }), txt(170, 168, '230 V ∼ / 24 V ⎓', 7, { anchor: 'middle' }));
      P.push(txt(146, 138, 'N', 6, { col: MUT }), txt(176, 138, 'L', 6, { col: MUT }));
      // sorties de G1 vers les barres + et −
      P.push(wire([[210, 146], [222, 146], [222, RAILP], [x0 - 10, RAILP]]), txt(214, 143, '+', 8, { bold: true }));
      P.push(wire([[210, 168], [234, 168], [234, RAILM], [xT(1), RAILM]]), txt(214, 178, '−', 9, { bold: true }));
    }
    // + automate par F2, entrées par F3
    P.push(wire([[x0 - 10, RAILP], [xT(0), RAILP]]), dot(xT(0), RAILP));
    P.push(wire([[xT(0), RAILP], [xT(0), 150]]), symV('fusible', xT(0), 150, INK), wire([[xT(0), 190], [xT(0), TOPY - 6]]));
    P.push(txt(xT(0) + 9, 168, 'F2', 8, { bold: true }), txt(xT(0) + 9, 177, '1 A', 7, { col: MUT }));
    P.push(wire([[xT(1), RAILM], [xT(1), TOPY - 6]]), dot(xT(1), RAILM));
    if (RX) P.push(wire([[xT(3), RAILM], [xT(3), TOPY - 6]]), dot(xT(3), RAILM), txt(xT(2), TOPY - 14, 'nc', 7, { anchor: 'middle', col: MUT }));
    P.push(txt(xT(0) - 6, RAILP - 5, LP, 8, { anchor: 'end', bold: true }), txt(246, RAILM - 4, LM, 8, { bold: true }));
    // barre des entrées (après F3) ; automate RX03T : entrées NPN commandées par le 0 V (XCOM), F3 n'alimente que les capteurs
    const fx = xT(1) + 8;
    const railEnd = Math.max(xT(nTop - 1) + 20, fx + 60);
    if (!RX || any3) {
      P.push(wire([[xT(0), RAILP], [fx, RAILP]]), symH('fusible', fx, RAILP, INK), txt(fx + 20, RAILP - 9, 'F3', 8, { anchor: 'middle', bold: true }), txt(fx + 20, RAILP + 15, '0,5 A', 7, { anchor: 'middle', col: MUT }));
      P.push(wire([[fx + 40, RAILP], [railEnd, RAILP]]), txt(railEnd + 4, RAILP + 3, LP + (RX ? ' capteurs' : ' entrées'), 7, { col: MUT }));
    }
    if (any3 || RX) P.push(wire([[xT(1), RAILM], [railEnd, RAILM]]), txt(railEnd + 4, RAILM + 3, RX ? '0 V entrées (XCOM)' : LM + ' capteurs', 7, { col: MUT }));
    if (RX && any3) P.push(txt(railEnd + 4, RAILM + 14, 'détecteurs NPN', 7, { col: '#b45309' }));
    if (any3 && AC) P.push(txt(railEnd + 4, RAILM + 14, 'détecteurs 3 fils en version 230 V AC', 7, { col: '#b45309' }));

    // ---------------- entrées
    insT.forEach((t, i) => {
      const x = xT(i + NS), n = varIn[t];
      if (!n) { P.push(txt(x, TOPY - 14, 'nc', 7, { anchor: 'middle', col: MUT })); return; }
      const cid = compOf(mp, n, true), s = SYM[cid];
      const on = isOn(n, true), col = on ? ON : INK;
      if (s && s.three && SYM[S3[cid]]) {
        // vrai capteur 3 fils : BN (marron) au +, BU (bleu) au 0 V, BK (noir) = sortie vers l'entrée de l'automate
        const b3 = SYM[S3[cid]].b.replace('M14 36 L7 22', on ? 'M14 36 L14 20.6' : 'M14 36 L7 22').replace('LEDF', on ? '#f97316' : '#fff').replace(/CC/g, col);
        P.push(wire([[x, RAILP], [x, SY]], '#8b5a2b', 1.5), dot(x, RAILP), wire([[x + 26, RAILM], [x + 26, SY]], '#2563eb', 1.5), dot(x + 26, RAILM));
        P.push('<g transform="translate(' + (x - 14) + ',' + SY + ')">' + g(col, b3) + '</g>');
        P.push(wire([[x, SY + 60], [x, TOPY - 6]], on ? ON : INK, on ? 2 : 1.5));
        P.push(txt(x - 4, SY - 4, 'BN', 6, { anchor: 'end', col: '#8b5a2b' }), txt(x + 30, SY - 4, 'BU', 6, { col: '#2563eb' }), txt(x - 4, SY + 70, 'BK', 6, { anchor: 'end', col: MUT }));
        P.push(txt(x + 6, SY + 74, n, 9, { bold: true, col }), txt(x + 6, SY + 84, t, 7, { col: MUT }));
        return;
      }
      const RIN = RX ? RAILM : RAILP;
      if (s && s.s2) {
        // capteur 2 fils : en série avec l'entrée, alimenté à travers elle (BN marron côté +, BU bleu côté 0 V)
        const b2 = s.b.replace('M14 36 L7 22', on ? 'M14 36 L14 20.6' : 'M14 36 L7 22').replace('LEDF', on ? '#f97316' : '#fff').replace(/CC/g, col);
        const gS = RX ? '<g transform="translate(' + (x - 14) + ',' + (SY + 60) + ') scale(1,-1)">' : '<g transform="translate(' + (x - 14) + ',' + SY + ')">';
        P.push(wire([[x, RIN], [x, SY]], RX ? '#2563eb' : '#8b5a2b', 1.5), dot(x, RIN), gS + g(col, b2) + '</g>', wire([[x, SY + 60], [x, TOPY - 6]], on ? ON : RX ? '#8b5a2b' : '#2563eb', on ? 2 : 1.5));
        P.push(txt(x - 4, SY - 4, RX ? 'BU' : 'BN', 6, { anchor: 'end', col: RX ? '#2563eb' : '#8b5a2b' }), txt(x - 4, SY + 70, RX ? 'BN' : 'BU', 6, { anchor: 'end', col: RX ? '#8b5a2b' : '#2563eb' }));
        P.push(txt(x + 6, SY + 74, n, 9, { bold: true, col }), txt(x + 6, SY + 84, t, 7, { col: MUT }));
        return;
      }
      P.push(wire([[x, RIN], [x, SY]]), dot(x, RIN), symV(cid, x, SY, col), wire([[x, SY + 40], [x, TOPY - 6]], on ? ON : INK, on ? 2 : 1.3));
      P.push(txt(x + 8, SY + 16, n, 9, { bold: true, col }), txt(x + 8, SY + 26, t, 7, { col: MUT }));
    });

    // ---------------- automate « réaliste » (face avant selon la marque)
    const SP = supPins(model);
    P.push('<g transform="translate(' + x0 + ',' + BOX0 + ')">' + face(model, x1 - x0, BOX1 - BOX0, {
      top: SP.concat(insT).map((t, i) => ({ x: xT(i) - x0, t })),
      outs: bot ? [] : outsT.map((t, j) => ({ a: xQ1(j) - x0, b: xQ2(j) - x0, t, on: varOut[t] ? isOn(varOut[t], false) : false })),
      bot: bot ? bot.map((q, k) => ({ x: xB(k) - x0, t: q.t, com: q.com, on: !q.com && varOut[q.t] ? isOn(varOut[q.t], false) : false })) : null,
      ins: insT, inOn: (t) => (varIn[t] ? isOn(varIn[t], true) : false), outOn: (t) => (varOut[t] ? isOn(varOut[t], false) : false), run: !!probe,
    }) + '</g>');

    if (bot) return drawNPN();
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
    return finish(lastX);
    // sorties transistor NPN (RX03T) : + 24 V → F4 → charge → Y ; YCOM → 0 V
    function drawNPN() {
      const used = bot.map((q, k) => ({ q, k, n: q.com ? null : varOut[q.t] })).filter((o) => o.n);
      const coms = bot.map((q, k) => (q.com ? k : -1)).filter((k) => k >= 0);
      const lastK = Math.max(bot.length - 1, 0), lastX = xB(lastK);
      // 0 V des sorties : barre BUS reliée aux YCOM
      P.push(wire([[300, RAILM], [300, BUS], [lastX + 20, BUS]]), dot(300, RAILM), txt(lastX + 24, BUS + 3, '0 V (YCOM)', 8, { bold: true }));
      coms.forEach((k) => P.push(wire([[xB(k), BOTY + 6], [xB(k), BUS]]), dot(xB(k), BUS)));
      // + 24 V des charges par F4 : barre RET en bas
      P.push(wire([[286, RAILP], [286, RET - 100]]), dot(286, RAILP), symV('fusible', 286, RET - 100, INK), wire([[286, RET - 60], [286, RET], [lastX + 20, RET]]));
      P.push(txt(278, RET - 82, 'F4', 8, { anchor: 'end', bold: true }), txt(278, RET - 72, '2 A', 7, { anchor: 'end', col: MUT }), txt(lastX + 24, RET + 3, '+24 V charges', 8, { bold: true }));
      const locks = mp.locks || {}, coilX = {};
      used.forEach(({ q, k, n }) => {
        const b = xB(k), cid = compOf(mp, n, false), on = isOn(n, false), col = on ? ON : INK;
        const lk = locks[n];
        let y = BOTY + 6;
        if (lk && lk.with && comp.outputs.includes(lk.with)) {
          P.push(wire([[b, y], [b, ILK]]));
          P.push(symV('contact_nf_6162', b, ILK, INK), txt(b + 8, ILK + 18, lk.with, 8, { bold: true }), txt(b + 8, ILK + 27, '61-62', 6, { col: MUT }));
          y = ILK + 40;
        }
        P.push(wire([[b, y], [b, COIL]], on ? ON : INK, on ? 2 : 1.3));
        P.push(symV(OUT_SYM[cid] || 'bobine_km', b, COIL, col), wire([[b, COIL + 40], [b, RET]], on ? ON : INK), dot(b, RET));
        P.push(txt(b + 12, COIL + 10, n, 9, { bold: true, col }), txt(b + 12, COIL + 36, ({ km: 'bobine 24 V ⎓', ev: 'électrovanne 24 V ⎓', voyant: 'voyant 24 V ⎓', sonnerie: 'sonnerie 24 V ⎓' })[cid] || '', 6, { col: MUT }));
        if (cid === 'km' || cid === 'ev') P.push(txt(b - 5, COIL - 2, 'A2', 6, { anchor: 'end', col: MUT }), txt(b - 5, COIL + 47, 'A1', 6, { anchor: 'end', col: MUT }));
        coilX[n] = b;
      });
      P.push(txt(x0, RET + 26, 'Sorties transistor : charges en courant continu uniquement (pas de 230 V) — respecter la polarité.', 7, { col: '#b45309' }));
      return finish(lastX);
    }
    function finish(lastX) {
    const W = Math.max(x1 + 120, lastX + 90, railEnd + 110), H = RET + 40;
    P.push(txt(W - 12, H - 12, 'Schéma de raccordement' + (title ? ' — ' + title : ''), 9, { anchor: 'end', bold: true }));
    P.push(txt(W - 12, H - 2, 'GRAFCET DUO — symboles PDF DUO', 6, { anchor: 'end', col: MUT }));
    return { svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" width="' + W * 1.5 + '" height="' + H * 1.5 + '" font-family="' + FONT + '"><rect width="' + W + '" height="' + H + '" fill="#fff"/>' + P.join('') + '</svg>', w: W, h: H };
    }
  }
  function uniq(a) { return [...new Set(a)]; }
  return { draw, face, supPins, botPins, STY, IN_COMPS, OUT_COMPS, SUPPLIES, compOf, guessIn, guessOut };
})();
