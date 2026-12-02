/* =====================================================================
   GRAFCET DUO — éditeur de schéma de raccordement (réalisé par l'élève)
   Bibliothèques : symboles de PDF DUO + capteurs + automate réaliste.
   En simulation, les contacts s'ouvrent / se ferment et les bobines s'allument.
   ===================================================================== */
var Schema = (function () {
  'use strict';
  let api = null;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const FONT = 'Helvetica, Arial, sans-serif';
  const ON = '#16a34a', INK = '#111827', SEL = '#2563eb', MUT = '#64748b';

  // ------------------------------------------------------------------ symboles locaux (même convention que PDF DUO)
  const LOCAL = {
    alim_g1: { n: 'Alimentation 230 V ∼ / 24 V ⎓', c: 'Alimentation', w: 80, h: 60, p: [[20, 0], [60, 0], [20, 60], [60, 60]], pn: 'N L − +',
      b: '<rect x="2" y="6" width="76" height="48" rx="3"/><path d="M20 0 V6 M60 0 V6 M20 54 V60 M60 54 V60"/><path d="M12 24 q4 -6 8 0 t8 0" /><path d="M40 12 L40 48" stroke-dasharray="2 2"/><path d="M52 22 H68 M52 27 H55 M58 27 H61 M64 27 H68"/>' +
        '<text x="20" y="16" font-size="6" fill="CC" stroke="none" text-anchor="middle">N</text><text x="60" y="16" font-size="6" fill="CC" stroke="none" text-anchor="middle">L</text><text x="20" y="50" font-size="7" fill="CC" stroke="none" text-anchor="middle">−</text><text x="60" y="50" font-size="7" fill="CC" stroke="none" text-anchor="middle">+</text>' },
    transfo_v: { n: 'Transformateur de commande (primaire en haut)', c: 'Alimentation', w: 40, h: 60, p: [[0, 0], [40, 0], [0, 60], [40, 60]],
      b: '<path d="M0 0 V16 H6 A3.5 3.5 0 0 1 13 16 A3.5 3.5 0 0 1 20 16 A3.5 3.5 0 0 1 27 16 A3.5 3.5 0 0 1 34 16 H40 V0"/><path d="M4 26 H36 M4 30 H36"/><path d="M0 60 V40 H6 A3.5 3.5 0 0 0 13 40 A3.5 3.5 0 0 0 20 40 A3.5 3.5 0 0 0 27 40 A3.5 3.5 0 0 0 34 40 H40 V60"/>' },
    pot: { n: 'Repère de potentiel (L, N, +24 V, 0 V, L1…)', c: 'Alimentation', w: 20, h: 20, p: [[10, 20]], b: '<path d="M10 20 V8"/><circle cx="10" cy="6" r="2.5"/>' },
  };
  let S = {};
  const CATS = [
    ['Automates', ['plc:SR2A101FU', 'plc:SR2B121BD', 'plc:SR2E201BD', 'plc:CD12', 'plc:CD20', 'plc:LOGO1224RCE', 'plc:RX03T']],
    ['Cartes programmables', ['ard_uno', 'pico', 'rpi']],
    ['Alimentation', ['pot', 'alim_g1', 'transfo_v', 'transfo_cmd', 'source_ac', 'source_dc', 'alim_9v', 'alim_usbb', 'alim_usbm', 'alim_usbc']],
    ['Protection', ['fusible', 'pia_1', 'pia_fn', 'pia_2', 'ccpf_1', 'ccpf_pn', 'ccpf_2', 'disjoncteur', 'sectionneur', 'disj_moteur', 'relais_therm', 'contact_f_9596']],
    ['Boutons (commande)', ['bp_no', 'bp_nf', 'au', 'inter_maintenu', 'inter_manuel']],
    ['Capteurs', ['fc_no', 'fc_nf', 'ils', 'ind3', 'cap3', 'photo3', 'pir3', 'us3', 'ind2', 'cap2', 'flotteur', 'pressostat', 'thermostat']],
    ['Contacteurs et relais', ['bobine_km', 'bobine', 'contact_nf_6162', 'contact_nf_5152', 'contact_am_1314', 'contact_no_2324', 'contact_no', 'contact_nf', 'contact_tempo', 'verrou_meca']],
    ['Sorties (pré-actionneurs)', ['ev_bobine', 'voyant_marche', 'sonnerie', 'moteur']],
    ['Puissance', ['reseau3', 'moteur3', 'km_puissance', 'rt_puissance', 'km_uni']],
    ['Bornes et liaisons', ['borne', 'borne_seule', 'jonction', 'bornier', 'terre', 'masse']],
  ];
  const DEF_REP = { bp_no: 'S', bp_nf: 'S', au: 'S', inter_maintenu: 'S', inter_manuel: 'S', fc_no: 'S', fc_nf: 'S', ils: 'B', ind: 'B', cap: 'B', photo: 'B', pir: 'B', ultrason: 'B', ind3: 'B', cap3: 'B', photo3: 'B', pir3: 'B', us3: 'B', ind2: 'B', cap2: 'B', flotteur: 'S', pressostat: 'S', thermostat: 'S',
    bobine_km: 'KM', bobine: 'KA', contact_nf_6162: 'KM', contact_nf_5152: 'KM', contact_am_1314: 'KM', contact_no_2324: 'KM', contact_no: 'KA', contact_nf: 'KA', contact_tempo: 'KA',
    ev_bobine: 'YV', voyant_marche: 'H', sonnerie: 'H', moteur: 'M', fusible: 'F', pia_1: 'Q', pia_fn: 'Q', pia_2: 'Q', ccpf_1: 'Q', ccpf_pn: 'Q', ccpf_2: 'Q', disjoncteur: 'Q', sectionneur: 'Q',
    disj_moteur: 'Q', relais_therm: 'F', contact_f_9596: 'F', alim_g1: 'G', alim_9v: 'G', alim_usbb: 'G', alim_usbm: 'G', alim_usbc: 'G', ard_uno: 'A', pico: 'A', rpi: 'A', transfo_v: 'T', transfo_cmd: 'T', moteur3: 'M', km_puissance: 'KM', rt_puissance: 'F', km_uni: 'KM' };

  // ------------------------------------------------------------------ état
  const ed = { trip: {}, tool: 'select', place: null, rot: 90, mir: false, wire: null, hover: null, view: { x: -40, y: -60, k: 1.6 }, drag: null, showCorr: false, mouse: null };
  const sch = () => { const m = api.App.model; m.schema = m.schema || { items: [], wires: [] }; return m.schema; };
  const uid = (p) => p + Math.random().toString(36).slice(2, 8);

  // ------------------------------------------------------------------ automate réaliste (composant de l'éditeur)
  function plcInfo() {
    const lad = api.ladder(), al = lad.al, c = api.App.comp, model = al.model || {};
    // modèle générique : au moins 8 entrées et 4 sorties, plus celles utilisées
    const nat = (a, b) => a.localeCompare(b, 'fr', { numeric: true });
    const ins = model.in ? model.in.slice() : [...new Set(['I1', 'I2', 'I3', 'I4', 'I5', 'I6', 'I7', 'I8'].concat(c.inputs.map((n) => al.in[n]).filter((x) => x && x !== '—')))].sort(nat);
    const outs = model.out ? model.out.slice() : [...new Set(['Q1', 'Q2', 'Q3', 'Q4'].concat(c.outputs.map((n) => al.out[n]).filter((x) => x && x !== '—')))].sort(nat);
    const varIn = {}, varOut = {};
    c.inputs.forEach((n) => { if (al.in[n]) varIn[al.in[n]] = n; });
    c.outputs.forEach((n) => { if (al.out[n]) varOut[al.out[n]] = n; });
    const top = Raccord.supPins(model).concat(ins);
    const bot = Raccord.botPins(model, outs);
    const W = Math.max(top.length * 40 + 40, bot ? bot.length * 40 + 40 : outs.length * 80 + 40, model.sup === 'rx' ? 560 : 380), H = 200;
    const pins = [], names = [];
    top.forEach((t, i) => { pins.push([40 + i * 40, 0]); names.push(t); });
    if (bot) bot.forEach((q, k) => { pins.push([40 + k * 40, H]); names.push(q.t); });
    else outs.forEach((t, j) => { pins.push([40 + j * 80, H]); names.push(t + ' (1)'); pins.push([80 + j * 80, H]); names.push(t + ' (2)'); });
    return { model, ins, outs, bot, varIn, varOut, top, W, H, pins, names };
  }
  function plcSVG(info, probe) {
    const { model, outs, bot, varIn, varOut, top, W, H } = info;
    const on = (n, isIn) => !!(probe && n && (isIn ? probe.inputs[n] : probe.vals[n]));
    let s = '';
    top.forEach((t, i) => { const x = 40 + i * 40; s += '<path d="M' + x + ' 0 V22" stroke="' + INK + '" stroke-width="1.3"/>'; });
    if (bot) bot.forEach((q, k) => { const x = 40 + k * 40; s += '<path d="M' + x + ' ' + H + ' V' + (H - 22) + '" stroke="' + INK + '" stroke-width="1.3"/>'; });
    else outs.forEach((t, j) => { const a = 40 + j * 80, b = a + 40; s += '<path d="M' + a + ' ' + H + ' V' + (H - 22) + ' M' + b + ' ' + H + ' V' + (H - 22) + '" stroke="' + INK + '" stroke-width="1.3"/>'; });
    return s + '<g transform="translate(0,8)">' + Raccord.face(model, W, H - 16, {
      top: top.map((t, i) => ({ x: 40 + i * 40, t })), outs: bot ? [] : outs.map((t, j) => ({ a: 40 + j * 80, b: 80 + j * 80, t, on: on(varOut[t], false) })),
      bot: bot ? bot.map((q, k) => ({ x: 40 + k * 40, t: q.t, com: q.com, on: !q.com && on(varOut[q.t], false) })) : null,
      ins: info.ins, inOn: (t) => on(varIn[t], true), outOn: (t) => on(varOut[t], false), run: !!probe,
    }) + '</g>';
  }
  // ------------------------------------------------------------------ géométrie
  function symOf(it) { return it.s === 'plc' ? null : S[it.s]; }
  function tf(it, x, y) {
    if (it.s === 'plc') return [it.x + x, it.y + y];
    const yy = it.m ? -y : y, r = (it.r || 0) * Math.PI / 180;
    return [Math.round(it.x + x * Math.cos(r) - yy * Math.sin(r)), Math.round(it.y + x * Math.sin(r) + yy * Math.cos(r))];
  }
  function pinsOf(it) {
    if (it.s === 'plc') { const info = plcInfo(); return info.pins.map((p, i) => ({ x: it.x + p[0], y: it.y + p[1], n: info.names[i] })); }
    const s = symOf(it); if (!s) return [];
    const names = (s.pn || '').split(' ');
    return (s.p || []).map((p, i) => { const [x, y] = tf(it, p[0], p[1]); return { x, y, n: names[i] || '' }; });
  }
  function boxOf(it) {
    if (it.s === 'plc') { const info = plcInfo(); return { x0: it.x, y0: it.y, x1: it.x + info.W, y1: it.y + info.H }; }
    const s = symOf(it); if (!s) return { x0: it.x, y0: it.y, x1: it.x + 20, y1: it.y + 20 };
    const c = [[0, 0], [s.w, 0], [0, s.h], [s.w, s.h]].map(([x, y]) => tf(it, x, y));
    return { x0: Math.min(...c.map((p) => p[0])), y0: Math.min(...c.map((p) => p[1])), x1: Math.max(...c.map((p) => p[0])), y1: Math.max(...c.map((p) => p[1])) };
  }

  // ------------------------------------------------------------------ animation des symboles
  const isNF = (b) => b.indexOf('L12 3.5') >= 0;
  const isContact = (b) => b.indexOf('L12 17') >= 0 || b.indexOf('L12 3.5') >= 0;
  function animBody(b, act) {
    if (!act) return b;
    b = b.replace('M26 10 L12 17', 'M26 10 L11.5 10.6').replace('M26 10 L12 3.5', 'M26 10 L12 16.5');
    if (b.indexOf('cy="31" r="3.5"') >= 0) // fin de course : le galet est poussé
      return b.replace('V27" stroke-dasharray', 'V23" stroke-dasharray').replace('<circle cx="19" cy="31" r="3.5"/><path d="M12 27 H26"/>', '<circle cx="19" cy="27" r="3.5"/><path d="M12 23 H26"/>');
    return b.replace('M13 28 V32 H25 V28', 'M13 23 V27 H25 V23').replace('M19 14 V32', 'M19 14 V27').replace('M19 6.8 V32', 'M19 6.8 V27')
      .replace('M19 6.8 V30', 'M19 6.8 V26').replace('M12 30 H26 A7 7 0 0 1 12 30 Z', 'M12 26 H26 A7 7 0 0 1 12 26 Z')
      .replace('M19 14 V30" stroke-dasharray="2 2"/><path d="M14 30 H24 M14 30 L12 34 M24 30 L26 26"', 'M19 14 V26" stroke-dasharray="2 2"/><path d="M14 26 H24 M14 26 L12 30 M24 26 L26 22"')
      .replace('M19 14 V30" stroke-dasharray="2 2"/><path d="M19 30 H26"', 'M19 14 V26" stroke-dasharray="2 2"/><path d="M19 26 H26"');
  }
  // relais thermique déclenché (clic en simulation) : ses contacts (même repère) basculent
  const THERM = { relais_therm: 1, rt_puissance: 1 };
  const isTherm = (it) => !!THERM[it.s];
  function tripContacts(rep, on) {
    sch().items.forEach((x) => { const sy = S[x.s]; if (x.rep === rep && !isTherm(x) && sy && isContact(sy.b) && x.v) api.pressInput(x.v, on, isNF(sy.b)); });
  }
  // ------------------------------------------------------------------ réseau électrique : qui est relié à quoi (fils, jonctions, protections)
  const PASS = { fusible: [[0, 1]], pia_1: [[0, 1]], ccpf_1: [[0, 1]], disjoncteur: [[0, 1]], sectionneur: [[0, 1]], borne_seule: [[0, 1]], pia_fn: [[0, 2], [1, 3]], pia_2: [[0, 2], [1, 3]], ccpf_pn: [[0, 2], [1, 3]], ccpf_2: [[0, 2], [1, 3]], bornier: [[0, 3], [1, 4], [2, 5]] };
  const POS = /^\s*(\+|L\+|L1?\b|\+?\s*24\s*V|\+?\s*12\s*V)/i, NEG = /^\s*(0\s*V|−|-|M\b|N\b)/i;
  let netCache = null;
  function nets() {
    const sc = sch(), key = JSON.stringify([sc.items, sc.wires, api.App.model.mapping && api.App.model.mapping.zelioModel]);
    if (netCache && netCache.key === key) return netCache;
    const par = {};
    const find = (k) => { if (!(k in par)) par[k] = k; while (par[k] !== k) { par[k] = par[par[k]]; k = par[k]; } return k; };
    const uni = (a, b) => { a = find(a); b = find(b); if (a !== b) par[a] = b; };
    const K = (p) => p[0] + ',' + p[1];
    sc.wires.forEach((w) => { for (let i = 0; i < w.pts.length - 1; i++) uni(K(w.pts[i]), K(w.pts[i + 1])); });
    const allPins = [];
    sc.items.forEach((it) => pinsOf(it).forEach((p, i) => allPins.push({ it, i, n: p.n, k: K([p.x, p.y]), x: p.x, y: p.y })));
    const pts = allPins.map((p) => [p.x, p.y]).concat(...sc.wires.map((w) => [w.pts[0], w.pts[w.pts.length - 1]]));
    pts.forEach((q) => sc.wires.forEach((w) => { for (let i = 0; i < w.pts.length - 1; i++) if (onSeg(q[0], q[1], w.pts[i], w.pts[i + 1])) { uni(K(q), K(w.pts[0])); break; } }));
    sc.items.forEach((it) => { const pr = PASS[it.s]; if (!pr) return; const ps = pinsOf(it); pr.forEach(([a, b]) => { if (ps[a] && ps[b]) uni(K([ps[a].x, ps[a].y]), K([ps[b].x, ps[b].y])); }); });
    const pos = new Set(), neg = new Set(), plcIn = new Set();
    let ins = [];
    try { ins = plcInfo().ins; } catch (e) { /* pas d'automate */ }
    allPins.forEach((p) => {
      const r = find(p.k);
      if (p.it.s === 'plc') { if (['+', 'L+', 'L', 'VCC'].includes(p.n)) pos.add(r); if (['−', 'M', 'N', 'GND', 'XCOM', 'YCOM'].includes(p.n)) neg.add(r); if (ins.includes(p.n)) plcIn.add(r); }
      if (p.it.s === 'alim_g1') { if (p.n === '+') pos.add(r); if (p.n === '−') neg.add(r); }
      // cartes programmables : GND au 0 V, 5V / 3V3 / VIN / VBUS / VSYS au +, broches d'entrée (Dn, An, GPIOn, GPn)
      if (S[p.it.s] && S[p.it.s].board) { if (/^(A?GND)/.test(p.n)) neg.add(r); else if (/^(5V|3V3$|VIN|VBUS|VSYS)/.test(p.n)) pos.add(r); else if (/^(D\d|A\d|GPIO\d|GP\d)/.test(p.n)) plcIn.add(r); }
      if (p.it.s === 'pot' && p.it.rep) { if (NEG.test(p.it.rep)) neg.add(r); else if (POS.test(p.it.rep)) pos.add(r); }
    });
    netCache = { key, find, K, pos, neg, plcIn };
    return netCache;
  }
  // capteur 3 fils : BN au +, BU au 0 V (sinon il ne peut pas détecter) ; BK vers une entrée
  function power3(it) {
    const N = nets(), ps = pinsOf(it);
    const r = (i) => N.find(N.K([ps[i].x, ps[i].y]));
    return { ok: N.pos.has(r(0)) && N.neg.has(r(1)), bn: N.pos.has(r(0)), bu: N.neg.has(r(1)), bk: N.plcIn.has(r(2)) };
  }
  // capteur 2 fils : en série avec l'entrée, entre le + et l'entrée (ou entre l'entrée et le 0 V pour une entrée NPN)
  function power2(it) {
    const N = nets(), ps = pinsOf(it);
    const r = (i) => N.find(N.K([ps[i].x, ps[i].y]));
    const a = r(0), b = r(1);
    const ok = (N.pos.has(a) && N.plcIn.has(b)) || (N.plcIn.has(a) && N.neg.has(b)) || (N.pos.has(b) && N.plcIn.has(a)) || (N.plcIn.has(b) && N.neg.has(a));
    return { ok, sup: N.pos.has(a) || N.pos.has(b) || N.neg.has(a) || N.neg.has(b), inp: N.plcIn.has(a) || N.plcIn.has(b) };
  }
  const isDet = (it) => S[it.s] && (S[it.s].s3 || S[it.s].s2);
  const powerOf = (it) => (S[it.s].s3 ? power3(it) : power2(it));
  function stateOf(it, probe) {
    if (isDet(it) && probe) {
      const pw = powerOf(it), val = it.v ? !!probe.inputs[it.v] : false;
      return { act: pw.ok && val, val, s3: true, pw };
    }
    if (it.rep && ed.trip[it.rep] && !isTherm(it)) { const sy = symOf(it); if (sy && isContact(sy.b)) return { act: true, val: true, trip: true }; }
    if (!probe || !it.v) return null;
    const c = api.App.comp, v = it.v;
    const isIn = c.inputs.includes(v);
    const val = isIn ? !!probe.inputs[v] : !!probe.vals[v];
    const s = symOf(it); if (!s) return null;
    if (isContact(s.b)) return { act: isIn ? (isNF(s.b) ? !val : val) : val, val };
    return { act: val, val, coil: true };
  }

  // ------------------------------------------------------------------ rendu
  function itemSVG(it, probe, sel) {
    if (it.s === 'plc') {
      const info = plcInfo();
      return '<g data-it="' + it.id + '" transform="translate(' + it.x + ',' + it.y + ')" style="cursor:move">' + plcSVG(info, probe) + (sel ? '<rect x="-6" y="-6" width="' + (info.W + 12) + '" height="' + (info.H + 12) + '" fill="none" stroke="' + SEL + '" stroke-dasharray="5 3"/>' : '') + '</g>';
    }
    const s = symOf(it); if (!s) return '';
    const st = stateOf(it, probe);
    const tripped = isTherm(it) && it.rep && ed.trip[it.rep], blink = tripped && Math.floor(Date.now() / 350) % 2 === 0;
    const col = tripped ? (blink ? '#c2410c' : '#7c2d12') : st && st.trip ? '#c2410c' : st && st.act ? ON : INK;
    let body = s.s3 || s.s2 ? s.b.replace('M14 36 L7 22', st && st.act ? 'M14 36 L14 20.6' : 'M14 36 L7 22').replace('LEDF', st && st.act ? '#f97316' : '#fff').replace(/CC/g, col) : animBody(s.b, st && st.act).replace(/CC/g, col);
    if (st && st.s3 && !st.pw.ok) body = '<rect x="-3" y="-3" width="' + (s.w + 6) + '" height="' + (s.h + 6) + '" rx="4" fill="#fee2e2" stroke="none"/>' + body;
    if (st && st.coil && st.act) body = '<rect x="-2" y="-2" width="' + (s.w + 4) + '" height="' + (s.h + 4) + '" rx="4" fill="#bbf7d0" stroke="none"/>' + body;
    if (tripped) body = '<rect x="-3" y="-3" width="' + (s.w + 6) + '" height="' + (s.h + 6) + '" rx="4" fill="' + (blink ? '#fdba74' : '#fed7aa') + '" stroke="none"/>' + body;
    let g = '<g data-it="' + it.id + '"><g transform="translate(' + it.x + ',' + it.y + ') rotate(' + (it.r || 0) + ')' + (it.m ? ' scale(1,-1)' : '') + '">' +
      '<rect x="0" y="0" width="' + s.w + '" height="' + s.h + '" fill="transparent"/>' +
      '<g fill="none" stroke="' + col + '" stroke-width="' + (st && st.act ? 1.9 : 1.4) + '" stroke-linecap="round" stroke-linejoin="round">' + body + '</g></g>';
    // repère et variable : par défaut à gauche, sinon sur le premier côté sans borne (pas là où arrivent les fils) ;
    // l'utilisateur peut le glisser (décalage it.lx / it.ly) ou choisir le côté dans le panneau
    const b = boxOf(it);
    const lab = it.rep || '', sub = [it.v ? '« ' + it.v + ' »' : '', it.txt || ''].filter(Boolean).join(' ');
    const L = labPlace(it, b), dx = +it.lx || 0, dy = +it.ly || 0;
    const tx = (x, y, t, fs, fw, fill) => '<text x="' + (x + dx) + '" y="' + (y + dy) + '" font-size="' + fs + '"' + (fw ? ' font-weight="700"' : '') + ' text-anchor="' + L.a + '" font-family="' + FONT + '" fill="' + fill + '">' + esc(t) + '</text>';
    g += '<g data-lab="' + it.id + '" style="cursor:move">' + tx(L.x, L.y, lab, 9, true, it.s === 'pot' ? INK : col) + (sub && it.s !== 'pot' ? tx(L.x, L.y + 9, sub, 7, false, MUT) : '') +
      (st && st.s3 && !st.pw.ok ? tx(L.x, L.y + (sub ? 18 : 9), 'non alimenté', 7, true, '#dc2626') : '') + '</g>';
    if (sel) g += '<rect x="' + (b.x0 - 5) + '" y="' + (b.y0 - 5) + '" width="' + (b.x1 - b.x0 + 10) + '" height="' + (b.y1 - b.y0 + 10) + '" rx="3" fill="none" stroke="' + SEL + '" stroke-dasharray="4 3"/>';
    return g + '</g>';
  }
  // côté du repère : choix de l'utilisateur (it.side), sinon gauche, dessus, droite, dessous — le premier sans borne
  function labPlace(it, b) {
    const pins = pinsOf(it), t = 1.5, mid = (b.y0 + b.y1) / 2, cx = (b.x0 + b.x1) / 2;
    const busy = { l: pins.some((p) => Math.abs(p.x - b.x0) < t), r: pins.some((p) => Math.abs(p.x - b.x1) < t), t: pins.some((p) => Math.abs(p.y - b.y0) < t), b: pins.some((p) => Math.abs(p.y - b.y1) < t) };
    const side = it.side && 'lrtb'.includes(it.side) ? it.side : (it.s === 'pot' ? 't' : ['l', 't', 'r', 'b'].find((k) => !busy[k]) || 'l');
    if (side === 'l') return { x: b.x0 - 5, y: mid - 1, a: 'end' };
    if (side === 'r') return { x: b.x1 + 5, y: mid - 1, a: 'start' };
    if (side === 't') return { x: cx, y: b.y0 - (it.v || it.txt ? 13 : 4), a: 'middle' };
    return { x: cx, y: b.y1 + 11, a: 'middle' };
  }
  function junctions() {
    const W = sch().wires, pts = {}, out = [];
    const key = (p) => p[0] + ',' + p[1];
    W.forEach((w) => { [w.pts[0], w.pts[w.pts.length - 1]].forEach((p) => { pts[key(p)] = (pts[key(p)] || 0) + 1; }); });
    Object.keys(pts).forEach((k) => {
      const [x, y] = k.split(',').map(Number);
      let n = pts[k];
      W.forEach((w) => { for (let i = 0; i < w.pts.length - 1; i++) { const a = w.pts[i], b = w.pts[i + 1]; if (onSeg(x, y, a, b) && !(a[0] === x && a[1] === y) && !(b[0] === x && b[1] === y)) n += 2; } });
      W.forEach((w) => { for (let i = 1; i < w.pts.length - 1; i++) if (w.pts[i][0] === x && w.pts[i][1] === y) n += 2; });
      if (n >= 3) out.push([x, y]);
    });
    return out;
  }
  function onSeg(x, y, a, b) {
    if (a[0] === b[0]) return x === a[0] && y >= Math.min(a[1], b[1]) && y <= Math.max(a[1], b[1]);
    if (a[1] === b[1]) return y === a[1] && x >= Math.min(a[0], b[0]) && x <= Math.max(a[0], b[0]);
    return false;
  }
  function drawAll(probe, forExport) {
    const sc = sch(), App = api.App;
    const selId = App.sel && App.sel.type === 'sch' ? App.sel.id : null;
    let s = '';
    sc.wires.forEach((w) => {
      const d = 'M' + w.pts.map((p) => p[0] + ' ' + p[1]).join(' L');
      const sel = selId === w.id;
      const wc = wireCol(w);
      s += '<g data-w="' + w.id + '"><path d="' + d + '" fill="none" stroke="transparent" stroke-width="9"/>' + (sel ? '<path d="' + d + '" fill="none" stroke="' + SEL + '" stroke-width="4.5" stroke-linejoin="round" opacity=".35"/>' : '') + '<path d="' + d + '" fill="none" stroke="' + wc + '" stroke-width="' + (wc === INK ? 1.4 : 1.8) + '" stroke-linejoin="round"' + (wc === '#9ca3af' ? '' : '') + '/>' + (w.col === 'vj' ? '<path d="' + d + '" fill="none" stroke="#facc15" stroke-width="1.8" stroke-dasharray="5 5" stroke-linejoin="round"/>' : '') + '</g>';
    });
    junctions().forEach(([x, y]) => { s += '<circle cx="' + x + '" cy="' + y + '" r="2.4" fill="' + INK + '"/>'; });
    sc.items.forEach((it) => { s += itemSVG(it, probe, !forExport && selId === it.id); });
    if (!forExport && App.mode === 'edit') {
      // bornes visibles en mode fil
      if (ed.tool === 'wire') sc.items.forEach((it) => pinsOf(it).forEach((p) => { s += '<circle cx="' + p.x + '" cy="' + p.y + '" r="2.6" fill="#fff" stroke="' + SEL + '" stroke-width="1.2"/>'; }));
      if (ed.wire) {
        const pts = ed.wire.concat(ed.mouse ? route(ed.wire[ed.wire.length - 1], ed.mouse) : []);
        s += '<path d="M' + pts.map((p) => p[0] + ' ' + p[1]).join(' L') + '" fill="none" stroke="' + SEL + '" stroke-width="1.6" stroke-dasharray="5 3"/>';
      }
      if (ed.tool === 'place' && ed.mouse && ed.place !== 'plc') {
        const a = anchorAt(ed.place, ed.mouse);
        const ghost = { id: 'ghost', s: ed.place, x: a[0], y: a[1], r: rotFor(ed.place), m: ed.mir, rep: '' };
        s += '<g opacity="0.45">' + itemSVG(ghost, null, false) + '</g>';
      }
      if (ed.hover) s += '<circle cx="' + ed.hover[0] + '" cy="' + ed.hover[1] + '" r="5" fill="none" stroke="#f59e0b" stroke-width="2"/>';
    }
    return s;
  }
  // couleur d'un fil : choisie dans le panneau, sinon celle du conducteur du capteur 3 fils auquel il est relié
  const WCOL = { noir: INK, marron: '#8b5a2b', bleu: '#2563eb', rouge: '#dc2626', gris: '#9ca3af', orange: '#ea580c', violet: '#7c3aed', blanc: '#cbd5e1', vj: '#16a34a' };
  function wireCol(w) {
    if (w.col && WCOL[w.col]) return WCOL[w.col];
    const ends = [w.pts[0], w.pts[w.pts.length - 1]];
    for (const it of sch().items) {
      if (!isDet(it)) continue;
      const ps = pinsOf(it);
      for (const e of ends) { const i = ps.findIndex((p) => p.x === e[0] && p.y === e[1]); if (i === 0) return WCOL.marron; if (i === 1) return WCOL.bleu; if (i === 2) return INK; }
    }
    return INK;
  }
  function route(a, b) {
    if (a[0] === b[0] || a[1] === b[1]) return [b];
    return Math.abs(b[0] - a[0]) >= Math.abs(b[1] - a[1]) ? [[b[0], a[1]], b] : [[a[0], b[1]], b];
  }
  function bounds() {
    const sc = sch();
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    sc.items.forEach((it) => { const b = boxOf(it); x0 = Math.min(x0, b.x0 - 40); y0 = Math.min(y0, b.y0 - 30); x1 = Math.max(x1, b.x1 + 90); y1 = Math.max(y1, b.y1 + 30); });
    sc.wires.forEach((w) => w.pts.forEach((p) => { x0 = Math.min(x0, p[0] - 20); y0 = Math.min(y0, p[1] - 20); x1 = Math.max(x1, p[0] + 20); y1 = Math.max(y1, p[1] + 20); }));
    if (!isFinite(x0)) return { x: 0, y: 0, w: 600, h: 400 };
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }
  function exportSVG(scale) {
    const b = bounds(), k = scale || 1.6;
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + b.x + ' ' + b.y + ' ' + b.w + ' ' + b.h + '" width="' + (b.w * k).toFixed(0) + '" height="' + (b.h * k).toFixed(0) + '" font-family="' + FONT + '"><rect x="' + b.x + '" y="' + b.y + '" width="' + b.w + '" height="' + b.h + '" fill="#fff"/>' + drawAll(null, true) + '</svg>';
  }

  // ------------------------------------------------------------------ interface
  let built = false;
  // nom court d'un automate pour la palette
  const PLC_NAME = (m) => (m.brand === 'Siemens' ? 'Siemens ' + m.ref : m.brand === 'Crouzet' ? 'Crouzet ' + m.ref.replace(' (24 V DC)', '') : m.brand === 'RX' ? 'RX03T (type FX)' : 'Zelio ' + m.ref);
  // un seul automate par schéma : c'est celui de l'affectation (le programme et le câblage restent cohérents)
  function placePLC(key) {
    const mp = api.App.model.mapping, ex = sch().items.find((x) => x.s === 'plc'), m = GC.ZELIO_MODELS[key];
    api.pushUndo();
    mp.zelioModel = key;
    if (ex) { api.App.sel = { type: 'sch', id: ex.id }; api.changed(); api.flash('Automate du projet : ' + PLC_NAME(m) + ' (même modèle dans l\'onglet Affectation). Vérifiez les fils sur ses bornes.'); return; }
    const it = { id: uid('i'), s: 'plc', x: 200, y: 240 }; sch().items.push(it); api.App.sel = { type: 'sch', id: it.id }; api.changed();
  }
  function thumb(id) {
    if (id.startsWith('plc')) {
      const m = GC.ZELIO_MODELS[id.slice(4)] || {};
      if (m.sup === 'rx') return '<svg viewBox="0 0 60 40" width="46" height="32"><rect x="2" y="2" width="56" height="36" rx="3" fill="#ebe5d6" stroke="#9c937f"/><rect x="6" y="9" width="48" height="22" fill="#bfe3f2" stroke="#7fb3c9"/><rect x="6" y="3" width="48" height="5" fill="#3fae5a"/><rect x="6" y="32" width="48" height="5" fill="#3fae5a"/><text x="30" y="24" font-size="8" text-anchor="middle" font-weight="700" fill="#1f2937">RX03T</text></svg>';
      const st = Raccord.STY[m.brand] || Raccord.STY.Schneider;
      return '<svg viewBox="0 0 60 40" width="46" height="32"><rect x="2" y="4" width="56" height="32" rx="4" fill="' + st.body + '" stroke="' + st.edge + '"/>' + (m.display === false ? '<circle cx="12" cy="20" r="2.5" fill="#22c55e"/>' : '<rect x="7" y="12" width="24" height="14" fill="' + st.lcd + '" stroke="#4b5563"/>') + '<text x="44" y="18" font-size="6.5" text-anchor="middle" font-weight="700" fill="' + (m.brand === 'Schneider' ? '#15803d' : st.acc) + '">' + (m.brand === 'Siemens' ? 'LOGO!' : m.brand === 'Crouzet' ? 'M3' : 'Zelio') + '</text><text x="44" y="28" font-size="5.5" text-anchor="middle" fill="#1f2937">' + esc((m.ref || '').replace('LOGO! ', '').replace(' (24 V DC)', '')) + '</text></svg>';
    }
    const s = S[id]; if (!s) return '';
    if (s.th) return s.th;
    const m = Math.max(s.w, s.h);
    return '<svg viewBox="' + (-(m - s.w) / 2 - 2) + ' ' + (-(m - s.h) / 2 - 2) + ' ' + (m + 4) + ' ' + (m + 4) + '" width="34" height="34"><g fill="none" stroke="#111" stroke-width="1.6" stroke-linecap="round">' + s.b.replace(/CC/g, '#111').replace('LEDF', '#fff') + '</g></svg>';
  }
  function build() {
    S = Object.assign({}, PDFDUO_SYMBOLS, EXTRA_SYMBOLS, LOCAL);
    Object.keys(BOARD_SYMBOLS).forEach((k) => (S[k] = Object.assign({ up: true }, BOARD_SYMBOLS[k])));
    const pal = CATS.map(([cat, ids]) => '<details open><summary>' + esc(cat) + '</summary><div class="palgrid">' + ids.filter((id) => (id.startsWith('plc:') && GC.ZELIO_MODELS[id.slice(4)]) || S[id]).map((id) => { const m = id.startsWith('plc:') ? GC.ZELIO_MODELS[id.slice(4)] : null; return '<button class="palb" data-sym="' + id + '" title="' + esc(m ? m.label : S[id].n) + '">' + thumb(id) + '<span>' + esc(m ? PLC_NAME(m) : S[id].sn || S[id].n) + '</span></button>'; }).join('') + '</div></details>').join('');
    document.getElementById('racWrap').innerHTML =
      '<div class="schhead">' +
      '<button class="stool" data-t="select" title="Sélection / déplacement (V)">↖ Sélection</button><button class="stool" data-t="wire" title="Tracer un fil (W) : cliquer les points, finir sur une borne ou double-clic">✎ Fil</button>' +
      '<button id="schRot" title="Pivoter (R)">⟳ Pivoter</button><button id="schMir" title="Miroir (M)">⇋ Miroir</button><button id="schDel" title="Supprimer (Suppr)">🗑 Supprimer</button>' +
      '<span class="sep"></span><button id="schZin">＋</button><button id="schZout">−</button><button id="schFit">⤢</button>' +
      '<span class="sep"></span><button id="schExport">Exporter SVG</button><button id="schClear" class="danger">Tout effacer</button>' +
      '<span class="sp"></span><label class="chk2" title="Schéma généré automatiquement à partir de l\'affectation (pour le professeur)"><input type="checkbox" id="schCorr"> Corrigé automatique</label></div>' +
      '<div class="schbody"><div class="schpal">' + pal + '</div><div class="schcanvas"><svg id="schSvg" xmlns="http://www.w3.org/2000/svg"><defs><pattern id="schGrid" width="10" height="10" patternUnits="userSpaceOnUse"><circle cx="0" cy="0" r="0.7" fill="#cbd5e1"/></pattern></defs><rect id="schGridR" fill="url(#schGrid)"/><g id="schScene"></g></svg><div id="schHint"></div></div>' +
      '<div class="schcorr" id="schCorrView"><div class="vhead"><label>Commande des sorties <select id="racSupply"></select></label><span class="small">Schéma calculé à partir de l\'onglet Affectation (composants et verrouillages).</span><span class="sp"></span><button id="bRacSvg">Exporter SVG</button></div><div id="racView"></div></div></div>';
    document.querySelectorAll('#racWrap .palb').forEach((b) => b.addEventListener('click', () => {
      const id = b.dataset.sym;
      if (id.startsWith('plc:')) { placePLC(id.slice(4)); return; }
      ed.tool = 'place'; ed.place = id; ed.wire = null; render();
    }));
    document.querySelectorAll('#racWrap .stool').forEach((b) => b.addEventListener('click', () => { ed.tool = b.dataset.t; ed.place = null; ed.wire = null; render(); }));
    document.getElementById('schRot').onclick = () => rotateSel();
    document.getElementById('schMir').onclick = () => mirrorSel();
    document.getElementById('schDel').onclick = () => delSel();
    document.getElementById('schZin').onclick = () => { ed.view.k = Math.min(5, ed.view.k * 1.2); render(); };
    document.getElementById('schZout').onclick = () => { ed.view.k = Math.max(0.4, ed.view.k / 1.2); render(); };
    document.getElementById('schFit').onclick = fit;
    document.getElementById('schExport').onclick = () => api.download(api.fileBase() + ' - schéma de raccordement.svg', exportSVG(), 'image/svg+xml');
    document.getElementById('schClear').onclick = () => { if (!sch().items.length && !sch().wires.length) return; api.pushUndo(); api.App.model.schema = { items: [], wires: [] }; api.App.sel = null; api.changed(); api.flash('Schéma effacé (Ctrl+Z pour annuler).'); };
    document.getElementById('schCorr').onchange = (e) => { ed.showCorr = e.target.checked; render(); };
    bindCanvas();
    built = true;
  }
  function render(probe) {
    if (!built) build();
    const App = api.App;
    if (probe === undefined) probe = api.probe();
    if (App.mode !== 'sim' && Object.keys(ed.trip).length) ed.trip = {};
    document.getElementById('schCorr').checked = ed.showCorr;
    document.querySelector('#racWrap .schbody').classList.toggle('corr', ed.showCorr);
    if (ed.showCorr) { api.renderCorrige(probe); return; }
    document.querySelectorAll('#racWrap .stool').forEach((b) => b.classList.toggle('on', b.dataset.t === ed.tool));
    document.querySelectorAll('#racWrap .palb').forEach((b) => b.classList.toggle('on', ed.tool === 'place' && b.dataset.sym === ed.place));
    const svg = document.getElementById('schSvg');
    const r = svg.getBoundingClientRect(), v = ed.view;
    const w = r.width / v.k, h = r.height / v.k;
    svg.setAttribute('viewBox', v.x + ' ' + v.y + ' ' + w + ' ' + h);
    const g = document.getElementById('schGridR');
    g.setAttribute('x', Math.floor(v.x / 10) * 10); g.setAttribute('y', Math.floor(v.y / 10) * 10); g.setAttribute('width', w + 20); g.setAttribute('height', h + 20);
    document.getElementById('schScene').innerHTML = drawAll(probe);
    const hint = App.mode !== 'edit' ? 'Simulation : les contacts liés à une variable s\'ouvrent ou se ferment, les bobines alimentées passent en vert.'
      : ed.tool === 'wire' ? (ed.wire ? 'Cliquez les points du fil · finissez sur une borne ou par un double-clic · Échap pour arrêter' : 'Cliquez sur une borne (rond bleu) pour commencer un fil')
        : ed.tool === 'place' ? 'Cliquez pour poser « ' + (S[ed.place] ? S[ed.place].n : '') + ' » · R = pivoter, M = miroir · Échap pour finir'
          : sch().items.length ? 'Cliquez un symbole pour le régler (repère, variable du GRAFCET) · glissez pour déplacer · molette = zoom' : 'Choisissez un symbole dans la bibliothèque à gauche, commencez par l\'automate.';
    document.getElementById('schHint').textContent = hint;
  }
  function fit() {
    const svg = document.getElementById('schSvg'), r = svg.getBoundingClientRect(), b = bounds();
    const k = Math.min(4, Math.max(0.4, Math.min(r.width / (b.w + 40), r.height / (b.h + 40))));
    ed.view = { k, x: b.x - (r.width / k - b.w) / 2, y: b.y - (r.height / k - b.h) / 2 };
    render();
  }
  function world(e) { const svg = document.getElementById('schSvg'), r = svg.getBoundingClientRect(); return [(e.clientX - r.left) / ed.view.k + ed.view.x, (e.clientY - r.top) / ed.view.k + ed.view.y]; }
  const snapG = (p) => [Math.round(p[0] / 10) * 10, Math.round(p[1] / 10) * 10];
  function snapPin(p) {
    let best = null, bd = 64;
    sch().items.forEach((it) => pinsOf(it).forEach((q) => { const d = (q.x - p[0]) ** 2 + (q.y - p[1]) ** 2; if (d < bd) { bd = d; best = [q.x, q.y]; } }));
    if (!best) sch().wires.forEach((w) => w.pts.forEach((q) => { const d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2; if (d < 36) { best = q.slice(); } }));
    return best;
  }
  function wireAt(p) {
    return sch().wires.find((w) => { for (let i = 0; i < w.pts.length - 1; i++) { const a = w.pts[i], b = w.pts[i + 1]; if (onSeg(Math.round(p[0] / 10) * 10, Math.round(p[1] / 10) * 10, a, b)) return true; } return false; });
  }
  function finishWire() {
    if (ed.wire && ed.wire.length > 1) {
      const pts = ed.wire.filter((p, i, a) => !i || p[0] !== a[i - 1][0] || p[1] !== a[i - 1][1]);
      if (pts.length > 1) { api.pushUndo(); sch().wires.push({ id: uid('w'), pts }); api.save(); }
    }
    ed.wire = null; render();
  }
  function bindCanvas() {
    const svg = document.getElementById('schSvg');
    svg.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const App = api.App, p = world(e);
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      if (App.mode !== 'edit') {
        const it = e.target.closest('[data-it]') && sch().items.find((x) => x.id === e.target.closest('[data-it]').dataset.it);
        const nf = it && S[it.s] && isNF(S[it.s].b);
        // clic sur le relais thermique : il déclenche ; clic sur son contact basculé : on réarme
        if (it && isTherm(it) && it.rep) { if (!ed.trip[it.rep]) { ed.trip[it.rep] = true; tripContacts(it.rep, true); api.flash(it.rep + ' : relais thermique déclenché. Cliquez sur son contact pour le réarmer.'); } render(); return; }
        if (it && it.rep && ed.trip[it.rep] && S[it.s] && isContact(S[it.s].b)) { delete ed.trip[it.rep]; tripContacts(it.rep, false); render(); return; }
        if (it && S[it.s] && S[it.s].s3 && !power3(it).ok) { api.flash((it.rep || 'Capteur') + ' non alimenté : reliez le fil marron (BN) au +24 V et le fil bleu (BU) au 0 V.'); return; }
        if (it && S[it.s] && S[it.s].s2 && !power2(it).ok) { api.flash((it.rep || 'Capteur') + ' non alimenté : un détecteur 2 fils se branche en série avec l\'entrée (entre le + et l\'entrée de l\'automate).'); return; }
        if (it && it.v && api.pressInput(it.v, true, nf)) { ed.drag = { press: it.v, nf }; svg.setPointerCapture(e.pointerId); return; }
        ed.drag = { pan: true, sx: e.clientX, sy: e.clientY, vx: ed.view.x, vy: ed.view.y }; svg.setPointerCapture(e.pointerId); return;
      }
      if (e.button === 1) { ed.drag = { pan: true, sx: e.clientX, sy: e.clientY, vx: ed.view.x, vy: ed.view.y }; svg.setPointerCapture(e.pointerId); return; }
      if (ed.tool === 'wire') {
        const q = snapPin(p) || snapG(p);
        if (!ed.wire) { ed.wire = [q]; render(); return; }
        const last = ed.wire[ed.wire.length - 1];
        if (q[0] === last[0] && q[1] === last[1]) return;
        ed.wire.push(...route(last, q));
        const onPin = snapPin(p);
        if (onPin && ed.wire.length > 1) finishWire(); else render();
        return;
      }
      if (ed.tool === 'place') {
        const q = anchorAt(ed.place, snapG(p));
        api.pushUndo();
        const pre = DEF_REP[ed.place] || '';
        const n = pre ? sch().items.filter((x) => (x.rep || '').startsWith(pre) && /^\D+\d+$/.test(x.rep || '')).length + 1 : 0;
        const it = { id: uid('i'), s: ed.place, x: q[0], y: q[1], r: rotFor(ed.place), m: ed.mir, rep: pre ? pre + n : (ed.place === 'pot' ? '+24 V' : ''), v: '', txt: ed.place === 'transfo_v' ? '230 V / 24 V' : '' };
        sch().items.push(it);
        App.sel = { type: 'sch', id: it.id };
        api.changed();
        return;
      }
      const gl = e.target.closest('[data-lab]');
      if (gl) {
        const it = sch().items.find((x) => x.id === gl.dataset.lab);
        if (it) { App.sel = { type: 'sch', id: it.id }; ed.drag = { lab: it, sx: p[0], sy: p[1], lx: +it.lx || 0, ly: +it.ly || 0, moved: false, snap: JSON.stringify(App.model) }; svg.setPointerCapture(e.pointerId); api.renderPanel(); render(); return; }
      }
      const gi = e.target.closest('[data-it]'), gw = e.target.closest('[data-w]');
      if (gi) {
        const it = sch().items.find((x) => x.id === gi.dataset.it);
        App.sel = { type: 'sch', id: it.id };
        ed.drag = { it, dx: p[0] - it.x, dy: p[1] - it.y, moved: false, snap: JSON.stringify(App.model), wires: attachedWires(it) };
        svg.setPointerCapture(e.pointerId); api.renderPanel(); render(); return;
      }
      if (gw) { App.sel = { type: 'sch', id: gw.dataset.w }; api.renderPanel(); render(); return; }
      App.sel = null; api.renderPanel();
      ed.drag = { pan: true, sx: e.clientX, sy: e.clientY, vx: ed.view.x, vy: ed.view.y }; svg.setPointerCapture(e.pointerId); render();
    });
    svg.addEventListener('pointermove', (e) => {
      const p = world(e);
      if (ed.drag && ed.drag.pan) { ed.view.x = ed.drag.vx - (e.clientX - ed.drag.sx) / ed.view.k; ed.view.y = ed.drag.vy - (e.clientY - ed.drag.sy) / ed.view.k; render(); return; }
      if (ed.drag && ed.drag.lab) {
        const it = ed.drag.lab, nx = Math.round(ed.drag.lx + p[0] - ed.drag.sx), ny = Math.round(ed.drag.ly + p[1] - ed.drag.sy);
        if (nx !== (+it.lx || 0) || ny !== (+it.ly || 0)) { if (!ed.drag.moved) { api.App.undo.push(ed.drag.snap); ed.drag.moved = true; } it.lx = nx; it.ly = ny; render(); }
        return;
      }
      if (ed.drag && ed.drag.it) {
        const it = ed.drag.it, nx = Math.round((p[0] - ed.drag.dx) / 10) * 10, ny = Math.round((p[1] - ed.drag.dy) / 10) * 10;
        if (nx !== it.x || ny !== it.y) {
          if (!ed.drag.moved) { api.App.undo.push(ed.drag.snap); ed.drag.moved = true; }
          const dx = nx - it.x, dy = ny - it.y;
          it.x = nx; it.y = ny;
          moveWireEnds(ed.drag.wires, dx, dy);
          render();
        }
        return;
      }
      if (api.App.mode === 'edit' && (ed.tool === 'wire' || ed.tool === 'place')) {
        ed.mouse = ed.tool === 'wire' ? (snapPin(p) || snapG(p)) : snapG(p);
        ed.hover = ed.tool === 'wire' ? snapPin(p) : null;
        render();
      }
    });
    const up = () => { if (ed.drag && ed.drag.press) api.pressInput(ed.drag.press, false, ed.drag.nf); if (ed.drag && ed.drag.moved) api.changed(true); ed.drag = null; };
    svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
    svg.addEventListener('dblclick', () => { if (ed.tool === 'wire') finishWire(); });
    svg.addEventListener('pointerleave', () => { ed.mouse = null; ed.hover = null; if (api.App.tab === 'rac') render(); });
    svg.addEventListener('wheel', (e) => {
      e.preventDefault();
      const p = world(e), r = svg.getBoundingClientRect();
      ed.view.k = Math.min(5, Math.max(0.4, ed.view.k * (e.deltaY < 0 ? 1.12 : 1 / 1.12)));
      ed.view.x = p[0] - (e.clientX - r.left) / ed.view.k; ed.view.y = p[1] - (e.clientY - r.top) / ed.view.k;
      render();
    }, { passive: false });
  }
  // les fils accrochés aux bornes suivent le symbole déplacé
  function attachedWires(it) {
    const pins = pinsOf(it).map((p) => p.x + ',' + p.y), res = [];
    sch().wires.forEach((w) => { [0, w.pts.length - 1].forEach((i) => { if (pins.includes(w.pts[i][0] + ',' + w.pts[i][1])) res.push({ w, i }); }); });
    return res;
  }
  function moveWireEnds(list, dx, dy) {
    list.forEach(({ w, i }) => {
      const p = w.pts[i], j = i === 0 ? 1 : w.pts.length - 2;
      const q = w.pts[j];
      const wasV = q && p[0] === q[0], wasH = q && p[1] === q[1];
      p[0] += dx; p[1] += dy;
      if (q && w.pts.length > 2) { if (wasV) q[0] += dx; else if (wasH) q[1] += dy; }
      else if (q && w.pts.length === 2 && p[0] !== q[0] && p[1] !== q[1]) { const corner = wasV ? [q[0], p[1]] : [p[0], q[1]]; w.pts.splice(i === 0 ? 1 : w.pts.length - 1, 0, corner); }
    });
  }
  // le symbole est posé de façon que sa première borne tombe sur le point cliqué
  // les capteurs 3 fils sont dessinés déjà verticaux (fils d'alimentation en haut)
  const rotFor = (sym) => (S[sym] && (S[sym].s3 || S[sym].s2 || S[sym].up) ? (ed.rot + 270) % 360 : ed.rot);
  function anchorAt(sym, q) {
    const s = S[sym]; if (!s || !s.p || !s.p.length) return q;
    const p0 = tf({ s: sym, x: 0, y: 0, r: rotFor(sym), m: ed.mir }, s.p[0][0], s.p[0][1]);
    return [q[0] - p0[0], q[1] - p0[1]];
  }
  function selItem() { const s = api.App.sel; return s && s.type === 'sch' ? sch().items.find((x) => x.id === s.id) : null; }
  function rotateSel() {
    const it = selItem();
    if (ed.tool === 'place') { ed.rot = (ed.rot + 90) % 360; render(); return; }
    if (!it || it.s === 'plc') return;
    api.pushUndo(); it.r = ((it.r || 0) + 90) % 360; api.changed(true);
  }
  function mirrorSel() {
    const it = selItem();
    if (ed.tool === 'place') { ed.mir = !ed.mir; render(); return; }
    if (!it || it.s === 'plc') return;
    api.pushUndo(); it.m = !it.m; api.changed(true);
  }
  function delSel() {
    const s = api.App.sel; if (!s || s.type !== 'sch') return;
    api.pushUndo();
    const sc = sch();
    sc.items = sc.items.filter((x) => x.id !== s.id); sc.wires = sc.wires.filter((x) => x.id !== s.id);
    api.App.sel = null; api.changed();
  }
  function key(e) {
    if (api.App.mode !== 'edit' || ed.showCorr) return false;
    const k = e.key.toLowerCase();
    if (e.key === 'Escape') { if (ed.wire) finishWire(); ed.tool = 'select'; ed.place = null; render(); return true; }
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); delSel(); return true; }
    if (k === 'r') { rotateSel(); return true; }
    if (k === 'm') { mirrorSel(); return true; }
    if (k === 'w') { ed.tool = 'wire'; ed.place = null; render(); return true; }
    if (k === 'v') { ed.tool = 'select'; ed.place = null; ed.wire = null; render(); return true; }
    return false;
  }

  // ------------------------------------------------------------------ panneau de réglage
  function panelHTML(id) {
    const sc = sch(), it = sc.items.find((x) => x.id === id), w = sc.wires.find((x) => x.id === id);
    if (w) return '<h3 class="nm">Fil</h3><p class="small">' + w.pts.length + ' points.</p><label>Couleur du fil <select id="schWCol">' + [['', 'automatique (couleur du capteur 3 fils)'], ['noir', 'noir'], ['marron', 'marron'], ['bleu', 'bleu'], ['rouge', 'rouge'], ['gris', 'gris'], ['orange', 'orange'], ['violet', 'violet'], ['blanc', 'blanc'], ['vj', 'vert-jaune (terre)']].map(([v, t]) => '<option value="' + v + '"' + ((w.col || '') === v ? ' selected' : '') + '>' + t + '</option>').join('') + '</select></label><div class="row"><button id="schPDel" class="danger">Supprimer le fil</button></div>';
    if (!it) return '';
    const c = api.App.comp;
    if (it.s === 'plc') {
      const info = plcInfo();
      const cur = api.App.model.mapping.zelioModel || 'generic';
      return '<h3 class="nm">Automate</h3><label>Modèle <select id="schPlcM">' + Object.keys(GC.ZELIO_MODELS).map((k) => '<option value="' + k + '"' + (k === cur ? ' selected' : '') + '>' + esc(GC.ZELIO_MODELS[k].label) + '</option>').join('') + '</select></label>' +
        '<p class="small">C\'est le même modèle que dans l\'onglet <b>Affectation</b> : le programme et le câblage restent cohérents. ' + (info.model.outT === 'npn' ? 'Entrées NPN : un contact relie X à XCOM (0 V). Sorties transistor : la charge se branche entre le + et Y, YCOM au 0 V (courant continu seulement).' : 'Reliez les entrées aux boutons et capteurs, les sorties relais aux bobines et voyants.') + '</p><div class="row"><button id="schPDel" class="danger">Retirer l\'automate</button></div>';
    }
    const s = S[it.s];
    const vars = c.inputs.concat(c.outputs, c.internals);
    let p3 = '';
    if (s && s.s2) {
      const pw = power2(it);
      const ck = (v) => '<b style="color:' + (v ? '#15803d' : '#dc2626') + '">' + (v ? '✓' : '✗') + '</b> ';
      p3 = '<div style="font-size:13px;margin:6px 0;line-height:1.6">' + ck(pw.sup) + '<span>un fil à l\'alimentation (+ ou 0 V)</span><br>' + ck(pw.inp) + '<span>l\'autre fil vers une entrée de l\'automate</span></div>' +
        '<p class="small">Un détecteur 2 fils se branche en série avec l\'entrée, comme un bouton : il est alimenté à travers l\'entrée de l\'automate. Fil marron (BN) côté +, fil bleu (BU) côté 0 V. Son voyant orange s\'allume quand il détecte.</p>';
    }
    if (s && s.s3) {
      const pw = power3(it);
      const ck = (v) => '<b style="color:' + (v ? '#15803d' : '#dc2626') + '">' + (v ? '✓' : '✗') + '</b> ';
      p3 = '<div style="font-size:13px;margin:6px 0;line-height:1.6">' + ck(pw.bn) + '<span>fil marron (BN) au +</span><br>' + ck(pw.bu) + '<span>fil bleu (BU) au 0 V</span><br>' + ck(pw.bk) + '<span>fil noir (BK) vers une entrée de l\'automate</span></div>' +
        '<p class="small">Un détecteur 3 fils contient de l\'électronique : il doit être alimenté (marron au +, bleu au 0 V) pour détecter. Sa sortie (noir) envoie le + vers l\'entrée quand il détecte : son voyant orange s\'allume.</p>';
    }
    return '<h3 class="nm">' + esc(s ? s.n : it.s) + '</h3>' + p3 +
      '<label>Repère<input id="schRep" value="' + esc(it.rep || '') + '" placeholder="ex. S1, KM1, F2, Q1"></label>' +
      (it.s === 'pot' ? '' : '<label>Variable du GRAFCET (pour l\'animation)<input id="schVar" list="schVars" value="' + esc(it.v || '') + '" placeholder="ex. dcy, KM1" spellcheck="false"></label><datalist id="schVars">' + vars.map((n) => '<option value="' + esc(n) + '">').join('') + '</datalist>' +
        '<label>Caractéristique<input id="schTxt" value="' + esc(it.txt || '') + '" placeholder="ex. 2 A, 230 V / 24 V, 61-62"></label>') +
      '<div class="row"><button id="schPRot">⟳ Pivoter</button><button id="schPMir">⇋ Miroir</button>' + '</div>' +
      '<label>Place du repère <select id="schPSide">' + [['', 'automatique (à gauche si possible)'], ['l', 'à gauche'], ['r', 'à droite'], ['t', 'au-dessus'], ['b', 'en dessous']].map(([v, t]) => '<option value="' + v + '"' + ((it.side || '') === v ? ' selected' : '') + '>' + t + '</option>').join('') + '</select></label>' +
      '<p class="small">Astuce : glissez le repère avec la souris pour le placer où vous voulez.' + (it.lx || it.ly ? ' <a href="#" id="schPLabReset">Remettre à sa place</a>' : '') + '</p>' +
      '<p class="small">Liez un bouton ou un capteur à son entrée (ex. dcy), une bobine ou un contact de contacteur à sa sortie (ex. KM2) : en simulation, le contact s\'ouvre ou se ferme comme sur l\'installation.</p>' +
      '<div class="row"><button id="schPDel" class="danger">Supprimer</button></div>';
  }
  function bindPanel(id) {
    const it = sch().items.find((x) => x.id === id);
    const on = (sel, ev, f) => { const el = document.getElementById(sel); if (el) el.addEventListener(ev, f); };
    on('schPDel', 'click', delSel);
    const w = sch().wires.find((x) => x.id === id);
    if (w) on('schWCol', 'change', (e) => { api.pushUndo(); if (e.target.value) w.col = e.target.value; else delete w.col; api.changed(true); });
    on('schPlcM', 'change', (e) => placePLC(e.target.value));
    if (!it) return;
    const set = (k) => (e) => { api.pushUndo(); it[k] = e.target.value.trim(); api.changed(true); };
    on('schRep', 'change', set('rep')); on('schVar', 'change', set('v')); on('schTxt', 'change', set('txt'));
    on('schPRot', 'click', () => { rotateSel(); api.renderPanel(); });
    on('schPMir', 'click', mirrorSel);
    on('schPSide', 'change', (e) => { api.pushUndo(); it.side = e.target.value; delete it.lx; delete it.ly; api.changed(); });
    on('schPLabReset', 'click', (e) => { e.preventDefault(); api.pushUndo(); delete it.lx; delete it.ly; api.changed(); });
  }

  return {
    init: (a) => { api = a; build(); setInterval(() => { if (Object.keys(ed.trip).length && api.App.tab === 'rac' && !api.App.running) render(); }, 350); }, render, key, panelHTML, bindPanel, exportSVG, fit,
    isEmpty: () => !sch().items.length && !sch().wires.length, ed,
  };
})();
if (typeof module !== 'undefined') module.exports = Schema;
