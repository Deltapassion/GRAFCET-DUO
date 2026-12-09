/* =====================================================================
   GRAFCET DUO — noyau : analyse, simulation, génération de programmes
   Auteur : Jacques Branas (avec Claude)
   ===================================================================== */
const GC = (function () {
  'use strict';

  // ------------------------------------------------------------------
  // 1. Analyse des réceptivités
  //    a.b  a*b  a&b  : ET      a+b  a|b : OU      /a  !a : NON
  //    ↑a  ^a : front montant   ↓a : front descendant
  //    5s/X2  500ms/X3  t/X2/5s : temporisation   C1>=3 : compteur
  //    =1 ou 1 : toujours vraie
  // ------------------------------------------------------------------
  function tokenize(src) {
    const s = String(src).replace(/[·•∙]/g, '.').replace(/¬/g, '/');
    const t = [];
    let i = 0;
    while (i < s.length) {
      const c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      const rest = s.slice(i);
      let m = rest.match(/^(\d+(?:[.,]\d+)?)\s*(ms|s|min)\s*\/\s*X(\d+)/i);
      if (m) { t.push({ k: 'timer', ms: toMs(m[1], m[2]), step: +m[3] }); i += m[0].length; continue; }
      m = rest.match(/^t\s*\/\s*X(\d+)\s*\/\s*(\d+(?:[.,]\d+)?)\s*(ms|s|min)/i);
      if (m) { t.push({ k: 'timer', ms: toMs(m[2], m[3]), step: +m[1] }); i += m[0].length; continue; }
      m = rest.match(/^[A-Za-z_][A-Za-z0-9_]*/);
      if (m) { t.push({ k: 'id', v: m[0] }); i += m[0].length; continue; }
      m = rest.match(/^\d+/);
      if (m) { t.push({ k: 'num', v: +m[0] }); i += m[0].length; continue; }
      m = rest.match(/^(>=|<=|<>|!=|=|>|<)/);
      if (m) { t.push({ k: 'cmp', v: m[0] === '!=' ? '<>' : m[0] }); i += m[0].length; continue; }
      if ('.*&'.includes(c)) { t.push({ k: 'and' }); i++; continue; }
      if ('+|'.includes(c)) { t.push({ k: 'or' }); i++; continue; }
      if ('/!'.includes(c)) { t.push({ k: 'not' }); i++; continue; }
      if (c === '↑' || c === '^') { t.push({ k: 'rise' }); i++; continue; }
      if (c === '↓') { t.push({ k: 'fall' }); i++; continue; }
      if (c === '(') { t.push({ k: 'lp' }); i++; continue; }
      if (c === ')') { t.push({ k: 'rp' }); i++; continue; }
      throw new Error('caractère inattendu « ' + c + ' »');
    }
    return t;
  }
  function toMs(v, u) {
    const n = parseFloat(String(v).replace(',', '.'));
    u = u.toLowerCase();
    return Math.round(u === 'ms' ? n : u === 's' ? n * 1000 : n * 60000);
  }

  function parseExpr(src) {
    const str = String(src || '').trim();
    if (str === '' || str === '=1' || str === '1') return { op: 'const', v: 1 };
    if (str === '=0' || str === '0') return { op: 'const', v: 0 };
    const tk = tokenize(str);
    let p = 0;
    const peek = () => tk[p];
    const next = () => tk[p++];
    const startsFactor = (x) => x && ['id', 'not', 'rise', 'fall', 'lp', 'timer', 'num'].includes(x.k);
    function pOr() {
      const a = [pAnd()];
      while (peek() && peek().k === 'or') { next(); a.push(pAnd()); }
      return a.length === 1 ? a[0] : { op: 'or', a };
    }
    function pAnd() {
      const a = [pUn()];
      while (peek() && (peek().k === 'and' || startsFactor(peek()))) {
        if (peek().k === 'and') next();
        a.push(pUn());
      }
      return a.length === 1 ? a[0] : { op: 'and', a };
    }
    function pUn() {
      const x = next();
      if (!x) throw new Error('expression incomplète');
      if (x.k === 'not') return { op: 'not', x: pUn() };
      if (x.k === 'rise' || x.k === 'fall') {
        const v = next();
        if (!v || v.k !== 'id') throw new Error('un front (↑ ou ↓) doit porter sur une variable');
        return { op: x.k, name: v.v };
      }
      if (x.k === 'lp') {
        const e = pOr();
        const r = next();
        if (!r || r.k !== 'rp') throw new Error('parenthèse fermante manquante');
        return e;
      }
      if (x.k === 'timer') return { op: 'timer', ms: x.ms, step: x.step };
      if (x.k === 'num') {
        if (x.v === 0 || x.v === 1) return { op: 'const', v: x.v };
        throw new Error('nombre isolé « ' + x.v + ' »');
      }
      if (x.k === 'id') {
        if (peek() && peek().k === 'cmp') {
          const c = next().v;
          const n = next();
          if (!n || n.k !== 'num') throw new Error('valeur attendue après « ' + c + ' »');
          return { op: 'cmp', name: x.v, cmp: c, val: n.v };
        }
        return { op: 'var', name: x.v };
      }
      throw new Error('élément inattendu');
    }
    const e = pOr();
    if (p < tk.length) throw new Error('expression mal formée (parenthèse en trop ?)');
    return e;
  }

  // Actions :  KM1 (continue)   KM1 si a (conditionnelle)
  //            KM1:=1  KM1:=0 (mémorisées à l'activation)
  //            C1+  (incrémente le compteur)   C1:=0 (remise à zéro)
  //            LCD1 "Pièces : " C1   OLED3 "…"   SEG C1   MSG "Cycle terminé" (affichages)
  const DISP_RE = /^(LCD[12]|OLED[1-8]|SEG|MSG)\s+(?!(?:si|if)\b)(.+)$/i;
  function parseDisp(s) {
    const m = s.match(DISP_RE); if (!m) return null;
    const dev = m[1].toUpperCase(), items = [];
    const re = /"([^"]*)"|«\s?([^»]*?)\s?»|([A-Za-z_]\w*)|(\S)/g;
    let x;
    while ((x = re.exec(m[2]))) {
      if (x[1] !== undefined || x[2] !== undefined) items.push({ t: 's', v: x[1] !== undefined ? x[1] : x[2] });
      else if (x[3]) items.push({ t: 'v', v: x[3] });
      else throw new Error('affichage : mettez le texte entre guillemets, par exemple ' + dev + ' "Bonjour"');
    }
    if (!items.length) throw new Error('affichage vide');
    return { type: 'disp', dev, key: dev, items, src: s };
  }
  function parseAction(src) {
    const s = String(src).trim();
    if (!s) return null;
    const dsp = parseDisp(s); if (dsp) return dsp;
    let m = s.match(/^([A-Za-z_]\w*)\s*(?:\+\+|\+|:=\s*\1\s*\+\s*1)$/);
    if (m && isCounterName(m[1])) return { type: 'inc', name: m[1], src: s };
    // sorties de vérins : A+ / A- (sortie et rentrée de tige)
    m = s.match(/^([A-Za-z_]\w*[+-])$/);
    if (m) return { type: 'cont', name: m[1], src: s };
    m = s.match(/^([A-Za-z_]\w*[+-])\s+(?:si|if)\s+(.+)$/i);
    if (m) return { type: 'cond', name: m[1], cond: parseExpr(m[2]), condSrc: m[2], src: s };
    m = s.match(/^([A-Za-z_]\w*[+-])\s*:=\s*([01])$/);
    if (m) return { type: m[2] === '1' ? 'set' : 'reset', name: m[1], src: s };
    m = s.match(/^([A-Za-z_]\w*)\s*(?:\+\+|:=\s*\1\s*\+\s*1)$/);
    if (m) return { type: 'inc', name: m[1], src: s };
    m = s.match(/^([A-Za-z_]\w*)\s*:=\s*([01])$/);
    if (m) {
      if (isCounterName(m[1])) {
        if (m[2] === '0') return { type: 'creset', name: m[1], src: s };
        throw new Error('pour un compteur, utilisez « ' + m[1] + '+ » ou « ' + m[1] + ':=0 »');
      }
      return { type: m[2] === '1' ? 'set' : 'reset', name: m[1], src: s };
    }
    m = s.match(/^([A-Za-z_]\w*)\s+(?:si|if)\s+(.+)$/i);
    if (m) return { type: 'cond', name: m[1], cond: parseExpr(m[2]), condSrc: m[2], src: s };
    m = s.match(/^([A-Za-z_]\w*)$/);
    if (m) return { type: 'cont', name: m[1], src: s };
    throw new Error('action non reconnue « ' + s + ' »');
  }
  const isCounterName = (n) => /^C\d+$/i.test(n);
  const isStepName = (n) => /^X\d+$/.test(n);

  // ------------------------------------------------------------------
  // 2. Compilation du modèle dessiné
  // ------------------------------------------------------------------
  function compile(model, mapping) {
    mapping = mapping || model.mapping || {};
    const types = mapping.types || {};
    const errors = [];
    const steps = model.steps.map((s) => ({ ...s, acts: [] }));
    const byId = Object.create(null), byNum = Object.create(null);
    steps.forEach((s) => {
      if(byId[s.id] || !Number.isSafeInteger(s.num) || s.num<0)errors.push({where:'X'+s.num,msg:'identifiant ou numéro d’étape invalide'});
      byId[s.id] = s;
      if (byNum[s.num] !== undefined) errors.push({ where: 'X' + s.num, msg: 'numéro d\'étape utilisé deux fois' });
      byNum[s.num] = s;
    });
    const transitionNums = new Set();
    const trans = model.transitions.map((t) => {
      if (!Number.isSafeInteger(t.num) || t.num < 0 || transitionNums.has(t.num)) errors.push({where:'t'+t.num,id:t.id,msg:'numéro de transition invalide ou utilisé deux fois'});
      transitionNums.add(t.num);
      if (t.up.some(id => !byId[id]) || t.down.some(id => !byId[id])) errors.push({where:'t'+t.num,id:t.id,msg:'liaison vers une étape inexistante'});
      let ast = null;
      try { ast = parseExpr(t.rec); } catch (e) { errors.push({ where: 't' + t.num, id: t.id, msg: e.message }); ast = { op: 'const', v: 0 }; }
      const up = t.up.filter((id) => byId[id]);
      const down = t.down.filter((id) => byId[id]);
      if (!up.length) errors.push({ where: 't' + t.num, id: t.id, msg: 'aucune étape en amont' });
      if (!down.length) errors.push({ where: 't' + t.num, id: t.id, msg: 'aucune étape en aval' });
      return { ...t, ast, up, down };
    });
    steps.forEach((s) => {
      s.disp = [];
      (s.actions || []).filter((a) => String(a).trim()).forEach((a, i) => {
        try {
          const p = parseAction(a); if (!p) return;
          p.i = i; // place de la case d'action (surbrillance en simulation)
          if (p.type === 'disp') s.disp.push(p); else s.acts.push(p);
        } catch (e) { errors.push({ where: 'X' + s.num, id: s.id, msg: e.message }); }
      });
    });
    if (!steps.some((s) => s.initial)) errors.push({ where: 'GRAFCET', msg: 'aucune étape initiale' });

    // Inventaire des variables
    const actNames = new Set(), counters = new Set(), readNames = new Set();
    const timers = {}, edges = {};
    function walk(ast, where) {
      if (!ast) return;
      switch (ast.op) {
        case 'and': case 'or': ast.a.forEach((x) => walk(x, where)); break;
        case 'not': walk(ast.x, where); break;
        case 'var': if (!isStepName(ast.name)) readNames.add(ast.name);
          else if (!byNum[+ast.name.slice(1)]) errors.push({ where, msg: 'l\'étape ' + ast.name + ' n\'existe pas' });
          break;
        case 'rise': case 'fall': if (!isStepName(ast.name)) readNames.add(ast.name); else if (!byNum[+ast.name.slice(1)]) errors.push({where, msg: 'Étape inexistante : '+ast.name}); edges[ast.op + ':' + ast.name] = { kind: ast.op, name: ast.name, key: ast.op + ':' + ast.name }; break;
        case 'timer': {
          const k = 't' + ast.step + '_' + ast.ms;
          if (!byNum[ast.step]) errors.push({ where, msg: 'temporisation sur une étape X' + ast.step + ' inexistante' });
          timers[k] = { key: k, step: ast.step, ms: ast.ms };
          break;
        }
        case 'cmp': counters.add(ast.name); break;
      }
    }
    trans.forEach((t) => walk(t.ast, 't' + t.num));
    steps.forEach((s) => s.acts.forEach((a) => {
      if (a.type === 'inc' || a.type === 'creset') counters.add(a.name);
      else actNames.add(a.name);
      if (a.cond) walk(a.cond, 'X' + s.num);
    }));
    // valeurs montrées par les affichages : compteurs, étapes, variables
    let hasDisp = false;
    steps.forEach((s) => s.disp.forEach((d) => {
      hasDisp = true;
      d.items.forEach((it) => {
        if (it.t !== 'v') return;
        if (isCounterName(it.v)) counters.add(it.v);
        else if (isStepName(it.v)) { if (!byNum[+it.v.slice(1)]) errors.push({ where: 'X' + s.num, id: s.id, msg: 'l\'étape ' + it.v + ' n\'existe pas' }); }
        else readNames.add(it.v);
      });
    }));
    const outputs = [], internals = [];
    [...actNames].sort(natCmp).forEach((n) => {
      const ty = types[n] || (/^(M|B)\d/i.test(n) ? 'internal' : 'output');
      (ty === 'internal' ? internals : outputs).push(n);
    });
    const inputs = [...readNames].filter((n) => !actNames.has(n) && !counters.has(n)).sort(natCmp);
    const stepsSorted = [...steps].sort((a, b) => a.num - b.num);
    const transSorted = [...trans].sort((a, b) => a.num - b.num);

    // contrôles de cohérence sur les sorties
    const kinds = Object.create(null);
    steps.forEach((s) => s.acts.forEach((a) => { (kinds[a.name] = kinds[a.name] || new Set()).add(a.type); }));
    const warnings = [];
    Object.keys(kinds).forEach((n) => {
      const k = kinds[n];
      if ((k.has('cont') || k.has('cond')) && (k.has('set') || k.has('reset')))
        warnings.push(n + ' est à la fois une action continue et mémorisée : à éviter (la norme le déconseille).');
    });
    if (hasDisp) warnings.push('Les actions d\'affichage (LCD, OLED, 7 segments, MSG) fonctionnent en simulation et sur ESP32 / Raspberry Pi Pico ; les autres automates les ignorent.');
    return {
      hasDisp, steps: stepsSorted, trans: transSorted, byId, byNum, inputs, outputs, internals,
      counters: [...counters].sort(natCmp), timers: Object.values(timers), edges: Object.values(edges), errors, warnings,
    };
  }
  function natCmp(a, b) { const k = (x) => x.replace(/\+$/, '#0').replace(/-$/, '#1'); return k(a).localeCompare(k(b), 'fr', { numeric: true, sensitivity: 'base' }); }

  // ------------------------------------------------------------------
  // 3. Simulation (règles d'évolution de la norme NF EN 60848)
  // ------------------------------------------------------------------
  class Sim {
    constructor(comp) { this.c = comp; this.inputs = {}; comp.inputs.forEach((n) => (this.inputs[n] = 0)); this.reset(); }
    reset() {
      const c = this.c;
      this.time = 0;
      this.X = new Set(c.steps.filter((s) => s.initial).map((s) => s.id));
      this.tAct = {};
      this.cnt = {}; c.counters.forEach((n) => (this.cnt[n] = 0));
      this.store = {}; this.vals = {};
      this.prevIn = { ...this.inputs };
      this.prevVals = {}; this.prevSteps = new Set();
      this.lastEdge = {};
      this.initDone = false;
      this.trState = {};
      this.cycles = 0;
      this.disp = {}; this.msgs = [];
      this.X.forEach((id) => this.activate(id));
      this.computeOutputs();
      this.initDone = true;
      this.updateTrState(false);
    }
    activate(id) {
      this.tAct[id] = this.time;
      const s = this.c.byId[id];
      s.acts.forEach((a) => {
        if (a.type === 'set') this.store[a.name] = 1;
        else if (a.type === 'reset') this.store[a.name] = 0;
        else if (a.type === 'inc') this.cnt[a.name] = (this.cnt[a.name] || 0) + 1;
        else if (a.type === 'creset') this.cnt[a.name] = 0;
      });
      (s.disp || []).forEach((d) => { if (d.dev === 'MSG') { this.msgs.push(this.dispText(d)); if (this.msgs.length > 200) this.msgs.shift(); } });
    }
    // texte d'une action d'affichage : textes et valeurs (compteur, étape, variable)
    dispText(d) {
      return d.items.map((it) => (it.t === 's' ? it.v : isCounterName(it.v) ? String(this.cnt[it.v] || 0) : String(this.val(it.v)))).join('');
    }
    val(name, edgeOK) {
      if (isStepName(name)) { const s = this.c.byNum[+name.slice(1)]; return s && this.X.has(s.id) ? 1 : 0; }
      if (name in this.inputs) return this.inputs[name] ? 1 : 0;
      if (name in this.vals) return this.vals[name] ? 1 : 0;
      return 0;
    }
    edgeVal(kind, name) {
      const cur = this.val(name);
      const prev = isStepName(name) ? this.prevSteps.has(this.c.byNum[+name.slice(1)]?.id) : name in this.inputs ? this.prevIn[name] : this.prevVals[name];
      return kind === 'rise' ? (cur && !prev ? 1 : 0) : (!cur && prev ? 1 : 0);
    }
    timerDone(step, ms) {
      const s = this.c.byNum[step];
      if (!s || !this.X.has(s.id)) return 0;
      return this.time - this.tAct[s.id] >= ms ? 1 : 0;
    }
    timerElapsed(step) {
      const s = this.c.byNum[step];
      if (!s || !this.X.has(s.id)) return 0;
      return this.time - this.tAct[s.id];
    }
    cmpVal(name, cmp, v) { return compare(this.cnt[name] || 0, cmp, v); }
    ev(ast, edgeOK) {
      switch (ast.op) {
        case 'const': return ast.v;
        case 'and': return ast.a.every((x) => this.ev(x, edgeOK)) ? 1 : 0;
        case 'or': return ast.a.some((x) => this.ev(x, edgeOK)) ? 1 : 0;
        case 'not': return this.ev(ast.x, edgeOK) ? 0 : 1;
        case 'var': return this.val(ast.name);
        case 'rise': case 'fall': return edgeOK ? (this.lastEdge[ast.op+':'+ast.name] ?? this.edgeVal(ast.op, ast.name)) : 0;
        case 'timer': return this.timerDone(ast.step, ast.ms);
        case 'cmp': return this.cmpVal(ast.name, ast.cmp, ast.val);
      }
      return 0;
    }
    computeOutputs() {
      const c = this.c, v = {};
      c.outputs.concat(c.internals).forEach((n) => (v[n] = this.store[n] ? 1 : 0));
      this.vals = Object.assign({}, this.vals, v);
      this.active = {};
      c.steps.forEach((s) => {
        if (!this.X.has(s.id)) return;
        s.acts.forEach((a, k) => {
          const i = a.i != null ? a.i : k;
          if (a.type === 'cont') { v[a.name] = 1; this.active[s.id + ':' + i] = 1; }
          else if (a.type === 'cond') { if (this.ev(a.cond, false)) { v[a.name] = 1; this.active[s.id + ':' + i] = 1; } }
          else this.active[s.id + ':' + i] = 1;
        });
      });
      this.vals = v;
      // affichages des étapes actives (mis à jour tant que l'étape est active ; le texte reste ensuite)
      c.steps.forEach((s) => {
        if (!this.X.has(s.id)) return;
        (s.disp || []).forEach((d) => { this.active[s.id + ':' + d.i] = 1; if (d.dev !== 'MSG') this.disp[d.dev] = this.dispText(d); });
      });
    }
    updateTrState(edgeOK) {
      const st = {};
      this.c.trans.forEach((t) => {
        const en = t.up.length > 0 && t.up.every((id) => this.X.has(id));
        const rc = this.ev(t.ast, edgeOK) ? 1 : 0;
        st[t.id] = { en, rc, fire: en && rc };
      });
      this.trState = st;
    }
    // Un cycle : lecture des entrées → recherche de stabilité → sorties
    cycle(dt) {
      this.time += dt || 0;
      this.cycles++;
      const c = this.c;
      let edgeOK = true, guard = 0;
      this.lastEdge = {};
      c.edges.forEach((e) => (this.lastEdge[e.key] = this.edgeVal(e.kind, e.name)));
      this.updateTrState(true);
      this.prevIn = { ...this.inputs }; this.prevVals = { ...this.vals }; this.prevSteps = new Set(this.X);
      const firstState = this.trState;
      while (guard++ < 100) {
        const fire = c.trans.filter((t) => t.up.length && t.up.every((id) => this.X.has(id)) && this.ev(t.ast, edgeOK));
        if (!fire.length) break;
        const rem = new Set(), add = new Set();
        fire.forEach((t) => { t.up.forEach((id) => rem.add(id)); t.down.forEach((id) => add.add(id)); });
        rem.forEach((id) => this.X.delete(id));
        add.forEach((id) => this.X.add(id));       // priorité à l'activation
        c.steps.forEach(s => { if (add.has(s.id)) this.activate(s.id); });
        this.computeOutputs();
        edgeOK = false;
      }
      this.computeOutputs();
      this.updateTrState(false);
      // garde la trace des réceptivités vraies au début du cycle (fronts)
      Object.keys(firstState).forEach((k) => { if (firstState[k].rc) this.trState[k].seen = 1; });
      return guard > 100 ? 'boucle' : null;
    }
  }
  function compare(a, cmp, b) {
    switch (cmp) {
      case '=': return a === b ? 1 : 0; case '<>': return a !== b ? 1 : 0;
      case '>': return a > b ? 1 : 0; case '<': return a < b ? 1 : 0;
      case '>=': return a >= b ? 1 : 0; case '<=': return a <= b ? 1 : 0;
    }
    return 0;
  }

  // ------------------------------------------------------------------
  // 4. Mise en forme d'une expression (pour l'affichage)
  //    retourne des segments {t, ov (barre de négation), ref}
  // ------------------------------------------------------------------
  function fmtMs(ms) {
    if (ms % 60000 === 0 && ms >= 60000) return ms / 60000 + 'min';
    if (ms % 1000 === 0) return ms / 1000 + 's';
    if (ms > 1000) return (ms / 1000).toString().replace('.', ',') + 's';
    return ms + 'ms';
  }
  function segments(ast, ov, parent) {
    ov = !!ov;
    const out = [];
    const push = (t, ref) => out.push({ t, ov, ref });
    switch (ast.op) {
      case 'const': push(ast.v ? '=1' : '=0'); break;
      case 'var': push(ast.name, { k: 'var', n: ast.name }); break;
      case 'rise': push('↑' + ast.name, { k: 'edge', key: 'rise:' + ast.name, n: ast.name }); break;
      case 'fall': push('↓' + ast.name, { k: 'edge', key: 'fall:' + ast.name, n: ast.name }); break;
      case 'timer': push(fmtMs(ast.ms) + '/X' + ast.step, { k: 'timer', step: ast.step, ms: ast.ms }); break;
      case 'cmp': push(ast.name + (ast.cmp === '<>' ? '≠' : ast.cmp === '>=' ? '≥' : ast.cmp === '<=' ? '≤' : ast.cmp) + ast.val, { k: 'cmp', n: ast.name, cmp: ast.cmp, v: ast.val }); break;
      case 'not': return segments(ast.x, !ov, 'not');
      case 'and': case 'or': {
        const paren = ast.op === 'or' && parent === 'and';
        if (paren) out.push({ t: '(', ov });
        ast.a.forEach((x, i) => {
          if (i) out.push({ t: ast.op === 'and' ? ' · ' : ' + ', ov });
          segments(x, ov, ast.op).forEach((s) => out.push(s));
        });
        if (paren) out.push({ t: ')', ov });
        break;
      }
    }
    return out;
  }
  function exprText(ast) { return segments(ast).map((s) => s.t).join(''); }
  function exprHTML(ast) {
    let h = '', cur = null;
    segments(ast).forEach((s) => {
      if (s.ov !== cur) { if (cur) h += '</span>'; if (s.ov) h += '<span class="ov">'; cur = s.ov; }
      h += esc(s.t);
    });
    if (cur) h += '</span>';
    return h;
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

  // ------------------------------------------------------------------
  // 5. Forme disjonctive (somme de produits) pour le Ladder
  // ------------------------------------------------------------------
  function nnf(ast, neg) {
    switch (ast.op) {
      case 'not': return nnf(ast.x, !neg);
      case 'and': case 'or': {
        const op = neg ? (ast.op === 'and' ? 'or' : 'and') : ast.op;
        return { op, a: ast.a.map((x) => nnf(x, neg)) };
      }
      case 'const': return { op: 'const', v: neg ? 1 - ast.v : ast.v };
      default: return { op: 'lit', leaf: ast, neg: !!neg };
    }
  }
  function dnf(ast) {
    const n = nnf(ast, false);
    function d(x) {
      if (x.op === 'const') return x.v ? [[]] : [];
      if (x.op === 'lit') return [[x]];
      if (x.op === 'or') return x.a.flatMap(d);
      // and : produit cartésien
      let acc = [[]];
      x.a.forEach((y) => {
        const dy = d(y), nx = [];
        acc.forEach((t1) => dy.forEach((t2) => nx.push(t1.concat(t2))));
        acc = nx;
      });
      return acc;
    }
    const key = (l) => (l.neg ? '!' : '') + JSON.stringify(l.leaf);
    const res = [];
    d(n).forEach((term) => {
      const seen = {}, t = [];
      let contra = false;
      term.forEach((l) => {
        const k = key(l), kn = (l.neg ? '' : '!') + JSON.stringify(l.leaf);
        if (seen[kn]) contra = true;
        if (!seen[k]) { seen[k] = 1; t.push(l); }
      });
      if (!contra) res.push(t);
    });
    return res;
  }

  // ------------------------------------------------------------------
  // 6. Affectation des variables (Zelio, OpenPLC, Arduino)
  // ------------------------------------------------------------------
  const ZSEQ = '123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  function zName(prefix, i) { return prefix + (i < ZSEQ.length ? ZSEQ[i] : '?' + (i + 1)); }
  // Modèles Zelio connus (entrées / sorties réellement disponibles)
  // sup : alimentation de l'automate — dc (+ −), ac (L N), logo (L+ M) ; display : afficheur ; outA : calibre des relais
  const ZELIO_MODELS = {
    generic: { brand: 'Schneider', range: 'Zelio Logic', label: 'Zelio (générique)', in: null, out: null, sup: 'dc', outA: 8 },
    SR2A101FU: { brand: 'Schneider', range: 'Zelio Logic', ref: 'SR2A101FU', label: 'Schneider SR2A101FU — 100-240 V AC, 6 entrées 230 V AC, 4 sorties relais 8 A (sans afficheur)', in: ['I1', 'I2', 'I3', 'I4', 'I5', 'I6'], out: ['Q1', 'Q2', 'Q3', 'Q4'], sup: 'ac', display: false, outA: 8 },
    SR2B121BD: { brand: 'Schneider', range: 'Zelio Logic', ref: 'SR2B121BD', label: 'Schneider SR2B121BD — 24 V DC, 8 entrées (IB à IE : aussi analogiques 0-10 V), 4 sorties relais 8 A', in: ['I1', 'I2', 'I3', 'I4', 'IB', 'IC', 'ID', 'IE'], analog: ['IB', 'IC', 'ID', 'IE'], out: ['Q1', 'Q2', 'Q3', 'Q4'], sup: 'dc', outA: 8 },
    SR2B201BD: { brand: 'Schneider', range: 'Zelio Logic', ref: 'SR2B201BD', label: 'Schneider SR2B201BD — 24 V DC, 12 entrées (IB à IG : aussi analogiques 0-10 V), 8 sorties relais 8 A', in: ['I1', 'I2', 'I3', 'I4', 'I5', 'I6', 'IB', 'IC', 'ID', 'IE', 'IF', 'IG'], analog: ['IB', 'IC', 'ID', 'IE', 'IF', 'IG'], out: ['Q1', 'Q2', 'Q3', 'Q4', 'Q5', 'Q6', 'Q7', 'Q8'], sup: 'dc', outA: 8 },
    SR2E201BD: { brand: 'Schneider', range: 'Zelio Logic', ref: 'SR2E201BD', label: 'Schneider SR2E201BD — 24 V DC, 12 entrées (IB à IG : aussi analogiques 0-10 V), 8 sorties relais', in: ['I1', 'I2', 'I3', 'I4', 'I5', 'I6', 'IB', 'IC', 'ID', 'IE', 'IF', 'IG'], analog: ['IB', 'IC', 'ID', 'IE', 'IF', 'IG'], out: ['Q1', 'Q2', 'Q3', 'Q4', 'Q5', 'Q6', 'Q7', 'Q8'], sup: 'dc', outA: 8 },
    CD12: { brand: 'Crouzet', range: 'Millenium 3', ref: 'CD12 (24 V DC)', label: 'Crouzet Millenium 3 CD12 — 24 V DC, 8 entrées (IB à IE : aussi analogiques 0-10 V), 4 sorties relais 8 A', in: ['I1', 'I2', 'I3', 'I4', 'IB', 'IC', 'ID', 'IE'], analog: ['IB', 'IC', 'ID', 'IE'], out: ['O1', 'O2', 'O3', 'O4'], sup: 'dc', outA: 8 },
    CD20: { brand: 'Crouzet', range: 'Millenium 3', ref: 'CD20 (24 V DC)', label: 'Crouzet Millenium 3 CD20 — 24 V DC, 12 entrées (IB à IG : aussi analogiques 0-10 V), 8 sorties relais 8 A', in: ['I1', 'I2', 'I3', 'I4', 'I5', 'I6', 'IB', 'IC', 'ID', 'IE', 'IF', 'IG'], analog: ['IB', 'IC', 'ID', 'IE', 'IF', 'IG'], out: ['O1', 'O2', 'O3', 'O4', 'O5', 'O6', 'O7', 'O8'], sup: 'dc', outA: 8 },
    RX03T: { brand: 'RX', range: 'RX03T', ref: 'RX03T', label: 'Automate RX03T (12-24 V DC, repères type Mitsubishi FX) — 8 entrées NPN X00 à X07 (commun XCOM), 7 sorties transistor Y00 à Y06 (communs YCOM)', in: ['X00', 'X01', 'X02', 'X03', 'X04', 'X05', 'X06', 'X07'], out: ['Y00', 'Y01', 'Y02', 'Y03', 'Y04', 'Y05', 'Y06'], sup: 'rx', outT: 'npn', display: false },
    // automate ESP32-S3 (Waveshare ESP32-S3-ETH-8DI-8RO) : programmé directement par GRAFCET DUO (carte « esp8 »)
    // entrées optocouplées bidirectionnelles 5-36 V : COM au 0 V → entrée active quand elle reçoit le +24 V (comme un automate classique)
    ESP8DI8RO: { brand: 'Waveshare', range: 'ESP32-S3', ref: 'ESP32-S3-ETH-8DI-8RO', label: 'Automate ESP32-S3 Waveshare ESP32-S3-ETH-8DI-8RO — 7-36 V DC, 8 entrées DI1 à DI8 (5-36 V, commun COM), 8 sorties relais CH1 à CH8 10 A (NO / COM / NC)', in: ['DI1', 'DI2', 'DI3', 'DI4', 'DI5', 'DI6', 'DI7', 'DI8'], out: ['CH1', 'CH2', 'CH3', 'CH4', 'CH5', 'CH6', 'CH7', 'CH8'], sup: 'w8', outT: 'relay3', display: false, outA: 10, target: 'esp8' },
    // cartes programmées directement par GRAFCET DUO (MicroPython ou moteur Arduino) : la colonne Automate
    // est la même que celle de la carte (onglet Transfert) ; schéma de raccordement en 3,3 V / 5 V
    ESP32DK: { brand: 'Espressif', range: 'ESP32', ref: 'ESP32 DevKit (WROOM-32)', label: 'Carte ESP32 DevKit (WROOM-32) — 3,3 V : entrées par contact vers le GND, sorties 3,3 V vers un module relais', in: ['GPIO32', 'GPIO33', 'GPIO25', 'GPIO26', 'GPIO27', 'GPIO14', 'GPIO13', 'GPIO4'], out: ['GPIO23', 'GPIO22', 'GPIO21', 'GPIO19', 'GPIO18', 'GPIO5', 'GPIO17', 'GPIO16'], sup: 'mcu', board: 'esp32', display: false, target: 'esp32' },
    ESP32S3DK: { brand: 'Espressif', range: 'ESP32-S3', ref: 'ESP32-S3 DevKitC-1', label: 'Carte ESP32-S3 DevKitC-1 — 3,3 V : entrées par contact vers le GND, sorties 3,3 V vers un module relais', in: ['GPIO4', 'GPIO5', 'GPIO6', 'GPIO7', 'GPIO15', 'GPIO16', 'GPIO17', 'GPIO18'], out: ['GPIO8', 'GPIO9', 'GPIO10', 'GPIO11', 'GPIO12', 'GPIO13', 'GPIO14', 'GPIO21'], sup: 'mcu', board: 'esp32s3', display: false, target: 'esp32s3' },
    PICO: { brand: 'Raspberry Pi', range: 'Pico', ref: 'Raspberry Pi Pico', label: 'Carte Raspberry Pi Pico — 3,3 V : entrées par contact vers le GND, sorties 3,3 V vers un module relais', in: ['GP2', 'GP3', 'GP4', 'GP5', 'GP6', 'GP7', 'GP8', 'GP9', 'GP10', 'GP11', 'GP12', 'GP13'], out: ['GP16', 'GP17', 'GP18', 'GP19', 'GP20', 'GP21', 'GP22', 'GP15'], sup: 'mcu', board: 'pico', display: false, target: 'pico' },
    UNO: { brand: 'Arduino', range: 'Uno', ref: 'Arduino Uno / Nano', label: 'Carte Arduino Uno / Nano — 5 V : entrées par contact vers le GND, sorties 5 V vers un module relais', in: ['D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8', 'D9', 'A0', 'A1', 'A2', 'A3'], out: ['D10', 'D11', 'D12', 'D13', 'A4', 'A5'], sup: 'mcu', board: 'arduino', display: false, target: 'arduino' },
    LOGO1224RCE: { brand: 'Siemens', range: 'LOGO!', ref: 'LOGO! 12/24RCE', label: 'Siemens LOGO! 12/24RCE — 12/24 V DC, 8 entrées (I1, I2, I7, I8 : aussi analogiques 0-10 V), 4 sorties relais 10 A', in: ['I1', 'I2', 'I3', 'I4', 'I5', 'I6', 'I7', 'I8'], analog: ['I1', 'I2', 'I7', 'I8'], out: ['Q1', 'Q2', 'Q3', 'Q4'], sup: 'logo', outA: 10 },
    LOGO24RCE: { brand: 'Siemens', range: 'LOGO!', ref: 'LOGO! 24RCE', label: 'Siemens LOGO! 24RCE — 24 V AC/DC, 8 entrées 24 V AC/DC, 4 sorties relais 10 A', in: ['I1', 'I2', 'I3', 'I4', 'I5', 'I6', 'I7', 'I8'], out: ['Q1', 'Q2', 'Q3', 'Q4'], sup: 'logo', outA: 10 },
    LOGO24RCEDM8: { brand: 'Siemens', range: 'LOGO!', ref: 'LOGO! 24RCE + DM8 24R', label: 'Siemens LOGO! 24RCE + module DM8 24R — 24 V AC/DC, 12 entrées, 8 sorties relais (Q5 à Q8 : 5 A)', in: ['I1', 'I2', 'I3', 'I4', 'I5', 'I6', 'I7', 'I8', 'I9', 'I10', 'I11', 'I12'], out: ['Q1', 'Q2', 'Q3', 'Q4', 'Q5', 'Q6', 'Q7', 'Q8'], sup: 'logo', outA: 5 },
  };
  // repère d'un automate programmé par GRAFCET DUO (module ESP32-S3) : « 3 » → DI3 en entrée, CH3 en sortie
  function normW8(v, isIn) {
    const t = String(v == null ? '' : v).trim().toUpperCase(), m = t.match(/^(?:DI|IN|I|CH|R|K|Q|O)?\s*([1-8])$/);
    return m ? (isIn ? 'DI' : 'CH') + m[1] : t;
  }
  // repère d'une carte : « 32 » → GPIO32 (ESP32), GP2 (Pico), D2 (Arduino) ; module ESP32-S3 : DI3 / CH3
  function normPin(model, v, isIn) {
    if (!model || model.target === 'esp8') return normW8(v, isIn);
    const t = String(v == null ? '' : v).trim().toUpperCase();
    if (model.board === 'arduino') return /^\d+$/.test(t) ? 'D' + t : t;
    const m = t.match(/^(?:GPIO|GP|IO|D)?\s*(\d+)$/);
    return m ? (model.board === 'pico' ? 'GP' : 'GPIO') + m[1] : t;
  }
  // valeur rangée dans la colonne de la carte (numéro de broche, comme à la saisie dans cette colonne)
  function rawPin(model, v) {
    if (!model || model.target === 'esp8') return v;
    return String(v).replace(model.board === 'arduino' ? /^D(?=\d)/i : /^(GPIO|GP|IO|D)/i, '');
  }
  // repères imposés pour un automate lié à une carte (module ESP32-S3, cartes) : ceux de la colonne de la carte, et les repères valides de la colonne Automate
  function syncedOverrides(comp, mapping, model) {
    const z = mapping.zelio || {}, e = mapping[model.target] || {}, o = {};
    comp.inputs.forEach((n) => { const v = e[n] != null && e[n] !== '' ? normPin(model, e[n], true) : z[n]; if (v && model.in.includes(v)) o[n] = v; });
    comp.outputs.forEach((n) => { const v = e[n] != null && e[n] !== '' ? normPin(model, e[n], false) : z[n]; if (v && model.out.includes(v)) o[n] = v; });
    Object.keys(z).forEach((n) => { if (!(n in o) && !comp.inputs.includes(n) && !comp.outputs.includes(n)) o[n] = z[n]; });
    return o;
  }
  // changement d'automate (onglet Affectation, schéma de raccordement) ; un automate lié à une carte devient aussi la carte du transfert
  function useModel(mapping, key) {
    const m = ZELIO_MODELS[key]; if (!m) return;
    mapping.zelioModel = key;
    if (m.target) mapping.target = m.target;
  }
  function allocate(comp, mapping, method) {
    mapping = mapping || {};
    const model = ZELIO_MODELS[mapping.zelioModel] || ZELIO_MODELS.generic;
    const ovr = model.target ? syncedOverrides(comp, mapping, model) : mapping.zelio || {};
    const al = { in: {}, out: {}, step: {}, tr: {}, internal: {}, timer: {}, counter: {}, edge: {}, emem: {}, aux: [], init: null, mList: [] };
    const used = new Set(Object.values(ovr));
    let iI = 0, iQ = 0, iM = 0;
    const nextFree = (prefix, idx) => { let i = idx; while (used.has(zName(prefix, i))) i++; return i; };
    al.limits = [];
    const fromList = (list, n, kind) => { const free = list.find((x) => !used.has(x)); if (free) { used.add(free); return free; } al.limits.push(n); return '—'; };
    const inList = model.in && mapping.reserveAnalog && model.analog ? model.in.filter((x) => !model.analog.includes(x)) : model.in;
    comp.inputs.forEach((n) => { if (ovr[n]) al.in[n] = ovr[n]; else if (inList) al.in[n] = fromList(inList, n); else { iI = nextFree('I', iI); al.in[n] = zName('I', iI++); } });
    al.analogUsed = model.analog ? comp.inputs.filter((n) => model.analog.includes(al.in[n])) : [];
    comp.outputs.forEach((n) => { if (ovr[n]) al.out[n] = ovr[n]; else if (model.out) al.out[n] = fromList(model.out, n); else { iQ = nextFree('Q', iQ); al.out[n] = zName('Q', iQ++); } });
    al.model = model;
    const m = (what) => { iM = nextFree('M', iM); const nm = zName('M', iM++); al.mList.push({ m: nm, what }); return nm; };
    comp.steps.forEach((s) => (al.step[s.id] = m('Étape X' + s.num)));
    if (method !== 'direct') comp.trans.forEach((t) => (al.tr[t.id] = m('Transition t' + t.num)));
    comp.internals.forEach((n) => (al.internal[n] = ovr[n] || m('Bit interne ' + n)));
    comp.edges.forEach((e) => {
      al.edge[e.key] = m((e.kind === 'rise' ? 'Front montant ↑' : 'Front descendant ↓') + e.name);
      if (!al.emem[e.name]) al.emem[e.name] = m('Mémoire de ' + e.name + ' (cycle précédent)');
    });
    comp.timers.forEach((t, i) => (al.timer[t.key] = { n: ZSEQ[i] || '?', step: t.step, ms: t.ms }));
    comp.counters.forEach((n, i) => (al.counter[n] = { n: ZSEQ[i] || '?' }));
    al.newAux = (what) => { const nm = m(what); al.aux.push(nm); return nm; };
    al.init = m('Initialisation (1er cycle)');
    return al;
  }

  // ------------------------------------------------------------------
  // 7. Génération du Ladder (schéma à contacts) — cible Zelio Logic
  // ------------------------------------------------------------------
  function genLadder(comp, mapping, opts) {
    opts = opts || {};
    const method = opts.method || 'mem';
    const al = allocate(comp, mapping, method);
    const rungs = [], warn = [];
    const counterPreset = {};

    const cStep = (id, neg) => ({ lab: al.step[id], sym: 'X' + comp.byId[id].num, neg: !!neg, ref: { k: 'X', id } });
    function cLit(l) {
      const lf = l.leaf, neg = l.neg;
      switch (lf.op) {
        case 'var': {
          const n = lf.name;
          if (isStepName(n)) { const s = comp.byNum[+n.slice(1)]; return s ? cStep(s.id, neg) : { lab: '??', sym: n, neg, ref: { k: 'none' } }; }
          if (al.in[n]) return { lab: al.in[n], sym: n, neg, ref: { k: 'in', n } };
          if (al.out[n]) return { lab: al.out[n], sym: n, neg, ref: { k: 'val', n } };
          if (al.internal[n]) return { lab: al.internal[n], sym: n, neg, ref: { k: 'val', n } };
          return { lab: '??', sym: n, neg, ref: { k: 'none' } };
        }
        case 'rise': case 'fall': {
          const key = lf.op + ':' + lf.name;
          return { lab: al.edge[key], sym: (lf.op === 'rise' ? '↑' : '↓') + lf.name, neg, ref: { k: 'edge', key } };
        }
        case 'timer': {
          const t = al.timer['t' + lf.step + '_' + lf.ms];
          return { lab: 'T' + t.n, sym: fmtMs(lf.ms) + '/X' + lf.step, neg, ref: { k: 'timer', step: lf.step, ms: lf.ms } };
        }
        case 'cmp': {
          const ct = al.counter[lf.name];
          let preset = lf.val, n2 = neg;
          if (lf.cmp === '>') preset = lf.val + 1;
          else if (lf.cmp === '<') n2 = !neg;
          else if (lf.cmp === '<=') { preset = lf.val + 1; n2 = !neg; }
          else if (lf.cmp === '<>') warn.push('« ' + lf.name + '≠' + lf.val + ' » : non traduisible directement sur Zelio, remplacé par « < ».');
          if (counterPreset[lf.name] !== undefined && counterPreset[lf.name] !== preset)
            warn.push('Le compteur ' + lf.name + ' est comparé à plusieurs valeurs : Zelio n\'a qu\'une présélection par compteur.');
          counterPreset[lf.name] = preset;
          return { lab: 'C' + ct.n, sym: lf.name + '≥' + preset, neg: n2, ref: { k: 'cmp', n: lf.name, cmp: '>=', v: preset } };
        }
      }
      return { lab: '??', sym: '?', neg, ref: { k: 'none' } };
    }
    const termsOf = (ast) => dnf(ast).map((t) => t.map(cLit));
    function add(com, br, coil) {
      // limite Zelio : 5 contacts en série par ligne
      br = br.map((b) => {
        while (b.length > 5) {
          const part = b.slice(0, 4);
          const aux = al.newAux('Relais auxiliaire (ligne trop longue)');
          rungs.push({ com: 'Relais auxiliaire (découpage d\'une ligne de plus de 5 contacts)', br: [part], coil: { t: '[', lab: aux, sym: 'aux', ref: { k: 'aux', parts: part } } });
          b = [{ lab: aux, sym: 'aux', neg: false, ref: { k: 'aux', parts: part } }].concat(b.slice(4));
        }
        return b;
      });
      rungs.push({ com, br, coil });
    }
    const initC = { lab: al.init, sym: 'Init', neg: true, ref: { k: 'init' } };

    // (a) Initialisation
    comp.steps.filter((s) => s.initial).forEach((s) => add('Initialisation : activation de l\'étape initiale X' + s.num, [[initC]], { t: 'S', lab: al.step[s.id], sym: 'X' + s.num, ref: { k: 'X', id: s.id } }));
    add('Fin de l\'initialisation (bit mis à 1 au premier cycle)', [[initC]], { t: 'S', lab: al.init, sym: 'Init', ref: { k: 'init' } });
    // (b) Fronts
    const ememDone = {};
    comp.edges.forEach((e) => {
      const lab = al.in[e.name] || al.out[e.name] || al.internal[e.name];
      const ref = al.in[e.name] ? { k: 'in', n: e.name } : { k: 'val', n: e.name };
      const mem = { lab: al.emem[e.name], sym: e.name + ' préc.', ref: { k: 'emem', n: e.name } };
      const br = e.kind === 'rise' ? [{ lab, sym: e.name, neg: false, ref }, { ...mem, neg: true }] : [{ lab, sym: e.name, neg: true, ref }, { ...mem, neg: false }];
      add((e.kind === 'rise' ? 'Front montant de ' : 'Front descendant de ') + e.name, [br], { t: '[', lab: al.edge[e.key], sym: (e.kind === 'rise' ? '↑' : '↓') + e.name, ref: { k: 'edge', key: e.key } });
    });
    comp.edges.forEach((e) => {
      if (ememDone[e.name]) return; ememDone[e.name] = 1;
      const lab = al.in[e.name] || al.out[e.name] || al.internal[e.name];
      const ref = al.in[e.name] ? { k: 'in', n: e.name } : { k: 'val', n: e.name };
      add('Mémorisation de ' + e.name + ' pour le cycle suivant', [[{ lab, sym: e.name, neg: false, ref }]], { t: '[', lab: al.emem[e.name], sym: e.name + ' préc.', ref: { k: 'emem', n: e.name } });
    });
    // (c) Temporisations
    comp.timers.forEach((t) => {
      const s = comp.byNum[t.step];
      if (!s) return;
      const tm = al.timer[t.key];
      add('Temporisation T' + tm.n + ' = ' + fmtMs(t.ms) + ' lancée par l\'étape X' + t.step, [[cStep(s.id)]], { t: 'TT', lab: 'TT' + tm.n, sym: fmtMs(t.ms) + '/X' + t.step, ref: { k: 'timerRun', step: t.step } });
    });
    // (d) Transitions + évolution
    if (method !== 'direct') {
      comp.trans.forEach((t) => {
        const ups = t.up.map((id) => cStep(id));
        const terms = termsOf(t.ast);
        if (!terms.length) { warn.push('La réceptivité de t' + t.num + ' est toujours fausse.'); return; }
        add('Transition t' + t.num + ' : ' + t.up.map((id) => 'X' + comp.byId[id].num).join('·') + ' · (' + exprText(t.ast) + ')', terms.map((tm) => ups.concat(tm)), { t: '[', lab: al.tr[t.id], sym: 't' + t.num, ref: { k: 'T', id: t.id } });
      });
      const byCoil = (kind) => {
        const g = {};
        comp.trans.forEach((t) => (kind === 'R' ? t.up : t.down).forEach((id) => { (g[id] = g[id] || []).push(t); }));
        return g;
      };
      const R = byCoil('R'), S = byCoil('S');
      comp.steps.forEach((s) => { if (R[s.id]) add('Désactivation de X' + s.num, R[s.id].map((t) => [{ lab: al.tr[t.id], sym: 't' + t.num, neg: false, ref: { k: 'T', id: t.id } }]), { t: 'R', lab: al.step[s.id], sym: 'X' + s.num, ref: { k: 'X', id: s.id } }); });
      comp.steps.forEach((s) => { if (S[s.id]) add('Activation de X' + s.num, S[s.id].map((t) => [{ lab: al.tr[t.id], sym: 't' + t.num, neg: false, ref: { k: 'T', id: t.id } }]), { t: 'S', lab: al.step[s.id], sym: 'X' + s.num, ref: { k: 'X', id: s.id } }); });
    } else {
      comp.trans.forEach((t) => {
        const ups = t.up.map((id) => cStep(id));
        const terms = termsOf(t.ast);
        if (!terms.length) return;
        const br = terms.map((tm) => ups.concat(tm));
        t.down.forEach((id) => add('t' + t.num + ' : activation de X' + comp.byId[id].num, br, { t: 'S', lab: al.step[id], sym: 'X' + comp.byId[id].num, ref: { k: 'X', id } }));
        t.up.filter((id) => !t.down.includes(id)).forEach((id) => add('t' + t.num + ' : désactivation de X' + comp.byId[id].num, br.map((b) => b.slice()), { t: 'R', lab: al.step[id], sym: 'X' + comp.byId[id].num, ref: { k: 'X', id } }));
      });
    }
    // (e) Actions
    const outLab = (n) => al.out[n] || al.internal[n];
    const actGroups = {};
    comp.steps.forEach((s) => s.acts.forEach((a) => { (actGroups[a.type + ':' + a.name] = actGroups[a.type + ':' + a.name] || []).push({ s, a }); }));
    comp.outputs.concat(comp.internals).forEach((n) => {
      const cont = (actGroups['cont:' + n] || []).concat(actGroups['cond:' + n] || []);
      if (cont.length) {
        const br = [];
        cont.forEach(({ s, a }) => {
          if (a.type === 'cont') br.push([cStep(s.id)]);
          else termsOf(a.cond).forEach((tm) => br.push([cStep(s.id)].concat(tm)));
        });
        add('Action continue ' + n, br, { t: '[', lab: outLab(n), sym: n, ref: { k: 'val', n } });
      }
      ['set', 'reset'].forEach((ty) => {
        const g = actGroups[ty + ':' + n];
        if (g) add((ty === 'set' ? 'Mise à 1 mémorisée de ' : 'Mise à 0 mémorisée de ') + n, g.map(({ s }) => [cStep(s.id)]), { t: ty === 'set' ? 'S' : 'R', lab: outLab(n), sym: n, ref: { k: 'val', n } });
      });
    });
    comp.counters.forEach((n) => {
      const ct = al.counter[n];
      const inc = actGroups['inc:' + n], rz = actGroups['creset:' + n];
      if (inc) add('Comptage ' + n + ' (+1 à chaque activation)', inc.map(({ s }) => [cStep(s.id)]), { t: 'CC', lab: 'CC' + ct.n, sym: n + '+', ref: { k: 'cntIn', n } });
      if (rz) add('Remise à zéro de ' + n, rz.map(({ s }) => [cStep(s.id)]), { t: 'RC', lab: 'RC' + ct.n, sym: n + ':=0', ref: { k: 'cntRz', n } });
      ct.preset = counterPreset[n] !== undefined ? counterPreset[n] : 0;
    });
    // Contrôles des limites Zelio
    if (al.analogUsed.length) warn.push('Entrées analogiques utilisées en tout-ou-rien : ' + al.analogUsed.map((n) => n + ' → ' + al.in[n]).join(', ') + '. Possible en 0/24 V, mais elles ne seront plus libres pour un capteur 0-10 V (cochez « Réserver les entrées analogiques » pour les éviter).');
    if (al.limits.length) warn.push('Pas assez d\'entrées/sorties sur le ' + al.model.label.split(' ')[0] + ' pour : ' + al.limits.join(', ') + '.');
    const lines = rungs.reduce((a, r) => a + r.br.length, 0);
    if (lines > 120) warn.push('Le programme fait ' + lines + ' lignes : Zelio Logic est limité à 120 lignes en Ladder.');
    if (comp.timers.length > 16) warn.push('Plus de 16 temporisations : dépasse la capacité Zelio.');
    if (comp.counters.length > 16) warn.push('Plus de 16 compteurs : dépasse la capacité Zelio.');
    if (al.mList.length > 31) warn.push(al.mList.length + ' relais auxiliaires M utilisés : vérifiez la capacité de votre Zelio (essayez la méthode « directe », plus économe).');
    return { rungs, al, warn, lines };
  }

  // Texte « notation Zelio » d'une ligne (contact NF en minuscules)
  function zelioText(r) {
    const c = (x) => (x.neg ? x.lab.toLowerCase() : x.lab);
    const coil = r.coil.t === '[' ? '[' + r.coil.lab : r.coil.t === 'S' ? 'S' + r.coil.lab : r.coil.t === 'R' ? 'R' + r.coil.lab : r.coil.lab;
    return r.br.map((b, i) => (b.map(c).join('──').padEnd(28, '─') + (i === 0 ? '── ' + coil : (i === r.br.length - 1 ? '──┘' : '──┤')))).join('\n');
  }

  // ------------------------------------------------------------------
  // 8. Équations de récurrence
  // ------------------------------------------------------------------
  function equations(comp) {
    const L = [];
    const tName = (t) => 't' + t.num;
    L.push('<h4>Conditions de franchissement</h4>');
    comp.trans.forEach((t) => {
      L.push('<div class="eq"><b>' + tName(t) + '</b> = ' + t.up.map((id) => 'X' + comp.byId[id].num).join(' · ') + ' · ' + wrap(t.ast) + '</div>');
    });
    L.push('<h4>Équations des étapes &nbsp;<small>X = CA + <span class="ov">CD</span> · X</small></h4>');
    comp.steps.forEach((s) => {
      const ca = comp.trans.filter((t) => t.down.includes(s.id)).map(tName);
      const cd = comp.trans.filter((t) => t.up.includes(s.id)).map(tName);
      if (s.initial) ca.push('Init');
      const caS = ca.length ? ca.join(' + ') : '0';
      const cdS = cd.length ? '<span class="ov">' + cd.join(' + ') + '</span> · X' + s.num : '';
      L.push('<div class="eq"><b>X' + s.num + '</b> = ' + caS + (cdS ? ' + ' + cdS : ' (pas de désactivation)') + '</div>');
    });
    L.push('<h4>Sorties</h4>');
    const g = {};
    comp.steps.forEach((s) => s.acts.forEach((a) => { (g[a.name] = g[a.name] || []).push({ s, a }); }));
    Object.keys(g).sort(natCmp).forEach((n) => {
      const parts = g[n];
      const cont = parts.filter((p) => p.a.type === 'cont' || p.a.type === 'cond').map((p) => 'X' + p.s.num + (p.a.type === 'cond' ? ' · ' + wrap(p.a.cond) : ''));
      if (cont.length) L.push('<div class="eq"><b>' + esc(n) + '</b> = ' + cont.join(' + ') + '</div>');
      parts.filter((p) => !['cont', 'cond'].includes(p.a.type)).forEach((p) => {
        const txt = { set: ' := 1', reset: ' := 0', inc: ' := ' + n + ' + 1', creset: ' := 0' }[p.a.type];
        L.push('<div class="eq"><b>' + esc(n) + '</b>' + txt + ' &nbsp;<small>à l\'activation de X' + p.s.num + '</small></div>');
      });
    });
    return L.join('\n');
    function wrap(ast) { const h = exprHTML(ast); return ast.op === 'or' ? '(' + h + ')' : h; }
  }

  // ------------------------------------------------------------------
  // 9. Texte structuré IEC 61131-3 (OpenPLC)
  // ------------------------------------------------------------------
  function stExpr(ast, comp) {
    switch (ast.op) {
      case 'const': return ast.v ? 'TRUE' : 'FALSE';
      case 'and': return ast.a.map((x) => par(x, 'and')).join(' AND ');
      case 'or': return ast.a.map((x) => stExpr(x, comp)).join(' OR ');
      case 'not': return 'NOT ' + par(ast.x, 'not');
      case 'var': return safe(ast.name);
      case 'rise': return 'RT_' + safe(ast.name) + '.Q';
      case 'fall': return 'FT_' + safe(ast.name) + '.Q';
      case 'timer': return 'TIM_' + ast.step + '_' + ast.ms + '.Q';
      case 'cmp': return '(' + safe(ast.name) + ' ' + ast.cmp + ' ' + ast.val + ')';
    }
    function par(x, ctx) { const s = stExpr(x, comp); return (x.op === 'or' || (ctx === 'not' && x.op === 'and')) ? '(' + s + ')' : s; }
  }
  const safe = (n) => n.replace(/\+$/, '_plus').replace(/-$/, '_moins').replace(/[^A-Za-z0-9_]/g, '_');
  function genST(comp, mapping, title) {
    mapping = mapping || {};
    const oa = mapping.openplc || {};
    const L = [];
    const X = (id) => 'X' + comp.byId[id].num;
    L.push('(* ' + (title || 'GRAFCET') + ' — programme généré par GRAFCET DUO (Jacques Branas) *)');
    L.push('PROGRAM grafcet');
    L.push('VAR');
    comp.inputs.forEach((n, i) => L.push('  ' + safe(n) + ' AT ' + (oa[n] || '%IX' + Math.floor(i / 8) + '.' + (i % 8)) + ' : BOOL;  (* entrée *)'));
    comp.outputs.forEach((n, i) => L.push('  ' + safe(n) + ' AT ' + (oa[n] || '%QX' + Math.floor(i / 8) + '.' + (i % 8)) + ' : BOOL;  (* sortie *)'));
    L.push('END_VAR');
    L.push('VAR');
    comp.internals.forEach((n) => L.push('  ' + safe(n) + ' : BOOL;  (* bit interne *)'));
    comp.steps.forEach((s) => L.push('  X' + s.num + ' : BOOL; XP' + s.num + ' : BOOL;'));
    comp.trans.forEach((t) => L.push('  t' + t.num + ' : BOOL;'));
    comp.counters.forEach((n) => L.push('  ' + safe(n) + ' : INT := 0;'));
    comp.timers.forEach((t) => L.push('  TIM_' + t.step + '_' + t.ms + ' : TON;'));
    comp.edges.forEach((e) => L.push('  ' + (e.kind === 'rise' ? 'RT_' : 'FT_') + safe(e.name) + ' : ' + (e.kind === 'rise' ? 'R_TRIG' : 'F_TRIG') + ';'));
    const stored = new Set();
    comp.steps.forEach((s) => s.acts.forEach((a) => { if (a.type === 'set' || a.type === 'reset') stored.add(a.name); }));
    stored.forEach((n) => L.push('  MEM_' + safe(n) + ' : BOOL;'));
    L.push('  INIT_FAIT : BOOL := FALSE;');
    L.push('END_VAR');
    L.push('');
    L.push('(* Initialisation : activation des étapes initiales *)');
    L.push('IF NOT INIT_FAIT THEN');
    comp.steps.filter((s) => s.initial).forEach((s) => L.push('  X' + s.num + ' := TRUE;'));
    L.push('  INIT_FAIT := TRUE;');
    L.push('END_IF;');
    if (comp.edges.length) { L.push(''); L.push('(* Fronts *)'); comp.edges.forEach((e) => L.push((e.kind === 'rise' ? 'RT_' : 'FT_') + safe(e.name) + '(CLK := ' + safe(e.name) + ');')); }
    if (comp.timers.length) { L.push(''); L.push('(* Temporisations *)'); comp.timers.forEach((t) => L.push('TIM_' + t.step + '_' + t.ms + '(IN := X' + t.step + ', PT := T#' + t.ms + 'ms);')); }
    L.push(''); L.push('(* Conditions de franchissement des transitions *)');
    comp.trans.forEach((t) => L.push('t' + t.num + ' := ' + t.up.map(X).join(' AND ') + ' AND (' + stExpr(t.ast, comp) + ');'));
    L.push(''); L.push('(* Évolution : désactivation puis activation (priorité à l\'activation) *)');
    comp.trans.forEach((t) => L.push('IF t' + t.num + ' THEN ' + t.up.map((id) => X(id) + ' := FALSE;').join(' ') + ' END_IF;'));
    comp.trans.forEach((t) => L.push('IF t' + t.num + ' THEN ' + t.down.map((id) => X(id) + ' := TRUE;').join(' ') + ' END_IF;'));
    L.push(''); L.push('(* Actions mémorisées à l\'activation des étapes *)');
    comp.steps.forEach((s) => {
      const acts = s.acts.filter((a) => !['cont', 'cond'].includes(a.type));
      if (acts.length) {
        L.push('IF X' + s.num + ' AND NOT XP' + s.num + ' THEN');
        acts.forEach((a) => L.push('  ' + ({ set: 'MEM_' + safe(a.name) + ' := TRUE;', reset: 'MEM_' + safe(a.name) + ' := FALSE;', inc: safe(a.name) + ' := ' + safe(a.name) + ' + 1;', creset: safe(a.name) + ' := 0;' }[a.type])));
        L.push('END_IF;');
      }
    });
    comp.steps.forEach((s) => L.push('XP' + s.num + ' := X' + s.num + ';'));
    L.push(''); L.push('(* Sorties *)');
    comp.outputs.concat(comp.internals).forEach((n) => {
      const terms = [];
      comp.steps.forEach((s) => s.acts.forEach((a) => {
        if (a.name !== n) return;
        if (a.type === 'cont') terms.push('X' + s.num);
        if (a.type === 'cond') terms.push('(X' + s.num + ' AND (' + stExpr(a.cond, comp) + '))');
      }));
      if (stored.has(n)) terms.push('MEM_' + safe(n));
      L.push(safe(n) + ' := ' + (terms.length ? terms.join(' OR ') : 'FALSE') + ';');
    });
    L.push('END_PROGRAM');
    L.push('');
    L.push('CONFIGURATION Config0');
    L.push('  RESOURCE Res0 ON PLC');
    L.push('    TASK TaskMain(INTERVAL := T#20ms, PRIORITY := 0);');
    L.push('    PROGRAM Inst0 WITH TaskMain : grafcet;');
    L.push('  END_RESOURCE');
    L.push('END_CONFIGURATION');
    // OpenPLC : texte en ASCII pour éviter tout souci d'encodage
    return L.join('\n').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[—–]/g, '-').replace(/[^\x00-\x7F]/g, '?');
  }

  // ------------------------------------------------------------------
  // 10. Programme Arduino (avec trame de supervision série)
  // ------------------------------------------------------------------
  const ARD_IN = ['2', '3', '4', '5', '6', '7', '8', '9', 'A0', 'A1', 'A2', 'A3'];
  const ARD_OUT = ['10', '11', '12', '13', 'A4', 'A5'];
  function arduinoPins(comp, mapping) {
    const ap = (mapping && mapping.arduino) || {};
    const p = {}, raw = (v) => String(v).trim().toUpperCase().replace(/^D(?=\d)/, '');
    // les broches imposées ne sont pas redonnées aux autres variables (même ordre que la colonne Automate « carte Arduino »)
    const taken = new Set(comp.inputs.concat(comp.outputs).filter((n) => ap[n]).map((n) => raw(ap[n])));
    const next = (list) => { const v = list.find((x) => !taken.has(x)); if (v !== undefined) taken.add(v); return v || '?'; };
    comp.inputs.forEach((n) => (p[n] = ap[n] ? raw(ap[n]) : next(ARD_IN)));
    comp.outputs.forEach((n) => (p[n] = ap[n] ? raw(ap[n]) : next(ARD_OUT)));
    return p;
  }
  function cExpr(ast, comp) {
    switch (ast.op) {
      case 'const': return ast.v ? 'true' : 'false';
      case 'and': return ast.a.map((x) => (x.op === 'or' ? '(' + cExpr(x, comp) + ')' : cExpr(x, comp))).join(' && ');
      case 'or': return ast.a.map((x) => (x.op === 'and' ? '(' + cExpr(x, comp) + ')' : cExpr(x, comp))).join(' || ');
      case 'not': return '!' + (['and', 'or'].includes(ast.x.op) ? '(' + cExpr(ast.x, comp) + ')' : cExpr(ast.x, comp));
      case 'var': {
        if (isStepName(ast.name)) { const s = comp.byNum[+ast.name.slice(1)]; return 'X[' + comp.steps.indexOf(s) + ']'; }
        return 'v_' + safe(ast.name);
      }
      case 'rise': case 'fall': return '(edgeOK && edge_' + comp.edges.findIndex(e=>e.kind===ast.op&&e.name===ast.name) + ')';
      case 'timer': { const s = comp.byNum[ast.step]; const i = comp.steps.indexOf(s); return '(X[' + i + '] && (now - tAct[' + i + '] >= ' + ast.ms + 'UL))'; }
      case 'cmp': return '(c_' + safe(ast.name) + ' ' + (ast.cmp === '=' ? '==' : ast.cmp === '<>' ? '!=' : ast.cmp) + ' ' + ast.val + ')';
    }
  }
  function genArduino(comp, mapping, title) {
    mapping = mapping || {};
    const pull = !!mapping.pullup;
    const pins = arduinoPins(comp, mapping);
    const N = comp.steps.length;
    const idx = (id) => comp.steps.findIndex((s) => s.id === id);
    const L = [];
    L.push('// ' + (title || 'GRAFCET') + ' — programme généré par GRAFCET DUO (Jacques Branas)');
    L.push('// Supervision : laisser le câble USB branché et cliquer « Connecter » dans GRAFCET DUO (115200 bauds).');
    L.push('');
    L.push('const int NSTEPS = ' + N + ';');
    L.push('bool X[NSTEPS], XP[NSTEPS];');
    L.push('unsigned long tAct[NSTEPS];');
    comp.trans.forEach((t) => L.push('bool t' + t.num + ';'));
    comp.inputs.forEach((n) => L.push('bool v_' + safe(n) + ' = false, p_' + safe(n) + ' = false;   // entrée ' + n + ' → broche ' + pins[n]));
    comp.outputs.forEach((n) => L.push('bool v_' + safe(n) + ' = false, p_' + safe(n) + ' = false;   // sortie ' + n + ' → broche ' + pins[n]));
    comp.internals.forEach((n) => L.push('bool v_' + safe(n) + ' = false, p_' + safe(n) + ' = false;   // bit interne'));
    const stored = new Set();
    comp.steps.forEach((s) => s.acts.forEach((a) => { if (a.type === 'set' || a.type === 'reset') stored.add(a.name); }));
    stored.forEach((n) => L.push('bool m_' + safe(n) + ' = false;'));
    comp.counters.forEach((n) => L.push('int c_' + safe(n) + ' = 0;'));
    L.push('unsigned long lastFrame = 0;');
    L.push('');
    const vars = comp.inputs.concat(comp.outputs, comp.internals), logical=comp.outputs.concat(comp.internals);
    const activate=(s,i,ind)=>{L.push(ind+'tAct['+i+'] = now;'); s.acts.forEach(a=>{const n=safe(a.name), cmd={set:'m_'+n+' = true;',reset:'m_'+n+' = false;',inc:'c_'+n+'++;',creset:'c_'+n+' = 0;'}[a.type];if(cmd)L.push(ind+cmd);});};
    const calc=(ind)=>{
      logical.forEach(n=>L.push(ind+'v_'+safe(n)+' = '+(stored.has(n)?'m_'+safe(n):'false')+';'));
      logical.forEach(n=>{const terms=[];comp.steps.forEach((s,i)=>s.acts.forEach(a=>{if(a.name===n&&a.type==='cont')terms.push('X['+i+']');if(a.name===n&&a.type==='cond')terms.push('(X['+i+'] && ('+cExpr(a.cond,comp)+'))');}));L.push(ind+'bool next_'+safe(n)+' = '+['v_'+safe(n),...terms].join(' || ')+';');});
      logical.forEach(n=>L.push(ind+'v_'+safe(n)+' = next_'+safe(n)+';'));
    };
    L.push('void setup() {');
    comp.inputs.forEach((n) => L.push('  pinMode(' + pins[n] + ', ' + (pull ? 'INPUT_PULLUP' : 'INPUT') + ');'));
    comp.outputs.forEach((n) => L.push('  pinMode(' + pins[n] + ', OUTPUT);'));
    L.push('  Serial.begin(115200);','  unsigned long now = millis();','  bool edgeOK = false;');
    comp.edges.forEach((e,i)=>L.push('  bool edge_'+i+' = false;'));
    L.push('  for (int i = 0; i < NSTEPS; i++) { X[i] = false; XP[i] = false; tAct[i] = 0; }');
    comp.steps.forEach((s,i)=>{if(s.initial)L.push('  X['+i+'] = true;');});
    comp.steps.forEach((s,i)=>{if(s.initial)activate(s,i,'  ');});
    calc('  ');
    L.push('}','','void loop() {','  unsigned long now = millis();','  // Lecture unique des entrées');
    comp.inputs.forEach((n) => { const nf = typeof RT !== 'undefined' && RT.isNF(mapping, n); L.push('  v_' + safe(n) + ' = (digitalRead(' + pins[n] + ') ' + (nf ? '!=' : '==') + ' ' + (pull ? 'LOW' : 'HIGH') + ');'); });
    comp.edges.forEach((e,i)=>{const j=comp.steps.indexOf(comp.byNum[+e.name.slice(1)]),v=isStepName(e.name)?'X['+j+']':'v_'+safe(e.name),p=isStepName(e.name)?'XP['+j+']':'p_'+safe(e.name); L.push('  bool edge_'+i+' = '+(e.kind==='rise'?v+' && !'+p:'!'+v+' && '+p)+';');});
    vars.forEach(n=>L.push('  p_'+safe(n)+' = v_'+safe(n)+';'));
    L.push('  for (int i = 0; i < NSTEPS; i++) XP[i] = X[i];','  bool edgeOK = true;','  // Recherche de stabilité (100 évolutions maximum)','  for (int guard = 0; guard < 100; guard++) {');
    comp.trans.forEach(t=>L.push('    t'+t.num+' = '+(t.up.length?t.up.map(id=>'X['+idx(id)+']').join(' && ')+' && ('+cExpr(t.ast,comp)+')':'false')+';'));
    L.push('    if (!('+ (comp.trans.map(t=>'t'+t.num).join(' || ')||'false') +')) break;');
    comp.trans.forEach(t=>L.push('    if (t'+t.num+') { '+t.up.map(id=>'X['+idx(id)+'] = false;').join(' ')+' }'));
    comp.trans.forEach(t=>L.push('    if (t'+t.num+') { '+t.down.map(id=>'X['+idx(id)+'] = true;').join(' ')+' }'));
    comp.steps.forEach((s,i)=>{const inc=comp.trans.filter(t=>t.down.includes(s.id)).map(t=>'t'+t.num);if(inc.length){L.push('    if ('+inc.join(' || ')+') {');activate(s,i,'      ');L.push('    }');}});
    L.push('    edgeOK = false;');calc('    ');L.push('  }','  edgeOK = false;');calc('  ');
    comp.outputs.forEach(n=>L.push('  digitalWrite('+pins[n]+', v_'+safe(n)+' ? HIGH : LOW);'));
    L.push('  // 7) Trame de supervision (toutes les 100 ms)');
    L.push('  if (now - lastFrame >= 100) {');
    L.push('    lastFrame = now;');
    L.push('    Serial.print("G;X=");');
    L.push('    for (int i = 0; i < NSTEPS; i++) Serial.print(X[i] ? \'1\' : \'0\');');
    L.push('    Serial.print(";I=");');
    comp.inputs.forEach((n) => L.push('    Serial.print(v_' + safe(n) + ' ? \'1\' : \'0\');'));
    L.push('    Serial.print(";V=");');
    comp.outputs.concat(comp.internals).forEach((n) => L.push('    Serial.print(v_' + safe(n) + ' ? \'1\' : \'0\');'));
    L.push('    Serial.print(";C=");');
    comp.counters.forEach((n, i) => L.push('    ' + (i ? 'Serial.print(\',\'); ' : '') + 'Serial.print(c_' + safe(n) + ');'));
    L.push('    Serial.print(";E=");');
    L.push('    for (int i = 0; i < NSTEPS; i++) { if (i) Serial.print(\',\'); Serial.print(X[i] ? now - tAct[i] : 0UL); }');
    L.push('    Serial.println();');
    L.push('  }');
    L.push('}');
    return L.join('\n');
  }
  // Lecture d'une trame série : G;X=0101;I=10;V=01;C=3;E=0,1200
  function parseFrame(line) {
    if (!line.startsWith('G;')) return null;
    const f = {};
    line.trim().split(';').slice(1).forEach((kv) => { const i = kv.indexOf('='); if (i > 0) f[kv.slice(0, i)] = kv.slice(i + 1); });
    return {
      X: (f.X || '').split('').map((c) => c === '1'),
      I: (f.I || '').split('').map((c) => c === '1'),
      V: (f.V || '').split('').map((c) => c === '1'),
      C: (f.C || '').split(',').filter((x) => x !== '').map(Number),
      E: (f.E || '').split(',').filter((x) => x !== '').map(Number),
      T: (f.T || '').split('').map((c) => c === '1'),
      H: f.H !== undefined && f.H !== '' ? +f.H : null,
      F: f.F === '1', // entrées virtuelles (forçage depuis GRAFCET DUO) actives dans la carte
    };
  }

  return { DISP_RE, ZELIO_MODELS, normW8, normPin, rawPin, syncedOverrides, useModel, tokenize, parseExpr, parseAction, compile, Sim, segments, exprText, exprHTML, fmtMs, dnf, allocate, genLadder, zelioText, equations, genST, genArduino, arduinoPins, parseFrame, esc, isStepName, natCmp };
})();
if (typeof module !== 'undefined') module.exports = GC;
