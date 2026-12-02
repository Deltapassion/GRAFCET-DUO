/* GRAFCET DUO — traduction de l'interface (12 langues).
   Le texte d'origine est en français ; à l'affichage, chaque texte de l'interface est remplacé par sa
   traduction (dictionnaire français → langue). Les nombres et les repères (KM1, s3, A+…) sont conservés.
   Les zones de contenu de l'utilisateur (GRAFCET dessiné, schéma) ne sont pas traduites. */
var I18N = (function () {
  const LANGS = [['fr', 'Français'], ['en', 'English'], ['es', 'Español'], ['pt', 'Português'], ['de', 'Deutsch'], ['it', 'Italiano'],
    ['el', 'Ελληνικά'], ['zh', '中文'], ['ru', 'Русский'], ['uk', 'Українська'], ['ar', 'العربية'], ['sq', 'Shqip']];
  const DICTS = /*DICTS*/ {};
  let lang = 'fr', dict = null, tpl = null, obs = null;
  const SKIP = '#canvas, #poGrafSvg, #ldSvg, #schSvg [data-lab], pre, script, style, textarea, .notr';
  const HAS_WORD = /[A-Za-zÀ-ÿ]{2,}/;
  const ID = /^(?:[A-Za-z]{1,4}\d+[+\-−]?|[A-Za-z][+\-−]|—|\d+(?:[.,]\d+)?\s?(?:%|s|ms|L|V|A|px)?)$/;
  const norm = (s) => s.replace(/\s+/g, ' ').trim();

  // gabarits : une clé du dictionnaire peut contenir {} (texte variable) ou # (nombre)
  function buildTpl() {
    tpl = [];
    Object.keys(dict || {}).forEach((k) => {
      if (k.indexOf('{}') < 0) return;
      const re = new RegExp('^' + k.split('{}').map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(.+?)') + '$');
      tpl.push([re, dict[k]]);
    });
  }
  function exact(k) {
    if (!dict) return null;
    if (Object.prototype.hasOwnProperty.call(dict, k)) return dict[k];
    // nombres remplacés par # dans la clé
    const nums = k.match(/\d+(?:[.,]\d+)?/g);
    if (nums) { const kk = k.replace(/\d+(?:[.,]\d+)?/g, '#'); if (Object.prototype.hasOwnProperty.call(dict, kk)) { let i = 0; return dict[kk].replace(/#/g, () => nums[i++]); } }
    for (const [re, out] of tpl) { const m = k.match(re); if (m) { let i = 1; return out.replace(/\{\}/g, () => m[i++]); } }
    return null;
  }
  function look(k) {
    let r = exact(k); if (r !== null) return r;
    // repères à la fin (« montée KM1 », « pompe KM1 ») ou au début
    const w = k.split(' ');
    for (let n = 1; n < w.length && n <= 3; n++) {
      const tail = w.slice(w.length - n);
      if (!tail.every((t) => ID.test(t))) break;
      r = exact(w.slice(0, w.length - n).join(' '));
      if (r !== null) return r + ' ' + tail.join(' ');
    }
    // ponctuation en tête ou en fin (« : ET », « (ou », « 6 sorties · »)
    const pm = k.match(/^([\s:·,;(—–⚠✔-]+)(.*?)([\s:·,;)—–-]*)$/);
    if (pm && (pm[1] || pm[3]) && pm[2] && HAS_WORD.test(pm[2])) { r = look(pm[2]); if (r !== null) return pm[1] + r + pm[3]; }
    const pe = k.match(/^(.*?)([\s:·,;)—–-]+)$/);
    if (pe && pe[1] && HAS_WORD.test(pe[1])) { r = look(pe[1]); if (r !== null) return r + pe[2]; }
    // morceaux séparés par « · », « — », « : »
    for (const sep of [' · ', ' — ', ' : ', ' – ']) {
      if (k.indexOf(sep) > 0) {
        const parts = k.split(sep), out = parts.map((x) => (HAS_WORD.test(x) ? look(x.trim()) : x));
        if (out.some((x, i) => x !== null && x !== parts[i])) return out.map((x, i) => (x === null ? parts[i] : x)).join(sep === ' : ' && (lang === 'en' || lang === 'zh') ? ': ' : sep);
      }
    }
    return null;
  }
  function tr(s) {
    if (lang === 'fr' || s == null) return s;
    s = String(s);
    const k = norm(s); if (!k || !HAS_WORD.test(k)) return s;
    const r = look(k);
    if (r === null) { if (window.__i18nMiss) window.__i18nMiss.add(k); return s; }
    const a = s.match(/^\s*/)[0], b = s.match(/\s*$/)[0];
    return a + r + b;
  }
  function doText(n) {
    const cur = n.nodeValue;
    let src = cur;
    if (n.__tr !== undefined && n.__tr === cur) src = n.__fr; else n.__fr = cur;
    const out = lang === 'fr' ? src : tr(src);
    n.__tr = out;
    if (out !== cur) n.nodeValue = out;
  }
  const ATTRS = ['title', 'placeholder', 'aria-label'];
  function doAttr(el) {
    const st = el.__fra || (el.__fra = {});
    ATTRS.forEach((a) => {
      if (!el.hasAttribute(a)) return;
      const cur = el.getAttribute(a);
      let src = cur;
      if (st[a] && st[a][1] === cur) src = st[a][0];
      const out = lang === 'fr' ? src : tr(src);
      st[a] = [src, out];
      if (out !== cur) el.setAttribute(a, out);
    });
  }
  function skipped(el) { return el && el.closest && el.closest(SKIP); }
  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) { if (!skipped(root.parentElement)) doText(root); return; }
    if (root.nodeType !== 1 || skipped(root)) return;
    doAttr(root);
    const it = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
      acceptNode: (n) => (n.nodeType === 1 && n.matches(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    let n;
    while ((n = it.nextNode())) { if (n.nodeType === 3) doText(n); else doAttr(n); }
  }
  function observe() {
    if (obs) return;
    obs = new MutationObserver((list) => {
      for (const m of list) {
        if (m.type === 'characterData') { if (!skipped(m.target.parentElement)) doText(m.target); }
        else if (m.type === 'attributes') { if (!skipped(m.target)) doAttr(m.target); }
        else m.addedNodes.forEach((n) => walk(n));
      }
    });
    obs.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }
  function apply() {
    document.documentElement.lang = lang;
    document.body.classList.toggle('rtl', lang === 'ar');
    walk(document.body);
    const t = document.querySelector('title'); if (t) { if (!t.__fr) t.__fr = t.textContent; t.textContent = tr(t.__fr); }
  }
  function set(l) {
    if (!LANGS.some((x) => x[0] === l)) l = 'fr';
    lang = l; dict = l === 'fr' ? null : DICTS[l] || {}; buildTpl();
    try { localStorage.setItem('grafcetduo.lang', l); } catch (e) { /* rien */ }
    apply();
  }
  function init() {
    let l = null;
    try { l = new URLSearchParams(location.search).get('lang') || localStorage.getItem('grafcetduo.lang'); } catch (e) { /* rien */ }
    if (!l) { const n = (navigator.language || 'fr').slice(0, 2).toLowerCase(); l = LANGS.some((x) => x[0] === n) ? n : 'fr'; }
    const oc = window.confirm.bind(window), oa = window.alert.bind(window), op = window.prompt.bind(window);
    window.confirm = (m) => oc(tr(m)); window.alert = (m) => oa(tr(m)); window.prompt = (m, d) => op(tr(m), d);
    lang = l; dict = l === 'fr' ? null : DICTS[l] || {}; buildTpl();
    observe(); apply();
    return l;
  }
  return { LANGS, init, set, tr, get lang() { return lang; } };
})();
