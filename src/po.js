/* =====================================================================
   GRAFCET DUO — partie opérative animée
   Chaque appareil lit les sorties de l'automate (actionneurs) et
   écrit ses capteurs dans les entrées pendant la simulation.
   ===================================================================== */
var PO = (function () {
  'use strict';
  let api = null;
  const rt = {};            // états d'animation par appareil
  let time = 0;
  let lastSim = null;          // dernier état de l'automate (couplages entre appareils)
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const F = '"Segoe UI", Roboto, Arial, sans-serif';
  // petits outils de dessin
  const R = (x, y, w, h, f, s, rx, extra) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '"' + (rx ? ' rx="' + rx + '"' : '') + ' fill="' + (f || 'none') + '" stroke="' + (s || 'none') + '"' + (extra || '') + '/>';
  const C = (x, y, r, f, s, extra) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + (f || 'none') + '" stroke="' + (s || 'none') + '"' + (extra || '') + '/>';
  const Pth = (d, s, w, f, extra) => '<path d="' + d + '" stroke="' + (s || '#111') + '" stroke-width="' + (w || 1.5) + '" fill="' + (f || 'none') + '"' + (extra || '') + '/>';
  const T = (x, y, t, size, fill, anchor, bold) => '<text x="' + x + '" y="' + y + '" font-size="' + (size || 12) + '" fill="' + (fill || '#111') + '"' + (anchor ? ' text-anchor="' + anchor + '"' : '') + (bold ? ' font-weight="700"' : '') + ' font-family=\'' + F + '\'>' + esc(t) + '</text>';
  const led = (x, y, on, r) => (on ? C(x, y, (r || 4.5) + 4, '#ef4444', null, ' opacity="0.35"') : '') + C(x, y, r || 4.5, on ? '#ef4444' : '#4b5563', '#111', ' stroke-width="0.8"');
  const flow = (d, on, col) => Pth(d, on ? (col || '#3b82f6') : '#94a3b8', 6, 'none', on ? ' stroke-dasharray="8 6" stroke-dashoffset="' + (-time * 40).toFixed(1) + '" stroke-linecap="round"' : ' stroke-linecap="round"');
  const box = (x, y, w, h) => R(x, y, w, h, '#c08a4f', '#7c4a1e', 2, ' stroke-width="1.5"') + Pth('M' + (x + w / 2) + ' ' + y + 'V' + (y + h), '#e8c48f', 3);
  const varLab = (x, y, name, on, anchor) => (name ? T(x, y, name, 11, on ? '#15803d' : '#2563eb', anchor || 'middle', true) : '');
  const warnT = (x, y, t) => '<g>' + R(x - 4, y - 14, t.length * 7 + 12, 20, '#fef2f2', '#dc2626', 4) + T(x + 2, y, '⚠ ' + t, 12, '#b91c1c', null, true) + '</g>';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // moteur animé réutilisable : le ventilateur tourne dans le sens commandé (angle cumulé a),
  // les contacteurs affectés s'affichent sous le moteur, en vert quand ils sont commandés.
  // dirs : [{ t: '↻', n: 'KM1', on: true }, …]
  function motW(x, y, a, label, dirs, title) {
    let s = '';
    if (title) s += T(x, y - 6, title, 10, '#334155', null, true);
    s += R(x, y, 42, 30, '#3b82f6', '#1e3a8a', 4, ' stroke-width="1.2"');
    for (let i = 0; i < 4; i++) s += Pth('M' + (x + 6 + i * 9) + ' ' + (y + 2) + ' V' + (y + 28), '#60a5fa', 1.5);
    s += T(x + 21, y + 20, label, 11, '#fff', 'middle', true) + R(x + 42, y + 11, 8, 8, '#9ca3af', '#111');
    const cx = x + 64, cy = y + 15;
    s += '<g transform="rotate(' + ((a || 0) % 360).toFixed(1) + ' ' + cx + ' ' + cy + ')">' + C(cx, cy, 13, '#e5e7eb', '#1f2937', ' stroke-width="1.2"');
    for (let i = 0; i < 3; i++) s += '<g transform="rotate(' + i * 120 + ' ' + cx + ' ' + cy + ')">' + Pth('M' + cx + ' ' + cy + ' q7 -5 3 -12', '#1f2937', 3, 'none', ' stroke-linecap="round"') + '</g>';
    s += '</g>' + C(cx, cy, 2.5, '#111');
    return s + chips(x, y + 34, dirs);
  }
  // étiquettes des contacteurs (vertes quand ils sont commandés)
  function chips(x, y, dirs) {
    let s = '', lx = x;
    (dirs || []).forEach((d) => {
      const txt = d.t + ' ' + (d.n || '—'), w = txt.length * 6.6 + 12;
      s += R(lx, y, w - 4, 16, d.on ? '#dcfce7' : '#f1f5f9', d.on ? '#16a34a' : '#cbd5e1', 3) + T(lx + (w - 4) / 2, y + 12, txt, 10.5, d.on ? '#15803d' : (d.n ? '#2563eb' : '#94a3b8'), 'middle', true);
      lx += w;
    });
    return s;
  }
  // pièces déplaçables d'un système (capteurs, moteurs) : décalage mémorisé dans p[k + 'DX'] / p[k + 'DY'].
  // Les capteurs de position détectent là où on les place.
  const off = (p, k) => [+p[k + 'DX'] || 0, +p[k + 'DY'] || 0];
  // capteur ou moteur d'un système retiré (case « présent » décochée) ; les capteurs « en plus » (def.extra) sont absents tant qu'on ne les ajoute pas
  const absent = (p, k) => (p.__extra && p.__extra.includes(k) ? !p[k + 'On'] : !!p[k + 'Off']);
  const subG = (p, k, inner) => { if (absent(p, k)) return ''; const [dx, dy] = off(p, k); return '<g data-sub="' + k + '" style="cursor:move"' + (dx || dy ? ' transform="translate(' + dx + ' ' + dy + ')"' : '') + '>' + inner + '</g>'; };
  // sens de rotation : +1 sens 1 (↻), −1 sens 2 (↺), 0 arrêt ; angle cumulé dans st[key]
  const turn = (st, key, dir, dt, k) => { st[key] = ((st[key] || 0) + dir * dt * (k || 0.5)) % 360; };

  // ------------------------------------------------------------------ catalogue des appareils
  const D = {};
  // Boutons et commandes ------------------------------------------------
  // bouton « coup de poing » vu en perspective : la tête s'enfonce quand on appuie
  const BPCOL = { vert: ['#22c55e', '#15803d'], noir: ['#3f3f46', '#09090b'], bleu: ['#3b82f6', '#1e3a8a'], rouge: ['#ef4444', '#7f1d1d'], jaune: ['#facc15', '#a16207'] };
  function easePress(st, dt) { const tg = st.p ? 1 : 0; st.pp = (st.pp || 0) + (tg - (st.pp || 0)) * Math.min(1, (dt || 0) / 45); if (Math.abs(st.pp - tg) < 0.01) st.pp = tg; }
  function bpDraw(st, sn, p, varName) {
    const [c1, c2] = BPCOL[p.col] || BPCOL.vert;
    const pp = st.pp === undefined ? (st.p ? 1 : 0) : st.pp, yTop = 46 + pp * 15;
    const lab = String(p.txt || '').toUpperCase(), fs = Math.min(10, 104 / Math.max(1, lab.length));
    let s = R(4, 0, 82, 18, '#111827', '#000', 2) + T(45, 9 + fs * 0.38, lab, fs, '#fff', 'middle', true);
    s += R(8, 62, 74, 52, '#cbd5e1', '#64748b', 6) + R(8, 62, 74, 8, '#e2e8f0', null, 6);
    s += '<ellipse cx="45" cy="76" rx="29" ry="10" fill="#9ca3af" stroke="#4b5563"/><ellipse cx="45" cy="74" rx="26" ry="8.5" fill="#e5e7eb" stroke="#6b7280"/>';
    s += Pth('M24 ' + yTop + ' V74 A21 7 0 0 0 66 74 V' + yTop + ' Z', '#111', 1, c2);
    s += '<ellipse cx="45" cy="' + yTop + '" rx="21" ry="7" fill="' + c1 + '" stroke="#111" stroke-width="1"/>';
    s += '<ellipse cx="39" cy="' + (yTop - 2) + '" rx="9" ry="2.6" fill="#fff" opacity="' + (0.45 - pp * 0.3).toFixed(2) + '"/>';
    if (st.p) s += T(45, 128, 'appuyé', 9, '#475569', 'middle');
    return s + varLab(45, 144, varName, sn);
  }
  function mkBP(label, col, nf, txt, dvar) {
    return {
      label, cat: 'Commandes', w: 90, h: 150,
      ins: [{ k: 's', l: nf ? 'Contact (NF)' : 'Contact (NO)', d: dvar, comp: nf ? 'bp_nf' : 'bp_no' }],
      params: [{ k: 'txt', l: 'Texte de l\'étiquette', d: txt }, { k: 'col', l: 'Couleur', d: col, opts: ['vert', 'noir', 'bleu', 'rouge', 'jaune'] }, { k: 'nf', l: 'Contact à ouverture (NF)', d: nf }],
      sense: (st, p) => ({ s: p.nf ? !st.p : !!st.p }),
      press: (st, x, y, down) => { st.p = down; },
      step: (st, cmd, dt) => easePress(st, dt),
      draw: (st, cmd, sn, p, b) => bpDraw(st, sn.s, p, b.s),
    };
  }
  D.bp = mkBP('Bouton poussoir (couleur au choix)', 'vert', false, 'Dcy', 'dcy');
  D.bp_vert = mkBP('Bouton marche vert', 'vert', false, 'Marche', 'm');
  D.bp_noir = mkBP('Bouton marche noir', 'noir', false, 'Marche', 'm');
  D.bp_bleu = mkBP('Bouton marche bleu', 'bleu', false, 'Marche', 'm');
  D.bp_rouge = mkBP('Bouton arrêt rouge (NF)', 'rouge', true, 'Arrêt', 'ar');
  D.commut = {
    label: 'Commutateur 0 / 1', cat: 'Commandes', w: 86, h: 110,
    ins: [{ k: 's', l: 'Contact', d: 'auto', comp: 'inter_maintenu' }], params: [{ k: 'txt', l: 'Texte', d: 'Auto' }],
    sense: (st) => ({ s: !!st.on }),
    press: (st, x, y, down) => { if (down) st.on = !st.on; },
    draw(st, cmd, sn, p, b) {
      const a = st.on ? 40 : -40;
      return T(43, 14, p.txt, 13, '#111', 'middle', true) + R(13, 22, 60, 60, '#e5e7eb', '#6b7280', 8) + T(24, 36, '0', 11, '#111', 'middle', true) + T(62, 36, '1', 11, '#111', 'middle', true) +
        C(43, 54, 20, '#1f2937', '#111') + '<g transform="rotate(' + a + ' 43 54)">' + R(39, 34, 8, 40, '#d1d5db', '#111', 3) + '</g>' + varLab(43, 100, b.s, sn.s);
    },
  };
  D.au = {
    label: 'Arrêt d\'urgence (ATU, coup de poing)', cat: 'Commandes', w: 110, h: 160,
    ins: [{ k: 's', l: 'Contact (NF)', d: 'atu', comp: 'au' }], params: [],
    sense: (st) => ({ s: !st.p }),
    // 1er clic : on frappe le coup de poing (il reste enfoncé, verrouillé) ; 2e clic : on le tourne pour le déverrouiller
    press(st, x, y, down) { if (down) { st.p = !st.p; if (!st.p) st.turn = 1; } },
    step(st, cmd, dt) { easePress(st, dt); if (st.turn) st.turn = Math.max(0, st.turn - (dt || 0) / 600); },
    draw(st, cmd, sn, p, b) {
      const pp = st.pp === undefined ? (st.p ? 1 : 0) : st.pp, yTop = 44 + pp * 14;
      let s = R(2, 0, 106, 18, '#111827', '#000', 2) + T(55, 12.5, 'ARRÊT D\'URGENCE', 8.5, '#fff', 'middle', true);
      s += R(10, 70, 90, 48, '#facc15', '#a16207', 6) + R(10, 70, 90, 8, '#fde047', null, 6);
      s += '<ellipse cx="55" cy="80" rx="40" ry="13" fill="#fde047" stroke="#a16207" stroke-width="1.2"/>';
      for (let i = 0; i < 12; i++) { const a = i * 30 * Math.PI / 180; s += T(55 + Math.cos(a) * 33, 82 + Math.sin(a) * 10.5, '·', 8, '#a16207', 'middle'); }
      s += '<ellipse cx="55" cy="80" rx="14" ry="5" fill="#7f1d1d"/>' + R(43, yTop + 6, 24, Math.max(0, 80 - yTop - 6), '#991b1b', null);
      const rot = st.turn ? Math.sin((1 - st.turn) * Math.PI) * 35 : 0;   // le champignon tourne puis revient
      s += '<g transform="translate(55 ' + yTop + ') scale(' + (Math.cos(rot * Math.PI / 180) * 0.25 + 0.75).toFixed(3) + ' 1) translate(-55 ' + (-yTop) + ')">';
      s += Pth('M25 ' + yTop + ' Q25 ' + (yTop + 18) + ' 55 ' + (yTop + 18) + ' Q85 ' + (yTop + 18) + ' 85 ' + yTop + ' Z', '#111', 1, '#b91c1c');
      s += '<ellipse cx="55" cy="' + yTop + '" rx="30" ry="11" fill="#ef4444" stroke="#111"/><ellipse cx="46" cy="' + (yTop - 3) + '" rx="12" ry="3.2" fill="#fff" opacity="' + (0.5 - pp * 0.25).toFixed(2) + '"/>';
      s += Pth('M' + (55 - 14 * Math.cos(rot * 0.05)) + ' ' + yTop + ' h28', '#7f1d1d', 1, 'none', ' opacity="0.5"') + '</g>';
      if (st.p) s += Pth('M30 ' + (yTop - 16) + ' A28 10 0 0 1 80 ' + (yTop - 16), '#15803d', 2.2, 'none', ' stroke-dasharray="5 3" stroke-dashoffset="' + (-time * 20).toFixed(1) + '"') + Pth('M80 ' + (yTop - 16) + ' l-7 -4 m7 4 l-2 -8', '#15803d', 2.2);
      s += T(55, 132, st.p ? 'verrouillé : cliquer pour tourner' : 'cliquer pour frapper', 8, st.p ? '#b91c1c' : '#475569', 'middle', !!st.p);
      return s + varLab(55, 150, b.s, sn.s);
    },
  };
  D.voyant = {
    label: 'Voyant', cat: 'Signalisation', w: 70, h: 100,
    outs: [{ k: 'on', l: 'Allumage', d: 'H1' }], params: [{ k: 'col', l: 'Couleur', d: 'vert', opts: ['vert', 'rouge', 'orange', 'blanc', 'bleu'] }, { k: 'txt', l: 'Texte', d: 'Marche' }],
    draw(st, cmd, sn, p, b) {
      const col = { vert: '#22c55e', rouge: '#ef4444', orange: '#f59e0b', blanc: '#f8fafc', bleu: '#3b82f6' }[p.col] || '#22c55e';
      return T(35, 13, p.txt, 11, '#111', 'middle', true) + C(35, 48, 26, '#d1d5db', '#4b5563') + (cmd.on ? C(35, 48, 30, col, null, ' opacity="0.35"') : '') +
        C(35, 48, 18, cmd.on ? col : '#475569', '#111', ' stroke-width="1.2"') + (cmd.on ? C(30, 43, 5, '#fff', null, ' opacity="0.6"') : '') + varLab(35, 92, b.on, cmd.on);
    },
  };
  D.sirene = {
    label: 'Sirène / klaxon', cat: 'Signalisation', w: 100, h: 90,
    outs: [{ k: 'on', l: 'Marche', d: 'H2' }], params: [],
    draw(st, cmd, sn, p, b) {
      let w = Pth('M10 30 H30 L58 12 V68 L30 50 H10 Z', '#111', 1.5, cmd.on ? '#f59e0b' : '#9ca3af');
      if (cmd.on) for (let i = 0; i < 3; i++) { const r = 12 + ((time * 30 + i * 10) % 30); w += Pth('M' + (62 + r * 0.3) + ' ' + (40 - r) + ' A ' + r + ' ' + r + ' 0 0 1 ' + (62 + r * 0.3) + ' ' + (40 + r), '#f59e0b', 2, 'none', ' opacity="' + (1 - r / 42).toFixed(2) + '"'); }
      return w + varLab(40, 84, b.on, cmd.on);
    },
  };
  // Éclairage -------------------------------------------------------------
  const LUMCOL = { 'blanc chaud': '#fde68a', 'blanc froid': '#e0f2fe', rouge: '#ef4444', vert: '#22c55e', bleu: '#3b82f6', ambre: '#f59e0b', violet: '#a855f7', rose: '#ec4899' };
  const LCOLS = ['blanc chaud', 'blanc froid', 'rouge', 'vert', 'bleu', 'ambre', 'violet', 'rose'];
  const glow = (x, y, r, col, op) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + col + '" opacity="' + (op || 0.3) + '"/>';
  const beam = (x1, x2, y, x3, x4, y2, col, op) => Pth('M' + x1 + ' ' + y + ' L' + x2 + ' ' + y + ' L' + x4 + ' ' + y2 + ' L' + x3 + ' ' + y2 + ' Z', 'none', 0, col, ' opacity="' + (op || 0.35) + '"');
  const lampOuts = (d) => [{ k: 'on', l: 'Allumage', d: d || 'L1' }];
  const lampTxt = (d) => ({ k: 'txt', l: 'Texte', d });
  D.spot = {
    label: 'Spot encastré LED', cat: 'Éclairage', w: 100, h: 130,
    outs: lampOuts('L1'), params: [lampTxt('Spot'), { k: 'col', l: 'Couleur', d: 'blanc chaud', opts: LCOLS }],
    draw(st, cmd, sn, p, b) {
      const col = LUMCOL[p.col] || LUMCOL['blanc chaud'];
      let s = T(50, 11, p.txt || '', 10, '#111', 'middle', true) + R(0, 16, 100, 10, '#e5e7eb', '#9ca3af');
      if (cmd.on) s += beam(38, 62, 32, 8, 92, 108, col, 0.38);
      s += '<ellipse cx="50" cy="28" rx="17" ry="5" fill="#cbd5e1" stroke="#475569"/>' + '<ellipse cx="50" cy="29" rx="10" ry="3.2" fill="' + (cmd.on ? '#fff' : '#64748b') + '" stroke="#334155"/>';
      if (cmd.on) s += glow(50, 30, 14, col, 0.45);
      return s + varLab(50, 124, b.on, cmd.on);
    },
  };
  // tube fluorescent : quelques clignotements à l'allumage (starter), sauf en tube LED
  function neon(n) {
    return {
      label: n === 1 ? 'Réglette fluorescente 1 tube' : 'Luminaire fluorescent 2 tubes', cat: 'Éclairage', w: 230, h: n === 1 ? 70 : 88,
      outs: lampOuts('L1'), params: [lampTxt(n === 1 ? 'Réglette' : 'Luminaire 2 tubes'), { k: 'led', l: 'Tubes LED (allumage instantané)', d: false }],
      step(st, cmd, dt) { st.t = cmd.on ? (st.t || 0) + dt : 0; },
      draw(st, cmd, sn, p, b) {
        const t = st.t || 0, lit = cmd.on && (p.led || t > 900 || [[0, 120], [260, 330], [560, 640]].some(([a, z]) => t >= a && t < z));
        let s = T(115, 11, p.txt || '', 10, '#111', 'middle', true) + R(4, 16, 222, n === 1 ? 22 : 40, '#f1f5f9', '#64748b', 4, ' stroke-width="1.2"');
        for (let i = 0; i < n; i++) {
          const y = 22 + i * 17;
          if (lit) s += R(12, y - 5, 206, 20, '#f0f9ff', null, 8, ' opacity="0.8"');
          s += R(14, y, 202, 9, lit ? '#ffffff' : '#cbd5e1', lit ? '#7dd3fc' : '#94a3b8', 4.5) + R(10, y + 1, 6, 7, '#475569', null) + R(214, y + 1, 6, 7, '#475569', null);
        }
        if (lit) s += beam(10, 220, n === 1 ? 38 : 56, -4, 234, n === 1 ? 56 : 74, '#e0f2fe', 0.5);
        else if (cmd.on) s += T(115, n === 1 ? 52 : 70, 'amorçage…', 9, '#64748b', 'middle');
        return s + varLab(115, n === 1 ? 66 : 84, b.on, cmd.on);
      },
    };
  }
  D.neon1 = neon(1);
  D.neon2 = neon(2);
  D.dalle = {
    label: 'Dalle LED carrée (600 × 600)', cat: 'Éclairage', w: 130, h: 150,
    outs: lampOuts('L1'), params: [lampTxt('Dalle LED')],
    draw(st, cmd, sn, p, b) {
      let s = T(65, 11, p.txt || '', 10, '#111', 'middle', true);
      if (cmd.on) s += R(2, 14, 126, 126, '#e0f2fe', null, 6, ' opacity="0.6"');
      s += R(10, 22, 110, 110, '#e5e7eb', '#64748b', 2, ' stroke-width="1.5"') + R(16, 28, 98, 98, cmd.on ? '#ffffff' : '#cbd5e1', '#94a3b8');
      for (let i = 1; i < 4; i++) s += Pth('M' + (16 + i * 24.5) + ' 28 V126 M16 ' + (28 + i * 24.5) + ' H114', cmd.on ? '#e0f2fe' : '#b6c2cf', 0.8);
      return s + varLab(65, 146, b.on, cmd.on);
    },
  };
  // ampoule : boîtier Plexo (saillie étanche, gris) avec douille, ou hublot (verre et grille de protection)
  D.ampoule = {
    label: 'Ampoule sur douille (boîte Plexo)', cat: 'Éclairage', w: 100, h: 150,
    outs: lampOuts('L1'), params: [lampTxt('Ampoule'), { k: 'col', l: 'Couleur', d: 'blanc chaud', opts: LCOLS }],
    draw(st, cmd, sn, p, b) {
      const col = LUMCOL[p.col] || LUMCOL['blanc chaud'];
      let s = T(50, 11, p.txt || '', 10, '#111', 'middle', true) + R(0, 16, 100, 6, '#d6d3d1', '#a8a29e');
      s += R(26, 22, 48, 30, '#9ca3af', '#4b5563', 4) + R(30, 26, 40, 4, '#d1d5db', null, 2) + T(50, 44, 'Plexo', 8, '#e5e7eb', 'middle', true);
      s += R(42, 52, 16, 16, '#f5f5f4', '#57534e', 2) + Pth('M42 58 H58 M42 63 H58', '#a8a29e', 1);
      if (cmd.on) { s += glow(50, 90, 34, col, 0.28); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; s += Pth('M' + (50 + Math.cos(a) * 26).toFixed(1) + ' ' + (90 + Math.sin(a) * 26).toFixed(1) + ' L' + (50 + Math.cos(a) * 34).toFixed(1) + ' ' + (90 + Math.sin(a) * 34).toFixed(1), col, 2.2, 'none', ' stroke-linecap="round"'); } }
      s += Pth('M44 68 L44 74 Q30 82 32 92 A18 18 0 0 0 68 92 Q70 82 56 74 L56 68 Z', '#57534e', 1.2, cmd.on ? '#fffbeb' : '#e7e5e4');
      s += Pth('M46 92 l2 -8 l2 6 l2 -6 l2 8', cmd.on ? '#f59e0b' : '#78716c', 1.2);
      return s + varLab(50, 144, b.on, cmd.on);
    },
  };
  D.hublot = {
    label: 'Hublot (verre et grille de protection)', cat: 'Éclairage', w: 120, h: 140,
    outs: lampOuts('L1'), params: [lampTxt('Hublot')],
    draw(st, cmd, sn, p, b) {
      let s = T(60, 11, p.txt || '', 10, '#111', 'middle', true);
      if (cmd.on) s += glow(60, 70, 58, '#fde68a', 0.3);
      s += C(60, 70, 48, '#374151', '#111', ' stroke-width="1.5"') + C(60, 70, 40, cmd.on ? '#fffbeb' : '#cbd5e1', '#1f2937');
      if (cmd.on) s += C(60, 70, 18, '#fde68a', null, ' opacity="0.9"');
      s += Pth('M20 70 H100 M60 30 V110 M32 42 L88 98 M88 42 L32 98', '#1f2937', 2.2) + C(60, 70, 40, 'none', '#1f2937', ' stroke-width="2"');
      return s + varLab(60, 134, b.on, cmd.on);
    },
  };
  // projecteur de scène (PAR) sur sa lyre de fixation
  D.projecteur = {
    label: 'Projecteur de scène (PAR)', cat: 'Éclairage', w: 150, h: 190,
    outs: lampOuts('L1'), params: [lampTxt('Projecteur'), { k: 'col', l: 'Couleur du filtre', d: 'ambre', opts: LCOLS }, { k: 'inc', l: 'Inclinaison (°)', d: 20 }],
    draw(st, cmd, sn, p, b) {
      const col = LUMCOL[p.col] || LUMCOL.ambre, a = clamp(+p.inc || 0, -60, 60);
      let s = T(75, 11, p.txt || '', 10, '#111', 'middle', true) + R(10, 16, 130, 6, '#1f2937', null, 2) + Pth('M75 22 V34', '#111', 3);
      s += '<g transform="rotate(' + (-a) + ' 75 58)">';
      if (cmd.on) s += beam(58, 92, 92, 20, 130, 182, col, 0.35);
      s += Pth('M48 40 V60 M102 40 V60 M48 40 H102', '#374151', 4) + R(54, 36, 42, 56, '#111827', '#000', 6) + R(50, 84, 50, 10, '#1f2937', '#000', 3);
      s += '<ellipse cx="75" cy="92" rx="22" ry="4" fill="' + (cmd.on ? col : '#475569') + '" stroke="#000"/>';
      s += '</g>';
      return s + varLab(75, 186, b.on, cmd.on);
    },
  };
  // lyre motorisée : la tête balaie la scène (sortie « mouvement ») et change de couleur (roue de couleurs)
  D.lyre = {
    label: 'Lyre motorisée (animation lumineuse)', cat: 'Éclairage', w: 200, h: 210,
    outs: [{ k: 'on', l: 'Lampe', d: 'L1' }, { k: 'mv', l: 'Mouvement de la tête', d: 'L2' }, { k: 'rc', l: 'Roue de couleurs (facultatif)', d: '' }],
    params: [lampTxt('Lyre'), { k: 'col', l: 'Couleur', d: 'bleu', opts: LCOLS }, { k: 'v', l: 'Vitesse du balayage (aller-retour en s)', d: 3 }],
    step(st, cmd, dt, p) {
      if (cmd.mv) st.ph = (st.ph || 0) + dt / (Math.max(0.5, +p.v || 3) * 1000) * 2 * Math.PI;
      if (cmd.rc) st.ci = ((st.ci || 0) + dt / 700) % LCOLS.length;
    },
    draw(st, cmd, sn, p, b) {
      const a = Math.sin(st.ph || 0) * 40, col = cmd.rc ? LUMCOL[LCOLS[Math.floor(st.ci || 0)]] : LUMCOL[p.col] || LUMCOL.bleu;
      let s = T(100, 11, p.txt || '', 10, '#111', 'middle', true) + R(66, 16, 68, 22, '#111827', '#000', 4) + T(100, 31, 'MOVING', 8, '#9ca3af', 'middle', true);
      s += Pth('M74 38 V70 M126 38 V70 M74 38 H126', '#374151', 5);
      s += '<g transform="rotate(' + a.toFixed(1) + ' 100 66)">';
      if (cmd.on) { s += beam(90, 110, 88, 64, 136, 200, col, 0.4); s += C(100, 196, 7, col, null, ' opacity="0.7"') + C(88, 192, 3, col, null, ' opacity="0.6"') + C(112, 192, 3, col, null, ' opacity="0.6"'); }
      s += R(80, 52, 40, 36, '#1f2937', '#000', 8) + '<ellipse cx="100" cy="88" rx="13" ry="3.5" fill="' + (cmd.on ? col : '#475569') + '" stroke="#000"/>';
      s += '</g>' + C(74, 66, 4, '#9ca3af', '#111') + C(126, 66, 4, '#9ca3af', '#111');
      return s + chips(4, 186, [{ t: '💡', n: b.on, on: cmd.on }, { t: '↔', n: b.mv, on: cmd.mv }].concat(b.rc ? [{ t: '🎨', n: b.rc, on: cmd.rc }] : []));
    },
  };
  // Chauffage, climatisation, ouvrants --------------------------------------
  // ondes de chaleur ou souffle d'air animés
  const waves = (x, y, n, gap, col, up) => { let s = ''; for (let i = 0; i < n; i++) { const xx = x + i * gap, k = (time * 30 + i * 7) % 20; s += Pth('M' + xx + ' ' + (y - k * (up ? 1 : -1)) + ' q4 -6 0 -12 q-4 -6 0 -12', col, 1.8, 'none', ' opacity="' + (1 - k / 20).toFixed(2) + '"'); } return s; };
  D.radiateur = {
    label: 'Radiateur électrique', cat: 'Chauffage et ouvrants', w: 170, h: 150,
    outs: [{ k: 'on', l: 'Chauffe', d: 'KM1' }], params: [lampTxt('Radiateur'), { k: 'P', l: 'Puissance (W)', d: 1000 }],
    step(st, cmd, dt) { st.h = clamp((st.h || 0) + (cmd.on ? 1 : -1) * dt / 2500, 0, 1); },
    draw(st, cmd, sn, p, b) {
      const h = st.h || 0, hot = 'rgb(' + Math.round(203 + h * 36) + ',' + Math.round(213 - h * 145) + ',' + Math.round(225 - h * 157) + ')';
      let s = T(85, 11, p.txt || '', 10, '#111', 'middle', true);
      if (h > 0.2) s += waves(30, 44, 6, 22, '#f97316', true);
      s += R(10, 48, 150, 74, '#f8fafc', '#64748b', 6, ' stroke-width="1.5"');
      for (let i = 0; i < 9; i++) s += R(20 + i * 15.5, 56, 9, 58, hot, '#94a3b8', 3);
      s += R(140, 126, 14, 6, '#cbd5e1', '#64748b') + C(147, 64, 4, cmd.on ? '#22c55e' : '#475569', '#111') + T(85, 136, (+p.P || 1000) + ' W', 9, '#475569', 'middle');
      return s + varLab(85, 148, b.on, cmd.on);
    },
  };
  D.clim = {
    label: 'Climatisation (unité murale)', cat: 'Chauffage et ouvrants', w: 220, h: 150,
    outs: [{ k: 'fr', l: 'Froid', d: 'KM2' }, { k: 'ch', l: 'Chaud (pompe à chaleur, facultatif)', d: '' }], params: [lampTxt('Climatisation'), { k: 'P', l: 'Puissance (W)', d: 2500 }],
    step(st, cmd, dt) { st.f = clamp((st.f || 0) + (cmd.fr || cmd.ch ? 1 : -1) * dt / 800, 0, 1); },
    draw(st, cmd, sn, p, b) {
      const on = cmd.fr || cmd.ch, col = cmd.ch && !cmd.fr ? '#f97316' : '#38bdf8', f = st.f || 0;
      let s = T(110, 11, p.txt || '', 10, '#111', 'middle', true) + R(10, 18, 200, 58, '#ffffff', '#94a3b8', 14, ' stroke-width="1.5"') + R(18, 24, 184, 8, '#f1f5f9', null, 4);
      s += T(184, 50, on ? (cmd.ch && !cmd.fr ? '☀' : '❄') : '', 14, col, 'middle') + C(40, 46, 3, on ? '#22c55e' : '#cbd5e1');
      s += '<g transform="rotate(' + (f * 28).toFixed(1) + ' 24 70)">' + R(22, 66, 176, 6, '#e2e8f0', '#94a3b8', 3) + '</g>';
      if (f > 0.5) for (let i = 0; i < 6; i++) { const k = (time * 50 + i * 11) % 50; s += Pth('M' + (40 + i * 28 + k * 0.5) + ' ' + (82 + k) + ' l10 6', col, 2, 'none', ' opacity="' + (1 - k / 50).toFixed(2) + '" stroke-linecap="round"'); }
      if (cmd.fr && cmd.ch) s += warnT(10, 140, 'froid et chaud en même temps !');
      return s + chips(30, 128, [{ t: '❄', n: b.fr, on: cmd.fr }].concat(b.ch ? [{ t: '☀', n: b.ch, on: cmd.ch }] : []));
    },
  };
  // four : la température monte quand la résistance chauffe ; le thermostat du four s'ouvre à la consigne
  D.four = {
    label: 'Four électrique (thermostat de consigne)', cat: 'Chauffage et ouvrants', w: 170, h: 200,
    outs: [{ k: 'on', l: 'Résistance de chauffe', d: 'KM1' }, { k: 'lp', l: 'Lampe du four (facultatif)', d: '' }],
    ins: [{ k: 'th', l: 'Température atteinte', d: 'th', comp: 'thermostat' }],
    params: [lampTxt('Four'), { k: 'Tc', l: 'Consigne (°C)', d: 180 }, { k: 'v', l: 'Montée en température (°C/s)', d: 15 }],
    init: (st) => { st.T = 20; },
    step(st, cmd, dt, p) { const T0 = st.T == null ? 20 : st.T; st.T = cmd.on ? Math.min(300, T0 + (+p.v || 15) * dt / 1000) : Math.max(20, T0 - (T0 - 20) * dt / 40000 - dt / 1000); },
    sense: (st, p) => ({ th: (st.T || 20) >= (+p.Tc || 180) }),
    draw(st, cmd, sn, p, b) {
      const T0 = st.T || 20, k = clamp((T0 - 20) / 230, 0, 1), res = 'rgb(' + Math.round(71 + k * 168) + ',' + Math.round(85 - k * 17) + ',' + Math.round(105 - k * 37) + ')';
      let s = T(85, 11, p.txt || '', 10, '#111', 'middle', true) + R(10, 18, 150, 150, '#e5e7eb', '#374151', 6, ' stroke-width="1.5"') + R(10, 18, 150, 28, '#1f2937', '#111', 6);
      s += R(20, 24, 56, 16, '#000', '#4b5563', 2) + T(48, 36, Math.round(T0) + ' °C', 11, cmd.on ? '#f97316' : '#22c55e', 'middle', true) + T(118, 36, '→ ' + (+p.Tc || 180) + ' °C', 9, '#d1d5db', 'middle');
      s += R(22, 54, 126, 96, cmd.lp ? '#fef3c7' : '#1f2937', '#111', 4) + R(30, 62, 110, 80, cmd.lp ? '#fde68a' : '#111827', '#374151', 3, cmd.lp ? ' opacity="0.7"' : '');
      s += Pth('M36 70 H134 M36 134 H134', res, 3.5, 'none', ' stroke-linecap="round"') + Pth('M50 102 H120', '#6b7280', 2);
      if (k > 0.3) s += waves(54, 98, 4, 20, '#f97316', true);
      s += R(26, 152, 118, 6, '#9ca3af', '#4b5563', 3);
      return s + T(85, 180, 'thermostat', 9, '#475569', 'middle') + led(30, 176, sn.th, 3.5) + chips(10, 182, [{ t: '♨', n: b.on, on: cmd.on }].concat(b.lp ? [{ t: '💡', n: b.lp, on: cmd.lp }] : [])) + (b.th ? T(160, 180, b.th, 11, sn.th ? '#15803d' : '#2563eb', 'end', true) : '');
    },
  };
  // thermostat d'ambiance : la température de la pièce monte avec les radiateurs en marche, baisse avec la climatisation
  // et vers la température extérieure ; clic sur − / + pour changer la consigne
  D.thermostat = {
    label: 'Thermostat d\'ambiance', cat: 'Chauffage et ouvrants', w: 130, h: 170,
    ins: [{ k: 'ch', l: 'Demande de chauffage (T < consigne)', d: 'tch', comp: 'thermostat' }, { k: 'fr', l: 'Demande de froid (T > consigne, facultatif)', d: '', comp: 'thermostat' }],
    params: [{ k: 'Tc', l: 'Consigne (°C)', d: 20 }, { k: 'T0', l: 'Température de départ de la pièce (°C)', d: 17 }, { k: 'Te', l: 'Température extérieure (°C)', d: 8 }, { k: 'hy', l: 'Écart de régulation (°C)', d: 0.5 }],
    init: (st, p) => { st.T = +p.T0 || 17; st.tc = +p.Tc || 20; },
    press(st, x, y, down) { if (!down || y < 100 || y > 130) return; st.tc = (st.tc || 20) + (x < 65 ? -0.5 : 0.5); },
    sense(st, p) { const T0 = st.T == null ? +p.T0 || 17 : st.T, c = st.tc || +p.Tc || 20, hy = Math.max(0.1, +p.hy || 0.5); st.dch = T0 < c - hy ? true : T0 > c ? false : !!st.dch; st.dfr = T0 > c + hy ? true : T0 < c ? false : !!st.dfr; return { ch: st.dch, fr: st.dfr }; },
    draw(st, cmd, sn, p, b) {
      const T0 = st.T == null ? +p.T0 || 17 : st.T, c = st.tc || +p.Tc || 20;
      let s = R(10, 4, 110, 132, '#f8fafc', '#64748b', 10, ' stroke-width="1.5"') + R(20, 14, 90, 50, '#0f172a', '#000', 4);
      s += T(65, 42, T0.toFixed(1) + ' °C', 17, '#f8fafc', 'middle', true) + T(65, 58, 'consigne ' + c.toFixed(1) + ' °C', 9, '#94a3b8', 'middle');
      s += T(30, 82, sn.ch ? '🔥' : '', 13, '#f97316', 'middle') + T(100, 82, sn.fr ? '❄' : '', 13, '#38bdf8', 'middle');
      s += C(42, 112, 13, '#e2e8f0', '#64748b') + T(42, 117, '−', 15, '#111', 'middle', true) + C(88, 112, 13, '#e2e8f0', '#64748b') + T(88, 117, '+', 15, '#111', 'middle', true);
      s += led(20, 150, sn.ch, 3.5) + T(28, 154, b.ch || '', 11, sn.ch ? '#15803d' : '#2563eb', 'start', true);
      if (b.fr) s += led(20, 165, sn.fr, 3.5) + T(28, 169, b.fr, 11, sn.fr ? '#15803d' : '#2563eb', 'start', true);
      return s;
    },
  };
  // volet roulant : le tablier descend ou monte ; fins de course haut et bas
  D.volet = {
    label: 'Volet roulant motorisé', cat: 'Chauffage et ouvrants', w: 180, h: 230,
    outs: [{ k: 'mo', l: 'Montée', d: 'KM1' }, { k: 'de', l: 'Descente', d: 'KM2' }],
    ins: [{ k: 'fh', l: 'Fin de course haut (volet ouvert)', d: 'fh', comp: 'fc_no' }, { k: 'fb', l: 'Fin de course bas (volet fermé)', d: 'fb', comp: 'fc_no' }],
    params: [lampTxt('Volet roulant'), { k: 'T', l: 'Durée de la course (s)', d: 6 }, { k: 'x0', l: 'Position de départ', d: 'ouvert', opts: ['ouvert', 'fermé'] }],
    init: (st, p) => { st.pos = p.x0 === 'fermé' ? 1 : 0; },
    step(st, cmd, dt, p) { const d = cmd.de && !cmd.mo ? 1 : cmd.mo && !cmd.de ? -1 : 0; st.pos = clamp((st.pos || 0) + d * dt / (Math.max(1, +p.T || 6) * 1000), 0, 1); st.both = cmd.mo && cmd.de; if ((d > 0 && st.pos < 1) || (d < 0 && st.pos > 0)) turn(st, 'a', d, dt); },
    sense: (st) => ({ fh: (st.pos || 0) <= 0.01, fb: (st.pos || 0) >= 0.99 }),
    draw(st, cmd, sn, p, b) {
      const pos = st.pos || 0, H = 130 * pos;
      let s = T(90, 11, p.txt || '', 10, '#111', 'middle', true) + R(20, 18, 140, 160, '#e7e5e4', '#78716c', 2, ' stroke-width="1.5"') + R(30, 44, 120, 130, '#bae6fd', '#57534e');
      s += Pth('M90 44 V174 M30 109 H150', '#f5f5f4', 4) + C(60, 70, 10, '#fef9c3', null, ' opacity="0.8"');
      if (H > 0.5) { s += R(30, 44, 120, H, '#d6d3d1', '#78716c'); for (let y = 44 + H; y > 44; y -= 8) s += Pth('M30 ' + y.toFixed(1) + ' H150', '#a8a29e', 1); s += R(30, 40 + H, 120, 5, '#78716c', null, 1); }
      s += R(24, 20, 132, 24, '#a8a29e', '#57534e', 3) + '<g transform="rotate(' + ((st.a || 0) % 360).toFixed(1) + ' 140 32)">' + C(140, 32, 8, '#d6d3d1', '#44403c') + Pth('M132 32 H148', '#44403c', 1.5) + '</g>';
      s += led(10, 30, sn.fh, 3.5) + T(4, 34, b.fh || '', 10, sn.fh ? '#15803d' : '#2563eb', 'end', true) + led(10, 176, sn.fb, 3.5) + T(4, 180, b.fb || '', 10, sn.fb ? '#15803d' : '#2563eb', 'end', true);
      if (st.both) s += warnT(8, 160, 'montée et descente !');
      return s + chips(30, 206, [{ t: '▲', n: b.mo, on: cmd.mo }, { t: '▼', n: b.de, on: cmd.de }]);
    },
  };
  // store banne : la toile se déroule vers l'avant ; fins de course store rentré / store sorti
  D.store = {
    label: 'Store banne motorisé', cat: 'Chauffage et ouvrants', w: 260, h: 200,
    outs: [{ k: 'so', l: 'Déroulement (sortie du store)', d: 'KM1' }, { k: 're', l: 'Enroulement (rentrée du store)', d: 'KM2' }],
    ins: [{ k: 'fr', l: 'Store rentré', d: 'sr', comp: 'fc_no' }, { k: 'fs', l: 'Store sorti (facultatif)', d: '', comp: 'fc_no' }],
    params: [lampTxt('Store banne'), { k: 'T', l: 'Durée de la course (s)', d: 8 }, { k: 'col', l: 'Couleur de la toile', d: 'orange', opts: ['orange', 'bleu', 'vert', 'rouge', 'gris'] }],
    step(st, cmd, dt, p) { const d = cmd.so && !cmd.re ? 1 : cmd.re && !cmd.so ? -1 : 0; st.pos = clamp((st.pos || 0) + d * dt / (Math.max(1, +p.T || 8) * 1000), 0, 1); st.both = cmd.so && cmd.re; if ((d > 0 && st.pos < 1) || (d < 0 && st.pos > 0)) turn(st, 'a', d, dt); },
    sense: (st) => ({ fr: (st.pos || 0) <= 0.01, fs: (st.pos || 0) >= 0.99 }),
    draw(st, cmd, sn, p, b) {
      const pos = st.pos || 0, L = 20 + pos * 190, X = 30 + L, Y = 40 + pos * 60, c = { orange: '#f97316', bleu: '#3b82f6', vert: '#16a34a', rouge: '#dc2626', gris: '#6b7280' }[p.col] || '#f97316';
      let s = T(130, 11, p.txt || '', 10, '#111', 'middle', true) + R(0, 16, 24, 170, '#d6d3d1', '#78716c') + Pth('M0 186 H260', '#78716c', 2);
      s += R(30, 132, 40, 54, '#a5f3fc', '#57534e') + Pth('M50 132 V186', '#f5f5f4', 2);
      if (pos > 0.01) {
        const n = 6; for (let i = 0; i < n; i++) { const x1 = 30 + i * L / n, y1 = 40 + i * (Y - 40) / n, x2 = 30 + (i + 1) * L / n, y2 = 40 + (i + 1) * (Y - 40) / n; s += Pth('M' + x1.toFixed(1) + ' ' + (y1 - 4).toFixed(1) + ' L' + x2.toFixed(1) + ' ' + (y2 - 4).toFixed(1) + ' L' + x2.toFixed(1) + ' ' + (y2 + 4).toFixed(1) + ' L' + x1.toFixed(1) + ' ' + (y1 + 4).toFixed(1) + ' Z', 'none', 0, i % 2 ? '#fff7ed' : c); }
        s += Pth('M' + (X - 4) + ' ' + (Y + 4) + ' q4 8 8 0 q4 8 8 0', c, 2) + Pth('M24 92 L' + (24 + L * 0.55).toFixed(1) + ' ' + (Y + 8).toFixed(1) + ' L' + X.toFixed(1) + ' ' + Y.toFixed(1), '#6b7280', 2.5);
        s += R(X - 3, Y - 5, 8, 12, '#374151', null, 2);
      }
      s += R(22, 30, 30, 20, '#e5e7eb', '#57534e', 4) + '<g transform="rotate(' + ((st.a || 0) % 360).toFixed(1) + ' 37 40)">' + C(37, 40, 7, '#d6d3d1', '#44403c') + Pth('M30 40 H44', '#44403c', 1.5) + '</g>';
      s += led(70, 36, sn.fr, 3.5) + T(78, 40, b.fr || '', 10, sn.fr ? '#15803d' : '#2563eb', 'start', true);
      if (b.fs) s += led(232, 116, sn.fs, 3.5) + T(252, 132, b.fs, 10, sn.fs ? '#15803d' : '#2563eb', 'end', true);
      if (st.both) s += warnT(90, 172, 'sortie et rentrée !');
      return s + chips(84, 140, [{ t: '→', n: b.so, on: cmd.so }, { t: '←', n: b.re, on: cmd.re }]);
    },
  };
  // Accès et véhicules ------------------------------------------------------
  // arrivée / départ animés : st.k va de 0 (absent) à 1 (présent) ; clic = arrive ou repart
  const goStep = (st, dt, ms) => { const tg = st.here ? 1 : 0; st.k = clamp((st.k || 0) + (tg > (st.k || 0) ? 1 : -1) * dt / (ms || 1500), 0, 1); if (Math.abs(st.k - tg) < 0.001) st.k = tg; };
  const ghost = (x, y, w, h, txt) => R(x, y, w, h, 'none', '#94a3b8', 8, ' stroke-dasharray="6 4"') + T(x + w / 2, y + h / 2 + 4, txt, 10, '#64748b', 'middle');
  D.boucle = {
    label: 'Boucle de détection magnétique au sol', cat: 'Accès et véhicules', w: 220, h: 80,
    ins: [{ k: 'v', l: 'Véhicule détecté', d: 'v', comp: 'ind' }], params: [lampTxt('Boucle')],
    press: (st, x, y, down) => { if (down) st.man = !st.man; },   // clic : véhicule posé à la main
    sense: (st) => ({ v: !!(st.man || st.veh) }),
    draw(st, cmd, sn, p, b) {
      let s = R(0, 14, 220, 44, '#52525b', '#27272a', 2) + Pth('M0 36 H220', '#fafafa', 2, 'none', ' stroke-dasharray="14 10"');
      s += Pth('M30 22 H170 L176 28 V44 L170 50 H30 L24 44 V28 Z', sn.v ? '#22c55e' : '#18181b', 2.5) + Pth('M176 36 H200 V8', '#18181b', 2);
      s += R(190, 0, 24, 12, '#e5e7eb', '#374151', 2) + led(202, 6, sn.v, 3) + T(4, 74, p.txt || '', 10, '#475569', 'start', true);
      if (st.man) s += T(100, 41, 'véhicule (clic)', 9, '#e5e7eb', 'middle');
      return s + varLab(200, 74, b.v, sn.v);
    },
  };
  // voiture vue de face (elle arrive vers nous) ou de l'arrière (elle s'éloigne)
  const CARCOL = { rouge: '#dc2626', bleu: '#2563eb', blanc: '#f1f5f9', noir: '#27272a', gris: '#9ca3af', jaune: '#facc15', vert: '#16a34a' };
  D.voiture = {
    label: 'Voiture (vue de face ou de l\'arrière)', cat: 'Accès et véhicules', w: 180, h: 140,
    params: [{ k: 'vue', l: 'Vue', d: 'avant', opts: ['avant', 'arrière'] }, { k: 'col', l: 'Couleur', d: 'rouge', opts: Object.keys(CARCOL) }, { k: 'pl', l: 'Plaque', d: 'AB-123-CD' }],
    init: (st) => { st.here = false; st.k = 0; },
    press: (st, x, y, down) => { if (down) st.here = !st.here; },
    step: (st, cmd, dt) => goStep(st, dt, 1800),
    draw(st, cmd, sn, p, b) {
      const k = st.k || 0, c = CARCOL[p.col] || CARCOL.rouge, front = p.vue !== 'arrière';
      if (k <= 0.01) return ghost(20, 30, 140, 90, 'cliquer : la voiture arrive');
      const sc = 0.4 + 0.6 * k;
      let s = '<g transform="translate(90 132) scale(' + sc.toFixed(3) + ') translate(-90 -132)"' + (k < 1 ? ' opacity="' + (0.4 + k * 0.6).toFixed(2) + '"' : '') + '>';
      s += '<ellipse cx="90" cy="132" rx="80" ry="6" fill="#000" opacity="0.15"/>';
      s += R(24, 112, 24, 20, '#111', null, 4) + R(132, 112, 24, 20, '#111', null, 4);
      s += Pth('M40 40 Q46 22 64 20 H116 Q134 22 140 40 L150 62 H30 Z', '#111', 1.5, c);
      s += Pth('M48 42 Q52 28 66 27 H114 Q128 28 132 42 L136 58 H44 Z', '#111', 1, front ? '#bae6fd' : '#93c5fd');
      s += R(14, 60, 152, 54, c, '#111', 12, ' stroke-width="1.5"') + R(10, 52, 14, 10, c, '#111', 3) + R(156, 52, 14, 10, c, '#111', 3);
      if (front) { s += R(56, 82, 68, 18, '#1f2937', '#111', 4); for (let i = 0; i < 4; i++) s += Pth('M60 ' + (86 + i * 4) + ' H120', '#4b5563', 1); s += R(22, 70, 30, 12, '#fef9c3', '#111', 5) + R(128, 70, 30, 12, '#fef9c3', '#111', 5); }
      else { s += R(20, 70, 34, 12, '#dc2626', '#111', 3) + R(126, 70, 34, 12, '#dc2626', '#111', 3) + R(60, 74, 60, 4, '#111', null, 2); }
      s += R(64, 102, 52, 11, '#fff', '#1e3a8a', 2) + R(64, 102, 6, 11, '#1e40af', null) + T(93, 111, p.pl || '', 8, '#111', 'middle', true);
      return s + '</g>';
    },
  };
  // personne : clic = arrive (en marchant) ou repart ; « présence » pour un détecteur placé à côté
  D.personne = {
    label: 'Personne', cat: 'Accès et véhicules', w: 80, h: 160,
    ins: [{ k: 'pr', l: 'Présence détectée (facultatif)', d: '', comp: 'pir' }], params: [{ k: 'col', l: 'Couleur des vêtements', d: 'bleu', opts: ['bleu', 'rouge', 'vert', 'jaune', 'gris'] }],
    init: (st) => { st.here = false; st.k = 0; },
    press: (st, x, y, down) => { if (down) st.here = !st.here; },
    step: (st, cmd, dt) => goStep(st, dt, 1400),
    sense: (st) => ({ pr: (st.k || 0) > 0.6 }),
    draw(st, cmd, sn, p, b) {
      const k = st.k || 0, c = { bleu: '#2563eb', rouge: '#dc2626', vert: '#16a34a', jaune: '#eab308', gris: '#6b7280' }[p.col] || '#2563eb';
      if (k <= 0.01) return ghost(10, 20, 60, 120, 'cliquer') + (b.pr ? varLab(40, 156, b.pr, false) : '');
      const dx = (1 - k) * -50, walk = k > 0 && k < 1 ? Math.sin(time * 9) * 14 : 0;
      let s = '<g transform="translate(' + dx.toFixed(1) + ' 0)"' + (k < 1 ? ' opacity="' + (0.3 + 0.7 * k).toFixed(2) + '"' : '') + '>';
      s += '<ellipse cx="40" cy="140" rx="20" ry="4" fill="#000" opacity="0.15"/>';
      s += '<g transform="rotate(' + walk.toFixed(1) + ' 40 96)">' + R(34, 94, 10, 46, '#1f2937', null, 4) + '</g><g transform="rotate(' + (-walk).toFixed(1) + ' 40 96)">' + R(37, 94, 10, 46, '#374151', null, 4) + '</g>';
      s += Pth('M24 52 Q24 40 40 40 Q56 40 56 52 V98 H24 Z', '#111', 1.2, c);
      s += '<g transform="rotate(' + (-walk).toFixed(1) + ' 26 48)">' + R(16, 46, 9, 40, c, '#111', 4) + '</g><g transform="rotate(' + walk.toFixed(1) + ' 54 48)">' + R(55, 46, 9, 40, c, '#111', 4) + '</g>';
      s += C(40, 26, 13, '#fcd9b6', '#111') + Pth('M27 24 Q30 10 40 12 Q52 10 53 24 Q46 17 40 18 Q32 17 27 24 Z', '#111', 1, '#4b2e1a');
      s += '</g>';
      return s + (b.pr ? led(10, 152, sn.pr, 3.5) + varLab(40, 156, b.pr, sn.pr) : '');
    },
  };
  // digicode : clavier 0-9, * efface, # valide ; le contact « code bon » reste fermé pendant la durée réglée
  const DKEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];
  D.digicode = {
    label: 'Digicode (clavier à code)', cat: 'Accès et véhicules', w: 130, h: 220,
    ins: [{ k: 'ok', l: 'Code bon (contact temporisé)', d: 'cb', comp: 'bp_no' }, { k: 'er', l: 'Code faux (facultatif)', d: '', comp: 'bp_no' }],
    outs: [{ k: 'led', l: 'Voyant vert d\'accès (facultatif)', d: '' }],
    params: [{ k: 'code', l: 'Code', d: '1234' }, { k: 'tp', l: 'Durée du contact « code bon » (s)', d: 2 }],
    press(st, x, y, down) {
      if (!down) return;
      const c = Math.floor((x - 13) / 36), r = Math.floor((y - 56) / 32); if (c < 0 || c > 2 || r < 0 || r > 3) return;
      const key = DKEYS[r * 3 + c]; st.kp = { key, t: 200 };
      if (key === '*') { st.buf = ''; return; }
      if (key === '#') { st.chk = true; return; }
      st.buf = ((st.buf || '') + key).slice(-8);
    },
    step(st, cmd, dt, p) {
      const code = String(p.code || '1234');
      if (st.chk || (st.buf && st.buf.length >= code.length && st.buf.slice(-code.length) === code)) {
        if (st.buf && st.buf.slice(-code.length) === code) st.okT = Math.max(0.2, +p.tp || 2) * 1000; else st.erT = 1500;
        st.buf = ''; st.chk = false;
      }
      st.okT = Math.max(0, (st.okT || 0) - dt); st.erT = Math.max(0, (st.erT || 0) - dt);
      if (st.kp) { st.kp.t -= dt; if (st.kp.t <= 0) st.kp = null; }
    },
    sense: (st) => ({ ok: (st.okT || 0) > 0, er: (st.erT || 0) > 0 }),
    draw(st, cmd, sn, p, b) {
      let s = R(4, 4, 122, 190, '#d4d4d8', '#52525b', 10, ' stroke-width="1.5"') + R(14, 14, 102, 32, '#0f172a', '#000', 4);
      const disp = sn.ok ? 'OUVERT' : sn.er ? 'ERREUR' : '•'.repeat((st.buf || '').length) || '- - - -';
      s += T(65, 36, disp, 14, sn.ok ? '#4ade80' : sn.er ? '#f87171' : '#e2e8f0', 'middle', true);
      DKEYS.forEach((key, i) => { const x = 13 + (i % 3) * 36, y = 56 + Math.floor(i / 3) * 32, dn = st.kp && st.kp.key === key; s += R(x + (dn ? 1 : 0), y + (dn ? 1 : 0), 32, 28, dn ? '#a1a1aa' : '#f4f4f5', '#52525b', 5) + T(x + 16, y + 19, key, 13, '#111', 'middle', true); });
      s += C(118, 186, 4, cmd.led || sn.ok ? '#22c55e' : '#475569', '#111');
      s += led(12, 206, sn.ok, 3.5) + T(20, 210, b.ok || '', 10, sn.ok ? '#15803d' : '#2563eb', 'start', true) + (b.er ? led(70, 206, sn.er, 3.5) + T(78, 210, b.er, 10, sn.er ? '#15803d' : '#2563eb', 'start', true) : '');
      return s;
    },
  };
  // Actionneurs -----------------------------------------------------------
  D.moteur = {
    label: 'Moteur', cat: 'Actionneurs', w: 170, h: 130,
    outs: [{ k: 'm1', l: 'Marche sens 1', d: 'KM1' }, { k: 'm2', l: 'Marche sens 2 (facultatif)', d: '' }], params: [{ k: 'txt', l: 'Repère', d: 'M1' }],
    step(st, cmd, dt) { const sp = (cmd.m1 ? 1 : 0) - (cmd.m2 ? 1 : 0); st.a = ((st.a || 0) + sp * dt * 0.36) % 360; },
    // (le moteur « grand modèle » garde son dessin ; les systèmes utilisent motW)
    draw(st, cmd, sn, p, b) {
      let s = R(14, 30, 96, 66, '#64748b', '#1f2937', 8, ' stroke-width="1.5"');
      for (let i = 0; i < 6; i++) s += Pth('M' + (24 + i * 14) + ' 34 V92', '#475569', 2);
      s += R(40, 16, 40, 16, '#475569', '#1f2937', 2) + T(62, 70, p.txt, 14, '#fff', 'middle', true) + R(110, 56, 22, 14, '#9ca3af', '#1f2937');
      s += '<g transform="rotate(' + (st.a || 0).toFixed(1) + ' 146 63)">' + C(146, 63, 22, '#cbd5e1', '#1f2937', ' stroke-width="1.5"');
      for (let i = 0; i < 3; i++) s += '<g transform="rotate(' + i * 120 + ' 146 63)">' + Pth('M146 63 L146 43', '#1f2937', 4) + '</g>';
      s += '</g>' + C(146, 63, 4, '#1f2937');
      const run = cmd.m1 || cmd.m2;
      if (run && !(cmd.m1 && cmd.m2)) s += T(146, 104, cmd.m1 ? '↻ sens 1' : '↺ sens 2', 11, '#15803d', 'middle', true);
      if (cmd.m1 && cmd.m2) s += warnT(4, 122, 'deux sens à la fois !');
      return s + varLab(30, 116, b.m1, cmd.m1, 'start') + (b.m2 ? varLab(90, 116, b.m2, cmd.m2, 'start') : '');
    },
  };
  function verin(single) {
    return {
      label: single ? 'Vérin simple effet' : 'Vérin double effet', cat: 'Actionneurs', w: 320, h: 92, orient: true,
      outs: single ? [{ k: 'p', l: 'Sortie de tige', d: 'A+' }] : [{ k: 'p', l: 'Sortie de tige (+)', d: 'A+' }, { k: 'm', l: 'Rentrée de tige (−)', d: 'A-' }],
      ins: [{ k: 'r', l: 'Capteur tige rentrée', d: 'a0', comp: 'ils' }, { k: 's', l: 'Capteur tige sortie', d: 'a1', comp: 'ils' }],
      params: [{ k: 'T', l: 'Durée de la course (s)', d: 1.5 }, { k: 'txt', l: 'Repère', d: 'Vérin A' }, { k: 'rot', l: 'Orientation', d: 'droite', opts: ['droite', 'gauche', 'bas', 'haut'] }],
      step(st, cmd, dt, p) {
        const T0 = Math.max(0.2, +p.T || 1.5) * 1000;
        const dir = single ? (cmd.p ? 1 : -1) : (cmd.p && !cmd.m ? 1 : cmd.m && !cmd.p ? -1 : 0);
        st.pos = clamp((st.pos || 0) + dir * dt / T0, 0, 1);
        st.both = !single && cmd.p && cmd.m;
      },
      sense: (st) => ({ r: (st.pos || 0) <= 0.02, s: (st.pos || 0) >= 0.98 }),
      draw(st, cmd, sn, p, b) {
        const pos = st.pos || 0, L = 120, px = 14 + pos * 126, tip = 168 + pos * L;
        let s = '';
        s += R(4, 26, 160, 40, '#d1d5db', '#374151', 3, ' stroke-width="1.5"') + R(0, 22, 9, 48, '#6b7280', '#1f2937') + R(160, 22, 9, 48, '#6b7280', '#1f2937');
        s += R(22, 12, 10, 14, cmd.p ? '#3b82f6' : '#9ca3af', '#1f2937');
        if (!single) s += R(140, 12, 10, 14, cmd.m ? '#3b82f6' : '#9ca3af', '#1f2937');
        if (cmd.p) s += R(10, 28, px - 10, 36, '#bfdbfe', null, null, ' opacity="0.8"');
        if (!single && cmd.m) s += R(px + 12, 28, 158 - px - 12, 36, '#bfdbfe', null, null, ' opacity="0.8"');
        if (single) { let z = 'M' + (px + 12) + ' 46'; const n = 8, w = (158 - px - 12) / n; for (let i = 1; i <= n; i++) z += ' L' + (px + 12 + i * w).toFixed(1) + ' ' + (i % 2 ? 32 : 60); s += Pth(z, '#475569', 1.5); }
        s += R(px, 28, 12, 36, '#4b5563', '#111') + R(px + 12, 40, tip - px - 12, 12, '#9ca3af', '#374151') + R(tip, 30, 9, 32, '#374151', '#111', 2);
        s += R(22, 18, 18, 7, '#111', null) + led(31, 12, sn.r, 4) + R(128, 18, 18, 7, '#111', null) + led(137, 12, sn.s, 4);
        if (st.both) s += warnT(10, 88, 'A+ et A− en même temps !');
        return { mech: s, labels: [[31, -2, b.r, sn.r], [137, -2, b.s, sn.s], [84, 50, p.txt, false, '#1f2937'], [27, 84, b.p, cmd.p], [145, 84, single ? '' : b.m, cmd.m]] };
      },
    };
  }
  D.verin_de = verin(false);
  D.verin_se = verin(true);
  D.tapis = {
    label: 'Tapis roulant', cat: 'Actionneurs', w: 470, h: 160,
    outs: [{ k: 'm', l: 'Moteur du tapis : marche avant', d: 'KM1' }, { k: 'r', l: 'Marche arrière (facultatif)', d: '' }],
    ins: [{ k: 'fin', l: 'Détecteur fin de tapis', d: 'p', comp: 'photo' }, { k: 'deb', l: 'Détecteur début de tapis (facultatif)', d: '', comp: 'photo' }],
    params: [{ k: 'v', l: 'Vitesse (px/s)', d: 80 }, { k: 'auto', l: 'Nouveau carton toutes les … s (0 = manuel)', d: 0 }],
    init: (st) => { st.boxes = []; st.a = 0; st.t = 0; },
    step(st, cmd, dt, p) {
      st.boxes = st.boxes || [];
      const v = (+p.v || 80) * dt / 1000, end = 440 - 40;
      const dir = cmd.m && !cmd.r ? 1 : cmd.r && !cmd.m ? -1 : 0;
      st.warn = cmd.m && cmd.r ? 'avant et arrière en même temps !' : '';
      st.a = (st.a || 0) + dir * v * 3;
      if (dir > 0) {
        st.boxes.sort((a, b) => b.x - a.x);
        let lim = end;
        st.boxes.forEach((bx) => { bx.x = Math.min(bx.x + v, lim); lim = bx.x - 42; });
      } else if (dir < 0) {
        st.boxes.sort((a, b) => a.x - b.x);
        let lim = 0;
        st.boxes.forEach((bx) => { bx.x = Math.max(bx.x - v, lim); lim = bx.x + 42; });
      }
      if (+p.auto > 0) { st.t = (st.t || 0) + dt; if (st.t >= p.auto * 1000) { st.t = 0; addBox(st); } }
    },
    sense: (st) => ({ fin: (st.boxes || []).some((b) => b.x >= 440 - 40 - 30), deb: (st.boxes || []).some((b) => b.x < 60) }),
    press(st, x, y, down) {
      if (!down) return;
      if (x < 90 && y < 30) { addBox(st); return; }
      const i = (st.boxes || []).findIndex((b) => x >= 20 + b.x && x <= 20 + b.x + 40 && y > 30 && y < 74);
      if (i >= 0) st.boxes.splice(i, 1);
    },
    draw(st, cmd, sn, p, b) {
      let s = R(0, 6, 86, 22, '#eff6ff', '#2563eb', 5) + T(43, 21, '＋ carton', 12, '#1d4ed8', 'middle', true);
      s += R(20, 76, 420, 22, '#374151', '#111', 11);
      [31, 429].forEach((cx) => { s += '<g transform="rotate(' + ((st.a || 0) % 360 + 360).toFixed(1) + ' ' + cx + ' 87)">' + C(cx, 87, 10, '#9ca3af', '#111') + Pth('M' + (cx - 10) + ' 87 H' + (cx + 10), '#111', 1.5) + '</g>'; });
      for (let i = 0; i < 14; i++) { const x = 40 + (((i * 30 + (st.a || 0) / 3) % 390) + 390) % 390; s += Pth('M' + x.toFixed(1) + ' 77 v3', '#9ca3af', 1.5); }
      s += R(436, 40, 6, 36, '#1f2937', null);
      (st.boxes || []).forEach((bx) => { s += box(20 + bx.x, 36, 40, 40); });
      s += R(384, 16, 16, 12, '#111', null, 2) + led(392, 10, sn.fin, 4) + Pth('M392 28 V76', '#ef4444', 1, 'none', ' stroke-dasharray="3 3" opacity="0.7"');
      if (b.deb) s += R(54, 16, 16, 12, '#111', null, 2) + led(62, 10, sn.deb, 4);
      s += motW(140, 104, st.a, 'M', [{ t: '→', n: b.m, on: cmd.m }].concat(b.r ? [{ t: '←', n: b.r, on: cmd.r }] : []));
      if (st.warn) s += warnT(260, 125, st.warn);
      return s + varLab(392, 122, b.fin, sn.fin) + (b.deb ? varLab(110, 20, b.deb, sn.deb) : '');
    },
  };
  function addBox(st) { st.boxes = st.boxes || []; if (!st.boxes.some((b) => b.x < 44)) st.boxes.push({ x: 0 }); }
  D.cuve = {
    label: 'Cuve et pompe', cat: 'Systèmes', w: 360, h: 290,
    outs: [{ k: 'pompe', l: 'Pompe (remplissage)', d: 'KM1' }, { k: 'vanne', l: 'Électrovanne de vidange (facultatif)', d: '' }],
    ins: [{ k: 'nh', l: 'Capteur niveau haut', d: 'nh', comp: 'flotteur' }, { k: 'nm', l: 'Capteur niveau intermédiaire (facultatif)', d: '', comp: 'flotteur' }, { k: 'nb', l: 'Capteur niveau bas', d: 'nb', comp: 'flotteur' }],
    params: [{ k: 'q', l: 'Débit de la pompe (%/s)', d: 8 }, { k: 'v', l: 'Débit de vidange (%/s)', d: 10 }, { k: 'lm', l: 'Seuil du capteur intermédiaire (%)', d: 50 }, { k: 'rob', l: 'Débit du robinet grand ouvert (%/s)', d: 6 }, { k: 'c', l: 'Fuite / consommation permanente (%/s)', d: 0 }, { k: 'n0', l: 'Niveau de départ (%)', d: 40 }],
    init: (st, p) => { st.lv = (+p.n0 || 0) / 100; },
    step(st, cmd, dt, p) {
      // consommation d'eau : robinet manuel (fermé, à moitié ou grand ouvert) + fuite éventuelle
      const out = (st.lv || 0) > 0 ? (st.rob || 0) * (+p.rob || 0) : 0;
      st.lv = clamp((st.lv || 0) + ((cmd.pompe ? +p.q : 0) - (cmd.vanne ? +p.v : 0) - (+p.c || 0) - out) * dt / 100000, 0, 1);
      st.ra = (st.ra === undefined ? 90 : st.ra) + ((90 - (st.rob || 0) * 90) - (st.ra === undefined ? 90 : st.ra)) * Math.min(1, (dt || 0) / 150);
      st.a = ((st.a || 0) + (cmd.pompe ? dt * 0.7 : 0)) % 360;
    },
    sense: (st, p) => ({ nh: (st.lv || 0) >= 0.85, nb: (st.lv || 0) >= 0.15, nm: (st.lv || 0) * 100 >= (+p.lm || 50) }),
    press(st, x, y, down) { if (down && x > 190 && x < 290 && y > 204) st.rob = st.rob === 1 ? 0 : st.rob === 0.5 ? 1 : 0.5; },
    draw(st, cmd, sn, p, b) {
      const lv = st.lv || 0, top = 20, H = 180, X0 = 190, W = 130;
      let s = R(0, 196, 100, 40, '#bfdbfe', '#1e40af', 3) + T(50, 230, 'réserve', 10, '#1e3a8a', 'middle');
      s += flow('M60 200 V170 H104', cmd.pompe) + flow('M136 170 H160 V8 H' + (X0 + 30) + ' V' + (top + 6), cmd.pompe);
      s += '<g transform="rotate(' + (st.a || 0).toFixed(1) + ' 120 170)">' + C(120, 170, 18, '#cbd5e1', '#1f2937', ' stroke-width="1.5"') + Pth('M120 154 V186 M104 170 H136', '#1f2937', 3) + '</g>' + T(120, 204, 'pompe', 10, '#111', 'middle');
      s += R(X0, top, W, H, '#f8fafc', '#1f2937', 4, ' stroke-width="2"') + R(X0 + 2, top + H - lv * (H - 4) - 2, W - 4, lv * (H - 4), '#60a5fa', null, null, ' opacity="0.85"');
      [[0.85, 'nh'], [(+p.lm || 50) / 100, 'nm'], [0.15, 'nb']].forEach(([y, k]) => { if (!b[k]) return; const yy = top + H - y * H; s += Pth('M' + (X0 + W) + ' ' + yy + ' h14', '#111', 1.5) + led(X0 + W + 20, yy, sn[k], 5) + C(X0 + W - 12, Math.max(yy, top + H - lv * H - 2), 6, '#f97316', '#111'); });
      s += T(X0 + W / 2, top + H - lv * H - 6 < top + 14 ? top + 16 : top + H - lv * H - 6, Math.round(lv * 100) + ' %', 12, '#1e3a8a', 'middle', true);
      // robinet manuel (vanne quart de tour : levier dans l'axe du tuyau = ouvert)
      const rx = X0 + 20, rob = st.rob || 0, ra = st.ra === undefined ? 90 : st.ra, coule = rob > 0 && lv > 0;
      s += Pth('M' + rx + ' ' + (top + H) + ' V' + (top + H + 22) + ' H' + (rx + 30), '#64748b', 6, 'none', ' stroke-linecap="round"');
      s += R(rx + 8, top + H + 14, 22, 16, '#d1d5db', '#111', 3) + Pth('M' + (rx + 28) + ' ' + (top + H + 22) + ' H' + (rx + 38) + ' V' + (top + H + 34), '#64748b', 6, 'none', ' stroke-linecap="round"');
      s += '<g transform="rotate(' + (-ra).toFixed(1) + ' ' + (rx + 19) + ' ' + (top + H + 14) + ')">' + R(rx + 17, top + H + 11, 26, 6, '#dc2626', '#7f1d1d', 3) + '</g>' + C(rx + 19, top + H + 14, 3, '#111');
      if (coule) s += flow('M' + (rx + 38) + ' ' + (top + H + 38) + ' V' + (top + H + 64), true, '#60a5fa').replace('stroke-width="6"', 'stroke-width="' + (2 + rob * 3) + '"');
      s += Pth('M' + (rx + 18) + ' ' + (top + H + 62) + ' l4 22 h32 l4 -22', '#475569', 1.5, '#e2e8f0') + R(rx + 23, top + H + 76, 30, 7, coule ? '#93c5fd' : '#cbd5e1', null);
      s += T(rx + 66, top + H + 52, 'robinet ' + (rob === 1 ? 'grand ouvert' : rob ? 'à moitié ouvert' : 'fermé'), 10, rob ? '#1d4ed8' : '#475569', null, true) + T(rx + 66, top + H + 66, 'cliquer pour l\'ouvrir / fermer', 9, '#64748b');
      if (b.vanne) { s += flow('M' + (X0 + W - 20) + ' ' + (top + H) + ' V' + (top + H + 26) + ' H' + (X0 + W + 30), cmd.vanne); s += Pth('M' + (X0 + W) + ' ' + (top + H + 18) + ' l12 8 v-16 l12 8 l-12 8 l-12 -8 z', '#111', 1.2, cmd.vanne ? '#3b82f6' : '#e5e7eb'); }
      return s + varLab(120, 226, b.pompe, cmd.pompe) + varLab(X0 + W + 40, top + H - 0.85 * H + 4, b.nh, sn.nh, 'start') + varLab(X0 + W + 40, top + H - 0.15 * H + 4, b.nb, sn.nb, 'start') + (b.nm ? varLab(X0 + W + 40, top + H - (+p.lm || 50) / 100 * H + 4, b.nm, sn.nm, 'start') : '') + (b.vanne ? varLab(X0 + W + 50, top + H + 30, b.vanne, cmd.vanne, 'start') : '');
    },
  };
  // barrière levante : le moteur M1 est à gauche, son arbre EST l'axe de la lisse (il tourne avec elle).
  // Les fins de course fch / fcb sont des galets que la lisse vient pousser : en mode Édition on peut
  // les déplacer (glisser le galet) ; la détection se fait là où la lisse passe réellement.
  const BAR = { px: 150, py: 300, L: 295, A: 82, sub: { h: [160.5, 150.4], bs: [404, 311] } };
  const barAng = (a) => (a || 0) * BAR.A;                       // angle de la lisse en degrés (0 = baissée)
  function barSensorPos(p, k) { return [p[k + 'X'] !== undefined ? +p[k + 'X'] : BAR.sub[k][0], p[k + 'Y'] !== undefined ? +p[k + 'Y'] : BAR.sub[k][1]]; }
  function barTouch(a, S) {                                      // la lisse touche-t-elle le galet S ?
    const t = barAng(a) * Math.PI / 180, ux = Math.cos(t), uy = -Math.sin(t);
    const dx = S[0] - BAR.px, dy = S[1] - BAR.py, along = dx * ux + dy * uy, perp = Math.abs(dx * uy - dy * ux);
    return along > 15 && along < BAR.L && perp < 13;
  }
  D.barriere = {
    label: 'Barrière levante', cat: 'Systèmes', w: 480, h: 430,
    subs: { h: 'xy', bs: 'xy' }, subAbs: true,
    outs: [{ k: 'mt', l: 'Montée', d: 'KM1' }, { k: 'ds', l: 'Descente', d: 'KM2' }],
    ins: [{ k: 'h', l: 'Fin de course haut', d: 'fch', comp: 'fc_no' }, { k: 'bs', l: 'Fin de course bas', d: 'fcb', comp: 'fc_no' }, { k: 'v', l: 'Détection véhicule (boucle)', d: 'v', comp: 'ind' }],
    params: [{ k: 'T', l: 'Durée de manœuvre (s)', d: 3 }, { k: 'a0', l: 'Position de départ de la lisse', d: 'basse', opts: ['basse', 'haute'], names: { basse: 'baissée (fermée)', haute: 'levée (ouverte)' } }],
    init: (st, p) => { st.a = p.a0 === 'haute' ? 1 : 0; },
    step(st, cmd, dt, p) {
      const d = (cmd.mt && !cmd.ds ? 1 : cmd.ds && !cmd.mt ? -1 : 0);
      st.warn = cmd.mt && cmd.ds ? 'montée et descente en même temps !' : '';
      const a0 = st.a || 0;
      st.a = clamp(a0 + d * dt / (Math.max(0.3, +p.T) * 1000), 0, 1);
      if (d && st.a === a0) st.warn = d > 0 ? 'lisse en butée haute : moteur toujours alimenté' : 'lisse en butée basse : moteur toujours alimenté';
    },
    sense: (st, p) => ({ h: barTouch(st.a, barSensorPos(p, 'h')), bs: barTouch(st.a, barSensorPos(p, 'bs')), v: !!st.car }),
    press(st, x, y, down) { if (down && x > 200 && y > 320) st.car = !st.car; },
    draw(st, cmd, sn, p, b) {
      const { px, py } = BAR, ang = barAng(st.a), G = 410;
      let s = Pth('M0 ' + G + ' H480', '#475569', 3) + R(240, G - 4, 120, 8, sn.v ? '#fde68a' : '#e5e7eb', '#a16207', 2);
      if (st.car) s += '<g transform="translate(40 210)">' + Pth('M215 188 h100 l-8 -22 h-62 l-14 22 z', '#111', 1.5, '#2563eb') + R(212, 168, 110, 24, '#2563eb', '#111', 6) + C(236, 194, 9, '#111') + C(298, 194, 9, '#111') + R(248, 150, 52, 18, '#bfdbfe', '#111', 3) + '</g>';
      else s += T(300, G - 14, 'cliquer : véhicule', 10, '#64748b', 'middle');
      // poteau de repos de la lisse (fourche)
      s += R(px + 276, py + 10, 8, G - py - 10, '#9ca3af', '#4b5563', 2) + Pth('M' + (px + 270) + ' ' + (py + 2) + ' V' + (py + 10) + ' H' + (px + 290) + ' V' + (py + 2), '#4b5563', 3);
      // fût de la barrière
      s += R(px - 17, py - 12, 34, G - py + 12, '#facc15', '#713f12', 3);
      // lisse
      s += '<g transform="rotate(' + (-ang).toFixed(1) + ' ' + px + ' ' + py + ')">';
      for (let i = 0; i < 10; i++) s += R(px + 15 + i * 28, py - 6, 28, 12, i % 2 ? '#fff' : '#dc2626', '#111', null, ' stroke-width="0.8"');
      s += '</g>';
      // moteur M1 à gauche, arbre = axe de la lisse
      s += R(px - 92, py - 15, 46, 30, '#3b82f6', '#1e3a8a', 4, ' stroke-width="1.2"');
      for (let i = 0; i < 4; i++) s += Pth('M' + (px - 86 + i * 10) + ' ' + (py - 13) + ' V' + (py + 13), '#60a5fa', 1.5);
      s += T(px - 69, py + 5, 'M1', 11, '#fff', 'middle', true) + R(px - 46, py - 4, 36, 8, '#9ca3af', '#111', 2);
      s += '<g transform="rotate(' + (-ang).toFixed(1) + ' ' + px + ' ' + py + ')">' + C(px, py, 11, '#d1d5db', '#111', ' stroke-width="1.2"') + Pth('M' + (px - 9) + ' ' + py + ' H' + (px + 9) + ' M' + px + ' ' + (py - 9) + ' V' + (py + 9), '#374151', 2) + '</g>' + C(px, py, 2.5, '#111');
      const md = cmd.mt && !cmd.ds ? '↺' : cmd.ds && !cmd.mt ? '↻' : '';
      if (md) s += T(px, py - 18, md, 16, '#15803d', 'middle', true);
      [['↺ montée', b.mt, cmd.mt], ['↻ descente', b.ds, cmd.ds]].forEach(([t, n, on], i) => {
        const txt = t + ' ' + (n || '—'), w = txt.length * 6.6 + 8, y = py + 22 + i * 20;
        s += R(px - 120, y, w, 16, on ? '#dcfce7' : '#f1f5f9', on ? '#16a34a' : '#cbd5e1', 3) + T(px - 120 + w / 2, y + 12, txt, 10.5, on ? '#15803d' : (n ? '#2563eb' : '#94a3b8'), 'middle', true);
      });
      // fins de course à galet (déplaçables en Édition)
      [['h', 'fch'], ['bs', 'fcb']].forEach(([k]) => {
        const S = barSensorPos(p, k), th = Math.atan2(-(S[1] - py), S[0] - px) * 180 / Math.PI, t = th * Math.PI / 180;
        const n = th > BAR.A / 2 ? [-Math.sin(t), -Math.cos(t)] : [Math.sin(t), Math.cos(t)];
        const on = sn[k], Bx = S[0] + n[0] * (on ? 15 : 20), By = S[1] + n[1] * (on ? 15 : 20), Lx = S[0] + n[0] * 34, Ly = S[1] + n[1] * 34;
        s += '<g data-sub="' + k + '" style="cursor:move">' + C(S[0], S[1], 14, 'transparent', null);
        s += Pth('M' + S[0].toFixed(1) + ' ' + S[1].toFixed(1) + ' L' + Bx.toFixed(1) + ' ' + By.toFixed(1), '#111', 2.5) + C(S[0], S[1], 4.5, '#9ca3af', '#111');
        s += R(Bx - 9 + n[0] * 8, By - 8 + n[1] * 8, 18, 16, '#facc15', '#713f12', 2) + led(Bx + n[0] * 8, By + n[1] * 8, on, 3);
        const vert = Math.abs(n[1]) > 0.7, lbx = vert ? Bx + n[0] * 8 - 14 : Lx + (n[0] < -0.3 ? -4 : 4), lby = vert ? By + n[1] * 8 + 4 : Ly + 4;
        s += T(lbx, lby, b[k] || '', 11, on ? '#15803d' : '#2563eb', vert || n[0] < -0.3 ? 'end' : 'start', true) + '</g>';
      });
      if (st.warn) s += warnT(4, 24, st.warn);
      return s + varLab(300, G + 18, b.v, sn.v);
    },
  };
  // hauteur maxi de descente du panier : fond du bac, plateau d'un poste ou bord du bac (entre deux)
  const chFloor = (x) => (Math.abs(x - 0.5) < 0.08 ? 1 : (x <= 0.04 || x >= 0.96) ? 0.928 : 0.45);
  D.chariot = {
    label: 'Chariot de dégraissage', cat: 'Systèmes', w: 560, h: 410,
    outs: [{ k: 'd', l: 'Déplacement à droite (C+)', d: 'KM1' }, { k: 'g', l: 'Déplacement à gauche (C−)', d: 'KM2' }, { k: 'mt', l: 'Montée du panier (M+)', d: 'KM3' }, { k: 'ds', l: 'Descente du panier (M−)', d: 'KM4' }],
    ins: [{ k: 'c1', l: 'Capteur position 1 (chargement)', d: 'c1', comp: 'fc_no' }, { k: 'c2', l: 'Capteur position 2 (bac)', d: 'c2', comp: 'fc_no' }, { k: 'c3', l: 'Capteur position 3 (déchargement)', d: 'c3', comp: 'fc_no' }, { k: 'c4', l: 'Capteur supplémentaire (à placer en le glissant)', d: '', comp: 'fc_no' },
      { k: 'h', l: 'Fin de course panier haut', d: 'fch', comp: 'fc_no' }, { k: 'bs', l: 'Fin de course panier bas (dans le bac ou posé sur un poste)', d: 'fcb', comp: 'fc_no' }],
    params: [{ k: 'Th', l: 'Durée du trajet complet (s)', d: 5 }, { k: 'Tv', l: 'Durée montée / descente (s)', d: 2 },
      { k: 'x0', l: 'Position de départ du chariot', d: 'c1', opts: ['c1', 'c2', 'c3'], names: { c1: 'poste de chargement (c1)', c2: 'au-dessus du bac (c2)', c3: 'poste de déchargement (c3)' } },
      { k: 'z0', l: 'Position de départ du panier', d: 'haut', opts: ['haut', 'bas'], names: { haut: 'en haut', bas: 'en bas (posé sur le poste ou dans le bac)' } },
      { k: 't1', l: 'Nom du poste de gauche', d: 'chargement' }, { k: 'tb', l: 'Nom du bac', d: 'bac de dégraissage' }, { k: 't3', l: 'Nom du poste de droite', d: 'déchargement' }, { k: 'tp', l: 'Charge', d: '' }],
    extra: ['c4'], subOuts: { m1: ['d', 'g'], m2: ['mt', 'ds'] },
    // ✂ décomposer : chariot sur rail avec palan, bac et deux postes séparés (déplaçables, renommables, supprimables)
    decompose(d) {
      const p = d.p, b = d.bind;
      return [
        { type: 'pont', x: d.x, y: d.y, p: { n: '3', Th: p.Th, Tv: p.Tv, x0: ({ c1: '1', c2: '2', c3: '3' })[p.x0] || '1', z0: p.z0 === 'bas' ? 'bas' : 'haut', txt: p.tp || 'panier', n1: p.t1 || 'chargement', n2: '', n3: p.t3 || 'déchargement' }, bind: { d: b.d, g: b.g, mt: b.mt, ds: b.ds, p1: b.c1, p2: b.c2, p3: b.c3, h: b.h, bs: b.bs } },
        { type: 'bac', x: d.x + 160, y: d.y + 258, p: { txt: p.tb || 'bac de dégraissage', col: 'jaune' }, bind: {} },
      ];
    },
    init: (st, p) => { st.x = ({ c1: 0, c2: 0.5, c3: 1 })[p.x0] || 0; st.z = p.z0 === 'bas' ? chFloor(st.x) : 0; },
    step(st, cmd, dt, p) {
      const h = (cmd.d && !cmd.g ? 1 : cmd.g && !cmd.d ? -1 : 0), v = (cmd.ds && !cmd.mt ? 1 : cmd.mt && !cmd.ds ? -1 : 0);
      const z = st.z || 0, x = st.x || 0;
      st.warn = '';
      if (cmd.d && cmd.g) st.warn = 'droite et gauche en même temps !';
      if (cmd.mt && cmd.ds) st.warn = 'montée et descente en même temps !';
      turn(st, 'm1', h, dt); turn(st, 'm2', -v, dt);
      if (h && z > 0.47) st.warn = Math.abs(x - 0.5) < 0.1 ? 'collision : le panier est dans le bac !' : 'panier posé : remontez-le avant de déplacer le chariot !';
      else st.x = clamp(x + h * dt / (Math.max(0.5, +p.Th) * 1000), 0, 1);
      const zmax = chFloor(st.x || 0);
      st.z = clamp(z + v * dt / (Math.max(0.3, +p.Tv) * 1000), 0, zmax);
      if (v > 0 && z >= zmax - 0.001 && zmax < 0.5) st.warn = 'descente seulement au-dessus du bac ou d\'un poste !';
    },
    subs: { c1: 'x', c2: 'x', c3: 'x', c4: 'x', m1: 'xy', m2: 'xy' },
    sense: (st, p) => {
      const x = st.x || 0, z = st.z || 0, f = chFloor(x), X = 70 + x * 400;
      const at = (k, base) => Math.abs(X - (base + off(p, k)[0])) <= 4.8;
      return { c1: at('c1', 70), c2: at('c2', 270), c3: at('c3', 470), c4: at('c4', 370), h: z <= 0.01, bs: f > 0.5 && z >= f - 0.01 };
    },
    draw(st, cmd, sn, p, b) {
      const x = st.x || 0, z = st.z || 0, X = 70 + x * 400, Y = 96 + z * 140;
      let s = R(0, 36, 560, 8, '#dc2626', '#7f1d1d') + Pth('M0 30 H560', '#94a3b8', 1, 'none', ' stroke-dasharray="4 4"');
      [[70, 'c1'], [270, 'c2'], [470, 'c3'], [370, 'c4']].forEach(([cx, k]) => { s += subG(p, k, R(cx - 7, 12, 14, 18, '#111', null, 2) + Pth('M' + cx + ' 30 V36', '#111', 2) + led(cx, 6, sn[k], 4) + T(cx, -4, b[k] || '', 11, sn[k] ? '#15803d' : '#2563eb', 'middle', true)); });
      s += R(150, 250, 240, 76, '#fde047', '#713f12', 3, ' stroke-width="1.5"') + R(152, 262, 236, 62, '#facc15', null) + T(270, 300, p.tb == null ? 'bac de dégraissage' : p.tb, 11, '#713f12', 'middle', true);
      s += R(0, 266, 120, 60, '#e5e7eb', '#6b7280', 3) + T(60, 300, p.t1 == null ? 'chargement' : p.t1, 10, '#374151', 'middle') + R(430, 266, 130, 60, '#e5e7eb', '#6b7280', 3) + T(495, 300, p.t3 == null ? 'déchargement' : p.t3, 10, '#374151', 'middle');
      s += R(X - 34, 44, 68, 34, '#64748b', '#1f2937', 4) + T(X, 66, 'chariot', 9, '#fff', 'middle');
      [X - 18, X + 18].forEach((wx) => { s += '<g transform="rotate(' + ((st.m1 || 0) % 360).toFixed(1) + ' ' + wx + ' 42)">' + C(wx, 42, 7, '#1f2937') + Pth('M' + (wx - 6) + ' 42 H' + (wx + 6), '#9ca3af', 1.5) + '</g>'; });
      s += Pth('M' + (X - 14) + ' 78 V' + Y + ' M' + (X + 14) + ' 78 V' + Y, '#111', 1.3);
      s += R(X - 30, Y, 60, 40, '#cbd5e1', '#1f2937', 2, ' stroke-width="1.5"') + Pth('M' + (X - 30) + ' ' + (Y + 13) + ' h60 M' + (X - 30) + ' ' + (Y + 26) + ' h60 M' + (X - 10) + ' ' + Y + ' v40 M' + (X + 10) + ' ' + Y + ' v40', '#64748b', 1);
      if (p.tp) s += T(X, Y + 52, p.tp, 9, '#1f2937', 'middle');
      if (z > 0.62 && Math.abs(x - 0.5) < 0.1) for (let i = 0; i < 6; i++) { const yy = 320 - ((time * 40 + i * 13) % 50); s += C(X - 25 + i * 10, yy, 2.5, '#fff', '#713f12', ' stroke-width="0.5"'); }
      s += led(X + 44, 54, sn.h, 4) + led(X + 44, 68, sn.bs, 4) + T(X + 52, 58, b.h || '', 10, sn.h ? '#15803d' : '#2563eb', null, true) + T(X + 52, 72, b.bs || '', 10, sn.bs ? '#15803d' : '#2563eb', null, true);
      if (st.warn) s += warnT(150, 240, st.warn);
      const arrow = (cmd.d && !cmd.g ? '→' : cmd.g && !cmd.d ? '←' : '') + (cmd.mt && !cmd.ds ? ' ↑' : cmd.ds && !cmd.mt ? ' ↓' : '');
      if (arrow) s += T(X, 92, arrow, 14, '#15803d', 'middle', true);
      s += subG(p, 'm1', motW(0, 352, st.m1, 'M1', [{ t: '→ C+', n: b.d, on: cmd.d }, { t: '← C−', n: b.g, on: cmd.g }], 'Translation du chariot'));
      s += subG(p, 'm2', motW(280, 352, st.m2, 'M2', [{ t: '↑ M+', n: b.mt, on: cmd.mt }, { t: '↓ M−', n: b.ds, on: cmd.ds }], 'Levage du panier'));
      return s;
    },
  };
  D.perceuse = {
    label: 'Perceuse', cat: 'Systèmes', w: 400, h: 440,
    outs: [{ k: 'mt', l: 'Montée du chariot', d: 'KM1' }, { k: 'ds', l: 'Descente du chariot', d: 'KM2' }, { k: 'pv', l: 'Petite vitesse', d: 'KM3' }, { k: 'gv', l: 'Grande vitesse', d: 'KM4' }, { k: 'br', l: 'Rotation de la broche', d: 'KM5' }],
    ins: [{ k: 'h', l: 'Capteur position haute', d: 's2', comp: 'fc_no' }, { k: 'm', l: 'Capteur position moyenne', d: 's3', comp: 'fc_no' }, { k: 'bs', l: 'Capteur position basse', d: 's4', comp: 'fc_no' }],
    params: [{ k: 'gv', l: 'Grande vitesse (course/s)', d: 0.4 }, { k: 'pv', l: 'Petite vitesse (course/s)', d: 0.12 },
      { k: 'z0', l: 'Position de départ du chariot', d: 'haut', opts: ['haut', 'moyen', 'bas'], names: { haut: 'en haut', moyen: 'position moyenne', bas: 'en bas' } }],
    init: (st, p) => { st.z = ({ haut: 0, moyen: 0.5, bas: 1 })[p.z0] || 0; },
    step(st, cmd, dt, p) {
      const dir = cmd.ds && !cmd.mt ? 1 : cmd.mt && !cmd.ds ? -1 : 0;
      const v = cmd.gv && !cmd.pv ? +p.gv : cmd.pv && !cmd.gv ? +p.pv : 0;
      turn(st, 'm1', v ? dir : 0, dt, cmd.gv ? 0.6 : 0.2); turn(st, 'm2', cmd.br ? 1 : 0, dt, 0.8);
      st.warn = '';
      if (cmd.pv && cmd.gv) st.warn = 'PV et GV en même temps !';
      if (cmd.mt && cmd.ds) st.warn = 'montée et descente en même temps !';
      st.z = clamp((st.z || 0) + dir * v * dt / 1000, 0, 1);
      if (dir > 0 && v && (st.z || 0) > 0.72 && !cmd.br) st.warn = 'le foret descend sans tourner !';
      if ((st.z || 0) > (st.depth || 0) && (st.z || 0) > 0.72 && cmd.br) st.depth = st.z;
      st.a = ((st.a || 0) + (cmd.br ? dt * 0.03 : 0)) % 16;
    },
    subs: { h: 'y', m: 'y', bs: 'y', leg: 'xy' },
    sense: (st, p) => {
      const Y = 65 + (st.z || 0) * 170;   // repère de la tête mobile, face aux capteurs
      const at = (k, base, tol) => Math.abs(Y - (base + off(p, k)[1])) <= tol;
      return { h: at('h', 65, 1.7), m: at('m', 150, 6.8), bs: at('bs', 235, 1.7) };
    },
    press(st, x, y, down) { if (down && y > 290) st.depth = 0; },
    draw(st, cmd, sn, p, b) {
      const z = st.z || 0, Y = 40 + z * 170;
      let s = R(20, 10, 26, 310, '#9ca3af', '#374151', 3) + R(0, 312, 230, 20, '#6b7280', '#1f2937', 3);
      s += R(46, Y, 120, 50, '#475569', '#111', 6, ' stroke-width="1.5"');
      // moteur M1 (déplacement) monté sur la tête, côté colonne : il monte et descend avec elle
      s += motW(50, Y + 10, st.m1, 'M1', []);
      // moteur M2 (broche) au-dessus de la broche, il suit aussi la tête
      s += R(96, Y - 4, 20, 6, '#9ca3af', '#111') + '<g transform="rotate(-90 106 ' + (Y - 4) + ')">' + motW(106, Y - 19, st.m2, 'M2', []) + '</g>';
      s += R(98, Y + 50, 16, 22, '#374151', '#111');
      const bitTop = Y + 72, bitLen = 66;
      s += R(102, bitTop, 8, bitLen, '#d1d5db', '#111');
      for (let i = 0; i < 6; i++) { const yy = bitTop + ((i * 12 + (st.a || 0)) % bitLen); s += Pth('M102 ' + yy.toFixed(1) + ' l8 -5', '#6b7280', 1.2); }
      const d = Math.max(0, ((st.depth || 0) - 0.72) / 0.28) * 34;
      s += R(60, 278, 100, 34, '#a16207', '#713f12', 2) + (d > 0 ? R(101, 278, 10, d, '#1f2937', null) : '') + T(110, 302, '', 8);
      [[0, 'h', 'haut'], [0.5, 'm', 'moyen'], [1, 'bs', 'bas']].forEach(([zz, k, t]) => { const yy = 40 + zz * 170 + 25; s += subG(p, k, Pth('M170 ' + yy + ' h24', '#111', 2) + R(194, yy - 7, 14, 14, '#111', null, 2) + led(220, yy, sn[k], 4.5) + T(232, yy + 4, (b[k] || '') + ' ' + t, 10, sn[k] ? '#15803d' : '#2563eb', null, true)); });
      if (st.warn) s += warnT(40, 270, st.warn);
      s += subG(p, 'leg', T(0, 362, 'M1 déplacement de la tête', 10, '#334155', null, true) + chips(0, 368, [{ t: '↺ montée', n: b.mt, on: cmd.mt }, { t: '↻ descente', n: b.ds, on: cmd.ds }, { t: 'PV', n: b.pv, on: cmd.pv }, { t: 'GV', n: b.gv, on: cmd.gv }]) +
        T(0, 404, 'M2 rotation de la broche', 10, '#334155', null, true) + chips(0, 410, [{ t: '↻ broche', n: b.br, on: cmd.br }]));
      return s;
    },
  };
  // porte coulissante (comme l'animation du TP) : la porte cache l'entrée à gauche
  // et s'ouvre vers la droite ; les capteurs détectent le chariot gauche de la porte.
  // photo du mur (fournie) servie par une adresse blob : décodée une seule fois par le navigateur
  let brickURL = null;
  function brick() {
    if (brickURL !== null) return brickURL;
    brickURL = '';
    try {
      const src = typeof PO_ASSETS !== 'undefined' ? PO_ASSETS.brick : '';
      if (src && typeof Blob !== 'undefined' && typeof URL !== 'undefined' && URL.createObjectURL) {
        const bin = atob(src.split(',')[1]), arr = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        brickURL = URL.createObjectURL(new Blob([arr], { type: 'image/jpeg' }));
      } else brickURL = src;
    } catch (e) { brickURL = typeof PO_ASSETS !== 'undefined' ? PO_ASSETS.brick : ''; }
    return brickURL;
  }
  // silhouette qui marche (pieds en y, échelle sc, opacité op)
  function walker(x, y, sc, walking, op, col) {
    const sw = walking ? Math.sin(time * 9) * 22 : 0, c = col || '#1f2937';
    let g = '<g transform="translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ') scale(' + sc.toFixed(3) + ')" opacity="' + op.toFixed(2) + '">';
    g += C(0, -152, 13, c) + Pth('M0 -138 V-72', c, 13, 'none', ' stroke-linecap="round"');
    g += '<g transform="rotate(' + (-sw * 0.8).toFixed(1) + ' 0 -128)">' + Pth('M0 -128 L-4 -88', c, 8, 'none', ' stroke-linecap="round"') + '</g><g transform="rotate(' + (sw * 0.8).toFixed(1) + ' 0 -128)">' + Pth('M0 -128 L4 -88', c, 8, 'none', ' stroke-linecap="round"') + '</g>';
    g += '<g transform="rotate(' + sw.toFixed(1) + ' 0 -72)">' + Pth('M0 -72 L0 -4 h8', c, 10, 'none', ' stroke-linecap="round" stroke-linejoin="round"') + '</g><g transform="rotate(' + (-sw).toFixed(1) + ' 0 -72)">' + Pth('M0 -72 L0 -4 h8', c, 10, 'none', ' stroke-linecap="round" stroke-linejoin="round"') + '</g>';
    return g + '</g>';
  }
  const DOOR_X = 255, DOOR_FREE = 0.62;        // milieu de l'entrée ; ouverture suffisante pour passer
  const peopleOf = (st) => (st.people = st.people || []);
  const seen = (h) => h.ph === 'dedans' || h.ph === 'entre' || h.ph === 'sort' || Math.abs(h.x - DOOR_X) < 125;
  D.porte = {
    label: 'Porte coulissante', cat: 'Systèmes', w: 640, h: 410,
    outs: [{ k: 'og', l: 'Sens 1 grande vitesse = ouverture GV', d: 'KM1' }, { k: 'fg', l: 'Sens 2 grande vitesse = fermeture GV', d: 'KM2' }, { k: 'op', l: 'Sens 1 petite vitesse = ouverture PV', d: 'KM3' }, { k: 'fp', l: 'Sens 2 petite vitesse = fermeture PV', d: 'KM4' }, { k: 'et', l: 'Couplage étoile (GV Dahlander)', d: 'KM5' }],
    ins: [{ k: 's1', l: 'S1 fin de course porte fermée', d: 's1', comp: 'fc_no' }, { k: 's2', l: 'S2 intermédiaire fermeture (ralentir)', d: 's2', comp: 'fc_no' }, { k: 's3', l: 'S3 intermédiaire ouverture (ralentir)', d: 's3', comp: 'fc_no' }, { k: 's4', l: 'S4 fin de course porte ouverte', d: 's4', comp: 'fc_no' }, { k: 's5', l: 'S5 détecteur de présence', d: 's5', comp: 'pir' }],
    params: [{ k: 'gv', l: 'Grande vitesse (course/s)', d: 0.3 }, { k: 'pv', l: 'Petite vitesse (course/s)', d: 0.1 }, { k: 'y', l: 'Grande vitesse seulement avec le couplage étoile', d: true },
      { k: 'q0', l: 'Position de départ de la porte', d: 'fermee', opts: ['fermee', 'ouverte'], names: { fermee: 'fermée', ouverte: 'ouverte' } },
      { k: 'mur', l: 'Mur', d: 'photo', opts: ['photo', 'dessin'], names: { photo: 'photo de briques', dessin: 'dessin simple' } }],
    init: (st, p) => { st.p = p.q0 === 'ouverte' ? 1 : 0; },
    step(st, cmd, dt, p) {
      st.warn = '';
      const gvOk = !p.y || cmd.et;
      if ((cmd.og || cmd.fg) && !gvOk) st.warn = 'grande vitesse sans le couplage étoile (' + 'KM5' + ') !';
      if ((cmd.og || cmd.op) && (cmd.fg || cmd.fp)) st.warn = 'les deux sens en même temps !';
      if ((cmd.og || cmd.fg) && (cmd.op || cmd.fp)) st.warn = 'grande et petite vitesse en même temps !';
      if (cmd.et && (cmd.op || cmd.fp)) st.warn = 'couplage étoile en petite vitesse !';
      const o = (cmd.og && gvOk ? +p.gv : 0) + (cmd.op ? +p.pv : 0), f = (cmd.fg && gvOk ? +p.gv : 0) + (cmd.fp ? +p.pv : 0);
      st.p = clamp((st.p || 0) + (o - f) * dt / 1000, 0, 1);
      // personnes : arrivent, attendent devant la porte, passent quand elle est assez ouverte
      const L = peopleOf(st), q = st.p, free = q >= DOOR_FREE, v = 0.075 * dt;
      L.forEach((h) => {
        h.walk = false;
        if (h.ph === 'arrive') { h.x = Math.min(DOOR_X, h.x + v); h.walk = h.x < DOOR_X; if (h.x >= DOOR_X) h.ph = 'attend'; }
        if (h.ph === 'attend' && free) h.ph = 'entre';
        if (h.ph === 'entre') { if (free) { h.k = (h.k || 0) + dt / 1400; h.walk = true; } else if (f > 0) st.warn = 'la porte se ferme sur une personne !'; }
        if (h.ph === 'dedans' && free) h.ph = 'sort';
        if (h.ph === 'sort') { if (free) { h.k = (h.k || 0) + dt / 1400; h.walk = true; } else if (f > 0) st.warn = 'la porte se ferme sur une personne !'; if (h.k >= 1) { h.ph = 'part'; h.k = 1; } }
        if (h.ph === 'part') { h.x += v; h.walk = true; }
      });
      st.people = L.filter((h) => !(h.ph === 'entre' && h.k >= 1) && h.x < 660);
      st.r = ((st.r || 0) + (o - f) * dt * 0.9) % 360;
    },
    subs: { s1: 'x', s2: 'x', s3: 'x', s4: 'x', s5: 'xy', m: 'xy', leg: 'xy' }, subOuts: { m: ['og', 'fg', 'op', 'fp', 'et'] },
    sense: (st, p) => {
      const TR = 165 + (st.p || 0) * 290;   // chariot de la porte, face aux capteurs
      const at = (k, base, tol) => Math.abs(TR - (base + off(p, k)[0])) <= tol;
      return { s1: at('s1', 165, 2.9), s2: at('s2', 165 + 0.15 * 290, 8.7), s3: at('s3', 165 + 0.85 * 290, 8.7), s4: at('s4', 455, 2.9), s5: !!st.person || peopleOf(st).some(seen) };
    },
    // boutons dans la bande du bas : faire entrer / faire sortir une personne
    press(st, x, y, down) {
      if (!down || y < 292 || y > 324) return;
      if (x >= 150 && x < 296) peopleOf(st).push({ x: 20, ph: 'arrive', k: 0 });
      else if (x >= 300 && x < 446) peopleOf(st).push({ x: DOOR_X, ph: 'dedans', k: 0 });
      else if (x >= 450 && x < 600) { st.people = []; st.person = false; }
    },
    draw(st, cmd, sn, p, b) {
      const q = st.p || 0, DX = 145 + q * 290, TR = DX + 20;   // TR : chariot gauche de la porte
      let s;
      const img = p.mur !== 'dessin' ? brick() : '';
      if (img) s = '<image href="' + img + '" x="0" y="30" width="320" height="260" preserveAspectRatio="none"/><g transform="translate(640 0) scale(-1 1)"><image href="' + img + '" x="0" y="30" width="320" height="260" preserveAspectRatio="none"/></g>' + R(0, 30, 640, 260, 'none', '#7f1d1d', 2);
      else {
        s = R(0, 30, 640, 260, '#dc2626', '#7f1d1d', 2) + R(0, 30, 640, 260, '#fca5a5', null, 2, ' opacity="0.25"');
        for (let r = 0; r < 7; r++) for (let c = 0; c < 6; c++) { const x = 380 + c * 44 + (r % 2) * 20; if (x + 26 < 636) s += R(x, 90 + r * 26, 26, 10, '#f87171', '#991b1b', 1); }
      }
      s += R(150, 70, 210, 220, '#111827', null);
      const L = peopleOf(st);
      // personnes derrière la porte ou en train de la franchir (dessinées avant la porte)
      L.forEach((h) => {
        if (h.ph === 'dedans') s += walker(DOOR_X, 262, 0.55, false, 0.7, '#9ca3af');
        if (h.ph === 'entre') s += walker(DOOR_X, 288 - h.k * 26, 1 - h.k * 0.45, h.walk, 1 - h.k * 0.6, '#9ca3af');
        if (h.ph === 'sort') s += walker(DOOR_X, 262 + h.k * 26, 0.55 + h.k * 0.45, h.walk, 0.5 + h.k * 0.5, h.k > 0.6 ? '#1f2937' : '#9ca3af');
      });
      if (st.person) s += C(255, 130, 15, '#111') + Pth('M236 270 L246 190 Q255 158 264 190 L274 270 M240 205 L226 240 M270 205 L284 240', '#111', 10);
      s += R(0, 290, 640, 34, '#fde68a', '#a16207') + Pth('M0 290 H640', '#7f1d1d', 3);
      s += R(30, 66, 604, 7, '#9ca3af', '#4b5563', 3);
      s += subG(p, 'm', R(0, 52, 46, 36, '#3b82f6', '#1e3a8a', 4) + R(46, 62, 14, 16, '#6b7280', '#111') + T(23, 46, 'M1', 11, '#111', 'middle', true) +
        '<g transform="rotate(' + (st.r || 0).toFixed(1) + ' 23 70)">' + Pth('M14 70 H32 M23 61 V79', '#dbeafe', 2) + '</g>');
      s += R(DX, 76, 220, 212, '#e5e7eb', '#374151', 2, ' stroke-width="1.5"');
      for (let i = 1; i < 11; i++) s += Pth('M' + (DX + i * 20) + ' 78 V286', '#9ca3af', 2);
      s += T(DX + 110, 160, 'SORTIE USINE', 17, '#b91c1c', 'middle', true);
      s += R(TR - 6, 62, 12, 18, '#d1d5db', '#111', 2) + R(DX + 194, 62, 12, 18, '#d1d5db', '#111', 2) + C(DX + 22, 288, 8, '#d1d5db', '#111') + C(DX + 198, 288, 8, '#d1d5db', '#111');
      [[165, 's1'], [165 + 0.15 * 290, 's2'], [165 + 0.85 * 290, 's3'], [165 + 290, 's4']].forEach(([x, k]) => {
        s += subG(p, k, R(x - 6, 30, 12, 22, '#1e3a8a', '#111', 2) + '<g transform="rotate(' + (sn[k] ? -30 : 0) + ' ' + x + ' 52)">' + Pth('M' + x + ' 52 V62', '#111', 2) + C(x, 64, 3.5, '#111') + '</g>' + led(x, 24, sn[k], 4) + T(x, 12, b[k] || '', 11, sn[k] ? '#15803d' : '#2563eb', 'middle', true));
      });
      let pir = R(243, 34, 24, 18, '#111', null, 3) + led(255, 43, sn.s5, 4) + T(280, 46, b.s5 || '', 11, sn.s5 ? '#15803d' : '#2563eb', null, true);
      if (sn.s5) for (let i = 0; i < 3; i++) { const r = 10 + ((time * 25 + i * 9) % 26); pir += Pth('M' + (255 - r) + ' ' + (54 + r * 0.4) + ' Q255 ' + (54 + r * 1.3) + ' ' + (255 + r) + ' ' + (54 + r * 0.4), '#facc15', 2, 'none', ' opacity="' + (1 - r / 36).toFixed(2) + '"'); }
      s += subG(p, 's5', pir);
      // personnes devant le mur (arrivent par la gauche, repartent par la droite)
      L.forEach((h) => { if (h.ph === 'arrive' || h.ph === 'attend' || h.ph === 'part') s += walker(h.x, 288, 1, h.walk, 1); });
      const btn = (x, t, col) => R(x, 296, 140, 24, col, '#713f12', 5) + T(x + 70, 312, t, 11, '#111', 'middle', true);
      s += btn(152, '＋ personne qui entre', '#fef3c7') + btn(302, '＋ personne qui sort', '#fef3c7') + btn(452, 'personne : retirer', '#f5f5f4');
      if (st.warn) s += warnT(380, 340, st.warn);
      const dir = (cmd.og || cmd.op) && !(cmd.fg || cmd.fp) ? 'ouverture →' : (cmd.fg || cmd.fp) && !(cmd.og || cmd.op) ? '← fermeture' : '';
      if (dir) s += T(DX + 110, 200, dir + ((cmd.og || cmd.fg) ? ' GV' : ' PV'), 13, '#15803d', 'middle', true);
      s += subG(p, 'leg', motW(0, 350, st.r, 'M1', [{ t: '↻ ouv. GV', n: b.og, on: cmd.og }, { t: '↻ ouv. PV', n: b.op, on: cmd.op }, { t: '↺ ferm. GV', n: b.fg, on: cmd.fg }, { t: '↺ ferm. PV', n: b.fp, on: cmd.fp }, { t: 'étoile', n: b.et, on: cmd.et }], 'Moteur de la porte (Dahlander deux sens)'));
      return s;
    },
  };
  // transfert de pièces, vu de dessus, comme l'animation du TP :
  // le tapis arrivée amène la boîte en butée (S1), le vérin A la pousse sous le vérin B
  // (S2 A rentré, S3 A sorti), le vérin B la pousse sur le tapis d'évacuation (S4 B rentré, S5 B sorti).
  const EVAC_X0 = 100;   // extrémité gauche du tapis d'évacuation
  D.transfert = {
    label: 'Transfert de pièces', cat: 'Systèmes', w: 640, h: 560,
    outs: [{ k: 'k1', l: 'Moteur M1 tapis arrivée', d: 'KM1' }, { k: 'k2', l: 'Moteur M2 tapis évacuation', d: 'KM2' }, { k: 'ap', l: 'Vérin A : sortie de tige (orifice A+)', d: 'A+' }, { k: 'am', l: 'Vérin A : rentrée de tige (orifice A−)', d: 'A-' }, { k: 'bp', l: 'Vérin B : sortie de tige (orifice B+)', d: 'B+' }, { k: 'bm', l: 'Vérin B : rentrée de tige (orifice B−)', d: 'B-' }],
    ins: [{ k: 's1', l: 'S1 boîte en butée', d: 's1', comp: 'fc_no' }, { k: 's2', l: 'S2 vérin A rentré', d: 's2', comp: 'fc_no' }, { k: 's3', l: 'S3 vérin A sorti', d: 's3', comp: 'fc_no' }, { k: 's4', l: 'S4 vérin B rentré', d: 's4', comp: 'fc_no' }, { k: 's5', l: 'S5 vérin B sorti', d: 's5', comp: 'fc_no' }],
    params: [{ k: 'TA', l: 'Course vérin A (s)', d: 1.5 }, { k: 'TB', l: 'Course vérin B (s)', d: 1.2 }, { k: 'v', l: 'Vitesse des tapis (px/s)', d: 120 }, { k: 'cap', l: 'Capacité du bac de réception (boîtes)', d: 6 }],
    subs: { s1: 'xy', s2: 'x', s3: 'x', s4: 'y', s5: 'y', m1: 'xy', m2: 'xy' }, subOuts: { m1: ['k1'], m2: ['k2'] },
    init: (st) => { st.a = 0; st.b = 0; st.boxes = [{ x: 400, y: 0, s: 'arr' }]; st.nbac = 0; },
    // clic sur le bac de réception : on le vide
    press(st, x, y, down) { if (down && x < 100 && y > 440) st.nbac = 0; },
    step(st, cmd, dt, p) {
      const v = (+p.v || 120) * dt / 1000;
      const dA = cmd.ap && !cmd.am ? 1 : cmd.am && !cmd.ap ? -1 : 0, dB = cmd.bp && !cmd.bm ? 1 : cmd.bm && !cmd.bp ? -1 : 0;
      st.warn = (cmd.ap && cmd.am) ? 'A+ et A− en même temps !' : (cmd.bp && cmd.bm) ? 'B+ et B− en même temps !' : '';
      st.m1 = ((st.m1 || 0) + (cmd.k1 ? v : 0)) % 1000; st.m2 = ((st.m2 || 0) + (cmd.k2 ? v : 0)) % 1000;
      turn(st, 'f1', cmd.k1 ? 1 : 0, dt); turn(st, 'f2', cmd.k2 ? 1 : 0, dt);
      const boxes = st.boxes = st.boxes || [];
      const pushA = 470 - (st.a || 0) * 180;            // face de poussée du vérin A
      let nb = clamp((st.b || 0) + dB * dt / (Math.max(0.3, +p.TB) * 1000), 0, 1);
      const pushB = 250 + nb * 140;                       // face de poussée du vérin B
      // le vérin B ne peut pas descendre sur une boîte mal placée
      const blocked = boxes.find((bx) => bx.s === 'plat' && bx.x > 228 && bx.x < 380 && pushB > bx.y);
      if (blocked && dB > 0) { st.warn = 'le vérin B descend sur la boîte mal placée !'; nb = st.b || 0; }
      st.b = nb;
      st.a = clamp((st.a || 0) + dA * dt / (Math.max(0.3, +p.TA) * 1000), 0, 1);
      const pA = 470 - st.a * 180, pB = 250 + st.b * 140;
      boxes.forEach((bx) => {
        if (bx.s === 'arr') { if (cmd.k1) bx.y = Math.min(bx.y + v, 250); if (bx.y >= 250) bx.s = 'plat'; }
        else if (bx.s === 'plat') {
          if (pA < bx.x + 70 && bx.y < 260) bx.x = Math.max(220, pA - 70);
          if (bx.x <= 228 && pB > bx.y) { bx.x = 220; bx.y = Math.min(pB, 390); }
          if (bx.y >= 385) { bx.s = 'evac'; bx.y = 390; }
        } else if (bx.s === 'evac') {
          if (cmd.k2) bx.x -= v;
          if (bx.x + 35 < EVAC_X0) { bx.s = 'chute'; bx.k = 0; }            // bout du tapis : la boîte bascule
        } else if (bx.s === 'chute') {
          bx.k = Math.min(1, bx.k + dt / 450);
          if (bx.k >= 1) { bx.s = 'fin'; st.nbac = (st.nbac || 0) + 1; }
        }
      });
      if ((st.nbac || 0) > (+p.cap || 6)) st.warn = 'bac de réception plein : cliquez dessus pour le vider';
      st.boxes = boxes.filter((bx) => bx.s !== 'fin');
      if (!st.boxes.some((bx) => bx.s === 'arr' || (bx.s === 'plat' && bx.x > 300))) { if (!st.boxes.some((bx) => bx.s === 'arr')) st.boxes.push({ x: 400, y: 0, s: 'arr' }); }
      void pushA;
    },
    sense(st, p) {
      const bx = (st.boxes || []).find((b) => b.s === 'plat' && b.x >= 395 && b.y >= 249);
      // fins de course des vérins : ils détectent la tige là où on les a placés le long de la course
      const a = st.a || 0, bb = st.b || 0;
      return { s1: !!bx, s2: a <= 0.02 - off(p, 's2')[0] / 180, s3: a >= 0.98 - off(p, 's3')[0] / 180, s4: bb <= 0.02 + off(p, 's4')[1] / 140, s5: bb >= 0.98 + off(p, 's5')[1] / 140 };
    },
    draw(st, cmd, sn, p, b) {
      const a = st.a || 0, bb = st.b || 0, pA = 470 - a * 180, pB = 250 + bb * 140;
      let s = R(0, 0, 640, 470, '#f1f5f9', null);
      // tapis arrivée (vertical, vers le bas)
      s += R(385, 0, 100, 245, '#0ea5e9', '#0369a1', 2);
      for (let i = 0; i < 11; i++) { const y = ((i * 24 + (st.m1 || 0)) % 245); s += Pth('M387 ' + y.toFixed(1) + ' h96', '#7dd3fc', 2); }
      s += T(500, 150, 'Tapis arrivée', 12, '#0c4a6e', null, true) + subG(p, 'm1', motW(492, 8, st.f1, 'M1', [{ t: '↻', n: b.k1, on: cmd.k1 }]));
      // plateau
      s += R(160, 245, 420, 165, '#cbd5e1', '#475569', 2, ' stroke-width="1.5"');
      s += Pth('M215 260 V400', '#475569', 2) + Pth('M280 300 H500', '#475569', 2);
      // tapis évacuation (horizontal, vers la gauche) puis bac de réception
      const W = 290 - EVAC_X0;
      s += R(EVAC_X0, 395, W, 70, '#0ea5e9', '#0369a1', 2);
      for (let i = 0; i < 10; i++) { const x = 290 - ((i * 24 + (st.m2 || 0)) % W); s += Pth('M' + x.toFixed(1) + ' 397 v66', '#7dd3fc', 2); }
      s += C(EVAC_X0, 430, 6, '#334155') + T(EVAC_X0 + 70, 458, 'Tapis évacuation', 12, '#0c4a6e', null, true) + subG(p, 'm2', motW(300, 410, st.f2, 'M2', [{ t: '↻', n: b.k2, on: cmd.k2 }]));
      // bac de réception (en contrebas, à gauche du tapis)
      const nb = st.nbac || 0, plein = nb > (+p.cap || 6);
      s += Pth('M2 455 L8 520 H84 L90 455', '#713f12', 3, plein ? '#fecaca' : '#fde68a');
      for (let i = 0; i < Math.min(nb, 6); i++) s += R(10 + (i % 3) * 24, 504 - Math.floor(i / 3) * 16, 22, 14, '#b45309', '#78350f', 2);
      s += T(46, 538, 'bac : ' + nb + ' boîte' + (nb > 1 ? 's' : ''), 10, plein ? '#b91c1c' : '#713f12', 'middle', true);
      // boîtes
      (st.boxes || []).forEach((bx) => {
        if (bx.s === 'chute') {   // bascule par-dessus le rouleau et tombe dans le bac
          const k = bx.k, cx = EVAC_X0 - 10 - k * 30, cy = 415 + k * k * 80;
          s += '<g transform="translate(' + cx.toFixed(1) + ' ' + cy.toFixed(1) + ') rotate(' + (-k * 80).toFixed(1) + ') scale(' + (1 - k * 0.55).toFixed(2) + ')">' + box(-35, -25, 70, 50) + '</g>';
        } else if (bx.y > -1) s += box(bx.x, bx.y, 70, 50) + T(bx.x + 35, bx.y + 30, 'Boîte', 10, '#fff', 'middle');
      });
      // vérin B (vertical, en haut à gauche) — orifices B+ en haut, B− en bas
      s += R(232, 40, 36, 190, '#e5e7eb', '#374151', 3, ' stroke-width="1.5"') + R(234, 44 + bb * 140, 32, 12, '#4b5563', null) + R(245, 56 + bb * 140, 10, pB - 56 - bb * 140, '#9ca3af', '#374151');
      s += Pth('M210 ' + pB + ' H290 M210 ' + (pB - 8) + ' V' + pB + ' M290 ' + (pB - 8) + ' V' + pB, '#374151', 5);
      s += R(268, 48, 12, 8, cmd.bp ? '#3b82f6' : '#9ca3af', '#111') + T(284, 56, 'B+', 12, cmd.bp ? '#15803d' : '#111', null, true) + R(268, 214, 12, 8, cmd.bm ? '#3b82f6' : '#9ca3af', '#111') + T(284, 222, 'B−', 12, cmd.bm ? '#15803d' : '#111', null, true) + T(150, 140, 'Vérin B', 12, '#111', null, true);
      // vérin A (horizontal, à droite) — orifices A− à gauche, A+ à droite
      s += R(500, 262, 130, 30, '#e5e7eb', '#374151', 3, ' stroke-width="1.5"') + R(612 - a * 106, 264, 12, 26, '#4b5563', null);
      s += R(pA + 6, 272, 500 - pA - 6 + 10, 10, '#9ca3af', '#374151') + Pth('M' + pA + ' 252 V302 M' + pA + ' 302 h10', '#374151', 6);
      s += R(512, 254, 10, 8, cmd.am ? '#3b82f6' : '#9ca3af', '#111') + T(510, 248, 'A−', 12, cmd.am ? '#15803d' : '#111', 'middle', true) + R(610, 254, 10, 8, cmd.ap ? '#3b82f6' : '#9ca3af', '#111') + T(615, 248, 'A+', 12, cmd.ap ? '#15803d' : '#111', 'middle', true) + T(560, 312, 'Vérin A', 12, '#111', 'middle', true);
      // capteurs à galet : S1 sous la boîte, S2 / S3 sur le guide du vérin A, S4 / S5 sur le guide du vérin B
      const sw = (x, y, k, rot) => '<g transform="rotate(' + rot + ' ' + x + ' ' + y + ')">' + R(x - 7, y, 14, 24, '#1e3a8a', '#111', 2) + '<g transform="rotate(' + (sn[k] ? -25 : 0) + ' ' + x + ' ' + y + ')">' + Pth('M' + x + ' ' + y + ' V' + (y - 10), '#111', 2) + C(x, y - 12, 4, '#111') + '</g></g>';
      s += subG(p, 's1', sw(435, 306, 's1', 0) + led(452, 318, sn.s1, 4) + T(462, 322, (b.s1 || 'S1'), 11, sn.s1 ? '#15803d' : '#2563eb', null, true));
      s += subG(p, 's2', sw(478, 306, 's2', 0) + led(478, 340, sn.s2, 4) + T(478, 356, (b.s2 || 'S2'), 11, sn.s2 ? '#15803d' : '#2563eb', 'middle', true));
      s += subG(p, 's3', sw(298, 306, 's3', 0) + led(298, 340, sn.s3, 4) + T(298, 356, (b.s3 || 'S3'), 11, sn.s3 ? '#15803d' : '#2563eb', 'middle', true));
      s += subG(p, 's4', sw(190, 262, 's4', 90) + led(176, 276, sn.s4, 4) + T(176, 294, (b.s4 || 'S4'), 11, sn.s4 ? '#15803d' : '#2563eb', 'middle', true));
      s += subG(p, 's5', sw(190, 382, 's5', 90) + led(176, 368, sn.s5, 4) + T(176, 362, (b.s5 || 'S5'), 11, sn.s5 ? '#15803d' : '#2563eb', 'middle', true));
      if (st.warn) s += warnT(330, 20, st.warn);
      return s + T(110, 560, 'M1 = ' + (b.k1 || '—') + ' · M2 = ' + (b.k2 || '—') + ' · vérin A : ' + (b.ap || '—') + ' / ' + (b.am || '—') + ' · vérin B : ' + (b.bp || '—') + ' / ' + (b.bm || '—'), 11, '#334155');
    },
  };
  // capteur indépendant, actionné à la main
  const SENS_KINDS = { ind: 'inductif', cap: 'capacitif', photo: 'photoélectrique en barrage', reflex: 'photoélectrique réflex', ils: 'magnétique (ILS)', fc_no: 'fin de course à galet (NO)', fc_nf: 'fin de course à galet (NF)', pir: 'détecteur de mouvement', ultrason: 'à ultrasons', flotteur: 'interrupteur à flotteur', pressostat: 'pressostat', thermostat: 'thermostat' };
  // symbole utilisé dans le schéma de raccordement pour chaque type de capteur
  const SENS_COMP = { reflex: 'photo' };
  const sensComp = (k) => SENS_COMP[k] || k;
  const SENS_ON = { ind: 'métal détecté', cap: 'objet détecté', photo: 'faisceau coupé', reflex: 'faisceau coupé', ils: 'aimant proche', fc_no: 'galet poussé', fc_nf: 'galet poussé', pir: 'mouvement', ultrason: 'objet détecté', flotteur: 'niveau atteint', pressostat: 'pression atteinte', thermostat: 'température atteinte' };
  D.capteur = {
    label: 'Capteur (actionné à la main)', cat: 'Capteurs', w: 130, h: 140,
    ins: [{ k: 's', l: 'Sortie du capteur', d: 'c', comp: 'ind' }],
    params: [{ k: 'kind', l: 'Type', d: 'ind', opts: Object.keys(SENS_KINDS), names: SENS_KINDS }],
    // fc_nf : contact à ouverture, l'entrée tombe à 0 quand le galet est poussé
    sense: (st, p) => ({ s: p.kind === 'fc_nf' ? !st.on : !!st.on }),
    press: (st, x, y, down) => { if (down) st.on = !st.on; },
    step(st, cmd, dt) { const tg = st.on ? 1 : 0; st.e = st.e === undefined ? tg : st.e + (tg - st.e) * Math.min(1, (dt || 0) / 220); if (Math.abs(st.e - tg) < 0.01) st.e = tg; },
    draw(st, cmd, sn, p, b) {
      const on = !!st.on, k = p.kind, e = st.e === undefined ? (on ? 1 : 0) : st.e;
      let s = '';
      const waves = (cx, cy, up) => { let w = ''; for (let i = 0; i < 3; i++) { const r = 8 + ((time * 22 + i * 7) % 21); w += Pth('M' + (cx - r) + ' ' + (cy + (up ? -1 : 1) * r * 0.25) + ' Q' + cx + ' ' + (cy + (up ? -1 : 1) * r * 1.1) + ' ' + (cx + r) + ' ' + (cy + (up ? -1 : 1) * r * 0.25), '#0ea5e9', 1.6, 'none', ' opacity="' + (1 - r / 30).toFixed(2) + '"'); } return w; };
      if (k === 'ind' || k === 'cap' || k === 'ultrason') {
        s += R(50, 4, 30, 54, '#9ca3af', '#374151', 3);
        for (let i = 0; i < 7; i++) s += Pth('M50 ' + (8 + i * 7) + ' h30', '#6b7280', 1);
        s += R(54, 58, 22, 10, k === 'ind' ? '#1f2937' : k === 'cap' ? '#2563eb' : '#0f766e', '#111') + led(65, 0, on, 4);
        const oy = 112 - e * 26;   // l'objet s'approche de la face sensible
        if (k === 'ultrason') s += waves(65, 70, false);
        if (e > 0.02) s += '<g opacity="' + e.toFixed(2) + '">' + (k === 'ind' ? R(35, oy, 60, 14, '#94a3b8', '#1f2937', 2) + T(65, oy + 11, 'métal', 9, '#111', 'middle') : R(46, oy - 4, 38, 22, '#bfdbfe', '#1e40af', 5) + T(65, oy + 11, 'objet', 9, '#1e3a8a', 'middle')) + '</g>';
      } else if (k === 'photo') {
        s += R(4, 30, 24, 40, '#374151', '#111', 3) + R(102, 30, 24, 40, '#374151', '#111', 3) + T(16, 82, 'émetteur', 7, '#475569', 'middle') + T(114, 82, 'récepteur', 7, '#475569', 'middle') + led(114, 24, on, 4);
        const bx = 54, by = 130 - e * 100;
        s += Pth('M28 50 H' + (on ? bx : 102), '#ef4444', 2, 'none', ' stroke-dasharray="4 3"');
        if (e > 0.02) s += box(bx, by, 40, 40);
      } else if (k === 'reflex') {
        s += R(4, 30, 26, 40, '#374151', '#111', 3) + led(17, 24, on, 4) + R(110, 28, 10, 44, '#fca5a5', '#991b1b', 2);
        for (let i = 0; i < 5; i++) s += Pth('M110 ' + (32 + i * 8) + ' l10 4', '#991b1b', 0.8);
        s += T(17, 82, 'capteur', 7, '#475569', 'middle') + T(115, 82, 'réflecteur', 7, '#475569', 'middle');
        const bx = 56, by = 130 - e * 100;
        s += Pth('M30 44 H' + (on ? bx : 110), '#ef4444', 2, 'none', ' stroke-dasharray="4 3"') + (on ? '' : Pth('M110 56 H30', '#f97316', 2, 'none', ' stroke-dasharray="4 3"'));
        if (e > 0.02) s += box(bx, by, 36, 40);
      } else if (k === 'ils') {
        s += R(30, 30, 70, 18, '#e5e7eb', '#374151', 9) + Pth('M38 39 H62 M' + (68 - e * 4) + ' 39 H92', '#6b7280', 2) + led(65, 22, on, 4);
        s += '<g transform="translate(0,' + ((1 - e) * 34).toFixed(1) + ')">' + R(40, 58, 25, 16, '#dc2626', '#111') + R(65, 58, 25, 16, '#2563eb', '#111') + T(52, 70, 'N', 10, '#fff', 'middle', true) + T(77, 70, 'S', 10, '#fff', 'middle', true) + '</g>';
      } else if (k === 'fc_no' || k === 'fc_nf') {
        s += R(40, 4, 50, 40, k === 'fc_nf' ? '#fb923c' : '#facc15', '#713f12', 3) + led(65, 0, sn.s, 4) + T(65, 28, k === 'fc_nf' ? 'NF' : 'NO', 10, '#713f12', 'middle', true);
        s += '<g transform="rotate(' + (-25 * e).toFixed(1) + ' 65 44)">' + Pth('M65 44 V80', '#111', 4) + C(65, 86, 7, '#9ca3af', '#111') + '</g>';
        s += R(80 - e * 50, 92, 50, 12, '#64748b', '#111', 2) + T(105 - e * 50, 117, 'came', 8, '#475569', 'middle');
      } else if (k === 'pir') {
        s += Pth('M45 10 h40 v14 a20 20 0 0 1 -40 0 z', '#111', 1.5, '#f8fafc') + led(65, 18, on, 4);
        if (e > 0.02) { const px = 20 + e * 45; s += '<g opacity="' + e.toFixed(2) + '">' + C(px, 74, 9, '#111') + Pth('M' + (px - 7) + ' 120 L' + (px - 3) + ' 90 L' + (px + 3) + ' 90 L' + (px + 7) + ' 120 M' + (px - 5) + ' 98 L' + (px - 13) + ' 110 M' + (px + 5) + ' 98 L' + (px + 13) + ' 110', '#111', 6) + '</g>'; }
        if (on) for (let i = 0; i < 3; i++) { const r = 14 + ((time * 25 + i * 8) % 24); s += Pth('M' + (65 - r) + ' ' + (40 + r * 0.3) + ' Q65 ' + (40 + r * 1.2) + ' ' + (65 + r) + ' ' + (40 + r * 0.3), '#facc15', 2, 'none', ' opacity="' + (1 - r / 40).toFixed(2) + '"'); }
      } else if (k === 'flotteur') {
        const lvY = 108 - e * 56;
        s += R(20, 30, 90, 84, '#f8fafc', '#1f2937', 3, ' stroke-width="1.5"') + R(21, lvY, 88, 113 - lvY, '#93c5fd', null, null, ' opacity="0.85"');
        s += R(74, 4, 30, 18, '#374151', '#111', 3) + led(89, 0, on, 4) + Pth('M89 22 V' + (lvY - 8), '#111', 2) + '<ellipse cx="89" cy="' + (lvY - 2) + '" rx="12" ry="7" fill="#f97316" stroke="#111"/>';
        s += T(46, 26, on ? 'niveau haut' : 'niveau bas', 8, '#1e3a8a', 'middle');
      } else if (k === 'pressostat') {
        s += C(65, 56, 34, '#f8fafc', '#1f2937', ' stroke-width="2"');
        for (let i = 0; i <= 10; i++) { const a = (-220 + i * 26) * Math.PI / 180; s += Pth('M' + (65 + Math.cos(a) * 28).toFixed(1) + ' ' + (56 + Math.sin(a) * 28).toFixed(1) + ' L' + (65 + Math.cos(a) * 32).toFixed(1) + ' ' + (56 + Math.sin(a) * 32).toFixed(1), '#1f2937', 1.2); }
        const a = (-220 + (0.15 + e * 0.65) * 260) * Math.PI / 180, sa = (-220 + 0.7 * 260) * Math.PI / 180;
        s += Pth('M' + (65 + Math.cos(sa) * 22).toFixed(1) + ' ' + (56 + Math.sin(sa) * 22).toFixed(1) + ' L' + (65 + Math.cos(sa) * 33).toFixed(1) + ' ' + (56 + Math.sin(sa) * 33).toFixed(1), '#dc2626', 3);
        s += Pth('M65 56 L' + (65 + Math.cos(a) * 26).toFixed(1) + ' ' + (56 + Math.sin(a) * 26).toFixed(1), '#111', 2.5) + C(65, 56, 4, '#111') + T(65, 80, 'bar', 9, '#475569', 'middle') + R(57, 90, 16, 18, '#9ca3af', '#111') + led(100, 20, on, 4);
      } else if (k === 'thermostat') {
        s += R(56, 6, 18, 86, '#f8fafc', '#1f2937', 9, ' stroke-width="1.5"') + C(65, 100, 13, '#ef4444', '#1f2937', ' stroke-width="1.5"');
        const top = 86 - e * 62;
        s += R(61, top, 8, 92 - top, '#ef4444', null) + Pth('M76 34 h14', '#2563eb', 2) + T(93, 37, 'seuil', 8, '#2563eb') + led(40, 20, on, 4);
        for (let i = 0; i < 8; i++) s += Pth('M56 ' + (16 + i * 9) + ' h5', '#475569', 1);
      }
      s += T(65, 134, SENS_KINDS[k] || '', 9, '#475569', 'middle');
      if (on) s += T(65, 124, SENS_ON[k] || '', 8, '#15803d', 'middle', true);
      return s + varLab(118, 14, b.s, sn.s);
    },
  };

  // ------------------------------------------------------------------ réseau hydraulique (éléments à raccorder)
  // Chaque élément a des « piquages » (ports) sur une grille de 20 : deux éléments sont raccordés quand
  // leurs piquages tombent au même point. Le solveur cherche, à chaque pas, les chemins d'eau :
  //  - pompe en marche : de son aspiration vers une réserve (bâche, réservoir non vide) et de son refoulement
  //    vers un réservoir non plein, une bâche ou une évacuation ;
  //  - écoulement par gravité : du fond d'un réservoir vers une évacuation, une bâche ou un réservoir plus bas.
  // Les tuyaux, coudes et tés traversés s'animent dans le sens de l'écoulement.
  const HG = 20, SIDE = { gauche: [0, 0.5], droite: [1, 0.5], haut: [0.5, 0], bas: [0.5, 1] };
  const SIDES = ['gauche', 'haut', 'droite', 'bas'];
  const sidePt = (s, w, h) => [SIDE[s][0] * w, SIDE[s][1] * h];
  const PIPE = '#64748b', PIPE_IN = '#e2e8f0', WATER = '#3b82f6';
  // tronçon de tuyau entre deux points (vide ou plein d'eau)
  const tube = (pts, wet) => { const d = 'M' + pts.map((q) => q[0] + ' ' + q[1]).join(' L'); return Pth(d, PIPE, 14, 'none', ' stroke-linejoin="round"') + Pth(d, wet ? '#93c5fd' : PIPE_IN, 9, 'none', ' stroke-linejoin="round"'); };
  // eau qui circule de a vers b en passant par c (facultatif)
  const stream = (pts) => Pth('M' + pts.map((q) => q[0] + ' ' + q[1]).join(' L'), WATER, 5, 'none', ' stroke-linejoin="round" stroke-dasharray="7 6" stroke-dashoffset="' + (-time * 40 % 13).toFixed(1) + '"');
  const freeDot = (st, ports) => (api.App.mode === 'edit' ? (st.free || []).map((n) => ports[n] ? C(ports[n][0], ports[n][1], 4.5, '#f97316', '#9a3412') : '').join('') : '');
  // dessin générique des raccords (tuyau, coude, té) : chaque branche va du centre au piquage
  function fittingDraw(st, ports, cx, cy) {
    const names = Object.keys(ports), wet = (st.fl || []).length > 0;
    let s = names.map((n) => tube([[cx, cy], ports[n]], wet)).join('');
    if (names.length > 2 || (names.length === 2 && ports[names[0]][0] !== ports[names[1]][0] && ports[names[0]][1] !== ports[names[1]][1])) s += C(cx, cy, 7, wet ? '#93c5fd' : PIPE_IN, null);
    (st.fl || []).forEach(([a, b]) => { s += stream([ports[a], [cx, cy], ports[b]]); });
    return s + freeDot(st, ports);
  }
  const fitBox = { w: 40, h: 40 };
  D.tuyau = {
    label: 'Tuyau droit', cat: 'Hydraulique', w: 80, h: 40, hyd: 'pipe', rotK: 'o',
    wOf: (d) => (d.p.o === 'vertical' ? 40 : Math.max(1, +d.p.L || 4) * HG), hOf: (d) => (d.p.o === 'vertical' ? Math.max(1, +d.p.L || 4) * HG : 40),
    params: [{ k: 'o', l: 'Sens', d: 'horizontal', opts: ['horizontal', 'vertical'] }, { k: 'L', l: 'Longueur (× 20)', d: 4 }],
    ports: (p) => { const L = Math.max(1, +p.L || 4) * HG; return p.o === 'vertical' ? { a: [20, 0], b: [20, L] } : { a: [0, 20], b: [L, 20] }; },
    draw(st, cmd, sn, p) { const pt = this.ports(p), wet = (st.fl || []).length > 0; let s = tube([pt.a, pt.b], wet); (st.fl || []).forEach(([a, b]) => (s += stream([pt[a], pt[b]]))); return s + freeDot(st, pt); },
  };
  D.coude = {
    label: 'Coude à 90°', cat: 'Hydraulique', w: 40, h: 40, hyd: 'pipe', rotK: 'o',
    params: [{ k: 'o', l: 'Raccorde', d: 'gauche-bas', opts: ['gauche-bas', 'bas-droite', 'droite-haut', 'haut-gauche'] }],
    ports: (p) => { const r = {}; (p.o || 'gauche-bas').split('-').forEach((s) => (r[s] = sidePt(s, 40, 40))); return r; },
    draw(st, cmd, sn, p) { return fittingDraw(st, this.ports(p), 20, 20); },
  };
  D.te = {
    label: 'Té (dérivation)', cat: 'Hydraulique', w: 40, h: 40, hyd: 'pipe', rotK: 'o',
    params: [{ k: 'o', l: 'Branche de dérivation vers', d: 'bas', opts: ['bas', 'gauche', 'haut', 'droite'] }],
    ports: (p) => { const br = p.o || 'bas', r = {}; const line = br === 'bas' || br === 'haut' ? ['gauche', 'droite'] : ['haut', 'bas']; line.concat([br]).forEach((s) => (r[s] = sidePt(s, 40, 40))); return r; },
    draw(st, cmd, sn, p) { return fittingDraw(st, this.ports(p), 20, 20); },
  };
  D.croix = {
    label: 'Croix (4 piquages)', cat: 'Hydraulique', w: 40, h: 40, hyd: 'pipe',
    params: [], ports: () => ({ gauche: [0, 20], droite: [40, 20], haut: [20, 0], bas: [20, 40] }),
    draw(st, cmd, sn, p) { return fittingDraw(st, this.ports(p), 20, 20); },
  };
  // robinet manuel quart de tour : clic = fermé → à moitié → grand ouvert
  D.robinet = {
    label: 'Robinet manuel', cat: 'Hydraulique', w: 40, h: 40, hyd: 'valve', rotK: 'o',
    params: [{ k: 'o', l: 'Sens', d: 'horizontal', opts: ['horizontal', 'vertical'] }, { k: 'o0', l: 'Au départ', d: 'fermé', opts: ['fermé', 'à moitié', 'ouvert'] }],
    init: (st, p) => { st.op = p.o0 === 'ouvert' ? 1 : p.o0 === 'à moitié' ? 0.5 : 0; },
    ports: (p) => (p.o === 'vertical' ? { a: [20, 0], b: [20, 40] } : { a: [0, 20], b: [40, 20] }),
    cond: (st) => st.op || 0,
    press(st, x, y, down) { if (down) st.op = st.op === 1 ? 0 : st.op === 0.5 ? 1 : 0.5; },
    step(st, cmd, dt) { const tg = 90 - (st.op || 0) * 90; st.ra = st.ra === undefined ? tg : st.ra + (tg - st.ra) * Math.min(1, dt / 150); },
    draw(st, cmd, sn, p) {
      const pt = this.ports(p), v = p.o === 'vertical', wet = (st.fl || []).length > 0, ra = st.ra === undefined ? 90 : st.ra;
      let s = tube([pt.a, pt.b], wet) + Pth(v ? 'M8 8 L32 32 L32 8 L8 32 Z' : 'M8 8 L32 32 L8 32 L32 8 Z', '#111', 1.2, '#d1d5db');
      (st.fl || []).forEach(([a, b]) => (s += stream([pt[a], pt[b]])));
      s += '<g transform="rotate(' + ((v ? 90 : 0) - ra).toFixed(1) + ' 20 20)">' + R(18, 16.5, 22, 7, '#dc2626', '#7f1d1d', 3) + '</g>' + C(20, 20, 3.5, '#111');
      s += T(20, -6, (st.op || 0) === 1 ? 'ouvert' : st.op ? '½' : 'fermé', 9, st.op ? '#1d4ed8' : '#64748b', 'middle', true);
      return s + freeDot(st, pt);
    },
  };
  D.ev_hyd = {
    label: 'Électrovanne (commandée)', cat: 'Hydraulique', w: 40, h: 40, hyd: 'valve', rotK: 'o',
    outs: [{ k: 'y', l: 'Ouverture de l\'électrovanne', d: 'Y1' }],
    params: [{ k: 'o', l: 'Sens', d: 'horizontal', opts: ['horizontal', 'vertical'] }],
    ports: (p) => (p.o === 'vertical' ? { a: [20, 0], b: [20, 40] } : { a: [0, 20], b: [40, 20] }),
    cond: (st, cmd) => (cmd.y ? 1 : 0),
    draw(st, cmd, sn, p, b) {
      const pt = this.ports(p), v = p.o === 'vertical', wet = (st.fl || []).length > 0;
      let s = tube([pt.a, pt.b], wet) + Pth(v ? 'M8 8 L32 32 L32 8 L8 32 Z' : 'M8 8 L32 32 L8 32 L32 8 Z', '#111', 1.2, cmd.y ? '#bbf7d0' : '#d1d5db');
      (st.fl || []).forEach(([a, c]) => (s += stream([pt[a], pt[c]])));
      s += Pth(v ? 'M20 20 H40' : 'M20 20 V2', '#111', 1.5) + R(v ? 40 : 11, v ? 12 : -14, 18, 16, cmd.y ? '#facc15' : '#e5e7eb', '#111', 2) + T(v ? 49 : 20, v ? 24 : -2, 'Y', 9, '#111', 'middle', true);
      return s + T(v ? 62 : 33, v ? 24 : -4, b.y || '', 10, cmd.y ? '#15803d' : '#2563eb', null, true) + freeDot(st, pt);
    },
  };
  D.pompe = {
    label: 'Pompe centrifuge', cat: 'Hydraulique', w: 80, h: 80, hyd: 'pump',
    outs: [{ k: 'm', l: 'Moteur de la pompe', d: 'KM1' }],
    params: [{ k: 'in', l: 'Aspiration (entrée) côté', d: 'gauche', opts: SIDES }, { k: 'out', l: 'Refoulement (sortie) côté', d: 'droite', opts: SIDES }, { k: 'Q', l: 'Débit (litres/s)', d: 2 }],
    ports: (p) => { const r = { in: sidePt(p.in || 'gauche', 80, 80) }; r.out = sidePt(p.out === p.in ? (p.in === 'droite' ? 'gauche' : 'droite') : p.out || 'droite', 80, 80); return r; },
    step(st, cmd, dt) { if (cmd.m) st.a = ((st.a || 0) + dt * 0.9) % 360; },
    draw(st, cmd, sn, p, b) {
      const pt = this.ports(p), fl = (st.fl || []).length > 0;
      let s = tube([pt.in, [40, 40]], fl) + tube([[40, 40], pt.out], fl);
      if (fl) s += stream([pt.in, [40, 40]]) + stream([[40, 40], pt.out]);
      s += C(40, 40, 25, '#cbd5e1', '#1f2937', ' stroke-width="2"') + C(40, 40, 18, fl ? '#bfdbfe' : '#f1f5f9', '#475569');
      s += '<g transform="rotate(' + (st.a || 0).toFixed(1) + ' 40 40)">';
      for (let i = 0; i < 6; i++) s += '<g transform="rotate(' + i * 60 + ' 40 40)">' + Pth('M40 40 q6 -6 4 -15', '#1e3a8a', 3, 'none', ' stroke-linecap="round"') + '</g>';
      s += '</g>' + C(40, 40, 4, '#111');
      // flèche de sens : de l'aspiration vers le refoulement
      const ang = Math.atan2(pt.out[1] - 40, pt.out[0] - 40) * 180 / Math.PI;
      s += '<g transform="rotate(' + ang.toFixed(0) + ' 40 40)">' + Pth('M58 40 l-7 -5 v10 z', cmd.m ? '#15803d' : '#64748b', 1, cmd.m ? '#15803d' : '#64748b') + '</g>';
      if (st.warn) s += warnT(-10, 104, st.warn);
      // étiquette du contacteur placée du côté sans piquage
      const sides = [p.in, p.out], fs = ['haut', 'droite', 'bas', 'gauche'].find((x) => !sides.includes(x)) || 'haut';
      const [lx, ly] = ({ haut: [6, -18], bas: [6, 82], droite: [84, 32], gauche: [-72, 32] })[fs];
      return s + R(lx, ly, 68, 16, cmd.m ? '#dcfce7' : '#f1f5f9', cmd.m ? '#16a34a' : '#cbd5e1', 3) + T(lx + 34, ly + 12, 'pompe ' + (b.m || '—'), 10, cmd.m ? '#15803d' : '#2563eb', 'middle', true) + freeDot(st, pt);
    },
  };
  // réservoir : 6 piquages, jusqu'à 5 capteurs de niveau réglables (seuls ceux affectés sont dessinés)
  const TANK_W = 120, TANK_H = 200;
  D.reservoir = {
    label: 'Réservoir (niveaux réglables)', cat: 'Hydraulique', w: 200, h: 200, hyd: 'tank',
    ins: [1, 2, 3, 4, 5].map((i) => ({ k: 'n' + i, l: 'Capteur de niveau ' + i, d: ({ 1: 'nb', 3: 'nm', 5: 'nh' })[i] || '', comp: 'flotteur' })),
    params: [{ k: 'V', l: 'Capacité (litres)', d: 100 }, { k: 'n0', l: 'Niveau de départ (%)', d: 30 },
      { k: 'l1', l: 'Capteur 1 : seuil (%)', d: 10 }, { k: 'l2', l: 'Capteur 2 : seuil (%)', d: 30 }, { k: 'l3', l: 'Capteur 3 : seuil (%)', d: 50 }, { k: 'l4', l: 'Capteur 4 : seuil (%)', d: 70 }, { k: 'l5', l: 'Capteur 5 : seuil (%)', d: 90 },
      { k: 'txt', l: 'Nom', d: 'réservoir' }],
    init: (st, p) => { st.lv = clamp((+p.n0 || 0) / 100, 0, 1); },
    ports: () => ({ h1: [40, 0], h2: [80, 0], b1: [40, TANK_H], b2: [80, TANK_H], g: [0, 180], d: [TANK_W, 180] }),
    low: { b1: 1, b2: 1, g: 1, d: 1 },
    sense: (st, p) => { const r = {}; for (let i = 1; i <= 5; i++) r['n' + i] = (st.lv || 0) * 100 >= (+p['l' + i] || 0); return r; },
    draw(st, cmd, sn, p, b) {
      const lv = st.lv || 0, top = 6, H = TANK_H - top, wy = top + H * (1 - lv), pt = this.ports();
      let s = '';
      Object.keys(pt).forEach((n) => { if (!(st.free || []).includes(n)) { const q = pt[n]; s += R(q[0] - 9, q[1] - (n[0] === 'h' ? 0 : n[0] === 'b' ? 8 : 9), n === 'g' || n === 'd' ? 8 : 18, n === 'g' || n === 'd' ? 18 : 8, '#94a3b8', '#475569', 1); } });
      s += R(0, top, TANK_W, H, '#f8fafc', '#1f2937', 4, ' stroke-width="2"') + R(2, wy, TANK_W - 4, TANK_H - 2 - wy, '#60a5fa', null, 2, ' opacity="0.85"');
      if (lv > 0.01) s += Pth('M2 ' + wy.toFixed(1) + ' q15 ' + (Math.sin(time * 4) * 2).toFixed(1) + ' 29 0 t29 0 t29 0 t29 0', '#1d4ed8', 1.2);
      (st.fin || []).forEach((n) => { if (n[0] === 'h') s += Pth('M' + pt[n][0] + ' ' + top + ' V' + wy.toFixed(1), WATER, 5, 'none', ' stroke-dasharray="7 6" stroke-dashoffset="' + (-time * 40 % 13).toFixed(1) + '"'); });
      s += T(TANK_W / 2, 28, p.txt || '', 11, '#334155', 'middle', true) + T(TANK_W / 2, Math.min(TANK_H - 8, wy + 18), Math.round(lv * 100) + ' %', 13, '#1e3a8a', 'middle', true);
      for (let i = 1; i <= 5; i++) {
        if (!b['n' + i]) continue;
        const y = top + H * (1 - clamp((+p['l' + i] || 0) / 100, 0, 1)), on = sn['n' + i];
        s += Pth('M' + (TANK_W - 2) + ' ' + y.toFixed(1) + ' H' + (TANK_W + 22), '#111', 1.5) + '<ellipse cx="' + (TANK_W - 12) + '" cy="' + (y + (on ? -3 : 3)).toFixed(1) + '" rx="8" ry="4.5" fill="#f97316" stroke="#111"/>';
        s += led(TANK_W + 28, y, on, 4) + T(TANK_W + 36, y + 4, b['n' + i] + ' ' + (+p['l' + i] || 0) + '%', 10, on ? '#15803d' : '#2563eb', null, true);
      }
      if (st.warn) s += warnT(-10, TANK_H + 24, st.warn);
      return s + freeDot(st, pt);
    },
  };
  D.bache = {
    label: 'Bâche / puits (réserve illimitée)', cat: 'Hydraulique', w: 160, h: 60, hyd: 'source',
    params: [{ k: 'txt', l: 'Nom', d: 'bâche' }],
    ports: () => ({ a: [40, 0], b: [80, 0], c: [120, 0] }),
    draw(st, cmd, sn, p) {
      const pt = this.ports();
      let s = Pth('M0 0 V60 H160 V0', '#475569', 3, '#e2e8f0') + R(2, 20, 156, 38, '#93c5fd', null) + Pth('M2 20 q20 ' + (Math.sin(time * 3) * 2).toFixed(1) + ' 39 0 t39 0 t39 0 t39 0', '#1d4ed8', 1.2);
      Object.keys(pt).forEach((n) => { if (!(st.free || []).includes(n)) s += tube([pt[n], [pt[n][0], 36]], true); });
      return s + T(80, 52, p.txt || '', 10, '#1e3a8a', 'middle', true) + freeDot(st, pt);
    },
  };
  D.evac = {
    label: 'Évacuation / consommation', cat: 'Hydraulique', w: 40, h: 60, hyd: 'sink',
    params: [{ k: 'side', l: 'Raccordée par le', d: 'haut', opts: ['haut', 'gauche', 'droite'] }],
    ports: (p) => ({ a: p.side === 'gauche' ? [0, 20] : p.side === 'droite' ? [40, 20] : [20, 0] }),
    draw(st, cmd, sn, p) {
      const pt = this.ports(p), on = (st.fin || []).length > 0;
      let s = tube([pt.a, [20, 20], [20, 30]], on);
      if (on) s += stream([pt.a, [20, 20], [20, 30]]) + Pth('M20 32 V48', WATER, 3, 'none', ' stroke-dasharray="3 5" stroke-dashoffset="' + (-time * 30 % 8).toFixed(1) + '"');
      s += Pth('M2 46 l4 14 h28 l4 -14 z', '#475569', 1.5, on ? '#bfdbfe' : '#e2e8f0');
      for (let i = 0; i < 4; i++) s += Pth('M' + (9 + i * 7) + ' 50 v6', '#475569', 1);
      return s + T(20, 74, 'évacuation', 9, '#475569', 'middle') + freeDot(st, pt);
    },
  };
  // ------------------------------------------------------------------ solveur
  function hydroMap() {
    const ds = devices().filter((d) => D[d.type] && D[d.type].hyd), map = {};
    ds.forEach((d) => { const pts = D[d.type].ports(d.p); Object.keys(pts).forEach((n) => { const k = (d.x + pts[n][0]) + ',' + (d.y + pts[n][1]); (map[k] = map[k] || []).push([d, n]); }); });
    ds.forEach((d) => { const pts = D[d.type].ports(d.p), st = stOf(d); st.free = Object.keys(pts).filter((n) => (map[(d.x + pts[n][0]) + ',' + (d.y + pts[n][1])] || []).length < 2); });
    return { ds, map };
  }
  function hydro(dt, sim) {
    const { ds, map } = hydroMap();
    if (!ds.length) return;
    const cmds = {};
    ds.forEach((d) => { const st = stOf(d); st.fl = []; st.fin = []; if (D[d.type].hyd === 'pump' || D[d.type].hyd === 'tank') st.warn = ''; cmds[d.id] = cmdOf(d, sim); });
    const nb = (d, n) => { const q = D[d.type].ports(d.p)[n]; return (map[(d.x + q[0]) + ',' + (d.y + q[1])] || []).filter(([e]) => e !== d); };
    // parcours en largeur depuis le piquage (d0, n0) ; renvoie les extrémités atteintes et le chemin
    function explore(d0, n0) {
      const seen = new Set(), hits = [], queue = [];
      nb(d0, n0).forEach(([e, m]) => queue.push({ e, m, path: [], c: 1 }));
      while (queue.length) {
        const { e, m, path, c } = queue.shift(), key = e.id + ':' + m;
        if (seen.has(key)) continue; seen.add(key);
        const def = D[e.type];
        if (def.hyd === 'pipe' || def.hyd === 'valve') {
          const ce = def.hyd === 'valve' ? def.cond(stOf(e), cmds[e.id]) : 1;
          if (ce <= 0) continue;
          Object.keys(def.ports(e.p)).forEach((q) => { if (q === m) return; seen.add(e.id + ':' + q); nb(e, q).forEach(([f, r]) => queue.push({ e: f, m: r, path: path.concat([[e, m, q]]), c: Math.min(c, ce) })); });
        } else hits.push({ e, m, path, c });
      }
      return hits;
    }
    const mark = (path) => path.forEach(([e, a, b]) => stOf(e).fl.push([a, b]));
    const markRev = (path) => path.slice().reverse().forEach(([e, a, b]) => stOf(e).fl.push([b, a]));
    const full = (e) => D[e.type].hyd === 'tank' && (stOf(e).lv || 0) >= 0.999;
    const vol = (e, L) => { const st = stOf(e); st.lv = clamp((st.lv || 0) + L / Math.max(1, +e.p.V || 100), 0, 1); };
    const surf = (e) => e.y + 6 + (TANK_H - 6) * (1 - (stOf(e).lv || 0));
    const busy = new Set();
    // 1. pompes
    ds.filter((d) => D[d.type].hyd === 'pump').forEach((pmp) => {
      const st = stOf(pmp);
      if (!cmds[pmp.id].m) return;
      busy.add(pmp.id);
      const sup = explore(pmp, 'in').filter((h) => (D[h.e.type].hyd === 'source') || (D[h.e.type].hyd === 'tank' && D.reservoir.low[h.m] && (stOf(h.e).lv || 0) > 0.002));
      const dst = explore(pmp, 'out').filter((h) => ['source', 'sink'].includes(D[h.e.type].hyd) || (D[h.e.type].hyd === 'tank' && !full(h.e)));
      if (!sup.length) { st.warn = 'pompe à sec : rien à aspirer'; return; }
      if (!dst.length) { st.warn = 'refoulement fermé ou réservoir plein'; return; }
      const cIn = Math.max(...sup.map((h) => h.c)), cOut = Math.max(...dst.map((h) => h.c)), L = (+pmp.p.Q || 2) * Math.min(cIn, cOut) * dt / 1000;
      sup.forEach((h) => { markRev(h.path); if (D[h.e.type].hyd === 'tank') vol(h.e, -L / sup.length); });
      dst.forEach((h) => { mark(h.path); stOf(h.e).fin.push(h.m); if (D[h.e.type].hyd === 'tank') vol(h.e, L / dst.length); });
      st.fl.push(['in', 'out']);
    });
    // 2. écoulement par gravité depuis les réservoirs
    ds.filter((d) => D[d.type].hyd === 'tank').forEach((tk) => {
      Object.keys(D.reservoir.low).forEach((n) => {
        if ((stOf(tk).lv || 0) <= 0.001 || (stOf(tk).free || []).includes(n)) return;
        const pY = tk.y + D.reservoir.ports()[n][1];
        explore(tk, n).forEach((h) => {
          const k = D[h.e.type].hyd;
          let ok = k === 'sink' || k === 'source';
          if (k === 'tank' && h.e !== tk && !full(h.e)) ok = surf(h.e) > Math.min(surf(tk), pY) + 2;
          if (!ok) return;
          const L = Math.min(1.5 * h.c * dt / 1000, (stOf(tk).lv || 0) * (+tk.p.V || 100));
          vol(tk, -L); if (k === 'tank') vol(h.e, L);
          mark(h.path); stOf(h.e).fin.push(h.m);
        });
      });
      const st = stOf(tk);
      if ((st.fin || []).length && full(tk)) st.warn = 'réservoir plein : débordement !';
    });
  }

  // ------------------------------------------------------------------ éléments séparés pour composer sa propre partie opérative
  // chariot sur rail (pont roulant) : 2 à 5 postes, palan facultatif (actif si montée / descente affectées)
  D.pont = {
    label: 'Chariot sur rail / pont roulant (2 à 5 postes)', cat: 'Éléments séparés', w: 560, h: 400,
    hOf: (d) => (d.bind.mt || d.bind.ds ? 400 : 210),
    outs: [{ k: 'd', l: 'Déplacement à droite', d: 'KM1' }, { k: 'g', l: 'Déplacement à gauche', d: 'KM2' }, { k: 'mt', l: 'Montée du palan (facultatif)', d: '' }, { k: 'ds', l: 'Descente du palan (facultatif)', d: '' }],
    ins: [{ k: 'p1', l: 'Capteur poste 1 (à gauche)', d: 'p1', comp: 'fc_no' }, { k: 'p2', l: 'Capteur poste 2', d: 'p2', comp: 'fc_no' }, { k: 'p3', l: 'Capteur poste 3', d: 'p3', comp: 'fc_no' }, { k: 'p4', l: 'Capteur poste 4', d: '', comp: 'fc_no' }, { k: 'p5', l: 'Capteur poste 5', d: '', comp: 'fc_no' },
      { k: 'h', l: 'Fin de course palan haut', d: '', comp: 'fc_no' }, { k: 'bs', l: 'Fin de course palan bas', d: '', comp: 'fc_no' }],
    params: [{ k: 'n', l: 'Nombre de postes', d: '3', opts: [2, 3, 4, 5].map(String) }, { k: 'Th', l: 'Durée du trajet complet (s)', d: 5 }, { k: 'Tv', l: 'Durée montée / descente (s)', d: 2 },
      { k: 'x0', l: 'Poste de départ', d: '1', opts: ['1', '2', '3', '4', '5'] }, { k: 'z0', l: 'Charge au départ', d: 'haut', opts: ['haut', 'bas'], names: { haut: 'en haut', bas: 'en bas' } }, { k: 'txt', l: 'Charge', d: 'panier' },
      { k: 'n1', l: 'Nom du poste 1', d: '' }, { k: 'n2', l: 'Nom du poste 2', d: '' }, { k: 'n3', l: 'Nom du poste 3', d: '' }, { k: 'n4', l: 'Nom du poste 4', d: '' }, { k: 'n5', l: 'Nom du poste 5', d: '' }],
    rem: ['p1', 'p2', 'p3', 'p4', 'p5'],
    init: (st, p) => { const n = +p.n || 3; st.x = clamp(((+p.x0 || 1) - 1) / (n - 1), 0, 1); st.z = p.z0 === 'bas' ? 1 : 0; },
    step(st, cmd, dt, p) {
      const h = cmd.d && !cmd.g ? 1 : cmd.g && !cmd.d ? -1 : 0, v = cmd.ds && !cmd.mt ? 1 : cmd.mt && !cmd.ds ? -1 : 0;
      st.warn = cmd.d && cmd.g ? 'droite et gauche en même temps !' : cmd.mt && cmd.ds ? 'montée et descente en même temps !' : '';
      turn(st, 'm1', h, dt); turn(st, 'm2', -v, dt);
      if (h && (st.z || 0) > 0.6) st.warn = 'charge en bas : remontez-la avant de déplacer le chariot !';
      else st.x = clamp((st.x || 0) + h * dt / (Math.max(0.5, +p.Th) * 1000), 0, 1);
      st.z = clamp((st.z || 0) + v * dt / (Math.max(0.3, +p.Tv) * 1000), 0, 1);
    },
    sense(st, p) {
      const n = +p.n || 3, x = st.x || 0, r = { h: (st.z || 0) <= 0.01, bs: (st.z || 0) >= 0.99 };
      for (let k = 1; k <= 5; k++) r['p' + k] = k <= n && Math.abs(x - (k - 1) / (n - 1)) <= 0.012;
      return r;
    },
    draw(st, cmd, sn, p, b) {
      const n = +p.n || 3, x = st.x || 0, z = st.z || 0, X = 60 + x * 440, palan = !!(b.mt || b.ds), Y = 96 + z * 150, PY = palan ? 290 : 110;
      let s = R(0, 36, 560, 8, '#f59e0b', '#92400e') + Pth('M0 30 H560', '#94a3b8', 1, 'none', ' stroke-dasharray="4 4"');
      for (let k = 1; k <= n; k++) {
        const cx = 60 + (k - 1) / (n - 1) * 440, key = 'p' + k;
        if (!absent(p, key)) s += R(cx - 7, 12, 14, 18, '#111', null, 2) + led(cx, 6, sn[key], 4) + T(cx, -2, b[key] || ('poste ' + k), 11, sn[key] ? '#15803d' : (b[key] ? '#2563eb' : '#94a3b8'), 'middle', true);
        s += R(cx - 45, PY, 90, 10, '#e5e7eb', '#6b7280', 2) + T(cx, PY + 24, p['n' + k] || ('poste ' + k), 10, '#475569', 'middle');
      }
      s += R(X - 34, 44, 68, 34, '#64748b', '#1f2937', 4) + T(X, 66, 'chariot', 9, '#fff', 'middle');
      [X - 18, X + 18].forEach((wx) => { s += '<g transform="rotate(' + ((st.m1 || 0) % 360).toFixed(1) + ' ' + wx + ' 42)">' + C(wx, 42, 7, '#1f2937') + Pth('M' + (wx - 6) + ' 42 H' + (wx + 6), '#9ca3af', 1.5) + '</g>'; });
      if (palan) {
        s += Pth('M' + (X - 14) + ' 78 V' + Y + ' M' + (X + 14) + ' 78 V' + Y, '#111', 1.3) + R(X - 30, Y, 60, 40, '#cbd5e1', '#1f2937', 2, ' stroke-width="1.5"') + T(X, Y + 25, p.txt || '', 10, '#1f2937', 'middle');
        if (b.h || b.bs) s += led(X + 44, 54, sn.h, 4) + led(X + 44, 68, sn.bs, 4) + T(X + 52, 58, b.h || '', 10, sn.h ? '#15803d' : '#2563eb', null, true) + T(X + 52, 72, b.bs || '', 10, sn.bs ? '#15803d' : '#2563eb', null, true);
      }
      const arrow = (cmd.d && !cmd.g ? '→' : cmd.g && !cmd.d ? '←' : '') + (cmd.mt && !cmd.ds ? ' ↑' : cmd.ds && !cmd.mt ? ' ↓' : '');
      if (arrow) s += T(X, 92, arrow, 14, '#15803d', 'middle', true);
      if (st.warn) s += warnT(130, PY - 40, st.warn);
      s += motW(0, PY + 50, st.m1, 'M1', [{ t: '→', n: b.d, on: cmd.d }, { t: '←', n: b.g, on: cmd.g }], 'Translation');
      if (palan) s += motW(280, PY + 50, st.m2, 'M2', [{ t: '↑', n: b.mt, on: cmd.mt }, { t: '↓', n: b.ds, on: cmd.ds }], 'Palan');
      return s;
    },
  };
  // wagonnet de mine sur rail au sol : 2 à 5 postes, basculement pour vider (facultatif), capteurs plein / vide / repos
  const MATCOL = { sable: '#e8c27a', gravier: '#9ca3af', ciment: '#cbd5e1', grain: '#facc15', charbon: '#27272a', minerai: '#b45309' };
  const wagX = (st) => 60 + (st.x || 0) * 480;
  D.wagonnet = {
    label: 'Wagonnet sur rail au sol (2 à 5 postes)', cat: 'Éléments séparés', w: 600, h: 300,
    outs: [{ k: 'd', l: 'Déplacement à droite', d: 'KM1' }, { k: 'g', l: 'Déplacement à gauche', d: 'KM2' }, { k: 'vid', l: 'Basculement pour vider (facultatif)', d: '' }],
    ins: [{ k: 'p1', l: 'Capteur poste 1 (à gauche)', d: 'p1', comp: 'fc_no' }, { k: 'p2', l: 'Capteur poste 2', d: 'p2', comp: 'fc_no' }, { k: 'p3', l: 'Capteur poste 3', d: 'p3', comp: 'fc_no' }, { k: 'p4', l: 'Capteur poste 4', d: '', comp: 'fc_no' }, { k: 'p5', l: 'Capteur poste 5', d: '', comp: 'fc_no' },
      { k: 'plein', l: 'Wagonnet plein (facultatif)', d: '', comp: 'cap' }, { k: 'vide', l: 'Wagonnet vide (facultatif)', d: '', comp: 'cap' }, { k: 'rp', l: 'Benne en position de transport (facultatif)', d: '', comp: 'fc_no' }],
    params: [{ k: 'n', l: 'Nombre de postes', d: '3', opts: [2, 3, 4, 5].map(String) }, { k: 'Th', l: 'Durée du trajet complet (s)', d: 8 }, { k: 'x0', l: 'Poste de départ', d: '1', opts: ['1', '2', '3', '4', '5'] },
      { k: 'cote', l: 'Côté du déchargement de la benne', d: 'droite', opts: ['droite', 'gauche'] }, { k: 'pv', l: 'Poste de déchargement', d: 'dernier', opts: ['dernier', '1', '2', '3', '4', '5'] },
      { k: 'n1', l: 'Nom du poste 1', d: '' }, { k: 'n2', l: 'Nom du poste 2', d: '' }, { k: 'n3', l: 'Nom du poste 3', d: '' }, { k: 'n4', l: 'Nom du poste 4', d: '' }, { k: 'n5', l: 'Nom du poste 5', d: '' }],
    rem: ['p1', 'p2', 'p3', 'p4', 'p5'],
    init: (st, p) => { const n = +p.n || 3; st.x = clamp(((+p.x0 || 1) - 1) / (n - 1), 0, 1); st.load = 0; st.tilt = 0; },
    press: (st, x, y, down) => { if (down && y > 80 && y < 150 && Math.abs(x - wagX(st)) < 45) st.load = 0; }, // clic sur la benne : on la vide à la main
    step(st, cmd, dt, p) {
      const n = +p.n || 3, h = cmd.d && !cmd.g ? 1 : cmd.g && !cmd.d ? -1 : 0;
      st.warn = cmd.d && cmd.g ? 'droite et gauche en même temps !' : '';
      turn(st, 'm1', h, dt);
      if (h && (st.tilt || 0) > 0.05) st.warn = 'benne basculée : redressez-la avant de rouler !';
      else st.x = clamp((st.x || 0) + h * dt / (Math.max(0.5, +p.Th) * 1000), 0, 1);
      st.tilt = clamp((st.tilt || 0) + (cmd.vid ? 1 : -1) * dt / 1200, 0, 1);
      if (st.tilt > 0.6 && (st.load || 0) > 0) {
        const before = st.load; st.load = Math.max(0, st.load - dt / 1500); st.dumped = (st.dumped || 0) + before - st.load;
        const pv = p.pv && p.pv !== 'dernier' ? clamp(+p.pv, 1, n) : n;
        if (Math.abs((st.x || 0) - (pv - 1) / (n - 1)) > 0.02) st.warn = 'vidage hors du poste de déchargement (poste ' + pv + ') !';
      }
      if ((st.load || 0) >= 1 && st.over) st.warn = 'wagonnet plein : ça déborde !';
      st.over = false;
    },
    sense(st, p) {
      const n = +p.n || 3, x = st.x || 0, r = { plein: (st.load || 0) >= 0.97, vide: (st.load || 0) <= 0.02, rp: (st.tilt || 0) <= 0.02 };
      for (let k = 1; k <= 5; k++) r['p' + k] = k <= n && Math.abs(x - (k - 1) / (n - 1)) <= 0.012;
      return r;
    },
    draw(st, cmd, sn, p, b) {
      const n = +p.n || 3, X = wagX(st), ld = st.load || 0, tl = (st.tilt || 0) * 38;
      let s = '';
      // rail au sol : traverses et deux files de rails
      for (let xx = 6; xx < 600; xx += 22) s += R(xx, 150, 12, 9, '#78350f', '#451a03', 1);
      s += R(0, 146, 600, 4, '#6b7280', '#374151') + Pth('M0 157 H600', '#9ca3af', 1);
      for (let k = 1; k <= n; k++) {
        const cx = 60 + (k - 1) / (n - 1) * 480, key = 'p' + k, nm = p['n' + k] || ('poste ' + k);
        if (!absent(p, key)) s += R(cx - 6, 163, 12, 12, '#111', null, 2) + led(cx, 184, sn[key], 4) + T(cx, 202, b[key] || '', 11, sn[key] ? '#15803d' : '#2563eb', 'middle', true);
        s += T(cx, 216, nm, 10, '#475569', 'middle');
      }
      // benne (basculement du côté choisi) et chargement
      let body = Pth('M' + (X - 42) + ' 96 L' + (X + 42) + ' 96 L' + (X + 34) + ' 136 L' + (X - 34) + ' 136 Z', '#1c1917', 1.5, '#78716c');
      if (ld > 0.005) { const top = 134 - ld * 36, half = 34 + (136 - top) / 40 * 8; body += Pth('M' + (X - half) + ' ' + top.toFixed(1) + ' L' + (X + half) + ' ' + top.toFixed(1) + ' L' + (X + 34) + ' 134 L' + (X - 34) + ' 134 Z', 'none', 0, st.col || MATCOL.minerai) + Pth('M' + (X - half) + ' ' + top.toFixed(1) + ' Q' + X + ' ' + (top - 8 * Math.min(1, ld * 3)).toFixed(1) + ' ' + (X + half) + ' ' + top.toFixed(1), 'none', 0, st.col || MATCOL.minerai); }
      body += Pth('M' + (X - 42) + ' 96 L' + (X + 42) + ' 96', '#1c1917', 3);
      const sd = p.cote === 'gauche' ? -1 : 1;
      s += '<g transform="rotate(' + (sd * tl).toFixed(1) + ' ' + (X + sd * 34) + ' 136)">' + body + '</g>';
      if (tl > 20 && ld > 0) for (let i = 0; i < 5; i++) { const yy = 120 + ((time * 60 + i * 9) % 40); s += C(X + sd * (48 + (i % 2) * 5), yy, 2.5, st.col || MATCOL.minerai); }
      s += R(X - 36, 136, 72, 6, '#44403c', null, 1);
      [X - 22, X + 22].forEach((wx) => { s += '<g transform="rotate(' + ((st.m1 || 0) % 360).toFixed(1) + ' ' + wx + ' 143)">' + C(wx, 143, 7, '#1f2937') + Pth('M' + (wx - 6) + ' 143 H' + (wx + 6), '#9ca3af', 1.5) + '</g>'; });
      if (b.plein || b.vide || b.rp) {
        let yy = 92; [['plein', b.plein], ['vide', b.vide], ['rp', b.rp]].forEach(([k, nm]) => { if (!nm) return; s += led(X - sd * 52, yy - 4, sn[k], 3.5) + T(X - sd * 58, yy, nm, 10, sn[k] ? '#15803d' : '#2563eb', sd > 0 ? 'end' : 'start', true); yy -= 13; });
      }
      const arrow = cmd.d && !cmd.g ? '→' : cmd.g && !cmd.d ? '←' : '';
      if (arrow) s += T(X, 88, arrow, 14, '#15803d', 'middle', true);
      if (st.warn) s += warnT(150, 70, st.warn);
      s += motW(0, 242, st.m1, 'M1', [{ t: '→', n: b.d, on: cmd.d }, { t: '←', n: b.g, on: cmd.g }].concat(b.vid ? [{ t: '⤴ benne', n: b.vid, on: cmd.vid }] : []), 'Translation du wagonnet');
      return s;
    },
  };
  // trémie à ouverture motorisée : trappe (électrovanne) ou vis sans fin ; la matière tombe dans le wagonnet placé dessous
  D.tremie = {
    label: 'Trémie à ouverture motorisée', cat: 'Éléments séparés', w: 110, h: 168,
    outs: [{ k: 'o', l: 'Ouverture (électrovanne) ou moteur de la vis', d: 'EV1' }],
    ins: [{ k: 'nb', l: 'Niveau bas de la trémie (facultatif)', d: '', comp: 'cap' }],
    params: [{ k: 'cmd', l: 'Ouverture', d: 'vanne', opts: ['vanne', 'vis'], names: { vanne: 'trappe à électrovanne', vis: 'vis sans fin motorisée' } },
      { k: 'mat', l: 'Contenu', d: 'sable', opts: Object.keys(MATCOL) }, { k: 'Q', l: 'Débit (part du wagonnet par seconde)', d: 0.08 }, { k: 'txt', l: 'Nom', d: 'Trémie' }],
    init: (st) => { st.lv = 1; },
    press: (st, x, y, down) => { if (down && y < 80) st.lv = 1; }, // clic sur la trémie : on la remplit
    step(st, cmd, dt, p) {
      st.flow = !!cmd.o && (st.lv || 0) > 0;
      if (st.flow) st.lv = Math.max(0, (st.lv || 0) - (+p.Q || 0.08) * dt / 1000 / 4);
      if (p.cmd === 'vis') turn(st, 'a', cmd.o ? 1 : 0, dt, 0.8);
      st.warn = cmd.o && (st.lv || 0) <= 0 ? 'trémie vide : cliquez dessus pour la remplir' : (st.spillNow ? 'pas de wagonnet dessous : matière versée par terre !' : '');
    },
    sense: (st) => ({ nb: (st.lv || 0) < 0.15 }),
    draw(st, cmd, sn, p, b) {
      const col = MATCOL[p.mat] || MATCOL.sable, lv = st.lv == null ? 1 : st.lv;
      let s = T(55, -6, (p.txt || '') + ' · ' + p.mat, 11, '#334155', 'middle', true);
      // matière : remplit la trémie depuis le bas (cône puis partie droite)
      const top = 104 - lv * 100;
      s += '<clipPath id="tc' + (st.cid = st.cid || Math.random().toString(36).slice(2, 7)) + '"><path d="M4 2 H106 V58 L64 102 H46 L4 58 Z"/></clipPath>';
      s += R(0, top, 110, 110 - top, col, null, 0, ' clip-path="url(#tc' + st.cid + ')"');
      s += Pth('M4 2 H106 V58 L64 102 H46 L4 58 Z', '#334155', 2) + R(46, 102, 18, 14, '#94a3b8', '#334155');
      if (p.cmd === 'vis') {
        // vis sans fin sous la trémie, moteur à droite ; sortie à gauche (x = 55)
        s += R(44, 116, 52, 14, '#e5e7eb', '#334155', 3);
        for (let i = 0; i < 6; i++) { const xx = 48 + ((i * 8 + (st.a || 0) / 8) % 46); s += Pth('M' + xx.toFixed(1) + ' 117 l4 12', '#64748b', 1.5); }
        s += R(96, 113, 14, 20, cmd.o ? '#3b82f6' : '#1e3a8a', '#111', 2) + T(103, 127, 'M', 9, '#fff', 'middle', true);
      } else {
        // trappe : fermée (horizontale) ou ouverte (pivotée)
        s += '<g transform="rotate(' + (cmd.o ? 70 : 0) + ' 46 120)">' + R(44, 118, 22, 4, cmd.o ? '#16a34a' : '#475569', '#111', 1) + '</g>' + R(68, 118, 16, 10, '#e5e7eb', '#334155', 2) + T(76, 126, 'EV', 7, '#334155', 'middle', true);
      }
      if (st.flow) { const y1 = st.fallTo != null ? st.fallTo : 300; s += '<path d="M55 124 V' + y1.toFixed(1) + '" stroke="' + col + '" stroke-width="7" stroke-dasharray="5 4" stroke-dashoffset="' + (-time * 60).toFixed(1) + '"/>'; }
      if ((st.spill || 0) > 0.01) { const r = Math.min(40, 8 + st.spill * 60), y0 = st.groundY != null ? st.groundY : 300; s += Pth('M' + (55 - r) + ' ' + y0 + ' Q55 ' + (y0 - r * 0.7).toFixed(1) + ' ' + (55 + r) + ' ' + y0 + ' Z', 'none', 0, col); }
      if (b.nb) s += led(-2, 70, sn.nb, 3.5) + T(-8, 74, b.nb, 10, sn.nb ? '#15803d' : '#2563eb', 'end', true);
      s += chips(4, 136, [{ t: p.cmd === 'vis' ? '⟳ vis' : '⊗ trappe', n: b.o, on: cmd.o }]);
      if (st.warn) s += warnT(-10, -26, st.warn);
      return s;
    },
  };
  // mélange de couleurs (matières versées dans un même récipient)
  const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mixCol = (a, b, wa, wb) => { if (!a) return b; if (!b) return a; const A = hexRgb(a), B = hexRgb(b), t = wb / Math.max(1e-6, wa + wb); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  // camion : benne (matières des trémies) ou citerne (liquide de la cuve chauffante) ; clic = arrive ou repart
  D.camion = {
    label: 'Camion de chargement (benne ou citerne)', cat: 'Éléments séparés', w: 340, h: 170,
    ins: [{ k: 'pl', l: 'Camion plein (facultatif)', d: '', comp: 'cap' }, { k: 'pr', l: 'Camion en place (facultatif)', d: '', comp: 'ind' }],
    params: [{ k: 'type', l: 'Type', d: 'benne', opts: ['benne', 'citerne'] }, { k: 'col', l: 'Couleur de la cabine', d: 'jaune', opts: Object.keys(CARCOL) }, { k: 'cap', l: 'Capacité (en charges de wagonnet)', d: 2 }],
    init: (st) => { st.here = false; st.k = 0; st.load = 0; },
    press(st, x, y, down) { if (!down) return; st.here = !st.here; if (st.here) { st.load = 0; st.col = null; } },
    step: (st, cmd, dt) => goStep(st, dt, 2500),
    sense: (st) => ({ pl: (st.load || 0) >= 0.97, pr: (st.k || 0) >= 0.99 }),
    draw(st, cmd, sn, p, b) {
      const k = st.k || 0, cab = CARCOL[p.col] || CARCOL.jaune, ld = st.load || 0, col = st.col || '#a8a29e';
      if (k <= 0.01) return ghost(20, 30, 300, 110, 'cliquer : le camion arrive') + varLab(20, 162, b.pr, false, 'start');
      let s = '<g transform="translate(' + (-(1 - k) * 160).toFixed(1) + ' 0)"' + (k < 1 ? ' opacity="' + (0.3 + 0.7 * k).toFixed(2) + '"' : '') + '>';
      s += R(16, 118, 300, 10, '#374151', '#111', 2);
      if (p.type === 'citerne') {
        s += '<clipPath id="ci' + (st.cid = st.cid || Math.random().toString(36).slice(2, 7)) + '"><rect x="22" y="44" width="200" height="70" rx="34"/></clipPath>';
        s += R(22, 44, 200, 70, '#e5e7eb', '#475569', 34, ' stroke-width="1.5"');
        if (ld > 0.005) s += R(22, 114 - ld * 70, 200, ld * 70, col, null, 0, ' clip-path="url(#ci' + st.cid + ')" opacity="0.9"');
        s += R(22, 44, 200, 70, 'none', '#475569', 34, ' stroke-width="1.5"') + R(110, 34, 26, 12, '#9ca3af', '#475569', 2);
      } else {
        s += Pth('M20 46 H226 L218 114 H28 Z', '#111', 1.5, '#a16207');
        if (ld > 0.005) { const top = 112 - ld * 64; s += Pth('M' + (28 - (112 - top) * 0.1).toFixed(1) + ' ' + top.toFixed(1) + ' Q123 ' + (top - 10 * Math.min(1, ld * 3)).toFixed(1) + ' ' + (218 + (112 - top) * 0.1).toFixed(1) + ' ' + top.toFixed(1) + ' L218 112 H28 Z', 'none', 0, col); }
        s += Pth('M20 46 H226', '#111', 3);
      }
      s += Pth('M236 118 V60 Q236 50 246 50 H286 L314 82 V118 Z', '#111', 1.5, cab) + Pth('M250 58 H284 L304 82 H250 Z', '#111', 1, '#bae6fd') + R(306, 98, 10, 8, '#fef9c3', '#111', 2);
      [60, 100, 270].forEach((wx) => { s += C(wx, 130, 16, '#111') + C(wx, 130, 7, '#9ca3af') + C(wx, 130, 2, '#111'); });
      s += '</g>';
      if (b.pl) s += led(120, 26, sn.pl, 3.5) + T(128, 30, b.pl, 10, sn.pl ? '#15803d' : '#2563eb', 'start', true);
      if (b.pr) s += led(14, 160, sn.pr, 3.5) + T(22, 164, b.pr, 10, sn.pr ? '#15803d' : '#2563eb', 'start', true);
      if (st.warn) s += warnT(40, 16, st.warn);
      return s;
    },
  };
  // trémie avec malaxeur : reçoit les matières (trémies, wagonnet qui bascule), les mélange, se vide par la trappe du bas
  D.malaxeur = {
    label: 'Trémie avec malaxeur', cat: 'Éléments séparés', w: 170, h: 250,
    outs: [{ k: 'm', l: 'Moteur du malaxeur', d: 'KM1' }, { k: 'vid', l: 'Trappe de vidange', d: 'EV1' }],
    ins: [{ k: 'pl', l: 'Niveau haut (facultatif)', d: '', comp: 'cap' }, { k: 'vi', l: 'Malaxeur vide (facultatif)', d: '', comp: 'cap' }, { k: 'ho', l: 'Mélange homogène (facultatif)', d: '', comp: 'cap' }],
    params: [{ k: 'txt', l: 'Nom', d: 'Malaxeur' }, { k: 'tm', l: 'Durée de malaxage pour un mélange homogène (s)', d: 6 }, { k: 'Q', l: 'Débit de vidange (part par seconde)', d: 0.15 }],
    init: (st) => { st.lv = 0; st.layers = []; st.mixT = 0; },
    press: (st, x, y, down) => { if (down && y < 60) { st.lv = 0; st.layers = []; st.mixT = 0; } },
    step(st, cmd, dt, p) {
      turn(st, 'a', cmd.m ? 1 : 0, dt, 0.4);
      if (cmd.m && (st.lv || 0) > 0.02) st.mixT = (st.mixT || 0) + dt;
      st.flow = !!cmd.vid && (st.lv || 0) > 0;
      st.out = 0;
      if (st.flow) { const q = Math.min(st.lv, (+p.Q || 0.15) * dt / 1000); st.lv -= q; st.out = q; if (st.lv <= 0.001) { st.lv = 0; st.layers = []; st.mixT = 0; } }
      st.warn = (st.lv || 0) >= 1 && st.over ? 'malaxeur plein : ça déborde !' : st.spillNow ? 'rien sous la trappe : mélange versé par terre !' : '';
      st.over = false;
    },
    sense: (st, p) => ({ pl: (st.lv || 0) >= 0.95, vi: (st.lv || 0) <= 0.02, ho: (st.lv || 0) > 0.02 && (st.mixT || 0) >= (+p.tm || 6) * 1000 }),
    draw(st, cmd, sn, p, b) {
      const lv = st.lv || 0, homo = (st.mixT || 0) >= (+p.tm || 6) * 1000, cid = st.cid = st.cid || Math.random().toString(36).slice(2, 7);
      let s = T(85, 10, p.txt || '', 11, '#334155', 'middle', true) + R(60, 16, 50, 26, cmd.m ? '#3b82f6' : '#1e3a8a', '#111', 4) + T(85, 34, 'M', 12, '#fff', 'middle', true);
      s += '<clipPath id="mx' + cid + '"><path d="M20 48 H150 V130 L102 182 H68 L20 130 Z"/></clipPath>';
      if (lv > 0.005) {
        const top = 182 - lv * 134;
        if (homo || !st.layers || st.layers.length < 2) s += R(0, top, 170, 182 - top, st.mix || '#a8a29e', null, 0, ' clip-path="url(#mx' + cid + ')"');
        else { let y = 182, tot = st.layers.reduce((a, l) => a + l.q, 0) || 1; st.layers.forEach((l) => { const h = (182 - top) * l.q / tot; s += R(0, y - h, 170, h + 0.5, l.col, null, 0, ' clip-path="url(#mx' + cid + ')"'); y -= h; }); }
      }
      s += Pth('M20 48 H150 V130 L102 182 H68 L20 130 Z', '#334155', 2) + Pth('M85 42 V170', '#475569', 4);
      s += '<g transform="translate(85 110) scale(' + Math.cos((st.a || 0) * Math.PI / 180).toFixed(3) + ' 1) translate(-85 -110)">' + Pth('M50 90 L120 80 M48 125 L122 135 M60 155 L110 160', '#475569', 4, 'none', ' stroke-linecap="round"') + '</g>';
      s += R(68, 182, 34, 12, '#94a3b8', '#334155') + '<g transform="rotate(' + (cmd.vid ? 70 : 0) + ' 68 198)">' + R(66, 196, 38, 4, cmd.vid ? '#16a34a' : '#475569', '#111', 1) + '</g>';
      if (st.flow) { const y1 = st.fallTo != null ? st.fallTo : 330; s += '<path d="M85 200 V' + y1.toFixed(1) + '" stroke="' + (st.mix || '#a8a29e') + '" stroke-width="8" stroke-dasharray="5 4" stroke-dashoffset="' + (-time * 60).toFixed(1) + '"/>'; }
      if ((st.spill || 0) > 0.01) { const r = Math.min(40, 8 + st.spill * 60), y0 = st.groundY != null ? st.groundY : 330; s += Pth('M' + (85 - r) + ' ' + y0 + ' Q85 ' + (y0 - r * 0.7).toFixed(1) + ' ' + (85 + r) + ' ' + y0 + ' Z', 'none', 0, st.mix || '#a8a29e'); }
      let yy = 70; [['pl', b.pl], ['ho', b.ho], ['vi', b.vi]].forEach(([k, nm]) => { if (!nm) return; s += led(158, yy - 4, sn[k], 3.5) + T(166, yy, nm, 10, sn[k] ? '#15803d' : '#2563eb', 'start', true); yy += 16; });
      s += chips(0, 214, [{ t: '⟳', n: b.m, on: cmd.m }, { t: '⊗ trappe', n: b.vid, on: cmd.vid }]);
      if (st.warn) s += warnT(-10, -10, st.warn);
      return s;
    },
  };
  // cuve chauffante : remplissage, résistance, agitateur, vidange ; thermostat et niveaux
  D.cuvechauf = {
    label: 'Cuve chauffante', cat: 'Éléments séparés', w: 200, h: 260,
    outs: [{ k: 'ch', l: 'Résistance de chauffe', d: 'KM1' }, { k: 'ev', l: 'Électrovanne de remplissage (facultatif)', d: 'EV1' }, { k: 'vid', l: 'Électrovanne de vidange (facultatif)', d: 'EV2' }, { k: 'ag', l: 'Agitateur (facultatif)', d: '' }],
    ins: [{ k: 'th', l: 'Température atteinte (thermostat)', d: 'th', comp: 'thermostat' }, { k: 'nh', l: 'Niveau haut', d: 'nh', comp: 'flotteur' }, { k: 'nb', l: 'Niveau bas (liquide présent)', d: 'nb', comp: 'flotteur' }],
    params: [{ k: 'txt', l: 'Nom', d: 'Cuve chauffante' }, { k: 'Tc', l: 'Consigne (°C)', d: 60 }, { k: 'v', l: 'Montée en température, cuve pleine (°C/s)', d: 2 }, { k: 'Qf', l: 'Débit de remplissage (part par seconde)', d: 0.1 }, { k: 'Q', l: 'Débit de vidange (part par seconde)', d: 0.12 }, { k: 'l0', l: 'Niveau de départ (0 à 1)', d: 0 }],
    init: (st, p) => { st.lv = clamp(+p.l0 || 0, 0, 1); st.T = 20; },
    press: (st, x, y, down) => { if (down && y > 40 && y < 210) st.lv = Math.min(1, (st.lv || 0) + 0.25); },
    step(st, cmd, dt, p) {
      const lv = st.lv || 0, T0 = st.T == null ? 20 : st.T;
      if (cmd.ev) { st.lv = Math.min(1, lv + (+p.Qf || 0.1) * dt / 1000); if (lv >= 1) st.over = true; st.T = T0 + (20 - T0) * Math.min(1, (+p.Qf || 0.1) * dt / 1000 / Math.max(0.05, lv)); }
      st.flow = !!cmd.vid && (st.lv || 0) > 0; st.out = 0;
      if (st.flow) { const q = Math.min(st.lv, (+p.Q || 0.12) * dt / 1000); st.lv -= q; st.out = q; }
      const heat = cmd.ch && (st.lv || 0) > 0.05 ? (+p.v || 2) / (0.3 + st.lv) * 1.3 : 0;
      st.T = clamp((st.T == null ? 20 : st.T) + (heat - ((st.T || 20) - 20) * 0.004) * dt / 1000, 5, 100);
      turn(st, 'a', cmd.ag ? 1 : 0, dt, 0.6);
      st.warn = cmd.ch && (st.lv || 0) <= 0.05 ? 'résistance à sec : la cuve est vide !' : st.over ? 'cuve pleine : ça déborde !' : st.spillNow ? 'rien sous la vidange : liquide perdu !' : (st.T || 0) >= 99 ? 'ébullition !' : '';
      st.over = false;
    },
    sense: (st, p) => ({ th: (st.T || 20) >= (+p.Tc || 60), nh: (st.lv || 0) >= 0.9, nb: (st.lv || 0) >= 0.1 }),
    draw(st, cmd, sn, p, b) {
      const lv = st.lv || 0, T0 = st.T || 20, k = clamp((T0 - 15) / 70, 0, 1), col = 'rgb(' + Math.round(59 + k * 180) + ',' + Math.round(130 - k * 62) + ',' + Math.round(246 - k * 178) + ')';
      let s = T(100, 10, p.txt || '', 11, '#334155', 'middle', true);
      s += Pth('M14 26 H70 V40', '#64748b', 5) + R(30, 18, 14, 14, cmd.ev ? '#16a34a' : '#94a3b8', '#111', 2) + T(37, 29, 'EV', 6, '#fff', 'middle', true);
      if (cmd.ev) s += '<path d="M70 40 V' + (204 - lv * 160).toFixed(1) + '" stroke="#3b82f6" stroke-width="4" stroke-dasharray="4 3" stroke-dashoffset="' + (-time * 50).toFixed(1) + '"/>';
      s += R(40, 40, 120, 166, '#f1f5f9', '#334155', 8, ' stroke-width="2"');
      if (lv > 0.005) s += R(42, 204 - lv * 160, 116, lv * 160, col, null, 6, ' opacity="0.85"');
      let z = 'M56 196'; for (let i = 0; i < 8; i++) z += ' l5 -8 l5 8'; s += Pth(z, cmd.ch ? '#ef4444' : '#57534e', 2.5);
      if (b.ag) { s += Pth('M100 30 V170', '#475569', 3) + R(90, 22, 20, 14, cmd.ag ? '#3b82f6' : '#1e3a8a', '#111', 2); s += '<g transform="translate(100 168) scale(' + Math.cos((st.a || 0) * Math.PI / 180).toFixed(3) + ' 1) translate(-100 -168)">' + Pth('M80 168 H120', '#475569', 4) + '</g>'; }
      s += R(160, 52, 34, 16, '#000', '#4b5563', 2) + T(177, 64, Math.round(T0) + '°', 10, cmd.ch ? '#f97316' : '#22c55e', 'middle', true);
      [['nh', 60, b.nh], ['nb', 188, b.nb]].forEach(([kk, y, nm]) => { s += Pth('M160 ' + y + ' h-12', '#334155', 1.5) + C(146, y, 3.5, sn[kk] ? '#22c55e' : '#94a3b8', '#111'); if (nm) s += T(166, y + 18, nm, 10, sn[kk] ? '#15803d' : '#2563eb', 'start', true); });
      s += R(92, 206, 16, 14, '#94a3b8', '#334155') + R(108, 208, 12, 10, cmd.vid ? '#16a34a' : '#94a3b8', '#111', 2);
      if (st.flow) { const y1 = st.fallTo != null ? st.fallTo : 330; s += '<path d="M100 220 V' + y1.toFixed(1) + '" stroke="' + col + '" stroke-width="5" stroke-dasharray="4 3" stroke-dashoffset="' + (-time * 60).toFixed(1) + '"/>'; }
      s += T(4, 92, (b.th || '') + (b.th ? ' ' : '') + '≥ ' + (+p.Tc || 60) + '°C', 10, sn.th ? '#15803d' : '#2563eb', 'start', true) + led(10, 100, sn.th, 3.5);
      s += chips(0, 232, [{ t: '♨', n: b.ch, on: cmd.ch }].concat(b.ev ? [{ t: '⇣ rempl.', n: b.ev, on: cmd.ev }] : [], b.vid ? [{ t: '⇣ vid.', n: b.vid, on: cmd.vid }] : [], b.ag ? [{ t: '⟳', n: b.ag, on: cmd.ag }] : []));
      if (st.warn) s += warnT(-6, 4, st.warn);
      return s;
    },
  };
  // récipients qui reçoivent ce qui tombe : wagonnet (benne droite), camion (benne : matières ; citerne : liquides), malaxeur
  function receivers() {
    const r = [];
    devices().forEach((d) => {
      const st = stOf(d);
      if (d.type === 'wagonnet' && (st.tilt || 0) < 0.05) { const X = d.x + wagX(st); r.push({ st, x1: X - 36, x2: X + 36, y: d.y + 96, depth: 36, solid: true, cap: 1 }); }
      if (d.type === 'camion' && (st.k || 0) >= 0.99) r.push(d.p.type === 'citerne' ? { st, x1: d.x + 110, x2: d.x + 136, y: d.y + 34, depth: 0, liquid: true, cap: Math.max(0.5, +d.p.cap || 2) } : { st, x1: d.x + 24, x2: d.x + 222, y: d.y + 46, depth: 64, solid: true, cap: Math.max(0.5, +d.p.cap || 2) });
      if (d.type === 'malaxeur') r.push({ st, x1: d.x + 22, x2: d.x + 148, y: d.y + 48, depth: 134, solid: true, liquid: true, cap: 1, mix: true });
    });
    return r;
  }
  // verse la quantité q (en « charges de wagonnet ») depuis le point (ox, oy) ; renvoie l'ordonnée où le jet s'arrête
  function pour(src, ox, oy, q, col, liquid, rec) {
    const r = rec.filter((x) => ox > x.x1 && ox < x.x2 && x.y > oy && (liquid ? x.liquid : x.solid)).sort((a, b) => a.y - b.y)[0];
    src.spillNow = false;
    if (!r) { if (q > 0) { src.spill = (src.spill || 0) + q; src.spillNow = true; } return null; }
    if (q > 0) {
      const st = r.st, cur = r.mix ? st.lv || 0 : st.load || 0, add = Math.min(q / r.cap, 1 - cur);
      if (r.mix) { st.lv = cur + add; st.layers = st.layers || []; const last = st.layers[st.layers.length - 1]; if (last && last.col === col) last.q += add; else st.layers.push({ col, q: add }); st.mix = mixCol(st.mix, col, cur, add); st.mixT = 0; }
      else { st.load = cur + add; st.col = mixCol(st.col, col, cur, add); }
      if (add < q / r.cap - 1e-9) { st.over = true; src.spill = (src.spill || 0) + (q - add * r.cap); }
    }
    return r.y + r.depth * (1 - (r.mix ? r.st.lv || 0 : r.st.load || 0));
  }
  function bulk(dt) {
    const rec = receivers(), ws = devices().filter((d) => d.type === 'wagonnet');
    devices().forEach((t) => {
      const st = stOf(t);
      if (t.type === 'tremie') {
        const ox = t.x + 55, oy = t.y + 124;
        const ground = ws.find((x) => ox >= x.x && ox <= x.x + 600 && x.y + 146 > oy);
        st.groundY = ground ? ground.y + 146 - t.y : 300;
        st.fallTo = null; if (!st.flow) { st.spillNow = false; return; }
        const y = pour(st, ox, oy, (+t.p.Q || 0.08) * dt / 1000, MATCOL[t.p.mat] || MATCOL.sable, false, rec);
        st.fallTo = y != null ? y - t.y : st.groundY;
      }
      if (t.type === 'malaxeur' || t.type === 'cuvechauf') {
        const ox = t.x + (t.type === 'malaxeur' ? 85 : 100), oy = t.y + (t.type === 'malaxeur' ? 200 : 220);
        st.groundY = t.type === 'malaxeur' ? 330 : 330; st.fallTo = null;
        if (!st.flow) { st.spillNow = false; return; }
        const col = t.type === 'malaxeur' ? st.mix || '#a8a29e' : '#3b82f6';
        const y = pour(st, ox, oy, st.out || 0, col, t.type === 'cuvechauf', rec.filter((r) => r.st !== st));
        st.fallTo = y != null ? y - t.y : st.groundY;
      }
      // wagonnet qui bascule au-dessus d'un malaxeur (ou d'un camion) : la matière y tombe
      if (t.type === 'wagonnet' && (st.dumped || 0) > 0) {
        const sd = t.p.cote === 'gauche' ? -1 : 1, ox = t.x + wagX(st) + sd * 50, oy = t.y + 140;
        const r = rec.filter((x) => x.st !== st && ox > x.x1 && ox < x.x2 && x.y > oy);
        if (r.length) pour({}, ox, oy, st.dumped, st.col || MATCOL.minerai, false, r);
        st.dumped = 0;
      }
    });
  }

  // boucle au sol : détecte une voiture ou un camion arrêté au-dessus (ou juste devant / derrière, selon la vue)
  function traffic() {
    const bs = devices().filter((d) => d.type === 'boucle'); if (!bs.length) return;
    const vs = devices().filter((d) => (d.type === 'voiture' || d.type === 'camion') && (stOf(d).k || 0) > 0.9);
    bs.forEach((b) => {
      const x1 = b.x + 24, x2 = b.x + 176, y1 = b.y - 90, y2 = b.y + 150;
      stOf(b).veh = vs.some((v) => { const vx1 = v.x + (v.type === 'camion' ? 20 : 20), vx2 = v.x + (v.type === 'camion' ? 320 : 160), vy = v.y + (v.type === 'camion' ? 146 : 132); return vx1 < x2 && vx2 > x1 && vy > y1 && vy < y2; });
    });
  }
  // pièce chauffée : radiateurs et climatisation de la partie opérative agissent sur la température lue par les thermostats
  function climate(dt) {
    const th = devices().filter((d) => d.type === 'thermostat'); if (!th.length) return;
    let q = 0;
    const T1 = stOf(th[0]).T, clim0 = T1 == null ? 1 : clamp((T1 - 16) / 4, 0, 1);   // la climatisation ne refroidit pas sous 16 °C
    devices().forEach((d) => {
      if (d.type === 'radiateur') q += (stOf(d).h || 0) * (+d.p.P || 1000) / 1000 * 0.35;
      if (d.type === 'clim') { const c = cmdOf(d, lastSim || { vals: {} }), k = (stOf(d).f || 0) * (+d.p.P || 2500) / 1000 * 0.25; q += c.fr && !c.ch ? -k * clim0 : c.ch && !c.fr ? k : 0; }
    });
    th.forEach((t) => { const st = stOf(t), T0 = st.T == null ? +t.p.T0 || 17 : st.T, Te = t.p.Te === '' || t.p.Te == null ? 8 : +t.p.Te; st.T = clamp(T0 + (q - (T0 - Te) * 0.015) * dt / 1000, -20, 45); });
  }
  // décor : bac, poste de travail, texte
  const BACCOL = { jaune: ['#fde047', '#facc15', '#713f12'], bleu: ['#bfdbfe', '#60a5fa', '#1e3a8a'], vert: ['#bbf7d0', '#4ade80', '#14532d'], gris: ['#e5e7eb', '#9ca3af', '#374151'] };
  D.bac = {
    label: 'Bac (décor)', cat: 'Éléments séparés', w: 240, h: 80,
    params: [{ k: 'txt', l: 'Texte', d: 'bac de dégraissage' }, { k: 'col', l: 'Couleur', d: 'jaune', opts: Object.keys(BACCOL) }],
    draw(st, cmd, sn, p) { const c = BACCOL[p.col] || BACCOL.jaune; return R(0, 0, 240, 76, c[0], c[2], 3, ' stroke-width="1.5"') + R(2, 12, 236, 62, c[1], null) + T(120, 50, p.txt || '', 11, c[2], 'middle', true); },
  };
  D.poste = {
    label: 'Poste / table (décor)', cat: 'Éléments séparés', w: 130, h: 64,
    params: [{ k: 'txt', l: 'Texte', d: 'chargement' }],
    draw(st, cmd, sn, p) { return R(0, 0, 130, 60, '#e5e7eb', '#6b7280', 3) + T(65, 34, p.txt || '', 10, '#374151', 'middle'); },
  };
  D.texte = {
    label: 'Texte (titre, consigne)', cat: 'Éléments séparés', w: 260, h: 30,
    params: [{ k: 'txt', l: 'Texte', d: 'Mon système' }, { k: 'sz', l: 'Taille', d: 16 }],
    draw(st, cmd, sn, p) { return T(0, 20, p.txt || '', +p.sz || 16, '#0f172a', null, true); },
  };

  // ------------------------------------------------------------------ systèmes prêts (TP)
  const SUJET_REMPL = "Remplissage d'un réservoir par une pompe.\n• Un appui sur Marche (m) met l'installation en service : la pompe (KM1) aspire l'eau dans la bâche et remplit le réservoir jusqu'au niveau haut (nh). Le voyant H1 indique que l'installation est en service.\n• La pompe s'arrête au niveau haut. Quand la consommation (robinet manuel sous le réservoir) fait descendre l'eau sous le niveau intermédiaire (nm), la pompe redémarre.\n• Un appui sur Arrêt (ar, bouton à ouverture) arrête tout et éteint H1.\nPour aller plus loin : allumer un voyant d'alarme sous le niveau bas (nb), ajouter une deuxième pompe en secours…";
  const PRESETS = {
    degraissage: {
      label: 'Traitement de surface : dégraissage', model: 'SR2E201BD',
      sujet: "Un chariot se déplace sur un rail et permet, en se positionnant au-dessus d'une cuve, de nettoyer des pièces contenues dans un panier en les trempant dans un bac de dégraissage.\nCycle détaillé :\n• Quand le chariot est en haut à gauche (c1, fch) et que l'on appuie sur le bouton de départ du cycle (BP Dcy), le chariot va au-dessus du bac de dégraissage (c2).\n• Le panier descend alors dans ce bac (fcb) où on le laisse 30 secondes.\n• Après cette attente, le panier remonte (fch).\n• Arrivé en haut, le chariot va jusqu'à l'extrême droite (c3) où il sera déchargé.\n• Quand le déchargement est terminé, le système revient dans sa position de départ (c1) par un appui sur le bouton poussoir BP RC.\nRemarque : le chargement et le déchargement du panier s'effectuent manuellement. Le contrôle du fait que le panier est déchargé est donc validé par le bouton poussoir BP RC.",
      devices: [{ type: 'chariot', x: 20, y: 40 }, { type: 'bp_vert', x: 620, y: 30, p: { txt: 'BP Dcy' }, bind: { s: 'dcy' } }, { type: 'bp_noir', x: 620, y: 210, p: { txt: 'BP RC' }, bind: { s: 'rc' } }],
      zelio: { dcy: 'I1', rc: 'I2', c1: 'I3', c2: 'I4', c3: 'I5', fch: 'I6', fcb: 'IB', KM1: 'Q1', KM2: 'Q2', KM3: 'Q3', KM4: 'Q4' },
      locks: { KM1: { with: 'KM2', meca: true }, KM2: { with: 'KM1', meca: true }, KM3: { with: 'KM4', meca: true }, KM4: { with: 'KM3', meca: true } },
      title: 'Traitement de surface : dégraissage',
      graf: [['0', true, [], 'dcy·c1·fch'], ['1', 0, ['KM1'], 'c2'], ['2', 0, ['KM4'], 'fcb'], ['3', 0, [], '30s/X3'], ['4', 0, ['KM3'], 'fch'], ['5', 0, ['KM1'], 'c3'], ['6', 0, [], 'rc'], ['7', 0, ['KM2'], 'c1']],
    },
    perceuse: {
      label: 'La perceuse', model: 'SR2E201BD',
      sujet: "Après avoir appuyé sur le bouton départ cycle (S1), le chariot descend à grande vitesse avec la broche de la perceuse tournante, jusqu'à la position moyenne (S3). Puis il continue à descendre à petite vitesse.\nUne fois sur la position basse (S4), il remonte à grande vitesse, toujours avec la broche tournante. Arrivé à la position moyenne, le chariot continue à monter mais en petite vitesse ; la broche de la perceuse s'arrête de tourner.\nLe cycle se termine quand le chariot est revenu en position haute (S2).\n• Montée KM1 · Descente KM2 · Petite vitesse KM3 · Grande vitesse KM4 · Broche KM5",
      devices: [{ type: 'perceuse', x: 20, y: 30 }, { type: 'bp_vert', x: 400, y: 40, p: { txt: 'Départ cycle' }, bind: { s: 's1' } }],
      zelio: { s1: 'I1', s2: 'I2', s3: 'I3', s4: 'I4', KM1: 'Q1', KM2: 'Q2', KM3: 'Q3', KM4: 'Q4', KM5: 'Q5' },
      locks: { KM1: { with: 'KM2', meca: true }, KM2: { with: 'KM1', meca: true }, KM3: { with: 'KM4', meca: true }, KM4: { with: 'KM3', meca: true } },
      title: 'La perceuse',
      graf: [['0', true, [], 's1·s2'], ['1', 0, ['KM2', 'KM4', 'KM5'], 's3'], ['2', 0, ['KM2', 'KM3', 'KM5'], 's4'], ['3', 0, ['KM1', 'KM4', 'KM5'], 's3'], ['4', 0, ['KM1', 'KM3'], 's2']],
    },
    porte: {
      label: 'La porte coulissante', model: 'SR2E201BD',
      sujet: "La détection d'une personne (détecteur de présence S5) provoque l'ouverture de la porte.\n• Ouverture en grande vitesse (sens 1 GV KM1 + couplage étoile KM5) jusqu'au capteur intermédiaire d'ouverture S3, puis en petite vitesse (KM3) jusqu'à la fin de course d'ouverture S4.\n• La porte reste ouverte (attente) : elle ne se referme que 5 secondes après que plus personne n'est détecté.\n• Fermeture en grande vitesse (sens 2 GV KM2 + KM5) jusqu'au capteur intermédiaire de fermeture S2, puis en petite vitesse (KM4) jusqu'à la fin de course de fermeture S1.\nLe moteur M1 est un moteur deux vitesses Dahlander, deux sens de rotation.",
      devices: [{ type: 'porte', x: 20, y: 30 }],
      zelio: { s1: 'I1', s2: 'I2', s3: 'I3', s4: 'I4', s5: 'I5', KM1: 'Q1', KM2: 'Q2', KM3: 'Q3', KM4: 'Q4', KM5: 'Q5' },
      locks: { KM1: { with: 'KM2', meca: true }, KM2: { with: 'KM1', meca: true }, KM3: { with: 'KM4', meca: true }, KM4: { with: 'KM3', meca: true } },
      title: 'La porte coulissante',
      graf: [['0', true, [], 's5'], ['1', 0, ['KM1', 'KM5'], 's3'], ['2', 0, ['KM3'], 's4'], ['3', 0, [], '5s/X3·/s5'], ['4', 0, ['KM2', 'KM5'], 's2'], ['5', 0, ['KM4'], 's1']],
    },
    transfert: {
      label: 'Transfert de pièces', model: 'CD20',
      sujet: "Lorsqu'on appuie sur le bouton poussoir départ cycle (BP Dcy) — les deux vérins étant rentrés (S2 et S4) — le tapis arrivée (moteur M1, contacteur KM1) amène une boîte jusqu'à buter sur le capteur mécanique S1. Le tapis d'évacuation (moteur M2, KM2) tourne aussi.\n• Le vérin A sort (A+) et pousse la boîte sur le plateau jusqu'à S3.\n• Puis en même temps : le vérin B sort (B+) jusqu'à S5 pour réorienter la boîte sur le tapis d'évacuation, et rentre (B−, avec le tapis M2) jusqu'à S4 ; le vérin A rentre (A−) jusqu'à S2.\n• Le cycle est terminé quand les deux vérins sont rentrés.",
      devices: [{ type: 'transfert', x: 20, y: 30 }, { type: 'bp_vert', x: 700, y: 60, p: { txt: 'BP Dcy' }, bind: { s: 'dcy' } }],
      zelio: { s1: 'I1', s2: 'I2', s3: 'I3', s4: 'I4', s5: 'I5', dcy: 'I6', KM1: 'O1', KM2: 'O2', 'A+': 'O3', 'A-': 'O4', 'B+': 'O5', 'B-': 'O6' },
      locks: {},
      outSupply: 'tr230',
      title: 'Transfert de pièces',
      grafET: true,
    },
    pompage: {
      label: 'Station de pompage', model: 'SR2B121BD',
      sujet: "Un appui sur le bouton Marche (m) met la pompe en route (KM1) si la cuve n'est pas pleine : elle remplit la cuve à partir de la réserve et le voyant H1 s'allume.\n• La pompe s'arrête quand le niveau haut (nh) est atteint, ou par un appui sur le bouton Arrêt (ar, bouton à ouverture : ar = 0 quand on appuie).\n• Le robinet manuel sous la cuve simule la consommation d'eau.",
      devices: [{ type: 'cuve', x: 20, y: 40 }, { type: 'bp_vert', x: 420, y: 30, p: { txt: 'Marche' }, bind: { s: 'm' } }, { type: 'bp_rouge', x: 530, y: 30, p: { txt: 'Arrêt' }, bind: { s: 'ar' } }, { type: 'voyant', x: 440, y: 210, p: { txt: 'Pompe', col: 'vert' }, bind: { on: 'H1' } }],
      zelio: {}, locks: {}, comp: { ar: 'bp_nf' },
      title: 'Station de pompage',
      graf: [['0', true, [], 'm·/nh'], ['1', 0, ['KM1', 'H1'], 'nh + /ar']],
    },
    remplissage: {
      label: 'Remplissage d\'un réservoir (pompe, tuyaux, niveaux)', model: 'SR2B121BD',
      sujet: SUJET_REMPL,
      devices: [{ type: 'bache', x: 40, y: 440 }, { type: 'tuyau', x: 60, y: 400, p: { o: 'vertical', L: 2 } }, { type: 'pompe', x: 40, y: 320, p: { in: 'bas', out: 'haut', Q: 3 } },
        { type: 'tuyau', x: 60, y: 120, p: { o: 'vertical', L: 10 } }, { type: 'coude', x: 60, y: 80, p: { o: 'bas-droite' } }, { type: 'tuyau', x: 100, y: 80, p: { o: 'horizontal', L: 9 } },
        { type: 'coude', x: 280, y: 80, p: { o: 'gauche-bas' } }, { type: 'reservoir', x: 260, y: 120 }, { type: 'tuyau', x: 280, y: 320, p: { o: 'vertical', L: 2 } },
        { type: 'robinet', x: 280, y: 360, p: { o: 'vertical', o0: 'à moitié' } }, { type: 'evac', x: 280, y: 400 },
        { type: 'bp_vert', x: 520, y: 40, p: { txt: 'Marche' }, bind: { s: 'm' } }, { type: 'bp_rouge', x: 630, y: 40, p: { txt: 'Arrêt' }, bind: { s: 'ar' } }, { type: 'voyant', x: 540, y: 240, p: { txt: 'En service', col: 'vert' }, bind: { on: 'H1' } }],
      zelio: {}, locks: {}, comp: { ar: 'bp_nf' },
      title: 'Remplissage d\'un réservoir',
      grafFn: 'remplGraf',
    },
    barriere: {
      label: 'Barrière de parking', model: 'SR2B121BD',
      sujet: "Quand un véhicule est détecté par la boucle au sol (v), la lisse se lève (moteur M1, montée KM1) jusqu'au fin de course haut (fch).\n• Le voyant « Passez » (H1) s'allume.\n• Quand le véhicule est passé, après 3 secondes, la lisse redescend (descente KM2) jusqu'au fin de course bas (fcb).",
      devices: [{ type: 'barriere', x: 20, y: 40 }, { type: 'voyant', x: 540, y: 60, p: { txt: 'Passez', col: 'vert' }, bind: { on: 'H1' } }],
      zelio: {}, locks: { KM1: { with: 'KM2', meca: true }, KM2: { with: 'KM1', meca: true } },
      title: 'Barrière de parking',
      graf: [['0', true, [], 'v'], ['1', 0, ['KM1'], 'fch'], ['2', 0, ['H1'], '3s/X2·/v'], ['3', 0, ['KM2'], 'fcb']],
    },
    tremies: {
      label: 'Wagonnet et 4 trémies', model: 'SR2E201BD',
      sujet: "Un wagonnet roule sur un rail au sol (moteur M1 : KM1 vers la droite, KM2 vers la gauche). Quatre trémies remplissent le wagonnet aux postes 1 à 4 : trappes à électrovanne (EV1, EV2) et vis sans fin motorisées (KM4, KM5). Au poste 5, la benne bascule (KM3) pour vider le wagonnet.\nCycle détaillé :\n• Wagonnet vide, benne en position de transport (rp), au poste 1 (p1) : appui sur Dcy.\n• Remplissage au poste 1 pendant 3 s (EV1), puis déplacement vers le poste 2 (p2).\n• Remplissage 3 s au poste 2 (EV2), puis poste 3 (vis KM4, 3 s), puis poste 4 (vis KM5, 3 s).\n• Déplacement jusqu'au poste 5 (p5) et basculement (KM3) jusqu'à ce que le wagonnet soit vide.\n• Retour de la benne (rp), puis retour au poste 1.\nEn simulation, cliquez sur une trémie pour la remplir, et sur la benne pour la vider à la main.",
      devices: [{ type: 'wagonnet', x: 20, y: 200, p: { n: '5', x0: '1', n1: 'sable', n2: 'gravier', n3: 'ciment', n4: 'grain', n5: 'déchargement' }, bind: { d: 'KM1', g: 'KM2', vid: 'KM3', p1: 'p1', p2: 'p2', p3: 'p3', p4: 'p4', p5: 'p5', vide: 'vide', rp: 'rp' } },
        { type: 'tremie', x: 25, y: 10, p: { cmd: 'vanne', mat: 'sable', txt: 'T1' }, bind: { o: 'EV1' } }, { type: 'tremie', x: 145, y: 10, p: { cmd: 'vanne', mat: 'gravier', txt: 'T2' }, bind: { o: 'EV2' } },
        { type: 'tremie', x: 265, y: 10, p: { cmd: 'vis', mat: 'ciment', txt: 'T3' }, bind: { o: 'KM4' } }, { type: 'tremie', x: 385, y: 10, p: { cmd: 'vis', mat: 'grain', txt: 'T4' }, bind: { o: 'KM5' } },
        { type: 'bp_vert', x: 660, y: 30, p: { txt: 'Dcy' }, bind: { s: 'dcy' } }],
      zelio: { dcy: 'I1', p1: 'I2', p2: 'I3', p3: 'I4', p4: 'I5', p5: 'I6', vide: 'I7', rp: 'I8', KM1: 'Q1', KM2: 'Q2', KM3: 'Q3', KM4: 'Q4', KM5: 'Q5', EV1: 'Q6', EV2: 'Q7' },
      locks: { KM1: { with: 'KM2', meca: true }, KM2: { with: 'KM1', meca: true } },
      title: 'Wagonnet et 4 trémies',
      graf: [['0', true, [], 'dcy·p1·vide·rp'], ['1', 0, ['EV1'], '3s/X1'], ['2', 0, ['KM1'], 'p2'], ['3', 0, ['EV2'], '3s/X3'], ['4', 0, ['KM1'], 'p3'], ['5', 0, ['KM4'], '3s/X5'], ['6', 0, ['KM1'], 'p4'], ['7', 0, ['KM5'], '3s/X7'], ['8', 0, ['KM1'], 'p5'], ['9', 0, ['KM3'], 'vide'], ['10', 0, [], 'rp'], ['11', 0, ['KM2'], 'p1']],
    },
  };
  function linearGraf(list, pitch) {
    const steps = [], trans = [];
    list.forEach((e, i) => steps.push({ id: 'p' + i, num: +e[0], x: 300, y: 80 + i * 2 * pitch, initial: !!e[1], actions: e[2].slice() }));
    list.forEach((e, i) => trans.push({ id: 'q' + i, num: i + 1, x: 300, y: 80 + i * 2 * pitch + pitch, rec: e[3], up: ['p' + i], down: ['p' + ((i + 1) % list.length)] }));
    return { steps, transitions: trans };
  }
  function remplGraf() {
    const S = (id, num, x, y, acts, init) => ({ id, num, x, y, initial: !!init, actions: acts });
    const Tr = (id, num, x, y, rec, up, down) => ({ id, num, x, y, rec, up, down });
    return {
      steps: [S('p0', 0, 300, 80, [], true), S('p1', 1, 300, 230, ['KM1', 'H1']), S('p2', 2, 300, 380, ['H1'])],
      transitions: [Tr('q1', 1, 300, 155, 'm·/nh·ar', ['p0'], ['p1']), Tr('q2', 2, 300, 305, 'nh·ar', ['p1'], ['p2']), Tr('q4', 4, 470, 305, '/ar', ['p1'], ['p0']),
        Tr('q3', 3, 300, 455, '/nm·ar', ['p2'], ['p1']), Tr('q5', 5, 470, 455, '/ar', ['p2'], ['p0'])],
    };
  }
  function transfertGraf() {
    const S = (id, num, x, y, acts, init) => ({ id, num, x, y, initial: !!init, actions: acts });
    const steps = [S('p0', 0, 300, 80, [], true), S('p1', 1, 300, 220, ['KM1', 'KM2']), S('p2', 2, 300, 360, ['A+']),
      S('p3', 3, 190, 500, ['B+']), S('p4', 4, 190, 640, ['B-', 'KM2']), S('p5', 5, 190, 780, []),
      S('p6', 6, 410, 500, ['A-']), S('p7', 7, 410, 640, [])];
    const Tr = (id, num, x, y, rec, up, down) => ({ id, num, x, y, rec, up, down });
    const trans = [Tr('q1', 1, 300, 150, '↑dcy·s2·s4', ['p0'], ['p1']), Tr('q2', 2, 300, 290, 's1', ['p1'], ['p2']), Tr('q3', 3, 300, 430, 's3', ['p2'], ['p3', 'p6']),
      Tr('q4', 4, 190, 570, 's5', ['p3'], ['p4']), Tr('q5', 5, 190, 710, 's4', ['p4'], ['p5']), Tr('q6', 6, 410, 570, 's2', ['p6'], ['p7']), Tr('q7', 7, 300, 850, '=1', ['p5', 'p7'], ['p0'])];
    return { steps, transitions: trans };
  }
  // ------------------------------------------------------------------ « Mes systèmes » : parties opératives créées, gardées sur cet ordinateur
  const MYKEY = 'grafcetduo.mespo';
  function mySys() { try { return JSON.parse(localStorage.getItem(MYKEY) || '{}') || {}; } catch (e) { return {}; } }
  function mySave(all) { try { localStorage.setItem(MYKEY, JSON.stringify(all)); return true; } catch (e) { return false; } }
  // la partie opérative du projet (et, à part, son GRAFCET comme corrigé)
  function sysRecord(label) {
    const m = api.App.model, mp = Object.assign({}, m.mapping || {});
    delete mp.net; // jamais le mot de passe Wi-Fi
    return { gd: 'partie-operative', v: 1, label, title: !m.title || /^Nouveau GRAFCET$/.test(m.title) ? label : m.title, sujet: (m.po && m.po.sujet) || '',
      devices: devices().map((d) => ({ type: d.type, x: d.x, y: d.y, p: JSON.parse(JSON.stringify(d.p || {})), bind: Object.assign({}, d.bind) })),
      mapping: JSON.parse(JSON.stringify(mp)), graf: m.steps && m.steps.length > 1 ? { steps: JSON.parse(JSON.stringify(m.steps)), transitions: JSON.parse(JSON.stringify(m.transitions)) } : null,
      projet: (() => { const c = JSON.parse(JSON.stringify(m)); if (c.mapping) delete c.mapping.net; delete c.po; return c; })() };
  }
  function presetOf(key) {
    if (key.indexOf('u:') !== 0) return PRESETS[key];
    const r = mySys()[key.slice(2)]; if (!r) return null;
    return { user: true, label: r.label, title: r.title, sujet: r.sujet, devices: r.devices || [], mapping: r.mapping || {}, graf: r.graf, projet: r.projet };
  }
  function presetOptions() {
    const my = mySys(), ks = Object.keys(my);
    return '<option value="">— choisir —</option>' + Object.keys(PRESETS).map((k) => '<option value="' + k + '">' + esc(PRESETS[k].label) + '</option>').join('') +
      (ks.length ? '<optgroup label="Mes systèmes">' + ks.map((k) => '<option value="u:' + esc(k) + '">' + esc(my[k].label) + '</option>').join('') + '</optgroup>' : '');
  }
  function refreshPresets(sel) { const e = document.getElementById('poPreset'); if (!e) return; e.innerHTML = presetOptions(); if (sel) e.value = sel; paintMyBtns(); }
  function paintMyBtns() { const e = document.getElementById('poPreset'), b = document.getElementById('poMyDel'); if (e && b) b.style.display = /^u:/.test(e.value) ? '' : 'none'; }
  // saisie d'un nom dans une fenêtre de l'application (prompt() n'existe pas dans la version de bureau)
  function askName(question, def) {
    return new Promise((res) => {
      const m = document.createElement('div'); m.className = 'modal on';
      m.innerHTML = '<div class="box" style="max-width:460px"><div class="bar2"><b></b></div><div class="content" style="padding:14px 18px"><input id="poName" style="width:100%;box-sizing:border-box;font-size:15px;padding:7px"><div style="display:flex;justify-content:flex-end;gap:8px;margin-top:12px"><button id="poNameNo"></button><button id="poNameOk" class="pri">OK</button></div></div></div>';
      m.querySelector('b').textContent = question; m.querySelector('#poNameNo').textContent = api.tr('Annuler');
      document.body.appendChild(m);
      const inp = m.querySelector('#poName'); inp.value = def || ''; inp.focus(); inp.select();
      const end = (v) => { m.remove(); res(v); };
      m.querySelector('#poNameOk').onclick = () => end(inp.value);
      m.querySelector('#poNameNo').onclick = () => end(null);
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') end(inp.value); else if (e.key === 'Escape') end(null); e.stopPropagation(); });
    });
  }
  async function saveMySys() {
    if (!devices().length) { api.flash('La partie opérative est vide : ajoutez d\'abord des appareils.'); return; }
    const t0 = api.App.model.title, name = await askName(api.tr('Nom du système dans la liste « Système prêt » :'), t0 && !/^Nouveau GRAFCET$/.test(t0) ? t0 : api.tr('Mon système')); if (!name || !name.trim()) return;
    const all = mySys(), id = Object.keys(all).find((k) => all[k].label === name.trim()) || ('s' + Date.now().toString(36));
    if (all[id] && !confirm(api.tr('Un système porte déjà ce nom : le remplacer ?'))) return;
    all[id] = sysRecord(name.trim());
    if (!mySave(all)) { api.flash('Enregistrement impossible (mémoire du navigateur pleine ?) : utilisez « Exporter ».'); return; }
    refreshPresets('u:' + id);
    api.flash(api.tr('« {} » est ajouté à la liste « Système prêt » (rubrique « Mes systèmes »).').replace('{}', name.trim()));
  }
  function exportMySys() {
    if (!devices().length) { api.flash('La partie opérative est vide : ajoutez d\'abord des appareils.'); return; }
    const sel = document.getElementById('poPreset').value, old = /^u:/.test(sel) ? mySys()[sel.slice(2)] : null, t0 = api.App.model.title;
    const r = sysRecord((old && old.label) || (t0 && !/^Nouveau GRAFCET$/.test(t0) ? t0 : api.tr('Mon système')));
    const blob = new Blob([JSON.stringify(r, null, 1)], { type: 'application/json' }), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = (r.label || 'systeme').replace(/[\\/:*?"<>|]+/g, '_') + '.gdpo';
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  function importMySys() {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.gdpo,.json';
    inp.onchange = () => {
      const f = inp.files && inp.files[0]; if (!f) return;
      f.text().then((t) => {
        let r; try { r = JSON.parse(t); } catch (e) { r = null; }
        if (!r || r.gd !== 'partie-operative' || !Array.isArray(r.devices)) { api.flash('Ce fichier n\'est pas une partie opérative GRAFCET DUO (.gdpo).'); return; }
        const all = mySys(), id = 's' + Date.now().toString(36);
        all[id] = r; mySave(all); refreshPresets('u:' + id);
        api.flash(api.tr('« {} » est ajouté à la liste « Système prêt » (rubrique « Mes systèmes »).').replace('{}', r.label || f.name));
      });
    };
    inp.click();
  }
  function delMySys() {
    const sel = document.getElementById('poPreset').value; if (!/^u:/.test(sel)) return;
    const all = mySys(), r = all[sel.slice(2)]; if (!r) return;
    if (!confirm(api.tr('Retirer « {} » de la liste ?').replace('{}', r.label))) return;
    delete all[sel.slice(2)]; mySave(all); refreshPresets('');
  }
  function loadPreset(key, withGraf) {
    const pr = presetOf(key); if (!pr) return;
    const App = api.App, m = App.model;
    api.pushUndo();
    if (pr.user) {
      m.po = { devices: pr.devices.map((d, i) => newDev(d.type, d.x, d.y, d.p, d.bind, i)), showGraf: true };
      m.mapping = Object.assign({}, JSON.parse(JSON.stringify(pr.mapping)), m.mapping && m.mapping.net ? { net: m.mapping.net } : {});
      if (withGraf && pr.projet) { const P = JSON.parse(JSON.stringify(pr.projet)); Object.keys(P).forEach((k) => { if (k !== 'po' && k !== 'mapping') m[k] = P[k]; }); if (!pr.graf && !(P.steps || []).length) m.steps = [{ id: 'p0', num: 0, x: 300, y: 80, initial: true, actions: [] }]; }
      else if (withGraf && pr.graf) { m.steps = JSON.parse(JSON.stringify(pr.graf.steps)); m.transitions = JSON.parse(JSON.stringify(pr.graf.transitions)); }
      else { m.steps = [{ id: 'p0', num: 0, x: 300, y: 80, initial: true, actions: [] }]; m.transitions = []; api.flash(withGraf ? 'Ce système a été enregistré sans GRAFCET : GRAFCET vierge.' : 'Système chargé avec un GRAFCET vierge (Ctrl+Z pour retrouver le précédent).'); }
      m.title = pr.title || pr.label; m.po.sujet = pr.sujet || ''; m.po.paneInGraf = true; App.needFit = true;
      resetRT(); api.changed(); return;
    }
    m.po = { devices: pr.devices.map((d, i) => newDev(d.type, d.x, d.y, d.p, d.bind, i)), showGraf: true };
    m.mapping.zelioModel = pr.model;
    m.mapping.zelio = Object.assign({}, pr.zelio);
    m.mapping.locks = JSON.parse(JSON.stringify(pr.locks || {}));
    m.mapping.comp = {};
    m.po.devices.forEach((d) => (D[d.type].ins || []).forEach((io) => { const n = d.bind[io.k]; if (n) m.mapping.comp[n] = d.type === 'capteur' ? sensComp(d.p.kind) : (io.comp || 'fc_no'); }));
    m.po.devices.forEach((d) => (D[d.type].outs || []).forEach((io) => { const n = d.bind[io.k]; if (n && /[+-]$/.test(n)) m.mapping.comp[n] = 'ev'; if (n && d.type === 'voyant') m.mapping.comp[n] = 'voyant'; }));
    Object.assign(m.mapping.comp, pr.comp || {});
    if (pr.outSupply) m.mapping.outSupply = pr.outSupply;
    if (withGraf) {
      const g = pr.grafFn === 'remplGraf' ? remplGraf() : pr.grafET ? transfertGraf() : linearGraf(pr.graf, m.pitch || 70);
      m.steps = g.steps; m.transitions = g.transitions;
    } else {
      // GRAFCET vierge (étape initiale seule) : l'élève le construit avec les variables du système
      m.steps = [{ id: 'p0', num: 0, x: 300, y: 80, initial: true, actions: [] }]; m.transitions = [];
      api.flash('Système chargé avec un GRAFCET vierge (Ctrl+Z pour retrouver le précédent).');
    }
    m.title = pr.title;
    m.po.sujet = pr.sujet || '';
    m.po.paneInGraf = true; App.needFit = true;
    resetRT();
    api.changed();
  }

  // ------------------------------------------------------------------ appareils du modèle
  const uid = () => 'd' + Math.random().toString(36).slice(2, 8);
  function newDev(type, x, y, p, bind) {
    const def = D[type];
    const d = { id: uid(), type, x: x || 40, y: y || 40, p: {}, bind: {} };
    (def.params || []).forEach((q) => (d.p[q.k] = q.d));
    Object.assign(d.p, p || {});
    (def.outs || []).forEach((q) => (d.bind[q.k] = q.d));
    (def.ins || []).forEach((q) => (d.bind[q.k] = q.d));
    Object.assign(d.bind, bind || {});
    return d;
  }
  const devices = () => ((api.App.model.po = api.App.model.po || { devices: [], showGraf: true }).devices);
  function stOf(d) {
    if (!rt[d.id]) { rt[d.id] = {}; if (D[d.type].init) D[d.type].init(rt[d.id], d.p); }
    return rt[d.id];
  }
  function resetRT() { Object.keys(rt).forEach((k) => delete rt[k]); time = 0; }
  function cmdOf(d, probe) {
    const c = {}, def = D[d.type];
    (def.outs || []).forEach((q) => { const n = d.bind[q.k]; c[q.k] = !!(n && probe && probe.vals[n]); });
    // moteur retiré : ses contacteurs ne font plus rien
    if (def.subOuts) Object.keys(def.subOuts).forEach((k) => { if (absent(pOf(d), k)) def.subOuts[k].forEach((o) => { c[o] = false; }); });
    return c;
  }
  const pOf = (d) => { const def = D[d.type]; if (def.extra && d.p.__extra !== def.extra) Object.defineProperty(d.p, '__extra', { value: def.extra, enumerable: false, configurable: true }); return d.p; };
  function senseOf(d) {
    const def = D[d.type], f = def.sense; if (!f) return {};
    const r = f(stOf(d), pOf(d));
    (def.ins || []).forEach((q) => { if (absent(d.p, q.k)) r[q.k] = false; }); // capteur retiré : ne détecte rien
    return r;
  }
  // entrées pilotées par la partie opérative
  function driven() {
    const s = new Set();
    devices().forEach((d) => (D[d.type].ins || []).forEach((q) => { if (d.bind[q.k]) s.add(d.bind[q.k]); }));
    return s;
  }
  // appelé avant chaque cycle de l'automate
  // pivote un élément hydraulique (option suivante de son orientation)
  function rotate(id) {
    const d = devices().find((x) => x.id === id); if (!d) return false;
    const def = D[d.type]; if (!def.rotK) return false;
    const q = def.params.find((x) => x.k === def.rotK), i = q.opts.indexOf(d.p[def.rotK]);
    api.pushUndo(); d.p[def.rotK] = q.opts[(i + 1) % q.opts.length]; delete rt[d.id]; api.changed(true); api.renderPanel(); return true;
  }
  function step(dt, sim, writeInputs) {
    time += dt / 1000;
    hydro(dt, sim);
    devices().forEach((d) => { const def = D[d.type], st = stOf(d); if (def.step) def.step(st, cmdOf(d, sim), dt, d.p); });
    lastSim = sim;
    bulk(dt);
    climate(dt);
    traffic();
    if (writeInputs) devices().forEach((d) => {
      const def = D[d.type]; if (!def.ins) return;
      const sn = senseOf(d); def.ins.forEach((q) => { const n = d.bind[q.k]; if (n && n in sim.inputs) sim.inputs[n] = sn[q.k] ? 1 : 0; });
    });
  }

  // ------------------------------------------------------------------ rendu
  const ORIENT = { droite: 0, bas: 90, gauche: 180, haut: -90 };
  function devSVG(d, probe, sel) {
    const def = D[d.type];
    if (!def) return '';
    const st = stOf(d), c = cmdOf(d, probe), sn = senseOf(d);
    const out = def.draw(st, c, sn, d.p, d.bind);
    let inner = '';
    if (typeof out === 'string') inner = out;
    else {
      const ang = def.orient ? ORIENT[d.p.rot] || 0 : 0;
      const cx = def.w / 2, cy = def.h / 2;
      const tr = (x, y) => { const r = ang * Math.PI / 180, dx = x - cx, dy = y - cy; return [cx + dx * Math.cos(r) - dy * Math.sin(r), cy + dx * Math.sin(r) + dy * Math.cos(r)]; };
      inner = '<g transform="rotate(' + ang + ' ' + cx + ' ' + cy + ')">' + out.mech + '</g>';
      out.labels.forEach(([x, y, t, on, col]) => { if (!t) return; const [X, Y] = tr(x, y); inner += T(X.toFixed(1), (Y + 4).toFixed(1), t, 11, col || (on ? '#15803d' : '#2563eb'), 'middle', true); });
    }
    const name = d.p.txt && !['bp', 'commut', 'voyant'].includes(d.type) ? '' : '';
    return '<g data-dev="' + d.id + '" transform="translate(' + d.x + ',' + d.y + ')" style="cursor:' + (api.App.mode === 'edit' ? 'move' : 'pointer') + '">' +
      R(-6, -18, wOf(d) + 12, hOf(d) + 30, sel ? '#eff6ff' : 'transparent', sel ? '#2563eb' : 'transparent', 6, sel ? ' stroke-dasharray="5 3"' : '') + inner + name + '</g>';
  }
  const hOf = (d) => (D[d.type].hOf ? D[d.type].hOf(d) : D[d.type].h);
  const wOf = (d) => (D[d.type].wOf ? D[d.type].wOf(d) : D[d.type].w);
  // cadre de la scène : englobe les appareils, avec une taille minimale (quelques appareils ne doivent pas être agrandis)
  // et figé pendant un déplacement (sinon le cadre grandit sous la souris et l'appareil « s'enfuit »)
  let frozen = null;
  function sceneBox() {
    if (frozen) return frozen;
    let x1 = 760, y1 = 460;
    devices().forEach((d) => { const def = D[d.type]; if (!def) return; x1 = Math.max(x1, d.x + wOf(d) + 40); y1 = Math.max(y1, d.y + hOf(d) + 50); });
    return { w: x1, h: y1 };
  }
  // place libre pour un nouvel appareil (pas sur un autre), de gauche à droite puis ligne suivante
  function freeSpot(w, h) {
    const R = devices().map((d) => ({ x: d.x - 10, y: d.y - 10, w: wOf(d) + 20, h: hOf(d) + 20 }));
    const hit = (x, y) => R.some((r) => x < r.x + r.w && x + w > r.x && y < r.y + r.h && y + h > r.y);
    for (let y = 30; y < 3000; y += 20) for (let x = 20; x + w <= 740; x += 20) if (!hit(x, y)) return { x, y };
    return { x: 20, y: sceneBox().h };
  }
  let built = false;
  function build() {
    const w = document.getElementById('poWrap');
    const cats = {};
    Object.keys(D).forEach((k) => {
      if (k === 'capteur') { Object.keys(SENS_KINDS).forEach((sk) => (cats.Capteurs = cats.Capteurs || []).push('capteur:' + sk)); return; }
      (cats[D[k].cat] = cats[D[k].cat] || []).push(k);
    });
    const addLabel = (k) => (k.indexOf('capteur:') === 0 ? 'Capteur ' + SENS_KINDS[k.slice(8)] : D[k].label);
    w.innerHTML = '<div class="pohead">' +
      '<label>Système prêt <select id="poPreset">' + presetOptions() + '</select></label><button id="poMyDel" title="Retirer ce système de « Mes systèmes »" style="display:none">🗑</button>' +
      '<button id="poLoad">Charger le système</button><button id="poLoadG">Système + GRAFCET corrigé</button>' +
      '<button id="poMySave" title="Ajouter cette partie opérative (avec son GRAFCET comme corrigé) à la liste « Système prêt », rubrique « Mes systèmes »">💾 Ajouter à la liste</button>' +
      '<button id="poMyExp" title="Enregistrer cette partie opérative dans un fichier .gdpo (pour un autre ordinateur ou un collègue)">⬇ Exporter</button><button id="poMyImp" title="Ajouter à la liste une partie opérative enregistrée dans un fichier .gdpo">⬆ Importer</button>' +
      '<button id="poExpAll" title="Un fichier .zip avec tout : projet complet (corrigé), sujet élève, partie opérative (.gdpo), images et fiche imprimable">📦 Dossier complet</button>' +
      '<button id="poExpSuj" title="Enregistre la partie opérative, le fonctionnement et l\'affectation, sans le GRAFCET ni le schéma : à donner aux élèves (Ouvrir sur l\'autre PC)">📤 Exporter le sujet élève</button>' +
      '<span class="sep"></span><label>Ajouter <select id="poAdd"><option value="">— appareil —</option>' + Object.keys(cats).map((c) => '<optgroup label="' + esc(api.tr ? api.tr(c) : c) + '">' + cats[c].map((k) => '<option value="' + k + '">' + esc(addLabel(k)) + '</option>').join('') + '</optgroup>').join('') + '</select></label>' +
      '<span class="sp"></span><label class="chk2"><input type="checkbox" id="poGraf"> <span class="gl-g">GRAFCET à côté</span><span class="gl-l">Programme à côté</span></label></div>' +
      '<div id="poSujet" class="posujet"></div>' +
      '<div class="posplit"><div class="poscene"><div class="zwrap" id="poZ" style="position:absolute;inset:0"><div class="zscroll"><svg id="poSvg" xmlns="http://www.w3.org/2000/svg"></svg></div></div><div id="poHint"></div></div><div class="pograf"><div class="pograf-h"><span><b class="gl-g">GRAFCET</b><b class="gl-l">LADDER</b></span><button id="poEditGraf"><i class="gl-g">✎ Modifier le GRAFCET</i><i class="gl-l">✎ Modifier le ladder</i></button></div><div class="zwrap" id="poGZ"><div class="zscroll"><svg id="poGrafSvg" xmlns="http://www.w3.org/2000/svg"></svg></div></div></div></div>';
    document.getElementById('poLoad').onclick = () => { const k = document.getElementById('poPreset').value; if (k) loadPreset(k, false); else api.flash('Choisissez d\'abord un système.'); };
    document.getElementById('poExpSuj').onclick = () => api.exportSujet();
    document.getElementById('poExpAll').onclick = () => api.exportBundle();
    document.getElementById('poMySave').onclick = saveMySys;
    document.getElementById('poMyExp').onclick = exportMySys;
    document.getElementById('poMyImp').onclick = importMySys;
    document.getElementById('poMyDel').onclick = delMySys;
    document.getElementById('poPreset').onchange = paintMyBtns;
    document.getElementById('poLoadG').onclick = () => { const k = document.getElementById('poPreset').value; if (k) loadPreset(k, true); else api.flash('Choisissez d\'abord un système.'); };
    document.getElementById('poAdd').onchange = (e) => {
      let k = e.target.value; e.target.value = ''; if (!k) return;
      api.pushUndo();
      const bx = sceneBox();
      const kind = k.indexOf('capteur:') === 0 ? k.slice(8) : null; if (kind) k = 'capteur';
      const d = newDev(k, 40, 40); const sp = freeSpot(wOf(d), hOf(d)); d.x = sp.x; d.y = sp.y;
      if (D[k].hyd) { d.x = Math.round(d.x / HG) * HG; d.y = Math.round(d.y / HG) * HG; }
      // noms par défaut déjà utilisés : numéroter (c → c1, KM1 → KM2…)
      const used = new Set(); devices().forEach((x) => Object.values(x.bind).forEach((v) => v && used.add(v)));
      Object.keys(d.bind).forEach((q) => { const v = d.bind[q]; if (!v || !used.has(v)) return; const base = v.replace(/\d+$/, ''); let i = 1; while (used.has(base + i)) i++; d.bind[q] = base + i; used.add(base + i); });
      if (kind) { d.p.kind = kind; const mp = api.App.model.mapping; if (d.bind.s) { mp.comp = mp.comp || {}; mp.comp[d.bind.s] = sensComp(kind); } }
      devices().push(d);
      api.App.sel = { type: 'dev', id: d.id };
      api.changed();
      // zone de texte : on peut écrire tout de suite (correcteur orthographique actif)
      if (k === 'texte') setTimeout(() => { const t = document.querySelector('input.pop[data-k="txt"]'); if (t) { t.focus(); t.select(); } }, 50);
    };
    document.getElementById('poEditGraf').onclick = () => api.openGrafcet();
    bindSujet(document.getElementById('poSujet'));
    document.getElementById('poGrafSvg').addEventListener('click', (e) => {
      const g = e.target.closest('[data-kind]');
      api.openGrafcet(g && (g.dataset.kind === 'step' || g.dataset.kind === 'trans') ? { type: g.dataset.kind, id: g.dataset.id } : null);
    });
    if (window.GDZoom) { GDZoom.attach(document.getElementById('poZ'), 'po'); GDZoom.attach(document.getElementById('poGZ'), 'poG'); }
    document.getElementById('poGraf').onchange = (e) => { (api.App.model.po = api.App.model.po || { devices: [] }).showGraf = e.target.checked; render(); };
    bindScene();
    built = true;
  }
  // ------------------------------------------------------------------ fonctionnement / scénario à programmer
  function sujetHTML(text) {
    const lines = String(text || '').split('\n');
    let h = '', ul = false;
    lines.forEach((l) => {
      const b = /^\s*[•\-*]\s*/.test(l);
      if (b && !ul) { h += '<ul>'; ul = true; } else if (!b && ul) { h += '</ul>'; ul = false; }
      if (b) h += '<li>' + esc(l.replace(/^\s*[•\-*]\s*/, '')) + '</li>'; else if (l.trim()) h += '<p>' + esc(l) + '</p>';
    });
    return h + (ul ? '</ul>' : '');
  }
  let sujetEdit = false;
  function renderSujet(box) {
    if (!box) return;
    const po = api.App.model.po || {}, txt = po.sujet || '';
    if (!devices().length && !txt) { box.style.display = 'none'; return; }
    box.style.display = '';
    const fold = po.sujetFold;
    if (sujetEdit) {
      if (box.dataset.mode === 'edit') return;
      box.dataset.mode = 'edit';
      box.innerHTML = '<div class="suj-h"><b>📄 Fonctionnement à programmer</b><span class="sp"></span>' + (api.spellSelect ? api.spellSelect() : '') + '<button data-sj="ok" class="pri">✓ Terminer</button></div><textarea id="sujetTxt" rows="8" spellcheck="true" placeholder="Décrivez le fonctionnement attendu (une ligne commençant par • devient une puce).">' + esc(txt) + '</textarea>';
      return;
    }
    const key = 'v' + (fold ? 1 : 0) + txt;
    if (box.dataset.mode === key) return;
    box.dataset.mode = key;
    box.innerHTML = '<div class="suj-h"><b>📄 Fonctionnement à programmer</b><span class="sp"></span><button data-sj="edit">✎ Modifier</button><button data-sj="fold">' + (fold ? '▾ Afficher' : '▴ Réduire') + '</button></div>' +
      (fold ? '' : '<div class="suj-b">' + (txt ? sujetHTML(txt) : '<p class="small">Aucun fonctionnement décrit. Cliquez sur « Modifier » pour écrire le scénario que les élèves devront programmer.</p>') + '</div>');
  }
  function bindSujet(box) {
    box.addEventListener('click', (e) => {
      const b = e.target.closest('[data-sj]'); if (!b) return;
      const po = api.App.model.po;
      if (b.dataset.sj === 'edit') { sujetEdit = true; renderSujet(box); const t = document.getElementById('sujetTxt'); if (t) t.focus(); }
      else if (b.dataset.sj === 'fold') { po.sujetFold = !po.sujetFold; api.save(); renderSujet(box); }
      else if (b.dataset.sj === 'ok') {
        const t = document.getElementById('sujetTxt'), v = t ? t.value : '';
        sujetEdit = false;
        if (v !== (po.sujet || '')) { api.pushUndo(); po.sujet = v; api.changed(true); }
        box.dataset.mode = ''; renderSujet(box);
      }
    });
  }
  function render(probe) {
    if (!built) build();
    renderSujet(document.getElementById('poSujet'));
    const App = api.App, po = App.model.po || { devices: [], showGraf: true };
    const show = po.showGraf !== false;
    document.getElementById('poGraf').checked = show;
    document.querySelector('.pograf').style.display = show ? '' : 'none';
    const bx = sceneBox();
    const svg = document.getElementById('poSvg');
    svg.setAttribute('viewBox', '-10 -30 ' + (bx.w + 10) + ' ' + (bx.h + 30));
    const sel = App.sel && App.sel.type === 'dev' ? App.sel.id : null;
    hydroMap();
    svg.innerHTML = devices().map((d) => devSVG(d, probe, sel === d.id && App.mode === 'edit')).join('') +
      (devices().length ? '' : T(20, 30, 'Choisissez un « Système prêt » ou ajoutez des appareils (menu « Ajouter »).', 14, '#64748b'));
    document.getElementById('poHint').textContent = App.mode === 'edit' ? 'Glissez les appareils pour les placer · cliquez pour régler leurs variables' : App.mode === 'sim' ? 'Cliquez sur les boutons, capteurs, « ＋ carton », personne, véhicule… pour agir sur le système' : 'Supervision : les actionneurs suivent les sorties de l\'automate réel';
    if (show) {
      const gs = document.getElementById('poGrafSvg');
      const bb = api.bbox(App.model);
      // taille minimale : une étape seule ne doit pas remplir tout le cadre
      const w = Math.max(bb.w, 460), h = Math.max(bb.h, 560);
      gs.setAttribute('viewBox', (bb.x - (w - bb.w) / 2) + ' ' + bb.y + ' ' + w + ' ' + h);
      gs.setAttribute('preserveAspectRatio', 'xMidYMin meet');
      gs.innerHTML = api.drawGrafcet(App.model, probe, {});
    }
  }
  // volet « partie opérative » affiché à gauche du GRAFCET (aperçu animé, cliquable en simulation)
  function renderPane(svg, probe) {
    // cadre serré autour des appareils (le volet est étroit)
    let x0 = 1e9, y0 = 1e9, x1 = 0, y1 = 0;
    devices().forEach((d) => { if (!D[d.type]) return; x0 = Math.min(x0, d.x); y0 = Math.min(y0, d.y); x1 = Math.max(x1, d.x + wOf(d)); y1 = Math.max(y1, d.y + hOf(d)); });
    if (x0 > x1) { x0 = 0; y0 = 0; x1 = 400; y1 = 300; }
    svg.setAttribute('viewBox', (x0 - 16) + ' ' + (y0 - 34) + ' ' + (x1 - x0 + 32) + ' ' + (y1 - y0 + 60));
    svg.setAttribute('preserveAspectRatio', 'xMidYMin meet');
    hydroMap();
    svg.innerHTML = devices().map((d) => devSVG(d, probe, false)).join('');
  }
  // dessin autonome de la partie opérative (fichier .svg)
  function sceneSVG() {
    let x0 = 1e9, y0 = 1e9, x1 = 0, y1 = 0;
    devices().forEach((d) => { if (!D[d.type]) return; x0 = Math.min(x0, d.x); y0 = Math.min(y0, d.y); x1 = Math.max(x1, d.x + wOf(d)); y1 = Math.max(y1, d.y + hOf(d)); });
    if (x0 > x1) { x0 = 0; y0 = 0; x1 = 400; y1 = 300; }
    const w = x1 - x0 + 40, h = y1 - y0 + 70;
    hydroMap();
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + (x0 - 20) + ' ' + (y0 - 40) + ' ' + w + ' ' + h + '" width="' + w + '" height="' + h + '"><style>text{font-family:system-ui,"Segoe UI",Arial,sans-serif}</style><rect x="' + (x0 - 20) + '" y="' + (y0 - 40) + '" width="' + w + '" height="' + h + '" fill="#fff"/>' + devices().map((d) => devSVG(d, null, false)).join('').replace(/ data-dev="[^"]*"/g, '') + '</svg>';
  }
  let pdrag = null;
  // o (facultatif) : { active: () => vrai si on peut agir, kick: () => après un appui } (volet à côté des blocs)
  function bindPane(svg, o) {
    const active = o && o.active ? o.active : () => api.App.mode === 'sim' || api.App.mode === 'live', kick = o && o.kick ? o.kick : () => api.kick();
    svg.addEventListener('pointerdown', (e) => {
      const g = e.target.closest('[data-dev]'); if (!g || !active()) return;
      e.preventDefault();
      const d = devices().find((x) => x.id === g.dataset.dev); if (!d) return;
      const def = D[d.type]; if (!def.press) return;
      const p = svgPt(svg, e);
      def.press(stOf(d), p.x - d.x, p.y - d.y, true, d.p); pdrag = d; svg.setPointerCapture(e.pointerId); kick(true);
    });
    const up = () => { if (pdrag) { const def = D[pdrag.type]; def.press(stOf(pdrag), -1, -1, false, pdrag.p); kick(false); } pdrag = null; };
    svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
  }
  let drag = null;
  function svgPt(svg, e) { const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; return p.matrixTransform(svg.getScreenCTM().inverse()); }
  function bindScene() {
    const svg = document.getElementById('poSvg');
    svg.addEventListener('pointerdown', (e) => {
      const g = e.target.closest('[data-dev]');
      const App = api.App;
      if (!g) { if (App.mode === 'edit' && App.sel && App.sel.type === 'dev') { App.sel = null; api.renderPanel(); render(); } return; }
      e.preventDefault();
      const d = devices().find((x) => x.id === g.dataset.dev); if (!d) return;
      const p = svgPt(svg, e);
      if (App.mode === 'edit') {
        App.sel = { type: 'dev', id: d.id }; api.renderPanel();
        const sub = e.target.closest('[data-sub]');
        if (sub && D[d.type].subs) { const k = sub.dataset.sub, o = off(d.p, k); drag = { d, sub: k, sx: p.x, sy: p.y, ox: o[0], oy: o[1], moved: false, snap: JSON.stringify(App.model) }; svg.setPointerCapture(e.pointerId); render(); return; }
        frozen = sceneBox();
        drag = { d, dx: p.x - d.x, dy: p.y - d.y, moved: false, snap: JSON.stringify(App.model) };
        svg.setPointerCapture(e.pointerId); render();
      } else {
        const def = D[d.type];
        if (def.press) { def.press(stOf(d), p.x - d.x, p.y - d.y, true, d.p); drag = { press: d }; svg.setPointerCapture(e.pointerId); api.kick(); }
      }
    });
    svg.addEventListener('pointermove', (e) => {
      if (!drag || !drag.d) return;
      const p = svgPt(svg, e);
      if (drag.sub) {
        if (!drag.moved) { api.App.undo.push(drag.snap); drag.moved = true; }
        const def = D[drag.d.type], ax = (def.subs || {})[drag.sub] || 'xy';
        if (def.subAbs) { drag.d.p[drag.sub + 'X'] = Math.round(p.x - drag.d.x); drag.d.p[drag.sub + 'Y'] = Math.round(p.y - drag.d.y); }
        else {
          drag.d.p[drag.sub + 'DX'] = ax.includes('x') ? Math.round(drag.ox + p.x - drag.sx) : 0;
          drag.d.p[drag.sub + 'DY'] = ax.includes('y') ? Math.round(drag.oy + p.y - drag.sy) : 0;
        }
        render(); return;
      }
      const gs = D[drag.d.type].hyd ? HG : 10, fb = frozen || sceneBox();
      // reste visible : au plus un peu au-delà du cadre (le cadre s'agrandit une fois l'appareil posé)
      const nx = Math.min(Math.max(0, Math.round((p.x - drag.dx) / gs) * gs), Math.max(0, fb.w - wOf(drag.d) + 60)), ny = Math.min(Math.max(0, Math.round((p.y - drag.dy) / gs) * gs), Math.max(0, fb.h - hOf(drag.d) + 60));
      if (nx !== drag.d.x || ny !== drag.d.y) { if (!drag.moved) { api.App.undo.push(drag.snap); drag.moved = true; } drag.d.x = nx; drag.d.y = ny; render(); }
    });
    const up = (e) => {
      if (drag && drag.press) { const d = drag.press, def = D[d.type]; if (def.press) def.press(stOf(d), -1, -1, false, d.p); api.kick(); }
      if (drag && drag.moved) api.save();
      const was = !!frozen; frozen = null; drag = null;
      if (was) render(); // le cadre s'ajuste une fois l'appareil posé
    };
    svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
  }

  // ------------------------------------------------------------------ panneau de réglage d'un appareil
  function panelHTML(id) {
    const d = devices().find((x) => x.id === id); if (!d) return '';
    const def = D[d.type], c = api.App.comp;
    let h = '<h3 class="nm">' + esc(def.label) + '</h3>';
    // repère : saisie libre, ou flèche ▾ pour choisir une entrée / sortie déjà présente (GRAFCET, partie opérative, carte)
    const used = { in: new Set(), out: new Set() };
    devices().forEach((x) => { (D[x.type].ins || []).forEach((q) => { if (x.bind[q.k]) used.in.add(x.bind[q.k]); }); (D[x.type].outs || []).forEach((q) => { if (x.bind[q.k]) used.out.add(x.bind[q.k]); }); });
    const nat = (a) => [...new Set(a)].filter(Boolean).sort(GC.natCmp);
    const groups = (kind) => {
      const g = kind === 'in'
        ? [['Entrées du GRAFCET', c.inputs], ['Déjà dans la partie opérative', [...used.in]], ['Entrées de la carte', [1, 2, 3, 4, 5, 6, 7, 8].map((i) => 'E' + i)]]
        : [['Sorties du GRAFCET', c.outputs.concat(c.internals)], ['Déjà dans la partie opérative', [...used.out]], ['Sorties de la carte', [1, 2, 3, 4, 5, 6, 7, 8].map((i) => 'S' + i)]];
      const seen = new Set();
      return g.map(([t, a]) => { const l = nat(a).filter((n) => !seen.has(n)); l.forEach((n) => seen.add(n)); return l.length ? '<optgroup label="' + esc(api.tr(t)) + '">' + l.map((n) => '<option value="' + esc(n) + '">' + esc(n) + '</option>').join('') + '</optgroup>' : ''; }).join('');
    };
    const io = (list, kind) => list.map((q) => '<label>' + esc(q.l) + '<span class="pocombo"><input class="pob" data-k="' + q.k + '" value="' + esc(d.bind[q.k] || '') + '" placeholder="(non utilisé)" spellcheck="false"><select class="pobs notr" data-k="' + q.k + '" title="' + esc(api.tr('Choisir une entrée ou une sortie déjà présente')) + '"><option value="">▾</option><option value="-">' + esc(api.tr('(non utilisé)')) + '</option>' + groups(kind) + '</select></span></label>').join('');
    if (def.outs) h += '<h3>Actionneurs commandés par</h3>' + io(def.outs, 'out');
    if (def.ins) h += '<h3>Capteurs vers les entrées</h3>' + io(def.ins, 'in');
    if (def.params && def.params.length) {
      h += '<h3>Réglages</h3>' + def.params.map((q) => {
        const v = d.p[q.k];
        if (q.opts) return '<label>' + esc(q.l) + '<select class="pop" data-k="' + q.k + '">' + q.opts.map((o) => '<option value="' + o + '"' + (v === o ? ' selected' : '') + '>' + esc(q.names ? q.names[o] : o) + '</option>').join('') + '</select></label>';
        if (typeof q.d === 'boolean') return '<label class="chk"><input type="checkbox" class="pop" data-k="' + q.k + '"' + (v ? ' checked' : '') + '> ' + esc(q.l) + '</label>';
        return '<label>' + esc(q.l) + '<input class="pop" data-k="' + q.k + '" value="' + esc(v) + '"' + (typeof q.d === 'number' ? ' type="number" step="any"' : q.k === 'txt' ? ' spellcheck="true"' : ' spellcheck="false"') + '></label>';
      }).join('');
    }
    // capteurs et moteurs du système : retirer / remettre / ajouter
    const rems = removables(def);
    if (rems.length) h += '<h3>Capteurs et moteurs du système</h3>' + rems.map(([k, l]) => '<label class="chk"><input type="checkbox" class="porem" data-k="' + k + '"' + (absent(pOf(d), k) ? '' : ' checked') + '> ' + esc(l) + '</label>').join('') + '<p class="small">Décochez pour retirer un capteur ou un moteur, cochez pour le remettre ou l\'ajouter.</p>';
    if (def.decompose) h += '<div class="row"><button id="poDecomp">✂ Décomposer en éléments séparés</button></div><p class="small">Le système devient des éléments séparés (rail et chariot, bac, postes) que l\'on déplace, renomme, supprime ou complète un par un.</p>';
    else if (def.cat === 'Systèmes') h += '<p class="small">La mécanique de ce système est d\'un seul bloc : il ne se décompose pas, mais ses capteurs et moteurs se déplacent, se retirent ou s\'ajoutent.</p>';
    h += '<p class="small">Les noms des variables doivent être ceux du GRAFCET. Les capteurs sont alors actionnés automatiquement pendant la simulation.</p>';
    if (def.rotK) h += '<div class="row"><button id="poRot">↻ Pivoter <kbd>R</kbd></button></div>';
    if (def.subs) h += '<p class="small">En Édition, glissez les capteurs et les moteurs pour les placer où vous voulez. Les capteurs de position détectent là où vous les placez (pour créer un nouveau sujet).</p><div class="row"><button id="poSubReset">↺ Tout remettre à sa place</button></div>';
    h += '<div class="row"><button id="poDup">Dupliquer</button><button id="poDel" class="danger">Supprimer</button></div>';
    return h;
  }
  // éléments d'un système que l'on peut retirer / remettre : capteurs (déplaçables ou de poste) et moteurs
  function removables(def) {
    const r = [], subs = def.subs || {}, rem = def.rem || [], extra = def.extra || [];
    (def.ins || []).forEach((q) => { if (subs[q.k] || rem.includes(q.k) || extra.includes(q.k)) r.push([q.k, q.l]); });
    Object.keys(def.subOuts || {}).forEach((k) => r.push([k, api.tr('Moteur') + ' ' + k.toUpperCase().replace(/^M$/, 'M1') + ' (' + def.subOuts[k].map((o) => api.tr((def.outs.find((q) => q.k === o) || {}).l || o)).join(', ') + ')']));
    return r;
  }
  function bindPanel(id) {
    const d = devices().find((x) => x.id === id); if (!d) return;
    const def = D[d.type];
    document.querySelectorAll('#panel .porem').forEach((el) => el.addEventListener('change', () => {
      api.pushUndo(); const k = el.dataset.k;
      if ((def.extra || []).includes(k)) d.p[k + 'On'] = el.checked; else { if (el.checked) delete d.p[k + 'Off']; else d.p[k + 'Off'] = true; }
      api.changed(true);
    }));
    const dc = document.getElementById('poDecomp');
    if (dc) dc.onclick = () => {
      api.pushUndo();
      const L = devices(), i = L.indexOf(d), parts = def.decompose(d).map((x) => newDev(x.type, x.x, x.y, x.p, x.bind));
      L.splice(i, 1, ...parts); delete rt[d.id];
      api.App.sel = { type: 'dev', id: parts[0].id }; api.changed(); api.renderPanel();
      api.flash('Système décomposé : chaque élément se déplace, se règle ou se supprime séparément (Ctrl+Z pour revenir).');
    };
    document.querySelectorAll('#panel .pob').forEach((el) => el.addEventListener('change', () => { api.pushUndo(); d.bind[el.dataset.k] = el.value.trim(); api.changed(true); }));
    document.querySelectorAll('#panel .pobs').forEach((el) => el.addEventListener('change', () => {
      if (!el.value) return;
      api.pushUndo(); d.bind[el.dataset.k] = el.value === '-' ? '' : el.value; api.changed(true); api.renderPanel();
    }));
    document.querySelectorAll('#panel .pop').forEach((el) => el.addEventListener('change', () => {
      api.pushUndo();
      const q = def.params.find((x) => x.k === el.dataset.k);
      d.p[q.k] = el.type === 'checkbox' ? el.checked : typeof q.d === 'number' ? +el.value : el.value;
      if (d.type === 'capteur' && q.k === 'kind' && d.bind.s) { const mp = api.App.model.mapping; mp.comp = mp.comp || {}; mp.comp[d.bind.s] = sensComp(d.p.kind); }
      delete rt[d.id];
      api.changed(true);
    }));
    const rb = document.getElementById('poRot');
    if (rb) rb.onclick = () => rotate(d.id);
    const rs = document.getElementById('poSubReset');
    if (rs) rs.onclick = () => { api.pushUndo(); Object.keys(def.subs || {}).forEach((k) => { delete d.p[k + 'X']; delete d.p[k + 'Y']; delete d.p[k + 'DX']; delete d.p[k + 'DY']; }); api.changed(true); };
    document.getElementById('poDel').onclick = () => { api.pushUndo(); const L = devices(); L.splice(L.indexOf(d), 1); api.App.sel = null; api.changed(); };
    document.getElementById('poDup').onclick = () => { api.pushUndo(); const n = JSON.parse(JSON.stringify(d)); n.id = uid(); n.x += 30; n.y += 30; devices().push(n); api.App.sel = { type: 'dev', id: n.id }; api.changed(); };
  }

  // liste des variables du système chargé (pour que l'élève utilise les bons noms)
  function nomenclature() {
    const ins = [], outs = [];
    devices().forEach((d) => {
      const def = D[d.type];
      (def.ins || []).forEach((q) => { const n = d.bind[q.k]; if (n && !ins.some((x) => x[0] === n)) ins.push([n, d.type.startsWith('bp') ? 'bouton « ' + (d.p.txt || '') + ' »' + (d.p.nf ? ' (NF)' : '') : q.l]); });
      (def.outs || []).forEach((q) => { const n = d.bind[q.k]; if (n && !outs.some((x) => x[0] === n)) outs.push([n, q.l]); });
    });
    return { ins, outs };
  }
  function nomenclatureHTML() {
    const { ins, outs } = nomenclature();
    if (!ins.length && !outs.length) return '';
    const z = (api.App.model.mapping || {}).zelio || {};
    const row = ([n, l]) => '<div><code>' + esc(n) + '</code> ' + esc(l) + (z[n] ? ' <span class="small">(' + esc(z[n]) + ')</span>' : '') + '</div>';
    return '<h3>Variables du système</h3><div class="help"><b>Entrées</b>' + ins.map(row).join('') + '<b>Sorties</b>' + outs.map(row).join('') + '</div>';
  }
  function pressVar(v, down) {
    const d = devices().find((x) => (D[x.type].ins || []).some((q) => x.bind[q.k] === v) && D[x.type].press);
    if (!d) return false;
    const def = D[d.type];
    if (['bp', 'bp_vert', 'bp_noir', 'bp_bleu', 'bp_rouge'].includes(d.type)) def.press(stOf(d), -1, -1, down, d.p);
    else if (down) def.press(stOf(d), -1, -1, true, d.p);
    return true;
  }
  // valeurs des capteurs de la partie opérative (boutons, fins de course…) : nom d'entrée → 0 / 1
  function senses() {
    const r = {};
    devices().forEach((d) => { const def = D[d.type]; if (!def || !def.ins) return; const sn = senseOf(d); def.ins.forEach((q) => { const n = d.bind[q.k]; if (n) r[n] = (r[n] || 0) | (sn[q.k] ? 1 : 0); }); });
    return r;
  }
  return { sceneSVG, sysRecord, senses, sujetHTML, rotate, renderPane, bindPane, nomenclature, nomenclatureHTML, pressVar, init: (a) => { api = a; }, render, step, driven, resetRT, panelHTML, bindPanel, PRESETS, D, loadPreset, devices, senseOf, stOf, hasDevices: () => devices().length > 0 };
})();
if (typeof module !== 'undefined') module.exports = PO;
