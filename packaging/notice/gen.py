"""Génère la notice illustrée de GRAFCET DUO (HTML + PDF) dans les douze langues.
Captures : packaging/notice/img/<langue>/*.jpg (produites par caps.py, non publiées). Textes : textes.py.
Sorties : docs/notice/<langue>.html (une page autonome par langue, images intégrées), docs/notice/index.html
(choix automatique de la langue) et docs/notice/notice-<langue>.pdf"""
import os, sys, html, json, base64
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
DOCS = os.path.join(ROOT, 'docs'); OUT = os.path.join(DOCS, 'notice')
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
VER = '1.0.0'
LANGS = ['fr', 'en', 'es', 'pt', 'de', 'it', 'el', 'zh', 'ru', 'uk', 'ar', 'sq']
NAMES = dict(fr='Français', en='English', es='Español', pt='Português', de='Deutsch', it='Italiano', el='Ελληνικά', zh='中文',
             ru='Русский', uk='Українська', ar='العربية', sq='Shqip')
from textes import T
IMG = os.path.join(HERE, 'img')
# captures placées à la fin de chaque section (index de section → images)
FIGS = {1: ['01-ecran.jpg'], 2: ['02-edition.jpg'], 3: ['03-simulation.jpg'], 4: ['04-partie-operative.jpg'], 5: ['05-hydraulique.jpg'],
        6: ['06-affectation.jpg'], 7: ['07-ladder.jpg', '09-programmes.jpg'], 8: ['08-raccordement.jpg']}

CSS = """
body{font-family:'Noto Sans','DejaVu Sans',Arial,'Noto Sans CJK SC',sans-serif;color:#1d2733;font-size:10.5pt;line-height:1.55;margin:0 auto;max-width:900px;padding:0 16px}
[lang=zh]{font-family:'Noto Sans CJK SC','Noto Sans',sans-serif}
header{display:flex;align-items:center;gap:16px;border-bottom:3px solid #1f6feb;padding:10px 0 12px;margin-bottom:12px}
header img{width:64px;height:64px}
h1{margin:0;font-size:24pt;color:#0d3b78}
.sub{color:#4a5a6a;margin-top:2px}
.ver{font-size:9pt;color:#6b7785}
.intro{background:#eef4fc;border-radius:8px;padding:10px 14px;margin:0 0 6px}
h2{color:#1f6feb;font-size:14pt;margin:20px 0 6px;border-left:5px solid #1f6feb;padding-left:8px;break-after:avoid}
[dir=rtl] h2{border-left:0;border-right:5px solid #1f6feb;padding-left:0;padding-right:8px}
p{margin:4px 0 6px}
code{background:#eef3fa;border-radius:3px;padding:0 3px;font-size:9.5pt;direction:ltr;unicode-bidi:isolate}
figure{margin:10px 0 14px;break-inside:avoid}
figure img{width:100%;border:1px solid #c8d3df;border-radius:6px;display:block}
figcaption{font-size:9.5pt;color:#4a5a6a;font-style:italic;margin-top:4px;text-align:center}
ol.leg{list-style:none;padding:0;margin:6px 0 0;columns:2;column-gap:22px;font-size:9.5pt}
ol.leg li{display:flex;gap:8px;align-items:flex-start;margin:0 0 4px;break-inside:avoid}
ol.leg b{flex:none;background:#e53935;color:#fff;border-radius:50%;width:20px;height:20px;line-height:20px;text-align:center;font-size:9pt}
footer{margin-top:20px;border-top:1px solid #c8d3df;padding-top:6px;font-size:8.5pt;color:#6b7785}
@media (max-width:640px){ol.leg{columns:1}}
"""

def figure(lang, img, base):
    cap, leg = T[lang]['cap'][img]
    lg = ''
    if leg:
        lg = '<ol class="leg">' + ''.join(f'<li><b>{n}</b><span>{html.escape(t)}</span></li>' for n, t in enumerate(leg, 1)) + '</ol>'
    src = f'{base}{lang}/{img}' if base else 'data:image/jpeg;base64,' + base64.b64encode(open(os.path.join(IMG, lang, img), 'rb').read()).decode()
    return f'<figure><img src="{src}" alt="{html.escape(cap)}" loading="lazy"><figcaption>{html.escape(cap)}</figcaption>{lg}</figure>'

def sections(lang, base, ids=False):
    out, toc = [], []
    for i, (h, paras) in enumerate(T[lang]['sec']):
        sid = f'{lang}-s{i + 1}'
        body = ''.join(f'<p>{x}</p>' for x in paras) + ''.join(figure(lang, f, base) for f in FIGS.get(i, []))
        out.append(f'<section id="{sid}"><h2>{html.escape(h)}</h2>{body}</section>' if ids else f'<section><h2>{html.escape(h)}</h2>{body}</section>')
        toc.append(f'<a href="#{sid}">{html.escape(h)}</a>')
    return ''.join(out), ''.join(toc)

def print_page(lang):
    d = T[lang]; rtl = ' dir="rtl"' if lang == 'ar' else ''
    body, _ = sections(lang, 'file://' + IMG + '/')
    return f"""<!doctype html><html lang="{lang}"{rtl}><head><meta charset="utf-8"><title>GRAFCET DUO — {html.escape(d['title'])}</title><style>{CSS}</style></head><body>
<header><img src="file://{DOCS}/icon.png" alt=""><div><h1>GRAFCET DUO</h1><div class="sub">{html.escape(d['title'])} — {html.escape(d['sub'])}</div>
<div class="ver">Version {VER} · {html.escape(d['ui']['by'])}</div></div></header>
<p class="intro">{d['intro']}</p>{body}
<footer>GRAFCET DUO {VER} — GNU GPL v3 — deltapassion.github.io/GRAFCET-DUO — ko-fi.com/djlatinjazz</footer></body></html>"""

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, args=['--no-sandbox']); pg = b.new_page()
    for lang in (sys.argv[1:] or LANGS):
        tmp = os.path.join(HERE, f'_print-{lang}.html')
        open(tmp, 'w', encoding='utf-8').write(print_page(lang))
        pg.goto('file://' + tmp); pg.wait_for_load_state('networkidle')
        pdf = pg.pdf(format='A4', print_background=True, display_header_footer=True, header_template='<span></span>',
                     footer_template='<div style="font-size:8px;width:100%;text-align:center;color:#888">GRAFCET DUO ' + VER + ' — <span class="pageNumber"></span> / <span class="totalPages"></span></div>',
                     margin=dict(top='13mm', bottom='15mm', left='13mm', right='13mm'))
        open(os.path.join(OUT, f'notice-{lang}.pdf'), 'wb').write(pdf)
        os.remove(tmp); print(lang, len(pdf) // 1024, 'Ko')
    b.close()

# ---------- page unique avec choix de la langue
def article(lang):
    d = T[lang]; body, toc = sections(lang, None, ids=True); rtl = ' dir="rtl"' if lang == 'ar' else ''
    return (f'<article lang="{lang}"{rtl} data-lang="{lang}"><div class="head"><h1>{html.escape(d["title"])}</h1><div class="sub">{html.escape(d["sub"])}</div></div>'
            f'<p class="intro">{d["intro"]}</p><nav class="toc"><b>{html.escape(d["ui"]["toc"])}</b>{toc}</nav>{body}</article>')

CSS2 = CSS.replace('max-width:900px;padding:0 16px', 'max-width:none;padding:0;background:#f4f6f9') + """
.top{position:sticky;top:0;z-index:10;background:#0d3b78;color:#fff;box-shadow:0 2px 10px rgba(0,0,0,.18);display:block;padding:0;margin:0;border:0}
.top .in{padding:8px clamp(12px,3vw,32px);display:flex;align-items:center;gap:12px}
.top a.brand{white-space:nowrap;display:flex;align-items:center;gap:10px;color:#fff;text-decoration:none;font-weight:700;font-size:15pt;margin-right:auto}
.top a.brand img{width:34px;height:34px}
.top a.small{color:#cfe0f5;font-size:10pt;text-decoration:none;white-space:nowrap}
.top a.pdf{background:#fff;color:#0d3b78;border-radius:999px;padding:6px 12px;font-size:10pt;font-weight:700;text-decoration:none;white-space:nowrap}
.top select{font:inherit;font-size:11pt;border-radius:8px;border:0;padding:6px 8px;background:#fff;color:#0d3b78;font-weight:600;cursor:pointer}
main{max-width:920px;margin:18px auto 30px;background:#fff;border-radius:14px;padding:22px 28px;box-shadow:0 4px 20px rgba(13,59,120,.08)}
.head h1{font-size:24pt}
.toc{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:10pt;background:#f7f9fc;border:1px solid #e2e8f0;border-radius:8px;padding:10px 14px;margin:10px 0}
.toc b{width:100%;color:#0d3b78}
.toc a{color:#1f6feb;text-decoration:none}
section{scroll-margin-top:64px}
footer{max-width:920px;margin:0 auto 30px;padding:0 16px}
@media (max-width:640px){.top a.small{display:none} .top a.brand span{display:none} main{padding:16px;margin:10px 8px;border-radius:10px} .top a.pdf span{display:none}}
"""
VID = {'fr': 'https://youtu.be/1c9ry7XGq6Q'}; VID_DEF = 'https://youtu.be/XAFYucfxG_k'
JS = """<script>
document.getElementById('lang').addEventListener('change', function(){
  try { localStorage.setItem('grafcetduo.lang', this.value); } catch(e) {}
  location.href = this.value + '.html';
});
try { localStorage.setItem('grafcetduo.lang', document.documentElement.lang); } catch(e) {}
</script>"""
for l in LANGS:
    d = T[l]; ui = d['ui']; rtl = ' dir="rtl"' if l == 'ar' else ''
    opts = ''.join(f'<option value="{x}"{" selected" if x == l else ""}>{NAMES[x]}</option>' for x in LANGS)
    page = f"""<!doctype html><html lang="{l}"{rtl}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>GRAFCET DUO — {html.escape(d['title'])}</title><meta name="description" content="{html.escape(d['sub'])}">
<link rel="icon" href="../favicon.png"><style>{CSS2}</style></head><body>
<header class="top"><div class="in">
  <a class="brand" href="../index.html?lang={l}"><img src="../icon.png" alt="">GRAFCET DUO <span style="font-weight:400;font-size:10pt;opacity:.75">{VER}</span></a>
  <a class="small" href="../index.html?lang={l}">{html.escape(ui['back'])}</a>
  <a class="small" href="{VID.get(l, VID_DEF)}" target="_blank" rel="noopener">▶ {'Vidéo' if l == 'fr' else 'Video'}</a>
  <a class="pdf" href="notice-{l}.pdf" download>⬇ <span>{html.escape(ui['dl'])}</span></a>
  <select id="lang" aria-label="{html.escape(ui['lang'])}">{opts}</select>
</div></header>
<main>{article(l)}</main>
<footer>GRAFCET DUO {VER} — {html.escape(ui['by'])} — GNU GPL v3 — <a href="https://ko-fi.com/djlatinjazz">ko-fi.com/djlatinjazz</a></footer>
{JS}
</body></html>"""
    open(os.path.join(OUT, f'{l}.html'), 'w', encoding='utf-8').write(page)
    print(l + '.html', len(page) // 1024, 'Ko')

links = ''.join(f'<li><a href="{x}.html">{NAMES[x]}</a></li>' for x in LANGS)
index = f"""<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>GRAFCET DUO — Notice</title><link rel="icon" href="../favicon.png">
<script>
(function(){{
  var L = {json.dumps(LANGS)}, l = new URLSearchParams(location.search).get('lang');
  if (L.indexOf(l) < 0) {{ try {{ l = localStorage.getItem('grafcetduo.lang'); }} catch(e) {{}} }}
  if (L.indexOf(l) < 0) {{ var n = navigator.languages || [navigator.language || 'fr']; l = 'fr';
    for (var i = 0; i < n.length; i++) {{ var c = String(n[i]).slice(0, 2).toLowerCase(); if (L.indexOf(c) >= 0) {{ l = c; break; }} }} }}
  location.replace(l + '.html' + location.hash);
}})();
</script>
<style>body{{font-family:system-ui,sans-serif;max-width:600px;margin:40px auto;padding:0 16px}} li{{margin:6px 0}}</style></head>
<body><h1>GRAFCET DUO — Notice</h1><ul>{links}</ul></body></html>"""
open(os.path.join(OUT, 'index.html'), 'w', encoding='utf-8').write(index)
print('index.html ok')
