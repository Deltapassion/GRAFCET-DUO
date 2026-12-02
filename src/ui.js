/* =====================================================================
   GRAFCET DUO — interface
   ===================================================================== */
(function () {
  'use strict';
  const VERSION = '1.1.0';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const esc = GC.esc;
  const FONT = '"Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
  const S = 23;            // demi-côté d'une étape
  const COL = { line: '#1f2937', act: '#16a34a', actFill: '#dcfce7', en: '#f59e0b', fire: '#16a34a', off: '#64748b', on: '#15803d', sel: '#2563eb', err: '#dc2626' };
  const _cv = document.createElement('canvas').getContext('2d');
  function tw(s, size, weight) { _cv.font = (weight || '') + ' ' + (size || 15) + 'px ' + FONT; return _cv.measureText(s).width; }

  // ------------------------------------------------------------------ état
  const App = {
    model: null, sel: null, tool: 'select', linkFrom: null,
    view: { x: -60, y: -30, k: 1 }, mode: 'edit', tab: 'grafcet', prog: 'eq',
    sim: null, comp: null, running: false, speed: 1, undo: [], redo: [], live: null,
  };
  function emptyModel() {
    return { title: 'Nouveau GRAFCET', pitch: 70, po: { devices: [], showGraf: true }, steps: [], transitions: [], mapping: { types: {}, zelio: {}, openplc: {}, arduino: {}, pullup: false, method: 'mem' } };
  }
  function exampleModel() {
    return {
      title: 'Chariot : 3 allers-retours', pitch: 70,
      steps: [
        { id: 's0', num: 0, x: 300, y: 80, initial: true, actions: ['C1:=0'] },
        { id: 's1', num: 1, x: 300, y: 220, actions: ['KM1'] },
        { id: 's2', num: 2, x: 300, y: 360, actions: ['C1+', 'H1'] },
        { id: 's3', num: 3, x: 300, y: 500, actions: ['KM2'] },
      ],
      transitions: [
        { id: 't1', num: 1, x: 300, y: 150, rec: '↑dcy·a', up: ['s0'], down: ['s1'] },
        { id: 't2', num: 2, x: 300, y: 290, rec: 'b', up: ['s1'], down: ['s2'] },
        { id: 't3', num: 3, x: 300, y: 430, rec: '3s/X2', up: ['s2'], down: ['s3'] },
        { id: 't4', num: 4, x: 220, y: 580, rec: 'a·C1<3', up: ['s3'], down: ['s1'] },
        { id: 't5', num: 5, x: 390, y: 580, rec: 'a·C1>=3', up: ['s3'], down: ['s0'] },
      ],
      mapping: { types: {}, zelio: {}, openplc: {}, arduino: {}, pullup: false, method: 'mem' },
    };
  }
  const uid = (p) => p + Math.random().toString(36).slice(2, 9);
  // projet GRAFCET ou projet programmé directement en ladder
  const isLd = () => LD.isOn(App.model);
  function compileM() { return isLd() ? LD.compile(App.model) : GC.compile(App.model); }
  function newSim() { return App.comp && App.comp.lang === 'ladder' ? new LD.Sim(App.comp) : new GC.Sim(App.comp); }
  const snap = (v) => Math.round(v / 10) * 10;
  const stepById = (id) => App.model.steps.find((s) => s.id === id);
  const trById = (id) => App.model.transitions.find((t) => t.id === id);

  // ------------------------------------------------------------------ projets ouverts (onglets)
  // chaque projet garde son modèle, son historique d'annulation et sa vue ; tous sont sauvegardés localement
  const isEmptyModel = (m) => !m.steps.length && !(LD.isOn(m) && m.ld && m.ld.rows.some((r) => r.coil || r.c.some(Boolean))) && !(m.po && m.po.devices.length) && !(m.schema && m.schema.items && m.schema.items.length);
  function syncCur() { const P = App.projects[App.cur]; if (!P) return; P.model = App.model; P.undo = App.undo; P.redo = App.redo; P.view = App.view; }
  function save() {
    try {
      syncCur();
      localStorage.setItem('grafcetduo.projects', JSON.stringify({ cur: App.cur, list: App.projects.map((P) => ({ id: P.id, min: !!P.min, model: P.model })) }));
    } catch (e) { /* stockage indisponible */ }
  }
  // au démarrage : page blanche ; le dernier travail enregistré reste récupérable
  // au démarrage : les projets de la dernière séance sont rouverts dans leurs onglets,
  // et une page blanche est ouverte devant
  function load() {
    let list = [];
    try {
      const s = localStorage.getItem('grafcetduo.projects');
      if (s) list = (JSON.parse(s).list || []).map((P) => ({ id: P.id || uid('P'), min: !!P.min, model: fixModel(P.model), undo: [], redo: [], view: null }));
      else {
        const o = localStorage.getItem('grafcetduo.model') || localStorage.getItem('grafcetduo.prev');
        if (o) list = [{ id: uid('P'), model: fixModel(JSON.parse(o)), undo: [], redo: [], view: null }];
      }
    } catch (e) { list = []; }
    list = list.filter((P) => !isEmptyModel(P.model));
    list.push({ id: uid('P'), model: emptyModel(), undo: [], redo: [], view: null });
    App.projects = list; App.cur = list.length - 1;
    return list[App.cur].model;
  }
  function activate(i) {
    const P = App.projects[i];
    App.cur = i; P.min = false;
    App.model = P.model; App.undo = P.undo || []; App.redo = P.redo || [];
    App.view = P.view || { x: -60, y: -30, k: 1 }; App.needFit = !P.view;
    App.sel = null; App.linkFrom = null; App.locks = {};
    $('#paneSujet').classList.remove('on');
    PO.resetRT();
    changed(); renderPanel(); renderProjects(true);
  }
  function switchProject(i) { if (i === App.cur || !App.projects[i]) return; closeInline(true); syncCur(); activate(i); }
  // ouvre un modèle dans un nouvel onglet (ou dans l'onglet courant s'il est encore vide)
  function openProject(model) {
    closeInline(true); syncCur();
    if (isEmptyModel(App.model) && !App.undo.length) { const P = App.projects[App.cur]; P.model = model; P.undo = []; P.redo = []; P.view = null; activate(App.cur); }
    else { App.projects.push({ id: uid('P'), model, undo: [], redo: [], view: null }); activate(App.projects.length - 1); }
    requestAnimationFrame(fitView);
  }
  function closeProject(i) {
    const P = App.projects[i]; if (!P) return;
    if (!isEmptyModel(P.model) && !confirm('Fermer le projet « ' + (P.model.title || 'sans titre') + ' » ?\n(Pensez à l\'enregistrer avant avec « Enregistrer ».)')) return;
    closeInline(true); syncCur();
    App.projects.splice(i, 1);
    if (!App.projects.length) App.projects.push({ id: uid('P'), model: emptyModel(), undo: [], redo: [], view: null });
    activate(Math.min(i <= App.cur ? Math.max(0, App.cur - (i < App.cur ? 1 : 0)) : App.cur, App.projects.length - 1));
  }
  function toggleMaxi() {
    const on = !document.body.classList.contains('maxi');
    document.body.classList.toggle('maxi', on);
    try { if (on && document.documentElement.requestFullscreen && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {}); else if (!on && document.fullscreenElement) document.exitFullscreen(); } catch (e) { /* rien */ }
    renderProjects(true); requestAnimationFrame(render);
  }
  let projKey = '';
  function renderProjects(force) {
    const maxi = document.body.classList.contains('maxi');
    const key = App.cur + '|' + maxi + '|' + App.projects.map((P, i) => (i === App.cur ? App.model.title : P.model.title) + (P.min ? '•' : '')).join('|');
    if (!force && key === projKey) return;
    projKey = key;
    $('#projbar').innerHTML = App.projects.map((P, i) => {
      const t = (i === App.cur ? App.model.title : P.model.title) || 'Sans titre';
      return '<div class="ptab3' + (i === App.cur ? ' on' : '') + (P.min ? ' min' : '') + '" data-pi="' + i + '" title="' + esc(t) + '"><span class="pt-name">' + esc(P.min ? t.slice(0, 2) : t) + '</span>' +
        (P.min ? '<button class="pt-b" data-pa="min" title="Agrandir l\'onglet">▭</button>' :
          '<button class="pt-b" data-pa="min" title="Réduire l\'onglet">–</button><button class="pt-b" data-pa="max" title="' + (maxi ? 'Quitter le plein écran' : 'Agrandir (plein écran)') + '">' + (maxi ? '❐' : '□') + '</button>') +
        '<button class="pt-b x" data-pa="close" title="Fermer ce projet">×</button></div>';
    }).join('') + '<button id="projAdd" title="Nouveau projet dans un nouvel onglet">＋</button>';
  }
  function bindProjects() {
    $('#projbar').addEventListener('click', (e) => {
      if (e.target.id === 'projAdd') { openProjectNew(); return; }
      const tab = e.target.closest('[data-pi]'); if (!tab) return;
      const i = +tab.dataset.pi, a = e.target.closest('[data-pa]');
      if (a && a.dataset.pa === 'close') { e.stopPropagation(); closeProject(i); return; }
      if (a && a.dataset.pa === 'min') { e.stopPropagation(); App.projects[i].min = !App.projects[i].min; save(); renderProjects(true); return; }
      if (a && a.dataset.pa === 'max') { e.stopPropagation(); if (i !== App.cur) switchProject(i); toggleMaxi(); return; }
      if (App.projects[i].min) { App.projects[i].min = false; save(); }
      if (i === App.cur) renderProjects(true); else switchProject(i);
    });
    document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && document.body.classList.contains('maxi')) { document.body.classList.remove('maxi'); renderProjects(true); requestAnimationFrame(render); } });
  }
  function openProjectNew() { closeInline(true); syncCur(); App.projects.push({ id: uid('P'), model: emptyModel(), undo: [], redo: [], view: null }); activate(App.projects.length - 1); }
  // suppression de la sélection, quel que soit l'onglet
  function deleteSelection() {
    if (!App.sel) { flash('Sélectionnez d\'abord l\'élément à supprimer.'); return; }
    if (App.mode !== 'edit') { flash('Passez en mode Édition pour supprimer.'); return; }
    if (App.sel.type === 'dev') { pushUndo(); App.model.po.devices = App.model.po.devices.filter((d) => d.id !== App.sel.id); App.sel = null; changed(); return; }
    if (App.sel.type === 'sch') { Schema.key({ key: 'Delete', preventDefault() {} }); return; }
    if (App.sel.type === 'ld') { LDUI.key({ key: 'Delete', preventDefault() {} }); return; }
    if (App.sel.type === 'step' || App.sel.type === 'trans') { closeInline(true); delSel(); }
  }
  function fixModel(m) {
    const e = emptyModel();
    m = Object.assign(e, m);
    m.mapping = Object.assign(emptyModel().mapping, m.mapping || {});
    m.po = m.po || { devices: [], showGraf: true };
    m.schema = m.schema || { items: [], wires: [] };
    if (m.lang === 'ladder') m.ld = LD.fix(m.ld);
    m.steps.forEach((s) => { s.actions = s.actions || []; });
    m.transitions.forEach((t) => { t.up = t.up || []; t.down = t.down || []; t.rec = t.rec || ''; });
    return m;
  }
  function pushUndo() { App.undo.push(JSON.stringify(App.model)); if (App.undo.length > 100) App.undo.shift(); App.redo = []; }
  function doUndo() { closeInline(true); if (!App.undo.length) return; App.redo.push(JSON.stringify(App.model)); App.model = JSON.parse(App.undo.pop()); changed(); }
  function doRedo() { if (!App.redo.length) return; App.undo.push(JSON.stringify(App.model)); App.model = JSON.parse(App.redo.pop()); changed(); }
  function changed(keepPanel) {
    App.comp = compileM();
    save();
    // en simulation ou en supervision, l'automate simulé repart du nouveau GRAFCET
    if (App.mode === 'sim') { App.sim = newSim(); App.locks = {}; PO.resetRT(); PO.step(0, App.sim, true); App.sim.cycle(0); keepPanel = false; }
    else if (App.mode === 'live' && App.live) { App.live.sim = newSim(); keepPanel = false; }
    render();
    if (!keepPanel) renderPanel();
    renderStatus();
  }

  // ------------------------------------------------------------------ dessin du GRAFCET
  // expression avec barres de négation dessinées et coloration en monitoring
  function exprSVG(segs, x0, base, size, probe, col) {
    const parts = [], ovl = [];
    let x = x0;
    segs.forEach((sg) => {
      let fill = col, bold = false;
      if (probe && sg.ref) { const v = refVal(probe, sg.ref); fill = v ? COL.on : COL.off; bold = !!v; }
      const w = tw(sg.t, size, bold ? '700' : '');
      parts.push('<text x="' + x.toFixed(1) + '" y="' + base + '" font-size="' + size + '" fill="' + fill + '"' + (bold ? ' font-weight="700"' : '') + ' xml:space="preserve">' + esc(sg.t) + '</text>');
      if (sg.ov) { const l = ovl[ovl.length - 1]; if (l && Math.abs(l[1] - x) < 0.01) l[1] = x + w; else ovl.push([x, x + w, col]); }
      x += w;
    });
    ovl.forEach(([a, b, c]) => parts.push('<path d="M' + (a + 0.5).toFixed(1) + ' ' + (base - size * 0.86).toFixed(1) + 'H' + (b - 0.5).toFixed(1) + '" stroke="' + c + '" stroke-width="1.3"/>'));
    return { svg: parts.join(''), w: x - x0 };
  }
  function plusHandle(kind, id, x, y, label) {
    return '<g data-kind="' + kind + '" data-id="' + id + '" style="cursor:pointer"><circle cx="' + x + '" cy="' + y + '" r="11" fill="' + COL.sel + '"/><path d="M' + (x - 5) + ' ' + y + 'H' + (x + 5) + 'M' + x + ' ' + (y - 5) + 'V' + (y + 5) + '" stroke="#fff" stroke-width="2.4"/><text x="' + (x + 17) + '" y="' + (y + 4) + '" font-size="12" fill="' + COL.sel + '">' + label + '</text></g>';
  }
  function actionLabel(a) {
    let p = null, err = false;
    try { p = GC.parseAction(a); } catch (e) { err = true; }
    let label = a, stored = false;
    if (p) {
      if (p.type === 'cond') label = p.name;
      else if (p.type === 'set') { label = p.name + ' := 1'; stored = true; }
      else if (p.type === 'reset') { label = p.name + ' := 0'; stored = true; }
      else if (p.type === 'inc') { label = p.name + ' := ' + p.name + ' + 1'; stored = true; }
      else if (p.type === 'creset') { label = p.name + ' := 0'; stored = true; }
      else label = p.name;
    }
    return { p, err, label, stored };
  }
  function actionLayout(s) {
    let x = s.x + S + 24;
    const boxes = (s.actions || []).filter((a) => a.trim()).map((a) => {
      const L = actionLabel(a);
      const w = Math.max(50, tw(L.label, 15) + 22 + (L.stored ? 12 : 0));
      const b = Object.assign({ x, w, src: a }, L);
      x += w;
      return b;
    });
    return { boxes, next: boxes.length ? x + 10 : x };
  }
  function drawGrafcet(model, probe, opts) {
    opts = opts || {};
    const P = [];
    const steps = model.steps, trs = model.transitions;
    const sb = {}; steps.forEach((s) => (sb[s.id] = s));
    const inc = {}, out = {};
    trs.forEach((t) => { t.down.forEach((id) => (inc[id] = (inc[id] || 0) + 1)); t.up.forEach((id) => (out[id] = (out[id] || 0) + 1)); });
    let minX = Infinity;
    steps.forEach((s) => (minX = Math.min(minX, s.x - S)));
    trs.forEach((t) => (minX = Math.min(minX, t.x - 16)));
    if (!isFinite(minX)) minX = 0;
    const edges = [];
    trs.forEach((t) => {
      t.up.forEach((id) => { const s = sb[id]; if (s) edges.push({ kind: 'st', s, t, fx: s.x, fy: s.y + S, tx: t.x, ty: t.y }); });
      t.down.forEach((id) => { const s = sb[id]; if (s) edges.push({ kind: 'ts', s, t, fx: t.x, fy: t.y, tx: s.x, ty: s.y - S }); });
    });
    const back = edges.filter((e) => e.ty <= e.fy + 6).sort((a, b) => b.ty - a.ty);
    const lw = 'stroke="' + COL.line + '" stroke-width="1.8" fill="none"';
    edges.forEach((e) => {
      if (back.includes(e)) return;
      let hy;
      if (e.kind === 'st') hy = e.t.up.length > 1 ? e.t.y - 14 : out[e.s.id] > 1 ? e.fy + 14 : (e.fy + e.ty) / 2;
      else hy = e.t.down.length > 1 ? e.t.y + 14 : inc[e.s.id] > 1 ? e.ty - 14 : (e.fy + e.ty) / 2;
      const d = e.fx === e.tx ? 'M' + e.fx + ' ' + e.fy + 'V' + e.ty : 'M' + e.fx + ' ' + e.fy + 'V' + hy + 'H' + e.tx + 'V' + e.ty;
      P.push('<path d="' + d + '" ' + lw + '/>');
    });
    // GRAFCET indépendants côte à côte : chacun ses remontées, à sa gauche
    const grp = {}; steps.forEach((s) => (grp[s.id] = s.id));
    const gf = (a) => (grp[a] === a ? a : (grp[a] = gf(grp[a])));
    trs.forEach((t) => { const ids = t.up.concat(t.down).filter((id) => sb[id]); ids.forEach((id) => { grp[gf(id)] = gf(ids[0]); }); });
    const gMin = {}, gIdx = {};
    steps.forEach((s) => { const g = gf(s.id); gMin[g] = Math.min(gMin[g] === undefined ? Infinity : gMin[g], s.x - S); });
    trs.forEach((t) => { const id = t.up.concat(t.down).find((x) => sb[x]); if (id) { const g = gf(id); gMin[g] = Math.min(gMin[g], t.x - 16); } });
    back.forEach((e) => {
      const g = gf(e.s.id), i = (gIdx[g] = (gIdx[g] === undefined ? -1 : gIdx[g]) + 1);
      const drop = 14 + i * 10, xs = (isFinite(gMin[g]) ? gMin[g] : minX) - 34 - i * 16, hy = e.ty - 14;
      P.push('<path d="M' + e.fx + ' ' + e.fy + 'V' + (e.fy + drop) + 'H' + xs + 'V' + hy + 'H' + e.tx + 'V' + e.ty + '" ' + lw + '/>');
      const my = (e.fy + drop + hy) / 2;
      P.push('<path d="M' + (xs - 5) + ' ' + (my + 6) + 'L' + xs + ' ' + (my - 4) + 'L' + (xs + 5) + ' ' + (my + 6) + 'Z" fill="' + COL.line + '"/>');
    });
    // doubles traits des divergences / convergences en ET
    trs.forEach((t) => {
      const dbl = (ids, y1, y2) => {
        const xs = ids.map((id) => sb[id] && sb[id].x).filter((x) => x !== undefined).concat([t.x]);
        const a = Math.min(...xs) - 10, b = Math.max(...xs) + 10;
        P.push('<path d="M' + a + ' ' + y1 + 'H' + b + 'M' + a + ' ' + y2 + 'H' + b + '" stroke="' + COL.line + '" stroke-width="1.8"/>');
      };
      if (t.down.length > 1) dbl(t.down, t.y + 14, t.y + 18);
      if (t.up.length > 1) dbl(t.up, t.y - 14, t.y - 18);
    });
    // transitions
    trs.forEach((t) => {
      let ast = null, err = null;
      try { ast = GC.parseExpr(t.rec); } catch (e) { err = e.message; }
      const st = probe && probe.trState[t.id];
      const barCol = st ? (st.en && st.rc ? COL.fire : st.en ? COL.en : COL.line) : COL.line;
      const sel = opts.sel && opts.sel.id === t.id;
      const lf = opts.linkFrom && opts.linkFrom.id === t.id;
      P.push('<g data-kind="trans" data-id="' + t.id + '" style="cursor:pointer">');
      const segs = ast ? GC.segments(ast) : [{ t: t.rec || '?', ov: false }];
      const ex = exprSVG(segs, t.x + 24, t.y + 5, 15, err ? null : probe, err ? COL.err : COL.line);
      const x = t.x + 24 + ex.w;
      const totalW = x - (t.x + 24);
      if (st && st.rc && !err) P.push('<rect x="' + (t.x + 20) + '" y="' + (t.y - 13) + '" width="' + (totalW + 8) + '" height="23" rx="4" fill="' + COL.actFill + '"/>');
      P.push('<rect x="' + (t.x - 22) + '" y="' + (t.y - 12) + '" width="' + (totalW + 50) + '" height="24" fill="transparent"/>');
      P.push(ex.svg);
      P.push('<path d="M' + (t.x - 15) + ' ' + t.y + 'H' + (t.x + 15) + '" stroke="' + barCol + '" stroke-width="4"/>');
      P.push('<text x="' + (t.x - 20) + '" y="' + (t.y + 4) + '" font-size="11" fill="#94a3b8" text-anchor="end">(' + t.num + ')</text>');
      if (sel || lf) P.push('<rect x="' + (t.x - 20) + '" y="' + (t.y - 14) + '" width="' + (totalW + 48) + '" height="28" rx="5" fill="none" stroke="' + COL.sel + '" stroke-width="1.5" stroke-dasharray="' + (lf ? '4 3' : '0') + '"/>');
      if (err && !probe) P.push('<title>' + esc(err) + '</title>');
      P.push('</g>');
    });
    // étapes et actions
    steps.forEach((s) => {
      const on = probe && probe.X.has(s.id);
      const sel = opts.sel && opts.sel.id === s.id;
      const lf = opts.linkFrom && opts.linkFrom.id === s.id;
      P.push('<g data-kind="step" data-id="' + s.id + '" style="cursor:pointer">');
      P.push('<rect x="' + (s.x - S) + '" y="' + (s.y - S) + '" width="' + 2 * S + '" height="' + 2 * S + '" fill="' + (on ? COL.actFill : '#fff') + '" stroke="' + (on ? COL.act : COL.line) + '" stroke-width="' + (on ? 2.6 : 1.8) + '"/>');
      if (s.initial) P.push('<rect x="' + (s.x - S + 4) + '" y="' + (s.y - S + 4) + '" width="' + (2 * S - 8) + '" height="' + (2 * S - 8) + '" fill="none" stroke="' + (on ? COL.act : COL.line) + '" stroke-width="1.5"/>');
      P.push('<text x="' + s.x + '" y="' + (s.y + 6) + '" font-size="17" font-weight="600" text-anchor="middle" fill="' + COL.line + '">' + s.num + '</text>');
      if (on) P.push('<circle cx="' + s.x + '" cy="' + (s.y + S - 8) + '" r="3.6" fill="' + COL.line + '"/>');
      if (sel || lf) P.push('<rect x="' + (s.x - S - 5) + '" y="' + (s.y - S - 5) + '" width="' + (2 * S + 10) + '" height="' + (2 * S + 10) + '" rx="4" fill="none" stroke="' + COL.sel + '" stroke-width="1.5" stroke-dasharray="' + (lf ? '4 3' : '0') + '"/>');
      P.push('</g>');
      // actions (chaque case est cliquable pour la modifier)
      const lay = actionLayout(s);
      const selStep = opts.sel && opts.sel.type === 'step' && opts.sel.id === s.id;
      if (lay.boxes.length) P.push('<path d="M' + (s.x + S) + ' ' + s.y + 'H' + (s.x + S + 24) + '" ' + lw + '/>');
      lay.boxes.forEach((b, i) => {
        const p = b.p;
        const actOn = probe && probe.active && probe.active[s.id + ':' + i];
        const editing = opts.editAct && opts.editAct.id === s.id && opts.editAct.i === i;
        P.push('<g data-kind="act" data-id="' + s.id + '" data-i="' + i + '" style="cursor:text">');
        P.push('<rect x="' + b.x + '" y="' + (s.y - 17) + '" width="' + b.w + '" height="34" fill="' + (actOn ? COL.actFill : '#fff') + '" stroke="' + (editing ? COL.sel : actOn ? COL.act : COL.line) + '" stroke-width="' + (editing ? 2.4 : 1.6) + '"/>');
        P.push('<text x="' + (b.x + b.w / 2 + (b.stored ? 6 : 0)) + '" y="' + (s.y + 5) + '" font-size="15" text-anchor="middle" fill="' + (b.err ? COL.err : COL.line) + '">' + esc(b.label) + '</text>');
        if (p && p.type === 'cond') {
          P.push('<path d="M' + (b.x + b.w / 2) + ' ' + (s.y - 17) + 'V' + (s.y - 27) + '" ' + lw + '/>');
          const segs = GC.segments(p.cond);
          const cw = exprSVG(segs, 0, 0, 13, null, COL.line).w;
          P.push(exprSVG(segs, b.x + b.w / 2 - cw / 2, s.y - 32, 13, probe, '#334155').svg);
        }
        if (b.stored) P.push('<path d="M' + (b.x + 7) + ' ' + (s.y + 13) + 'V' + (s.y + 2) + 'M' + (b.x + 4) + ' ' + (s.y + 6) + 'L' + (b.x + 7) + ' ' + (s.y + 1) + 'L' + (b.x + 10) + ' ' + (s.y + 6) + '" stroke="' + COL.line + '" stroke-width="1.3" fill="none"/>');
        P.push('</g>');
      });
      // poignées de construction (étape sélectionnée, en édition)
      if (selStep && !probe) {
        const ax = lay.next;
        const newEdit = opts.editAct && opts.editAct.id === s.id && opts.editAct.i === -1;
        P.push('<g data-kind="addact" data-id="' + s.id + '" style="cursor:pointer">');
        if (!lay.boxes.length) P.push('<path d="M' + (s.x + S) + ' ' + s.y + 'H' + ax + '" stroke="' + COL.sel + '" stroke-width="1.6" stroke-dasharray="4 3"/>');
        P.push('<rect x="' + ax + '" y="' + (s.y - 17) + '" width="' + (newEdit ? 140 : 96) + '" height="34" rx="3" fill="' + (newEdit ? '#fff' : '#eff6ff') + '" stroke="' + COL.sel + '" stroke-width="1.6" stroke-dasharray="5 3"/>');
        if (!newEdit) P.push('<text x="' + (ax + 48) + '" y="' + (s.y + 5) + '" font-size="14" text-anchor="middle" fill="' + COL.sel + '" font-weight="600">＋ action</text>');
        P.push('</g>');
        if (!model.transitions.some((t) => t.up.includes(s.id))) P.push(plusHandle('addnext', s.id, s.x, s.y + S + 26, 'transition + étape'));
      }
      if (!probe && opts.sel && opts.sel.type === 'trans') {
        const t = model.transitions.find((x) => x.id === opts.sel.id);
        if (t && !t.down.length) P.push(plusHandle('addstep', t.id, t.x, t.y + 26, 'étape'));
      }
    });
    return P.join('');
  }
  function bbox(model) {
    let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
    model.steps.forEach((s) => { a = Math.min(a, s.x - 120); b = Math.min(b, s.y - 60); c = Math.max(c, s.x + 60 + (s.actions || []).reduce((w, x) => w + tw(x, 15) + 30, 0)); d = Math.max(d, s.y + 60); });
    model.transitions.forEach((t) => { a = Math.min(a, t.x - 120); b = Math.min(b, t.y - 40); c = Math.max(c, t.x + 60 + tw(t.rec || '', 15)); d = Math.max(d, t.y + 60); });
    if (!isFinite(a)) return { x: 0, y: 0, w: 400, h: 300 };
    return { x: a, y: b, w: c - a, h: d - b };
  }
  function grafcetSVGStandalone(model, probe) {
    const bb = bbox(model);
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + bb.x + ' ' + bb.y + ' ' + bb.w + ' ' + bb.h + '" width="' + bb.w + '" height="' + bb.h + '" font-family=\'' + FONT + '\'><rect x="' + bb.x + '" y="' + bb.y + '" width="' + bb.w + '" height="' + bb.h + '" fill="#fff"/>' + drawGrafcet(model, probe) + '</svg>';
  }

  // valeur d'une référence (monitoring)
  function refVal(sim, ref) {
    if (!ref) return 0;
    switch (ref.k) {
      case 'var': return sim.val(ref.n);
      case 'edge': return sim.lastEdge[ref.key] ? 1 : 0;
      case 'timer': return sim.timerDone(ref.step, ref.ms);
      case 'cmp': return sim.cmpVal(ref.n, ref.cmp, ref.v);
      case 'X': return sim.X.has(ref.id) ? 1 : 0;
      case 'in': return sim.inputs[ref.n] ? 1 : 0;
      case 'val': return sim.vals[ref.n] ? 1 : 0;
      case 'T': { const s = sim.trState[ref.id]; return s && s.fire ? 1 : 0; }
      case 'timerRun': { const s = sim.c.byNum[ref.step]; return s && sim.X.has(s.id) ? 1 : 0; }
      case 'emem': return (ref.n in sim.inputs ? sim.prevIn[ref.n] : sim.prevVals[ref.n]) ? 1 : 0;
      case 'init': return sim.initDone ? 1 : 0;
      case 'aux': return ref.parts.every((c) => (refVal(sim, c.ref) ? !c.neg : c.neg)) ? 1 : 0;
    }
    return 0;
  }

  // ------------------------------------------------------------------ Ladder
  function drawLadder(lad, probe, compact) {
    const CW = 92, X0 = 70, ROW = 58, coilX = X0 + 5 * CW + 70, W = coilX + 130;
    const P = [];
    let y = 20;
    lad.rungs.forEach((r, ri) => {
      const top = y;
      P.push('<text x="' + X0 + '" y="' + (y + 12) + '" font-size="12" fill="#64748b" font-style="italic">' + esc(r.com) + '</text>');
      y += 26;
      const rows = r.br.length;
      const pw = [];
      r.br.forEach((b, bi) => {
        const yy = y + bi * ROW + 18;
        let powered = true;
        let x = 40;
        b.forEach((c, ci) => {
          const cx = X0 + ci * CW + 20;
          const v = probe ? refVal(probe, c.ref) : 0;
          const pass = c.neg ? !v : !!v;
          const wcol = probe && powered ? COL.on : COL.line;
          P.push('<path d="M' + x + ' ' + yy + 'H' + (cx - 7) + '" stroke="' + wcol + '" stroke-width="' + (probe && powered ? 2.6 : 1.6) + '"/>');
          const ccol = probe ? (pass ? COL.on : COL.line) : COL.line;
          if (probe && pass) P.push('<rect x="' + (cx - 7) + '" y="' + (yy - 12) + '" width="14" height="24" fill="' + COL.actFill + '"/>');
          P.push('<path d="M' + (cx - 7) + ' ' + (yy - 12) + 'V' + (yy + 12) + 'M' + (cx + 7) + ' ' + (yy - 12) + 'V' + (yy + 12) + '" stroke="' + ccol + '" stroke-width="2.2"/>');
          if (c.neg) P.push('<path d="M' + (cx - 10) + ' ' + (yy + 12) + 'L' + (cx + 10) + ' ' + (yy - 12) + '" stroke="' + ccol + '" stroke-width="1.8"/>');
          P.push('<text x="' + cx + '" y="' + (yy - 17) + '" font-size="13" font-weight="700" text-anchor="middle" fill="' + ccol + '">' + esc(c.neg ? c.lab.toLowerCase() : c.lab) + '</text>');
          if (!compact) P.push('<text x="' + cx + '" y="' + (yy + 27) + '" font-size="11" text-anchor="middle" fill="#64748b">' + esc(c.sym) + '</text>');
          powered = powered && pass;
          x = cx + 7;
        });
        const jx = coilX - 40;
        P.push('<path d="M' + x + ' ' + yy + 'H' + jx + '" stroke="' + (probe && powered ? COL.on : COL.line) + '" stroke-width="' + (probe && powered ? 2.6 : 1.6) + '"/>');
        pw.push(powered);
      });
      const any = pw.some(Boolean);
      const y0 = y + 18, yN = y + (rows - 1) * ROW + 18;
      if (rows > 1) P.push('<path d="M' + (coilX - 40) + ' ' + y0 + 'V' + yN + '" stroke="' + (probe && any ? COL.on : COL.line) + '" stroke-width="1.8"/>');
      P.push('<path d="M' + (coilX - 40) + ' ' + y0 + 'H' + (coilX - 13) + 'M' + (coilX + 13) + ' ' + y0 + 'H' + (coilX + 40) + '" stroke="' + (probe && any ? COL.on : COL.line) + '" stroke-width="' + (probe && any ? 2.6 : 1.6) + '"/>');
      const cv = probe ? refVal(probe, r.coil.ref) : 0;
      const ccol = probe && (any || cv) ? COL.on : COL.line;
      if (probe && cv) P.push('<circle cx="' + coilX + '" cy="' + y0 + '" r="12" fill="' + COL.actFill + '"/>');
      P.push('<path d="M' + (coilX - 6) + ' ' + (y0 - 13) + 'A 16 16 0 0 0 ' + (coilX - 6) + ' ' + (y0 + 13) + 'M' + (coilX + 6) + ' ' + (y0 - 13) + 'A 16 16 0 0 1 ' + (coilX + 6) + ' ' + (y0 + 13) + '" stroke="' + ccol + '" stroke-width="2.2" fill="none"/>');
      const inside = { S: 'S', R: 'R' }[r.coil.t] || '';
      if (inside) P.push('<text x="' + coilX + '" y="' + (y0 + 5) + '" font-size="13" font-weight="700" text-anchor="middle" fill="' + ccol + '">' + inside + '</text>');
      const clab = r.coil.t === '[' ? r.coil.lab : r.coil.t === 'S' || r.coil.t === 'R' ? r.coil.lab : r.coil.lab;
      P.push('<text x="' + coilX + '" y="' + (y0 - 18) + '" font-size="13" font-weight="700" text-anchor="middle" fill="' + ccol + '">' + esc(clab) + '</text>');
      if (!compact) P.push('<text x="' + coilX + '" y="' + (y0 + 28) + '" font-size="11" text-anchor="middle" fill="#64748b">' + esc(r.coil.sym) + '</text>');
      P.push('<text x="16" y="' + (y0 + 4) + '" font-size="11" fill="#94a3b8">' + String(ri + 1).padStart(3, '0') + '</text>');
      y += rows * ROW + 10;
      P.push('<path d="M' + (W - 40) + ' ' + (top + 26) + 'V' + (y - 6) + '" stroke="#cbd5e1" stroke-width="1"/>');
      P.push('<path d="M40 ' + (top + 26) + 'V' + (y - 6) + '" stroke="' + COL.line + '" stroke-width="3"/>');
    });
    return { svg: '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + (y + 10) + '" viewBox="0 0 ' + W + ' ' + (y + 10) + '" font-family=\'' + FONT + '\'>' + P.join('') + '</svg>', w: W, h: y + 10 };
  }

  // ------------------------------------------------------------------ rendu général
  function currentProbe() {
    if (App.mode === 'sim' && App.sim) return App.sim;
    if (App.mode === 'live' && App.live && App.live.sim) return App.live.sim;
    return null;
  }
  function render() {
    const probe = currentProbe();
    document.body.dataset.mode = App.mode;
    document.body.dataset.tab = App.tab;
    document.body.classList.toggle('ldproj', isLd());
    document.body.classList.toggle('withpo', App.tab === 'grafcet' && showPoPane());
    $('#bPoPane').style.display = PO.hasDevices() ? '' : 'none';
    $('#bPoPane').classList.toggle('on', showPoPane());
    $$('.tab').forEach((b) => b.classList.toggle('on', b.dataset.tab === App.tab));
    $$('.tool').forEach((b) => b.classList.toggle('on', b.dataset.tool === App.tool));
    $$('.mode').forEach((b) => b.classList.toggle('on', b.dataset.mode === App.mode));
    $('#docTitle').textContent = App.model.title;
    $('#gUndo').disabled = !App.undo.length; $('#gRedo').disabled = !App.redo.length;
    $('#gDel').disabled = !App.sel || App.mode !== 'edit';
    renderProjects();
    if (App.tab === 'grafcet') {
      const svg = $('#canvas');
      const r = svg.getBoundingClientRect();
      const v = App.view;
      svg.setAttribute('viewBox', v.x + ' ' + v.y + ' ' + r.width / v.k + ' ' + r.height / v.k);
      $('#scene').innerHTML = drawGrafcet(App.model, probe, App.mode === 'edit' ? { sel: App.sel, linkFrom: App.linkFrom, editAct: App.editAct } : {});
      $('#hint').textContent = hintText();
      $('#startBox').style.display = App.mode === 'edit' && !App.model.steps.length ? 'flex' : 'none';
      const rb = $('#resumeBtn');
      rb.style.display = App.prev ? '' : 'none';
      if (App.prev) rb.textContent = '↺ Reprendre le dernier travail : « ' + App.prev.title + ' »';
      if (showPoPane()) PO.renderPane($('#poSvg2'), probe);
      if (App.needFit && r.width > 50 && App.model.steps.length) { App.needFit = false; requestAnimationFrame(fitView); }
    } else if (App.tab === 'ladder') renderLadderTab(probe);
    else if (App.tab === 'prog') renderProgTab();
    else if (App.tab === 'map') renderMapTab();
    else if (App.tab === 'rac') Schema.render(probe);
    else if (App.tab === 'po' && typeof PO !== 'undefined') PO.render(probe);
  }
  function showPoPane() { return PO.hasDevices() && App.model.po.paneInGraf !== false; }
  function hintText() {
    if (App.mode !== 'edit') return App.mode === 'sim' ? 'Simulation : appuyez sur les boutons d\'entrée à droite. Les étapes actives sont en vert, les transitions validées en orange.' : 'Transfert et supervision : l\'état vient de la carte (Arduino, Pico ou Raspberry Pi) en temps réel.';
    switch (App.tool) {
      case 'init': return 'Cliquez à l\'endroit où poser l\'étape initiale.';
      case 'link': return App.linkFrom ? 'Outil Relier : cliquez maintenant sur l\'élément d\'arrivée (étape → étape crée la transition). Échap pour annuler.' : 'Outil Relier : cliquez sur l\'élément de départ. Pour modifier un élément, reprenez la flèche (Sélection) en haut à gauche.';
      default: return App.sel && App.sel.type === 'step' ? 'Cliquez sur « ＋ action » pour ajouter une action, sur une action pour la modifier · le ＋ rond ajoute la suite (ou Entrée)' : 'Cliquez sur une étape, une action ou une réceptivité pour la modifier · glissez pour déplacer · Suppr = effacer · molette = zoom';
    }
  }
  let ladCache = null;
  function ladder() {
    const key = JSON.stringify(App.model);
    if (!ladCache || ladCache.key !== key) ladCache = { key, lad: isLd() ? ldLadder() : GC.genLadder(App.comp, App.model.mapping, { method: App.model.mapping.method }) };
    return ladCache.lad;
  }
  // projet ladder : affectation des repères (un nom qui est déjà un repère de l'automate le garde : I1, Q2, M3…)
  function ldLadder() {
    const c = App.comp, mp = App.model.mapping;
    const model = GC.ZELIO_MODELS[mp.zelioModel] || GC.ZELIO_MODELS.generic;
    const ovr = Object.assign({}, mp.zelio || {});
    const used = new Set(Object.values(ovr));
    const take = (n, ok) => { const u = n.toUpperCase(); if (!ovr[n] && ok && !used.has(u)) { ovr[n] = u; used.add(u); } };
    c.inputs.forEach((n) => take(n, model.in ? model.in.includes(n.toUpperCase()) : /^I[1-9A-G]$/i.test(n)));
    c.outputs.forEach((n) => take(n, model.out ? model.out.includes(n.toUpperCase()) : /^[QO][1-9A-G]$/i.test(n)));
    c.internals.forEach((n) => take(n, /^M[1-9A-V]$/i.test(n)));
    const al = GC.allocate(Object.assign({}, c, { counters: [] }), Object.assign({}, mp, { zelio: ovr }), 'direct');
    al.mList = al.mList.filter((m) => m.m !== al.init); al.init = null;
    al.ld = LD.addresses(c, al, model);
    c.counters.forEach((n) => (al.counter[n] = { n: al.ld[n].slice(1), preset: (c.ld.C[n] || {}).preset || 0 }));
    const warn = al.limits && al.limits.length ? ['Pas assez de bornes sur ce modèle pour : ' + al.limits.join(', ')] : [];
    return { rungs: [], al, warn, lines: c.ld.rows.filter((r) => r.coil || r.c.some(Boolean)).length, ld: true };
  }
  const ldAddr = () => (isLd() ? ladder().al.ld : null);
  function renderLadderTab(probe) {
    $('#vLad').classList.toggle('ldmode', isLd());
    if (isLd()) { LDUI.render(probe); const lad = ladder(); $('#ldInfo').innerHTML = lad.lines + ' lignes · ' + App.comp.inputs.length + ' entrées · ' + App.comp.outputs.length + ' sorties' + (lad.warn.length ? ' · <span class="warn">' + lad.warn.map(esc).join(' · ') + '</span>' : ''); return; }
    const lad = ladder();
    const d = drawLadder(lad, probe);
    $('#ladderView').innerHTML = d.svg;
    $('#ladInfo').innerHTML = lad.lines + ' lignes · ' + lad.al.mList.length + ' relais M' + (lad.warn.length ? ' · <span class="warn">' + lad.warn.map(esc).join(' · ') + '</span>' : '');
    $('#methodSel').value = App.model.mapping.method;
  }
  function renderProgTab() {
    $$('.ptab').forEach((b) => b.classList.toggle('on', b.dataset.p === App.prog));
    const c = App.comp;
    let html = '';
    if (c.errors.length) html += '<div class="errbox">' + c.errors.map((e) => '<div>⚠ ' + esc(e.where) + ' : ' + esc(e.msg) + '</div>').join('') + '</div>';
    if (isLd()) {
      const A = ladder().al.ld;
      if (App.prog === 'eq') html += '<div class="eqs">' + LD.equations(c) + '</div>';
      else if (App.prog === 'zelio') html += '<p class="note">Programme ladder avec les repères de l\'automate. Un contact à ouverture (NF) s\'écrit en minuscule (ex. i1). │ = liaison verticale.</p><pre class="code">' + esc(LD.gridText(c, A)) + '</pre>';
      else if (App.prog === 'st') html += '<p class="note">Programme IEC 61131-3 en texte structuré, à téléverser dans OpenPLC Runtime (page « Programs » → « Upload Program »).</p><pre class="code">' + esc(LD.genST(c, App.model.mapping, App.model.title)) + '</pre>';
      else if (App.prog === 'ino') html += XFER_NOTE('arduino') + '<pre class="code">' + esc(LD.genArduino(c, App.model.mapping, App.model.title)) + '</pre>';
      else if (App.prog === 'py' || App.prog === 'pico') html += XFER_NOTE(App.prog === 'py' ? 'pi' : 'pico') + '<pre class="code">' + esc(PY.generate(c, App.model.mapping, App.prog === 'py' ? 'pi' : 'pico', App.model.title).code) + '</pre>';
      else if (App.prog === 'rx') html += rxProgHTML(c);
      $('#progView').innerHTML = html;
      return;
    }
    if (App.prog === 'eq') html += '<div class="eqs">' + GC.equations(c) + '</div>';
    else if (App.prog === 'zelio') {
      const lad = ladder();
      html += '<p class="note">Notation Zelio : un contact à ouverture (NF) s\'écrit en minuscule (ex. <b>i1</b>). Saisissez les lignes dans l\'ordre, une bobine par ligne.</p><pre class="code">' + esc(lad.rungs.map((r, i) => '(' + String(i + 1).padStart(3, '0') + ') ' + r.com + '\n' + GC.zelioText(r)).join('\n\n')) + '</pre>';
    } else if (App.prog === 'st') html += '<p class="note">Programme IEC 61131-3 en texte structuré, à téléverser dans OpenPLC Runtime (page « Programs » → « Upload Program »).</p><pre class="code">' + esc(GC.genST(c, App.model.mapping, App.model.title)) + '</pre>';
    else if (App.prog === 'ino') html += XFER_NOTE('arduino') + '<pre class="code">' + esc(GC.genArduino(c, App.model.mapping, App.model.title)) + '</pre>';
    else if (App.prog === 'py' || App.prog === 'pico') html += XFER_NOTE(App.prog === 'py' ? 'pi' : 'pico') + '<pre class="code">' + esc(PY.generate(c, App.model.mapping, App.prog === 'py' ? 'pi' : 'pico', App.model.title).code) + '</pre>';
    else if (App.prog === 'rx') html += rxProgHTML(c);
    $('#progView').innerHTML = html;
  }
  // automate RX03T : boucles de commandes, fichier .mrx et transfert USB
  const rxRes = (c) => RX.compile(c || App.comp, App.model.mapping, App.model.title);
  function rxProgHTML(c) {
    const r = rxRes(c);
    const mp = App.model.mapping;
    let h = XFER_NOTE('rx');
    if (r.errors.length) h += '<div class="errbox">' + r.errors.map((e) => '<div><span>⚠ </span>' + esc(e) + '</div>').join('') + '</div>';
    if (r.warnings.length) h += '<div class="note">' + r.warnings.map((e) => '<div><span>⚠ </span>' + esc(e) + '</div>').join('') + '</div>';
    h += '<div class="xnote"><button class="rxMrx"' + (r.errors.length ? ' disabled' : '') + '>💾 Enregistrer le fichier .mrx</button><span>' + esc('Fichier à ouvrir dans le logiciel du constructeur (Controller Editor) pour le vérifier, le modifier ou le transférer avec son outil (RXSPC downloader).') + '</span></div>';
    if (mp.zelioModel !== 'RX03T') h += '<p class="note">' + esc('Pour choisir vous-même les repères (X00 à X07, Y00 à Y06), sélectionnez le modèle « Automate RX03T » dans l\'onglet Affectation, puis saisissez les repères dans la colonne Automate. Sinon ils sont attribués dans l\'ordre.') + '</p>';
    return h + (r.errors.length ? '' : '<pre class="code">' + esc(RX.listing(r, c)) + '</pre>');
  }
  function rxSaveMrx() {
    const r = rxRes();
    if (r.errors.length) { flash('⚠ ' + r.errors[0]); return; }
    download(fileBase() + '.mrx', RX.mrx(r, 'GD' + VERSION), 'application/octet-stream');
  }
  // note au-dessus du programme : le bouton « Transférer » évite tout logiciel extérieur
  function XFER_NOTE(t) {
    const txt = {
      arduino: 'Inutile de passer par le logiciel Arduino : le bouton « Transférer » traduit ce programme et l\'envoie directement dans l\'Arduino Uno ou Nano par le câble USB, puis la supervision démarre. Le sketch ci-dessous reste disponible pour étudier le code ou le modifier dans l\'IDE Arduino.',
      pico: 'Programme MicroPython pour le Raspberry Pi Pico (MicroPython doit être installé une fois sur le Pico : fichier .uf2 de micropython.org glissé sur le lecteur RPI-RP2). Le bouton « Transférer » l\'enregistre dans le Pico sous le nom main.py, par le câble USB ; il démarre ensuite tout seul à chaque mise sous tension.',
      pi: 'Programme Python pour le Raspberry Pi (bibliothèque gpiozero, déjà installée sur Raspberry Pi OS). Avec GRAFCET DUO installé sur le Raspberry Pi, le bouton « Transférer » l\'enregistre et le lance directement, avec la supervision.',
      rx: 'Programme pour l\'automate RX03T, traduit en boucles de commandes (Loop_01, Loop_02…). Le bouton « Transférer » l\'envoie directement par le câble USB, 24 V coupé : pendant le transfert, l\'automate est alimenté par l\'USB. Ensuite, débranchez le câble USB puis mettez le 24 V : le programme démarre (l\'automate ne fonctionne pas tant que l\'USB est branché).',
    }[t];
    return '<div class="xnote"><button class="pri xferGo" data-t="' + t + '">⬇ Transférer</button><span>' + esc(txt) + '</span></div>';
  }
  function progText() {
    const c = App.comp;
    if (App.prog === 'py' || App.prog === 'pico') return PY.generate(c, App.model.mapping, App.prog === 'py' ? 'pi' : 'pico', App.model.title).code;
    if (App.prog === 'rx') return RX.listing(rxRes(c), c);
    if (isLd()) {
      if (App.prog === 'zelio') return LD.gridText(c, ladder().al.ld);
      if (App.prog === 'st') return LD.genST(c, App.model.mapping, App.model.title);
      if (App.prog === 'ino') return LD.genArduino(c, App.model.mapping, App.model.title);
      return $('#progView').innerText;
    }
    if (App.prog === 'zelio') return ladder().rungs.map((r, i) => '(' + String(i + 1).padStart(3, '0') + ') ' + r.com + '\n' + GC.zelioText(r)).join('\n\n');
    if (App.prog === 'st') return GC.genST(c, App.model.mapping, App.model.title);
    if (App.prog === 'ino') return GC.genArduino(c, App.model.mapping, App.model.title);
    return $('#progView').innerText;
  }
  function renderMapTab() {
    const c = App.comp, mp = App.model.mapping, lad = ladder(), al = lad.al;
    const pins = GC.arduinoPins(c, mp), rpiP = PY.pins(c, mp, 'pi'), picoP = PY.pins(c, mp, 'pico');
    const row = (sym, role, z, zEdit, op, ard, extra, cmp, lck) => '<tr><td><b>' + esc(sym) + '</b></td><td>' + role + '</td><td>' + (zEdit ? '<input class="mz" data-n="' + esc(sym) + '" value="' + esc(z) + '">' : esc(z)) + '</td><td>' + (op !== null ? '<input class="mo" data-n="' + esc(sym) + '" value="' + esc(op) + '">' : '—') + '</td><td>' + (ard !== null ? '<input class="ma" data-n="' + esc(sym) + '" value="' + esc(ard) + '">' : '—') + '</td>' +
      '<td>' + (ard !== null ? '<input class="mr" data-n="' + esc(sym) + '" value="' + esc(rpiP[sym]) + '">' : '—') + '</td><td>' + (ard !== null ? '<input class="mq" data-n="' + esc(sym) + '" value="' + esc(picoP[sym]) + '">' : '—') + '</td><td>' + (extra || '') + '</td><td>' + (cmp || '') + '</td><td>' + (lck || '') + '</td></tr>';
    const typeSel = (n) => '<select class="mt" data-n="' + esc(n) + '"><option value="output"' + (c.outputs.includes(n) ? ' selected' : '') + '>Sortie</option><option value="internal"' + (c.internals.includes(n) ? ' selected' : '') + '>Bit interne</option></select>';
    const compSel = (n, isIn) => '<select class="mc" data-n="' + esc(n) + '">' + (isIn ? Raccord.IN_COMPS : Raccord.OUT_COMPS).map(([k, l]) => '<option value="' + k + '"' + (Raccord.compOf(mp, n, isIn) === k ? ' selected' : '') + '>' + esc(l) + '</option>').join('') + '</select>';
    const lockSel = (n) => {
      const cur = (mp.locks || {})[n];
      const others = c.outputs.filter((x) => x !== n);
      return '<select class="ml" data-n="' + esc(n) + '"><option value="">pas de verrouillage</option>' + others.map((o) => ['em', 'e'].map((k) => '<option value="' + k + ':' + esc(o) + '"' + (cur && cur.with === o && (k === 'em') === !!cur.meca ? ' selected' : '') + '>' + (k === 'em' ? 'verr. électrique + mécanique avec ' : 'verr. électrique avec ') + esc(o) + '</option>').join('')).join('') + '</select>';
    };
    let h = '<table class="map"><thead><tr><th>Symbole</th><th>Rôle</th><th>Automate</th><th>OpenPLC</th><th>Arduino</th><th title="Numéro GPIO (BCM) du Raspberry Pi">Raspberry Pi</th><th title="Numéro GP du Raspberry Pi Pico">Pico</th><th>Type</th><th>Composant (schéma)</th><th>Verrouillage</th></tr></thead><tbody>';
    c.inputs.forEach((n, i) => (h += row(n, al.model && al.model.analog && al.model.analog.includes(al.in[n]) ? 'Entrée <span class="warn">(analogique utilisée en TOR)</span>' : 'Entrée', al.in[n], true, (mp.openplc || {})[n] || '%IX' + Math.floor(i / 8) + '.' + (i % 8), pins[n], '', compSel(n, true))));
    c.outputs.forEach((n, i) => (h += row(n, 'Sortie', al.out[n], true, (mp.openplc || {})[n] || '%QX' + Math.floor(i / 8) + '.' + (i % 8), pins[n], typeSel(n), compSel(n, false), lockSel(n))));
    c.internals.forEach((n) => (h += row(n, 'Bit interne', al.internal[n], false, null, null, typeSel(n))));
    if (isLd()) (c.ldTimers || []).forEach((n) => { const d = c.ld.T[n] || {}; h += row(n, 'Temporisation', al.ld[n], false, null, null, 'type ' + (d.type || 'A') + ' · ' + GC.fmtMs(+d.ms || 0)); });
    c.timers.forEach((t) => { const z = al.timer[t.key]; h += row(GC.fmtMs(t.ms) + '/X' + t.step, 'Temporisation', 'TT' + z.n + ' / T' + z.n, false, null, null, 'consigne ' + GC.fmtMs(t.ms)); });
    c.counters.forEach((n) => { const z = al.counter[n]; h += row(n, 'Compteur', isLd() ? al.ld[n] : 'CC' + z.n + ' / C' + z.n, false, null, null, 'présélection ' + (z.preset || 0)); });
    h += '</tbody></table>';
    if (!isLd() || al.mList.length) h += '<h4>Relais auxiliaires M utilisés (' + al.mList.length + ')</h4><div class="mlist">' + al.mList.map((m) => '<span><b>' + m.m + '</b> ' + esc(m.what) + '</span>').join('') + '</div>';
    $('#mapView').innerHTML = h;
    $('#pullup').checked = !!mp.pullup;
    $('#reserveAn').checked = !!mp.reserveAnalog;
    const zm = GC.ZELIO_MODELS[mp.zelioModel || 'generic'];
    $('#resLab').style.display = zm.analog ? '' : 'none';
    if (zm.analog) $('#anList').textContent = zm.analog.join(', ');
    $('#zModel').innerHTML = Object.keys(GC.ZELIO_MODELS).map((k) => '<option value="' + k + '"' + ((mp.zelioModel || 'generic') === k ? ' selected' : '') + '>' + esc(GC.ZELIO_MODELS[k].label) + '</option>').join('');
    if (lad.warn.length) $('#mapView').insertAdjacentHTML('afterbegin', '<div class="errbox">' + lad.warn.map(esc).join('<br>') + '</div>');
    $$('#mapView input.mz').forEach((el) => el.addEventListener('change', () => { pushUndo(); setMap('zelio', el.dataset.n, el.value.trim().toUpperCase()); }));
    $$('#mapView input.mo').forEach((el) => el.addEventListener('change', () => { pushUndo(); setMap('openplc', el.dataset.n, el.value.trim()); }));
    $$('#mapView input.ma').forEach((el) => el.addEventListener('change', () => { pushUndo(); setMap('arduino', el.dataset.n, el.value.trim()); }));
    $$('#mapView input.mr').forEach((el) => el.addEventListener('change', () => { pushUndo(); setMap('rpi', el.dataset.n, el.value.trim().replace(/^GPIO/i, '')); }));
    $$('#mapView input.mq').forEach((el) => el.addEventListener('change', () => { pushUndo(); setMap('pico', el.dataset.n, el.value.trim().replace(/^GP/i, '')); }));
    $$('#mapView select.mc').forEach((el) => el.addEventListener('change', () => { pushUndo(); setMap('comp', el.dataset.n, el.value); }));
    $$('#mapView select.ml').forEach((el) => el.addEventListener('change', () => { pushUndo(); setLock(el.dataset.n, el.value); }));
    $$('#mapView select.mt').forEach((el) => el.addEventListener('change', () => { pushUndo(); setMap('types', el.dataset.n, el.value); }));
  }
  function renderCorrige(probe) {
    const mp = App.model.mapping;
    const sel = $('#racSupply');
    if (!sel.options.length) sel.innerHTML = Raccord.SUPPLIES.map(([k, l]) => '<option value="' + k + '">' + esc(l) + '</option>').join('');
    sel.value = mp.outSupply || 'tr230';
    const r = Raccord.draw(App.comp, mp, ladder().al, probe, App.model.title);
    $('#racView').innerHTML = r.svg;
  }
  // appui sur un bouton du schéma pendant la simulation
  function pressInput(v, down, nf) {
    if (App.mode !== 'sim' || !App.sim || !(v in App.sim.inputs)) return false;
    if (PO.driven().has(v)) { if (!PO.pressVar(v, down)) return false; }
    else App.sim.inputs[v] = (nf ? !down : down) ? 1 : 0;
    PO.step(0, App.sim, true); App.sim.cycle(0); refresh();
    return true;
  }
  function setLock(n, v) {
    const L = (App.model.mapping.locks = App.model.mapping.locks || {});
    const old = L[n] && L[n].with;
    if (old && L[old] && L[old].with === n) delete L[old];
    delete L[n];
    if (v) {
      const [kind, other] = v.split(':');
      const meca = kind === 'em';
      if (L[other] && L[other].with && L[other].with !== n) { const o2 = L[other].with; if (L[o2] && L[o2].with === other) delete L[o2]; }
      L[n] = { with: other, meca }; L[other] = { with: n, meca };
    }
    changed();
  }
  function setMap(kind, n, v) {
    const m = App.model.mapping;
    m[kind] = m[kind] || {};
    if (v) m[kind][n] = v; else delete m[kind][n];
    changed();
  }

  // ------------------------------------------------------------------ panneau de droite
  function renderPanel() {
    const p = $('#panel');
    if (App.mode !== 'edit') { p.innerHTML = monitorPanel(); bindMonitor(); return; }
    const sel = App.sel;
    if (sel && sel.type === 'dev') { const h = PO.panelHTML(sel.id); if (h) { p.innerHTML = h; PO.bindPanel(sel.id); return; } }
    if (sel && sel.type === 'ld' && App.tab === 'ladder' && isLd()) { const h = LDUI.panelHTML(); if (h) { p.innerHTML = h; LDUI.bindPanel(); return; } }
    if (sel && sel.type === 'sch') { const h = Schema.panelHTML(sel.id); if (h) { p.innerHTML = h; Schema.bindPanel(sel.id); return; } }
    if (sel && sel.type === 'step' && stepById(sel.id)) { p.innerHTML = stepPanel(stepById(sel.id)); bindStep(stepById(sel.id)); return; }
    if (sel && sel.type === 'trans' && trById(sel.id)) { p.innerHTML = transPanel(trById(sel.id)); bindTrans(trById(sel.id)); return; }
    p.innerHTML = docPanel(); bindDoc();
  }
  function issuesHTML() {
    const c = App.comp;
    if (!c.errors.length && !c.warnings.length) return '<div class="ok">✓ GRAFCET cohérent</div>';
    return c.errors.map((e) => '<div class="err">⚠ ' + esc(e.where) + ' : ' + esc(e.msg) + '</div>').join('') + c.warnings.map((w) => '<div class="warn">• ' + esc(w) + '</div>').join('');
  }
  function docPanel() {
    if (isLd()) {
      const c = App.comp, iss = c.errors.map((e) => '<div class="err">⚠ ' + esc(e.where) + ' : ' + esc(e.msg) + '</div>').join('') + c.warnings.map((w) => '<div class="warn"><span>•</span> ' + esc(w.where) + ' : ' + esc(w.msg) + '</div>').join('');
      return '<h3 class="nm">Programme ladder</h3><label>Titre<input id="pTitle" value="' + esc(App.model.title) + '"></label>' +
        '<p class="small">Ce projet est programmé directement en langage à contacts, comme dans Zelio Soft, Crouzet Soft ou LOGO! Soft Comfort.</p>' +
        '<div class="row"><button id="bToGraf">↩ Revenir au GRAFCET</button></div>' + PO.nomenclatureHTML() +
        '<h3>Vérification</h3>' + (iss || '<div class="ok">✓ Programme cohérent</div>') +
        '<h3>Aide-mémoire</h3><div class="help"><b>Contacts</b> : <code>┤ ├</code> à fermeture (NO), <code>┤/├</code> à ouverture (NF, écrit en minuscule sur le Zelio).<br>' +
        '<b>Liaisons</b> : horizontale pour relier les cases ; verticale pour mettre en parallèle (OU) avec la ligne du dessous.<br>' +
        '<b>Bobines</b> : <code>( )</code> contacteur, <code>(S)</code> / <code>(R)</code> mise à 1 / à 0, <code>(↑)</code> télérupteur.<br>' +
        '<b>Temporisation</b> : bobine <code>TT</code> (commande) et contact <code>T1</code> du même nom.<br><b>Compteur</b> : <code>CC</code> compte, <code>RC</code> remet à zéro, contact <code>C1</code> = présélection atteinte.<br>' +
        '<b>Variables</b> : un nom utilisé seulement en contact est une entrée ; une bobine est une sortie (M1, B1… = bit interne). Vous pouvez écrire directement les repères de l\'automate (I1, Q1, M1).<br>' +
        'L\'automate exécute les lignes de haut en bas à chaque cycle.</div>';
    }
    return '<h3 class="nm">GRAFCET</h3>' +
      '<label>Titre<input id="pTitle" value="' + esc(App.model.title) + '"></label>' +
      '<label>Espacement vertical pour « ajouter la suite » <span id="pitchV">' + App.model.pitch + '</span> px<input id="pPitch" type="range" min="50" max="160" step="10" value="' + App.model.pitch + '"></label>' +
      '<div class="row"><button id="bSpread">↕ Aérer tout le GRAFCET</button><button id="bTight">Resserrer</button></div>' +
      PO.nomenclatureHTML() +
      '<h3>Vérification</h3>' + issuesHTML() +
      '<h3>Aide-mémoire</h3><div class="help">' +
      '<b>Réceptivités</b><br><code>a·b</code> ou <code>a.b</code> : ET &nbsp; <code>a+b</code> : OU &nbsp; <code>/a</code> : NON (barre)<br>' +
      '<code>↑a</code> (ou <code>^a</code>) front montant, <code>↓a</code> front descendant<br>' +
      '<code>5s/X2</code> : 5 s après l\'activation de X2 &nbsp; <code>X3</code> : étape 3 active<br>' +
      '<code>C1>=3</code> : compteur &nbsp; <code>=1</code> : toujours vraie<br><br>' +
      '<b>Actions</b> (une par case, bouton « ＋ action »)<br><code>KM1</code> continue &nbsp; <code>KM1 si a</code> conditionnelle<br>' +
      '<code>KM1:=1</code> / <code>KM1:=0</code> mémorisées à l\'activation<br><code>C1+</code> compter &nbsp; <code>C1:=0</code> remise à zéro<br>' +
      'Une variable commençant par M ou B est un bit interne.</div>';
  }
  function bindDoc() {
    const tg = $('#bToGraf'); if (tg) tg.addEventListener('click', () => setLang('grafcet'));
    if (isLd()) { $('#pTitle').addEventListener('change', (e) => { pushUndo(); App.model.title = e.target.value || 'Ladder'; changed(); }); PO.bindNomenclature && PO.bindNomenclature(); return; }
    $('#pTitle').addEventListener('change', (e) => { pushUndo(); App.model.title = e.target.value || 'GRAFCET'; changed(); });
    $('#pPitch').addEventListener('input', (e) => { App.model.pitch = +e.target.value; $('#pitchV').textContent = e.target.value; save(); });
    $('#bSpread').addEventListener('click', () => scaleY(1.25));
    $('#bTight').addEventListener('click', () => scaleY(0.8));
  }
  function scaleY(f) {
    const m = App.model;
    const ys = m.steps.map((s) => s.y).concat(m.transitions.map((t) => t.y));
    if (!ys.length) return;
    pushUndo();
    const y0 = Math.min(...ys);
    m.steps.forEach((s) => (s.y = snap(y0 + (s.y - y0) * f)));
    m.transitions.forEach((t) => (t.y = snap(y0 + (t.y - y0) * f)));
    changed();
  }
  function stepPanel(s) {
    const c = App.comp;
    const errs = c.errors.filter((e) => e.id === s.id);
    return '<h3 class="nm">Étape X' + s.num + '</h3>' +
      '<div class="row"><label class="sm">Numéro<input id="sNum" type="number" min="0" value="' + s.num + '"></label>' +
      '<label class="chk"><input id="sInit" type="checkbox"' + (s.initial ? ' checked' : '') + '> étape initiale</label></div>' +
      '<label>Actions (une par ligne)<textarea id="sActs" rows="4" placeholder="KM1&#10;H1 si /a&#10;C1+">' + esc((s.actions || []).join('\n')) + '</textarea></label>' +
      (errs.length ? errs.map((e) => '<div class="err">⚠ ' + esc(e.msg) + '</div>').join('') : '') +
      '<h3>Ajouter</h3>' +
      '<div class="row"><button id="bAddAct">＋ Action</button><button id="bAddTr">＋ Transition</button></div>' +
      '<div class="col"><button id="bNext" class="pri">＋ Transition et étape en dessous <kbd>Entrée</kbd></button>' +
      '<button id="bOU">⑂ Divergence en OU (2 branches)</button>' +
      '<div class="row"><select id="joinSel">' + App.model.steps.filter((x) => x.id !== s.id).sort((a, b) => a.num - b.num).map((x) => '<option value="' + x.id + '">X' + x.num + '</option>').join('') + '</select><button id="bJoin">→ Relier à cette étape</button></div>' +
      '<div class="small">« Relier » crée la transition entre les deux étapes (convergence en OU, reprise de séquence…).</div></div>' +
      '<h3>Liens</h3><div class="links">' + linksOfStep(s) + '</div>' +
      '<div class="row"><button id="bDel" class="danger">Supprimer l\'étape</button></div>';
  }
  function linksOfStep(s) {
    const ins = App.model.transitions.filter((t) => t.down.includes(s.id)).map((t) => 'arrive de t' + t.num);
    const outs = App.model.transitions.filter((t) => t.up.includes(s.id)).map((t) => 'part vers t' + t.num);
    return ins.concat(outs).map(esc).join('<br>') || '<i>aucun lien</i>';
  }
  function bindStep(s) {
    $('#sNum').addEventListener('change', (e) => { pushUndo(); s.num = Math.max(0, parseInt(e.target.value, 10) || 0); changed(); });
    $('#sInit').addEventListener('change', (e) => { pushUndo(); s.initial = e.target.checked; changed(); });
    const ta = $('#sActs');
    ta.addEventListener('focus', () => pushUndo());
    ta.addEventListener('input', () => { s.actions = ta.value.split('\n'); changed(true); });
    ta.addEventListener('blur', () => { s.actions = ta.value.split('\n').map((x) => x.trim()).filter(Boolean); changed(); });
    $('#bNext').addEventListener('click', () => addNext(s));
    $('#bAddAct').addEventListener('click', () => openActEditor(s.id, -1));
    $('#bAddTr').addEventListener('click', () => addTransOnly(s));
    $('#bOU').addEventListener('click', () => addOU(s));
    $('#bJoin').addEventListener('click', () => { const id = $('#joinSel').value; if (!id) return; pushUndo(); connect({ type: 'step', id: s.id }, { type: 'step', id }); changed(); openInline(App.sel); });
    $('#bDel').addEventListener('click', delSel);
  }
  function transPanel(t) {
    const c = App.comp;
    const errs = c.errors.filter((e) => e.id === t.id);
    let prev = '';
    try { prev = GC.exprHTML(GC.parseExpr(t.rec)); } catch (e) { prev = '<span class="errt">' + esc(e.message) + '</span>'; }
    const opts = App.model.steps.slice().sort((a, b) => a.num - b.num).map((s) => '<option value="' + s.id + '">X' + s.num + '</option>').join('');
    return '<h3 class="nm">Transition t' + t.num + '</h3>' +
      '<label class="sm">Numéro<input id="tNum" type="number" min="0" value="' + t.num + '"></label>' +
      '<label>Réceptivité<input id="tRec" value="' + esc(t.rec) + '" placeholder="ex. dcy·a  ou  5s/X2" autocomplete="off" spellcheck="false"></label>' +
      '<div class="ins">' + ['·', '+', '/', '↑', '↓', '(', ')', 's/X', '≥'].map((k) => '<button data-ins="' + k + '">' + k + '</button>').join('') + '</div>' +
      '<div class="preview">' + prev + '</div>' +
      (errs.length ? errs.filter((e) => !/réceptivité|caractère|expression|parenthèse|front|nombre|valeur|élément/.test(e.msg)).map((e) => '<div class="err">⚠ ' + esc(e.msg) + '</div>').join('') : '') +
      '<h3>Ajouter</h3>' +
      '<div class="col"><button id="bNextS" class="pri">＋ Étape en dessous</button>' +
      '<button id="bET">⫴ Divergence en ET (2 branches)</button>' +
      '<div class="row"><select id="loopSel">' + opts + '</select><button id="bLoop">↺ Reboucler vers</button></div>' +
      '<div class="row"><select id="upSel">' + opts + '</select><button id="bUp">⫴ Ajouter en amont (ET)</button></div></div>' +
      '<h3>Liens</h3><div class="links">' +
      t.up.map((id) => { const s = stepById(id); return s ? '<span>amont X' + s.num + ' <a data-rm="up" data-id="' + id + '">✕</a></span>' : ''; }).join('<br>') + (t.up.length && t.down.length ? '<br>' : '') +
      t.down.map((id) => { const s = stepById(id); return s ? '<span>aval X' + s.num + ' <a data-rm="down" data-id="' + id + '">✕</a></span>' : ''; }).join('<br>') +
      '</div><div class="row"><button id="bDel" class="danger">Supprimer la transition</button></div>';
  }
  function bindTrans(t) {
    $('#tNum').addEventListener('change', (e) => { pushUndo(); t.num = Math.max(0, parseInt(e.target.value, 10) || 0); changed(); });
    const inp = $('#tRec');
    inp.addEventListener('focus', () => pushUndo());
    inp.addEventListener('input', () => { t.rec = inp.value; changed(true); updPreview(t); });
    inp.addEventListener('blur', () => changed());
    $$('.ins button').forEach((b) => b.addEventListener('mousedown', (e) => {
      e.preventDefault();
      let k = b.dataset.ins; if (k === '≥') k = '>=';
      if (k === 's/X') k = 's/X';
      const a = inp.selectionStart ?? inp.value.length, z = inp.selectionEnd ?? a;
      inp.value = inp.value.slice(0, a) + k + inp.value.slice(z);
      inp.setSelectionRange(a + k.length, a + k.length);
      t.rec = inp.value; changed(true); updPreview(t); inp.focus();
    }));
    $('#bNextS').addEventListener('click', () => addStepBelow(t));
    $('#bET').addEventListener('click', () => addET(t));
    $('#bLoop').addEventListener('click', () => { const id = $('#loopSel').value; if (!id) return; pushUndo(); if (!t.down.includes(id)) t.down.push(id); changed(); });
    $('#bUp').addEventListener('click', () => { const id = $('#upSel').value; if (!id) return; pushUndo(); if (!t.up.includes(id)) t.up.push(id); changed(); });
    $$('.links a').forEach((a) => a.addEventListener('click', () => { pushUndo(); const arr = t[a.dataset.rm]; arr.splice(arr.indexOf(a.dataset.id), 1); changed(); }));
    $('#bDel').addEventListener('click', delSel);
  }
  function updPreview(t) {
    let prev = '';
    try { prev = GC.exprHTML(GC.parseExpr(t.rec)); } catch (e) { prev = '<span class="errt">' + esc(e.message) + '</span>'; }
    $('.preview').innerHTML = prev;
  }

  // panneau de monitoring
  function monitorPanel() {
    const c = App.comp;
    const pr = currentProbe();
    const lad = ladder();
    const al = lad.al;
    const ardP = livePinLabels(c);
    let h = '';
    if (App.mode === 'sim') {
      h += '<div class="simbar"><button id="mRun" class="pri">' + (App.running ? '⏸ Pause' : '▶ Lancer') + '</button><button id="mStep">Pas à pas</button><button id="mReset">⟲ Init</button>' +
        '<select id="mSpeed">' + [0.25, 0.5, 1, 2, 5].map((v) => '<option value="' + v + '"' + (v === App.speed ? ' selected' : '') + '>×' + String(v).replace('.', ',') + '</option>').join('') + '</select></div>';
    } else {
      const busy = App.live && App.live.busy, tg = liveTarget(), L = App.live || {};
      const piOK = DESK && DESK.isPi;
      h += '<div class="simbar"><label class="small">Carte <select id="mTarget"' + (busy || L.port || L.piRun ? ' disabled' : '') + '>' +
        [['arduino', 'Arduino Uno / Nano'], ['pico', 'Raspberry Pi Pico'], ['pi', 'Raspberry Pi (celui-ci)'], ['rx', 'Automate RX03T']].map(([k, l]) => '<option value="' + k + '"' + (k === tg ? ' selected' : '') + (k === 'pi' && !piOK ? ' disabled' : '') + '>' + l + '</option>').join('') + '</select></label></div>';
      h += '<div class="simbar"><button id="mXfer" class="pri"' + (busy ? ' disabled' : '') + ' title="Traduit ce programme pour la carte choisie et l\'envoie directement, sans autre logiciel">⬇ Transférer</button>' +
        (tg === 'rx' ? '<button class="rxMrx">💾 Fichier .mrx</button></div>' : tg === 'pi' ? (L.piRun ? '<button id="mStop">⏹ Arrêter le programme</button>' : '') + '</div><div class="simbar"><label class="small"><input type="checkbox" id="mAuto"' + (piAuto() ? ' checked' : '') + '> Relancer ce programme à chaque démarrage du Raspberry Pi (même sans GRAFCET DUO)</label>' : '<button id="mConn"' + (busy ? ' disabled' : '') + '>' + (L.port ? '⏏ Déconnecter' : '🔌 Connecter') + '</button>') + '</div>' +
        (busy ? '<div class="xfer"><i style="width:' + Math.round((L.pct || 0) * 100) + '%"></i></div>' : '') +
        '<div class="small" id="liveInfo">' + esc(L.info || ({
          arduino: 'Branchez l\'Arduino (Uno ou Nano) par USB, puis cliquez sur « Transférer » : le programme est traduit et envoyé directement, la supervision démarre ensuite toute seule. « Connecter » suffit si le programme est déjà dans l\'Arduino (Chrome ou Edge).',
          pico: 'Branchez le Raspberry Pi Pico (avec MicroPython) par USB, puis cliquez sur « Transférer » : le programme est traduit en MicroPython, enregistré dans le Pico (main.py) et la supervision démarre. « Connecter » suffit si le programme est déjà dans le Pico.',
          pi: piOK ? 'Cliquez sur « Transférer » : le programme est traduit en Python et lancé sur ce Raspberry Pi (broches GPIO), avec la supervision.' : 'Le Raspberry Pi se programme depuis GRAFCET DUO installé sur le Raspberry Pi lui-même (version Linux ARM 64 bits).',
          rx: 'Automate RX03T : coupez le 24 V, branchez le câble USB (l\'automate est alors alimenté par l\'USB), cliquez sur « Transférer » (Chrome, Edge ou version installée) et choisissez « Rx-PLC ». Ensuite : débranchez l\'USB et mettez le 24 V pour lancer le programme. Pas de supervision : le RX03T ne transmet pas l\'état de ses entrées et sorties.',
        })[tg]) + '</div>';
    }
    if (c.errors.length) h += '<div class="err">⚠ Le GRAFCET contient des erreurs : la simulation peut être incomplète.</div>';
    h += '<h3>Entrées</h3><div class="ios">';
    const drv = PO.driven();
    c.inputs.forEach((n) => {
      const v = pr && pr.inputs[n];
      h += '<div class="io"><button class="bp' + (v ? ' on' : '') + (drv.has(n) ? ' po' : '') + '" data-in="' + esc(n) + '"' + (App.mode === 'live' || drv.has(n) ? ' disabled' : '') + (drv.has(n) ? ' title="Actionné par la partie opérative"' : '') + '>' + esc(n) + (drv.has(n) ? ' <small>PO</small>' : '') + '</button><span class="addr">' + esc(App.mode === 'live' ? ardP[n] : al.in[n] || '') + '</span>' +
        (App.mode === 'sim' && !drv.has(n) ? '<label class="lock" title="Maintenir (commutateur)"><input type="checkbox" data-lock="' + esc(n) + '"' + (App.locks && App.locks[n] ? ' checked' : '') + '>🔒</label>' : '') + '</div>';
    });
    if (!c.inputs.length) h += '<i>aucune</i>';
    h += '</div><h3>Sorties</h3><div class="ios">';
    c.outputs.forEach((n) => { const v = pr && pr.vals[n]; h += '<div class="io"><span class="lamp' + (v ? ' on' : '') + '"></span><b>' + esc(n) + '</b><span class="addr">' + esc(App.mode === 'live' ? ardP[n] : al.out[n] || '') + '</span></div>'; });
    if (!c.outputs.length) h += '<i>aucune</i>';
    h += '</div>';
    if (c.internals.length) { h += '<h3>Bits internes</h3><div class="ios">'; c.internals.forEach((n) => { const v = pr && pr.vals[n]; h += '<div class="io"><span class="lamp sm' + (v ? ' on' : '') + '"></span>' + esc(n) + '<span class="addr">' + esc(al.internal[n] || '') + '</span></div>'; }); h += '</div>'; }
    if (c.ldTimers && c.ldTimers.length) {
      h += '<h3>Temporisations</h3>';
      c.ldTimers.forEach((n) => {
        const d = c.ld.T[n] || {}, t = pr && pr.tm && pr.tm[n] ? pr.tm[n] : { el: 0, q: 0 }, ms = +d.ms || 0;
        const pct = ms ? Math.min(100, (t.el / ms) * 100) : (t.q ? 100 : 0);
        h += '<div class="tim"><span>' + esc(n) + ' (' + (d.type || 'A') + ' ' + GC.fmtMs(ms) + ')</span><div class="bar"><i style="width:' + (t.q && (d.type || 'A') === 'A' ? 100 : pct) + '%"' + (t.q ? ' class="done"' : '') + '></i></div><span class="small">' + (t.el / 1000).toFixed(1).replace('.', ',') + ' s</span></div>';
      });
    }
    const rxLive = App.mode === 'live' && liveTarget() === 'rx';
    if (c.timers.length && !rxLive) {
      h += '<h3>Temporisations</h3>';
      c.timers.forEach((t) => {
        const el = pr ? pr.timerElapsed(t.step) : 0;
        const pct = Math.min(100, (el / t.ms) * 100);
        h += '<div class="tim"><span>T' + al.timer[t.key].n + ' ' + GC.fmtMs(t.ms) + '/X' + t.step + '</span><div class="bar"><i style="width:' + pct + '%"' + (pct >= 100 ? ' class="done"' : '') + '></i></div><span class="small">' + (el / 1000).toFixed(1).replace('.', ',') + ' s</span></div>';
      });
    }
    if (c.counters.length && !rxLive) { h += '<h3>Compteurs</h3>'; c.counters.forEach((n) => { h += '<div class="io"><b>' + esc(n) + '</b> = <span class="cnt">' + (pr ? pr.cnt[n] || 0 : 0) + '</span><span class="addr">C' + al.counter[n].n + ' (présél. ' + (al.counter[n].preset || 0) + ')</span></div>'; }); }
    if (!isLd() && !rxLive) h += '<h3>Étapes actives</h3><div class="small">' + (pr ? c.steps.filter((s) => pr.X.has(s.id)).map((s) => 'X' + s.num).join(', ') || '—' : '—') + '</div>';
    return h;
  }
  function bindMonitor() {
    const r = $('#mRun'); if (r) r.addEventListener('click', () => { App.running = !App.running; renderPanel(); });
    const st = $('#mStep'); if (st) st.addEventListener('click', () => { App.running = false; simAdvance(100); refresh(); });
    const rs = $('#mReset'); if (rs) rs.addEventListener('click', () => { App.sim = newSim(); App.locks = {}; PO.resetRT(); PO.step(0, App.sim, true); App.sim.cycle(0); refresh(); });
    const sp = $('#mSpeed'); if (sp) sp.addEventListener('change', (e) => { App.speed = +e.target.value; });
    const cn = $('#mConn'); if (cn) cn.addEventListener('click', () => (App.live && App.live.port ? disconnectSerial() : connectSerial()));
    const xf = $('#mXfer'); if (xf) xf.addEventListener('click', () => transferTo(liveTarget()));
    const mt = $('#mTarget'); if (mt) mt.addEventListener('change', () => { App.model.mapping.target = mt.value; if (mt.value === 'rx') rxModel(); App.live.info = ''; App.live.hash = null; save(); renderPanel(); });
    const ms = $('#mStop'); if (ms) ms.addEventListener('click', () => piStop());
    const ma = $('#mAuto'); if (ma) ma.addEventListener('change', async () => { const r = DESK && await DESK.pyAutostart(ma.checked); try { localStorage.setItem('grafcetduo.piauto', ma.checked ? '1' : ''); } catch (e) { /* rien */ } flash(r && r.ok ? (ma.checked ? 'Le programme se lancera au démarrage du Raspberry Pi.' : 'Démarrage automatique désactivé.') : 'Réglage impossible : ' + ((r && r.err) || '')); });
    $$('.bp').forEach((b) => {
      const n = b.dataset.in;
      const set = (v) => { if (!App.sim) return; App.sim.inputs[n] = v ? 1 : 0; App.sim.cycle(0); refresh(); };
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (App.locks && App.locks[n]) set(!App.sim.inputs[n]); else set(1); });
      const up = () => { if (!(App.locks && App.locks[n]) && App.sim && App.sim.inputs[n]) set(0); };
      b.addEventListener('pointerup', up); b.addEventListener('pointerleave', up);
    });
    $$('[data-lock]').forEach((c) => c.addEventListener('change', () => { App.locks = App.locks || {}; App.locks[c.dataset.lock] = c.checked; }));
  }
  function refresh() { render(); renderPanelLight(); }
  // mise à jour légère du panneau pendant la simulation (sans casser les boutons enfoncés)
  function renderPanelLight() {
    if (App.mode === 'edit') return;
    const pr = currentProbe(); if (!pr) return;
    $$('.bp').forEach((b) => b.classList.toggle('on', !!pr.inputs[b.dataset.in]));
    const tmp = document.createElement('div');
    tmp.innerHTML = monitorPanel();
    const keep = ['.ios .lamp', '.tim', '.cnt', '.small'];
    keep.forEach((sel) => { const a = $$(sel, $('#panel')), b = $$(sel, tmp); a.forEach((el, i) => { if (b[i]) el.outerHTML = b[i].outerHTML; }); });
  }

  // ------------------------------------------------------------------ actions d'édition
  const nextStepNum = () => App.model.steps.reduce((m, s) => Math.max(m, s.num + 1), 0);
  const nextTrNum = () => App.model.transitions.reduce((m, t) => Math.max(m, t.num + 1), 1);
  function newStep(x, y, initial) { const s = { id: uid('s'), num: nextStepNum(), x: snap(x), y: snap(y), initial: !!initial, actions: [] }; App.model.steps.push(s); return s; }
  function newTrans(x, y) { const t = { id: uid('t'), num: nextTrNum(), x: snap(x), y: snap(y), rec: '', up: [], down: [] }; App.model.transitions.push(t); return t; }
  function addNext(s) {
    pushUndo();
    const p = App.model.pitch;
    const nOut = App.model.transitions.filter((t) => t.up.includes(s.id)).length;
    const dx = nOut ? 180 * nOut : 0;
    const t = newTrans(s.x + dx, s.y + p); t.up.push(s.id);
    const s2 = newStep(s.x + dx, s.y + 2 * p); t.down.push(s2.id);
    App.sel = { type: 'trans', id: t.id };
    changed();
    openInline(App.sel);
  }
  function addTransOnly(s) {
    pushUndo();
    const p = App.model.pitch;
    const nOut = App.model.transitions.filter((t) => t.up.includes(s.id)).length;
    const t = newTrans(s.x + (nOut ? 180 * nOut : 0), s.y + p); t.up.push(s.id);
    App.sel = { type: 'trans', id: t.id };
    changed();
    openInline(App.sel);
  }
  function addOU(s) {
    pushUndo();
    const p = App.model.pitch;
    [-90, 90].forEach((dx) => { const t = newTrans(s.x + dx, s.y + p); t.up.push(s.id); const s2 = newStep(s.x + dx, s.y + 2 * p); t.down.push(s2.id); });
    changed();
  }
  function addStepBelow(t) {
    pushUndo();
    const s = newStep(t.x, t.y + App.model.pitch); t.down.push(s.id);
    App.sel = { type: 'step', id: s.id };
    changed();
    openActEditor(s.id, -1);
  }
  function addET(t) {
    pushUndo();
    [-110, 110].forEach((dx) => { const s = newStep(t.x + dx, t.y + App.model.pitch); t.down.push(s.id); });
    changed();
  }
  function delSel() {
    const sel = App.sel; if (!sel) return;
    pushUndo();
    if (sel.type === 'step') {
      App.model.steps = App.model.steps.filter((s) => s.id !== sel.id);
      App.model.transitions.forEach((t) => { t.up = t.up.filter((i) => i !== sel.id); t.down = t.down.filter((i) => i !== sel.id); });
    } else App.model.transitions = App.model.transitions.filter((t) => t.id !== sel.id);
    App.sel = null;
    changed();
  }
  function connect(a, b) {
    if (a.type === 'step' && b.type === 'trans') { const t = trById(b.id); if (!t.up.includes(a.id)) t.up.push(a.id); }
    else if (a.type === 'trans' && b.type === 'step') { const t = trById(a.id); if (!t.down.includes(b.id)) t.down.push(b.id); }
    else if (a.type === 'step' && b.type === 'step') {
      const s1 = stepById(a.id), s2 = stepById(b.id);
      const y = s2.y > s1.y ? (s1.y + s2.y) / 2 : s1.y + App.model.pitch;
      const t = newTrans(s1.x, y); t.up.push(s1.id); t.down.push(s2.id);
      App.sel = { type: 'trans', id: t.id };
    } else { flash('Une transition se relie à une étape, pas à une autre transition.'); return false; }
    return true;
  }
  function flash(msg) { const f = $('#flash'); f.textContent = msg; f.classList.add('on'); clearTimeout(flash.t); flash.t = setTimeout(() => f.classList.remove('on'), 2600); }

  // ------------------------------------------------------------------ édition directe sur le dessin
  let inl = null;
  function screenOf(wx, wy) { return { x: (wx - App.view.x) * App.view.k, y: (wy - App.view.y) * App.view.k }; }
  // garde l'éditeur entièrement visible dans la zone de dessin
  function clampBox(box) {
    const c = $('#grafWrap').getBoundingClientRect(), r = box.getBoundingClientRect();
    let x = r.left - c.left, y = r.top - c.top;
    if (x + r.width > c.width - 8) x = Math.max(8, c.width - r.width - 8);
    if (y + r.height > c.height - 8) y = Math.max(8, c.height - r.height - 8);
    if (x < 8) x = 8; if (y < 8) y = 8;
    box.style.left = x + 'px'; box.style.top = y + 'px';
  }
  function closeInline(commit) {
    const box = $('#inline');
    if (!inl) { box.style.display = 'none'; if (App.editAct) { App.editAct = null; render(); } return; }
    const cur = inl; inl = null;
    if (commit && cur.commit) cur.commit();
    App.editAct = null;
    box.style.display = 'none'; box.innerHTML = '';
    if (commit) changed();
  }
  function openInline(sel) {
    if (!sel || App.mode !== 'edit' || App.tab !== 'grafcet') return;
    closeInline(false);
    const box = $('#inline');
    if (sel.type === 'trans') {
      const t = trById(sel.id); if (!t) return;
      const p = screenOf(t.x + 20, t.y - 18);
      box.style.left = p.x + 'px'; box.style.top = p.y + 'px'; box.style.width = '300px';
      box.innerHTML = '<div class="il-h">Réceptivité de la transition (' + t.num + ')</div><input id="ilRec" spellcheck="false" autocomplete="off" placeholder="ex. dcy·a   5s/X2   ↑b"><div class="il-prev"></div><div class="il-k">Entrée = valider et passer à l\'étape suivante · ^ = front montant · / = barre</div>';
      const inp = $('#ilRec'); inp.value = t.rec;
      const before = JSON.stringify(App.model);
      const prev = () => { let h; try { h = GC.exprHTML(GC.parseExpr(inp.value)); } catch (e) { h = '<span class="errt">' + esc(e.message) + '</span>'; } $('#inline .il-prev').innerHTML = h; };
      inp.addEventListener('input', () => { t.rec = inp.value; App.comp = compileM(); render(); prev(); });
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault(); e.stopPropagation(); closeInline(true);
          const nxt = t.down.map(stepById).filter(Boolean)[0];
          if (nxt) { App.sel = { type: 'step', id: nxt.id }; render(); renderPanel(); if (!(nxt.actions || []).length) openActEditor(nxt.id, -1); }
        } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeInline(true); }
      });
      inl = { commit: () => { if (JSON.stringify(App.model) !== before) { App.undo.push(before); App.redo = []; } } };
      box.style.display = 'block'; clampBox(box); prev(); inp.focus(); inp.select();
    } else {
      const s = stepById(sel.id); if (!s) return;
      const p = screenOf(s.x + S + 18, s.y - S - 6);
      box.style.left = p.x + 'px'; box.style.top = p.y + 'px'; box.style.width = '270px';
      box.innerHTML = '<div class="il-h">Étape <input id="ilNum" type="number" min="0"> <label><input id="ilInit" type="checkbox" style="width:auto;display:inline"> initiale</label></div><textarea id="ilActs" rows="3" spellcheck="false" placeholder="Actions, une par ligne : KM1   H1 si /a   C1+"></textarea><div class="il-k">Tab = valider et ajouter la suite · Ctrl+Entrée = valider · Échap = fermer</div>';
      const num = $('#ilNum'), ini = $('#ilInit'), ta = $('#ilActs');
      num.value = s.num; ini.checked = !!s.initial; ta.value = (s.actions || []).join('\n');
      const before = JSON.stringify(App.model);
      const upd = () => { s.num = Math.max(0, parseInt(num.value, 10) || 0); s.initial = ini.checked; s.actions = ta.value.split('\n'); App.comp = compileM(); render(); };
      [num, ini, ta].forEach((el) => el.addEventListener('input', upd));
      ini.addEventListener('change', upd);
      const kd = (e) => {
        if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) { e.preventDefault(); e.stopPropagation(); closeInline(true); }
        else if (e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); closeInline(true); addNext(s); }
      };
      [num, ini, ta].forEach((el) => el.addEventListener('keydown', kd));
      inl = { commit: () => { s.actions = ta.value.split('\n').map((x) => x.trim()).filter(Boolean); if (JSON.stringify(App.model) !== before) { App.undo.push(before); App.redo = []; } } };
      box.style.display = 'block'; clampBox(box); ta.focus();
    }
  }

  // éditeur d'une case d'action, posé exactement sur la case
  function openActEditor(stepId, i) {
    const s = stepById(stepId); if (!s || App.mode !== 'edit') return;
    closeInline(false);
    s.actions = (s.actions || []).filter((a) => a.trim());
    App.editAct = { id: stepId, i };
    render();
    const lay = actionLayout(s);
    const b = i >= 0 ? lay.boxes[i] : { x: lay.next, w: 140, src: '' };
    const p = screenOf(b.x, s.y - 17);
    const box = $('#inline');
    box.style.left = (p.x - 10) + 'px'; box.style.top = (p.y - 10) + 'px';
    box.style.width = Math.max(250, b.w * App.view.k + 20) + 'px';
    box.innerHTML = '<input id="ilAct" spellcheck="false" autocomplete="off" placeholder="ex. KM1   H1 si /a   C1+"><div class="il-row">' +
      (i >= 0 ? '<button id="ilDel" class="danger" type="button">Supprimer</button>' : '') + '<span class="il-k">Entrée = valider · Tab = action suivante · Échap = fermer</span></div>';
    const inp = $('#ilAct'); inp.value = b.src;
    const before = JSON.stringify(App.model);
    let idx = i;
    const apply = () => {
      const v = inp.value.trim();
      if (idx >= 0) { if (v) s.actions[idx] = v; else { s.actions.splice(idx, 1); idx = -1; } }
      else if (v) { s.actions.push(v); idx = s.actions.length - 1; }
    };
    inl = { commit: () => { apply(); App.editAct = null; if (JSON.stringify(App.model) !== before) { App.undo.push(before); App.redo = []; } } };
    inp.addEventListener('input', () => {
      const v = inp.value.trim();
      if (idx >= 0 && v) s.actions[idx] = v;
      else if (idx < 0 && v) { s.actions.push(v); idx = s.actions.length - 1; App.editAct = { id: stepId, i: idx }; }
      App.comp = compileM(); render();
    });
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeInline(true); }
      else if (e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); const had = inp.value.trim(); closeInline(true); if (had) openActEditor(stepId, -1); }
    });
    const del = $('#ilDel');
    if (del) del.addEventListener('mousedown', (e) => { e.preventDefault(); inp.value = ''; closeInline(true); });
    box.style.display = 'block'; clampBox(box); inp.focus(); inp.select();
  }

  // ------------------------------------------------------------------ souris / clavier sur le canevas
  function world(e) {
    const r = $('#canvas').getBoundingClientRect();
    return { x: (e.clientX - r.left) / App.view.k + App.view.x, y: (e.clientY - r.top) / App.view.k + App.view.y };
  }
  let drag = null;
  function bindCanvas() {
    const svg = $('#canvas');
    svg.addEventListener('pointerdown', (e) => {
      e.preventDefault();   // évite que le clic ne retire le focus de l'éditeur qu'on ouvre
      if (document.activeElement && document.activeElement !== document.body && !$('#inline').contains(document.activeElement)) document.activeElement.blur();
      const g = e.target.closest('[data-kind]');
      const w = world(e);
      const el = g ? { type: g.dataset.kind, id: g.dataset.id } : null;
      if (App.mode !== 'edit' || e.button === 1) { drag = { pan: true, sx: e.clientX, sy: e.clientY, vx: App.view.x, vy: App.view.y }; svg.setPointerCapture(e.pointerId); return; }
      if (App.tool === 'link') {
        const lel = el && (el.type === 'act' || el.type === 'addact') ? { type: 'step', id: el.id } : el;
        if (!lel || lel.type === 'addnext' || lel.type === 'addstep') { App.linkFrom = null; render(); return; }
        if (!App.linkFrom) { App.linkFrom = lel; render(); return; }
        if (App.linkFrom.id === lel.id) { App.linkFrom = null; render(); return; }
        pushUndo();
        if (connect(App.linkFrom, lel)) {
          // lien fait : retour à l'outil Sélection, et si une transition vient d'être créée on saisit sa réceptivité
          App.linkFrom = null; App.tool = 'select';
          changed();
          if (App.sel && App.sel.type === 'trans') openInline(App.sel);
        }
        return;
      }
      if (el && el.type === 'act') {
        closeInline(true);
        App.sel = { type: 'step', id: el.id };
        render(); renderPanel();
        openActEditor(el.id, +g.dataset.i);
        return;
      }
      if (el && el.type === 'addact') { closeInline(true); App.sel = { type: 'step', id: el.id }; openActEditor(el.id, -1); return; }
      if (el && el.type === 'addnext') { closeInline(true); addNext(stepById(el.id)); return; }
      if (el && el.type === 'addstep') { closeInline(true); addStepBelow(trById(el.id)); return; }
      if (el) {
        closeInline(true);
        App.sel = el;
        const o = el.type === 'step' ? stepById(el.id) : trById(el.id);
        drag = { el: o, dx: w.x - o.x, dy: w.y - o.y, moved: false, snap: JSON.stringify(App.model) };
        svg.setPointerCapture(e.pointerId);
        render(); renderPanel();
        return;
      }
      if (App.tool === 'init') { pushUndo(); const s = newStep(w.x, w.y, true); App.sel = { type: 'step', id: s.id }; App.tool = 'select'; changed(); openActEditor(s.id, -1); return; }
      closeInline(true);
      App.sel = null;
      drag = { pan: true, sx: e.clientX, sy: e.clientY, vx: App.view.x, vy: App.view.y };
      svg.setPointerCapture(e.pointerId);
      render(); renderPanel();
    });
    svg.addEventListener('pointermove', (e) => {
      if (!drag) return;
      if (drag.pan) { App.view.x = drag.vx - (e.clientX - drag.sx) / App.view.k; App.view.y = drag.vy - (e.clientY - drag.sy) / App.view.k; render(); return; }
      const w = world(e);
      const nx = snap(w.x - drag.dx), ny = snap(w.y - drag.dy);
      if (nx !== drag.el.x || ny !== drag.el.y) {
        if (!drag.moved) { App.undo.push(drag.snap); App.redo = []; drag.moved = true; }
        drag.el.x = nx; drag.el.y = ny; render();
      }
    });
    const end = () => { const d = drag; drag = null; if (!d) return; if (d.moved) changed(true); else if (d.el && App.mode === 'edit' && App.tool === 'select' && App.sel && App.sel.type === 'trans') openInline(App.sel); };
    svg.addEventListener('pointerup', end);
    svg.addEventListener('pointercancel', end);
    svg.addEventListener('dblclick', (e) => {
      const g = e.target.closest('[data-kind]'); if (!g || App.mode !== 'edit') return;
      if (g.dataset.kind === 'trans') { App.tool = 'select'; App.linkFrom = null; App.sel = { type: 'trans', id: g.dataset.id }; render(); renderPanel(); openInline(App.sel); }
    });
    svg.addEventListener('wheel', (e) => {
      e.preventDefault();
      closeInline(true);
      const w = world(e);
      const k = Math.min(3, Math.max(0.3, App.view.k * (e.deltaY < 0 ? 1.12 : 1 / 1.12)));
      const r = svg.getBoundingClientRect();
      App.view.k = k;
      App.view.x = w.x - (e.clientX - r.left) / k;
      App.view.y = w.y - (e.clientY - r.top) / k;
      render();
    }, { passive: false });
  }
  // passage GRAFCET ⇄ programmation directe en ladder (le GRAFCET et le ladder sont tous deux conservés)
  function setLang(l) {
    if (App.mode !== 'edit') setMode('edit');
    pushUndo();
    if (l === 'ladder') {
      App.model.lang = 'ladder';
      App.model.ld = LD.fix(App.model.ld);
      if (!App.model.steps.length && (!App.model.title || App.model.title === 'Nouveau GRAFCET')) App.model.title = 'Programme ladder';
      App.tab = 'ladder'; App.sel = null; LDUI.ed.sel = { r: 0, k: 0 }; LDUI.ed.tool = 'no';
      flash('Programmation directe en ladder : choisissez un contact puis cliquez dans la grille.');
    } else { App.model.lang = 'grafcet'; App.tab = 'grafcet'; App.sel = null; App.needFit = true; }
    changed();
  }
  function fitView() {
    const r = $('#canvas').getBoundingClientRect();
    if (!App.model.steps.length) { App.view = { k: 1, x: 0, y: 0 }; render(); return; }
    const bb = bbox(App.model);
    const k = Math.min(1.2, Math.max(0.35, Math.min(r.width / (bb.w + 80), r.height / (bb.h + 80))));
    App.view = { k, x: bb.x - (r.width / k - bb.w) / 2, y: bb.y - 30 };
    render();
  }
  function bindKeys() {
    document.addEventListener('keydown', (e) => {
      const inField = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !inField) { e.preventDefault(); e.shiftKey ? doRedo() : doUndo(); return; }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y' && !inField) { e.preventDefault(); doRedo(); return; }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); saveFile(); return; }
      if (inField) { if (e.key === 'Escape') document.activeElement.blur(); return; }
      if (App.tab === 'rac' && Schema.key(e)) return;
      if (App.tab === 'ladder' && LDUI.key(e)) return;
      if (App.tab === 'po' && App.mode === 'edit' && App.sel && App.sel.type === 'dev' && e.key.toLowerCase() === 'r' && !e.ctrlKey && !e.metaKey) { if (PO.rotate(App.sel.id)) { e.preventDefault(); return; } }
      if (App.tab === 'po' && App.mode === 'edit' && App.sel && App.sel.type === 'dev' && (e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); pushUndo(); App.model.po.devices = App.model.po.devices.filter((d) => d.id !== App.sel.id); App.sel = null; changed(); return; }
      if (App.tab !== 'grafcet' || App.mode !== 'edit') return;
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); delSel(); }
      else if (e.key === 'Escape') { App.tool = 'select'; App.linkFrom = null; render(); }
      else if (e.key === 'Enter' && App.sel) { e.preventDefault(); if (App.sel.type === 'step') addNext(stepById(App.sel.id)); else addStepBelow(trById(App.sel.id)); }
      else { const m = { v: 'select', i: 'init', l: 'link' }[e.key.toLowerCase()]; if (m) { App.tool = m; App.linkFrom = null; render(); } }
    });
  }

  // ------------------------------------------------------------------ simulation / supervision
  let lastT = 0;
  // la partie opérative et l'automate avancent par petits pas (≤ 20 ms) : aucun capteur n'est « sauté »
  function simAdvance(total) {
    total = Math.min(total, 3000);
    const n = Math.max(1, Math.ceil(total / 20)), h = total / n;
    for (let i = 0; i < n; i++) { PO.step(h, App.sim, true); App.sim.cycle(h); }
  }
  function loop(ts) {
    const dt = lastT ? Math.min(200, ts - lastT) : 0;
    lastT = ts;
    if (App.mode === 'sim' && App.running && App.sim) {
      simAdvance(dt * App.speed);
      refresh();
    } else if (App.mode === 'live' && App.live && App.live.sim && App.tab === 'po') {
      PO.step(dt, App.live.sim, false);
      render();
    }
    requestAnimationFrame(loop);
  }
  function setMode(m) {
    if (m === App.mode) return;
    closeInline(true);
    if (App.mode === 'live' && m !== 'live') disconnectSerial();
    App.mode = m;
    App.linkFrom = null;
    if (m === 'sim') { App.comp = compileM(); App.sim = newSim(); App.running = true; App.locks = {}; PO.resetRT(); PO.step(0, App.sim, true); App.sim.cycle(0); }
    else { App.running = false; }
    if (m === 'live') { App.comp = compileM(); App.live = { sim: newSim(), info: '' }; }
    render(); renderPanel(); renderStatus();
  }
  // carte choisie pour le transfert et la supervision (mémorisée dans le projet)
  const DESK = typeof window !== 'undefined' && window.gdDesktop ? window.gdDesktop : null;
  function liveTarget() { const t = (App.model.mapping || {}).target || 'arduino'; return t === 'pi' && !(DESK && DESK.isPi) ? 'arduino' : t; }
  function livePinLabels(c) {
    const t = liveTarget();
    if (t === 'arduino') { const p = GC.arduinoPins(c, App.model.mapping), r = {}; Object.keys(p).forEach((k) => (r[k] = 'broche ' + p[k])); return r; }
    if (t === 'rx') { try { const al = RX.addresses(c, App.model.mapping); return Object.assign({}, al.in, al.out); } catch (e) { return {}; } }
    const p = PY.pins(c, App.model.mapping, t), r = {}; Object.keys(p).forEach((k) => (r[k] = (t === 'pico' ? 'GP' : 'GPIO') + p[k])); return r;
  }
  // empreinte du programme attendu dans la carte (comparée au champ H des trames)
  function liveHash() {
    try {
      const t = liveTarget();
      if (t === 'arduino') { const P = RT.build(App.comp, App.model.mapping); return P.errors.length ? null : P.hash; }
      if (t === 'rx') return null;
      return PY.generate(App.comp, App.model.mapping, t, App.model.title).hash;
    } catch (e) { return null; }
  }
  function xferError(m, board) {
    return /^OPEN/.test(m) ? 'Le port est déjà utilisé par un autre programme : fermez le moniteur série (IDE Arduino, Thonny…) et tout autre onglet GRAFCET DUO connecté, puis recommencez.'
      : /SYNC|réponse/.test(m) ? 'L\'Arduino ne répond pas au transfert : vérifiez le câble USB et le port choisi. Seuls l\'Arduino Uno et le Nano (ATmega328P) sont pris en charge ; pour un Nano, le transfert essaie aussi l\'ancien bootloader (57600 bauds). Débranchez puis rebranchez la carte et recommencez.'
        : /SIGNATURE/.test(m) ? 'Cette carte n\'est pas un Arduino Uno ou Nano (ATmega328P) : elle n\'est pas prise en charge pour le transfert direct (' + m + ').'
          : /REPL/.test(m) ? 'Le Pico ne répond pas : vérifiez que MicroPython est installé (fichier .uf2 de micropython.org glissé sur le lecteur RPI-RP2) et que le bon port est choisi, puis recommencez.'
            : /^PY /.test(m) ? 'Le Pico a refusé le programme : ' + m.slice(3)
              : /VERIFY/.test(m) ? 'Erreur de vérification après l\'écriture : recommencez le transfert (câble USB trop long ou de mauvaise qualité ?).'
                : 'Transfert impossible' + (board ? ' (' + board + ')' : '') + ' : ' + m;
  }
  const NOSERIAL = 'Ce navigateur ne gère pas le port série (Web Serial). Ouvrez GRAFCET DUO dans Chrome ou Edge, ou utilisez la version installée (Windows, Mac, Linux).';
  // transfert direct : traduction pour la carte choisie, envoi, puis supervision
  async function transferTo(t) {
    if (App.mode !== 'live') setMode('live');
    App.model.mapping.target = t;
    App.comp = compileM(); App.live.sim = newSim(); App.live.hash = null;
    if (t === 'pi') return piRun();
    if (t === 'rx') return rxTransfer();
    if (!('serial' in navigator)) { App.live.info = NOSERIAL; renderPanel(); return; }
    let P = null, code = null;
    if (t === 'arduino') { P = RT.build(App.comp, App.model.mapping); if (P.errors.length) { App.live.info = '⚠ ' + P.errors.join(' '); renderPanel(); return; } }
    else { const er = PY.check(App.comp, App.model.mapping, t); if (er.length) { App.live.info = '⚠ ' + er.join(' '); renderPanel(); return; } code = PY.generate(App.comp, App.model.mapping, t, App.model.title); }
    let port = App.live.port || App.live.lastPort;
    if (App.live.port) await disconnectSerial();
    try { if (!port) port = await navigator.serial.requestPort(); }
    catch (e) { App.live.info = 'Aucun port choisi : cliquez sur « Transférer » et choisissez le port de la carte (par exemple COM4).'; renderPanel(); return; }
    App.live.busy = true; App.live.pct = 0; App.live.info = 'Préparation…'; renderPanel();
    let last = 0;
    const prog = (f, txt) => { App.live.pct = f; App.live.info = txt; if (Date.now() - last > 120 || f >= 1) { last = Date.now(); renderPanelLight(); const b = $('.xfer i'); if (b) b.style.width = Math.round(f * 100) + '%'; } };
    try {
      if (t === 'arduino') await RT.transfer(port, P, prog); else await PY.transferPico(port, code.code, prog);
      App.live.busy = false; App.live.lastPort = port; App.live.hash = t === 'arduino' ? P.hash : code.hash;
      App.live.info = '✔ Programme transféré' + (P ? ' (' + P.size + ' octets)' : '') + '. Démarrage de la supervision…'; renderPanel();
      setTimeout(() => connectSerial(port), t === 'pico' ? 1200 : 400);
    } catch (e) {
      App.live.busy = false; App.live.lastPort = null;
      App.live.info = xferError(String(e && e.message || ''), t === 'pico' ? 'Pico' : 'Arduino'); renderPanel();
    }
  }
  // automate RX03T : modèle d'affectation, transfert USB HID
  function rxModel() { const mp = App.model.mapping; if (mp.zelioModel !== 'RX03T') { mp.zelioModel = 'RX03T'; mp.zelio = Object.fromEntries(Object.entries(mp.zelio || {}).filter(([, v]) => /^[XY]0[0-7]$/.test(v))); } }
  function rxError(m) {
    return m === 'NOHID' ? 'Ce navigateur ne gère pas les périphériques USB HID (WebHID). Ouvrez GRAFCET DUO dans Chrome ou Edge, ou utilisez la version installée (Windows, Mac, Linux).'
      : m === 'NODEV' ? 'Automate RX03T non choisi ou non détecté. Vérifiez le câble USB (un câble de données : certains câbles ne font que la charge ; celui d\'un Arduino convient). Branchez-le avec le 24 V coupé : l\'automate apparaît alors sous le nom « Rx-PLC ». Puis recommencez.'
        : /^(NOINFO|NOANSWER)/.test(m) ? 'L\'automate ne répond pas. Coupez le 24 V, débranchez puis rebranchez le câble USB, et recommencez (pendant le transfert, seul l\'USB alimente l\'automate). Fermez aussi le logiciel du constructeur s\'il est ouvert.'
          : /^TXERR/.test(m) ? 'L\'automate a refusé un paquet pendant l\'envoi (' + m + ') : recommencez le transfert.'
            : /NotAllowed|access|open/i.test(m) ? 'L\'automate est déjà utilisé par un autre programme (logiciel du constructeur, autre onglet) : fermez-le puis recommencez.'
              : 'Transfert impossible (RX03T) : ' + m;
  }
  async function rxTransfer() {
    rxModel();
    const r = rxRes();
    if (r.errors.length) { App.live.info = '⚠ ' + r.errors[0]; renderPanel(); return; }
    if (!(typeof navigator !== 'undefined' && 'hid' in navigator)) { App.live.info = rxError('NOHID'); renderPanel(); return; }
    App.live.busy = true; App.live.pct = 0; App.live.info = 'Recherche de l\'automate RX03T…'; renderPanel();
    let last = 0;
    const prog = (f, txt) => { App.live.pct = f; App.live.info = txt; if (Date.now() - last > 120 || f >= 1) { last = Date.now(); const b = $('.xfer i'); if (b) b.style.width = Math.round(f * 100) + '%'; const li = $('#liveInfo'); if (li) li.textContent = txt; } };
    try {
      const x = await RX.transfer(r, 'GD' + VERSION, prog);
      App.live.busy = false;
      App.live.info = '✔ Programme transféré dans l\'automate RX03T : ' + r.tasks.length + ' boucle(s). Débranchez maintenant le câble USB, puis mettez le 24 V : le programme démarre.';
    } catch (e) { App.live.busy = false; App.live.info = rxError(String(e && e.message || e || '')); }
    renderPanel();
  }
  // Raspberry Pi : GRAFCET DUO installé sur le Raspberry Pi lance le programme Python lui-même
  let piBound = false;
  async function piRun() {
    if (!(DESK && DESK.isPi)) { App.live.info = 'Le Raspberry Pi se programme depuis GRAFCET DUO installé sur le Raspberry Pi lui-même.'; renderPanel(); return; }
    const er = PY.check(App.comp, App.model.mapping, 'pi');
    if (er.length) { App.live.info = '⚠ ' + er.join(' '); renderPanel(); return; }
    const g = PY.generate(App.comp, App.model.mapping, 'pi', App.model.title);
    if (!piBound) {
      piBound = true;
      DESK.onLine((l) => { if (App.mode === 'live' && App.live && liveTarget() === 'pi') applyFrame(l); });
      DESK.onExit((r) => { if (!App.live) return; App.live.piRun = false; App.live.info = r && r.err ? '⚠ Le programme s\'est arrêté : ' + r.err : 'Programme arrêté.'; if (App.mode === 'live') renderPanel(); });
    }
    const r = await DESK.pyRun(g.code, App.model.title || 'programme');
    if (!r || !r.ok) { App.live.info = '⚠ Lancement impossible : ' + ((r && r.err) || 'erreur inconnue'); renderPanel(); return; }
    App.live.piRun = true; App.live.hash = g.hash;
    App.live.info = '✔ Programme lancé sur ce Raspberry Pi (' + r.file + '). En attente des trames…'; renderPanel();
  }
  function piAuto() { try { return !!localStorage.getItem('grafcetduo.piauto'); } catch (e) { return false; } }
  async function piStop() { if (DESK) await DESK.pyStop(); App.live.piRun = false; App.live.info = 'Programme arrêté.'; renderPanel(); }
  async function connectSerial(known) {
    if (!('serial' in navigator)) { App.live.info = NOSERIAL; renderPanel(); return; }
    try {
      const port = known || await navigator.serial.requestPort();
      await port.open({ baudRate: 115200 });
      App.live.lastPort = port;
      if (App.live.hash == null) App.live.hash = liveHash();
      App.live.port = port; App.live.info = 'Connecté. En attente des trames…'; renderPanel();
      const dec = new TextDecoderStream();
      port.readable.pipeTo(dec.writable).catch(() => {});
      const reader = dec.readable.getReader();
      App.live.reader = reader;
      let buf = '';
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += value;
        let i;
        while ((i = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, i); buf = buf.slice(i + 1); applyFrame(line); }
      }
    } catch (e) {
      const m = String(e && e.message || '');
      App.live.info = /open/i.test(m) ? 'Le port est déjà utilisé par un autre programme : fermez le moniteur série de l\'IDE Arduino (et tout autre onglet GRAFCET DUO connecté), ou débranchez puis rebranchez le câble USB, puis cliquez à nouveau sur « Connecter ».'
        : /No port selected|selected/i.test(m) ? 'Aucun port choisi : cliquez sur « Connecter » et choisissez le port de l\'Arduino (par exemple COM4).'
          : 'Connexion impossible : ' + m;
      App.live.port = null; renderPanel();
    }
  }
  async function disconnectSerial() {
    const L = App.live; if (!L || !L.port) return;
    try { if (L.reader) await L.reader.cancel(); } catch (e) { /* rien */ }
    try { await L.port.close(); } catch (e) { /* rien */ }
    L.port = null; L.info = 'Déconnecté.'; if (App.mode === 'live') renderPanel();
  }
  function applyFrame(line) {
    if (/^GD;.*PROG=AUCUN/.test(line)) { App.live.info = 'Le moteur GRAFCET DUO est dans l\'Arduino mais sans programme : cliquez sur « Transférer ».'; renderPanelLight(); return; }
    const f = GC.parseFrame(line); if (!f) return;
    const sim = App.live.sim, c = App.comp;
    const stale = f.H != null && App.live.hash != null && f.H !== App.live.hash;
    const okInfo = () => (stale ? '⚠ Le programme de la carte n\'est pas celui du dessin actuel (modifié depuis le transfert ?) : cliquez sur « Transférer » · ' : '') + 'Connecté · trame reçue à ' + new Date().toLocaleTimeString('fr-FR');
    if (c.lang === 'ladder') {
      if (f.X.length || f.I.length !== c.inputs.length) { App.live.info = '⚠ Les trames ne correspondent pas à ce programme : cliquez sur « Transférer » pour envoyer ce ladder dans la carte.'; renderPanelLight(); return; }
      c.inputs.forEach((n, i) => (sim.inputs[n] = f.I[i] ? 1 : 0));
      c.outputs.concat(c.internals).forEach((n, i) => (sim.vals[n] = f.V[i] ? 1 : 0));
      c.counters.forEach((n, i) => (sim.cnt[n] = f.C[i] || 0));
      c.ldTimers.forEach((n, i) => { if (sim.tm[n]) { sim.tm[n].q = f.T[i] ? 1 : 0; sim.tm[n].el = f.E[i] || 0; } });
      sim.showOnly = true; sim.scanView();
      App.live.info = okInfo();
      refresh(); return;
    }
    if (f.X.length !== c.steps.length || f.I.length !== c.inputs.length) { App.live.info = '⚠ Les trames ne correspondent pas à ce GRAFCET : cliquez sur « Transférer » pour envoyer ce dessin dans la carte.'; renderPanelLight(); return; }
    sim.time = performance.now();
    sim.X = new Set(c.steps.filter((s, i) => f.X[i]).map((s) => s.id));
    c.steps.forEach((s, i) => { sim.tAct[s.id] = sim.time - (f.E[i] || 0); });
    c.inputs.forEach((n, i) => (sim.inputs[n] = f.I[i] ? 1 : 0));
    const vn = c.outputs.concat(c.internals); vn.forEach((n, i) => (sim.vals[n] = f.V[i] ? 1 : 0));
    c.counters.forEach((n, i) => (sim.cnt[n] = f.C[i] || 0));
    sim.active = {};
    c.steps.forEach((s) => { if (sim.X.has(s.id)) s.acts.forEach((a, i) => { if (a.type !== 'cond' || sim.ev(a.cond, false)) sim.active[s.id + ':' + i] = 1; }); });
    sim.updateTrState(false);
    App.live.info = okInfo();
    refresh();
  }

  // ------------------------------------------------------------------ fichiers
  function download(name, text, type) {
    const b = new Blob([text], { type: type || 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(b); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  const fileBase = () => (App.model.title || 'grafcet').replace(/[\\/:*?"<>|]+/g, '_').slice(0, 60);
  // sujet élève : la partie opérative, son fonctionnement et l'affectation, sans GRAFCET ni schéma
  function exportSujet() {
    if (!App.model.po || !App.model.po.devices.length) { flash('Créez ou chargez d\'abord une partie opérative.'); return; }
    const m = JSON.parse(JSON.stringify(App.model));
    m.steps = []; m.transitions = []; if (m.schema) { m.schema.items = []; m.schema.wires = []; }
    download(fileBase() + ' - sujet élève.grafcet', JSON.stringify(m, null, 1), 'application/json');
    flash('Sujet élève enregistré (sans GRAFCET ni schéma). Sur l\'autre PC : bouton « Ouvrir ».');
  }
  function saveFile() { download(fileBase() + '.grafcet', JSON.stringify(App.model, null, 1), 'application/json'); }
  function openFile() {
    const i = document.createElement('input'); i.type = 'file'; i.accept = '.grafcet,.json';
    i.onchange = () => {
      const f = i.files[0]; if (!f) return;
      f.text().then((t) => { let m; try { m = fixModel(JSON.parse(t)); } catch (e) { flash('Fichier illisible.'); return; } openProject(m); });
    };
    i.click();
  }
  function ficheLd() {
    const c = App.comp, lad = ladder(), al = lad.al, A = al.ld, L = c.ld;
    const d = new Date().toLocaleDateString('fr-FR');
    const br = al.model && al.model.brand;
    const soft = br === 'Crouzet' ? 'Crouzet Soft' : br === 'Siemens' ? 'LOGO! Soft Comfort' : br === 'RX' ? 'RX03T (logiciel du fabricant)' : 'Zelio Soft 2';
    let h = '<div class="fiche"><h1>Fiche de saisie ' + soft + '</h1><p class="meta">' + esc(App.model.title) + ' — ' + d + ' — généré par GRAFCET DUO</p>' + (al.model && al.model.in ? '<p><b>Module : ' + esc(al.model.label) + '</b></p>' : '');
    if (App.model.po && App.model.po.sujet) h += '<h2>Fonctionnement à programmer</h2><div class="suj">' + PO.sujetHTML(App.model.po.sujet) + '</div>';
    h += '<h2>1. Affectation des entrées / sorties</h2><table><tr><th>Symbole</th><th>Repère automate</th><th>Rôle</th></tr>';
    c.inputs.forEach((n) => (h += '<tr><td>' + esc(n) + '</td><td><b>' + esc(A[n]) + '</b></td><td>Entrée</td></tr>'));
    c.outputs.forEach((n) => (h += '<tr><td>' + esc(n) + '</td><td><b>' + esc(A[n]) + '</b></td><td>Sortie</td></tr>'));
    c.internals.forEach((n) => (h += '<tr><td>' + esc(n) + '</td><td><b>' + esc(A[n]) + '</b></td><td>Bit interne</td></tr>'));
    h += '</table>';
    if (c.ldTimers.length || c.counters.length) {
      h += '<h2>2. Paramètres des blocs</h2><table><tr><th>Bloc</th><th>Réglage</th></tr>';
      c.ldTimers.forEach((n) => { const t = L.T[n] || {}; h += '<tr><td><b>' + esc(A[n]) + '</b> (' + esc(n) + ')</td><td>' + esc(LD.TTYPES[t.type || 'A']) + ' · consigne ' + GC.fmtMs(+t.ms || 0) + '</td></tr>'; });
      c.counters.forEach((n) => (h += '<tr><td><b>' + esc(A[n]) + '</b> (' + esc(n) + ')</td><td>Comptage, présélection ' + (+(L.C[n] || {}).preset || 0) + '</td></tr>'));
      h += '</table>';
    }
    h += '<h2>Schéma à contacts (' + lad.lines + ' lignes)</h2><div class="lsvg">' + LDUI.exportSVG() + '</div>';
    h += '<h2>Saisie ligne par ligne (repères de l\'automate)</h2><pre style="font:12px/1.45 Consolas,Menlo,monospace">' + esc(LD.gridText(c, A)) + '</pre>';
    h += '<h2>Démarche dans ' + soft + '</h2><ol><li>Créer un nouveau programme, choisir le modèle de module et le langage <b>LADDER</b>' + (br === 'Siemens' ? ' (CONT / LAD)' : '') + '.</li>' +
      '<li>Saisir les lignes <b>dans l\'ordre</b>, avec les mêmes liaisons. Un contact à ouverture s\'écrit en minuscule (i1, m3…).</li><li>Régler les temporisations et les compteurs (tableau ci-dessus).</li>' +
      '<li>Passer en mode <b>Simulation</b> et comparer avec la simulation de GRAFCET DUO.</li><li>Transférer le programme vers le module, puis passer en mode <b>Monitoring</b>.</li></ol>';
    if (!Schema.isEmpty()) h += '<h2>Schéma de raccordement réalisé</h2><div class="lsvg">' + Schema.exportSVG(1).replace(/width="[0-9.]+" height="[0-9.]+"/, 'width="100%"') + '</div>';
    h += '<h2>Schéma de raccordement de l\'automate (corrigé automatique)</h2><div class="lsvg">' + Raccord.draw(c, App.model.mapping, al, null, App.model.title).svg.replace(/width="[0-9.]+" height="[0-9.]+"/, 'width="100%"') + '</div>';
    h += '<h2>Équations</h2><div class="eqs">' + LD.equations(c) + '</div>';
    const rem = c.errors.map((e) => e.where + ' : ' + e.msg).concat(c.warnings.map((w) => w.where + ' : ' + w.msg), lad.warn);
    if (rem.length) h += '<h2>Remarques</h2><ul>' + rem.map((w) => '<li>' + esc(w) + '</li>').join('') + '</ul>';
    return h + '</div>';
  }
  function ficheHTML() {
    if (isLd()) return ficheLd();
    const c = App.comp, lad = ladder(), al = lad.al;
    const d = new Date().toLocaleDateString('fr-FR');
    const soft = al.model && al.model.brand === 'Crouzet' ? 'Crouzet Soft' : al.model && al.model.brand === 'Siemens' ? 'LOGO! Soft Comfort' : al.model && al.model.brand === 'RX' ? 'RX03T (logiciel du fabricant)' : 'Zelio Soft 2';
    let h = '<div class="fiche"><h1>Fiche de saisie ' + soft + '</h1><p class="meta">' + esc(App.model.title) + ' — ' + d + ' — généré par GRAFCET DUO</p>' + (al.model && al.model.in ? '<p><b>Module : ' + esc(al.model.label) + '</b></p>' : '');
    if (App.model.po && App.model.po.sujet) h += '<h2>Fonctionnement à programmer</h2><div class="suj">' + PO.sujetHTML(App.model.po.sujet) + '</div>';
    h += '<h2>1. Le GRAFCET</h2><div class="gsvg">' + grafcetSVGStandalone(App.model) + '</div>';
    h += '<h2>2. Affectation des entrées / sorties</h2><table><tr><th>Symbole</th><th>Repère Zelio</th><th>Rôle</th></tr>';
    c.inputs.forEach((n) => (h += '<tr><td>' + esc(n) + '</td><td><b>' + al.in[n] + '</b></td><td>Entrée</td></tr>'));
    c.outputs.forEach((n) => (h += '<tr><td>' + esc(n) + '</td><td><b>' + al.out[n] + '</b></td><td>Sortie</td></tr>'));
    al.mList.forEach((m) => (h += '<tr><td>' + esc(m.what) + '</td><td><b>' + m.m + '</b></td><td>Relais auxiliaire</td></tr>'));
    h += '</table>';
    if (c.timers.length || c.counters.length) {
      h += '<h2>3. Paramètres des blocs</h2><table><tr><th>Bloc</th><th>Réglage</th></tr>';
      c.timers.forEach((t) => (h += '<tr><td><b>TT' + al.timer[t.key].n + '</b> (contact T' + al.timer[t.key].n + ')</td><td>Type A (retard à l\'enclenchement / travail), consigne ' + GC.fmtMs(t.ms) + '</td></tr>'));
      c.counters.forEach((n) => (h += '<tr><td><b>CC' + al.counter[n].n + '</b> (contact C' + al.counter[n].n + ')</td><td>Comptage, présélection ' + (al.counter[n].preset || 0) + ' — remise à zéro par RC' + al.counter[n].n + '</td></tr>'));
      h += '</table>';
    }
    h += '<h2>' + (c.timers.length || c.counters.length ? '4' : '3') + '. Démarche dans ' + soft + '</h2><ol>' + (soft === 'Crouzet Soft' ? '<li><i>Le schéma ci-dessous utilise la notation Zelio (I, Q, M, TT) : adaptez les repères à Crouzet Soft (sorties O1, O2…).</i></li>' : soft === 'LOGO! Soft Comfort' ? '<li><i>Le schéma ci-dessous utilise la notation Zelio : dans LOGO! Soft Comfort (langage CONT / LAD), les bits M restent M1, M2…, la temporisation TT1 / T1 devient le bloc « retard à la montée » T001.</i></li>' : al.model && al.model.brand === 'RX' ? '<li><i>Entrées X00…, sorties Y00… et bits M comme sur l\'automate ; adaptez les temporisations et les compteurs à la notation de son logiciel (type Mitsubishi FX : T0 K30 = 3 s).</i></li>' : '') +
      '<li>Créer un nouveau programme, choisir le modèle de module (SR2 ou SR3) et le langage <b>LADDER</b>.</li>' +
      '<li>Saisir les lignes du schéma ci-dessous <b>dans l\'ordre</b> (une bobine par ligne, 5 contacts au maximum). Un contact à ouverture s\'écrit en minuscule (i1, m3…).</li>' +
      '<li>Régler les paramètres des temporisations et des compteurs (tableau ci-dessus).</li>' +
      '<li>Passer en mode <b>Simulation</b> et vérifier le fonctionnement avec le GRAFCET.</li>' +
      '<li>Transférer le programme du PC vers le module (menu Transfert), puis passer en mode <b>Monitoring</b>.</li></ol>';
    if (!Schema.isEmpty()) h += '<h2>Schéma de raccordement réalisé</h2><div class="lsvg">' + Schema.exportSVG(1).replace(/width="[0-9.]+" height="[0-9.]+"/, 'width="100%"') + '</div>';
    h += '<h2>Schéma de raccordement de l\'automate (corrigé automatique)</h2><div class="lsvg">' + Raccord.draw(c, App.model.mapping, al, null, App.model.title).svg.replace(/width="[0-9.]+" height="[0-9.]+"/, 'width="100%"') + '</div>';
    h += '<h2>Schéma à contacts (' + lad.lines + ' lignes)</h2><div class="lsvg">' + drawLadder(lad, null).svg + '</div>';
    h += '<h2>Équations</h2><div class="eqs">' + GC.equations(c) + '</div>';
    if (lad.warn.length) h += '<h2>Remarques</h2><ul>' + lad.warn.map((w) => '<li>' + esc(w) + '</li>').join('') + '</ul>';
    h += '</div>';
    return h;
  }
  const FICHE_CSS = 'body{font-family:' + FONT + ';color:#111;margin:24px}h1{font-size:22px;margin:0}h2{font-size:16px;margin:22px 0 8px;border-bottom:2px solid #111;padding-bottom:3px}.meta{color:#555;margin:4px 0 12px}table{border-collapse:collapse;margin:6px 0}td,th{border:1px solid #999;padding:4px 10px;font-size:13px;text-align:left}.gsvg svg,.lsvg svg{max-width:100%;height:auto}.eq{margin:3px 0;font-size:14px}.ov{text-decoration:overline}h4{margin:10px 0 4px}li{margin:3px 0}@media print{h2{break-after:avoid}.lsvg{break-before:page}}';
  function showFiche() {
    $('#ficheBody').innerHTML = '<style>' + FICHE_CSS.replace(/body\{/, '#ficheBody{') + '</style>' + ficheHTML();
    $('#ficheModal').classList.add('on');
  }

  // ------------------------------------------------------------------ barre d'état
  function renderStatus() {
    const c = App.comp;
    if (isLd()) { $('#status').innerHTML = 'Programme ladder · ' + ladder().lines + ' lignes · ' + c.inputs.length + ' entrées · ' + c.outputs.length + ' sorties' + (c.errors.length ? ' · <span class="errt">' + c.errors.length + ' erreur(s)</span>' : ' · <span class="okt">cohérent</span>'); return; }
    $('#status').innerHTML = c.steps.length + ' étapes · ' + c.trans.length + ' transitions · ' + c.inputs.length + ' entrées · ' + c.outputs.length + ' sorties' +
      (c.errors.length ? ' · <span class="errt">' + c.errors.length + ' erreur(s)</span>' : ' · <span class="okt">cohérent</span>');
  }

  // ------------------------------------------------------------------ couleurs de fond (pastel)
  // [nom, fond général, panneaux, zone de dessin, bandeaux, traits de séparation]
  const THEMES = {
    clair: ['Clair', '#eef1f5', '#ffffff', '#ffffff', '#f8fafc', '#d8dee8'],
    ciel: ['Bleu ciel', '#d6e6fa', '#eaf3fe', '#f3f8ff', '#e1edfc', '#bfd3ee'],
    eau: ['Vert d\'eau', '#d3efe5', '#e8f7f1', '#f2fbf7', '#def3eb', '#b9dccf'],
    lavande: ['Lavande', '#e2dbf5', '#f0ecfc', '#f7f5fe', '#e9e3f9', '#cdc3ea'],
    peche: ['Pêche', '#f8dccb', '#fdeee4', '#fff6f0', '#fbe6d8', '#ebcab5'],
    sable: ['Sable', '#ede2c8', '#f8f2e3', '#fcf9f1', '#f3ead6', '#dccfae'],
    rose: ['Rose poudré', '#f4dae6', '#fbedf3', '#fef6f9', '#f7e3ec', '#e6c5d3'],
    menthe: ['Menthe', '#dbf0d2', '#edf8e8', '#f6fcf3', '#e4f4dc', '#c2deb5'],
    perle: ['Gris perle', '#dde1e6', '#eef0f3', '#f8f9fa', '#e5e8ec', '#c9ced5'],
  };
  function applyTheme(k) {
    const t = THEMES[k] || THEMES.clair, r = document.documentElement.style;
    r.setProperty('--bg', t[1]); r.setProperty('--panel', t[2]); r.setProperty('--draw', t[3]); r.setProperty('--head', t[4]); r.setProperty('--line', t[5]);
  }

  // ------------------------------------------------------------------ couleurs des menus, onglets et boutons (choix libre, mémorisé)
  const COLDEF = { menu: '#0f172a', tabc: '#e3e9f2', nav: '', btn: '#ffffff', pri: '#1d4ed8' };
  // texte clair ou foncé selon la couleur de fond
  const txtFor = (hex) => { const n = parseInt(hex.slice(1), 16), l = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; return l > 0.6 ? '#1f2937' : '#f1f5f9'; };
  function loadColors() { let c = {}; try { c = JSON.parse(localStorage.getItem('grafcetduo.colors') || '{}'); } catch (e) { /* rien */ } return { ...COLDEF, ...c }; }
  function applyColors(c) {
    const r = document.documentElement.style;
    r.setProperty('--menu', c.menu); r.setProperty('--menuTxt', txtFor(c.menu));
    r.setProperty('--tabc', c.tabc); r.setProperty('--tabTxt', txtFor(c.tabc) === '#1f2937' ? '#334155' : '#f1f5f9');
    if (c.nav) r.setProperty('--nav', c.nav); else r.removeProperty('--nav');
    r.setProperty('--btn', c.btn); r.setProperty('--btnTxt', txtFor(c.btn));
    r.setProperty('--pri', c.pri);
    $('header .logo span').style.color = txtFor(c.menu) === '#1f2937' ? '#1d4ed8' : '#60a5fa';
  }
  function initColors() {
    let c = loadColors(); applyColors(c);
    const pop = $('#colorPop'), F = { cMenu: 'menu', cTab: 'tabc', cNav: 'nav', cBtn: 'btn', cPri: 'pri' };
    const fill = () => Object.keys(F).forEach((k) => { $('#' + k).value = c[F[k]] || getComputedStyle(document.documentElement).getPropertyValue('--panel').trim() || '#ffffff'; });
    const store = () => { try { localStorage.setItem('grafcetduo.colors', JSON.stringify(c)); } catch (e) { /* rien */ } };
    $('#bColors').addEventListener('click', () => { pop.hidden = !pop.hidden; fill(); });
    Object.keys(F).forEach((k) => $('#' + k).addEventListener('input', (e) => { c[F[k]] = e.target.value; applyColors(c); store(); }));
    $('#cReset').addEventListener('click', () => { c = { ...COLDEF }; applyColors(c); store(); fill(); });
    $('#cClose').addEventListener('click', () => (pop.hidden = true));
  }

  // ------------------------------------------------------------------ nouvelle version disponible ?
  const REPO = 'Deltapassion/GRAFCET-DUO';
  const verNum = (v) => String(v).replace(/^v/i, '').split('.').map((x) => parseInt(x, 10) || 0);
  const newer = (a, b) => { const x = verNum(a), y = verNum(b); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };
  // fichier adapté à l'ordinateur : installateur Windows, image macOS, AppImage Linux, sinon la page de la version
  function pickAsset(rel) {
    const A = rel.assets || [], ua = navigator.userAgent, find = (re) => (A.find((a) => re.test(a.name)) || {}).browser_download_url;
    if (DESK) {
      if (DESK.platform === 'win32') return find(/Windows-Setup\.exe$/i) || find(/Windows.*\.zip$/i);
      if (DESK.platform === 'darwin') return find(DESK.arch === 'arm64' ? /macOS-arm64\.dmg$/i : /macOS-x64\.dmg$/i);
      if (DESK.platform === 'linux') return find(DESK.arch === 'arm64' ? /Linux-arm64\.(deb|AppImage)$/i : /Linux-(x64|x86_64)\.AppImage$/i);
    }
    if (/Windows/.test(ua)) return find(/GRAFCET-DUO\.zip$/i) || find(/Windows-Setup\.exe$/i);
    return find(/GRAFCET-DUO\.zip$/i);
  }
  async function checkUpdate(manual) {
    const info = $('#updInfo');
    if (manual && info) info.textContent = 'Recherche…';
    try {
      const r = await fetch('https://api.github.com/repos/' + REPO + '/releases/latest', { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const rel = await r.json(), v = String(rel.tag_name || '').replace(/^v/i, '');
      if (!v || !newer(v, VERSION)) { if (manual && info) info.textContent = '✔ Vous avez la dernière version (' + VERSION + ').'; return; }
      let skip = ''; try { skip = localStorage.getItem('grafcetduo.skipver') || ''; } catch (e) { /* rien */ }
      if (!manual && skip === v) return;
      if (manual && info) info.textContent = 'Version ' + v + ' disponible.';
      $('#updTxt').innerHTML = '🎉 <b>GRAFCET DUO ' + esc(v) + '</b> est disponible (vous avez la ' + esc(VERSION) + ').';
      $('#updGo').href = pickAsset(rel) || rel.html_url || 'https://deltapassion.github.io/GRAFCET-DUO/';
      $('#updNews').href = rel.html_url || 'https://github.com/' + REPO + '/releases';
      $('#updBar').hidden = false;
      $('#updLater').onclick = () => ($('#updBar').hidden = true);
      $('#updSkip').onclick = () => { try { localStorage.setItem('grafcetduo.skipver', v); } catch (e) { /* rien */ } $('#updBar').hidden = true; };
      $('#updGo').onclick = () => setTimeout(() => ($('#updBar').hidden = true), 300);
    } catch (e) { if (manual && info) info.textContent = 'Recherche impossible (pas de connexion Internet ?).'; }
  }

  // ------------------------------------------------------------------ démarrage
  function init() {
    App.model = load();
    App.comp = compileM();
    $('#ver').textContent = 'v' + VERSION;
    $$('.tab').forEach((b) => b.addEventListener('click', () => { closeInline(true); if (App.sel && ((App.sel.type === 'dev' && b.dataset.tab !== 'po') || (App.sel.type === 'sch' && b.dataset.tab !== 'rac'))) App.sel = null; App.tab = b.dataset.tab; renderPanel(); render(); if (App.tab === 'grafcet') setTimeout(render, 0); }));
    $$('.tool').forEach((b) => b.addEventListener('click', () => { App.tool = b.dataset.tool; App.linkFrom = null; render(); }));
    $$('.mode').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
    $$('.ptab').forEach((b) => b.addEventListener('click', () => { App.prog = b.dataset.p; render(); }));
    // couleur de fond : teintes pastel, le texte et les traits restent bien contrastés
    const ts = $('#themeSel');
    ts.innerHTML = Object.keys(THEMES).map((k) => '<option value="' + k + '">🎨 ' + THEMES[k][0] + '</option>').join('');
    let th = 'clair'; try { th = localStorage.getItem('grafcetduo.theme') || 'clair'; } catch (e) { /* rien */ }
    applyTheme(th); ts.value = THEMES[th] ? th : 'clair';
    ts.addEventListener('change', () => { applyTheme(ts.value); try { localStorage.setItem('grafcetduo.theme', ts.value); } catch (e) { /* rien */ } });
    initColors();
    // langue de l'interface
    const ls = $('#langSel');
    ls.innerHTML = I18N.LANGS.map(([c, n]) => '<option value="' + c + '">🌐 ' + n + '</option>').join('');
    ls.value = I18N.init();
    ls.addEventListener('change', () => { I18N.set(ls.value); renderPanel(); render(); });
    bindProjects(); renderProjects(true);
    $('#bNew').addEventListener('click', openProjectNew);
    $('#gUndo').addEventListener('click', doUndo);
    $('#gRedo').addEventListener('click', doRedo);
    $('#gDel').addEventListener('click', deleteSelection);
    $('#poPaneSuj').addEventListener('click', () => {
      const b = $('#paneSujet'), on = !b.classList.contains('on');
      const txt = (App.model.po && App.model.po.sujet) || '';
      b.innerHTML = '<div class="suj-h"><b>📄 Fonctionnement à programmer</b><span class="sp"></span><button id="paneSujX">✕</button></div><div class="suj-b">' + (txt ? PO.sujetHTML(txt) : '<p class="small">Aucun fonctionnement décrit pour ce système (onglet « Partie opérative » → « Modifier »).</p>') + '</div>';
      b.classList.toggle('on', on);
    });
    document.addEventListener('click', (e) => { if (e.target.id === 'paneSujX') $('#paneSujet').classList.remove('on'); });
    $('#bOpen').addEventListener('click', openFile);
    $('#bSave').addEventListener('click', saveFile);
    $('#bEx').addEventListener('click', () => openProject(exampleModel()));
    $('#bSvg').addEventListener('click', () => (isLd() ? download(fileBase() + ' - ladder.svg', LDUI.exportSVG(), 'image/svg+xml') : download(fileBase() + '.svg', grafcetSVGStandalone(App.model), 'image/svg+xml')));
    $('#bUndo').addEventListener('click', doUndo);
    $('#bRedo').addEventListener('click', doRedo);
    $('#bFit').addEventListener('click', fitView);
    $('#bZin').addEventListener('click', () => { App.view.k = Math.min(3, App.view.k * 1.2); render(); });
    $('#bZout').addEventListener('click', () => { App.view.k = Math.max(0.3, App.view.k / 1.2); render(); });
    $('#bFiche').addEventListener('click', showFiche);
    $('#bFiche2').addEventListener('click', showFiche);
    $('#ficheClose').addEventListener('click', () => $('#ficheModal').classList.remove('on'));
    $('#fichePrint').addEventListener('click', () => window.print());
    $('#ficheDl').addEventListener('click', () => download(fileBase() + ' - fiche Zelio.html', '<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>Fiche Zelio — ' + esc(App.model.title) + '</title><style>' + FICHE_CSS + '</style></head><body>' + ficheHTML() + '</body></html>', 'text/html;charset=utf-8'));
    $('#methodSel').addEventListener('change', (e) => { pushUndo(); App.model.mapping.method = e.target.value; changed(); });
    $('#pullup').addEventListener('change', (e) => { pushUndo(); App.model.mapping.pullup = e.target.checked; changed(); });
    $('#reserveAn').addEventListener('change', (e) => { pushUndo(); App.model.mapping.reserveAnalog = e.target.checked; changed(); });
    document.addEventListener('change', (e) => { if (e.target.id === 'racSupply') { pushUndo(); App.model.mapping.outSupply = e.target.value; changed(); } });
    document.addEventListener('click', (e) => { if (e.target.id === 'bRacSvg') download(fileBase() + ' - raccordement (corrigé).svg', Raccord.draw(App.comp, App.model.mapping, ladder().al, null, App.model.title).svg, 'image/svg+xml'); });
    $('#zModel').addEventListener('change', (e) => { pushUndo(); App.model.mapping.zelioModel = e.target.value; changed(); });
    $('#bCopy').addEventListener('click', () => { const t = progText(); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => flash('Copié dans le presse-papiers.'), () => flash('Copie impossible ici : utilisez « Télécharger ».')); });
    $('#bDl').addEventListener('click', () => {
      const ext = { eq: ['- équations.txt', 'text/plain'], zelio: ['- ladder.txt', 'text/plain'], st: ['.st', 'text/plain'], ino: ['.ino', 'text/plain'], py: [' - Raspberry Pi.py', 'text/x-python'], pico: [' - main.py', 'text/x-python'] }[App.prog];
      download(fileBase() + ext[0], progText(), ext[1] + ';charset=utf-8');
    });
    $('#bAbout').addEventListener('click', () => $('#aboutModal').classList.add('on'));
    $('#bUpd').addEventListener('click', () => checkUpdate(true));
    setTimeout(() => checkUpdate(false), 2500);
    $('#aboutClose').addEventListener('click', () => $('#aboutModal').classList.remove('on'));
    $('#resumeBtn').addEventListener('click', () => { if (!App.prev) return; pushUndo(); App.model = App.prev; App.prev = null; App.sel = null; App.needFit = true; changed(); });
    $('#bPoPane').addEventListener('click', () => { App.model.po.paneInGraf = !showPoPane(); save(); render(); requestAnimationFrame(render); });
    $('#poPaneHide').addEventListener('click', () => { App.model.po.paneInGraf = false; save(); render(); requestAnimationFrame(render); });
    $('#poPaneTab').addEventListener('click', () => { closeInline(true); App.tab = 'po'; App.sel = null; renderPanel(); render(); });
    $('#startBtn').addEventListener('click', () => {
      const r = $('#canvas').getBoundingClientRect();
      pushUndo();
      const st = newStep(App.view.x + r.width / 2 / App.view.k, App.view.y + 90 / App.view.k, true);
      App.sel = { type: 'step', id: st.id }; changed(); openActEditor(st.id, -1);
    });
    LDUI.init({ App, changed, pushUndo, renderPanel, flash, probe: currentProbe, pressInput, addr: ldAddr });
    $('#bToLd').addEventListener('click', () => { if (App.model.steps.length && !confirm('Passer ce projet en programmation directe en ladder ?\nLe GRAFCET est conservé : vous pourrez y revenir.')) return; setLang('ladder'); });
    $('#startLd').addEventListener('click', () => setLang('ladder'));
    document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('.xferGo'); if (b) transferTo(b.dataset.t); });
    document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('.rxMrx')) rxSaveMrx(); });
    $('#navLd').addEventListener('click', () => {
      if (isLd()) { App.tab = 'ladder'; render(); renderPanel(); return; }
      if (!isEmptyModel(App.model)) openProjectNew();
      setLang('ladder');
    });
    $('#ldBoxGo').addEventListener('click', () => { App.tab = 'ladder'; render(); renderPanel(); });
    $('#ldBoxBack').addEventListener('click', () => setLang('grafcet'));
    $('#bLdGraf').addEventListener('click', () => setLang('grafcet'));
    $('#bFiche3').addEventListener('click', showFiche);
    $('#bLdSvg').addEventListener('click', () => download(fileBase() + ' - ladder.svg', LDUI.exportSVG(), 'image/svg+xml'));
    $('#bLdEx').addEventListener('click', () => { if (ladder().lines && !confirm('Remplacer le programme ladder par l\'exemple ?')) return; pushUndo(); App.model.ld = LD.example(); if (!App.model.title || /^(Nouveau|Programme ladder)/.test(App.model.title)) App.model.title = 'Marche / arrêt avec auto-maintien'; LDUI.ed.sel = null; App.sel = null; changed(); });
    Schema.init({ App, changed, pushUndo, renderPanel, save, flash, ladder, probe: currentProbe, renderCorrige, download, fileBase, pressInput });
    PO.init({ App, changed, pushUndo, renderPanel, drawGrafcet: (m, p, o) => (LD.isOn(m) ? LDUI.draw(p && p.view ? p : null, true).svg : drawGrafcet(m, p, o)), bbox: (m) => { if (!LD.isOn(m)) return bbox(m); const d = LDUI.draw(null, true); return { x: 0, y: 0, w: d.w, h: d.h }; }, flash, save, exportSujet, openGrafcet: (sel) => {
      // passe à l'onglet GRAFCET pour le modifier (le cadre de la partie opérative n'est qu'un aperçu)
      if (App.sel && App.sel.type === 'dev') App.sel = null;
      if (isLd()) { App.tab = 'ladder'; render(); renderPanel(); return; }
      App.tab = 'grafcet';
      App.model.po.paneInGraf = true;
      if (sel && App.mode === 'edit') App.sel = sel;
      else if (App.mode === 'edit' && App.model.steps.length === 1 && !App.model.transitions.length) App.sel = { type: 'step', id: App.model.steps[0].id };
      render(); renderPanel();
      requestAnimationFrame(() => { fitView(); if (App.mode === 'edit' && App.model.steps.length === 1 && !App.model.transitions.length) flash('Cliquez sur le ＋ rond sous l\'étape 0 (ou Entrée) pour ajouter la transition et l\'étape suivante.'); });
    }, kick: () => { if (App.mode === 'sim' && App.sim) { PO.step(0, App.sim, true); App.sim.cycle(0); refresh(); } } });
    PO.bindPane($('#poSvg2'));
    bindCanvas(); bindKeys();
    window.addEventListener('resize', render);
    renderPanel(); renderStatus();
    requestAnimationFrame(() => { fitView(); requestAnimationFrame(loop); });
  }
  window.GD = App;
  document.addEventListener('DOMContentLoaded', init);
})();
