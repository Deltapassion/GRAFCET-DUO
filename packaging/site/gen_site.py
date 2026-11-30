"""Génère docs/index.html (site GitHub Pages en 12 langues).
Pour ajouter les vidéos YouTube : renseigner VIDEOS ci-dessous puis relancer  python3 gen_site.py"""
import os, sys, json, html, importlib
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.path.insert(0, os.path.join(HERE, '..', 'notice'))
from texts import S
from texts2 import S2
for _l in S2: S[_l].update(S2[_l])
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


# ===================================================================== téléchargements, logiciels DUO, soutien
SOLAR = 'https://deltapassion.github.io/Solar-Duo/'
PLATINE = 'https://deltapassion.github.io/Platine-Duo/'
ISSUES = REPO + '/issues/new'
BASE = REPO + '/releases/latest/download/'
IC = {
 'win': '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 5.5 10 4.5v7H3zM11 4.3 21 3v8.5H11zM3 12.5h7v7l-7-1zM11 12.5h10V21l-10-1.4z"/></svg>',
 'mac': '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M16.5 12.6c0-2.4 2-3.5 2-3.6-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.1-2.8.9-3.5.9s-1.8-.9-3-.8C7 7.3 5.6 8.2 4.8 9.6c-1.6 2.8-.4 6.9 1.2 9.1.8 1.1 1.7 2.3 2.8 2.3 1.1 0 1.6-.7 2.9-.7s1.7.7 2.9.7c1.2 0 2-1.1 2.7-2.2.9-1.2 1.2-2.4 1.2-2.5 0 0-2.4-.9-2.4-3.7zM14.3 5.6c.6-.8 1.1-1.8 1-2.9-.9 0-2 .6-2.7 1.4-.6.7-1.1 1.8-1 2.8 1 .1 2-.5 2.7-1.3z"/></svg>',
 'lin': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3c-2 0-3 2-3 4.5 0 2-1.5 3-2.5 5S4 17 5.5 18.5 9 20 12 20s5 0 6.5-1.5S19 14.5 17.5 12.5 15 9.5 15 7.5C15 5 14 3 12 3z"/><circle cx="10.5" cy="7.5" r=".8" fill="currentColor"/><circle cx="13.5" cy="7.5" r=".8" fill="currentColor"/></svg>',
 'web': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/></svg>',
 'rpi': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="6" width="16" height="12" rx="2"/><path d="M8 6V4M12 6V4M16 6V4M8 20v-2M12 20v-2M16 20v-2"/><circle cx="12" cy="12" r="2.5"/></svg>',
 'book': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5M8 7h6M8 11h6"/></svg>',
 'play': '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>',
 'dl': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 3v12m0 0-5-5m5 5 5-5M4 19h16"/></svg>',
 'heart': '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 21s-7.5-4.6-9.6-9.3C.9 8.3 3 4.5 6.7 4.5c2.1 0 3.6 1.1 4.3 2.4h2c.7-1.3 2.2-2.4 4.3-2.4 3.7 0 5.8 3.8 4.3 7.2C19.5 16.4 12 21 12 21Z"/></svg>',
}

def dlc(os_, asset, lab, ic, sub=None):
    t = T(lab) if sub is None else T(lab, sub)
    return (f'<a class="dlc" data-os="{os_}" data-asset="{asset}" href="{BASE}{asset}"><span class="oi">{IC[ic]}</span>'
            f'<span class="t"><strong>{t}</strong><em>{html.escape(asset)}</em></span></a>')

def plain(href, lab, sub, ic, idv=''):
    return (f'<a class="dlc plain"{idv} href="{href}"><span class="oi">{IC[ic]}</span>'
            f'<span class="t"><strong>{T(lab, sub)}</strong><em>{T(lab, 1 - sub)}</em></span></a>')

def grp(title, ic, body, cls=''):
    return f'<div class="grp {cls}"><h3><span class="oi">{IC[ic]}</span>{T(title)}</h3>{body}</div>'

DL = (grp('g_win', 'win', dlc('win', 'GRAFCET-DUO-Windows-Setup.exe', 'w_setup', 'win') + dlc('win-zip', 'GRAFCET-DUO-Windows-x64.zip', 'w_zip', 'win')) +
      grp('g_mac', 'mac', dlc('mac-arm', 'GRAFCET-DUO-macOS-arm64.dmg', 'm_arm', 'mac') + dlc('mac-intel', 'GRAFCET-DUO-macOS-x64.dmg', 'm_intel', 'mac')) +
      grp('g_lin', 'lin', dlc('appimage', 'GRAFCET-DUO-Linux-x86_64.AppImage', 'l_app', 'lin') + dlc('deb', 'GRAFCET-DUO-Linux-amd64.deb', 'l_deb', 'lin') +
          dlc('targz', 'GRAFCET-DUO-Linux-x64.tar.gz', 'l_tgz', 'lin')) +
      grp('g_web', 'web', dlc('web-zip', 'GRAFCET-DUO.zip', 'd_zip', 'web', 0) + dlc('web-html', 'GRAFCET-DUO.html', 'd_html', 'web', 0) +
          plain('app/GRAFCET-DUO.html', 'd_online', 0, 'play') + plain('notice/index.html', 'd_notice', 0, 'book', ' id="dlNotice"')))
RPI = (f'<div class="rpi"><div class="rpimg" role="img" aria-label="Raspberry Pi"></div><div class="rpit"><h3><span class="oi">{IC["rpi"]}</span>{T("r_h")}</h3>'
       f'<p>{T("r_p")}</p>{dlc("rpi-deb", "GRAFCET-DUO-Linux-arm64.deb", "r_deb", "rpi")}{dlc("rpi-app", "GRAFCET-DUO-Linux-arm64.AppImage", "r_app", "rpi")}</div></div>')

opts = ''.join(f'<option value="{l}">{NAMES[l]}</option>' for l in LANGS)
DICT = {l: S[l] for l in LANGS}
GH = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-3.2 19.5c.5.1.7-.2.7-.5v-1.8c-2.8.6-3.4-1.2-3.4-1.2-.5-1.2-1.1-1.5-1.1-1.5-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.5 2.4 1.1 2.9.8.1-.7.4-1.1.6-1.3-2.2-.3-4.6-1.1-4.6-5 0-1.1.4-2 1-2.7-.1-.3-.4-1.3.1-2.7 0 0 .8-.3 2.8 1a9.6 9.6 0 0 1 5 0c1.9-1.3 2.8-1 2.8-1 .5 1.4.2 2.4.1 2.7.6.7 1 1.6 1 2.7 0 3.9-2.3 4.7-4.6 5 .4.3.7.9.7 1.8V21c0 .3.2.6.7.5A10 10 0 0 0 12 2z"/></svg>'

PAGE = f"""<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>GRAFCET DUO — GRAFCET, simulation, Zelio, OpenPLC, Arduino</title>
<meta name="description" content="Logiciel libre pour dessiner, simuler et programmer un GRAFCET : parties opératives animées, ladder Zelio, OpenPLC, Arduino, schéma de raccordement. Windows, Mac, Linux, Raspberry Pi. 12 langues.">
<meta property="og:title" content="GRAFCET DUO"><meta property="og:image" content="pic-du-midi.jpg">
<link rel="icon" href="favicon.png">
<style>
:root{{--ink:#14202c;--muted:#566474;--paper:#f5f7fa;--card:#fff;--line:#e2e8f0;--blue:#1f6feb;--deep:#0d3b78}}
*{{box-sizing:border-box}} html{{scroll-behavior:smooth}}
body{{margin:0;font-family:Inter,system-ui,-apple-system,"Segoe UI","Noto Sans","Noto Sans CJK SC",sans-serif;color:var(--ink);background:var(--paper);line-height:1.6}}
a{{color:var(--blue)}} img{{max-width:100%;display:block}}
.oi{{display:inline-flex;width:22px;height:22px;flex:none}} .oi svg{{width:100%;height:100%}}
/* ---------- en-tête : Pic du Midi */
.hero{{position:relative;min-height:94vh;display:flex;flex-direction:column;color:#fff;background:url("pic-du-midi.jpg") center 35%/cover no-repeat;isolation:isolate}}
.hero::before{{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(180deg,rgba(6,28,60,.55) 0%,rgba(6,28,60,.12) 35%,rgba(6,28,60,.25) 60%,rgba(5,18,36,.92) 100%)}}
nav{{display:flex;align-items:center;gap:20px;padding:16px clamp(16px,5vw,64px)}}
nav .brand{{display:flex;align-items:center;gap:10px;font-weight:700;color:#fff;text-decoration:none;margin-right:auto;white-space:nowrap;font-size:18px}}
nav .brand img{{width:36px;height:36px}}
nav a.l{{color:#e8f1fb;text-decoration:none;font-size:15px;white-space:nowrap}} nav a.l:hover{{color:#fff;text-decoration:underline}}
nav select{{font:inherit;font-size:14px;border-radius:8px;border:1px solid rgba(255,255,255,.5);background:rgba(10,30,60,.45);color:#fff;padding:6px 8px}}
nav select option{{color:#000}}
.inner{{margin-top:auto;padding:0 clamp(16px,5vw,64px) clamp(40px,7vh,80px);max-width:1180px}}
.kicker{{display:inline-block;font-size:13px;letter-spacing:.12em;text-transform:uppercase;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.3);padding:5px 12px;border-radius:999px;backdrop-filter:blur(4px)}}
h1{{font-weight:800;font-size:clamp(48px,9vw,116px);line-height:.95;margin:18px 0 14px;letter-spacing:-.02em}} h1 b{{color:#93c5fd}}
.lead{{font-size:clamp(17px,2.2vw,22px);max-width:780px;margin:0 0 26px;color:#eef5fb}}
.btns{{display:flex;flex-wrap:wrap;gap:12px;align-items:center}}
.btn{{display:inline-flex;align-items:center;gap:10px;padding:13px 20px;border-radius:12px;font-weight:600;text-decoration:none;font-size:16px;transition:transform .15s,background .15s}}
.btn:hover{{transform:translateY(-2px)}} .btn svg{{width:20px;height:20px}}
.btn.primary{{background:#fff;color:var(--deep);box-shadow:0 10px 30px rgba(0,0,0,.25)}}
.btn.big{{font-size:18px;padding:16px 24px}}
.btn.ghost{{color:#fff;border:1px solid rgba(255,255,255,.55);background:rgba(10,30,60,.3);backdrop-filter:blur(4px)}}
.note{{margin:12px 0 0;font-size:14px;color:#d8e6f3}} .note a{{color:#fff}}
.counter{{display:inline-flex;align-items:center;gap:10px;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.28);border-radius:999px;padding:7px 16px;font-size:15px;backdrop-filter:blur(4px)}}
.counter b{{font-size:19px;font-variant-numeric:tabular-nums}}
.credit{{position:absolute;right:14px;bottom:10px;font-size:12px;color:rgba(255,255,255,.8);text-shadow:0 1px 3px rgba(0,0,0,.6)}}
[dir=rtl] .credit{{right:auto;left:14px}}
section{{padding:clamp(56px,9vw,100px) clamp(16px,5vw,64px);position:relative}}
.wrap{{max-width:1180px;margin:0 auto}}
h2{{font-size:clamp(30px,4.5vw,44px);line-height:1.08;margin:0 0 12px;letter-spacing:-.01em}}
.sub{{color:var(--muted);font-size:18px;max-width:760px;margin:0 0 38px}}
/* ---------- fonctions */
.grid{{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:18px}}
.card{{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:22px}}
.card h3{{margin:0 0 6px;font-size:18px}} .card p{{margin:0;color:var(--muted);font-size:15px}}
.ic{{width:42px;height:42px;border-radius:11px;display:grid;place-items:center;margin-bottom:12px}} .ic svg{{width:24px;height:24px}}
/* ---------- « Tout pour l'automatisme » : capture du logiciel en fond, cartes transparentes */
.feat{{color:#fff;isolation:isolate;background:#0b1f3a url("img/apercu-transfert.jpg") center top/cover no-repeat}}
.feat::before{{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(180deg,rgba(6,20,40,.80),rgba(6,22,44,.62) 45%,rgba(6,18,34,.86))}}
.feat .sub{{color:#d5e5f2}}
.feat .card{{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.18);backdrop-filter:blur(3px);transition:background .15s}}
.feat .card:hover{{background:rgba(255,255,255,.16)}}
.feat .card p{{color:#d5e5f2}}
/* ---------- captures : peinture qui jaillit */
.paint{{color:#fff;background:#120a35 url("peinture.jpg") center/cover no-repeat;isolation:isolate}}
.paint::before{{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(180deg,rgba(18,10,53,.55),rgba(18,10,53,.35) 40%,rgba(18,10,53,.75))}}
.paint .sub{{color:#e7e2ff}}
.shots{{display:grid;grid-template-columns:1fr 1fr;gap:18px}}
.shots figure,.vid{{margin:0;background:var(--card);border:1px solid var(--line);border-radius:16px;overflow:hidden}}
.paint .shots figure{{border:0;box-shadow:0 18px 50px rgba(0,0,0,.45)}}
.shots figcaption,.vid figcaption{{padding:10px 14px;font-size:14px;color:var(--muted);border-top:1px solid var(--line)}}
.shots .big{{grid-column:span 2}}
.vids{{display:grid;grid-template-columns:1fr 1fr;gap:18px}}
.frame{{position:relative;aspect-ratio:16/9;background:#0d1b2e}}
.frame iframe{{position:absolute;inset:0;width:100%;height:100%;border:0}}
/* ---------- téléchargements */
.dl{{color:#fff;isolation:isolate;background:url("delta-blanc.jpg") center 30%/cover no-repeat}}
.dl::before{{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(180deg,rgba(6,20,40,.82),rgba(6,22,44,.55) 40%,rgba(6,18,34,.88))}}
.dl .sub{{color:#d5e5f2}}
.dlhead{{display:flex;flex-wrap:wrap;gap:14px;align-items:center;margin:-14px 0 30px}}
.dlgrid{{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:18px;align-items:start}}
.grp{{background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.16);border-radius:18px;padding:16px}}
.grp h3,.rpit h3{{display:flex;align-items:center;gap:10px;margin:2px 4px 12px;font-size:19px}}
.dlc{{display:flex;gap:12px;align-items:center;padding:12px 14px;border-radius:12px;color:#fff;text-decoration:none;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.12);margin-top:8px;transition:background .15s}}
.dlc:hover{{background:rgba(255,255,255,.18)}}
.dlc .t{{display:flex;flex-direction:column;min-width:0}} .dlc strong{{font-size:15px}}
.dlc em{{font-style:normal;color:#bcd2e6;font-size:12.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}}
.dlc.mine{{background:#fff;color:var(--deep);border-color:#fff;box-shadow:0 0 0 3px rgba(147,197,253,.6)}} .dlc.mine em{{color:#46617d}}
.dlc.soon{{opacity:.5}}
.rpi{{display:grid;grid-template-columns:minmax(220px,1fr) 1.3fr;margin-top:18px;border-radius:18px;overflow:hidden;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.06)}}
.rpimg{{background:url("raspberry.jpg") center/cover no-repeat;min-height:260px}}
.rpit{{padding:18px 20px}} .rpit p{{color:#d5e5f2;font-size:15px;margin:0 4px 6px}}
.unsigned{{color:#cfe0ee;font-size:14px;margin-top:20px}}
/* ---------- logiciels DUO */
.duo{{display:grid;grid-template-columns:1fr 1fr;gap:20px}}
.duoc{{position:relative;min-height:420px;border-radius:20px;overflow:hidden;color:#fff;display:flex;align-items:flex-end;text-decoration:none;isolation:isolate}}
.duoc::before{{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(180deg,rgba(8,20,36,0) 30%,rgba(8,20,36,.88))}}
.duoc .bg{{position:absolute;inset:0;z-index:-2;background-size:cover;background-position:center;transition:transform .5s}}
.duoc:hover .bg{{transform:scale(1.04)}}
.duoc .in{{padding:24px}} .duoc h3{{margin:0 0 6px;font-size:30px}} .duoc p{{margin:0 0 14px;color:#e6eef6}}
.duoc .go{{display:inline-block;background:#fff;color:var(--deep);font-weight:700;padding:10px 16px;border-radius:10px}}
.duoc .credit{{bottom:auto;top:10px}}
/* ---------- soutien : le deltaplane First */
.support{{min-height:78vh;display:flex;align-items:flex-end;color:#fff;background:url("delta-first.jpg") center 40%/cover no-repeat;isolation:isolate;padding-top:120px}}
.support::before{{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(180deg,rgba(0,0,0,0) 35%,rgba(10,20,40,.55) 60%,rgba(10,20,40,.9))}}
.support .wrap{{width:100%}} .support .sub{{color:#eef3f8}}
.sbtns{{display:flex;flex-wrap:wrap;gap:12px}}
.btn.kofi{{background:#ff5e5b;color:#fff;box-shadow:0 10px 30px rgba(0,0,0,.3)}}
.btn.kofi svg{{animation:beat 1.4s infinite}}
@keyframes beat{{0%,60%,100%{{transform:scale(1)}}20%{{transform:scale(1.25)}}40%{{transform:scale(.95)}}}}
footer{{padding:26px clamp(16px,5vw,64px);color:var(--muted);font-size:14px;border-top:1px solid var(--line);background:#fff}}
footer a{{margin:0 4px}}
@media (max-width:820px){{nav a.l{{display:none}} .shots,.vids,.duo,.rpi{{grid-template-columns:1fr}} .shots .big{{grid-column:auto}} .rpimg{{min-height:200px}}}}
</style></head>
<body>
<header class="hero">
 <nav><a class="brand" href="#"><img src="icon.png" alt="">GRAFCET DUO</a>
  <a class="l" href="#fonctions">{T('n_feat')}</a><a class="l" href="#videos">{T('n_vid')}</a><a class="l" href="#telecharger">{T('n_dl')}</a><a class="l" id="navNotice" href="notice/index.html">{T('n_notice')}</a>
  <select id="lang" aria-label="Langue">{opts}</select></nav>
 <div class="inner"><span class="kicker">{T('kicker')}</span>
  <h1>GRAFCET <b>DUO</b></h1><p class="lead">{T('lead')}</p>
  <div class="btns"><a class="btn primary big" id="heroDl" href="#telecharger">{IC['dl']}<span class="dltxt">{T('dl')}</span></a>
   <a class="btn ghost" href="app/GRAFCET-DUO.html">▶ {T('b_online')}</a><a class="btn ghost" id="heroNotice" href="notice/index.html">📖 {T('b_notice')}</a>
   <span class="counter" hidden>⬇ <b class="total">—</b> <span class="cntl">{html.escape(S['fr']['cnt'])}</span></span></div>
  <p class="note" id="heroNote"></p></div>
 <span class="credit">Pic du Midi de Bigorre</span>
</header>

<section id="fonctions" class="feat"><div class="wrap"><h2>{T('f_h')}</h2><p class="sub">{T('f_sub')}</p>
 <div class="grid">{cards}</div></div></section>

<section class="paint"><div class="wrap"><h2>{T('s_h')}</h2><p class="sub">{T('ver')}</p><div class="shots">{shots}</div></div></section>

<section id="videos"><div class="wrap"><h2>{T('v_h')}</h2><p class="sub">{T('v_sub')}</p><div class="vids">{video('fr')}{video('en')}</div></div></section>

<section id="telecharger" class="dl"><div class="wrap"><h2>{T('d_h')}</h2><p class="sub">{T('d_sub')}</p>
 <div class="dlhead"><a class="btn primary big" id="mainDl" href="#telecharger">{IC['dl']}<span class="dltxt">{T('dl')}</span></a>
  <span class="counter" hidden>⬇ <b class="total">—</b> <span class="cntl">{html.escape(S['fr']['cnt'])}</span></span><span class="note" id="mainAlt" style="margin:0"></span></div>
 <div class="dlgrid">{DL}</div>
 {RPI}
 <p class="unsigned">⚠ {T('unsigned')}</p><p class="unsigned">{T('d_note')}</p></div></section>

<section id="duo"><div class="wrap"><h2>{T('o_h')}</h2><p class="sub">{T('o_sub')}</p>
 <div class="duo">
  <a class="duoc" href="{PDFDUO}"><span class="bg" style="background-image:url('deltaplane.jpg')"></span>
   <span class="credit">Lac de Génos-Loudenvielle · {T('photo')} Patrick LEVERGER</span>
   <span class="in"><h3>{T('pdf_h')}</h3><p>{T('p_sub')}</p><span class="go">{T('p_btn')} →</span></span></a>
  <a class="duoc" href="{SOLAR}"><span class="bg" style="background-image:url('payolle.jpg')"></span>
   <span class="credit">Payolle (Hautes-Pyrénées)</span>
   <span class="in"><h3>{T('sol_h')}</h3><p>{T('sol_p')}</p><span class="go">{T('sol_btn')} →</span></span></a>
 </div></div></section>

<section id="soutenir" class="support"><div class="wrap"><h2>{T('k_h')}</h2><p class="sub">{T('k_sub')}</p>
 <div class="sbtns"><a class="btn kofi big" href="{KOFI}" target="_blank" rel="noopener">{IC['heart']}{T('k_btn')}</a>
  <a class="btn ghost" href="mailto:{MAIL}">✉ {T('k_mail')}</a>
  <a class="btn ghost" href="{REPO}" target="_blank" rel="noopener">{GH}{T('k_git')}</a>
  <a class="btn ghost" href="{ISSUES}" target="_blank" rel="noopener">⚑ {T('k_bug')}</a></div></div></section>

<footer>GRAFCET DUO {VER} — {T('foot')} · {T('more')} : <a href="{PDFDUO}">PDF DUO</a>·<a href="{SOLAR}">SOLAR DUO</a>·<a href="{PLATINE}">Platine DUO</a> · <a href="{KOFI}">ko-fi.com/djlatinjazz</a></footer>
<script>
(function(){{
 var D = {json.dumps(DICT, ensure_ascii=False)}, L = {json.dumps(LANGS)}, lang = 'fr';
 var REPO = "Deltapassion/GRAFCET-DUO", BASE = "https://github.com/" + REPO + "/releases/latest/download/";
 // téléchargements faits sur des fichiers remplacés ou supprimés (GitHub les oublie) : à ajouter ici si besoin
 var DEJA_TOTAL = 0, DEJA = {{}};
 var NAMES = {{"win":"Windows","win-zip":"Windows","mac-arm":"Mac Apple Silicon","mac-intel":"Mac Intel","appimage":"Linux","deb":"Linux","targz":"Linux","rpi-deb":"Raspberry Pi","rpi-app":"Raspberry Pi"}};
 function t(k){{ var v = D[lang][k]; return v == null ? D.fr[k] : v; }}
 function isAppleSilicon(){{
  try {{ var c = document.createElement("canvas").getContext("webgl"), x = c && c.getExtension("WEBGL_debug_renderer_info");
   var r = x ? c.getParameter(x.UNMASKED_RENDERER_WEBGL) : ""; if (/apple m\\d|apple gpu/i.test(r)) return true; if (/intel|amd|radeon|nvidia/i.test(r)) return false; }} catch(e) {{}}
  return true;
 }}
 function detect(){{
  var ua = navigator.userAgent || "", p = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || "";
  if (/android|iphone|ipad|ipod/i.test(ua) || (/mac/i.test(p) && navigator.maxTouchPoints > 1)) return "mobile";
  if (/win/i.test(p) || /windows/i.test(ua)) return "win";
  if (/mac/i.test(p) || /mac os x/i.test(ua)) return isAppleSilicon() ? "mac-arm" : "mac-intel";
  if (/aarch64|arm/i.test(p + ua) && /linux/i.test(p + ua)) return "rpi-deb";
  if (/linux|x11|cros/i.test(p + ua)) return /ubuntu|debian|mint/i.test(ua) ? "deb" : "appimage";
  return null;
 }}
 var mine = detect(), mineOk = true, counts = null, latest = null;
 function fmt(n){{ try {{ return n.toLocaleString(t("loc")); }} catch(e) {{ return String(n); }} }}
 function render(){{
  var card = mine && document.querySelector('.dlc[data-os="' + mine + '"]');
  document.querySelectorAll(".dlc.mine").forEach(function(c){{ c.classList.remove("mine"); }});
  var btns = [document.getElementById("heroDl"), document.getElementById("mainDl")], note = document.getElementById("heroNote"), alt = document.getElementById("mainAlt");
  if (!card || !mineOk){{
   btns.forEach(function(b){{ b.href = "#telecharger"; b.removeAttribute("data-asset"); b.querySelector(".dltxt").textContent = t("dl"); }});
   alt.textContent = mine === "mobile" ? t("mob") : t("pick"); note.innerHTML = mine === "mobile" ? t("mob") : "";
  }} else {{
   card.classList.add("mine");
   btns.forEach(function(b){{ b.href = BASE + card.dataset.asset; b.dataset.asset = card.dataset.asset; b.querySelector(".dltxt").textContent = t("dlFor") + NAMES[mine]; }});
   alt.textContent = t("ok"); note.innerHTML = '<a href="#telecharger">' + t("allv") + ' →</a>';
  }}
  document.querySelectorAll(".dlc[data-asset]").forEach(function(el){{
   var em = el.querySelector("em");
   if (el.dataset.soon) em.textContent = t("soon");
   else if (counts && counts.per[el.dataset.asset] !== undefined){{ var n = counts.per[el.dataset.asset]; em.textContent = fmt(n) + " " + (n > 1 ? t("dn") : t("d1")); }}
  }});
  if (counts && counts.total > 0) document.querySelectorAll(".counter").forEach(function(c){{ c.querySelector(".total").textContent = fmt(counts.total); c.querySelector(".cntl").textContent = counts.total > 1 ? t("dn") : t("d1"); c.hidden = false; }});
 }}
 function set(l){{
  if (L.indexOf(l) < 0) l = "fr"; lang = l; var d = D[l];
  document.querySelectorAll('[data-i]').forEach(function(e){{
   var k = e.dataset.i.split('.'), v = d[k[0]]; if (v == null) v = D.fr[k[0]]; if (k.length > 1) v = v[+k[1]]; if (v != null) e.textContent = v;
  }});
  document.querySelectorAll('[data-shot]').forEach(function(e){{ e.src = 'img/' + e.dataset.shot.replace('.jpg', '') + (l === 'fr' ? '-fr' : '-en') + '.jpg'; }});
  ["navNotice", "heroNotice", "dlNotice"].forEach(function(id){{ var a = document.getElementById(id); if (a) a.href = 'notice/' + l + '.html'; }});
  document.querySelectorAll('a[href^="app/"]').forEach(function(a){{ a.href = 'app/GRAFCET-DUO.html?lang=' + l; }});
  document.documentElement.lang = l; document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr';
  document.getElementById('lang').value = l;
  try {{ localStorage.setItem('grafcetduo.lang', l); }} catch(e) {{}}
  render();
 }}
 function first(){{
  var q = new URLSearchParams(location.search).get('lang'); if (L.indexOf(q) >= 0) return q;
  try {{ var s = localStorage.getItem('grafcetduo.lang'); if (L.indexOf(s) >= 0) return s; }} catch(e) {{}}
  var n = navigator.languages || [navigator.language || 'fr'];
  for (var i = 0; i < n.length; i++) {{ var c = String(n[i]).slice(0, 2).toLowerCase(); if (L.indexOf(c) >= 0) return c; }}
  return 'fr';
 }}
 document.getElementById('lang').addEventListener('change', function(){{ set(this.value); }});
 set(first());
 fetch("https://api.github.com/repos/" + REPO + "/releases?per_page=100")
  .then(function(r){{ return r.ok ? r.json() : null; }})
  .then(function(rel){{
   if (!rel) return;
   var total = 0, per = {{}}, lt = {{}}, pub = rel.filter(function(r){{ return !r.draft && !r.prerelease; }});
   if (pub[0]) (pub[0].assets || []).forEach(function(a){{ lt[a.name] = true; }});
   rel.forEach(function(r){{ (r.assets || []).forEach(function(a){{ total += a.download_count; per[a.name] = (per[a.name] || 0) + a.download_count; }}); }});
   Object.keys(DEJA).forEach(function(k){{ per[k] = (per[k] || 0) + DEJA[k]; total += DEJA[k]; }});
   counts = {{total: total + DEJA_TOTAL, per: per}};
   if (pub[0]){{
    document.querySelectorAll(".dlc[data-asset]").forEach(function(el){{
     if (!lt[el.dataset.asset]){{ el.classList.add("soon"); el.href = "https://github.com/" + REPO + "/releases"; el.dataset.soon = "1"; }}
    }});
    var mc = mine && document.querySelector('.dlc[data-os="' + mine + '"]'); mineOk = !!(mc && lt[mc.dataset.asset]);
   }}
   render();
  }}).catch(function(){{}});
 document.querySelectorAll(".dlc[data-asset], #heroDl, #mainDl").forEach(function(el){{
  el.addEventListener("click", function(){{
   if (!el.dataset.asset || el.dataset.soon) return;
   if (window.goatcounter && goatcounter.count) goatcounter.count({{path: "grafcet-duo-telechargement-" + el.dataset.asset, title: el.dataset.asset, event: true}});
  }});
 }});
}})();
</script>
<script data-goatcounter="https://deltapassion.goatcounter.com/count" async src="//gc.zgo.at/count.js"></script>
</body></html>"""
open(os.path.join(DOCS, 'index.html'), 'w', encoding='utf-8').write(PAGE)
print('docs/index.html', len(PAGE) // 1024, 'Ko')
