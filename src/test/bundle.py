import asyncio, os, zipfile, json, io
from playwright.async_api import async_playwright
HTML = os.environ.get('GD_HTML', os.path.abspath('GRAFCET-DUO.html'))
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = await b.new_context(accept_downloads=True, viewport={'width': 1500, 'height': 900})
        await ctx.add_init_script("localStorage.setItem('grafcetduo.lang','fr');")
        pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await pg.goto('file://' + HTML); await pg.wait_for_timeout(400)
        # partie opérative créée à la main : un bouton, un vérin, un voyant, un volet ; GRAFCET corrigé ; scénario
        await pg.click('.tab[data-tab=po]'); await pg.wait_for_timeout(300)
        for k in ['bp', 'verin_de', 'voyant', 'volet']:
            await pg.select_option('#poAdd', k); await pg.wait_for_timeout(60)
        await pg.evaluate("""() => { const m = GD.model; m.title = 'Mon système à volet';
          m.steps = [{ id: 's0', num: 0, x: 200, y: 80, actions: [], initial: true }, { id: 's1', num: 1, x: 200, y: 200, actions: ['KM2'] }];
          m.transitions = [{ id: 't1', num: 1, up: ['s0'], down: ['s1'], rec: 'dcy' }, { id: 't2', num: 2, up: ['s1'], down: ['s0'], rec: 'fb' }];
          m.po.sujet = 'Un appui sur Dcy ferme le volet.\\n• Descente jusqu\\'au fin de course bas.'; }""")
        await pg.evaluate('GD.changed ? GD.changed() : 0'); await pg.click('.tab[data-tab=grafcet]'); await pg.wait_for_timeout(200); await pg.click('.tab[data-tab=po]'); await pg.wait_for_timeout(300)
        async with pg.expect_download() as dl: await pg.click('#poExpAll')
        d = await dl.value; path = '/tmp/bundle.zip'; await d.save_as(path)
        print('fichier :', d.suggested_filename)
        z = zipfile.ZipFile(path); print('test CRC :', z.testzip()); print('\n'.join(f'  {i.filename} ({i.file_size} o)' for i in z.infolist()))
        g = json.loads(z.read([n for n in z.namelist() if n.endswith('.gdpo')][0]))
        print('gdpo :', g['gd'], len(g['devices']), 'appareils, graf :', bool(g['graf']), ', projet :', sorted(g['projet'].keys())[:12], ', net absent :', 'net' not in g['projet'].get('mapping', {}))
        el = json.loads(z.read([n for n in z.namelist() if 'sujet élève' in n][0])); print('sujet élève : étapes =', len(el['steps']), ', appareils =', len(el['po']['devices']))
        print('svg PO commence par :', z.read([n for n in z.namelist() if n.endswith('opérative.svg')][0])[:60])
        html = z.read([n for n in z.namelist() if n.endswith('.html')][0]).decode(); print('fiche : scénario', 'ferme le volet' in html, '| variables', 'KM2' in html and 'dcy' in html)
        open('/tmp/fiche.html', 'w').write(html)
        # « Exporter » (.gdpo) : l'état actuel même après modification d'un système de la liste
        async with pg.expect_download() as dl2: await pg.click('#poMyExp')
        g2 = json.loads(open(await (await dl2.value).path()).read()); print('export .gdpo : appareils', len(g2['devices']), ', titre', g2['title'])
        # réimport dans « Mes systèmes » puis « Système + GRAFCET corrigé »
        await pg.evaluate("() => { GD.model.steps = [{ id: 'p0', num: 0, x: 300, y: 80, initial: true, actions: [] }]; GD.model.transitions = []; }")
        async with pg.expect_file_chooser() as fc: await pg.click('#poMyImp')
        await (await fc.value).set_files('/tmp/' + 'x.gdpo') if False else None
        open('/tmp/x.gdpo', 'w').write(json.dumps(g))
        await (await fc.value).set_files('/tmp/x.gdpo'); await pg.wait_for_timeout(400)
        sel = await pg.evaluate("document.getElementById('poPreset').value"); print('choisi :', sel)
        await pg.click('#poLoadG') if await pg.query_selector('#poLoadG') else None
        btns = await pg.evaluate("[...document.querySelectorAll('button')].filter(b => /GRAFCET corrigé/.test(b.textContent)).map(b => b.id)"); print('boutons :', btns)
        await pg.click('#' + btns[0]); await pg.wait_for_timeout(400)
        print('après chargement : étapes', await pg.evaluate("GD.model.steps.length"), ', transitions', await pg.evaluate("GD.model.transitions.length"), ', titre', await pg.evaluate("GD.model.title"), ', appareils', await pg.evaluate("GD.model.po.devices.length"))
        print('\n'.join(errs) or "pas d'erreur JS"); await b.close()
asyncio.run(main())
