/* =====================================================================
   GRAFCET DUO — traduction d'un GRAFCET en programme par blocs
   (« répéter indéfiniment » : franchissement des transitions, évolution des
   étapes, actions) : le programme par blocs, le Python et le C/C++ suivent le
   GRAFCET modifié.
   - une variable par étape (X0, X1…) et par transition franchissable (FT1…)
   - fronts : FM_a = a et non MP_a, puis MP_a = a (mémoire du cycle précédent)
   - « 3s/X2 » : tempo démarrée à l'activation de X2, « X2 et tempo terminée »
   - actions mémorisées, compteurs et affichages : à l'activation de l'étape
   - actions continues ou conditionnelles : « mettre la sortie … à … » à chaque cycle
   Jacques Branas, avec Claude.ai — GPL v3
   ===================================================================== */
var G2BLK = (function () {
  'use strict';
  const isStep = (n) => /^X\d+$/.test(n);
  const isCpt = (n) => /^C\d+$/i.test(n);
  const CMP = { '=': 'EQ', '==': 'EQ', '<>': 'NE', '≠': 'NE', '<': 'LT', '<=': 'LE', '≤': 'LE', '>': 'GT', '>=': 'GE', '≥': 'GE' };
  const norm = (s) => String(s || '').trim().replace(/\s+/g, '_');

  // ctx : { io: {in:{n:nom}, out:{n:nom}}, nIn, nOut, pinIn(nom) → n | 0, pinOut(nom) → n | 0, L }
  function translate(model, ctx) {
    const L = ctx.L || ((x) => x), W = [], warn = (m) => { if (!W.includes(m)) W.push(m); };
    const comp = GC.compile(model, model.mapping || {});
    if (comp.errors.length) return { error: L('Le GRAFCET contient des erreurs : corrigez-les d\'abord.') + ' (' + comp.errors[0].where + ' : ' + comp.errors[0].msg + ')' };
    if (!comp.steps.length) return { error: L('Le GRAFCET est vide.') };
    if(comp.timers.length>8||comp.counters.some(c=>!/^C[1-8]$/i.test(c)))return {error:L('Conversion impossible : les blocs et C/C++ disposent de 8 temporisations et 8 compteurs (C1 à C8).')};

    // ---------------------------------------------------------------- entrées / sorties → numéros E1… / S1…
    const io = { in: {}, out: {} }, num = {in:{},out:{}};
    for (const kind of ['in','out']) {
      const names=kind==='in'?comp.inputs:comp.outputs, max=kind==='in'?ctx.nIn:ctx.nOut, fn=kind==='in'?ctx.pinIn:ctx.pinOut;
      if(names.length>max)return {error:L('Affectation impossible : capacité des entrées/sorties de la carte dépassée.')};
      const taken=new Set();
      for(const name of names){const n=fn(name); if(n===-1||n>max||n&&taken.has(n))return {error:L('Affectation incompatible avec les broches disponibles dans les blocs : ')+name};if(n){num[kind][name]=n;taken.add(n);}}
      for(const name of names){if(!num[kind][name]){let n=1;while(taken.has(n))n++;if(n>max)return {error:L('Affectation des broches impossible.')};num[kind][name]=n;taken.add(n);}io[kind][num[kind][name]]=name;}
    }
    const alloc=(kind,name)=>num[kind][name];
    // ---------------------------------------------------------------- blocs
    const vars = Object.create(null), vlist = [];
    const vid = (n) => { if (!vars[n]) { vars[n] = 'gv_' + Array.from(n,c=>c.codePointAt(0).toString(16)).join('_'); vlist.push({ name: n, id: vars[n] }); } return vars[n]; };
    const get = (n) => ({ type: 'variables_get', fields: { VAR: { id: vid(n) } } });
    const set = (n, v) => ({ type: 'variables_set', fields: { VAR: { id: vid(n) } }, inputs: { VALUE: { block: v } } });
    const bool = (b) => ({ type: 'gd_bool', fields: { V: b ? 'True' : 'False' } });
    const nb = (v) => ({ type: 'gd_nombre', fields: { V: v } });
    const txt = (v) => ({ type: 'gd_texte', fields: { V: v } });
    const and2 = (a, b) => ({ type: 'gd_logique', fields: { OP: 'and' }, inputs: { A: { block: a }, B: { block: b } } });
    const or2 = (a, b) => ({ type: 'gd_logique', fields: { OP: 'or' }, inputs: { A: { block: a }, B: { block: b } } });
    const AND = (a) => (a.length ? a.reduce((x, y) => and2(x, y)) : bool(true));
    const OR = (a) => (a.length ? a.reduce((x, y) => or2(x, y)) : bool(false));
    const not = (a) => ({ type: 'gd_non', inputs: { A: { block: a } } });
    const si = (c, body) => ({ type: 'gd_si', inputs: { C: { block: c }, DO: { block: chain(body) } } });
    function chain(list) {
      list = list.filter(Boolean);
      if (!list.length) return undefined;
      for (let i = list.length - 2; i >= 0; i--) list[i] = Object.assign({}, list[i], { next: { block: list[i + 1] } });
      return list[0];
    }
    const outs = new Set(comp.outputs);
    // valeur d'une variable du GRAFCET
    const logical=comp.outputs.concat(comp.internals), V=n=>'VAL_'+n, MEM=n=>'MEM_'+n;
    function val(n) { return isStep(n)?get(n):get(V(n)); }
    // temporisations « Ns/Xk » → T1…T8 (une par couple étape + durée)
    const tName = {}; let tn = 0;
    const timerOf = (step, ms) => { const k = step + '_' + ms; if (!tName[k]) { tn++; if (tn > 8) warn(L('Plus de 8 temporisations : les blocs n\'en ont que 8 (T1 à T8).')); tName[k] = { n: 'T' + Math.min(tn, 8), step, ms }; } return tName[k].n; };
    const edges = {};
    function expr(a) {
      switch (a.op) {
        case 'const': return bool(!!a.v);
        case 'and': return AND(a.a.map(expr));
        case 'or': return OR(a.a.map(expr));
        case 'not': return not(expr(a.x));
        case 'var': return val(a.name);
        case 'rise': case 'fall': { const k = (a.op === 'rise' ? 'FM_' : 'FD_') + a.name; edges[k] = { kind: a.op, name: a.name }; return and2(get('FRONTS_VALIDES'), get(k)); }
        case 'timer': return and2(get('X' + a.step), { type: 'gd_tempo_fin', fields: { T: timerOf(a.step, a.ms) } });
        case 'cmp': {
          if (!isCpt(a.name)) { warn(L('Comparaison « {} » : seuls les compteurs C1 à C8 se traduisent en blocs.').replace('{}', a.name + a.cmp + a.val)); return bool(false); }
          if (+a.name.slice(1) > 8) warn(L('Compteur {} : les blocs n\'ont que C1 à C8.').replace('{}', a.name));
          return { type: 'gd_compare', fields: { OP: CMP[a.cmp] || 'GE' }, inputs: { A: { block: { type: 'gd_cpt_val', fields: { K: a.name.toUpperCase() } } }, B: { block: nb(a.val) } } };
        }
      }
      return bool(false);
    }
    // sorties à la fois mémorisées (S1:=1) et continues (S1) : mémoire M_S1 ou continue
    const memOut = new Set(), contOut = new Set();
    comp.steps.forEach((s) => s.acts.forEach((a) => { if (a.type === 'set' || a.type === 'reset') memOut.add(a.name); if (a.type === 'cont' || a.type === 'cond') contOut.add(a.name); }));
    // texte d'un affichage
    const dispVal = (it) => (it.t === 's' ? txt(it.v) : isCpt(it.v) ? { type: 'gd_cpt_val', fields: { K: it.v.toUpperCase() } } : val(it.v));
    const joinAll = (items) => { const b = items.map(dispVal); return b.length ? b.reduce((x, y) => ({ type: 'gd_joindre', inputs: { A: { block: x }, B: { block: y } } })) : txt(''); };
    // instructions exécutées à l'activation d'une étape
    function onActivate(s) {
      const r = [];
      comp.timers.filter((t) => t.step === s.num).forEach((t) => r.push({ type: 'gd_tempo_start', fields: { T: timerOf(t.step, t.ms) }, inputs: { S: { block: nb(t.ms / 1000) } } }));
      s.acts.forEach((a) => {
        if (a.type === 'set' || a.type === 'reset') {
          r.push(set(MEM(a.name),bool(a.type==='set')));
        } else if (a.type === 'inc') r.push({ type: 'gd_cpt_add', fields: { A: '1', K: a.name.toUpperCase() } });
        else if (a.type === 'creset') r.push({ type: 'gd_cpt_set', fields: { K: a.name.toUpperCase() }, inputs: { V: { block: nb(0) } } });
      });
      (s.disp || []).filter(d=>d.dev==='MSG').forEach((d) => {
        if (d.dev === 'MSG') r.push({ type: 'gd_print', inputs: { V: { block: joinAll(d.items) } } });
        else if (/^LCD/.test(d.dev)) r.push({ type: 'gd_lcd_ecrire', fields: { L: d.dev.slice(3), C: 1 }, inputs: { V: { block: joinAll(d.items) } } });
        else if (/^OLED/.test(d.dev)) r.push({ type: 'gd_oled_ecrire', fields: { L: d.dev.slice(4) }, inputs: { V: { block: joinAll(d.items) } } });
        else if (d.dev === 'SEG') { const v = d.items.find((it) => it.t === 'v'); r.push(v ? { type: 'gd_seg_afficher', inputs: { V: { block: dispVal(v) } } } : { type: 'gd_seg_effacer' }); }
      });
      return r;
    }
    comp.counters.forEach((c) => { if (!isCpt(c) || +c.slice(1) > 8) warn(L('Compteur {} : les blocs n\'ont que C1 à C8.').replace('{}', c)); });

    // ---------------------------------------------------------------- programme
    const steps = comp.steps, trans = comp.trans;
    const X = (id) => 'X' + comp.byId[id].num;
    const ftC = trans.map((t) => AND(t.up.map((id) => get(X(id))).concat(t.ast && !(t.ast.op === 'const' && t.ast.v) ? [expr(t.ast)] : [])));
    const actCond = {};
    steps.forEach((s) => s.acts.forEach((a) => { if (a.type === 'cond') actCond[s.num + ':' + a.i] = expr(a.cond); }));
    // La valeur logique est calculée en mémoire ; aucune écriture physique pendant les évolutions.
    const sample=()=>comp.inputs.map(n=>set(V(n),{type:'gd_entree',fields:{N:String(num.in[n])}}));
    const cont={};
    steps.forEach(s=>s.acts.forEach(a=>{if(a.type==='cont')(cont[a.name] ||= []).push(get('X'+s.num));else if(a.type==='cond')(cont[a.name] ||= []).push(and2(get('X'+s.num),actCond[s.num+':'+a.i]));}));
    const clone=x=>JSON.parse(JSON.stringify(x));
    function calc(){const r=[];logical.forEach(n=>r.push(set(V(n),memOut.has(n)?get(MEM(n)):bool(false))));logical.forEach(n=>r.push(set('SUIV_'+n,OR([get(V(n)),...(cont[n]||[]).map(clone)]))));logical.forEach(n=>r.push(set(V(n),get('SUIV_'+n))));return r;}
    const init=[];
    steps.forEach(s=>init.push(set('X'+s.num,bool(!!s.initial))));
    logical.forEach(n=>{init.push(set(V(n),bool(false)));if(memOut.has(n))init.push(set(MEM(n),bool(false)));});
    init.push(set('FRONTS_VALIDES',bool(false)));
    Object.values(edges).forEach(e=>init.push(set('MP_'+e.name,bool(false))));
    steps.filter(s=>s.initial).forEach(s=>init.push(...onActivate(s)));
    init.push(...calc());
    const loop=sample(),seenMP=new Set();
    Object.keys(edges).sort().forEach(k=>{const e=edges[k],v=val(e.name),mp=get('MP_'+e.name);loop.push(set(k,e.kind==='rise'?and2(v,not(mp)):and2(not(v),mp)));});
    Object.keys(edges).sort().forEach(k=>{const n=edges[k].name;if(!seenMP.has(n)){seenMP.add(n);loop.push(set('MP_'+n,val(n)));}});
    loop.push(set('FRONTS_VALIDES',bool(true)),set('EVOLUTION',bool(true)),set('NB_EVOLUTIONS',nb(0)));
    const micro=[];
    trans.forEach((t,i)=>micro.push(set('FT'+t.num,ftC[i])));
    micro.push(set('EVOLUTION',OR(trans.map(t=>get('FT'+t.num)))));
    const fire=[];
    trans.forEach(t=>fire.push(si(get('FT'+t.num),t.up.map(id=>set(X(id),bool(false))))));
    trans.forEach(t=>fire.push(si(get('FT'+t.num),t.down.map(id=>set(X(id),bool(true))))));
    steps.forEach(s=>{const incoming=trans.filter(t=>t.down.includes(s.id));if(incoming.length){const actions=onActivate(s);if(actions.length)fire.push(si(OR(incoming.map(t=>get('FT'+t.num))),actions));}});
    fire.push(set('FRONTS_VALIDES',bool(false)),...calc());
    micro.push(si(get('EVOLUTION'),fire),set('NB_EVOLUTIONS',{type:'gd_calcul',fields:{OP:'+'},inputs:{A:{block:get('NB_EVOLUTIONS')},B:{block:nb(1)}}}));
    const under={type:'gd_compare',fields:{OP:'LT'},inputs:{A:{block:get('NB_EVOLUTIONS')},B:{block:nb(100)}}};
    loop.push({type:'gd_tantque',inputs:{C:{block:and2(get('EVOLUTION'),under)},DO:{block:chain(micro)}}},set('FRONTS_VALIDES',bool(false)),...calc());
    comp.outputs.forEach(n=>loop.push({type:'gd_sortie_val',fields:{N:String(num.out[n])},inputs:{V:{block:val(n)}}}));
    steps.forEach(s=>{const ds=(s.disp||[]).filter(d=>d.dev!=='MSG').map(d=>{if(/^LCD/.test(d.dev))return {type:'gd_lcd_ecrire',fields:{L:d.dev.slice(3),C:1},inputs:{V:{block:joinAll(d.items)}}};if(/^OLED/.test(d.dev))return {type:'gd_oled_ecrire',fields:{L:d.dev.slice(4)},inputs:{V:{block:joinAll(d.items)}}};if(d.dev==='SEG'){const v=d.items.find(it=>it.t==='v');return v?{type:'gd_seg_afficher',inputs:{V:{block:dispVal(v)}}}:{type:'gd_seg_effacer'};}}).filter(Boolean);if(ds.length)loop.push(si(get('X'+s.num),ds));});
    loop.push({type:'gd_attendre',inputs:{S:{block:nb(0.02)}}});
    init.push({type:'gd_toujours',inputs:{DO:{block:chain(loop)}}});
    const ws = { blocks: { languageVersion: 0, blocks: [{ type: 'gd_start', x: 30, y: 30, next: { block: chain(init) } }] }, variables: vlist };
    return { ws, io, num, warnings: W };
  }
  return { translate };
})();
if (typeof module !== 'undefined') module.exports = G2BLK;
