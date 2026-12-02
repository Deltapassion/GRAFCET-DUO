/* =====================================================================
   GRAFCET DUO — éditeur de programme ladder (onglet Ladder, projet « ladder »)
   Grille Zelio : 5 colonnes de contacts + bobine. Outils : contact NO / NF,
   liaison horizontale, liaison verticale, bobines, gomme. En simulation, un clic
   sur un contact d'entrée l'actionne et le courant est affiché en vert.
   ===================================================================== */
var LDUI = (function () {
  'use strict';
  let api = null;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const FONT = '"Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
  const INK = '#1f2937', ON = '#15803d', ONF = '#dcfce7', SEL = '#2563eb', MUT = '#64748b', GH = '#94a3b8';
  const X0 = 64, CW = 96, CC = 132, RH = 70, TOP = 18;
  const XC = X0 + 5 * CW, XR = XC + CC; // début de la colonne des bobines, barre de droite
  const ed = { tool: 'select', sel: null, hover: null, press: null };
  const TOOLS = [
    ['select', '↖', 'Sélection (Échap)'], ['no', '┤ ├', 'Contact à fermeture (NO)'], ['nc', '┤/├', 'Contact à ouverture (NF)'], ['h', '──', 'Liaison horizontale'], ['v', '│', 'Liaison verticale (vers la ligne du dessous)'],
    ['|'], ['[', '( )', 'Bobine (contacteur)'], [']', '(/)', 'Bobine inverse'], ['S', '(S)', 'Mise à 1 (SET)'], ['R', '(R)', 'Mise à 0 (RESET)'], ['↑', '(↑)', 'Télérupteur (bascule à chaque impulsion)'],
    ['|'], ['TT', 'TT', 'Commande de temporisation'], ['RT', 'RT', 'Remise à zéro de temporisation'], ['CC', 'CC', 'Comptage'], ['RC', 'RC', 'Remise à zéro du compteur'],
    ['|'], ['erase', '⌫', 'Gomme : effacer un élément'],
  ];
  const isCoilTool = (t) => ['[', ']', 'S', 'R', '↑', 'TT', 'RT', 'CC', 'RC'].includes(t);
  const ld = () => { const m = api.App.model; m.ld = LD.fix(m.ld); return m.ld; };

  function build() {
    const h = document.getElementById('ldTools');
    h.innerHTML = TOOLS.map((t) => (t[0] === '|' ? '<span class="sep"></span>' : '<button class="ldt" data-t="' + esc(t[0]) + '" title="' + esc(t[2]) + '">' + esc(t[1]) + '</button>')).join('') +
      '<span class="sep"></span><button id="ldAddRow" title="Ajouter une ligne à la fin">＋ Ligne</button>';
    h.querySelectorAll('.ldt').forEach((b) => b.addEventListener('click', () => { ed.tool = b.dataset.t; render(); }));
    document.getElementById('ldAddRow').onclick = () => { api.pushUndo(); ld().rows.push(LD.newRow()); api.changed(true); };
    const svg = document.getElementById('ldSvg');
    svg.addEventListener('pointerdown', down);
    svg.addEventListener('pointermove', (e) => { const h = hit(e); const k = h ? h.r + ':' + h.k : null; if (k !== (ed.hover ? ed.hover.r + ':' + ed.hover.k : null)) { ed.hover = h; if (api.App.mode === 'edit') render(); } });
    svg.addEventListener('pointerleave', () => { ed.hover = null; if (api.App.mode === 'edit') render(); });
    const up = () => { if (ed.press) { api.pressInput(ed.press, false, false); ed.press = null; } };
    svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
  }
  function hit(e) {
    const svg = document.getElementById('ldSvg'), r = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal;
    const k0 = vb && vb.width ? vb.width / r.width : 1;
    const x = (e.clientX - r.left) * k0, y = (e.clientY - r.top) * k0;
    const row = Math.floor((y - TOP) / RH);
    if (row < 0 || row >= ld().rows.length) return null;
    let k = -1;
    if (x >= X0 && x < XC) k = Math.floor((x - X0) / CW);
    else if (x >= XC && x < XR + 10) k = 5;
    if (k < 0) return null;
    return { r: row, k, x, y };
  }
  // remplit de liaisons les cases vides entre le dernier élément et la bobine
  function autoLink(row) {
    if (!row.coil) return;
    let last = -1;
    row.c.forEach((c, k) => { if (c) last = k; });
    if (last < 0) return;
    for (let k = last + 1; k < 5; k++) if (!row.c[k]) row.c[k] = { t: 'h' };
  }
  function down(e) {
    e.preventDefault();
    const App = api.App, h = hit(e);
    if (App.mode !== 'edit') {
      if (!h || h.k > 4) return;
      const c = ld().rows[h.r].c[h.k];
      if (c && c.n && App.comp.inputs.includes(c.n) && api.pressInput(c.n, true, false)) { ed.press = c.n; document.getElementById('ldSvg').setPointerCapture(e.pointerId); }
      return;
    }
    if (!h) { ed.sel = null; api.renderPanel(); render(); return; }
    const L = ld(), row = L.rows[h.r], t = ed.tool;
    if (t === 'select') { ed.sel = { r: h.r, k: h.k }; App.sel = { type: 'ld' }; api.renderPanel(); render(); return; }
    api.pushUndo();
    if (t === 'erase') {
      if (h.k === 5) row.coil = null;
      else if (row.c[h.k]) row.c[h.k] = null;
      else if (row.v[h.k]) row.v[h.k] = 0;
      else if (h.r > 0 && L.rows[h.r - 1].v[h.k]) L.rows[h.r - 1].v[h.k] = 0;
    } else if (t === 'v') {
      if (h.r >= L.rows.length - 1) L.rows.push(LD.newRow());
      const k = Math.min(h.k, 4);
      row.v[k] = row.v[k] ? 0 : 1;
    } else if (t === 'h') { if (h.k < 5) row.c[h.k] = { t: 'h' }; }
    else if (t === 'no' || t === 'nc') {
      if (h.k < 5) {
        const old = row.c[h.k];
        row.c[h.k] = { t, n: old && old.n ? old.n : '' };
        autoLink(row);
        ed.sel = { r: h.r, k: h.k, focus: !(old && old.n) };
      }
    } else if (isCoilTool(t)) {
      const old = row.coil;
      row.coil = { t, n: old && old.n ? old.n : '' };
      if (t === 'TT' && row.coil.n === '') row.coil.n = nextName('T', L);
      if (t === 'CC' && row.coil.n === '') row.coil.n = nextName('C', L);
      autoLink(row);
      ed.sel = { r: h.r, k: 5, focus: !row.coil.n };
      ensureBlocks();
    }
    if (h.r === L.rows.length - 1 && (row.c.some(Boolean) || row.coil)) L.rows.push(LD.newRow());
    App.sel = { type: 'ld' };
    api.changed();
  }
  function nextName(p, L) {
    const used = new Set();
    L.rows.forEach((r) => { if (r.coil && r.coil.n) used.add(r.coil.n.toUpperCase()); r.c.forEach((c) => { if (c && c.n) used.add(c.n.toUpperCase()); }); });
    let i = 1; while (used.has(p + i)) i++;
    return p + i;
  }
  // réglages par défaut des temporisations et compteurs utilisés
  function ensureBlocks() {
    const L = ld();
    L.rows.forEach((r) => {
      if (!r.coil || !r.coil.n) return;
      if ((r.coil.t === 'TT' || r.coil.t === 'RT') && !L.T[r.coil.n]) L.T[r.coil.n] = { type: 'A', ms: 3000 };
      if ((r.coil.t === 'CC' || r.coil.t === 'RC') && !L.C[r.coil.n]) L.C[r.coil.n] = { preset: 3 };
    });
  }

  // ------------------------------------------------------------------ dessin
  function draw(probe, forExport) {
    const L = ld(), App = api.App, A = api.addr() || {};
    const view = probe && probe.view ? probe.view : null;
    const P = [];
    const H = TOP + L.rows.length * RH + 14;
    const tx = (x, y, s, o) => '<text x="' + x + '" y="' + y + '" font-size="' + ((o && o.sz) || 13) + '"' + (o && o.b ? ' font-weight="700"' : '') + ' text-anchor="' + ((o && o.a) || 'middle') + '" fill="' + ((o && o.c) || INK) + '"' + (o && o.i ? ' font-style="italic"' : '') + '>' + esc(s) + '</text>';
    const wire = (x1, y1, x2, y2, on) => '<path d="M' + x1 + ' ' + y1 + (x1 === x2 ? 'V' + y2 : 'H' + x2) + '" stroke="' + (on ? ON : INK) + '" stroke-width="' + (on ? 2.8 : 1.6) + '" fill="none"/>';
    L.rows.forEach((row, r) => {
      const y = TOP + r * RH + RH / 2;
      const v = view && view[r];
      if (!forExport) P.push(tx(30, y + 4, String(r + 1).padStart(3, '0'), { sz: 11, c: GH }));
      if (row.com) P.push(tx(XR + 14, y + 4, row.com, { sz: 12, c: MUT, a: 'start', i: true }));
      row.c.forEach((c, k) => {
        const x = X0 + k * CW, cx = x + CW / 2;
        const sel = !forExport && ed.sel && ed.sel.r === r && ed.sel.k === k && App.mode === 'edit';
        if (sel) P.push('<rect x="' + (x + 3) + '" y="' + (y - RH / 2 + 3) + '" width="' + (CW - 6) + '" height="' + (RH - 6) + '" rx="5" fill="#eff6ff" stroke="' + SEL + '" stroke-dasharray="4 3"/>');
        if (!c) {
          if (!forExport && App.mode === 'edit') P.push('<rect x="' + (x + 10) + '" y="' + (y - 14) + '" width="' + (CW - 20) + '" height="28" rx="4" fill="none" stroke="#e2e8f0" stroke-dasharray="3 3"/>');
          return;
        }
        const inOn = v ? !!v.nodes[k] : false, outOn = v ? !!v.nodes[k] && !!v.cells[k] : false;
        if (c.t === 'h') { P.push(wire(x, y, x + CW, y, outOn)); return; }
        const pass = v ? !!v.cells[k] : false;
        P.push(wire(x, y, cx - 8, y, inOn), wire(cx + 8, y, x + CW, y, outOn));
        const col = v ? (pass ? ON : INK) : INK;
        if (v && pass) P.push('<rect x="' + (cx - 8) + '" y="' + (y - 13) + '" width="16" height="26" fill="' + ONF + '"/>');
        P.push('<path d="M' + (cx - 8) + ' ' + (y - 13) + 'V' + (y + 13) + 'M' + (cx + 8) + ' ' + (y - 13) + 'V' + (y + 13) + '" stroke="' + col + '" stroke-width="2.3"/>');
        if (c.t === 'nc') P.push('<path d="M' + (cx - 11) + ' ' + (y + 13) + 'L' + (cx + 11) + ' ' + (y - 13) + '" stroke="' + col + '" stroke-width="1.8"/>');
        const nm = c.n || '?';
        P.push(tx(cx, y - 19, c.t === 'nc' ? nm.toLowerCase() : nm, { b: true, c: c.n ? col : '#dc2626' }));
        const ad = A[c.n];
        if (ad && ad !== c.n && ad !== '—') P.push(tx(cx, y + 28, c.t === 'nc' ? ad.toLowerCase() : ad, { sz: 11, c: MUT }));
      });
      // liaisons verticales (au nœud à droite de la case k)
      row.v.forEach((on, k) => {
        if (!on || r >= L.rows.length - 1) return;
        const x = X0 + (k + 1) * CW, y2 = y + RH;
        const pw = view && view[r] && view[r + 1] ? (view[r].nodes[k + 1] || view[r + 1].nodes[k + 1]) : false;
        P.push(wire(x, y, x, y2, pw), '<circle cx="' + x + '" cy="' + y + '" r="2.6" fill="' + (pw ? ON : INK) + '"/><circle cx="' + x + '" cy="' + y2 + '" r="2.6" fill="' + (pw ? ON : INK) + '"/>');
      });
      // bobine
      const k = row.coil, sel5 = !forExport && ed.sel && ed.sel.r === r && ed.sel.k === 5 && App.mode === 'edit';
      if (sel5) P.push('<rect x="' + (XC + 3) + '" y="' + (y - RH / 2 + 3) + '" width="' + (CC - 6) + '" height="' + (RH - 6) + '" rx="5" fill="#eff6ff" stroke="' + SEL + '" stroke-dasharray="4 3"/>');
      if (k) {
        const pw = v ? !!v.nodes[5] : false, cx = XC + CC / 2;
        const val = probe && k.n ? coilVal(probe, k) : false;
        const col = (pw || val) && probe ? ON : INK;
        P.push(wire(XC, y, cx - 14, y, pw), wire(cx + 14, y, XR, y, false));
        if (probe && val) P.push('<circle cx="' + cx + '" cy="' + y + '" r="13" fill="' + ONF + '"/>');
        P.push('<path d="M' + (cx - 7) + ' ' + (y - 14) + 'A 17 17 0 0 0 ' + (cx - 7) + ' ' + (y + 14) + 'M' + (cx + 7) + ' ' + (y - 14) + 'A 17 17 0 0 1 ' + (cx + 7) + ' ' + (y + 14) + '" stroke="' + col + '" stroke-width="2.3" fill="none"/>');
        const inside = { ']': '/', S: 'S', R: 'R', '↑': '↑', TT: 'TT', RT: 'RT', CC: 'CC', RC: 'RC' }[k.t] || '';
        if (inside === '/') P.push('<path d="M' + (cx - 7) + ' ' + (y + 10) + 'L' + (cx + 7) + ' ' + (y - 10) + '" stroke="' + col + '" stroke-width="1.8"/>');
        else if (inside) P.push(tx(cx, y + 4.5, inside, { sz: inside.length > 1 ? 10 : 13, b: true, c: col }));
        P.push(tx(cx, y - 20, k.n || '?', { b: true, c: k.n ? col : '#dc2626' }));
        const ad = A[k.n];
        let sub = ad && ad !== k.n && ad !== '—' ? ad : '';
        if (k.t === 'TT' && L.T[k.n]) sub += (sub ? ' · ' : '') + (L.T[k.n].type || 'A') + ' ' + GC.fmtMs(+L.T[k.n].ms || 0);
        if (k.t === 'CC' && L.C[k.n]) sub += (sub ? ' · ' : '') + '= ' + (+L.C[k.n].preset || 0);
        if (probe && (k.t === 'TT') && probe.tm && probe.tm[k.n]) sub = (probe.tm[k.n].el / 1000).toFixed(1).replace('.', ',') + ' s / ' + GC.fmtMs(+(L.T[k.n] || {}).ms || 0);
        if (probe && (k.t === 'CC' || k.t === 'RC') && probe.cnt) sub = (probe.cnt[k.n] || 0) + ' / ' + (+(L.C[k.n] || {}).preset || 0);
        if (sub) P.push(tx(cx, y + 31, sub, { sz: 11, c: MUT }));
      } else if (!forExport && App.mode === 'edit') P.push('<circle cx="' + (XC + CC / 2) + '" cy="' + y + '" r="15" fill="none" stroke="#e2e8f0" stroke-dasharray="3 3"/>');
      // aperçu de l'outil sous la souris
      if (!forExport && App.mode === 'edit' && ed.hover && ed.hover.r === r && ed.tool !== 'select') {
        const hk = ed.hover.k, t = ed.tool;
        const okCell = hk < 5 && ['no', 'nc', 'h'].includes(t), okCoil = isCoilTool(t), okV = t === 'v', okE = t === 'erase';
        if (okCell || okCoil || okV || okE) {
          const gx = okCoil || hk === 5 ? XC : X0 + hk * CW, gw = okCoil || hk === 5 ? CC : CW;
          P.push('<rect x="' + (gx + 2) + '" y="' + (y - RH / 2 + 2) + '" width="' + (gw - 4) + '" height="' + (RH - 4) + '" rx="5" fill="' + (okE ? '#fee2e2' : '#dbeafe') + '" opacity=".55"/>');
          if (okV) { const vx = X0 + (Math.min(hk, 4) + 1) * CW; P.push('<path d="M' + vx + ' ' + y + 'V' + (y + RH) + '" stroke="' + SEL + '" stroke-width="2" stroke-dasharray="4 3"/>'); }
        }
      }
    });
    // barres d'alimentation
    const lp = !!probe;
    P.push('<path d="M' + X0 + ' ' + TOP + 'V' + (TOP + L.rows.length * RH) + '" stroke="' + (lp ? ON : INK) + '" stroke-width="3.2"/>');
    P.push('<path d="M' + XR + ' ' + TOP + 'V' + (TOP + L.rows.length * RH) + '" stroke="#94a3b8" stroke-width="1.6"/>');
    const cw = Math.max(0, ...L.rows.map((r) => (r.com ? r.com.length * 6.6 + 20 : 0)));
    return { svg: P.join(''), w: XR + 24 + cw, h: H };
  }
  function coilVal(probe, k) {
    if (k.t === 'TT' || k.t === 'RT') return probe.tm && probe.tm[k.n] ? !!probe.tm[k.n].q : false;
    if (k.t === 'CC' || k.t === 'RC') return probe.val ? !!probe.val(k.n) : false;
    return !!(probe.vals && probe.vals[k.n]);
  }
  function render(probe) {
    if (probe === undefined) probe = api.probe();
    if (probe && !probe.view) probe = null;
    document.querySelectorAll('#ldTools .ldt').forEach((b) => b.classList.toggle('on', b.dataset.t === ed.tool));
    document.getElementById('ldTools').style.display = api.App.mode === 'edit' ? '' : 'none';
    const d = draw(probe);
    const svg = document.getElementById('ldSvg');
    svg.setAttribute('viewBox', '0 0 ' + d.w + ' ' + d.h);
    svg.setAttribute('width', d.w); svg.setAttribute('height', d.h);
    svg.innerHTML = d.svg;
    svg.style.cursor = api.App.mode === 'edit' ? (ed.tool === 'select' ? 'default' : 'crosshair') : 'pointer';
    const c = api.App.comp;
    const msg = c.errors.map((e) => '⚠ ' + e.where + ' : ' + e.msg).concat(c.warnings.map((w) => w.where + ' : ' + w.msg));
    document.getElementById('ldMsg').innerHTML = msg.length ? '<div class="errbox">' + msg.map(esc).join('<br>') + '</div>' : '';
    document.getElementById('ldHint').textContent = api.App.mode === 'live' ? 'Supervision : l\'état des entrées, des sorties et du courant vient de l\'Arduino (toutes les 100 ms).' : api.App.mode !== 'edit' ? 'Simulation : cliquez sur un contact d\'entrée pour l\'actionner (ou utilisez les boutons à droite). Le courant passe en vert.'
      : ed.tool === 'select' ? 'Choisissez un outil (contact, liaison, bobine) puis cliquez dans la grille · cliquez une case pour la régler à droite'
        : ed.tool === 'v' ? 'Liaison verticale : cliquez la case à GAUCHE du point de jonction (relie cette ligne à la ligne du dessous)'
          : ed.tool === 'erase' ? 'Gomme : cliquez sur un élément pour l\'effacer' : 'Cliquez une case de la grille pour poser l\'élément · la ligne est reliée automatiquement jusqu\'à la bobine';
  }
  function exportSVG(probe) {
    const d = draw(probe || null, true);
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + d.w + ' ' + d.h + '" width="' + d.w + '" height="' + d.h + '" font-family=\'' + FONT + '\'><rect width="' + d.w + '" height="' + d.h + '" fill="#fff"/>' + d.svg + '</svg>';
  }

  // ------------------------------------------------------------------ panneau de réglage
  function panelHTML() {
    const s = ed.sel; if (!s) return '';
    const L = ld(), row = L.rows[s.r]; if (!row) return '';
    const c = api.App.comp, A = api.addr() || {};
    const known = [...new Set(c.inputs.concat(c.outputs, c.internals, c.ldTimers || [], c.counters))];
    const chips = (cur) => '<div class="ins">' + known.map((n) => '<button class="ldchip' + (n === cur ? ' on' : '') + '" data-n="' + esc(n) + '">' + esc(n) + '</button>').join('') + '</div>';
    let h = '<h3 class="nm">Ligne ' + String(s.r + 1).padStart(3, '0') + (s.k < 5 ? ' · case ' + (s.k + 1) : ' · bobine') + '</h3>';
    if (s.k < 5) {
      const cell = row.c[s.k];
      if (!cell) h += '<p class="small">Case vide. Choisissez un outil en haut (contact, liaison) puis cliquez la case.</p><div class="row"><button class="ldput" data-t="no">┤ ├ Contact NO</button><button class="ldput" data-t="nc">┤/├ Contact NF</button><button class="ldput" data-t="h">── Liaison</button></div>';
      else if (cell.t === 'h') h += '<p>Liaison horizontale</p>';
      else {
        h += '<label>Type <select id="ldCT"><option value="no"' + (cell.t === 'no' ? ' selected' : '') + '>Contact à fermeture (NO)</option><option value="nc"' + (cell.t === 'nc' ? ' selected' : '') + '>Contact à ouverture (NF)</option></select></label>';
        h += '<label>Variable<input id="ldName" list="ldVars" value="' + esc(cell.n || '') + '" placeholder="ex. dcy, I1, KM1, T1" spellcheck="false"></label>' + chips(cell.n);
        if (cell.n) h += '<p class="small">' + roleOf(cell.n, c) + (A[cell.n] && A[cell.n] !== cell.n ? ' · repère automate <b>' + esc(A[cell.n]) + '</b>' : '') + '</p>';
      }
      h += '<label class="chk2"><input type="checkbox" id="ldV"' + (row.v[s.k] ? ' checked' : '') + '> Liaison verticale à droite de la case (vers la ligne ' + String(s.r + 2).padStart(3, '0') + ')</label>';
    } else {
      const k = row.coil;
      if (!k) h += '<p class="small">Pas de bobine. Choisissez une bobine dans la barre d\'outils puis cliquez ici.</p>';
      else {
        h += '<label>Type <select id="ldKT">' + Object.keys(LD.COILS).map((t) => '<option value="' + esc(t) + '"' + (k.t === t ? ' selected' : '') + '>' + esc(LD.COILS[t]) + '</option>').join('') + '</select></label>';
        h += '<label>Variable<input id="ldName" list="ldVars" value="' + esc(k.n || '') + '" placeholder="' + (k.t === 'TT' || k.t === 'RT' ? 'ex. T1' : k.t === 'CC' || k.t === 'RC' ? 'ex. C1' : 'ex. KM1, Q1, M1') + '" spellcheck="false"></label>' + chips(k.n);
        if (k.n && !['TT', 'RT', 'CC', 'RC'].includes(k.t)) h += '<p class="small">' + roleOf(k.n, c) + (A[k.n] && A[k.n] !== k.n ? ' · repère automate <b>' + esc(A[k.n]) + '</b>' : '') + '</p>';
        if ((k.t === 'TT' || k.t === 'RT') && k.n) {
          const T = L.T[k.n] || { type: 'A', ms: 3000 };
          h += '<h3>Temporisation ' + esc(k.n) + (A[k.n] && A[k.n] !== k.n ? ' (' + esc(A[k.n]) + ')' : '') + '</h3><label>Type <select id="ldTType">' + Object.keys(LD.TTYPES).map((t) => '<option value="' + t + '"' + ((T.type || 'A') === t ? ' selected' : '') + '>' + esc(LD.TTYPES[t]) + '</option>').join('') + '</select></label>' +
            '<label>Durée (s)<input id="ldTms" type="number" min="0" step="0.1" value="' + ((+T.ms || 0) / 1000) + '"></label><p class="small">Le contact <b>' + esc(k.n) + '</b> se ferme quand la temporisation est écoulée (type A).</p>';
        }
        if ((k.t === 'CC' || k.t === 'RC') && k.n) {
          const C = L.C[k.n] || { preset: 3 };
          h += '<h3>Compteur ' + esc(k.n) + (A[k.n] && A[k.n] !== k.n ? ' (' + esc(A[k.n]) + ')' : '') + '</h3><label>Présélection<input id="ldCP" type="number" min="0" step="1" value="' + (+C.preset || 0) + '"></label><p class="small">CC compte les fronts montants ; le contact <b>' + esc(k.n) + '</b> se ferme quand la valeur atteint la présélection ; RC remet à zéro.</p>';
        }
      }
      h += '<label class="chk2"><input type="checkbox" id="ldV"' + (row.v[4] ? ' checked' : '') + '> Liaison verticale avant la bobine (bobines en parallèle avec la ligne ' + String(s.r + 2).padStart(3, '0') + ')</label>';
    }
    h += '<datalist id="ldVars">' + known.map((n) => '<option value="' + esc(n) + '">').join('') + '</datalist>';
    h += '<label>Commentaire de la ligne<input id="ldCom" value="' + esc(row.com || '') + '" placeholder="ex. Marche / arrêt du moteur"></label>';
    h += '<div class="row"><button id="ldInsA">Insérer une ligne au-dessus</button><button id="ldInsB">Insérer en dessous</button></div><div class="row"><button id="ldDelC" class="danger">Effacer la case</button><button id="ldDelR" class="danger">Supprimer la ligne</button></div>';
    h += '<p class="small">Clavier : flèches = déplacer la sélection · Suppr = effacer · N / F = contact NO / NF · B = bobine.</p>';
    return h;
  }
  function roleOf(n, c) {
    if (c.inputs.includes(n)) return 'Entrée';
    if (c.outputs.includes(n)) return 'Sortie';
    if (c.internals.includes(n)) return 'Bit interne';
    if ((c.ldTimers || []).includes(n)) return 'Temporisation';
    if (c.counters.includes(n)) return 'Compteur';
    return '';
  }
  function bindPanel() {
    const s = ed.sel; if (!s) return;
    const L = ld(), row = L.rows[s.r]; if (!row) return;
    const $ = (id) => document.getElementById(id);
    const mod = (f, keep) => { api.pushUndo(); f(); ensureBlocks(); api.changed(keep); };
    const target = () => (s.k < 5 ? row.c[s.k] : row.coil);
    const nm = $('ldName');
    if (nm) {
      nm.addEventListener('change', () => mod(() => { const t = target(); if (t) t.n = nm.value.trim().replace(/\s+/g, '_'); }));
      nm.addEventListener('keydown', (e) => { if (e.key === 'Enter') nm.blur(); e.stopPropagation(); });
      if (s.focus) { s.focus = false; setTimeout(() => nm.focus(), 0); }
    }
    document.querySelectorAll('#panel .ldchip').forEach((b) => b.addEventListener('click', () => mod(() => { const t = target(); if (t) t.n = b.dataset.n; })));
    document.querySelectorAll('#panel .ldput').forEach((b) => b.addEventListener('click', () => mod(() => { row.c[s.k] = b.dataset.t === 'h' ? { t: 'h' } : { t: b.dataset.t, n: '' }; autoLink(row); s.focus = b.dataset.t !== 'h'; })));
    const on = (id, ev, f) => { const el = $(id); if (el) el.addEventListener(ev, f); };
    on('ldCT', 'change', (e) => mod(() => { row.c[s.k].t = e.target.value; }));
    on('ldKT', 'change', (e) => mod(() => { row.coil.t = e.target.value; if (['TT', 'RT'].includes(e.target.value) && !/^T/i.test(row.coil.n)) row.coil.n = nextName('T', L); if (['CC', 'RC'].includes(e.target.value) && !/^C/i.test(row.coil.n)) row.coil.n = nextName('C', L); }));
    on('ldTType', 'change', (e) => mod(() => { L.T[row.coil.n] = Object.assign(L.T[row.coil.n] || { ms: 3000 }, { type: e.target.value }); }));
    on('ldTms', 'change', (e) => mod(() => { L.T[row.coil.n] = Object.assign(L.T[row.coil.n] || { type: 'A' }, { ms: Math.max(0, Math.round(parseFloat(String(e.target.value).replace(',', '.')) * 1000) || 0) }); }));
    on('ldCP', 'change', (e) => mod(() => { L.C[row.coil.n] = Object.assign(L.C[row.coil.n] || {}, { preset: Math.max(0, parseInt(e.target.value, 10) || 0) }); }));
    on('ldV', 'change', (e) => mod(() => { const k = Math.min(s.k, 4); row.v[k] = e.target.checked ? 1 : 0; if (e.target.checked && s.r >= L.rows.length - 1) L.rows.push(LD.newRow()); }));
    on('ldCom', 'change', (e) => mod(() => { row.com = e.target.value.trim(); }, true));
    on('ldInsA', 'click', () => mod(() => { L.rows.splice(s.r, 0, LD.newRow()); s.r++; }));
    on('ldInsB', 'click', () => mod(() => { L.rows.splice(s.r + 1, 0, LD.newRow()); }));
    on('ldDelC', 'click', () => mod(() => { if (s.k < 5) row.c[s.k] = null; else row.coil = null; }));
    on('ldDelR', 'click', () => mod(() => { L.rows.splice(s.r, 1); if (!L.rows.length) L.rows.push(LD.newRow()); if (s.r > 0 && s.r >= L.rows.length) s.r--; L.rows[L.rows.length - 1].v = [0, 0, 0, 0, 0]; }));
  }
  function key(e) {
    if (api.App.mode !== 'edit' || api.App.tab !== 'ladder' || !LD.isOn(api.App.model)) return false;
    const s = ed.sel, L = ld();
    if (e.key === 'Escape') { ed.tool = 'select'; render(); return true; }
    if (!s) return false;
    const mv = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key];
    if (mv) { e.preventDefault(); s.r = Math.max(0, Math.min(L.rows.length - 1, s.r + mv[0])); s.k = Math.max(0, Math.min(5, s.k + mv[1])); api.renderPanel(); render(); return true; }
    const row = L.rows[s.r];
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); api.pushUndo(); if (s.k < 5) row.c[s.k] = null; else row.coil = null; api.changed(); return true; }
    const k = e.key.toLowerCase();
    if ((k === 'n' || k === 'f') && s.k < 5) { api.pushUndo(); row.c[s.k] = { t: k === 'n' ? 'no' : 'nc', n: (row.c[s.k] && row.c[s.k].n) || '' }; autoLink(row); s.focus = !row.c[s.k].n; api.changed(); return true; }
    if (k === 'b') { api.pushUndo(); row.coil = { t: '[', n: (row.coil && row.coil.n) || '' }; autoLink(row); s.k = 5; s.focus = !row.coil.n; api.changed(); return true; }
    if (k === 'h' && s.k < 5) { api.pushUndo(); row.c[s.k] = { t: 'h' }; api.changed(); return true; }
    return false;
  }
  return { init: (a) => { api = a; build(); }, render, panelHTML, bindPanel, key, exportSVG, ed, draw };
})();
