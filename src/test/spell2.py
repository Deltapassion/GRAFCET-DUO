import asyncio, os
from playwright.async_api import async_playwright
HTML = os.environ.get('GD_HTML', os.path.abspath('GRAFCET-DUO.html'))
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 1500, 'height': 900})
        await ctx.add_init_script("localStorage.setItem('grafcetduo.lang','fr');")
        await ctx.add_init_script("window.SPELLS = []; let n = 0; window.gdDesktop = { version: 'x', platform: 'win32', onWs() {}, nets: async () => [], spell: async (l, on, ui) => { SPELLS.push([l, on]); n++; return { ok: true, langs: [l], state: [n > 2 ? 'ok' : 'attente'] }; } };")
        pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('file://' + HTML); await pg.wait_for_timeout(500)
        await pg.click('.tab[data-tab=po]'); await pg.wait_for_timeout(200)
        await pg.select_option('#poAdd', 'texte'); await pg.wait_for_timeout(300)
        print('zone texte :', await pg.evaluate("(() => { const t = document.activeElement; return [t.tagName, t.className, t.dataset.k, t.spellcheck, t.lang]; })()"))
        await pg.click('[data-sj=edit]'); await pg.wait_for_timeout(2500)
        print('scénario :', await pg.evaluate("(() => { const t = document.activeElement; return [t.id, t.spellcheck, t.lang, (document.getElementById('spellSt') || {}).textContent, SPELLS.length]; })()"))
        print('\n'.join(errs) or "pas d'erreur JS"); await b.close()
asyncio.run(main())
