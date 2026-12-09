import asyncio, os, sys
from playwright.async_api import async_playwright
HTML = sys.argv[1] if len(sys.argv) > 1 else os.path.abspath('GRAFCET-DUO.html')
MOCK = r"""
window.B = { force: false, I: new Array(16).fill(0), writes: [], H: 12345, n: 8 };
function fakePort() {
  let ctrl = null, timer = null;
  const P = { getInfo: () => ({ usbVendorId: 0x303a }),
    async open(o) { this.readable = new ReadableStream({ start(c) { ctrl = c; } }); this.writable = new WritableStream({ write(ch) { const t = new TextDecoder().decode(ch); B.writes.push(t.trim());
        t.split('\n').forEach((l) => { if (l === 'GDF1') B.force = true; if (l === 'GDF0') B.force = false; const m = /^GDE(\d+)=(\d)/.exec(l); if (m) B.I[+m[1]] = +m[2]; }); } });
      timer = setInterval(() => { if (ctrl) ctrl.enqueue(new TextEncoder().encode('G;X=10000000;I=' + B.I.slice(0, B.n).join('') + ';V=0000;C=;E=1;T=;F=' + (B.force ? 1 : 0) + ';H=' + B.H + '\n')); }, 100); },
    async close() { clearInterval(timer); ctrl = null; this.readable = null; this.writable = null; },
    async setSignals() {} };
  return P;
}
const FP = fakePort();
Object.defineProperty(navigator, 'serial', { value: { requestPort: async () => FP, getPorts: async () => [FP], addEventListener() {} } });
"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 1500, 'height': 900})
        await ctx.add_init_script("localStorage.setItem('grafcetduo.lang','fr');" + MOCK)
        pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await pg.goto('file://' + HTML); await pg.wait_for_timeout(500)
        await pg.click('.tab[data-tab=po]'); await pg.wait_for_timeout(200)
        async def load(k):
            await pg.select_option('#poPreset', k); await pg.wait_for_timeout(50)
            btn = await pg.evaluate("[...document.querySelectorAll('button')].filter(b => /GRAFCET corrigé/.test(b.textContent)).map(b => b.id)[0]")
            await pg.click('#' + btn); await pg.wait_for_timeout(300)
        await load('perceuse')
        await pg.click('.mode[data-mode=live]'); await pg.wait_for_timeout(300)
        await pg.select_option('#mTarget', 'esp8'); await pg.wait_for_timeout(200)
        await pg.evaluate("B.H = GD.live.hash || 0")
        await pg.click('#mConn'); await pg.wait_for_timeout(700)
        hsh = await pg.evaluate("GD.live.hash"); await pg.evaluate(f"B.H = {hsh or 0}")
        await pg.wait_for_timeout(400)
        print('connecté :', await pg.evaluate("[!!GD.live.port, GD.live.info]"))
        fr = await pg.query_selector('input[name=inMode][value=force], #mForce1, [data-force="1"]')
        await pg.evaluate("(() => { const r = [...document.querySelectorAll('input[type=radio]')].find(x => /virtuelles/.test(x.parentElement.textContent)); r.click(); })()")
        await pg.wait_for_timeout(1500)
        print('forçage perceuse :', await pg.evaluate("[GD.live.force, B.force, B.writes.slice(-3).join('|'), GD.live.info]"))
        # autre système pendant la supervision
        await pg.click('.tab[data-tab=po]'); await pg.wait_for_timeout(200)
        await load('degraissage'); await pg.wait_for_timeout(2500)
        print('après changement :', await pg.evaluate("[GD.live.force, B.force, !!GD.live.port, B.writes.slice(-3).join('|'), GD.live.info]"))
        # clic sur un bouton de la partie opérative
        await pg.evaluate("(() => { const r = [...document.querySelectorAll('input[type=radio]')].find(x => /virtuelles/.test(x.parentElement.textContent)); if (r && !r.checked) r.click(); })()")
        await pg.wait_for_timeout(1500)
        print('re-forçage :', await pg.evaluate("[B.I.slice(0,7).join(''), GD.comp.inputs.join(','), JSON.stringify(PO.senses()), B.writes.filter(w => /GDE5/.test(w)).slice(0,3).join('|')]"))
        print('\n'.join(errs) or "pas d'erreur JS"); await b.close()
asyncio.run(main())
