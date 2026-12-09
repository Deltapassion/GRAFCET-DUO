import asyncio, os
from playwright.async_api import async_playwright
HTML = os.environ.get('GD_HTML', os.path.abspath('GRAFCET-DUO.html'))
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 1500, 'height': 900})
        await ctx.add_init_script("localStorage.setItem('grafcetduo.lang','fr');")
        # version de bureau simulée : on note les appels au correcteur
        await ctx.add_init_script("window.SPELLS = []; window.gdDesktop = { version: 'x', platform: 'win32', onWs() {}, nets: async () => [], spell: async (l, on, ui) => { SPELLS.push([l, on, ui]); return { ok: !['ar','zh'].includes(l) || !on, langs: [l] }; } };")
        pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('file://' + HTML); await pg.wait_for_timeout(500)
        print('démarrage :', await pg.evaluate("JSON.stringify(SPELLS)"))
        await pg.click('.tab[data-tab=po]'); await pg.wait_for_timeout(200)
        await pg.select_option('#poAdd', 'bp'); await pg.wait_for_timeout(100)
        await pg.click('[data-sj=edit]'); await pg.wait_for_timeout(200)
        print('scénario :', await pg.evaluate("(() => { const t = document.getElementById('sujetTxt'); return [t.spellcheck, t.lang, document.activeElement === t]; })()"))
        print('choix :', await pg.evaluate("[...document.querySelectorAll('#spellSel option')].map(o => o.textContent).join(' | ')"))
        await pg.select_option('#spellSel', 'de'); await pg.wait_for_timeout(200)
        print('allemand :', await pg.evaluate("(() => { const t = document.getElementById('sujetTxt'); return [t.spellcheck, t.lang, localStorage.getItem('grafcetduo.spell'), JSON.stringify(SPELLS.slice(-1))]; })()"))
        await pg.select_option('#spellSel', 'ar'); await pg.wait_for_timeout(300)
        print('arabe :', await pg.evaluate("document.querySelector('.flash, #flash') ? document.querySelector('.flash, #flash').textContent : ''"))
        await pg.select_option('#spellSel', 'off'); await pg.wait_for_timeout(200)
        print('désactivé :', await pg.evaluate("[document.getElementById('sujetTxt').spellcheck, JSON.stringify(SPELLS.slice(-1))]"))
        await pg.select_option('#spellSel', ''); await pg.wait_for_timeout(200)
        await pg.click('[data-sj=ok]'); await pg.wait_for_timeout(100)
        # champ de code : jamais corrigé
        await pg.click('.tab[data-tab=grafcet]'); await pg.wait_for_timeout(200)
        await pg.evaluate("document.getElementById('pTitle') && document.getElementById('pTitle').focus()")
        print('titre :', await pg.evaluate("(() => { const t = document.getElementById('pTitle'); return t ? [t.spellcheck, t.lang] : null; })()"))
        # langue du logiciel → anglais : le correcteur suit
        await pg.select_option('#langSel', 'en')
        await pg.wait_for_timeout(300)
        print('interface en anglais :', await pg.evaluate("JSON.stringify(SPELLS.slice(-1))"))
        print('\n'.join(errs) or "pas d'erreur JS"); await b.close()
asyncio.run(main())
