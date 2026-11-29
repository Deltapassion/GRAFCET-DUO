"""Captures d'écran de GRAFCET DUO pour la notice, dans une langue : python3 caps.py fr
Les repères rouges numérotés sont posés sur les éléments de l'interface (voir texts.py pour les légendes).
Sortie : packaging/notice/img/<langue>/*.jpg (non publié : gen.py intègre les images dans les pages)"""
import os as _os
HERE_IMG = _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), 'img')
import asyncio, os, sys
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
APP = 'file://' + os.path.join(ROOT, 'GRAFCET-DUO.html')
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')

MARK_JS = """(list) => {
  document.querySelectorAll('.nmark').forEach((m) => m.remove());
  list.forEach(([sel, n, pos, idx]) => {
    const el = document.querySelectorAll(sel)[idx || 0]; if (!el) return;
    const r = el.getBoundingClientRect(); if (!r.width) return;
    const d = document.createElement('div'); d.className = 'nmark'; d.textContent = n;
    let x = r.left + 4, y = r.top + 4;
    if (pos === 'c') { x = r.left + r.width / 2 - 13; y = r.top + r.height / 2 - 13; }
    if (pos === 'r') { x = r.right - 30; y = r.top + 4; }
    if (pos === 'b') { x = r.left + 4; y = r.bottom - 30; }
    if (pos === 'tl') { x = r.left - 14; y = r.top - 12; }
    if (pos === 'tr') { x = r.right - 14; y = r.top - 12; }
    if (pos === 'ir') { x = r.right - 40; y = r.top + 8; }
    if (pos === 'bl') { x = r.left + 4; y = r.bottom + 2; }
    if (pos === 'rr') { x = r.right + 4; y = r.top + r.height / 2 - 13; }
    if (pos === 'l') { x = r.left - 30; y = r.top + r.height / 2 - 13; }
    Object.assign(d.style, { position: 'fixed', left: Math.max(2, x) + 'px', top: Math.max(2, y) + 'px', width: '26px', height: '26px', borderRadius: '50%',
      background: '#e53935', color: '#fff', font: '700 15px/26px Arial, sans-serif', textAlign: 'center', zIndex: 99999, boxShadow: '0 0 0 2px #fff, 0 2px 6px rgba(0,0,0,.4)' });
    document.body.appendChild(d);
  });
}"""

async def shot(pg, name, marks, lang):
    await pg.evaluate(MARK_JS, marks)
    await pg.wait_for_timeout(150)
    await pg.screenshot(path=os.path.join(HERE_IMG, lang, name), type='jpeg', quality=82)
    await pg.evaluate("document.querySelectorAll('.nmark').forEach((m) => m.remove())")

async def press(pg, var):
    await pg.evaluate("""(v) => { const d = GD.model.po.devices.find((x) => x.bind.s === v); if (!d) return;
      PO.D[d.type].press(PO.stOf(d), 50, 60, true, d.p); setTimeout(() => PO.D[d.type].press(PO.stOf(d), -1, -1, false, d.p), 300); }""", var)

async def main(lang):
    os.makedirs(os.path.join(HERE_IMG, lang), exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1500, 'height': 900})
        await pg.add_init_script(f"localStorage.clear(); localStorage.setItem('grafcetduo.lang','{lang}');")
        await pg.goto(APP); await pg.wait_for_timeout(400)
        # 1. l'écran : transfert de pièces + GRAFCET corrigé, partie opérative à gauche
        await pg.click('.tab[data-tab=po]')
        await pg.select_option('#poPreset', 'transfert'); await pg.click('#poLoadG'); await pg.wait_for_timeout(300)
        await pg.click('.tab[data-tab=grafcet]'); await pg.wait_for_timeout(400)
        await shot(pg, '01-ecran.jpg', [['#projbar .ptab3', 1, 'rr'], ['header #bNew', 2, 'l'], ['#langSel', 3, 'bl'], ['nav .tab[data-tab=map]', 4, 'tr'],
                                         ['#gUndo', 5, 'l'], ['.modes', 6, 'l'], ['#poPane', 7, 'c'], ['#tools', 8, 'c'], ['#panel', 9, 'ir']], lang)
        # 2. construire le GRAFCET
        await pg.evaluate("GD.sel = { type: 'step', id: GD.model.steps.find((s) => s.num === 2).id }; document.querySelector('.tab[data-tab=grafcet]').click()")
        await pg.wait_for_timeout(300)
        await shot(pg, '02-edition.jpg', [['#canvas [data-kind=step][data-id="' + await pg.evaluate("GD.sel.id") + '"]', 1, 'l'], ['#bAddAct', 2, 'l'], ['#bAddTr', 3, 'tr'], ['#bNext', 4, 'l'], ['#bOU', 5, 'l']], lang)
        # 3. simulation
        await pg.click('.mode[data-mode=sim]'); await pg.wait_for_timeout(200)
        await press(pg, 'dcy'); await pg.wait_for_timeout(2600)
        await pg.click('#mRun'); await pg.wait_for_timeout(200)
        await shot(pg, '03-simulation.jpg', [['#canvas', 1, 'c'], ['#panel .ios', 2, 'l'], ['#panel .ios', 3, 'l', 1], ['#mRun', 4, 'tl'], ['#poPane', 5, 'c']], lang)
        await pg.click('.mode[data-mode=edit]')
        # 4. partie opérative (perceuse)
        await pg.click('.tab[data-tab=po]')
        await pg.select_option('#poPreset', 'perceuse'); await pg.click('#poLoadG'); await pg.wait_for_timeout(300)
        await shot(pg, '04-partie-operative.jpg', [['#poPreset', 1, 'tl'], ['#poLoad', 2, 'tl'], ['#poExpSuj', 3, 'tl'], ['#poAdd', 4, 'tl'], ['#poSujet', 5, 'ir'],
                                                   ['#poSvg', 6, 'c'], ['#poGrafSvg', 7, 'c']], lang)
        # 5. hydraulique en simulation
        await pg.select_option('#poPreset', 'remplissage'); await pg.click('#poLoadG'); await pg.wait_for_timeout(300)
        await pg.evaluate("document.querySelector('#poSujet [data-sj=fold]') && document.querySelector('#poSujet [data-sj=fold]').click()")
        await pg.click('.mode[data-mode=sim]'); await pg.wait_for_timeout(200)
        await press(pg, 'm'); await pg.wait_for_timeout(3500)
        await shot(pg, '05-hydraulique.jpg', [], lang)
        await pg.evaluate("document.querySelector('#poSujet [data-sj=fold]') && document.querySelector('#poSujet [data-sj=fold]').click()")
        await pg.click('.mode[data-mode=edit]')
        # 6. affectation (porte coulissante)
        await pg.select_option('#poPreset', 'porte'); await pg.click('#poLoadG'); await pg.wait_for_timeout(300)
        await pg.click('.tab[data-tab=map]'); await pg.wait_for_timeout(300)
        await shot(pg, '06-affectation.jpg', [['#zModel', 1, 'r'], ['#vMap table.map td:nth-child(3)', 2, 'l'], ['#vMap table.map td:nth-child(4)', 3, 'l'],
                                              ['#vMap table.map td:nth-child(7)', 4, 'l'], ['#vMap table.map td:nth-child(8)', 5, 'l', 5]], lang)
        # 7. ladder en monitoring
        await pg.click('.mode[data-mode=sim]'); await pg.wait_for_timeout(200)
        await pg.evaluate("(() => { const d = GD.model.po.devices.find((x) => x.type === 'porte'); PO.D.porte.press(PO.stOf(d), 200, 300, true); })()")
        await pg.wait_for_timeout(2500)
        await pg.click('.tab[data-tab=ladder]'); await pg.wait_for_timeout(400)
        await shot(pg, '07-ladder.jpg', [['#vLad', 1, 'c']], lang)
        await pg.click('.mode[data-mode=edit]')
        # 8. schéma de raccordement dessiné par l'élève
        await pg.click('.tab[data-tab=rac]'); await pg.wait_for_timeout(200)
        await pg.evaluate("""(() => { const m = GD.model; m.schema = { items: [
            { id: 'p', s: 'plc', x: 260, y: 60 },
            { id: 'f', s: 'rt_puissance', x: 60, y: 300, r: 0, rep: 'F1' },
            { id: 'c', s: 'contact_f_9596', x: 200, y: 300, r: 90, rep: 'F1' },
            { id: 'k', s: 'bobine', x: 300, y: 330, r: 90, rep: 'KM1', v: 'KM1' },
            { id: 'b', s: 'bp_no', x: 420, y: 300, r: 90, rep: 'S1', v: 's1' } ], wires: [] }; })()""")
        await pg.click('.tab[data-tab=grafcet]'); await pg.click('.tab[data-tab=rac]'); await pg.wait_for_timeout(300)
        await pg.evaluate("Schema.fit && Schema.fit()"); await pg.wait_for_timeout(200)
        await pg.evaluate("GD.sel = { type: 'sch', id: 'k' }; document.querySelector('.tab[data-tab=rac]').click()"); await pg.wait_for_timeout(200)
        await shot(pg, '08-raccordement.jpg', [['#racWrap .schpal', 1, 'tr'], ['#racWrap .schhead', 2, 'b'], ['#schCorr', 3, 'l'], ['#panel', 4, 'ir']], lang)
        # 9. programme Arduino
        await pg.click('.tab[data-tab=prog]'); await pg.click('.ptab[data-p=ino]'); await pg.wait_for_timeout(300)
        await shot(pg, '09-programmes.jpg', [], lang)
        await b.close()

if __name__ == '__main__':
    for l in (sys.argv[1:] or ['fr']):
        asyncio.run(main(l)); print('captures', l)
