/* =====================================================================
   GRAFCET DUO — interface
   ===================================================================== */
(function () {
  'use strict';
  const VERSION = '1.2.4';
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
  const isEmptyModel = (m) => !m.steps.length && !BLK.hasContent(m) && !(LD.isOn(m) && m.ld && m.ld.rows.some((r) => r.coil || r.c.some(Boolean))) && !(m.po && m.po.devices.length) && !(m.schema && m.schema.items && m.schema.items.length);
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
  // GRAFCET obtenu en traduisant un ladder : le programme ladder du projet suit les modifications du GRAFCET
  function syncLdFromGrafcet(force) {
    const M = App.model;
    if (M.link !== 'ld' || M.lang === 'ladder' || !M.steps.length) return false;
    const key = gKey(M);
    if (!force && key === M.linkKey) return false;
    const r = LD2G.fromGrafcet(M, (t) => I18N.tr(t));
    if (r.error) return false;
    M.ld = LD.fix(r.ld); M.linkKey = key;
    M.mapping.types = Object.assign({}, M.mapping.types || {}, r.types);
    return true;
  }
  // empreinte du GRAFCET (étapes, actions, transitions) : sait s'il a été modifié
  function gKey(M) { return JSON.stringify([M.steps.map((s) => [s.id, s.num, s.initial, s.actions]), M.transitions.map((t) => [t.num, t.rec, t.up, t.down]), M.mapping && [M.mapping.types,M.mapping.target,M.mapping.arduino,M.mapping.pico,M.mapping.esp32,M.mapping.esp32s3,M.mapping.esp8,M.mapping.zelioModel,M.mapping.zelio], "1.2.4"]); }
  // GRAFCET obtenu à partir des blocs (ou refait par « ⟲ Depuis le GRAFCET ») : les blocs, le Python et le C/C++ suivent ses modifications
  function syncBlkFromGrafcet() {
    const M = App.model;
    if (!M.blkLink || !M.steps.length || typeof BLK === 'undefined' || typeof G2BLK === 'undefined') return;
    const key = gKey(M);
    if (key === M.blkKey) return;
    if (BLK.edited()) { M.blkLink = false; return; }
    let r; try { r = BLK.fromGrafcet(); } catch (e) { return; }
    if (r && !r.error) M.blkKey = key; // GRAFCET incomplet (en cours de dessin) : on réessaie à la modification suivante
  }
  // onglet Blocs ouvert dans un projet GRAFCET sans programme par blocs : les blocs partent du GRAFCET (continuité de l'exercice)
  function blkFromGrafcetAuto() {
    const M = App.model;
    if (M.blkLink || !M.steps.length || BLK.hasContent(M) || typeof G2BLK === 'undefined') return;
    let r; try { r = BLK.fromGrafcet(); } catch (e) { return; }
    if (!r || r.error) { M.blkLink=true; M.blkKey=null; try { BLK.markGen(); } catch(e) {} save(); if(r&&r.error)flash(r.error); return; }
    M.blkLink = true; M.blkKey = gKey(M); save();
    flash('Programme par blocs traduit depuis le GRAFCET du projet : il suit les modifications du GRAFCET.');
  }
  function changed(keepPanel) {
    syncLdFromGrafcet();
    syncBlkFromGrafcet();
    App.comp = compileM();
    save();
    // en simulation ou en supervision, l'automate simulé repart du nouveau GRAFCET
    if (App.mode === 'sim') { App.sim = newSim(); App.locks = {}; PO.resetRT(); PO.step(0, App.sim, true); App.sim.cycle(0); keepPanel = false; }
    else if (App.mode === 'live' && App.live) { App.live.sim = newSim(); keepPanel = false; if (App.live.hash != null) { try { App.live.hash = liveHash(); } catch (e) { /* rien */ } } if (App.live.force) { App.live.poWant = {}; } }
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
      else if (p.type === 'disp') label = p.dev + ' ' + p.items.map((it) => (it.t === 's' ? '« ' + it.v + ' »' : it.v)).join(' ');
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
    if (App.mode === 'live' && App.live && App.live.sim && liveTarget() !== 'rx') return App.live.sim;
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
      $('#blkBox').style.display = !App.model.steps.length && !isLd() && BLK.hasContent(App.model) ? 'flex' : 'none';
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
    else if (App.tab === 'blk') { BLK.render(); renderStatus(); }
  }
  // programme par blocs / Python traduit en GRAFCET ou en ladder : rangé dans le projet courant, à côté des blocs
  // (le programme par blocs reste dans le projet ; ↶ Annuler revient en arrière)
  function applyConverted(m) {
    BLK.stopAll(); closeInline(true);
    const M = App.model, lad = m.lang === 'ladder';
    const hasG = M.steps.length > 0, hasL = !!(M.ld && M.ld.rows && M.ld.rows.some((r) => r.coil || r.c.some(Boolean)));
    if (lad ? hasL : hasG) { if (!confirm(lad ? 'Remplacer le programme ladder de ce projet par la traduction ? (↶ Annuler permet de revenir en arrière.)' : 'Remplacer le GRAFCET de ce projet par la traduction ? (↶ Annuler permet de revenir en arrière.)')) return; }
    pushUndo();
    if (lad) { M.ld = LD.fix(m.ld); M.lang = 'ladder'; }
    else { M.steps = m.steps; M.transitions = m.transitions; M.lang = 'grafcet'; if (m.C) M.C = m.C; M.link = null; }
    // broches : celles de la carte des blocs, sans écraser une affectation déjà faite
    const mp = m.mapping || {};
    if (mp.target && !M.mapping.target) M.mapping.target = mp.target === 'uno' ? 'arduino' : mp.target;
    Object.keys(mp).forEach((k) => { if (k !== 'target' && k !== 'types' && mp[k] && typeof mp[k] === 'object') M.mapping[k] = Object.assign({}, mp[k], M.mapping[k] || {}); });
    if (!M.title || /^Nouveau GRAFCET$/.test(M.title)) M.title = String(m.title || '').replace(/ — (GRAFCET|ladder)$/, '') || M.title;
    App.tab = lad ? 'ladder' : 'grafcet'; App.mode = 'edit'; App.sel = null; App.needFit = true;
    // le programme par blocs suit désormais le GRAFCET : une modification du GRAFCET refait les blocs (et le Python / C/C++)
    if (!lad) { M.blkLink = true; M.blkKey = gKey(M); try { BLK.markGen(); } catch (e) { /* onglet jamais ouvert */ } }
    changed();
    flash(lad ? 'Programme traduit en ladder dans ce projet : vérifiez-le, puis simulez-le. Le programme par blocs est conservé.' : 'Programme traduit en GRAFCET dans ce projet : vérifiez-le, puis simulez-le. Si vous modifiez le GRAFCET, le programme par blocs suit.');
  }
  // ladder direct fait à partir du GRAFCET et pas retouché : retour au GRAFCET d'origine (pas de nouvelle traduction)
  function ldUnchanged() {
    const M = App.model;
    if (M.lang !== 'ladder' || !M.steps.length) return false;
    if (M.ldGen) return M.ldGen === JSON.stringify(M.ld);
    // projet d'une version précédente : le ladder est-il exactement la traduction du GRAFCET ?
    try { const r = LD2G.fromGrafcet(M, (t) => I18N.tr(t)); return !r.error && JSON.stringify(LD.fix(r.ld)) === JSON.stringify(LD.fix(JSON.parse(JSON.stringify(M.ld)))); } catch (e) { return false; }
  }
  function backToGrafcet() {
    const M = App.model;
    pushUndo();
    M.lang = 'grafcet'; M.link = 'ld'; M.linkKey = gKey(M);
    App.tab = 'grafcet'; App.sel = null; App.needFit = true;
    changed();
    flash('Retour au GRAFCET du projet : le ladder n\'a pas été retouché, il suit de nouveau le GRAFCET.');
  }
  // programme ladder (direct) traduit en GRAFCET, dans le même projet (le ladder reste disponible)
  function ldToGrafcet() {
    closeInline(true);
    if (App.mode !== 'edit') setMode('edit');
    if (ldUnchanged()) { backToGrafcet(); return; }
    const r = LD2G.translate(App.model, (t) => I18N.tr(t));
    if (r.error) { flash(r.error); return; }
    if (r.warnings.length && !confirm(I18N.tr('Traduction en GRAFCET :') + '\n\n• ' + r.warnings.map((w) => I18N.tr(w.msg)).join('\n• ') + '\n\n' + I18N.tr('Utiliser quand même le résultat ?'))) return;
    if (App.model.steps.length && !confirm('Remplacer le GRAFCET de ce projet par la traduction du ladder ? (↶ Annuler permet de revenir en arrière.)')) return;
    pushUndo();
    App.model.steps = r.model.steps; App.model.transitions = r.model.transitions; App.model.lang = 'grafcet';
    // le ladder suit désormais le GRAFCET : une modification du GRAFCET met le programme ladder à jour
    App.model.link = 'ld'; App.model.linkKey = null; App.model.ldOrig = JSON.parse(JSON.stringify(App.model.ld));
    App.tab = 'grafcet'; App.sel = null; App.needFit = true;
    changed();
    flash('Ladder traduit en GRAFCET : vous pouvez le modifier, le programme ladder suit automatiquement (onglet Ladder ; « ✎ Programmer directement en ladder » pour le retoucher).');
  }
  // ------------------------------------------------------------------ mise en supervision : étapes guidées et voyant d'état
  // étapes : [{ t: texte, done, info? }] → liste numérotée ; l'étape en cours (la première non faite) est mise en avant
  function liveSteps(o) {
    let cur = -1;
    o.steps.forEach((st, i) => { if (cur < 0 && !st.done && !st.opt) cur = i; });
    if (o.steps.every((st) => st.done)) return '<div class="lsteps okc">✔ ' + esc(I18N.tr('Supervision en direct : toutes les étapes sont faites.')) + '</div>';
    return '<div class="lsteps"><div class="lsh">' + esc(I18N.tr(o.title || 'Mise en supervision')) + '</div><ol>' + o.steps.map((st, i) => '<li class="' + (st.done ? 'done' : i === cur ? 'cur' : 'todo') + '"><span class="ln">' + (st.done ? '✔' : i + 1) + '</span><span>' + esc(I18N.tr(st.t)) + (st.sub ? '<small>' + esc(I18N.tr(st.sub)) + '</small>' : '') + '</span></li>').join('') + '</ol>' +
      (o.note ? '<div class="small">' + esc(I18N.tr(o.note)) + '</div>' : '') + '</div>';
  }
  const BNAMES = { arduino: 'Arduino Uno / Nano', pico: 'Raspberry Pi Pico', esp32: 'ESP32 (DevKit WROOM-32)', esp32s3: 'ESP32-S3 (DevKitC-1)', esp8: 'Automate ESP32-S3 8 entrées / 8 relais', pi: 'Raspberry Pi (celui-ci)', rx: 'Automate RX03T' };
  function gdSteps() {
    const t = liveTarget(), L = App.live || {}, conn = !!(L.port || L.ws || L.plc), frames = conn && L.at && Date.now() - L.at < 3000 && !L.stale;
    if (PLC.KINDS[t]) return plcSteps(t, L, conn, frames);
    const S = [{ t: 'Choisir la carte', sub: BNAMES[t], done: true }];
    if (t === 'rx') {
      S.push({ t: 'Couper le 24 V et brancher le câble USB', done: false }, { t: 'Cliquer sur « ⬇ Transférer » et choisir « Rx-PLC »', done: !!L.xferOK }, { t: 'Débrancher l\'USB et remettre le 24 V', done: false });
      return { steps: S, note: 'Pas de supervision : le RX03T ne transmet pas l\'état de ses entrées et sorties.' };
    }
    if (t === 'pi') {
      S.push({ t: 'Cliquer sur « ⬇ Transférer » : le programme est lancé sur ce Raspberry Pi', done: !!(L.piRun || L.xferOK) }, { t: 'Supervision : l\'état des entrées et sorties s\'affiche', done: !!frames });
      return { steps: S };
    }
    const net = PY.isESP(t) && espLink() === 'net';
    if (net) {
      S.push({ t: 'Une première fois : transférer par le câble USB (réglages ⚙ Réseau)', done: !!L.netIp || conn, opt: true },
        { t: 'Choisir « Réseau » et écrire l\'adresse IP de la carte', done: !!espIp() },
        { t: 'Cliquer sur « 📡 Superviser » (ou « ⬇ Transférer » pour envoyer ce programme)', done: conn },
        { t: 'Supervision : la carte envoie son état', done: !!frames });
      return { steps: S };
    }
    S.push({ t: 'Brancher la carte sur l\'ordinateur avec un câble USB', sub: 'Chrome, Edge ou la version installée de GRAFCET DUO', done: conn || !!L.xferOK || !!L.lastPort });
    if (PY.isESP(t)) S.push({ t: 'MicroPython dans la carte (une seule fois)', sub: 'proposé tout seul au premier transfert, ou bouton « 🧩 Installer MicroPython »', done: !!(L.mpyOK || L.xferOK || frames), opt: true });
    if (t === 'pico') S.push({ t: 'MicroPython dans le Pico (une seule fois)', sub: 'fichier .uf2 de micropython.org, à glisser sur le Pico branché avec BOOTSEL appuyé', done: !!(L.mpyOK || L.xferOK || frames), opt: true });
    S.push({ t: 'Cliquer sur « ⬇ Transférer » et choisir le port de la carte', sub: 'si le programme est déjà dans la carte : « 📡 Superviser »', done: !!L.xferOK || !!frames });
    S.push({ t: 'Supervision : la carte envoie son état', sub: L.stale ? '⚠ le programme de la carte n\'est pas celui du dessin : transférez-le' : conn && !frames ? 'connecté, en attente des trames…' : 'démarre toute seule après le transfert', done: !!frames });
    return { steps: S };
  }
  // voyant permanent (toutes les vues) : état de la supervision de la carte
  function liveDot() {
    const d = $('#liveDot'); if (!d) return;
    let st = null;
    const L = App.live || {}, b = BLK.liveInfo && BLK.liveInfo();
    if (App.mode === 'live' && (L.port || L.ws || L.plc)) st = { where: 'gd', at: L.at, t0: L.connAt || 0, board: PLC.KINDS[liveTarget()] ? L.plcInfo || PLC.KINDS[liveTarget()].label : BNAMES[liveTarget()], net: !!L.ws || liveTarget() === 'logo8', stale: L.stale, busy: L.busy };
    else if (b) st = { where: 'blk', at: b.at, t0: b.t0, board: b.board };
    else if (App.mode === 'live' && L.busy) st = { where: 'gd', busy: true, board: BNAMES[liveTarget()] };
    document.body.classList.toggle('liveon', !!(st && st.at && Date.now() - st.at < 3000 && !st.stale));
    if (!st) { d.style.display = 'none'; d.dataset.where = ''; return; }
    const now = Date.now(), age = st.at ? (now - st.at) / 1000 : null;
    let cls, txt;
    if (st.busy) { cls = 'wait'; txt = '⬇ ' + I18N.tr('Transfert vers la carte…'); }
    else if (st.stale) { cls = 'warn'; txt = '⚠ ' + I18N.tr('Programme de la carte différent : transférez-le'); }
    else if (age != null && age < 3) { cls = 'ok'; txt = I18N.tr('En direct') + ' · ' + I18N.tr(st.board) + (st.net ? ' · ' + I18N.tr('réseau') : ' · USB'); }
    else if (age != null) { cls = 'lost'; txt = I18N.tr('La carte ne répond plus') + ' (' + I18N.tr('il y a {} s').replace('{}', Math.round(age)) + ')'; }
    else { cls = now - (st.t0 || now) > 4000 ? 'lost' : 'wait'; txt = cls === 'lost' ? I18N.tr('Connecté, mais aucune trame : le programme de la carte est-il transféré ?') : I18N.tr('Connexion à la carte…'); }
    d.className = 'livedot notr ' + cls; d.style.display = ''; d.dataset.where = st.where;
    d.innerHTML = '<i></i>' + esc(txt);
    d.title = I18N.tr('Supervision de la carte : cliquez pour l\'afficher');
  }
  // ------------------------------------------------------------------ recherche des cartes GRAFCET DUO sur le réseau local
  // chaque adresse du réseau (x.x.x.1 à 254) est interrogée sur le port de supervision : une carte GRAFCET DUO répond
  // « GRAFCET DUO » avec sa carte et son programme. Version de bureau : le système donne le réseau de l'ordinateur.
  const SCAN = { run: 0, res: {}, base: '' };
  async function scanBases() {
    const out = [];
    const add = (b, why) => { if (/^\d+\.\d+\.\d+$/.test(b) && !out.some((x) => x.b === b)) out.push({ b, why }); };
    if (DESK && DESK.nets) { try { (await DESK.nets()).forEach((n) => add(n.address.split('.').slice(0, 3).join('.'), n.name + ' · ' + n.address)); } catch (e) { /* rien */ } }
    const n = App.model.mapping.net || {};
    [n.ip, n.lastIp, App.live && App.live.netIp].forEach((a) => { if (a && a !== '0.0.0.0') add(String(a).split('.').slice(0, 3).join('.'), 'adresse connue de la carte'); });
    ['192.168.1', '192.168.0', '192.168.2', '192.168.10', '192.168.100', '10.0.0', '172.16.0'].forEach((b) => add(b, ''));
    return out;
  }
  // fabricants reconnus par le début de l'adresse matérielle (MAC) : cartes ESP32 (Espressif), Raspberry Pi, Arduino
  const OUI_ESP = '24:0a:c4 24:6f:28 24:62:ab 24:b2:de 24:d7:eb 24:dc:c3 30:ae:a4 30:c6:f7 30:83:98 3c:61:05 3c:71:bf 3c:84:27 40:22:d8 40:4c:ca 40:91:51 44:17:93 48:27:e2 48:3f:da 48:55:19 48:ca:43 4c:11:ae 4c:75:25 4c:eb:d6 50:02:91 54:32:04 54:43:b2 58:bf:25 58:cf:79 5c:cf:7f 60:01:94 60:55:f9 64:b7:08 64:e8:33 68:67:25 68:b6:b3 68:c6:3a 70:03:9f 70:04:1d 70:b8:f6 74:4d:bd 78:21:84 78:e3:6d 7c:87:ce 7c:9e:bd 7c:df:a1 80:64:6f 80:7d:3a 84:0d:8e 84:cc:a8 84:f3:eb 84:f7:03 8c:4b:14 8c:aa:b5 8c:ce:4e 90:38:0c 90:97:d5 94:3c:c6 94:b5:55 94:b9:7e 94:e6:86 98:cd:ac 98:f4:ab a0:20:a6 a0:76:4e a0:a3:b3 a4:7b:9d a4:cf:12 a8:03:2a a8:42:e3 a8:48:fa ac:0b:fb ac:67:b2 ac:d0:74 b0:a7:32 b4:8a:0a b4:e6:2d b8:d6:1a bc:dd:c2 bc:ff:4d c0:49:ef c4:4f:33 c4:5b:be c4:dd:57 c8:2b:96 c8:c9:a3 c8:f0:9e cc:50:e3 cc:7b:5c cc:8d:a2 cc:db:a7 d4:8a:fc d4:d4:da d4:f9:8d d8:13:2a d8:a0:1d d8:bf:c0 d8:f1:5b dc:06:75 dc:4f:22 dc:54:75 dc:da:0c e0:5a:1b e0:98:06 e4:65:b8 e8:06:90 e8:31:cd e8:68:e7 e8:9f:6d e8:db:84 ec:62:60 ec:64:c9 ec:94:cb ec:da:3b ec:fa:bc f0:08:d1 f0:9e:9e f4:12:fa f4:cf:a2 f8:b3:b7 fc:b4:67 fc:f5:c4 08:3a:8d 08:3a:f2 08:b6:1f 08:d1:f9 08:f9:e0 0c:8b:95 0c:b8:15 0c:dc:7e 10:06:1c 10:20:ba 10:52:1c 10:91:a8 10:97:bd 14:2b:2f 18:8b:0e 18:fe:34 1c:69:20 1c:9d:c2 2c:3a:e8 2c:bc:bb 2c:f4:32 34:85:18 34:86:5d 34:94:54 34:98:7a 34:ab:95 34:b4:72 34:b7:da 34:cd:b0'.split(' ');
  const OUI_PI = ['b8:27:eb', 'dc:a6:32', 'e4:5f:01', 'd8:3a:dd', '28:cd:c1', '2c:cf:67'], OUI_ARD = ['a8:61:0a'];
  // adresse MAC « privée » (bit local) : téléphones, tablettes et ordinateurs récents ; jamais une carte ESP32
  const maker = (mac) => { const p = String(mac || '').slice(0, 8); return OUI_ESP.includes(p) ? 'esp' : OUI_PI.includes(p) ? 'pi' : OUI_ARD.includes(p) ? 'ard' : parseInt(p.slice(0, 2), 16) & 2 ? 'priv' : ''; };
  function probe(ip, ms) {
    if (DESK && DESK.probe) return DESK.probe(ip, PY.NET_PORT, ms);
    // navigateur : la page d'un appareil (port 80, box, imprimante, caméra…) montre aussi qu'il est là
    const web = new Promise((res) => {
      const ac = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const to = setTimeout(() => { if (ac) ac.abort(); res(false); }, ms);
      fetch('http://' + ip + '/', { mode: 'no-cors', signal: ac ? ac.signal : undefined, cache: 'no-store' }).then(() => { clearTimeout(to); res(true); }).catch(() => { clearTimeout(to); res(false); });
    });
    return Promise.all([probeGd(ip, ms), web]).then(([r, w]) => (r.gd ? r : w ? { ip, host: true, web: true } : r));
  }
  function probeGd(ip, ms) {
    return new Promise((res) => {
      const ac = typeof AbortController !== 'undefined' ? new AbortController() : null, t0 = Date.now();
      const to = setTimeout(() => { if (ac) ac.abort(); res({ ip, none: true }); }, ms);
      fetch('http://' + ip + ':' + PY.NET_PORT + '/', { signal: ac ? ac.signal : undefined, cache: 'no-store' })
        .then((r) => r.text()).then((t) => { clearTimeout(to); res({ ip, gd: /^GRAFCET DUO(?:\r?\n|$)/.test(t), text: t.slice(0, 500) }); })
        // échec rapide : une machine a refusé la connexion (elle existe) ; sinon rien à cette adresse
        .catch(() => { clearTimeout(to); res(Date.now() - t0 < ms * 0.6 ? { ip, host: true } : { ip, none: true }); });
    });
  }
  const scanInfo = (t) => { const o = Object.create(null); String(t || '').split(/\r?\n/).forEach((l) => { const k = l.indexOf('='); if (k > 0) o[l.slice(0, k)] = l.slice(k + 1); }); return o; };
  async function scanOpen() {
    const bases = await scanBases();
    SCAN.base = bases.some(x=>x.b===SCAN.base) ? SCAN.base : (bases[0]||{b:''}).b;
    let m = $('#scanModal');
    if (!m) { m = document.createElement('div'); m.id = 'scanModal'; m.className = 'modal'; document.body.appendChild(m); }
    m.innerHTML = '<div class="box scanbox"><div class="row" style="justify-content:space-between"><h3>🔍 Cartes GRAFCET DUO sur le réseau</h3><button id="scanX">✕</button></div>' +
      '<p class="small">La carte et cet ordinateur doivent être sur le même réseau (même box ou même switch). La carte doit contenir un programme GRAFCET DUO transféré avec la liaison réseau.</p>' +
      '<div class="row"><label class="small">Réseau à explorer <select id="scanBase">' + bases.map((x) => '<option value="' + x.b + '"' + (x.b === SCAN.base ? ' selected' : '') + '>' + x.b + '.1 → ' + x.b + '.254' + (x.why ? ' (' + esc(x.why) + ')' : '') + '</option>').join('') + '</select></label>' +
      '<label class="small">ou <input id="scanCustom" size="11" placeholder="192.168.1"></label><button id="scanGo" class="pri">Rechercher</button></div>' +
      '<div class="scanprog"><div id="scanBar"></div></div><div class="small" id="scanStat"></div>' +
      '<div class="scangrid notr" id="scanGrid"></div>' +
      '<div class="small scanleg"><span class="sq gd"></span> carte GRAFCET DUO <span class="sq esp"></span> carte ESP32 (Espressif) <span class="sq host"></span> autre appareil <span class="sq none"></span> pas de réponse</div>' +
      '<div id="scanList"></div>' +
      (DESK ? '' : '<p class="small">' + esc('Dans le navigateur, seuls les appareils qui répondent sont visibles : beaucoup d\'ordinateurs et de téléphones bloquent ces essais (pare-feu). La version installée de GRAFCET DUO lit la table du réseau de l\'ordinateur (ARP) : elle montre tous les appareils connectés et reconnaît les cartes ESP32. Vous pouvez aussi lire l\'adresse IP par le câble USB (elle s\'affiche après le transfert).') + '</p>') + '</div>';
    m.classList.add('on');
    $('#scanX').onclick = () => { SCAN.run++; m.classList.remove('on'); };
    $('#scanGo').onclick = () => { const c = $('#scanCustom').value.trim().replace(/\.$/, ''); const b = /^\d+\.\d+\.\d+$/.test(c) ? c : /^\d+\.\d+\.\d+\.\d+$/.test(c) ? c.split('.').slice(0, 3).join('.') : $('#scanBase').value; SCAN.base = b; scanRun(b); };
    scanPaint();
  }
  async function scanRun(base) {
    if (!/^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(base) || base.split('.').some(v=>+v>255)) { alert('Réseau IPv4 invalide.'); return; }
    if(!confirm('Rechercher uniquement sur un réseau que vous êtes autorisé à explorer ?')) return;
    const run = ++SCAN.run; SCAN.res = {}; SCAN.done = 0; SCAN.finished = false; SCAN.pass2 = false;
    scanPaint();
    let next = 1;
    const work = async () => {
      while (next <= 254 && run === SCAN.run) {
        const k = next++, ip = base + '.' + k;
        let r; try { r = await probe(ip, 1200); } catch(e) { r={ip,none:true}; }
        if (run !== SCAN.run) return;
        SCAN.res[k] = r; SCAN.done++;
        if (r.gd || SCAN.done % 8 === 0) scanPaint();
      }
    };
    await Promise.all(Array.from({ length: 12 }, work));
    if (run !== SCAN.run) return;
    // version de bureau : la table ARP du système donne tous les appareils du réseau (même derrière un pare-feu)
    if (DESK && DESK.gw) { try { SCAN.gws = await DESK.gw(); } catch (e) { SCAN.gws = []; } }
    if(run!==SCAN.run)return;
    if (DESK && DESK.arp) {
      try {
        const neighbors=await DESK.arp(); if(run!==SCAN.run)return; neighbors.forEach((a) => {
          if (a.ip.split('.').slice(0, 3).join('.') !== base) return;
          const k = +a.ip.split('.')[3]; if (!(k >= 1 && k <= 254)) return;
          const r = SCAN.res[k] || { ip: a.ip };
          r.mac = a.mac; r.mk = maker(a.mac); if (!r.gd) { r.host = true; r.none = false; }
          if ((SCAN.gws || []).includes(a.ip)) r.gw = true;
          SCAN.res[k] = r;
        });
      } catch (e) { /* rien */ }
    }
    // 2e passage, plus patient (une carte en Wi-Fi peut mettre plus d'une seconde à répondre) :
    // appareils vus sur le réseau, et adresse annoncée par la carte sur l'USB
    const again = new Set();
    Object.keys(SCAN.res).forEach((k) => { if (SCAN.res[k].host && !SCAN.res[k].gd) again.add(+k); });
    const li = netCfgM().lastIp || ''; if (li.split('.').slice(0, 3).join('.') === base) again.add(+li.split('.')[3]);
    if (again.size) {
      SCAN.pass2 = true; scanPaint();
      const queue=[...again]; await Promise.all(Array.from({length:Math.min(12,queue.length)},async()=>{ while(queue.length && run===SCAN.run){const k=queue.shift();
        for (let t = 0; t < 2 && run === SCAN.run; t++) {
          let r; try { r=await probe(base + '.' + k, 2500); } catch(e) { continue; }
          if (r && r.gd) { SCAN.res[k] = Object.assign({}, SCAN.res[k] || {}, r, { host: false, none: false }); scanPaint(); break; }
        }
      }}));
      if (run !== SCAN.run) return;
      SCAN.pass2 = false;
    }
    SCAN.finished = true; scanPaint();
  }
  function scanPaint() {
    const g = $('#scanGrid'); if (!g) return;
    const b = SCAN.base;
    let h = '';
    for (let k = 1; k <= 254; k++) {
      const r = SCAN.res[k];
      const cl = !r ? 'wait' : r.gd ? 'gd' : r.mk === 'esp' ? 'esp' : r.host ? 'host' : 'none';
      h += '<span class="sc ' + cl + '" title="' + b + '.' + k + (r && r.mac ? ' · ' + r.mac : '') + '"' + (r && !r.gw && (r.gd || r.host) ? ' data-ip="' + b + '.' + k + '"' : '') + '>' + k + '</span>';
    }
    g.innerHTML = h;
    const found = Object.keys(SCAN.res).filter((k) => SCAN.res[k].gd).map((k) => SCAN.res[k]);
    const hosts = Object.keys(SCAN.res).filter((k) => SCAN.res[k].host).length;
    $('#scanBar').style.width = Math.round((SCAN.done || 0) / 254 * 100) + '%';
    $('#scanStat').textContent = SCAN.done ? I18N.tr('{} adresses essayées sur 254').replace('{}', SCAN.done) + ' · ' + I18N.tr('{} carte(s) GRAFCET DUO').replace('{}', found.length) + ' · ' + I18N.tr('{} autre(s) appareil(s)').replace('{}', hosts) + (SCAN.pass2 ? ' · ' + I18N.tr('vérification des appareils trouvés…') : '') : '';
    const others = Object.keys(SCAN.res).map((k) => SCAN.res[k]).filter((r) => r.host && !r.gd).sort((a, b) => (b.mk === 'esp') - (a.mk === 'esp') || +a.ip.split('.')[3] - +b.ip.split('.')[3]);
    const kind = (r) => I18N.tr(r.gw ? 'Passerelle : la box, ou le téléphone qui partage sa connexion (ce n\'est pas la carte)' : r.mk === 'esp' ? 'Carte ESP32 (Espressif) : programme GRAFCET DUO absent ou sans liaison réseau' : r.mk === 'pi' ? 'Raspberry Pi' : r.mk === 'ard' ? 'Arduino' : r.mk === 'priv' ? 'Téléphone, tablette ou ordinateur (adresse MAC privée) : ce n\'est pas une carte ESP32' : r.web ? 'Appareil avec une page web (box, imprimante, caméra…)' : 'Appareil');
    $('#scanList').innerHTML = (found.length ? '<table class="maptab"><tr><th>Adresse IP</th><th>Carte</th><th>Programme</th><th>MAC</th><th></th></tr>' + found.map((r) => { const i = scanInfo(r.text); return '<tr><td class="mono">' + esc(r.ip) + '</td><td>' + esc(i.CARTE ? I18N.tr(BNAMES[i.CARTE] || i.CARTE) : '—') + '</td><td>' + esc(i.PROG || '—') + '</td><td class="mono">'+esc(r.mac||i.MAC||'—')+'</td><td><button class="pri" data-use="' + esc(r.ip) + '">Utiliser</button></td></tr>'; }).join('') + '</table>'
      : SCAN.finished ? '<p class="small">' + esc(I18N.tr('Aucune carte GRAFCET DUO trouvée sur ce réseau.')) + ' ' + esc(I18N.tr('Branchez la carte par USB et supervisez-la (liaison « Câble USB ») : elle indique l\'état de son Wi-Fi ou de son Ethernet.')) + '</p>' : '') +
      (others.length ? '<h4>' + esc(I18N.tr('Appareils connectés au réseau')) + ' (' + others.length + ')</h4><table class="maptab"><tr><th>Adresse IP</th><th>' + esc(I18N.tr('Adresse matérielle (MAC)')) + '</th><th>' + esc(I18N.tr('Appareil')) + '</th><th></th></tr>' +
        others.map((r) => '<tr' + (r.mk === 'esp' ? ' class="espRow"' : '') + '><td class="mono">' + esc(r.ip) + '</td><td class="mono">' + esc(r.mac || '—') + '</td><td>' + esc(kind(r)) + '</td><td>' + (!r.gw ? '<button data-use="' + esc(r.ip) + '">Utiliser</button>' : '') + '</td></tr>').join('') + '</table>' : '');
    // carte choisie : liaison « Réseau » vers cette adresse, puis réglages réseau pré-remplis (adresse fixe = celle trouvée, passerelle du réseau)
    const use = (ip) => {
      const r=Object.values(SCAN.res).find(x=>x.ip===ip); if(!r||r.gw)return;
      if(!r.gd && !confirm('Équipement non identifié avec certitude. Sélectionner uniquement son adresse, sans établir de connexion ?'))return;
      const i=scanInfo(r.text), ipv=x=>/^(?:\d{1,3}\.){3}\d{1,3}$/.test(x||'')&&x.split('.').every(v=>+v<=255);
      const pre={ip, mask:ipv(i.MASK)?i.MASK:'', gw:ipv(i.GW)?i.GW:'', dns:ipv(i.DNS)?i.DNS:'', mac:r.mac||i.MAC||'', mode:['wifi','eth'].includes(i.MODE)?i.MODE:'', port:r.gd?8765:null, board:i.CARTE||'', verified:!!r.gd};
      SCAN.run++; $('#scanModal').classList.remove('on'); openNetDlg(pre);
    };
    document.querySelectorAll('#scanList [data-use]').forEach((x) => { x.onclick = () => use(x.dataset.use); });
    document.querySelectorAll('#scanGrid [data-ip]').forEach((x) => { x.onclick = () => use(x.dataset.ip); });
  }
  function showPoPane() { return PO.hasDevices() && App.model.po.paneInGraf !== false; }
  function hintText() {
    if (App.mode !== 'edit') return App.mode === 'sim' ? 'Simulation : appuyez sur les boutons d\'entrée à droite. Les étapes actives sont en vert, les transitions validées en orange.' : (liveTarget() === 'rx' ? 'Automate RX03T : transfert par USB, 24 V coupé. Ensuite, débranchez l\'USB et mettez le 24 V. Pas de supervision avec cet automate : utilisez la simulation.' : 'Transfert et supervision : l\'état vient de la carte (Arduino, Pico ou Raspberry Pi) en temps réel.');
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
  // ------------------------------------------------------------------ zoom des zones (partie opérative, GRAFCET / ladder à côté)
  // boutons − ⤢ ＋ en haut à droite et Ctrl + molette ; le zoom de chaque zone est gardé pendant la séance
  const ZOOM = {};
  window.GDZoom = {
    attach(wrap, key) {
      if (!wrap || wrap.dataset.zk) return; wrap.dataset.zk = key;
      const sc = wrap.querySelector('.zscroll'), bar = document.createElement('div');
      bar.className = 'zbar notr';
      bar.innerHTML = '<button data-z="-" title="' + esc(I18N.tr('Zoom arrière (Ctrl + molette)')) + '">−</button><span></span><button data-z="0" title="' + esc(I18N.tr('Tout voir')) + '">⤢</button><button data-z="+" title="' + esc(I18N.tr('Zoom avant (Ctrl + molette)')) + '">＋</button>';
      wrap.appendChild(bar);
      const set = (z, cx, cy) => {
        const z0 = ZOOM[key] || 1; z = Math.max(0.4, Math.min(5, z)); ZOOM[key] = z;
        const r = sc.getBoundingClientRect(), px = cx == null ? r.width / 2 : cx - r.left, py = cy == null ? r.height / 2 : cy - r.top;
        const fx = (sc.scrollLeft + px) / z0, fy = (sc.scrollTop + py) / z0;
        wrap.style.setProperty('--z', z); bar.querySelector('span').textContent = Math.round(z * 100) + ' %';
        if (z === 1 && cx == null) { sc.scrollLeft = 0; sc.scrollTop = 0; } else { sc.scrollLeft = fx * z - px; sc.scrollTop = fy * z - py; }
      };
      bar.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; const z = ZOOM[key] || 1; set(b.dataset.z === '+' ? z * 1.25 : b.dataset.z === '-' ? z / 1.25 : 1); });
      sc.addEventListener('wheel', (e) => { if (!e.ctrlKey) return; e.preventDefault(); set((ZOOM[key] || 1) * (e.deltaY < 0 ? 1.12 : 1 / 1.12), e.clientX, e.clientY); }, { passive: false });
      set(ZOOM[key] || 1);
    },
  };
  // GRAFCET ou ladder du projet, dessiné à côté du programme par blocs / Python / C/C++
  function sideView(k) {
    const M = App.model;
    try {
      if (k === 'ladder') {
        if (isLd()) { const d = LDUI.draw(null, true); return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + d.w + ' ' + d.h + '" font-family=\'' + FONT + '\'>' + d.svg + '</svg>'; }
        if (!M.steps.length) return '';
        return drawLadder(ladder(), null).svg;
      }
      if (!M.steps.length) return '';
      const bb = bbox(M);
      return '<svg xmlns="http://www.w3.org/2000/svg" style="max-width:calc(var(--z,1)*' + Math.round((bb.w + 40) * 1.1) + 'px);margin:auto" viewBox="' + (bb.x - 20) + ' ' + (bb.y - 20) + ' ' + (bb.w + 40) + ' ' + (bb.h + 40) + '" font-family=\'' + FONT + '\'>' + drawGrafcet(M, null, {}) + '</svg>';
    } catch (e) { return ''; }
  }
  function renderLadderTab(probe) {
    $('#vLad').classList.toggle('ldmode', isLd());
    if (isLd()) { LDUI.render(probe); const lad = ladder(); $('#ldInfo').innerHTML = lad.lines + ' lignes · ' + App.comp.inputs.length + ' entrées · ' + App.comp.outputs.length + ' sorties' + (lad.warn.length ? ' · <span class="warn">' + lad.warn.map(esc).join(' · ') + '</span>' : ''); return; }
    const lad = ladder();
    const d = drawLadder(lad, probe);
    const bh = !App.model.steps.length && BLK.hasContent(App.model);
    $('#ladderView').innerHTML = (bh ? '<div class="blkhint"><b>Ce projet contient un programme par blocs, en Python ou en C/C++.</b> Ce schéma est celui du GRAFCET, encore vide. <button class="pri" data-cv="ladder">→ Traduire le programme en ladder</button> <button data-cv="back">🧩 Revenir au programme</button></div>' : '') + d.svg;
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
      else if (App.prog === 'py' || App.prog === 'pico' || App.prog === 'esp') html += XFER_NOTE(pyT()) + '<pre class="code">' + esc(PY.generate(c, App.model.mapping, pyT(), App.model.title).code) + '</pre>';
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
    else if (App.prog === 'py' || App.prog === 'pico' || App.prog === 'esp') html += XFER_NOTE(pyT()) + '<pre class="code">' + esc(PY.generate(c, App.model.mapping, pyT(), App.model.title).code) + '</pre>';
    else if (App.prog === 'rx') html += rxProgHTML(c);
    $('#progView').innerHTML = html;
  }
  // cible Python de l'onglet choisi (ESP32 : la carte ESP choisie pour le transfert, sinon l'ESP32 DevKit)
  function pyT() { return App.prog === 'py' ? 'pi' : App.prog === 'pico' ? 'pico' : PY.isESP(App.model.mapping.target) ? App.model.mapping.target : 'esp32'; }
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
      esp32: 'Programme MicroPython pour l\'ESP32 DevKit (WROOM-32). MicroPython s\'installe une fois depuis GRAFCET DUO (mode Transfert / supervision, bouton « Installer MicroPython »). Le bouton « Transférer » enregistre ensuite ce programme dans la carte (main.py) par USB ou par le réseau Wi-Fi, avec la supervision en direct.',
      esp32s3: 'Programme MicroPython pour l\'ESP32-S3 DevKitC-1. MicroPython s\'installe une fois depuis GRAFCET DUO (mode Transfert / supervision, bouton « Installer MicroPython »). Le bouton « Transférer » enregistre ensuite ce programme dans la carte (main.py) par USB ou par le réseau Wi-Fi, avec la supervision en direct.',
      esp8: 'Programme MicroPython pour le module ESP32-S3 à 8 entrées et 8 relais (Waveshare ESP32-S3-ETH-8DI-8RO) : entrées DI1 à DI8, relais CH1 à CH8 par le circuit TCA9554. MicroPython s\'installe une fois depuis GRAFCET DUO (bouton « Installer MicroPython »). Le bouton « Transférer » envoie ensuite le programme par USB ou par le réseau (Ethernet ou Wi-Fi), avec la supervision en direct.',
      pi: 'Programme Python pour le Raspberry Pi (bibliothèque gpiozero, déjà installée sur Raspberry Pi OS). Avec GRAFCET DUO installé sur le Raspberry Pi, le bouton « Transférer » l\'enregistre et le lance directement, avec la supervision.',
      rx: 'Programme pour l\'automate RX03T, traduit en boucles de commandes (Loop_01, Loop_02…). Le bouton « Transférer » l\'envoie directement par le câble USB, 24 V coupé : pendant le transfert, l\'automate est alimenté par l\'USB. Ensuite, débranchez le câble USB puis mettez le 24 V : le programme démarre (l\'automate ne fonctionne pas tant que l\'USB est branché).',
    }[t];
    return '<div class="xnote"><button class="pri xferGo" data-t="' + t + '">⬇ Transférer</button><span>' + esc(txt) + '</span></div>';
  }
  function progText() {
    const c = App.comp;
    if (App.prog === 'py' || App.prog === 'pico' || App.prog === 'esp') return PY.generate(c, App.model.mapping, pyT(), App.model.title).code;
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
    const espT = PY.isESP(mp.target) ? mp.target : 'esp32', espP = PY.pins(c, mp, espT);
    const espLab = { esp32: 'ESP32', esp32s3: 'ESP32-S3', esp8: 'ESP32-S3 8E/8R' }[espT];
    const row = (sym, role, z, zEdit, op, ard, extra, cmp, lck) => '<tr><td><b>' + esc(sym) + '</b></td><td>' + role + '</td><td>' + (zEdit ? '<input class="mz" data-n="' + esc(sym) + '" value="' + esc(z) + '">' : esc(z)) + '</td><td>' + (op !== null ? '<input class="mo" data-n="' + esc(sym) + '" value="' + esc(op) + '">' : '—') + '</td><td>' + (ard !== null ? '<input class="ma" data-n="' + esc(sym) + '" value="' + esc(ard) + '">' : '—') + '</td>' +
      '<td>' + (ard !== null ? '<input class="mr" data-n="' + esc(sym) + '" value="' + esc(rpiP[sym]) + '">' : '—') + '</td><td>' + (ard !== null ? '<input class="mq" data-n="' + esc(sym) + '" value="' + esc(picoP[sym]) + '">' : '—') + '</td><td>' + (ard !== null ? '<input class="me" data-n="' + esc(sym) + '" value="' + esc(espP[sym]) + '">' : '—') + '</td><td>' + (extra || '') + '</td><td>' + (cmp || '') + '</td><td>' + (lck || '') + '</td></tr>';
    const typeSel = (n) => '<select class="mt" data-n="' + esc(n) + '"><option value="output"' + (c.outputs.includes(n) ? ' selected' : '') + '>Sortie</option><option value="internal"' + (c.internals.includes(n) ? ' selected' : '') + '>Bit interne</option></select>';
    const compSel = (n, isIn) => '<select class="mc" data-n="' + esc(n) + '">' + (isIn ? Raccord.IN_COMPS : Raccord.OUT_COMPS).map(([k, l]) => '<option value="' + k + '"' + (Raccord.compOf(mp, n, isIn) === k ? ' selected' : '') + '>' + esc(l) + '</option>').join('') + '</select>';
    const lockSel = (n) => {
      const cur = (mp.locks || {})[n];
      const others = c.outputs.filter((x) => x !== n);
      return '<select class="ml" data-n="' + esc(n) + '"><option value="">pas de verrouillage</option>' + others.map((o) => ['em', 'e'].map((k) => '<option value="' + k + ':' + esc(o) + '"' + (cur && cur.with === o && (k === 'em') === !!cur.meca ? ' selected' : '') + '>' + (k === 'em' ? 'verr. électrique + mécanique avec ' : 'verr. électrique avec ') + esc(o) + '</option>').join('')).join('') + '</select>';
    };
    let h = '<table class="map"><thead><tr><th>Symbole</th><th>Rôle</th><th>Automate</th><th>OpenPLC</th><th>Arduino</th><th title="Numéro GPIO (BCM) du Raspberry Pi">Raspberry Pi</th><th title="Numéro GP du Raspberry Pi Pico">Pico</th><th title="' + (espT === 'esp8' ? 'Entrées DI1 à DI8, relais CH1 à CH8' : 'Numéro GPIO de l\'ESP32 (D23 = GPIO23)') + '">' + espLab + '</th><th>Type</th><th>Composant (schéma)</th><th>Verrouillage</th></tr></thead><tbody>';
    c.inputs.forEach((n, i) => (h += row(n, al.model && al.model.analog && al.model.analog.includes(al.in[n]) ? 'Entrée <span class="warn">(analogique utilisée en TOR)</span>' : 'Entrée', al.in[n], true, (mp.openplc || {})[n] || '%IX' + Math.floor(i / 8) + '.' + (i % 8), pins[n], '', compSel(n, true))));
    c.outputs.forEach((n, i) => (h += row(n, 'Sortie', al.out[n], true, (mp.openplc || {})[n] || '%QX' + Math.floor(i / 8) + '.' + (i % 8), pins[n], typeSel(n), compSel(n, false), lockSel(n))));
    c.internals.forEach((n) => (h += row(n, 'Bit interne', al.internal[n], false, null, null, typeSel(n))));
    if (isLd()) (c.ldTimers || []).forEach((n) => { const d = c.ld.T[n] || {}; h += row(n, 'Temporisation', al.ld[n], false, null, null, 'type ' + (d.type || 'A') + ' · ' + GC.fmtMs(+d.ms || 0)); });
    const mcu = (GC.ZELIO_MODELS[mp.zelioModel] || {}).sup === 'mcu'; // carte : temporisations et compteurs dans le programme, sans repère d'automate
    c.timers.forEach((t) => { const z = al.timer[t.key]; h += row(GC.fmtMs(t.ms) + '/X' + t.step, 'Temporisation', mcu ? '—' : 'TT' + z.n + ' / T' + z.n, false, null, null, 'consigne ' + GC.fmtMs(t.ms)); });
    c.counters.forEach((n) => { const z = al.counter[n]; h += row(n, 'Compteur', mcu ? '—' : isLd() ? al.ld[n] : 'CC' + z.n + ' / C' + z.n, false, null, null, 'présélection ' + (z.preset || 0)); });
    h += '</tbody></table>';
    if (!mcu && (!isLd() || al.mList.length)) h += '<h4>Relais auxiliaires M utilisés (' + al.mList.length + ')</h4><div class="mlist">' + al.mList.map((m) => '<span><b>' + m.m + '</b> ' + esc(m.what) + '</span>').join('') + '</div>';
    $('#mapView').innerHTML = h;
    $('#pullup').checked = !!mp.pullup;
    $('#reserveAn').checked = !!mp.reserveAnalog;
    const zm = GC.ZELIO_MODELS[mp.zelioModel || 'generic'];
    $('#resLab').style.display = zm.analog ? '' : 'none';
    if (zm.analog) $('#anList').textContent = zm.analog.join(', ');
    $('#zModel').innerHTML = Object.keys(GC.ZELIO_MODELS).map((k) => '<option value="' + k + '"' + ((mp.zelioModel || 'generic') === k ? ' selected' : '') + '>' + esc(GC.ZELIO_MODELS[k].label) + '</option>').join('');
    if (lad.warn.length) $('#mapView').insertAdjacentHTML('afterbegin', '<div class="errbox">' + lad.warn.map(esc).join('<br>') + '</div>');
    // automate lié à une carte (module ESP32-S3) : un repère saisi dans la colonne Automate est aussi celui du transfert
    $$('#mapView input.mz').forEach((el) => el.addEventListener('change', () => {
      pushUndo();
      const n = el.dataset.n, v = el.value.trim().toUpperCase();
      if (zm.target) { if (mp.zelio) delete mp.zelio[n]; setMap(zm.target, n, v ? GC.rawPin(zm, GC.normPin(zm, v, c.inputs.includes(n))) : ''); } else setMap('zelio', n, v);
    }));
    $$('#mapView input.mo').forEach((el) => el.addEventListener('change', () => { pushUndo(); setMap('openplc', el.dataset.n, el.value.trim()); }));
    $$('#mapView input.ma').forEach((el) => el.addEventListener('change', () => { pushUndo(); setMap('arduino', el.dataset.n, el.value.trim()); }));
    $$('#mapView input.mr').forEach((el) => el.addEventListener('change', () => { pushUndo(); setMap('rpi', el.dataset.n, el.value.trim().replace(/^GPIO/i, '')); }));
    $$('#mapView input.mq').forEach((el) => el.addEventListener('change', () => { pushUndo(); setMap('pico', el.dataset.n, el.value.trim().replace(/^GP/i, '')); }));
    $$('#mapView input.me').forEach((el) => el.addEventListener('change', () => { pushUndo(); setMap(espT, el.dataset.n, PY.norm(el.value, espT)); }));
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
    try { liveDot(); } catch (e) { /* rien */ }
    const p = $('#panel');
    if (App.tab === 'blk') { p.innerHTML = BLK.panelHTML(); BLK.bindPanel(); return; }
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
      '<b>Temporisation</b> : cliquez sur une transition, puis « ⏱ Temporisation » : durée et étape, le texte s\'écrit tout seul.<br>' +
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
      '<div class="row" style="justify-content:space-between;align-items:center"><span class="small">Actions (une par ligne)</span><button id="sBlk" class="blkbtn" title="Écrire les actions avec des blocs">🧩 Blocs</button></div>' +
      '<label><textarea id="sActs" rows="4" placeholder="KM1&#10;H1 si /a&#10;C1+">' + esc((s.actions || []).join('\n')) + '</textarea></label>' +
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
    $('#sBlk').addEventListener('click', () => GBLK.openActs(s));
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
      '<div class="ins">' + ['·', '+', '/', '↑', '↓', '(', ')', 's/X', '≥'].map((k) => '<button data-ins="' + k + '">' + k + '</button>').join('') + '<button id="tBlk" class="blkbtn" title="Écrire la réceptivité avec des blocs">🧩 Blocs</button></div>' +
      '<div class="preview">' + prev + '</div>' + tmrGuide(t) +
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
  // guide des temporisations : écrire « 5s/X2 » sans le connaître, et voir ce qu'elle devient dans l'automate
  const TMR_RE = /(\d+(?:[.,]\d+)?)\s*(ms|s|min)\s*\/\s*X(\d+)|t\s*\/\s*X(\d+)\s*\/\s*(\d+(?:[.,]\d+)?)\s*(ms|s|min)/gi;
  function tmrGuide(t) {
    const up = t.up.map(stepById).filter(Boolean), s0 = up[0];
    const opts = App.model.steps.slice().sort((a, b) => a.num - b.num).map((s) => '<option value="' + s.num + '"' + (s0 && s.num === s0.num ? ' selected' : '') + '>X' + s.num + '</option>').join('');
    const used = [];
    String(t.rec || '').replace(TMR_RE, (m, v1, u1, s1, s2, v2, u2) => { used.push({ v: v1 || v2, u: (u1 || u2).toLowerCase(), step: +(s1 || s2) }); return m; });
    let al = null; try { al = GC.allocate(App.comp, App.model.mapping); } catch (e) { /* rien */ }
    let h = '<details class="tguide"' + (used.length ? ' open' : '') + '><summary>⏱ ' + esc(I18N.tr('Temporisation')) + '</summary>' +
      '<p class="small">' + esc(I18N.tr('Une temporisation devient vraie un temps donné après l\'activation d\'une étape. On la place en général sur la transition sous cette étape : l\'étape dure alors ce temps.')) + '</p>' +
      '<div class="row tmrow"><input id="tmD" type="number" min="0" step="0.1" value="5"><select id="tmU"><option value="s">s</option><option value="min">min</option><option value="ms">ms</option></select>' +
      '<span class="small">' + esc(I18N.tr('après l\'activation de')) + '</span><select id="tmS">' + opts + '</select></div>' +
      '<div class="row"><button id="tmIns">＋ ' + esc(I18N.tr('Insérer dans la réceptivité')) + '</button></div>' +
      '<p class="small">' + esc(I18N.tr('S\'écrit')) + ' <code>5s/X2</code> (' + esc(I18N.tr('ou')) + ' <code>t/X2/5s</code>). ' + esc(I18N.tr('Avec une autre condition :')) + ' <code>5s/X2·a</code>, <code>5s/X2+b</code>. ' + esc(I18N.tr('Action retardée dans une étape :')) + ' <code>KM1 si 3s/X2</code>.</p>';
    used.forEach((u) => {
      const ms = Math.round(parseFloat(String(u.v).replace(',', '.')) * (u.u === 'ms' ? 1 : u.u === 's' ? 1000 : 60000));
      const tm = al && al.timer && al.timer['t' + u.step + '_' + ms], st = App.model.steps.find((s) => s.num === u.step), mstep = al && st && al.step ? al.step[st.id] : '';
      h += '<div class="tmline">⏱ <b>' + esc(u.v + ' ' + u.u) + '</b> ' + esc(I18N.tr('après l\'activation de')) + ' <b>X' + u.step + '</b>';
      if (!st) h += '<br><span class="errt">' + esc(I18N.tr('Cette étape n\'existe pas.')) + '</span>';
      else if (s0 && !up.some((x) => x.num === u.step)) h += '<br><span class="small">' + esc(I18N.tr('Ce n\'est pas l\'étape au-dessus de cette transition : vérifiez que c\'est voulu.')) + '</span>';
      if (tm) h += '<br><span class="small">' + esc(I18N.tr('Dans le programme ladder (Zelio, LOGO!) :')) + ' ' + esc(I18N.tr('bobine')) + ' <b>TT' + tm.n + '</b> ' + esc(I18N.tr('commandée par l\'étape')) + ' X' + u.step + (mstep ? ' (' + esc(mstep) + ')' : '') + ', ' + esc(I18N.tr('contact')) + ' <b>T' + tm.n + '</b>, ' + esc(I18N.tr('fonction A « retard à l\'enclenchement »')) + ', ' + esc(I18N.tr('présélection')) + ' ' + esc(u.v + ' ' + u.u) + '.</span>';
      h += '</div>';
    });
    return h + '</details>';
  }
  function bindTrans(t) {
    const ti = $('#tmIns'); if (ti) ti.addEventListener('click', () => {
      const v = String(+(String($('#tmD').value).replace(',', '.')) || 0).replace('.', ','), tok = v + $('#tmU').value + '/X' + $('#tmS').value;
      if (!(parseFloat(v.replace(',', '.')) > 0)) { $('#tmD').focus(); return; }
      closeInline(false); pushUndo(); const r = String(t.rec || '').trim();
      t.rec = !r || r === '=1' || r === '1' ? tok : r + '·' + tok;
      changed(); renderPanel();
    });
    $('#tNum').addEventListener('change', (e) => { pushUndo(); t.num = Math.max(0, parseInt(e.target.value, 10) || 0); changed(); });
    $('#tBlk').addEventListener('click', () => GBLK.openRec(t));
    const inp = $('#tRec');
    inp.addEventListener('focus', () => pushUndo());
    inp.addEventListener('input', () => { t.rec = inp.value; changed(true); updPreview(t); });
    inp.addEventListener('blur', () => changed());
    $$('.ins button[data-ins]').forEach((b) => b.addEventListener('mousedown', (e) => {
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
      h += '<div class="simbar"><label class="small">Carte <select id="mTarget"' + (busy || L.port || L.piRun || L.plc ? ' disabled' : '') + '>' +
        [['arduino', 'Arduino Uno / Nano'], ['pico', 'Raspberry Pi Pico'], ['esp32', 'ESP32 (DevKit WROOM-32)'], ['esp32s3', 'ESP32-S3 (DevKitC-1)'], ['esp8', 'Automate ESP32-S3 8 entrées / 8 relais'], ['pi', 'Raspberry Pi (celui-ci)'], ['rx', 'Automate RX03T']].map(([k, l]) => '<option value="' + k + '"' + (k === tg ? ' selected' : '') + (k === 'pi' && !piOK ? ' disabled' : '') + '>' + l + '</option>').join('') +
        '<optgroup label="' + esc(I18N.tr('Automates du commerce (supervision)')) + '">' + Object.keys(PLC.KINDS).map((k) => '<option value="' + k + '"' + (k === tg ? ' selected' : '') + '>' + esc(I18N.tr(PLC.KINDS[k].label)) + '</option>').join('') + '</optgroup></select></label></div>';
      if (PLC.KINDS[tg]) h += plcBar(tg, L);
      else {
      const esp = PY.isESP(tg), lk = espLink(), conn = !!(L.port || L.ws);
      if (esp) h += '<div class="simbar"><label class="small">Liaison <select id="mLink"' + (busy || conn ? ' disabled' : '') + '><option value="usb"' + (lk === 'usb' ? ' selected' : '') + '>Câble USB</option><option value="net"' + (lk === 'net' ? ' selected' : '') + '>Réseau (' + (tg === 'esp8' ? 'Ethernet ou Wi-Fi' : 'Wi-Fi') + ')</option></select></label>' +
        (lk === 'net' ? '<label class="small">Adresse IP <input id="mIp" size="14" placeholder="192.168.1.50" value="' + esc(espIp()) + '"' + (busy || conn ? ' disabled' : '') + '></label><button id="mScan"' + (busy || conn ? ' disabled' : '') + ' title="Chercher les cartes GRAFCET DUO sur le réseau de cet ordinateur et afficher leur adresse IP">🔍 Rechercher</button>' : '') + '</div>';
      h += '<div class="simbar"><button id="mXfer" class="pri"' + (busy ? ' disabled' : '') + ' title="Traduit ce programme pour la carte choisie et l\'envoie directement, sans autre logiciel">⬇ Transférer</button>' +
        (tg === 'rx' ? '<button class="rxMrx">💾 Fichier .mrx</button></div>' : tg === 'pi' ? (L.piRun ? '<button id="mStop">⏹ Arrêter le programme</button>' : '') + '</div><div class="simbar"><label class="small"><input type="checkbox" id="mAuto"' + (piAuto() ? ' checked' : '') + '> Relancer ce programme à chaque démarrage du Raspberry Pi (même sans GRAFCET DUO)</label>' : '<button id="mConn"' + (busy ? ' disabled' : '') + ' title="' + (L.port || L.ws ? 'Arrêter la supervision et libérer le port' : 'Se connecter à la carte qui contient déjà le programme, sans le transférer à nouveau') + '">' + (L.port || L.ws ? '⏏ Arrêter la supervision' : '📡 Superviser') + '</button>' +
          (esp ? '<button id="mNet"' + (busy ? ' disabled' : '') + ' title="Ethernet, Wi-Fi, adresse IP, code d\'accès">⚙ Réseau</button>' + (ESPF.FW[tg] && ESPF.FW[tg].builtin
            ? '<button id="mMpy"' + (busy ? ' disabled' : '') + ' title="Une seule fois, par le câble USB : MicroPython ' + ESPF.VERSION + ' est fourni avec GRAFCET DUO">🧩 Installer MicroPython</button><button id="mMpyF"' + (busy ? ' disabled' : '') + ' title="Installer un autre fichier .bin de micropython.org">📁</button>'
            : '<button id="mMpy"' + (busy ? ' disabled' : '') + ' title="Une seule fois, avec le fichier .bin de micropython.org">🧩 Installer MicroPython</button>') : '')) + '</div>' +
        (busy ? '<div class="xfer"><i style="width:' + Math.round((L.pct || 0) * 100) + '%"></i></div>' : '') +
        (L.info ? '<div class="small livestat" id="liveInfo">' + esc(L.info) + '</div>' : '') + liveSteps(gdSteps()) +
        '<details class="small"><summary>Aide</summary><div>' + esc(({
          arduino: 'Branchez l\'Arduino (Uno ou Nano) par USB, puis cliquez sur « Transférer » : le programme est traduit et envoyé directement, la supervision démarre ensuite toute seule. « Connecter » suffit si le programme est déjà dans l\'Arduino (Chrome ou Edge).',
          pico: 'Branchez le Raspberry Pi Pico (avec MicroPython) par USB, puis cliquez sur « Transférer » : le programme est traduit en MicroPython, enregistré dans le Pico (main.py) et la supervision démarre. « Connecter » suffit si le programme est déjà dans le Pico.',
          pi: piOK ? 'Cliquez sur « Transférer » : le programme est traduit en Python et lancé sur ce Raspberry Pi (broches GPIO), avec la supervision.' : 'Le Raspberry Pi se programme depuis GRAFCET DUO installé sur le Raspberry Pi lui-même (version Linux ARM 64 bits).',
          rx: 'Automate RX03T : coupez le 24 V, branchez le câble USB (l\'automate est alors alimenté par l\'USB), cliquez sur « Transférer » (Chrome, Edge ou version installée) et choisissez « Rx-PLC ». Ensuite : débranchez l\'USB et mettez le 24 V pour lancer le programme. Pas de supervision : le RX03T ne transmet pas l\'état de ses entrées et sorties.',
        })[tg] || (espLink() === 'net' ? ESP_NET_INFO : ESP_USB_INFO)) + '</div></details>';
      }
    }
    if (c.errors.length) h += '<div class="err">⚠ Le GRAFCET contient des erreurs : la simulation peut être incomplète.</div>';
    h += '<h3>Entrées</h3>';
    const virt = App.mode === 'live' && canForce() && App.live.force;
    if (App.mode === 'live' && canForce()) {
      h += '<div class="forcebar"><label><input type="radio" name="mForce" value="0"' + (virt ? '' : ' checked') + '> Entrées physiques</label><label><input type="radio" name="mForce" value="1"' + (virt ? ' checked' : '') + '> Entrées virtuelles (forçage)</label></div>' +
        (virt ? '<div class="small warnt forcewarn">⚠ Les entrées câblées sont ignorées : cliquez sur les entrées pour commander le programme de la carte. Les sorties réagissent vraiment : seulement sur une carte sans actionneur dangereux branché.</div>' : '');
    }
    h += '<div class="ios">';
    const drv = PO.driven();
    c.inputs.forEach((n) => {
      const v = pr && pr.inputs[n];
      h += '<div class="io"><button class="bp' + (v ? ' on' : '') + (drv.has(n) ? ' po' : '') + (virt ? ' virt' : '') + '" data-in="' + esc(n) + '"' + ((App.mode === 'live' && !virt) || drv.has(n) ? ' disabled' : '') + (drv.has(n) ? ' title="Actionné par la partie opérative"' : '') + '>' + esc(n) + (drv.has(n) ? ' <small>PO</small>' : '') + '</button><span class="addr">' + esc(App.mode === 'live' ? ardP[n] : al.in[n] || '') + '</span>' +
        ((App.mode === 'sim' || virt) && !drv.has(n) ? '<label class="lock" title="Maintenir (commutateur)"><input type="checkbox" data-lock="' + esc(n) + '"' + (App.locks && App.locks[n] ? ' checked' : '') + '>🔒</label>' : '') + '</div>';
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
    if (c.hasDisp && !isLd()) h += '<h3>Affichages</h3>' + dispHTML(c, pr);
    if (!isLd() && !rxLive) h += '<h3>Étapes actives</h3><div class="small">' + (pr ? c.steps.filter((s) => pr.X.has(s.id)).map((s) => 'X' + s.num).join(', ') || '—' : '—') + '</div>';
    return h;
  }
  // afficheurs des actions d'affichage (LCD, OLED, 7 segments, messages) en simulation et en supervision
  function dispHTML(c, pr) {
    const used = new Set(); c.steps.forEach((s) => (s.disp || []).forEach((d) => used.add(d.dev.replace(/\d$/, ''))));
    const D = (pr && pr.disp) || {}, e = (x) => esc(x == null ? '' : String(x));
    let h = '<div class="gddisp">';
    if (used.has('LCD')) h += '<div class="blklcd notr">' + [1, 2].map((k) => '<div>' + e((D['LCD' + k] || '').padEnd(16).slice(0, 16)).replace(/ /g, '&nbsp;') + '</div>').join('') + '</div>';
    if (used.has('OLED')) h += '<div class="blkoled notr">' + [1, 2, 3, 4, 5, 6, 7, 8].map((k) => '<div>' + (e((D['OLED' + k] || '').slice(0, 16)).replace(/ /g, '&nbsp;') || '&nbsp;') + '</div>').join('') + '</div>';
    if (used.has('SEG')) { const t = String(D.SEG || ''); h += '<div class="blkseg notr">' + ['', '', '', ''].concat(t.split('')).slice(-4).map((x) => '<span>' + (e(x) || '&nbsp;') + '</span>').join('') + '</div>'; }
    if (used.has('MSG')) h += '<div class="blkcon notr" style="height:90px">' + ((pr && pr.msgs) || []).slice(-30).map((m) => '<div>' + e(m) + '</div>').join('') + '</div>';
    return h + '</div>';
  }
  function bindMonitor() {
    const r = $('#mRun'); if (r) r.addEventListener('click', () => { App.running = !App.running; renderPanel(); });
    const st = $('#mStep'); if (st) st.addEventListener('click', () => { App.running = false; simAdvance(100); refresh(); });
    const rs = $('#mReset'); if (rs) rs.addEventListener('click', () => { App.sim = newSim(); App.locks = {}; PO.resetRT(); PO.step(0, App.sim, true); App.sim.cycle(0); refresh(); });
    const sp = $('#mSpeed'); if (sp) sp.addEventListener('change', (e) => { App.speed = +e.target.value; });
    const pc = $('#mPlcConn'); if (pc) pc.addEventListener('click', () => (App.live && App.live.plc ? disconnectSerial() : connectPlc()));
    const pi = $('#mPlcIp'); if (pi) pi.addEventListener('change', () => { plcCfg().ip = pi.value.trim(); save(); });
    const pp = $('#mPlcPort'); if (pp) pp.addEventListener('change', () => { plcCfg().port = +pp.value || 502; save(); });
    const pn = $('#mPlcNew'); if (pn) pn.addEventListener('click', () => { if (App.live) App.live.plcPort = null; connectPlc(true); });
    const cn = $('#mConn'); if (cn) cn.addEventListener('click', () => (App.live && (App.live.port || App.live.ws) ? disconnectSerial() : PY.isESP(liveTarget()) && espLink() === 'net' ? connectNet() : connectSerial()));
    const lk = $('#mLink'); if (lk) lk.addEventListener('change', () => { netCfgM().link = lk.value; App.live.info = ''; fixNetGw(); save(); renderPanel(); });
    const ip = $('#mIp'); if (ip) ip.addEventListener('change', () => { netCfgM().lastIp = ip.value.trim(); save(); });
    const sc = $('#mScan'); if (sc) sc.addEventListener('click', () => scanOpen());
    const mn = $('#mNet'); if (mn) mn.addEventListener('click', () => openNetDlg());
    const mm = $('#mMpy'); if (mm) mm.addEventListener('click', () => (ESPF.FW[liveTarget()].builtin ? mpyAsk({ builtin: true }) : $('#mpyFile').click()));
    const mf = $('#mMpyF'); if (mf) mf.addEventListener('click', () => $('#mpyFile').click());
    const xf = $('#mXfer'); if (xf) xf.addEventListener('click', () => transferTo(liveTarget()));
    const mt = $('#mTarget'); if (mt) mt.addEventListener('change', () => { App.model.mapping.target = mt.value; if (mt.value === 'rx') rxModel(); if (mt.value === 'esp8') GC.useModel(App.model.mapping, 'ESP8DI8RO'); plcModel(mt.value); App.live.info = ''; App.live.hash = null; save(); renderPanel(); });
    const ms = $('#mStop'); if (ms) ms.addEventListener('click', () => piStop());
    const ma = $('#mAuto'); if (ma) ma.addEventListener('change', async () => { const r = DESK && await DESK.pyAutostart(ma.checked); try { localStorage.setItem('grafcetduo.piauto', ma.checked ? '1' : ''); } catch (e) { /* rien */ } flash(r && r.ok ? (ma.checked ? 'Le programme se lancera au démarrage du Raspberry Pi.' : 'Démarrage automatique désactivé.') : 'Réglage impossible : ' + ((r && r.err) || '')); });
    $$('[name=mForce]').forEach((r) => r.addEventListener('change', () => setForce(r.value === '1' && r.checked)));
    if (App.mode === 'live') {
      if (App.live.force) $$('.bp.virt').forEach((b) => {
        const n = b.dataset.in, k = App.comp.inputs.indexOf(n);
        const set = (v) => forceInput(k, n, v);
        b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (App.locks && App.locks[n]) set(!App.live.fv[n]); else set(1); });
        const up = () => { if (!(App.locks && App.locks[n]) && App.live.fv[n]) set(0); };
        b.addEventListener('pointerup', up); b.addEventListener('pointerleave', up);
      });
      $$('[data-lock]').forEach((c) => c.addEventListener('change', () => { App.locks = App.locks || {}; App.locks[c.dataset.lock] = c.checked; }));
      return;
    }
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
    const keep = ['.ios .lamp', '.tim', '.cnt', '.small', '.gddisp'];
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
      box.innerHTML = '<div class="il-h">Réceptivité de la transition (' + t.num + ') <button id="ilBlk" class="blkbtn" type="button" title="Écrire la réceptivité avec des blocs">🧩 Blocs</button></div><input id="ilRec" spellcheck="false" autocomplete="off" placeholder="ex. dcy·a   5s/X2   ↑b"><div class="il-prev"></div><div class="il-k">Entrée = valider et passer à l\'étape suivante · ^ = front montant · / = barre</div>';
      const inp = $('#ilRec'); inp.value = t.rec;
      $('#ilBlk').addEventListener('mousedown', (e) => { e.preventDefault(); closeInline(true); GBLK.openRec(t); });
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
      (i >= 0 ? '<button id="ilDel" class="danger" type="button">Supprimer</button>' : '') + '<button id="ilBlkA" class="blkbtn" type="button" title="Écrire les actions de l\'étape avec des blocs (affichage compris)">🧩 Blocs</button><span class="il-k">Entrée = valider · Tab = action suivante · Échap = fermer</span></div>';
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
    $('#ilBlkA').addEventListener('mousedown', (e) => { e.preventDefault(); closeInline(true); GBLK.openActs(s); });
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
      const g = e.target.closest('[data-kind]'); if (!g) return;
      if (App.mode !== 'edit') { flash(App.mode === 'live' ? 'Pour modifier le GRAFCET, passez en « ✎ Édition » (la supervision s\'arrête), puis transférez-le à nouveau.' : 'Pour modifier le GRAFCET, passez en « ✎ Édition ».'); return; }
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
      const M = App.model, emptyLd = !(M.ld && M.ld.rows && M.ld.rows.some((r) => r.coil || r.c.some(Boolean)));
      if (M.steps.length && (M.link === 'ld' || emptyLd || (M.ldKey !== gKey(M) && confirm('Remplacer le programme ladder de ce projet par la traduction du GRAFCET actuel ? (Annuler : garder le ladder déjà écrit.)')))) {
        // le ladder direct part du GRAFCET du projet (même fonctionnement)
        M.link = 'ld'; syncLdFromGrafcet(true);
      }
      M.ldKey = M.steps.length ? gKey(M) : null; // ladder écrit à partir de ce GRAFCET
      M.link = null;
      App.model.lang = 'ladder';
      App.model.ld = LD.fix(App.model.ld);
      M.ldGen = M.steps.length ? JSON.stringify(M.ld) : null; // ladder tel qu'il est sorti du GRAFCET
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
      // onglet Blocs / Python : les blocs (Blockly) et l'éditeur Python gèrent eux-mêmes leurs touches (Ctrl+Z…)
      if (App.tab === 'blk' && !((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's')) return;
      if (document.getElementById('gbModal').classList.contains('on')) { if (e.key === 'Escape') { e.preventDefault(); document.getElementById('gbCancel').click(); } return; }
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
    } else if (App.mode === 'live' && App.live && App.live.sim && (App.tab === 'po' || (App.tab === 'grafcet' && showPoPane()))) {
      PO.step(dt, App.live.sim, false);
      poLiveSync(false);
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
    if (PLC.KINDS[t]) { const a = ladder().al || {}; return Object.assign({}, a.in, a.out); }
    if (t === 'arduino') { const p = GC.arduinoPins(c, App.model.mapping), r = {}; Object.keys(p).forEach((k) => (r[k] = 'broche ' + p[k])); return r; }
    if (t === 'rx') { try { const al = RX.addresses(c, App.model.mapping); return Object.assign({}, al.in, al.out); } catch (e) { return {}; } }
    const p = PY.pins(c, App.model.mapping, t), r = {}; Object.keys(p).forEach((k) => (r[k] = (t === 'pico' ? 'GP' : t === 'esp8' ? '' : 'GPIO') + p[k])); return r;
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
    return /^BOARD/.test(m) ? I18N.tr('La carte branchée ({}) n\'est pas celle choisie dans la liste « Carte » : choisissez la bonne carte (par exemple « Automate ESP32-S3 8 entrées / 8 relais » pour l\'automate), puis recommencez.').replace('{}', m.slice(6) || '?')
      : /^OPEN/.test(m) ? 'Le port est déjà utilisé par un autre programme : fermez le moniteur série (IDE Arduino, Thonny…) et tout autre onglet GRAFCET DUO connecté, puis recommencez.'
      : /SYNC|réponse/.test(m) ? 'L\'Arduino ne répond pas au transfert : vérifiez le câble USB et le port choisi. Seuls l\'Arduino Uno et le Nano (ATmega328P) sont pris en charge ; pour un Nano, le transfert essaie aussi l\'ancien bootloader (57600 bauds). Débranchez puis rebranchez la carte et recommencez.'
        : /SIGNATURE/.test(m) ? 'Cette carte n\'est pas un Arduino Uno ou Nano (ATmega328P) : elle n\'est pas prise en charge pour le transfert direct (' + m + ').'
          : /REPL/.test(m) && /ESP32/.test(board || '') ? 'La carte ESP32 ne répond pas en MicroPython : MicroPython n\'est pas encore installé dans cette carte, ou un autre logiciel occupe le port. MicroPython est fourni avec GRAFCET DUO : cliquez sur « 🧩 Installer MicroPython » (une seule fois par carte), puis sur « Transférer ».'
          : /REPL/.test(m) ? 'Le Pico ne répond pas : vérifiez que MicroPython est installé (fichier .uf2 de micropython.org glissé sur le lecteur RPI-RP2) et que le bon port est choisi, puis recommencez.'
            : /^PY /.test(m) ? 'Le Pico a refusé le programme : ' + m.slice(3)
              : /VERIFY/.test(m) ? 'Erreur de vérification après l\'écriture : recommencez le transfert (câble USB trop long ou de mauvaise qualité ?).'
                : 'Transfert impossible' + (board ? ' (' + board + ')' : '') + ' : ' + m;
  }
  const NOTHING = 'Rien n\'a été reçu de la carte sur ce port : vérifiez que c\'est le bon port, que le câble USB transmet les données (certains câbles ne font que la charge) et que le pilote USB de la carte est installé (CP210x ou CH340).';
  const NOSERIAL = 'Ce navigateur ne gère pas le port série (Web Serial). Ouvrez GRAFCET DUO dans Chrome ou Edge, ou utilisez la version installée (Windows, Mac, Linux).';
  // transfert direct : traduction pour la carte choisie, envoi, puis supervision
  // adresse fixe de la carte égale à la passerelle (erreur fréquente) : effacée, la carte prend une adresse automatique
  function fixNetGw() {
    const N = netCfgM();
    if (!N.ip || N.ip.trim() !== (N.gw || '').trim()) return false;
    const ip = N.ip.trim(); N.ip = ''; N.gw = ''; save();
    App.live.info = I18N.tr('L\'adresse fixe {} était celle de la passerelle (le téléphone ou la box) : elle a été effacée. La carte prendra une adresse automatique, qu\'elle indiquera par le câble USB.').replace('{}', ip);
    flash(App.live.info);
    return true;
  }
  async function transferTo(t, again) {
    if (App.mode !== 'live') setMode('live');
    fixNetGw();
    App.model.mapping.target = t;
    App.comp = compileM(); App.live.sim = newSim(); App.live.hash = null;
    if (t === 'pi') return piRun();
    if (t === 'rx') return rxTransfer();
    if (PLC.KINDS[t]) { App.live.info = I18N.tr(PLC_XFER[t]); renderPanel(); return; }
    if (PY.isESP(t) && espLink() === 'net') return netTransfer(t);
    if (!('serial' in navigator)) { App.live.info = NOSERIAL; renderPanel(); return; }
    let P = null, code = null;
    if (t === 'arduino') { P = RT.build(App.comp, App.model.mapping); if (P.errors.length) { App.live.info = '⚠ ' + P.errors.join(' '); renderPanel(); return; } }
    else { const er = PY.check(App.comp, App.model.mapping, t); if (er.length) { App.live.info = '⚠ ' + er.join(' '); renderPanel(); return; } code = PY.generate(App.comp, App.model.mapping, t, App.model.title); }
    // Request the port directly from the click, before asynchronous cleanup.
    let port = again ? (App.live.port || App.live.lastPort) : null;
    try { if (!port) port = await navigator.serial.requestPort(); }
    catch (e) { App.live.info = 'Aucun port choisi : ' + (e && e.name === 'NotFoundError' ? 'sélection annulée ou aucun port détecté.' : (e && (e.name + ' — ' + e.message) || 'erreur inconnue')); renderPanel(); return; }
    if (App.live.port) await disconnectSerial();
    if (typeof BLK !== 'undefined' && BLK.stopAll) { try { await BLK.stopAll(); } catch (e) { /* rien */ } }
    App.live.busy = true; App.live.pct = 0; App.live.info = 'Préparation…'; renderPanel();
    const win = t !== 'arduino'; if (win) xferUI.open(t);
    let last = 0;
    const prog = (f, txt) => { if (win) xferUI.prog(f, txt); App.live.pct = f; App.live.info = txt; if (Date.now() - last > 120 || f >= 1) { last = Date.now(); renderPanelLight(); const b = $('.xfer i'); if (b) b.style.width = Math.round(f * 100) + '%'; } };
    try {
      if (t === 'arduino') await RT.transfer(port, P, prog); else await PY.transferPico(port, code.code, prog, PY.isESP(t), null, t);
      App.live.busy = false; App.live.lastPort = port; App.live.hash = t === 'arduino' ? P.hash : code.hash; App.live.xferOK = true; App.live.mpyOK = t !== 'arduino';
      App.live.info = '✔ Programme transféré' + (P ? ' (' + P.size + ' octets)' : '') + '. Démarrage de la supervision…'; renderPanel();
      if (win) xferUI.ok(App.live.info);
      setTimeout(() => connectSerial(port), t === 'pico' || PY.isESP(t) ? 1200 : 400);
    } catch (e) {
      App.live.busy = false; App.live.lastPort = null;
      const m = String(e && e.message || '');
      const nothing = PY.isESP(t) && /REPL/.test(m) && e.seen != null && !e.seen.trim();
      App.live.info = again && /^OPEN/.test(m) ? '✔ MicroPython est installé. Cliquez maintenant sur « Transférer » et choisissez à nouveau le port (s\'il n\'apparaît plus, débranchez puis rebranchez la carte).'
        : I18N.tr(xferError(m, t === 'pico' ? 'Pico' : PY.isESP(t) ? 'ESP32' : 'Arduino')) + (nothing ? ' ' + I18N.tr(NOTHING) : '');
      renderPanel();
      // ESP32 sans MicroPython : on propose tout de suite de l'installer (fourni avec GRAFCET DUO), puis de transférer
      // coupure en cours de transfert (MicroPython présent) : ne pas proposer de le réinstaller
      if (/^REPL/.test(m) && !e.noMpy) { App.live.info = 'La communication avec MicroPython a été interrompue pendant le transfert. Reconnectez la carte puis réessayez, sans réinstaller MicroPython.'; renderPanel(); if (win) xferUI.fail(App.live.info, e.seen); return; }
      if (PY.isESP(t) && e.noMpy && /REPL/.test(m) && ESPF.FW[t] && ESPF.FW[t].builtin && !again) {
        mpyAsk({ builtin: true, t, port, noMpy: true, seen: e.seen || '', blocked: !!e.blocked, after: (p) => { App.live.lastPort = p; return transferTo(t, true); } });
      } else if (win) xferUI.fail(App.live.info, e.seen);
    }
  }
  // ------------------------------------------------------------------ ESP32 : liaison réseau, réglages, installation de MicroPython
  const ESP_USB_INFO = 'ESP32 : la première fois, installez MicroPython (bouton « Installer MicroPython »). Ensuite, branchez la carte par USB et cliquez sur « Transférer » : le programme est enregistré dans la carte (main.py) et la supervision démarre. Pour la liaison réseau, réglez d\'abord « Réseau » puis transférez une fois par USB : la carte indique alors son adresse IP.';
  const ESP_NET_INFO = 'Liaison réseau : la carte et cet ordinateur doivent être sur le même réseau. « Connecter » lance la supervision en direct, « Transférer » envoie le programme par le réseau (code d\'accès) puis la carte redémarre.';
  function netCfgM() { const mp = App.model.mapping; mp.net = mp.net || {}; return mp.net; }
  function espLink() { return (App.model.mapping.net || {}).link === 'net' ? 'net' : 'usb'; }
  function espIp() { const n = App.model.mapping.net || {}; return n.lastIp || n.ip || ''; }
  function netCode() { const n = netCfgM(); if (!/^\d{4,8}$/.test(n.code || '')) { const a=new Uint32Array(1); crypto.getRandomValues(a); n.code=String(10000000+(a[0]%90000000)); save(); } return n.code; }
  const NONET = 'La liaison réseau (ws://) est bloquée par le navigateur dans la version en ligne (https). Utilisez le fichier GRAFCET-DUO.html téléchargé, ou la version installée.';
  function netError(m) {
    return /CODE/.test(m) ? 'La carte a refusé le transfert : le code d\'accès ne correspond pas (⚙ Réseau). Transférez une fois par USB pour envoyer le nouveau code.'
      : /NETTIMEOUT|NETFAIL|NETURL/.test(m) ? I18N.tr('La carte ne répond pas à l\'adresse {} : vérifiez qu\'elle est allumée et sur le même réseau que cet ordinateur. Branchez-la par USB et cliquez sur « Superviser » (liaison « Câble USB ») : la carte indique alors l\'état de son Wi-Fi ou de son Ethernet, et son adresse.').replace('{}', espIp())
        : /NETCLOSED/.test(m) ? 'La liaison réseau a été coupée.'
          : /VERIFY/.test(m) ? 'Erreur de vérification après l\'écriture : recommencez le transfert.'
            : 'Liaison réseau impossible : ' + m;
  }
  // liaison réseau impossible : diagnostic par la version de bureau (même réseau ? la carte répond-elle ?)
  async function netDiag(ip) {
    if (!DESK || !DESK.probe) return '';
    try {
      const nets = DESK.nets ? await DESK.nets() : [];
      const same = nets.some((n) => n.address && n.address.split('.').slice(0, 3).join('.') === ip.split('.').slice(0, 3).join('.'));
      if (nets.length && !same) return I18N.tr('Cet ordinateur n\'est pas sur le même réseau que la carte (adresses de l\'ordinateur : {}) : connectez-le au même Wi-Fi que la carte.').replace('{}', nets.map((n) => n.address).join(', '));
      const r = await DESK.probe(ip, 8765, 2500);
      if (r && r.gd) return I18N.tr('La carte répond bien sur le réseau : réessayez « Superviser ».');
      if (r && r.host) return I18N.tr('Un appareil répond à cette adresse, mais pas le programme GRAFCET DUO : transférez le programme par USB (avec « ⚙ Réseau » réglé), puis réessayez.');
      return I18N.tr('Cet ordinateur ne joint pas l\'adresse {}. Si la carte indique bien cette adresse par l\'USB, le partage de connexion du téléphone isole peut-être les appareils entre eux : essayez avec une box, ou avec un câble Ethernet direct.').replace('{}', ip);
    } catch (e) { return ''; }
  }
  async function connectNet() {
    const L = App.live, ip = espIp();
    if (typeof location !== 'undefined' && location.protocol === 'https:') { L.info = NONET; renderPanel(); return; }
    if (!ip) { L.info = 'Indiquez l\'adresse IP de la carte (elle s\'affiche pendant la supervision par USB, ou réglez une adresse fixe dans « ⚙ Réseau »).'; renderPanel(); return; }
    if (L.hash == null) L.hash = liveHash();
    L.info = 'Connexion à ' + ip + '…'; renderPanel();
    let link = null;
    try {
      link = await PY.netOpen(ip, (line) => applyFrame(line), () => { if (link && App.live && App.live.ws === link) { App.live.ws = null; App.live.info = 'Liaison réseau coupée.'; if (App.mode === 'live') renderPanel(); } });
      L.ws = link; L.info = 'Connecté par le réseau (' + ip + '). En attente des trames…'; renderPanel();
    } catch (e) { L.ws = null; L.info = netError(String(e && e.message || '')); renderPanel(); const d = await netDiag(ip); if (d && !L.ws) { L.info = '⚠ ' + d; renderPanel(); } }
  }
  async function netTransfer(t) {
    const L = App.live;
    if (typeof location !== 'undefined' && location.protocol === 'https:') { L.info = NONET; renderPanel(); return; }
    const er = PY.check(App.comp, App.model.mapping, t); if (er.length) { L.info = '⚠ ' + er.join(' '); renderPanel(); return; }
    if (PY.netCfg(App.model.mapping, t).mode === 'off') { L.info = 'La liaison réseau est désactivée dans « ⚙ Réseau » : le programme envoyé ne pourrait plus être joint par le réseau. Activez Ethernet ou Wi-Fi, ou transférez par USB.'; renderPanel(); return; }
    if(PY.netCfg(App.model.mapping,t).ip && PY.netCfg(App.model.mapping,t).ip!==espIp() && !confirm('L’adresse fixe programmée est différente de la destination sélectionnée. Le transfert risque de modifier son adresse. Continuer ?'))return;
    if(!confirm('Transférer et redémarrer cet automate à '+espIp()+' ? Mettre les actionneurs en sécurité. Le protocole réseau actuel n’est pas chiffré : utiliser un réseau isolé et de confiance.'))return;
    netCode();
    const code = PY.generate(App.comp, App.model.mapping, t, App.model.title);
    if (L.port) await disconnectSerial();
    let link = L.ws;
    if(link && link.ip!==espIp()){try{link.ws.close();}catch(e){} L.ws=null;link=null;}
    L.busy = true; L.pct = 0; L.info = 'Connexion à ' + espIp() + '…'; renderPanel();
    let last = 0;
    const prog = (f, txt) => { L.pct = f; L.info = txt; if (Date.now() - last > 120 || f >= 1) { last = Date.now(); renderPanelLight(); const b = $('.xfer i'); if (b) b.style.width = Math.round(f * 100) + '%'; } };
    try {
      if (!link || link.closed) link = await PY.netOpen(espIp(), () => {});
      await PY.netUpload(link, code.code, App.model.mapping.net.code, prog);
      try { link.ws.close(); } catch (e) { /* rien */ }
      L.ws = null; L.busy = false; L.hash = code.hash;
      L.info = '✔ Programme transféré par le réseau. Redémarrage de la carte…'; renderPanel();
      setTimeout(() => { if (App.mode === 'live' && !App.live.ws) connectNet(); }, 3500);
    } catch (e) { L.busy = false; L.info = netError(String(e && e.message || '')); renderPanel(); if (/NETTIMEOUT|NETFAIL/.test(String(e && e.message))) { const d = await netDiag(espIp()); if (d) { L.info = '⚠ ' + d; renderPanel(); } } }
  }
  // réglages réseau
  // pre : { ip, gw } trouvés par la recherche (pré-remplissage, enregistré seulement par « Enregistrer »)
  function openNetDlg(pre) {
    const t = liveTarget(), n = PY.netCfg(App.model.mapping, t), N = netCfgM();
    netCode();
    const mode = pre && pre.mode && (pre.mode!=='eth'||t==='esp8') ? pre.mode : n.mode;
    $('#netMode').innerHTML = [['off', 'USB seulement (pas de réseau)'], ['eth', 'Ethernet (prise RJ45)'], ['wifi', 'Wi-Fi']].filter(([k]) => k !== 'eth' || t === 'esp8').map(([k, l]) => '<option value="' + k + '"' + (mode === k ? ' selected' : '') + '>' + l + '</option>').join('');
    $('#netSsid').value = N.ssid || ''; $('#netPass').value = N.pass || ''; $('#netIpF').value = N.ip || ''; $('#netMask').value = N.mask || '255.255.255.0'; $('#netGw').value = N.gw || ''; $('#netDns').value=N.dns||''; $('#netCode').value = N.code; $('#netCode').type='password'; $('#netPass').type='password';
    const pf = $('#netPre');
    const detected = pre || N.detected || null;
    $('#netModal')._selected = pre || null;
    if(detected){
      pf.style.display=''; pf.style.whiteSpace='pre-line';
      pf.replaceChildren(); const heading=document.createElement('strong'); heading.textContent='Paramètres détectés (lecture seule)'; pf.appendChild(heading);
      const grid=document.createElement('div');grid.style.cssText='display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px 10px;margin:6px 0';
      [['Adresse IP',detected.ip],['Carte',detected.board],['MAC',detected.mac],['Masque',detected.mask],['Passerelle',detected.gw],['DNS',detected.dns],['Port',detected.port],['Mode',detected.mode]].forEach(([k,v])=>{const label=document.createElement('label');label.textContent=k;const input=document.createElement('input');input.readOnly=true;input.value=v||'Inconnu';input.style.width='100%';label.appendChild(input);grid.appendChild(label);});pf.appendChild(grid);
      const note=document.createElement('div');note.textContent='Enregistrer mémorise la destination sans convertir DHCP en IP fixe. Les paramètres détectés ne modifient pas la configuration de la carte.';pf.appendChild(note);
    }else pf.style.display='none';
    const upd = () => { $('#netWifi').style.display = $('#netMode').value === 'wifi' ? '' : 'none'; $('#netIpBox').style.display = $('#netMode').value === 'off' ? 'none' : ''; };
    $('#netMode').onchange = upd; upd();
    $('#netModal').classList.add('on');
  }
  function saveNetDlg() {
    const N = netCfgM(), ip = $('#netIpF').value.trim(), gw = $('#netGw').value.trim();
    if ($('#netMode').value !== 'off' && ip && (ip === gw || (SCAN.gws || []).includes(ip))) { alert(I18N.tr('L\'adresse IP fixe de la carte ({}) est celle de la passerelle (box ou téléphone) : laissez l\'adresse vide (automatique) dans « ⚙ Réseau », ou choisissez-en une autre.').replace('{}', ip)); return; }
    const valid=x=>/^(?:\d{1,3}\.){3}\d{1,3}$/.test(x)&&x.split('.').every(v=>+v<=255);
    const mask=$('#netMask').value.trim(); if($('#netDns').value.trim()&&!valid($('#netDns').value.trim())){alert('DNS IPv4 invalide.');return;}
    if(ip && (!valid(ip)||!valid(gw)||!valid(mask)||!/^1*0*$/.test(mask.split('.').map(v=>(+v).toString(2).padStart(8,'0')).join('')))){alert('IP fixe, masque ou passerelle invalide.');return;}
    if(!/^\d{4,8}$/.test($('#netCode').value.trim())){alert('Code réseau : 4 à 8 chiffres (8 recommandés).');return;}
    pushUndo();
    const selected=$('#netModal')._selected; if(selected){ if(App.live&&App.live.ws&&App.live.ws.ip!==selected.ip){try{App.live.ws.ws.close();}catch(e){} App.live.ws=null;clearInterval(App.live.forceTimer);App.live.force=false;} N.detected=selected; N.lastIp=selected.ip; if(selected.verified) N.link='net'; }
    N.mode = $('#netMode').value; N.ssid = $('#netSsid').value.trim(); N.pass = $('#netPass').value; N.ip = $('#netIpF').value.trim(); N.mask = $('#netMask').value.trim(); N.gw = $('#netGw').value.trim(); N.dns=$('#netDns').value.trim();
    N.code = /^\d{4,8}$/.test($('#netCode').value.trim()) ? $('#netCode').value.trim() : N.code;
    $('#netModal').classList.remove('on');
    if(App.live){App.live.hash = null; App.live.info = 'Réglages réseau enregistrés. Ils seront envoyés dans la carte au prochain transfert par USB.';}
    save(); renderPanel();
  }
  // installation de MicroPython : une fenêtre explique, puis son bouton choisit le port
  // (le navigateur n'ouvre la liste des ports qu'en réponse directe à un clic)
  let mpyJob = null, mpyBusy = false, mpyEpoch = 0;
  const ESPNAMES = { pico: 'Raspberry Pi Pico', esp32: 'ESP32 (DevKit WROOM-32)', esp32s3: 'ESP32-S3 (DevKitC-1)', esp8: 'Automate ESP32-S3 8 entrées / 8 relais' };
  function boardName(t) { if (t) return ESPNAMES[t] || t; const o = $('#mTarget') && $('#mTarget').selectedOptions[0]; return o ? o.textContent : liveTarget(); }
  // job : { builtin, name, data, t (carte), port (déjà choisi), after(port) (suite après l'installation), noMpy (la carte ne répond pas en MicroPython) }
  function mpyAsk(job) {
    if (mpyBusy) return;
    if (!('serial' in navigator)) { if (App.live) { App.live.info = NOSERIAL; renderPanel(); } else flash(NOSERIAL); return; }
    job.t = job.t || liveTarget();
    mpyJob = job; mpyUI.reset(); $('#mpyTitle').textContent = 'Installer MicroPython';
    // une phrase par élément : chacune est traduite séparément
    const parts = [job.noMpy ? 'Cette carte ne répond pas en MicroPython : il est peut-être absent ou inaccessible.' : '', job.builtin
      ? 'MicroPython ' + ESPF.VERSION + ' (fourni avec GRAFCET DUO) va être installé dans la carte « ' + boardName(job.t) + ' », par le câble USB.'
      : 'Le fichier « ' + job.name + ' » va être installé dans la carte « ' + boardName(job.t) + ' », par le câble USB.', job.after ? 'Le programme sera transféré ensuite.' : ''].filter(Boolean);
    $('#mpyTxt').replaceChildren(...parts.flatMap((x, i) => { const e = document.createElement('span'); e.textContent = x; return i ? [document.createTextNode(' '), e] : [e]; }));
    $('#mpyGo').textContent = job.port ? 'Installer MicroPython' : 'Choisir le port et installer';
    $('#mpyModal').classList.add('on');
  }
  // fenêtre d'installation : reste ouverte pendant l'installation (barre, étape, journal d'esptool)
  const mpyUI = {
    reset() { ++mpyEpoch; $('#mpyCred').style.display = ''; $('#mpyGo').disabled = false; $('#mpyClose').disabled = false; $('#mpyStep').style.color = ''; $('#mpyProg').style.display = 'none'; $('#mpyIntro').style.display = ''; $('#mpyGo').style.display = ''; $('#mpyLog').textContent = ''; $('#mpyLogD').open = false; $('#mpyBar i').style.width = '0%'; $('#mpyStep').textContent = ''; },
    start() { $('#mpyProg').style.display = ''; $('#mpyIntro').style.display = 'none'; $('#mpyGo').style.display = 'none'; $('#mpyModal').classList.add('on'); },
    prog(f, txt) { if (f >= 0) $('#mpyBar i').style.width = Math.round(f * 100) + '%'; if (txt) $('#mpyStep').textContent = txt; },
    log(txt, nl) { const e = $('#mpyLog'); e.textContent += txt + (nl ? '\n' : ''); e.scrollTop = e.scrollHeight; },
    end(msg, ok) { $('#mpyStep').textContent = msg; $('#mpyStep').style.color = ok ? '' : 'var(--bad,#c0392b)'; if (!ok) $('#mpyLogD').open = true; },
  };
  const xferUI = {
    open(t) { mpyJob = null; mpyUI.reset(); $('#mpyTitle').textContent = 'Transfert vers la carte « ' + boardName(t) + ' »'; $('#mpyTxt').replaceChildren(); mpyUI.start(); $('#mpyStep').style.color = ''; mpyUI.prog(0, 'Préparation…'); },
    on() { return $('#mpyModal').classList.contains('on') && !mpyJob; },
    prog(f, txt) { if (xferUI.on()) mpyUI.prog(f, txt); },
    ok(msg) { if (!xferUI.on()) return; mpyUI.prog(1, ''); mpyUI.end(msg, true); const epoch = mpyEpoch; setTimeout(() => { if (epoch === mpyEpoch && xferUI.on() && !mpyBusy) $('#mpyModal').classList.remove('on'); }, 1500); },
    // simple message (programme C/C++ exporté pour l'IDE Arduino) : texte déjà traduit
    info(title, text) {
      mpyJob = null; mpyUI.reset(); $('#mpyTitle').textContent = title;
      const d = document.createElement('div'); d.className = 'notr'; d.style.whiteSpace = 'pre-line'; d.textContent = text;
      $('#mpyTxt').replaceChildren(d); $('#mpyCred').style.display = 'none'; $('#mpyIntro').style.display = 'none'; $('#mpyGo').style.display = 'none'; $('#mpyProg').style.display = 'none';
      $('#mpyModal').classList.add('on');
    },
    fail(msg, seen) { if (seen != null) mpyUI.log('Reçu de la carte : ' + (seen.trim() ? JSON.stringify(seen.slice(-300)) : '(rien)'), true); mpyUI.end(msg, false); $('#mpyModal').classList.add('on'); },
  };
  async function mpyGo() {
    // Le mode Blocs / Python dispose de sa propre supervision ; App.live peut être nul.
    // Ne jamais consommer la demande ni fermer la fenêtre sur un clic parasite.
    if (mpyBusy || !mpyJob) return;
    const job = mpyJob, L = job.hook ? {} : (App.live || {});
    const updatePanel = job.hook ? (() => {}) : renderPanel;
    const hk = job.hook || (() => {});
    const hook = (f, txt) => { if (f >= 0) mpyUI.prog(f, txt); hk(f, txt); };
    const t = job.t;
    let port = job.port, installed = false, resume = false;
    mpyBusy = true; ++mpyEpoch;
    $('#mpyGo').disabled = true; $('#mpyClose').disabled = true;
    mpyUI.start(); $('#mpyStep').style.color = '';
    mpyUI.prog(0, 'Préparation de l\'installation de MicroPython…');
    try {
      // Appel direct depuis le clic : Web Serial exige une activation utilisateur.
      if (!port) {
        mpyUI.prog(0, 'Choisissez le port de la carte dans la liste du navigateur (par exemple COM5)…');
        try { port = await navigator.serial.requestPort(); } catch (e) {
          mpyUI.log('requestPort : ' + (e && (e.name + ' ' + e.message)), true);
          throw new Error('Aucun port choisi : cliquez à nouveau sur « Choisir le port et installer ». Si la liste est vide, vérifiez le câble USB et le pilote (CP210x ou CH340).');
        }
      }
      job.port = port;
      if (App.live && App.live.port === port) await disconnectSerial();
      if (job.seen != null) mpyUI.log('Reçu de la carte au transfert : ' + (job.seen.trim() ? JSON.stringify(job.seen.slice(-300)) : '(rien)'), true);
      if (job.blocked) mpyUI.log('Au transfert, l\'écriture sur le port est restée bloquée : la carte ne lisait pas les données.', true);
      try { const i = port.getInfo ? port.getInfo() : {}; if (i.usbVendorId) mpyUI.log('Port USB : VID 0x' + i.usbVendorId.toString(16).padStart(4, '0') + ' PID 0x' + (i.usbProductId || 0).toString(16).padStart(4, '0'), true); } catch (e) { /* rien */ }
      let data = job.data;
      if (job.builtin) {
        L.busy = true; L.pct = 0; L.info = 'Lecture de MicroPython…';
        hook(0, L.info); updatePanel();
        let fw = null, err = '';
        try { fw = await ESPF.loadBuiltin(t, (f, txt) => { hook(f, txt); L.pct = f; L.info = txt; const li = $('#liveInfo'); if (li) li.textContent = txt; }); } catch (e) { err = String(e && e.message || e); }
        if (!fw) throw new Error(err === 'FWHASH' ? 'Le fichier MicroPython est abîmé : vérifiez la connexion Internet et recommencez.'
          : 'MicroPython n\'a pas pu être chargé. Téléchargez le fichier ' + (ESPF.FW[t] || {}).builtin + ' sur micropython.org, puis choisissez-le avec le bouton 📁.');
        data = fw.data;
      }
      installed = await mpyFlash(port, data, job.builtin, t, hook, L, updatePanel);
      mpyUI.end(L.info, installed);
      if (installed && job.after) {
        // Premier démarrage : création du système de fichiers avant le transfert.
        L.busy = true; L.pct = 0; L.info = 'Premier démarrage de MicroPython…'; updatePanel(); hook(0.99, L.info);
        await new Promise((r) => setTimeout(r, 4000));
        mpyUI.end('✔ MicroPython installé. Transfert du programme…', true);
        resume = true;
      }
    } catch (e) {
      L.info = I18N.tr('Installation impossible :') + ' ' + I18N.tr(String(e && e.message || e)); // phrases traduites séparément
      mpyUI.log(L.info, true); mpyUI.end(L.info, false);
      if (installed) mpyUI.end(I18N.tr('MicroPython est installé ; cliquez sur « Transférer » pour envoyer le programme.') + ' ' + L.info, false);
    } finally {
      L.busy = false; mpyBusy = false;
      $('#mpyClose').disabled = false; $('#mpyGo').disabled = false;
      // En cas d'échec, conserver la demande et permettre un nouvel essai.
      mpyJob = installed ? null : job;
      if (!installed) {
        $('#mpyGo').textContent = job.port ? 'Réessayer l\'installation' : 'Choisir le port et installer';
        $('#mpyGo').style.display = '';
      }
      hk(-1, installed ? '' : L.info); updatePanel();
    }
    if (resume) {
      // La supervision peut rester ouverte : ne pas bloquer la fenêtre d'installation.
      try { Promise.resolve(job.after(port)).catch((e) => xferUI.fail('MicroPython installé, mais transfert impossible : ' + String(e && e.message || e))); }
      catch (e) { xferUI.fail('MicroPython installé, mais transfert impossible : ' + String(e && e.message || e)); }
    }
  }
  // installation de MicroPython (fichier .bin choisi sur l'ordinateur)
  async function mpyInstall(file) {
    const t = liveTarget(), L = App.live, FW = ESPF.FW[t];
    if (!('serial' in navigator)) { L.info = NOSERIAL; renderPanel(); return; }
    const data = new Uint8Array(await file.arrayBuffer());
    let warn;
    try { warn = ESPF.checkFile(t, file.name, data); } catch (e) {
      L.info = e.message === 'FWCHIP' ? 'Ce fichier MicroPython est prévu pour une autre puce : il ne convient pas à la carte choisie (fichier attendu : ' + FW.file + ').'
        : 'Ce fichier n\'est pas un programme MicroPython pour ESP32 (fichier .bin de micropython.org attendu : ' + FW.file + ').';
      renderPanel(); return;
    }
    if (warn.includes('NAME') && !confirm('Le nom du fichier ne correspond pas à la carte choisie (attendu : ' + FW.file + '). Installer quand même ?')) return;
    if (warn.includes('OCT') && !confirm('Pour ce module (ESP32-S3 N16R8), le fichier conseillé est la variante « SPIRAM_OCT » : ' + FW.file + '. Installer quand même ?')) return;
    mpyAsk({ builtin: false, name: file.name, data });
  }
  async function mpyFlash(port, data, builtin, t, hook, L, updatePanel) { // état indépendant en mode Blocs / Python
    let ok = false;
    L.busy = true; L.pct = 0.01; L.info = 'Préparation…'; updatePanel();
    let last = 0;
    const prog = (f, txt) => { hook(f, txt); L.pct = f; L.info = txt; if (Date.now() - last > 150 || f >= 1) { last = Date.now(); if (App.live === L) renderPanelLight(); const li = $('#liveInfo'); if (li) li.textContent = txt; } };
    try {
      const chip = await ESPF.flash(port, t, data, prog, (x, nl) => mpyUI.log(x, nl));
      L.busy = false; L.lastPort = null; ok = true;
      L.info = '✔ MicroPython installé (' + chip + (builtin ? ', ' + ESPF.VERSION : '') + '). Cliquez maintenant sur « Transférer » (si le port n\'apparaît plus, débranchez puis rebranchez la carte).';
    } catch (e) {
      L.busy = false;
      const m = String(e && e.message || e || '');
      L.info = /^BOOT/.test(m) ? 'La carte ne passe pas en mode téléchargement : maintenez le bouton BOOT enfoncé, appuyez brièvement sur RESET (ou EN), relâchez BOOT, puis recommencez.'
        : /^CHIP/.test(m) ? 'La carte branchée est un ' + m.slice(5) + ' : choisissez la bonne carte dans la liste, ou le bon fichier .bin.'
          : /Invalid head of packet|Invalid SLIP|serial noise|corruption/i.test(m) ? 'Erreur de communication série malgré le débit de 115200 bauds : débranchez les périphériques des GPIO (notamment RX/TX), essayez un autre câble USB de données et un port USB direct, puis réessayez.'
            : /open|Failed to open/i.test(m) ? 'Le port est déjà utilisé par un autre programme (Thonny, IDE Arduino, autre onglet) : fermez-le puis recommencez.'
              : I18N.tr('Installation impossible :') + ' ' + m;
      mpyUI.log('Erreur : ' + m, true);
    }
    updatePanel();
    return ok;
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
      if (typeof BLK !== 'undefined' && BLK.stopAll) { try { await BLK.stopAll(); } catch (e) { /* rien */ } }
      await PY.portOpen(port, { baudRate: 115200 });
      App.live.lastPort = port;
      if (App.live.hash == null) App.live.hash = liveHash();
      App.live.port = port; App.live.connAt = Date.now(); App.live.at = 0; App.live.info = 'Connecté. En attente des trames…'; renderPanel();
      // lecture directe (sans pipeTo) : le port se libère aussitôt à la déconnexion
      const reader = port.readable.getReader(), dec = new TextDecoder();
      App.live.reader = reader;
      PY.portHold(port, () => disconnectSerial());
      let buf = '';
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          let i;
          while ((i = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, i); buf = buf.slice(i + 1); applyFrame(line); }
        }
      } finally { try { reader.releaseLock(); } catch (e) { /* rien */ } }
      // câble débranché : le port est refermé pour pouvoir le rouvrir
      if (App.live.port === port) { await PY.portClose(port, null); App.live.port = null; App.live.info = 'Liaison USB coupée.'; if (App.mode === 'live') renderPanel(); }
    } catch (e) {
      const m = String(e && e.message || '');
      App.live.info = /open/i.test(m) ? 'Le port est déjà utilisé par un autre programme : fermez le moniteur série de l\'IDE Arduino (et tout autre onglet GRAFCET DUO connecté), ou débranchez puis rebranchez le câble USB, puis cliquez à nouveau sur « Connecter ».'
        : /No port selected|selected/i.test(m) ? 'Aucun port choisi : cliquez sur « Connecter » et choisissez le port de l\'Arduino (par exemple COM4).'
          : 'Connexion impossible : ' + m;
      App.live.port = null; renderPanel();
    }
  }
  async function disconnectSerial() {
    const L = App.live; if (!L) return;
    if (L.force) await setForce(false, true);
    if (L.plc) { const p = L.plc; L.plc = null; try { await p.close(); } catch (e) { /* rien */ } L.info = 'Déconnecté.'; if (App.mode === 'live') renderPanel(); }
    if (L.ws) { const w = L.ws; L.ws = null; try { w.ws.close(); } catch (e) { /* rien */ } L.info = 'Déconnecté.'; if (App.mode === 'live') renderPanel(); }
    if (!L.port) return;
    const port = L.port, reader = L.reader; L.port = null; L.reader = null;
    await PY.portClose(port, reader);
    L.info = 'Déconnecté.'; if (App.mode === 'live') renderPanel();
  }
  // ------------------------------------------------------------------ entrées virtuelles (forçage depuis GRAFCET DUO)
  // cartes MicroPython connectées (USB ou réseau) : le programme transféré accepte GDF1 / GDF0 / GDE<rang>=v / GDK
  function canForce() { const L = App.live || {}; return !!(L.port || L.ws) && ['pico', 'esp32', 'esp32s3', 'esp8'].includes(liveTarget()); }
  // les commandes partent l'une après l'autre : deux écritures simultanées sur le port USB faisaient perdre
  // la seconde (capteurs déjà actionnés au passage en forçage, par exemple fch panier en haut)
  let sendChain = Promise.resolve();
  function liveSend(txt) { const p = sendChain.then(() => liveSendNow(txt)); sendChain = p.catch(() => false); return p; }
  async function liveSendNow(txt) {
    const L = App.live; if (!L) return false;
    try {
      if (L.ws && !L.ws.closed) { if(!L.ws.authenticated)return false; L.ws.ws.send(txt); return true; }
      if (L.port && L.port.writable) {
        const w = L.port.writable.getWriter();
        try { await Promise.race([w.write(new TextEncoder().encode(txt + '\n')), new Promise((r, j) => setTimeout(() => j(new Error('WRITE')), 1500))]); } finally { w.releaseLock(); }
        return true;
      }
    } catch (e) { /* carte débranchée */ }
    return false;
  }
  async function setForce(on, quiet) {
    const L = App.live; if (!L) return;
    if (on && !quiet && !confirm('Entrées virtuelles : les entrées câblées seront ignorées et vous commanderez le programme de la carte en cliquant sur les entrées. Les sorties de la carte réagissent vraiment.\n\nÀ utiliser seulement sur une carte sans actionneur dangereux branché. Continuer ?')) { renderPanel(); return; }
    if(on && L.ws && !L.ws.authenticated){try{const r=await PY.netAsk(L.ws,'AUTH '+netCode(),2500);if(r!=='OK AUTH')throw Error(r);L.ws.authenticated=true;}catch(e){L.info='Forçage réseau refusé : authentification impossible. Mettre à jour la carte par USB.';renderPanel();return;}}
    L.force = !!on; L.fv = {}; L.poWant = {}; App.locks = {}; L.forceSince = Date.now();
    clearInterval(L.forceTimer); L.forceTimer = null;
    await liveSend(on ? 'GDF1' : 'GDF0');
    // présence toutes les secondes : sans nouvelle pendant 3 s, la carte reprend ses entrées physiques
    if (on) { let tick = 0; L.forceTimer = setInterval(() => {
      if (!App.live.force || !canForce()) { clearInterval(L.forceTimer); return; }
      if (++tick % 2) { liveSend('GDK'); return; }
      const ins = (App.comp && App.comp.inputs) || [];
      liveSend('GDK'); Object.keys(L.fv || {}).forEach((n) => { const k = ins.indexOf(n); if (k >= 0) liveSend('GDE' + k + '=' + (L.fv[n] ? 1 : 0)); });
    }, 1000); }
    if (!quiet) renderPanel();
  }
  // supervision : les boutons et capteurs de la partie opérative commandent les entrées virtuelles (forçage) de la carte
  let poWarnAt = 0;
  function poLiveSync(pressed) {
    const L = App.live;
    if (App.mode !== 'live' || !L || !L.sim || !App.comp) return;
    if (!(canForce() && L.force)) {
      if (pressed && Date.now() - poWarnAt > 5000) { poWarnAt = Date.now(); flash(canForce() ? 'Pour que la partie opérative commande la carte, choisissez « Entrées virtuelles (forçage) » dans le panneau de droite.' : 'Cette carte ne permet pas de commander ses entrées depuis l\'ordinateur : agissez sur les entrées câblées.'); }
      return;
    }
    const sn = PO.senses(); L.poWant = L.poWant || {};
    Object.keys(sn).forEach((n) => {
      const k = App.comp.inputs.indexOf(n), v = sn[n] ? 1 : 0;
      if (k < 0 || L.poWant[n] === v) return;
      L.poWant[n] = v; forceInput(k, n, v);
    });
  }
  async function forceInput(k, n, v) {
    const L = App.live; if (!L.force || k < 0) return;
    v = v ? 1 : 0;
    // impulsion d'au moins 300 ms pour que le programme de la carte la voie
    if (!v && L.fvT && L.fvT[n]) { const d = 300 - (Date.now() - L.fvT[n]); if (d > 0) await new Promise((r) => setTimeout(r, d)); }
    L.fv[n] = v; L.fvT = L.fvT || {}; if (v) L.fvT[n] = Date.now();
    const b = $('.bp[data-in="' + CSS.escape(n) + '"]'); if (b) b.classList.toggle('on', !!v);
    await liveSend('GDE' + k + '=' + v);
  }
  // état de la liaison réseau envoyé par la carte sur l'USB tant qu'elle n'est pas sur le réseau
  function netWaitMsg(code, rest) {
    const ssid = code === 'ETAT' ? rest.split(' ').slice(1).join(' ') : rest, n = code === 'ETAT' ? rest.split(' ')[0] : '';
    const M = {
      INTROUVABLE: 'Wi-Fi « {} » introuvable par la carte : vérifiez le nom exact (majuscules comprises) et que le partage de connexion du téléphone est en 2,4 GHz (l\'ESP32 ne capte pas le 5 GHz ; sur iPhone : « Optimiser la compatibilité »).',
      MOTDEPASSE: 'Wi-Fi « {} » : mot de passe refusé.',
      REFUS: 'Wi-Fi « {} » : connexion refusée par le réseau (trop d\'appareils connectés, ou filtrage des appareils).',
      PERDU: 'Wi-Fi « {} » : signal perdu, nouvel essai…',
      CONNEXION: 'Connexion au Wi-Fi « {} » en cours…',
      ATTENTE: 'La carte attend le réseau « {} »…',
      CABLE: 'Ethernet : pas de liaison (câble débranché, ou appareil en face éteint).',
      DHCP: 'Ethernet branché : la carte attend une adresse (DHCP). Sans box, donnez-lui une adresse fixe dans « ⚙ Réseau ».',
    };
    if (M[code]) return I18N.tr(M[code]).replace('{}', ssid);
    return I18N.tr('Réseau de la carte pas encore connecté (état {}).').replace('{}', n || code);
  }

  // ------------------------------------------------------------------ automates du commerce : supervision seule (LOGO!, Zelio)
  // le programme est écrit et transféré avec le logiciel du fabricant (repères de l'onglet Affectation) ;
  // GRAFCET DUO lit l'état des entrées, des sorties et, si possible, des mémentos M (étapes)
  const PLC_XFER = {
    logo8: 'LOGO! : le programme se transfère avec LOGO!Soft Comfort (programme ladder de l\'onglet Programme, mêmes repères). GRAFCET DUO supervise ensuite l\'automate par le réseau : « 📡 Superviser ».',
    logo6: 'LOGO! : le programme se transfère avec LOGO!Soft Comfort (programme ladder de l\'onglet Programme, mêmes repères). Fermez ensuite LOGO!Soft Comfort et cliquez sur « 📡 Superviser ».',
    zelio: 'Zelio : le programme se transfère avec Zelio Soft 2 (programme ladder de l\'onglet Programme, mêmes repères). Fermez ensuite Zelio Soft 2 et cliquez sur « 📡 Superviser ».',
  };
  function plcCfg() { const mp = App.model.mapping; mp.plc = mp.plc || {}; return mp.plc; }
  // automate choisi dans l'onglet Affectation : un LOGO! pour les LOGO!, un Zelio pour le Zelio
  function plcModel(t) {
    const mp = App.model.mapping, m = GC.ZELIO_MODELS[mp.zelioModel || 'generic'] || {};
    if ((t === 'logo8' || t === 'logo6') && m.range !== 'LOGO!') GC.useModel(mp, 'LOGO24RCE');
    if (t === 'zelio' && m.range !== 'Zelio Logic') GC.useModel(mp, 'SR2B121BD');
  }
  function plcBar(t, L) {
    const busy = L.busy, conn = !!L.plc, C = plcCfg();
    let h = '';
    if (t === 'logo8') h += '<div class="simbar"><label class="small">' + esc(I18N.tr('Adresse IP')) + ' <input id="mPlcIp" size="14" placeholder="192.168.0.3" value="' + esc(C.ip || '') + '"' + (conn ? ' disabled' : '') + '></label>' +
      '<label class="small">' + esc(I18N.tr('Port')) + ' <input id="mPlcPort" size="4" value="' + esc(String(C.port || 502)) + '"' + (conn ? ' disabled' : '') + '></label></div>';
    h += '<div class="simbar"><button id="mPlcConn" class="pri"' + (busy ? ' disabled' : '') + '>' + esc(I18N.tr(conn ? '⏏ Arrêter la supervision' : '📡 Superviser')) + '</button>' +
      (t !== 'logo8' && !conn && L.plcPort ? '<button id="mPlcNew" title="' + esc(I18N.tr('Choisir un autre port COM')) + '">' + esc(I18N.tr('Autre port…')) + '</button>' : '') +
      '<button id="mXfer"' + (busy ? ' disabled' : '') + '>⬇ Transférer</button></div>';
    if (L.info) h += '<div class="small livestat" id="liveInfo">' + esc(I18N.tr(L.info)) + '</div>';
    h += liveSteps(gdSteps());
    h += '<details class="small"><summary>' + esc(I18N.tr('Aide')) + '</summary><div>' + esc(I18N.tr({
      logo8: 'LOGO! 8 (0BA8, 8.1 à 8.4) : dans LOGO!Soft Comfort, menu Outils → Connexions Ethernet, ajoutez une connexion « Serveur Modbus » et cochez l\'accès en lecture, puis transférez le programme. GRAFCET DUO lit les entrées I1 à I24, les sorties Q1 à Q20 et les mémentos M1 à M64 (Modbus TCP, port 502). Les étapes sont lues dans les mémentos M si le programme vient de GRAFCET DUO (onglet Programme), sinon elles sont déduites des entrées. Version installée de GRAFCET DUO nécessaire.',
      logo6: 'LOGO! 0BA4, 0BA5, 0BA6 : branchez le câble PC (USB : pilote installé avec LOGO!Soft Comfort), mettez le LOGO! en RUN, fermez LOGO!Soft Comfort puis cliquez sur « 📡 Superviser » et choisissez le port COM du câble. GRAFCET DUO lit les entrées, les sorties et les mémentos. Chrome, Edge ou version installée.',
      zelio: 'Zelio Logic SR2 / SR3 avec le câble SR2USB01 (pilote installé avec Zelio Soft 2) : fermez Zelio Soft 2, cliquez sur « 📡 Superviser » et choisissez le port COM du câble. Lecture connue à ce jour : les mots de liaison série d\'un programme FBD (SL Out 25 = sorties Q1 à Q16, SL Out 26 = entrées I1 à I16, SL Out 27 et 28 = étapes M1 à M32, par des blocs CNA bits → mot). La lecture directe d\'un programme ladder demande la description des trames du mode monitoring de Zelio Soft 2.',
    }[t])) + '</div></details>';
    return h;
  }
  function plcSteps(t, L, conn, frames) {
    const S = [{ t: 'Choisir l\'automate', sub: PLC.KINDS[t].label, done: true }];
    if (t === 'logo8') S.push({ t: 'Transférer le programme avec LOGO!Soft Comfort, serveur Modbus activé', done: !!frames, opt: true },
      { t: 'Écrire l\'adresse IP du LOGO!', done: !!plcCfg().ip }, { t: 'Cliquer sur « 📡 Superviser »', sub: 'version installée de GRAFCET DUO', done: conn });
    else S.push({ t: t === 'zelio' ? 'Transférer le programme avec Zelio Soft 2, puis fermer Zelio Soft 2' : 'Transférer le programme avec LOGO!Soft Comfort, puis le fermer', done: !!frames, opt: true },
      { t: 'Brancher le câble USB de l\'automate', sub: 'pilote installé avec le logiciel du fabricant', done: conn || !!L.plcPort }, { t: 'Cliquer sur « 📡 Superviser » et choisir le port COM du câble', done: conn });
    S.push({ t: 'Supervision : l\'automate envoie son état', sub: frames ? (L.plcSteps === 'M' ? 'étapes lues dans les mémentos M' : 'étapes déduites des entrées') : '', done: !!frames });
    return { steps: S };
  }
  function plcErr(m) {
    return /NODESK/.test(m) ? 'La liaison Ethernet avec le LOGO! demande la version installée de GRAFCET DUO (Windows, Mac, Linux).'
      : /NET (TIMEOUT|ETIMEDOUT|EHOSTUNREACH|ENETUNREACH)/.test(m) ? I18N.tr('Le LOGO! ne répond pas à l\'adresse {} : vérifiez l\'adresse IP (affichée sur l\'écran du LOGO!) et que cet ordinateur est sur le même réseau.').replace('{}', plcCfg().ip || '?')
        : /NET ECONNREFUSED/.test(m) ? 'Le LOGO! refuse la connexion Modbus : ajoutez un « Serveur Modbus » dans LOGO!Soft Comfort (Outils → Connexions Ethernet), transférez le programme, puis réessayez. Vérifiez aussi le port (502).'
          : /MODBUS/.test(m) ? 'Le LOGO! répond mais refuse la lecture Modbus : vérifiez que l\'accès en lecture est autorisé dans la connexion « Serveur Modbus » de LOGO!Soft Comfort.'
            : /NOREPLY/.test(m) ? (liveTarget() === 'zelio' ? 'Le Zelio ne répond pas sur ce port : vérifiez le câble SR2USB01, que Zelio Soft 2 est fermé et que le bon port COM est choisi.' : 'Le LOGO! ne répond pas sur ce port : vérifiez le câble, que LOGO!Soft Comfort est fermé, que le LOGO! est en RUN et que le bon port COM est choisi.')
              : /LOST/.test(m) ? 'L\'automate ne répond plus (câble débranché ?).'
                : /open/i.test(m) ? 'Le port est déjà utilisé par un autre programme : fermez le logiciel du fabricant (LOGO!Soft Comfort, Zelio Soft 2), puis recommencez.'
                  : 'Supervision impossible : ' + m;
  }
  async function connectPlc(other) {
    const t = liveTarget(), L = App.live, C = plcCfg();
    if (!L || L.plc || L.busy) return;
    if (App.mode !== 'live') setMode('live');
    plcModel(t);
    App.comp = compileM(); L.sim = newSim(); L.at = 0; L.plcT = 0; L.hash = null; L.stale = false;
    if (L.port || L.ws) await disconnectSerial();
    const o = { desk: DESK, portOpen: PY.portOpen, portClose: PY.portClose };
    if (t === 'logo8') {
      if (!DESK || !DESK.mbOpen) { L.info = plcErr('NODESK'); renderPanel(); return; }
      if (!C.ip) { L.info = 'Écrivez l\'adresse IP du LOGO! (menu du LOGO! : Réseau → Adresse IP).'; renderPanel(); return; }
      o.ip = C.ip; o.port = +C.port || 502;
    } else {
      if (!('serial' in navigator)) { L.info = NOSERIAL; renderPanel(); return; }
      try { o.serial = (!other && L.plcPort) || await navigator.serial.requestPort(); }
      catch (e) { L.info = 'Aucun port choisi : cliquez sur « 📡 Superviser » et choisissez le port COM du câble de l\'automate.'; renderPanel(); return; }
      if (typeof BLK !== 'undefined' && BLK.stopAll) { try { await BLK.stopAll(); } catch (e) { /* rien */ } }
    }
    L.busy = true; L.connAt = Date.now(); L.info = t === 'logo8' ? I18N.tr('Connexion à {}…').replace('{}', o.ip) : 'Connexion à l\'automate…'; renderPanel();
    try {
      const h = await PLC.connect(t, o, (st) => applyPlc(st));
      L.busy = false; L.plc = h; L.plcInfo = h.info || PLC.KINDS[t].label;
      if (o.serial) { L.plcPort = o.serial; PY.portHold(o.serial, () => disconnectSerial()); }
      L.info = 'Connecté : lecture de l\'état de l\'automate…'; renderPanel();
    } catch (e) { L.busy = false; L.plc = null; L.info = plcErr(String(e && e.message || e)); renderPanel(); }
  }
  // état lu dans l'automate → entrées, sorties, étapes (mémentos M du programme GRAFCET DUO, ou déduites des entrées)
  function applyPlc(st) {
    const L = App.live; if (!L || App.mode !== 'live') return;
    if (st.error) { L.plc = null; L.info = plcErr(st.error); renderPanel(); return; }
    if (!L.plc && L.at) return;
    const c = App.comp, sim = L.sim, al = ladder().al || {}, now = performance.now();
    const first = !L.at || Date.now() - L.at > 3000;
    L.at = Date.now();
    const get = (tab, ref, k) => { const i = PLC.refIdx(ref, k); return tab && i && tab[i] != null ? tab[i] : null; };
    if (st.I) c.inputs.forEach((n) => { const v = get(st.I, (al.in || {})[n], 'I'); if (v != null) sim.inputs[n] = v; });
    const outs = () => { if (st.Q) c.outputs.forEach((n) => { const v = get(st.Q, (al.out || {})[n], 'Q'); if (v != null) sim.vals[n] = v; }); };
    const ints = () => { if (st.M) c.internals.forEach((n) => { const v = get(st.M, (al.internal || {})[n], 'M'); if (v != null) sim.vals[n] = v; }); };
    let how = 'local';
    if (c.lang === 'ladder') { ints(); outs(); how = 'M'; sim.showOnly = true; if (sim.scanView) sim.scanView(); }
    else {
      const mx = st.M ? c.steps.map((s) => get(st.M, (al.step || {})[s.id], 'M')) : [];
      if (mx.some((v) => v === 1)) {
        how = 'M';
        const prevX = sim.X || new Set();
        sim.time = now; sim.X = new Set(c.steps.filter((s, i) => mx[i]).map((s) => s.id));
        c.steps.forEach((s) => { if (sim.X.has(s.id) && !prevX.has(s.id)) sim.tAct[s.id] = now; });
        ints(); outs();
        sim.active = {};
        c.steps.forEach((s) => { if (sim.X.has(s.id)) s.acts.forEach((a, k) => { if (a.type !== 'cond' || sim.ev(a.cond, false)) sim.active[s.id + ':' + (a.i != null ? a.i : k)] = 1; }); });
        sim.updateTrState(false);
      } else { sim.cycle(L.plcT ? Math.min(1000, now - L.plcT) : 0); outs(); }
    }
    L.plcT = now; L.plcSteps = how;
    L.info = I18N.tr('Connecté') + ' · ' + (st.info || L.plcInfo || '') + ' · ' + I18N.tr(how === 'M' ? (c.lang === 'ladder' ? 'entrées, sorties et mémentos lus dans l\'automate' : 'étapes lues dans les mémentos M') : st.sl ? 'mots SL Out lus (programme FBD)' : 'étapes déduites des entrées (le programme de l\'automate n\'est pas lu)') + ' · ' + new Date().toLocaleTimeString('fr-FR');
    if (first) setTimeout(renderPanel, 0);
    refresh();
  }
  function applyFrame(line) {
    const ipm = /^GD;IP=([\d.]+)/.exec(line);
    if (ipm) { const N = netCfgM(); if (ipm[1] !== '0.0.0.0' && N.lastIp !== ipm[1]) { N.lastIp = ipm[1]; save(); } App.live.netIp = ipm[1]; if (App.live.netWait) { App.live.netWait = false; App.live.info = I18N.tr('La carte est sur le réseau à l\'adresse {} : vous pouvez choisir la liaison « Réseau ».').replace('{}', ipm[1]); renderPanelLight(); } return; }
    const nw = /^GD;NET=ATTENTE (\S+)(?: (.*))?$/.exec(line.trim());
    if (nw) { App.live.netWait = true; App.live.info = '⚠ ' + netWaitMsg(nw[1], nw[2] || ''); renderPanelLight(); return; }
    if (/^GD;NET=ERREUR/.test(line)) { App.live.info = '⚠ Réseau de la carte : ' + line.replace(/^GD;NET=ERREUR\s*/, ''); renderPanelLight(); return; }
    if (/^GD;.*PROG=AUCUN/.test(line)) { App.live.info = 'Le moteur GRAFCET DUO est dans l\'Arduino mais sans programme : cliquez sur « Transférer ».'; renderPanelLight(); return; }
    const f = GC.parseFrame(line); if (!f) return;
    const sim = App.live.sim, c = App.comp;
    App.live.boardF = f.F;
    const stale = f.H != null && App.live.hash != null && f.H !== App.live.hash;
    const first = !App.live.at || Date.now() - App.live.at > 3000;
    App.live.at = Date.now(); App.live.stale = stale; if (!stale) App.live.xferOK = true;
    if (first) setTimeout(renderPanel, 0);
    const noF = App.live.force && !f.F && Date.now() - (App.live.forceSince || 0) > 2000;
    const okInfo = () => (noF ? '⚠ Le programme de la carte ne gère pas encore les entrées virtuelles : cliquez sur « Transférer » pour envoyer la nouvelle version. · ' : '') + (stale ? '⚠ Le programme de la carte n\'est pas celui du dessin actuel (modifié depuis le transfert ?) : cliquez sur « Transférer » · ' : '') + 'Connecté · trame reçue à ' + new Date().toLocaleTimeString('fr-FR') + (App.live.ws ? ' · par le réseau' : App.live.netIp && App.live.netIp !== '0.0.0.0' ? ' · adresse réseau ' + App.live.netIp : '');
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
    const prevX = sim.X || new Set();
    sim.X = new Set(c.steps.filter((s, i) => f.X[i]).map((s) => s.id));
    c.steps.forEach((s, i) => { sim.tAct[s.id] = sim.time - (f.E[i] || 0); });
    c.inputs.forEach((n, i) => (sim.inputs[n] = f.I[i] ? 1 : 0));
    const vn = c.outputs.concat(c.internals); vn.forEach((n, i) => (sim.vals[n] = f.V[i] ? 1 : 0));
    c.counters.forEach((n, i) => (sim.cnt[n] = f.C[i] || 0));
    sim.active = {};
    c.steps.forEach((s) => { if (sim.X.has(s.id)) s.acts.forEach((a, k) => { if (a.type !== 'cond' || sim.ev(a.cond, false)) sim.active[s.id + ':' + (a.i != null ? a.i : k)] = 1; }); });
    // affichages : recalculés à partir des valeurs reçues (messages à l'activation de l'étape)
    sim.disp = sim.disp || {}; sim.msgs = sim.msgs || [];
    c.steps.forEach((s) => {
      if (!sim.X.has(s.id)) return;
      (s.disp || []).forEach((d) => { sim.active[s.id + ':' + d.i] = 1; if (d.dev === 'MSG') { if (!prevX.has(s.id)) sim.msgs.push(sim.dispText(d)); } else sim.disp[d.dev] = sim.dispText(d); });
    });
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
    const m = withoutNetworkSecrets(App.model);
    m.steps = []; m.transitions = []; if (m.schema) { m.schema.items = []; m.schema.wires = []; }
    download(fileBase() + ' - sujet élève.grafcet', JSON.stringify(m, null, 1), 'application/json');
    flash('Sujet élève enregistré (sans GRAFCET ni schéma). Sur l\'autre PC : bouton « Ouvrir ».');
  }
  // correcteur orthographique : textes rédigés (fonctionnement à programmer, titre, noms) dans la langue choisie ;
  // jamais dans les champs de code (réceptivités, actions, adresses…)
  const SPELL_LANGS = { fr: 'Français', en: 'English', es: 'Español', pt: 'Português', de: 'Deutsch', it: 'Italiano', el: 'Ελληνικά', ru: 'Русский', uk: 'Українська', sq: 'Shqip', ar: 'العربية', zh: '中文' };
  const SPELL_NODICT = { ar: 1, zh: 1 };   // pas de dictionnaire Hunspell (le chinois ne se corrige pas ainsi)
  const SPELL_PROSE = '#sujetTxt, #pTitle, #poName, #ldCom, input.pop[data-k="txt"], input[data-spell], textarea[data-spell]';
  // le texte déjà écrit est revérifié quand le dictionnaire est prêt (sinon il ne l'est qu'à la frappe suivante)
  function spellRecheck() {
    const el = document.activeElement;
    if (!el || !el.matches || !el.matches(SPELL_PROSE) || !spellCfg().on) return;
    el.lang = spellLang(); el.spellcheck = false;
    setTimeout(() => { if (document.activeElement === el) el.spellcheck = true; }, 30);
  }
  let spellLast = '';
  function spellCfg() { let c = null; try { c = JSON.parse(localStorage.getItem('grafcetduo.spell') || 'null'); } catch (e) { /* rien */ } return Object.assign({ on: true, lang: '' }, c || {}); }
  function spellLang() { const c = spellCfg(); return c.lang || I18N.lang || 'fr'; }
  function spellApply(force) {
    const c = spellCfg(), key = (c.on ? 1 : 0) + spellLang() + I18N.lang;
    if (!force && key === spellLast) return; spellLast = key;
    document.querySelectorAll(SPELL_PROSE).forEach((el) => { el.spellcheck = c.on; el.lang = spellLang(); });
    if (DESK && DESK.spell) DESK.spell(spellLang(), c.on, I18N.lang).then((r) => { if (c.on && r && !r.ok) flash(I18N.tr('Pas de dictionnaire pour cette langue : le correcteur orthographique est inactif.')); spellState(r); setTimeout(spellPoll, 1500); }).catch(() => {});
  }
  let spellSt = '', spellTries = 0;
  function spellState(r) {
    const c = spellCfg(), was = spellSt;
    spellSt = !c.on ? '' : !r || !r.ok ? '⚠' : (r.state || []).includes('ok') ? '✓' : (r.state || []).includes('erreur') ? '⚠' : '…';
    if (spellSt === '✓' && was !== '✓') spellRecheck();
    if (spellSt === '…' && spellTries++ < 20) setTimeout(spellPoll, 700);
    const el = document.getElementById('spellSt'); if (el) { el.textContent = spellSt; el.title = I18N.tr(spellSt === '✓' ? 'Dictionnaire chargé.' : spellSt === '⚠' ? 'Dictionnaire non chargé : le correcteur est inactif.' : 'Chargement du dictionnaire…'); }
  }
  function spellPoll() { const c = spellCfg(); if (DESK && DESK.spell && c.on) DESK.spell(spellLang(), true, I18N.lang).then(spellState).catch(() => {}); }
  function spellSelect() {
    const c = spellCfg(), v = c.on ? c.lang : 'off';
    return '<label class="spellsel" title="' + esc(I18N.tr('Correcteur orthographique : les mots inconnus sont soulignés ; clic droit pour les suggestions.')) + '">✓ ' + esc(I18N.tr('Orthographe')) + ' <select id="spellSel">' +
      '<option value="off"' + (v === 'off' ? ' selected' : '') + '>' + esc(I18N.tr('désactivée')) + '</option><option value=""' + (v === '' ? ' selected' : '') + '>' + esc(I18N.tr('langue du logiciel')) + '</option>' +
      Object.keys(SPELL_LANGS).map((k) => '<option value="' + k + '"' + (v === k ? ' selected' : '') + '>' + esc(SPELL_LANGS[k]) + (SPELL_NODICT[k] ? ' (—)' : '') + '</option>').join('') + '</select>' + (DESK && DESK.spell ? '<b id="spellSt">' + esc(spellSt) + '</b>' : '') + '</label>';
  }
  document.addEventListener('focusin', (e) => {
    const el = e.target;
    if (!el || !el.matches || !el.matches('textarea, input:not([type]), input[type=text], input[type=search]')) return;
    const prose = el.matches(SPELL_PROSE), c = spellCfg();
    el.spellcheck = prose && c.on;
    if (prose) { el.lang = spellLang(); spellApply(); if (c.on) setTimeout(spellRecheck, 60); }
  }, true);
  document.addEventListener('change', (e) => {
    if (!e.target || e.target.id !== 'spellSel') return;
    const v = e.target.value, c = v === 'off' ? { on: false, lang: spellCfg().lang } : { on: true, lang: v };
    try { localStorage.setItem('grafcetduo.spell', JSON.stringify(c)); } catch (x) { /* rien */ }
    spellTries = 0; spellApply(true);
    if (c.on && SPELL_NODICT[spellLang()]) flash(I18N.tr('Pas de dictionnaire pour cette langue : le correcteur orthographique est inactif.'));
    const t = document.getElementById('sujetTxt'); if (t) { t.blur(); t.focus(); }
  });
  // fichier .zip sans compression (méthode « stockée ») : noms en UTF-8, CRC-32
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function makeZip(files) {
    const enc = new TextEncoder(), parts = [], central = []; let off = 0;
    const d = new Date(), dt = ((d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)) & 0xffff, dd = (((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xffff;
    files.forEach((f) => {
      const name = enc.encode(f.name), data = typeof f.data === 'string' ? enc.encode(f.data) : f.data;
      let c = 0xffffffff; for (let i = 0; i < data.length; i++) c = CRC[(c ^ data[i]) & 255] ^ (c >>> 8); c = (c ^ 0xffffffff) >>> 0;
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true); h.setUint16(10, dt, true); h.setUint16(12, dd, true);
      h.setUint32(14, c, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
      parts.push(new Uint8Array(h.buffer), name, data);
      const e = new DataView(new ArrayBuffer(46));
      e.setUint32(0, 0x02014b50, true); e.setUint16(4, 20, true); e.setUint16(6, 20, true); e.setUint16(8, 0x0800, true); e.setUint16(10, 0, true); e.setUint16(12, dt, true); e.setUint16(14, dd, true);
      e.setUint32(16, c, true); e.setUint32(20, data.length, true); e.setUint32(24, data.length, true); e.setUint16(28, name.length, true); e.setUint32(42, off, true);
      central.push(new Uint8Array(e.buffer), name);
      off += 30 + name.length + data.length;
    });
    const size = central.reduce((a, b) => a + b.length, 0), z = new DataView(new ArrayBuffer(22));
    z.setUint32(0, 0x06054b50, true); z.setUint16(8, files.length, true); z.setUint16(10, files.length, true); z.setUint32(12, size, true); z.setUint32(16, off, true);
    return new Blob(parts.concat(central, [new Uint8Array(z.buffer)]), { type: 'application/zip' });
  }
  // dossier complet d'une partie opérative : tout ce qu'il faut pour la refaire, la donner aux élèves ou à un collègue
  function exportBundle() {
    if (!App.model.po || !App.model.po.devices.length) { flash('Créez ou chargez d\'abord une partie opérative.'); return; }
    const base = fileBase(), m = withoutNetworkSecrets(App.model), title = App.model.title || base;
    const eleve = JSON.parse(JSON.stringify(m)); eleve.steps = []; eleve.transitions = []; if (eleve.schema) { eleve.schema.items = []; eleve.schema.wires = []; }
    const rec = PO.sysRecord(title), nm = PO.nomenclature(), z0 = (App.model.mapping || {}).zelio || {};
    let al = {}; try { al = ladder().al || {}; } catch (e) { /* rien */ }
    const z = new Proxy({}, { get: (o, n) => z0[n] || (al.in || {})[n] || (al.out || {})[n] || '' });
    const scene = PO.sceneSVG(), d = new Date().toLocaleDateString(I18N.lang === 'fr' ? 'fr-FR' : undefined);
    const row = (k) => ([n, l]) => '<tr><td><b>' + esc(n) + '</b></td><td>' + esc(I18N.tr(k)) + '</td><td>' + esc(z[n] || '') + '</td><td>' + esc(I18N.tr(l)) + '</td></tr>';
    const fiche = '<!DOCTYPE html><html lang="' + esc(I18N.lang || 'fr') + '"><head><meta charset="utf-8"><title>' + esc(title) + '</title><style>body{font-family:system-ui,"Segoe UI",Arial,sans-serif;max-width:900px;margin:24px auto;padding:0 16px;color:#111}h1{margin:0 0 4px}.meta{color:#555;margin:0 0 18px}.po svg{max-width:100%;height:auto;border:1px solid #ddd;border-radius:8px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccc;padding:5px 8px;text-align:left}th{background:#f1f5f9}.suj{background:#fffbeb;border:1px solid #fde68a;border-radius:8px;padding:6px 14px}@media print{.po svg{border:none}}</style></head><body>' +
      '<h1>' + esc(title) + '</h1><p class="meta">' + esc(d) + ' — GRAFCET DUO</p>' +
      (App.model.po.sujet ? '<h2>' + esc(I18N.tr('Fonctionnement à programmer')) + '</h2><div class="suj">' + PO.sujetHTML(App.model.po.sujet) + '</div>' : '') +
      '<h2>' + esc(I18N.tr('Partie opérative')) + '</h2><div class="po">' + scene + '</div>' +
      '<h2>' + esc(I18N.tr('Variables')) + '</h2><table><tr><th>' + esc(I18N.tr('Nom')) + '</th><th>' + esc(I18N.tr('Type')) + '</th><th>' + esc(I18N.tr('Repère')) + '</th><th>' + esc(I18N.tr('Description')) + '</th></tr>' +
      nm.ins.map(row('Entrée')).join('') + nm.outs.map(row('Sortie')).join('') + '</table></body></html>';
    const files = [
      { name: base + '.grafcet', data: JSON.stringify(m, null, 1) },
      { name: base + ' - sujet élève.grafcet', data: JSON.stringify(eleve, null, 1) },
      { name: base + '.gdpo', data: JSON.stringify(rec, null, 1) },
      { name: base + ' - partie opérative.svg', data: scene },
      { name: base + ' - fiche sujet.html', data: fiche },
    ];
    if ((App.model.steps || []).length > 1) files.push({ name: base + ' - GRAFCET corrigé.svg', data: grafcetSVGStandalone(App.model) });
    if (isLd()) { try { files.push({ name: base + ' - ladder.svg', data: LDUI.exportSVG() }); } catch (e) { /* rien */ } }
    files.push({ name: 'LISEZ-MOI.txt', data: [
      title + ' — ' + I18N.tr('dossier complet exporté par GRAFCET DUO') + ' (' + d + ')', '',
      base + '.grafcet : ' + I18N.tr('projet complet avec le corrigé (bouton « Ouvrir » de GRAFCET DUO).'),
      base + ' - sujet élève.grafcet : ' + I18N.tr('partie opérative, fonctionnement et affectation, sans GRAFCET ni schéma (à donner aux élèves).'),
      base + '.gdpo : ' + I18N.tr('partie opérative pour la liste « Système prêt » (onglet Partie opérative → Importer).'),
      base + ' - fiche sujet.html : ' + I18N.tr('fiche imprimable : fonctionnement, dessin de la partie opérative, variables.'),
      base + ' - partie opérative.svg : ' + I18N.tr('dessin de la partie opérative.'),
    ].concat((App.model.steps || []).length > 1 ? [base + ' - GRAFCET corrigé.svg : ' + I18N.tr('GRAFCET corrigé.')] : []).join('\r\n') + '\r\n' });
    const blob = makeZip(files), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = base + ' - dossier complet.zip';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    flash(I18N.tr('Dossier complet enregistré : {} fichiers dans un .zip.').replace('{}', files.length));
  }
  function withoutNetworkSecrets(m){const c=JSON.parse(JSON.stringify(m));if(c.mapping&&c.mapping.net){delete c.mapping.net.pass;delete c.mapping.net.code;}return c;}
  function saveFile() { download(fileBase() + '.grafcet', JSON.stringify(withoutNetworkSecrets(App.model), null, 1), 'application/json'); }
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
    if (App.tab === 'blk') { $('#status').textContent = BLK.status(); return; }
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
  // les liens mènent à la page de téléchargement du site (plus simple que la page GitHub pour les non-initiés)
  const SITE = 'https://deltapassion.github.io/GRAFCET-DUO/';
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
      $('#updGo').href = SITE + '#telecharger';
      $('#updNews').href = SITE + '#fonctions';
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
    $('#ver').textContent = 'v' + VERSION; $('#ver').title = 'GRAFCET DUO ' + VERSION + ' — __BUILD__';
    $$('.tab').forEach((b) => b.addEventListener('click', () => { closeInline(true); if (App.tab === 'blk' && b.dataset.tab !== 'blk') BLK.stopAll(); if (b.dataset.tab === 'blk' && App.mode !== 'edit') setMode('edit'); /* la supervision du GRAFCET libère le port avant les blocs */ if (App.sel && ((App.sel.type === 'dev' && b.dataset.tab !== 'po') || (App.sel.type === 'sch' && b.dataset.tab !== 'rac'))) App.sel = null; if (b.dataset.tab === 'grafcet' && App.mode === 'edit' && ldUnchanged()) { backToGrafcet(); return; } App.tab = b.dataset.tab; if (App.tab === 'blk') { syncBlkFromGrafcet(); blkFromGrafcetAuto(); } renderPanel(); render(); renderStatus(); if (App.tab === 'grafcet') setTimeout(render, 0); }));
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
    ls.addEventListener('change', () => { I18N.set(ls.value); BLK.relang(); renderPanel(); render(); spellApply(true); });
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
    $('#zModel').addEventListener('change', (e) => { pushUndo(); GC.useModel(App.model.mapping, e.target.value); changed(); });
    $('#bCopy').addEventListener('click', () => { const t = progText(); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => flash('Copié dans le presse-papiers.'), () => flash('Copie impossible ici : utilisez « Télécharger ».')); });
    $('#bDl').addEventListener('click', () => {
      const ext = { eq: ['- équations.txt', 'text/plain'], zelio: ['- ladder.txt', 'text/plain'], st: ['.st', 'text/plain'], ino: ['.ino', 'text/plain'], py: [' - Raspberry Pi.py', 'text/x-python'], pico: [' - main.py', 'text/x-python'], esp: [' - ESP32 - main.py', 'text/x-python'] }[App.prog];
      download(fileBase() + ext[0], progText(), ext[1] + ';charset=utf-8');
    });
    $('#bAbout').addEventListener('click', () => $('#aboutModal').classList.add('on'));
    $('#bUpd').addEventListener('click', () => checkUpdate(true));
    setTimeout(() => checkUpdate(false), 2500);
    $('#aboutClose').addEventListener('click', () => $('#aboutModal').classList.remove('on'));
    $('#netClose').addEventListener('click', () => $('#netModal').classList.remove('on'));
    $('#netSave').addEventListener('click', saveNetDlg);
    $('#netNewCode').addEventListener('click', () => { $('#netCode').value = String(1000 + Math.floor(Math.random() * 9000)); });
    $('#mpyGo').addEventListener('click', mpyGo);
    $('#mpyClose').addEventListener('click', () => { if (mpyBusy) return; ++mpyEpoch; mpyJob = null; $('#mpyModal').classList.remove('on'); });
    $('#mpyFile').addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) mpyInstall(f); });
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
      // ladder direct dans le projet courant : il part du GRAFCET du projet (même fonctionnement), s'il y en a un
      setLang('ladder');
    });
    $('#ldBoxGo').addEventListener('click', () => { App.tab = 'ladder'; render(); renderPanel(); });
    $('#ladderView').addEventListener('click', (e) => { const k = e.target.closest('[data-cv]'); if (!k) return; if (k.dataset.cv === 'back') { App.tab = 'blk'; renderPanel(); render(); renderStatus(); } else BLK.convert(k.dataset.cv); });
    $('#blkBoxL').addEventListener('click', () => BLK.convert('ladder'));
    $('#blkBoxBack').addEventListener('click', () => { App.tab = 'blk'; renderPanel(); render(); renderStatus(); });
    $('#ldBoxBack').addEventListener('click', () => setLang('grafcet'));
    $('#bLdGraf').addEventListener('click', () => setLang('grafcet'));
    $('#bLdToG').addEventListener('click', ldToGrafcet);
    $('#ldBoxToG').addEventListener('click', ldToGrafcet);
    $('#bFiche3').addEventListener('click', showFiche);
    $('#bLdSvg').addEventListener('click', () => download(fileBase() + ' - ladder.svg', LDUI.exportSVG(), 'image/svg+xml'));
    $('#bLdEx').addEventListener('click', () => { if (ladder().lines && !confirm('Remplacer le programme ladder par l\'exemple ?')) return; pushUndo(); App.model.ld = LD.example(); if (!App.model.title || /^(Nouveau|Programme ladder)/.test(App.model.title)) App.model.title = 'Marche / arrêt avec auto-maintien'; LDUI.ed.sel = null; App.sel = null; changed(); });
    BLK.init({ App, save, renderPanel, flash, mpyAsk, xferUI, applyConverted, liveSteps, pushUndo, gKey, sideView, openTab: (t) => { App.tab = t; renderPanel(); render(); renderStatus(); }, releaseSerial: () => (App.live && App.live.port ? disconnectSerial() : null) });
    GBLK.init({ App, changed, pushUndo });
    setInterval(liveDot, 600);
    $('#liveDot').addEventListener('click', () => { const w = $('#liveDot').dataset.where; closeInline(true); if (w === 'blk') App.tab = 'blk'; else if (App.tab !== 'grafcet' && App.tab !== 'ladder') App.tab = isLd() ? 'ladder' : 'grafcet'; renderPanel(); render(); renderStatus(); });
    Schema.init({ App, changed, pushUndo, renderPanel, save, flash, ladder, probe: currentProbe, renderCorrige, download, fileBase, pressInput });
    setTimeout(() => spellApply(true), 0);
    PO.init({ App, changed, pushUndo, renderPanel, exportBundle, spellSelect, tr: (t) => I18N.tr(t), drawGrafcet: (m, p, o) => (LD.isOn(m) ? LDUI.draw(p && p.view ? p : null, true).svg : drawGrafcet(m, p, o)), bbox: (m) => { if (!LD.isOn(m)) return bbox(m); const d = LDUI.draw(null, true); return { x: 0, y: 0, w: d.w, h: d.h }; }, flash, save, exportSujet, openGrafcet: (sel) => {
      // passe à l'onglet GRAFCET pour le modifier (le cadre de la partie opérative n'est qu'un aperçu)
      if (App.sel && App.sel.type === 'dev') App.sel = null;
      if (isLd()) { App.tab = 'ladder'; render(); renderPanel(); return; }
      App.tab = 'grafcet';
      App.model.po.paneInGraf = true;
      if (sel && App.mode === 'edit') App.sel = sel;
      else if (App.mode === 'edit' && App.model.steps.length === 1 && !App.model.transitions.length) App.sel = { type: 'step', id: App.model.steps[0].id };
      render(); renderPanel();
      requestAnimationFrame(() => { fitView(); if (App.mode === 'edit' && App.model.steps.length === 1 && !App.model.transitions.length) flash('Cliquez sur le ＋ rond sous l\'étape 0 (ou Entrée) pour ajouter la transition et l\'étape suivante.'); });
    }, kick: () => { if (App.mode === 'sim' && App.sim) { PO.step(0, App.sim, true); App.sim.cycle(0); refresh(); } else if (App.mode === 'live') { poLiveSync(true); render(); } } });
    PO.bindPane($('#poSvg2'));
    GDZoom.attach($('#poZ2'), 'poPane');
    bindCanvas(); bindKeys();
    window.addEventListener('resize', render);
    renderPanel(); renderStatus();
    requestAnimationFrame(() => { fitView(); requestAnimationFrame(loop); });
  }
  window.GD = App;
  document.addEventListener('DOMContentLoaded', init);
})();
