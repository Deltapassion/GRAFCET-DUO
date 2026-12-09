import asyncio, os
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 1500, 'height': 900})
        await ctx.add_init_script("localStorage.setItem('grafcetduo.lang','fr');")
        pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await pg.goto('file://' + os.path.abspath('GRAFCET-DUO.html')); await pg.wait_for_timeout(400)
        async with pg.expect_file_chooser() as fc: await pg.click('#bOpen')
        await (await fc.value).set_files('essai4.grafcet'); await pg.wait_for_timeout(400)
        # sélectionner la transition t3 (réceptivité E3, sous X2)
        await pg.evaluate("GD.select ? GD.select({kind:'t', id:'t3'}) : 0")
        has = await pg.evaluate("typeof GD.select")
        if has != 'function':
            el = await pg.evaluate("(() => { const e = document.querySelector('[data-id=\"t3\"]'); if (!e) return null; const r = e.getBoundingClientRect(); return {x: r.x + r.width/2, y: r.y + r.height/2}; })()")
            await pg.mouse.click(el['x'], el['y'])
        await pg.wait_for_timeout(300)
        print('guide :', await pg.evaluate("!!document.querySelector('.tguide')"))
        await pg.click('.tguide summary'); await pg.fill('#tmD', '3'); await pg.click('#tmIns'); await pg.wait_for_timeout(300)
        print('réceptivité :', await pg.evaluate("GD.model.transitions.find(t => t.id === 't3').rec"))
        print(await pg.evaluate("document.querySelector('.tguide').innerText"))
        await pg.screenshot(path='/tmp/tmr.png')
        # wagonnet déchargement à gauche
        await pg.click('.tab[data-tab=po]'); await pg.wait_for_timeout(300)
        await pg.select_option('#poPreset', 'tremies'); await pg.click('#poLoad'); await pg.wait_for_timeout(400)
        await pg.evaluate("(() => { const d = PO.devices().find(x => x.type === 'wagonnet'); d.p.cote = 'gauche'; const st = PO.stOf(d); st.tilt = 1; st.load = 0.8; st.x = 1; })()")
        await pg.wait_for_timeout(300)
        await pg.screenshot(path='/tmp/wag_g.png')
        print('\n'.join(errs) or "pas d'erreur JS"); await b.close()
asyncio.run(main())
