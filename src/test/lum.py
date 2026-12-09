import asyncio, os
from playwright.async_api import async_playwright
NEW = ['spot','neon1','neon2','dalle','ampoule','hublot','projecteur','lyre','radiateur','clim','four','thermostat','volet','store']
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 1600, 'height': 1000})
        await ctx.add_init_script("localStorage.setItem('grafcetduo.lang','fr');")
        pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await pg.goto('file://' + os.path.abspath('GRAFCET-DUO.html')); await pg.wait_for_timeout(400)
        await pg.click('.tab[data-tab=po]'); await pg.wait_for_timeout(300)
        for k in NEW:
            await pg.select_option('#poAdd', k); await pg.wait_for_timeout(60)
        print('appareils :', await pg.evaluate("PO.devices().map(d => d.type + ':' + Object.values(d.bind).filter(Boolean).join('/')).join(' ')"))
        await pg.screenshot(path='/tmp/lum0.png')
        # simulation : toutes les sorties forcées à 1 via un GRAFCET minimal
        outs = await pg.evaluate("[...new Set(PO.devices().flatMap(d => (PO.D[d.type].outs||[]).map(q => d.bind[q.k]).filter(Boolean)))]")
        acts = [o for o in outs if o not in ('KM2',)]  # pas de froid avec la clim, ni volet/store en double
        print('sorties :', outs)
        await pg.evaluate("""(acts) => { const m = GD.model; m.steps = [{ id: 's0', num: 0, x: 200, y: 80, actions: acts, initial: true }]; m.transitions = []; }""", acts)
        await pg.click('.mode[data-mode=sim]'); await pg.wait_for_timeout(300)
        await pg.select_option('#mSpeed', '5'); await pg.wait_for_timeout(4000)
        await pg.screenshot(path='/tmp/lum1.png')
        sts = await pg.evaluate("PO.devices().filter(d => ['four','thermostat','volet','store','radiateur'].includes(d.type)).map(d => d.type + ' ' + JSON.stringify(PO.stOf(d)) + ' ' + JSON.stringify(PO.senseOf(d))).join('\\n')")
        print(sts)
        print('\n'.join(errs) or "pas d'erreur JS"); await b.close()
asyncio.run(main())
