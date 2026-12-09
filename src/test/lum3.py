import asyncio, os
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 1600, 'height': 1100})
        await ctx.add_init_script("localStorage.setItem('grafcetduo.lang','fr');")
        pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await pg.goto('file://' + os.path.abspath('GRAFCET-DUO.html')); await pg.wait_for_timeout(400)
        await pg.click('.tab[data-tab=po]'); await pg.wait_for_timeout(300)
        for k in ['tremie','tremie','malaxeur','camion','cuvechauf','camion','boucle','voiture','personne','digicode']:
            await pg.select_option('#poAdd', k); await pg.wait_for_timeout(50)
        # disposition : 2 trémies au-dessus du malaxeur, camion benne sous le malaxeur ; cuve au-dessus d'un camion citerne ; voiture sur la boucle
        await pg.evaluate("""() => { const D = PO.devices(), by = (t, i) => D.filter(d => d.type === t)[i || 0];
          Object.assign(by('tremie', 0), { x: 40, y: 30 }); Object.assign(by('tremie', 1), { x: 120, y: 30 }); by('tremie', 1).p.mat = 'ciment';
          Object.assign(by('malaxeur'), { x: 40, y: 230 }); Object.assign(by('camion', 0), { x: 0, y: 520 });
          Object.assign(by('cuvechauf'), { x: 420, y: 30 }); Object.assign(by('camion', 1), { x: 400, y: 330 }); by('camion', 1).p.type = 'citerne';
          Object.assign(by('boucle'), { x: 420, y: 640 }); Object.assign(by('voiture'), { x: 440, y: 530 });
          Object.assign(by('personne'), { x: 800, y: 40 }); Object.assign(by('digicode'), { x: 900, y: 40 });
          by('cuvechauf').p.l0 = 0.8; by('cuvechauf').p.v = 20;
          const m = GD.model; m.steps = [{ id: 's0', num: 0, x: 200, y: 80, actions: ['EV1', 'EV2', 'KM1 si 1s/X0', 'KM2', 'EV4 si 6s/X0', 'EV3 si 3s/X0'], initial: true }]; m.transitions = []; }""")
        print(await pg.evaluate("PO.devices().map(d => d.type + ':' + JSON.stringify(d.bind)).join('\\n')"))
        await pg.click('.mode[data-mode=sim]'); await pg.wait_for_timeout(300)
        await pg.select_option('#mSpeed', '5'); await pg.wait_for_timeout(200)
        # arrivées : les deux camions, la voiture, la personne
        for t in ['camion', 'voiture', 'personne']:
            ids = await pg.evaluate(f"PO.devices().filter(d => d.type === '{t}').map(d => d.id)")
            for i in ids:
                r = await pg.evaluate(f"(() => {{ const r = document.querySelector('#poSvg [data-dev=\"{i}\"]').getBoundingClientRect(); return {{x: r.x + r.width/2, y: r.y + r.height/2}}; }})()")
                await pg.mouse.click(r['x'], r['y']); await pg.wait_for_timeout(80)
        # digicode : 1 2 3 4
        dg = await pg.evaluate("(() => { const d = PO.devices().find(x => x.type === 'digicode'); const r = document.querySelector('#poSvg [data-dev=\"' + d.id + '\"]').getBoundingClientRect(); return {x: r.x, y: r.y, w: r.width}; })()")
        sc = dg['w'] / 130
        for key in [0, 1, 2, 3]:
            c, rr = key % 3, key // 3
            await pg.mouse.click(dg['x'] + (13 + c * 36 + 16) * sc, dg['y'] + (56 + rr * 32 + 14) * sc); await pg.wait_for_timeout(60)
        await pg.wait_for_timeout(150)
        print('digicode :', await pg.evaluate("(() => { const d = PO.devices().find(x => x.type === 'digicode'); return JSON.stringify(PO.senseOf(d)); })()"))
        await pg.wait_for_timeout(5000)
        await pg.screenshot(path='/tmp/lum3.png')
        print(await pg.evaluate("PO.devices().filter(d => ['malaxeur','camion','cuvechauf','boucle','tremie'].includes(d.type)).map(d => { const s = PO.stOf(d); return d.type + ' lv=' + (s.lv||0).toFixed(2) + ' load=' + (s.load||0).toFixed(2) + ' T=' + (s.T||0).toFixed(0) + ' warn=' + (s.warn||'') + ' ' + JSON.stringify(PO.senseOf(d)); }).join('\\n')"))
        print('\n'.join(errs) or "pas d'erreur JS"); await b.close()
asyncio.run(main())
