"""Génère docs/index.html (site GitHub Pages en 12 langues).
Pour ajouter les vidéos YouTube : renseigner VIDEOS ci-dessous puis relancer  python3 gen_site.py"""
import os, sys, json, html, importlib
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.path.insert(0, os.path.join(HERE, '..', 'notice'))
from texts import S
DOCS = os.path.abspath(os.path.join(HERE, '..', '..', 'docs'))
VER = '1.0.0'
REPO = 'https://github.com/Deltapassion/GRAFCET-DUO'
ZIP = REPO + '/releases/latest/download/GRAFCET-DUO.zip'
HTMLDL = REPO + '/releases/latest/download/GRAFCET-DUO.html'
PDFDUO = 'https://deltapassion.github.io/PDF-DUO/'
KOFI = 'https://ko-fi.com/djlatinjazz'
MAIL = 'deltapassion@gmx.com'
# identifiants (ou liens) YouTube des deux vidéos ; None = « bientôt en ligne »
VIDEOS = {'fr': 'https://youtu.be/1c9ry7XGq6Q', 'en': 'https://youtu.be/XAFYucfxG_k'}

LANGS = ['fr', 'en', 'es', 'pt', 'de', 'it', 'el', 'zh', 'ru', 'uk', 'ar', 'sq']
NAMES = dict(fr='Français', en='English', es='Español', pt='Português', de='Deutsch', it='Italiano', el='Ελληνικά', zh='中文',
             ru='Русский', uk='Українська', ar='العربية', sq='Shqip')
from textes import T as NT                                        # légendes des captures (notice)
SHOTS = ['01-ecran.jpg', '04-partie-operative.jpg', '03-simulation.jpg', '05-hydraulique.jpg', '07-ladder.jpg', '08-raccordement.jpg', '09-programmes.jpg']
# captures du site : docs/img/<capture>-fr.jpg (français) et -en.jpg (autres langues), réduites
from PIL import Image
os.makedirs(os.path.join(DOCS, 'img'), exist_ok=True)
for sl in ('fr', 'en'):
    for im in SHOTS:
        p = Image.open(os.path.join(HERE, '..', 'notice', 'img', sl, im)).convert('RGB')
        p.thumbnail((1500, 1500)); p.save(os.path.join(DOCS, 'img', im[:-4] + '-' + sl + '.jpg'), quality=80, optimize=True)
for l in LANGS:
    for i, im in enumerate(SHOTS): S[l][f'shot{i}'] = NT[l]['cap'][im][0]
    S[l]['ver'] = 'Version ' + VER if l not in ('zh',) else '版本 ' + VER

def yt(v):
    if not v: return None
    if 'youtu' in v:
        v = v.split('v=')[-1].split('&')[0] if 'v=' in v else v.rstrip('/').split('/')[-1].split('?')[0]
    return v

ICONS = ['M4 4h6v6H4zM7 10v4M4 14h6M7 14v6M14 7h6', 'M8 5v14l11-7z', 'M3 17h18M6 17V9h5v8M15 17v-5h4v5M8 9V6', 'M12 3v18M3 12h18',
         'M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z', 'M8 7l-5 5 5 5M16 7l5 5-5 5', 'M4 7h16v10H4zM8 17v3h8v-3M9 11h.01M15 11h.01', 'M4 12h4l2-5 4 10 2-5h4']
COLORS = ['#1f6feb', '#16a34a', '#ea580c', '#7c3aed', '#0891b2', '#dc2626', '#0d9488', '#ca8a04']

def T(k, sub=None):
    f = S['fr'][k] if sub is None else S['fr'][k][sub]
    return f'<span data-i="{k}{"" if sub is None else "." + str(sub)}">{html.escape(f)}</span>'

cards = ''.join(f"""<div class="card"><div class="ic" style="background:{COLORS[i]}"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="{ICONS[i]}"/></svg></div>
<h3>{T(f'c{i + 1}', 0)}</h3><p>{T(f'c{i + 1}', 1)}</p></div>""" for i in range(8))
shots = ''.join(f"""<figure class="{'big' if i == 0 else ''}"><img data-shot="{im}" src="img/{im[:-4]}-fr.jpg" alt="" loading="lazy"><figcaption>{T(f'shot{i}')}</figcaption></figure>"""
                for i, im in enumerate(SHOTS))

def video(lang):
    v = yt(VIDEOS.get(lang)); key = 'v_fr' if lang == 'fr' else 'v_en'
    if v:
        inner = f'<iframe src="https://www.youtube-nocookie.com/embed/{v}" title="GRAFCET DUO" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe>'
    else:
        inner = f'<div class="soon"><img src="video-{lang}.jpg" alt=""><span>{T("v_soon")}</span></div>'
    link = f' — <a href="https://youtu.be/{v}" target="_blank" rel="noopener">YouTube ↗</a>' if v else ''
    return f'<figure class="vid"><div class="frame">{inner}</div><figcaption>{T(key)}{link}</figcaption></figure>'

opts = ''.join(f'<option value="{l}">{NAMES[l]}</option>' for l in LANGS)
DICT = {l: S[l] for l in LANGS}

PAGE = f"""<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>GRAFCET DUO — GRAFCET, simulation, Zelio, OpenPLC, Arduino</title>
<meta name="description" content="Logiciel libre pour dessiner, simuler et programmer un GRAFCET : parties opératives animées, ladder Zelio, OpenPLC, Arduino, schéma de raccordement. 12 langues.">
<meta property="og:title" content="GRAFCET DUO"><meta property="og:image" content="pic-du-midi.jpg">
<link rel="icon" href="favicon.png">
<style>
:root{{--ink:#14202c;--muted:#566474;--paper:#f5f7fa;--card:#fff;--line:#e2e8f0;--blue:#1f6feb;--deep:#0d3b78}}
*{{box-sizing:border-box}} html{{scroll-behavior:smooth}}
body{{margin:0;font-family:Inter,system-ui,-apple-system,"Segoe UI","Noto Sans","Noto Sans CJK SC",sans-serif;color:var(--ink);background:var(--paper);line-height:1.6}}
a{{color:var(--blue)}} img{{max-width:100%;display:block}}
.hero{{position:relative;min-height:92vh;display:flex;flex-direction:column;color:#fff;background:url("pic-du-midi.jpg") center 35%/cover no-repeat;isolation:isolate}}
.hero::before{{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(180deg,rgba(6,28,60,.55) 0%,rgba(6,28,60,.15) 35%,rgba(6,28,60,.25) 60%,rgba(5,18,36,.9) 100%)}}
nav{{display:flex;align-items:center;gap:20px;padding:16px clamp(16px,5vw,64px)}}
nav .brand{{display:flex;align-items:center;gap:10px;font-weight:700;color:#fff;text-decoration:none;margin-right:auto;white-space:nowrap;font-size:18px}}
nav .brand img{{width:36px;height:36px}}
nav a.l{{color:#e8f1fb;text-decoration:none;font-size:15px;white-space:nowrap}} nav a.l:hover{{color:#fff;text-decoration:underline}}
nav select{{font:inherit;font-size:14px;border-radius:8px;border:1px solid rgba(255,255,255,.5);background:rgba(10,30,60,.45);color:#fff;padding:6px 8px}}
nav select option{{color:#000}}
.inner{{margin-top:auto;padding:0 clamp(16px,5vw,64px) clamp(40px,8vh,90px);max-width:1180px}}
.kicker{{display:inline-block;font-size:13px;letter-spacing:.12em;text-transform:uppercase;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.3);padding:5px 12px;border-radius:999px;backdrop-filter:blur(4px)}}
h1{{font-weight:800;font-size:clamp(48px,9vw,116px);line-height:.95;margin:18px 0 14px;letter-spacing:-.02em}} h1 b{{color:#93c5fd}}
.lead{{font-size:clamp(17px,2.2vw,22px);max-width:780px;margin:0 0 28px;color:#eef5fb}}
.btns{{display:flex;flex-wrap:wrap;gap:12px}}
.btn{{display:inline-flex;align-items:center;gap:10px;padding:13px 20px;border-radius:12px;font-weight:600;text-decoration:none;font-size:16px;transition:transform .15s}}
.btn:hover{{transform:translateY(-2px)}}
.btn.primary{{background:#fff;color:var(--deep);box-shadow:0 10px 30px rgba(0,0,0,.25)}}
.btn.ghost{{color:#fff;border:1px solid rgba(255,255,255,.55);background:rgba(10,30,60,.3);backdrop-filter:blur(4px)}}
.credit{{position:absolute;right:14px;bottom:10px;font-size:12px;color:rgba(255,255,255,.75)}}
section{{padding:clamp(56px,9vw,100px) clamp(16px,5vw,64px)}}
.wrap{{max-width:1180px;margin:0 auto}}
h2{{font-size:clamp(30px,4.5vw,44px);line-height:1.08;margin:0 0 12px;letter-spacing:-.01em}}
.sub{{color:var(--muted);font-size:18px;max-width:760px;margin:0 0 38px}}
.grid{{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:18px}}
.card{{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:22px}}
.card h3{{margin:0 0 6px;font-size:18px}} .card p{{margin:0;color:var(--muted);font-size:15px}}
.ic{{width:42px;height:42px;border-radius:11px;display:grid;place-items:center;margin-bottom:12px}} .ic svg{{width:24px;height:24px}}
.shots{{display:grid;grid-template-columns:1fr 1fr;gap:18px}}
.shots figure,.vid{{margin:0;background:var(--card);border:1px solid var(--line);border-radius:16px;overflow:hidden}}
.shots figcaption,.vid figcaption{{padding:10px 14px;font-size:14px;color:var(--muted);border-top:1px solid var(--line)}}
.shots .big{{grid-column:span 2}}
.vids{{display:grid;grid-template-columns:1fr 1fr;gap:18px}}
.frame{{position:relative;aspect-ratio:16/9;background:#0d1b2e}}
.frame iframe{{position:absolute;inset:0;width:100%;height:100%;border:0}}
.soon img{{width:100%;height:100%;object-fit:cover;opacity:.75}}
.soon span{{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);background:rgba(5,20,45,.8);color:#fff;font-weight:700;padding:10px 18px;border-radius:999px;white-space:nowrap}}
.dl{{position:relative;color:#fff;isolation:isolate;background:url("pic-du-midi.jpg") center 80%/cover no-repeat}}
.dl::before{{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(180deg,rgba(6,20,40,.93),rgba(6,22,44,.75) 40%,rgba(6,18,34,.95))}}
.dl .sub{{color:#d5e5f2}}
.dlgrid{{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:16px;margin-bottom:24px}}
.dlc{{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.2);border-radius:16px;padding:22px;color:#fff;text-decoration:none;display:block}}
.dlc:hover{{background:rgba(255,255,255,.15)}} .dlc strong{{display:block;font-size:19px;margin-bottom:4px}} .dlc em{{font-style:normal;color:#cfe0ee;font-size:14px}}
.note{{color:#cfe0ee;font-size:15px;max-width:860px}}
.pdf{{position:relative;color:#fff;isolation:isolate;background:url("deltaplane.jpg") center 35%/cover no-repeat;min-height:420px;display:flex;align-items:flex-end}}
.pdf::before{{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(180deg,rgba(9,28,46,.15),rgba(8,22,36,.85))}}
.pdf .sub{{color:#e6f0f8}}
.pyr{{border-radius:16px;overflow:hidden;margin-top:26px;border:1px solid var(--line)}}
.support{{display:flex;flex-wrap:wrap;gap:12px;align-items:center}}
.btn.blue{{background:var(--blue);color:#fff}} .btn.line{{border:1px solid var(--line);color:var(--ink);background:#fff}}
footer{{padding:26px clamp(16px,5vw,64px);color:var(--muted);font-size:14px;border-top:1px solid var(--line);background:#fff}}
[dir=rtl] .credit{{right:auto;left:14px}}
@media (max-width:760px){{nav a.l{{display:none}} .shots,.vids{{grid-template-columns:1fr}} .shots .big{{grid-column:auto}}}}
</style></head>
<body>
<header class="hero">
 <nav><a class="brand" href="#"><img src="icon.png" alt="">GRAFCET DUO</a>
  <a class="l" href="#fonctions">{T('n_feat')}</a><a class="l" href="#videos">{T('n_vid')}</a><a class="l" href="#telecharger">{T('n_dl')}</a><a class="l" href="notice/">{T('n_notice')}</a>
  <select id="lang" aria-label="Langue">{opts}</select></nav>
 <div class="inner"><span class="kicker">{T('kicker')}</span>
  <h1>GRAFCET <b>DUO</b></h1><p class="lead">{T('lead')}</p>
  <div class="btns"><a class="btn primary" href="app/GRAFCET-DUO.html">▶ {T('b_online')}</a>
   <a class="btn ghost" href="#telecharger">⬇ {T('b_dl')}</a><a class="btn ghost" href="notice/">📖 {T('b_notice')}</a></div></div>
 <span class="credit">Pic du Midi de Bigorre</span>
</header>

<section id="fonctions"><div class="wrap"><h2>{T('f_h')}</h2><p class="sub">{T('f_sub')}</p><div class="grid">{cards}</div></div></section>

<section style="background:#eaf0f7"><div class="wrap"><h2>{T('s_h')}</h2><p class="sub">{T('ver')}</p><div class="shots">{shots}</div></div></section>

<section id="videos"><div class="wrap"><h2>{T('v_h')}</h2><p class="sub">{T('v_sub')}</p><div class="vids">{video('fr')}{video('en')}</div></div></section>

<section id="telecharger" class="dl"><div class="wrap"><h2>{T('d_h')}</h2><p class="sub">{T('d_sub')}</p>
 <div class="dlgrid">
  <a class="dlc" href="{ZIP}"><strong>⬇ {T('d_zip', 0)}</strong><em>{T('d_zip', 1)}</em></a>
  <a class="dlc" href="{HTMLDL}"><strong>⬇ {T('d_html', 0)}</strong><em>{T('d_html', 1)}</em></a>
  <a class="dlc" href="app/GRAFCET-DUO.html"><strong>▶ {T('d_online', 0)}</strong><em>{T('d_online', 1)}</em></a>
  <a class="dlc" href="notice/"><strong>📖 {T('d_notice', 0)}</strong><em>{T('d_notice', 1)}</em></a>
 </div><p class="note">{T('d_note')}</p></div></section>

<section class="pdf"><div class="wrap"><h2>{T('p_h')}</h2><p class="sub">{T('p_sub')}</p>
 <a class="btn primary" href="{PDFDUO}">{T('p_btn')} →</a>
 <span class="credit">Lac de Génos-Loudenvielle · {T('photo')} Patrick LEVERGER</span></div></section>

<section><div class="wrap"><h2>{T('k_h')}</h2><p class="sub">{T('k_sub')}</p>
 <div class="support"><a class="btn blue" href="{KOFI}">☕ {T('k_btn')}</a><a class="btn line" href="mailto:{MAIL}">✉ {T('k_mail')}</a>
 <a class="btn line" href="{REPO}">GitHub</a></div>
 <a href="{PDFDUO}"><img class="pyr" src="pyrenees.jpg" alt="Pyrénées" loading="lazy"></a></div></section>

<footer>GRAFCET DUO {VER} — {T('foot')} — <a href="{KOFI}">ko-fi.com/djlatinjazz</a> — <a href="mailto:{MAIL}">{MAIL}</a></footer>
<script>
(function(){{
 var D = {json.dumps(DICT, ensure_ascii=False)}, L = {json.dumps(LANGS)};
 function pick(){{
  var q = new URLSearchParams(location.search).get('lang'); if (L.indexOf(q) >= 0) return q;
  try {{ var s = localStorage.getItem('grafcetduo.lang'); if (L.indexOf(s) >= 0) return s; }} catch(e) {{}}
  var n = navigator.languages || [navigator.language || 'fr'];
  for (var i = 0; i < n.length; i++) {{ var c = String(n[i]).slice(0, 2).toLowerCase(); if (L.indexOf(c) >= 0) return c; }}
  return 'fr';
 }}
 function set(l){{
  var d = D[l];
  document.querySelectorAll('[data-i]').forEach(function(e){{
   var k = e.dataset.i.split('.'), v = d[k[0]]; if (k.length > 1) v = v[+k[1]]; if (v != null) e.textContent = v;
  }});
  document.querySelectorAll('[data-shot]').forEach(function(e){{ e.src = 'img/' + e.dataset.shot.replace('.jpg', '') + (l === 'fr' ? '-fr' : '-en') + '.jpg'; }});
  document.querySelectorAll('a[href^="notice/"]').forEach(function(a){{ a.href = 'notice/' + l + '.html'; }});
  document.querySelectorAll('a[href^="app/"]').forEach(function(a){{ a.href = 'app/GRAFCET-DUO.html?lang=' + l; }});
  document.documentElement.lang = l; document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr';
  document.getElementById('lang').value = l;
  try {{ localStorage.setItem('grafcetduo.lang', l); }} catch(e) {{}}
 }}
 document.getElementById('lang').addEventListener('change', function(){{ set(this.value); }});
 set(pick());
}})();
</script>
</body></html>"""
open(os.path.join(DOCS, 'index.html'), 'w', encoding='utf-8').write(PAGE)
print('docs/index.html', len(PAGE) // 1024, 'Ko')
