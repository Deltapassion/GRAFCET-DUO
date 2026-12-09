import asyncio, os, sys
from playwright.async_api import async_playwright
HTML = os.path.abspath('GRAFCET-DUO.html')
MOCK = r"""
window.MB = { I: new Array(25).fill(0), Q: new Array(21).fill(0), M: new Array(65).fill(0), reqs: 0, refuse: false };
const pack = (arr, a, q, base) => { const n = Math.ceil(q / 8), b = new Array(n).fill(0); for (let i = 0; i < q; i++) if (arr[base + i]) b[i >> 3] |= 1 << (i & 7); return b; };
window.gdDesktop = { version: 'x', platform: 'win32', nets: async () => [], probe: async (ip) => ({ ip, none: true }), arp: async () => [], gw: async () => [], onWs() {},
  async mbOpen(ip, port) { if (ip !== '192.168.0.3') return { error: 'TIMEOUT' }; if (MB.refuse) return { error: 'ECONNREFUSED' }; return { id: 1 }; },
  async mbReq(id, unit, pdu) { MB.reqs++; await new Promise((r) => setTimeout(r, 5)); const fc = pdu[0], a = (pdu[1] << 8) | pdu[2], q = (pdu[3] << 8) | pdu[4];
    if (fc === 2 && a === 0) { const b = pack(MB.I, a, q, 1); return { pdu: [2, b.length, ...b] }; }
    if (fc === 1 && a === 8192) { const b = pack(MB.Q, a, q, 1); return { pdu: [1, b.length, ...b] }; }
    if (fc === 1 && a === 8256) { const b = pack(MB.M, a, q, 1); return { pdu: [1, b.length, ...b] }; }
    return { pdu: [fc | 0x80, 2] }; },
  async mbClose() { MB.closed = (MB.closed || 0) + 1; } };
// port série simulé : LOGO! 0BA6 (protocole PG) ou Zelio
window.SER = { kind: 'logo6', I: 0, Q: 0, M: 0, sl: [0, 0, 0, 0], opened: 0, closed: 0, log: [] };
function fakePort() {
  let ctrl = null, open = false;
  const send = (arr) => { if (ctrl) ctrl.enqueue(new Uint8Array(arr)); };
  const reply = (bytes) => {
    SER.log.push(bytes.map((x) => x.toString(16)).join(' '));
    if (SER.kind === 'logo6') {
      if (bytes[0] === 0x21) return send([0x06, 0x03, 0x21, 0x43]);
      if (bytes[0] === 0x55 && bytes[1] === 0x13 || bytes[0] === 0x06 && bytes.length === 1) {
        const d = new Array(74).fill(0); d[30] = SER.I & 255; d[31] = SER.I >> 8; d[34] = SER.Q & 255; d[36] = SER.M & 255; d[37] = (SER.M >> 8) & 255;
        setTimeout(() => send((bytes[0] === 0x55 ? [0x06] : []).concat([0x55, 0x11, 0x11, 74, 0], d, [0xaa])), 30); return;
      }
      return;
    }
    const t = String.fromCharCode(...bytes), m = /^:01030000FF(..)02/.exec(t); if (!m) return;
    const n = parseInt(m[1], 16) - 24, v = SER.sl[n] || 0, b = [1, 3, 2, v >> 8, v & 255]; let s = 0; b.forEach((x) => (s += x));
    const hx = (x) => x.toString(16).toUpperCase().padStart(2, '0');
    setTimeout(() => send([...(':' + b.map(hx).join('') + hx((-s) & 255) + '\r\n')].map((c) => c.charCodeAt(0))), 10);
  };
  return { getInfo: () => ({ usbVendorId: 0x403 }),
    async open(o) { if (open) throw new DOMException('already open', 'InvalidStateError'); open = true; SER.opened++; SER.opts = o;
      this.readable = new ReadableStream({ start(c) { ctrl = c; }, cancel() { ctrl = null; } });
      this.writable = new WritableStream({ write(chunk) { reply([...chunk]); } }); },
    async setSignals(s) { SER.sig = s; },
    async close() { open = false; SER.closed++; this.readable = null; this.writable = null; ctrl = null; } };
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
        await pg.goto('file://' + HTML); await pg.wait_for_timeout(400)
        async with pg.expect_file_chooser() as fc: await pg.click('#bOpen')
        await (await fc.value).set_files('essai4.grafcet'); await pg.wait_for_timeout(400)
        await pg.click('.mode[data-mode=live]'); await pg.wait_for_timeout(300)
        opts = await pg.evaluate("[...document.querySelectorAll('#mTarget option')].map(o=>o.value).join(',')"); print('cartes :', opts)
        await pg.select_option('#mTarget', 'logo8'); await pg.wait_for_timeout(300)
        print('modèle :', await pg.evaluate("GD.model.mapping.zelioModel"))
        al = await pg.evaluate("(() => { const a = GC.allocate(GD.comp, GD.model.mapping); return { in: a.in, out: a.out, step: a.step }; })()"); print('repères :', al)
        await pg.click('#mPlcConn'); await pg.wait_for_timeout(400); print('sans IP :', await pg.evaluate("GD.live.info"))
        await pg.fill('#mPlcIp', '192.168.0.9'); await pg.dispatch_event('#mPlcIp', 'change')
        await pg.click('#mPlcConn'); await pg.wait_for_timeout(600); print('mauvaise IP :', await pg.evaluate("GD.live.info"))
        await pg.fill('#mPlcIp', '192.168.0.3'); await pg.dispatch_event('#mPlcIp', 'change')
        # état : étape X0 (M de l'étape 0) active, E1 à 1
        m0 = int(al['step']['s0'][1:]); m2 = int(al['step']['s2'][1:])
        await pg.evaluate(f"MB.M[{m0}] = 1; MB.I[1] = 1;")
        await pg.click('#mPlcConn'); await pg.wait_for_timeout(900)
        print('connecté :', await pg.evaluate("GD.live.info"))
        print('X =', await pg.evaluate("[...GD.live.sim.X].join(',')"), '| E1 =', await pg.evaluate("GD.live.sim.inputs.E1"))
        await pg.evaluate(f"MB.M[{m0}] = 0; MB.M[{m2}] = 1; MB.Q[{int(al['out']['S2'][1:])}] = 1; MB.I[1] = 0;"); await pg.wait_for_timeout(600)
        print('X =', await pg.evaluate("[...GD.live.sim.X].join(',')"), '| S2 =', await pg.evaluate("GD.live.sim.vals.S2"), '| voyant :', await pg.evaluate("document.querySelector('#liveDot').textContent"))
        await pg.screenshot(path='/tmp/plc_logo8.png')
        # programme de l'automate non généré par GRAFCET DUO : aucune étape en M → étapes déduites des entrées
        await pg.evaluate("MB.M.fill(0)"); await pg.wait_for_timeout(500)
        print("local :", await pg.evaluate("GD.live.info"))
        await pg.click('#mPlcConn'); await pg.wait_for_timeout(300); print('arrêt :', await pg.evaluate("[GD.live.info, MB.closed, !!GD.live.plc]"))
        MB_reqs = await pg.evaluate("MB.reqs"); await pg.wait_for_timeout(500); print('plus de requêtes après arrêt :', MB_reqs == await pg.evaluate("MB.reqs"))
        # LOGO! 0BA6 par le câble
        await pg.select_option('#mTarget', 'logo6'); await pg.wait_for_timeout(200)
        await pg.evaluate(f"SER.I = 0b11; SER.M = 1 << ({m2} - 1); SER.Q = 1 << ({int(al['out']['S2'][1:])} - 1);")
        await pg.click('#mPlcConn'); await pg.wait_for_timeout(1500)
        print('0BA6 :', await pg.evaluate("[GD.live.info, JSON.stringify(SER.opts), JSON.stringify(SER.sig)]"))
        print('X =', await pg.evaluate("[...GD.live.sim.X].join(',')"), '| E1,E2 =', await pg.evaluate("[GD.live.sim.inputs.E1, GD.live.sim.inputs.E2]"), '| S2 =', await pg.evaluate("GD.live.sim.vals.S2"))
        print('échanges :', await pg.evaluate("SER.log.slice(0,4).join(' | ')"))
        await pg.click('#mPlcConn'); await pg.wait_for_timeout(500); print('arrêt :', await pg.evaluate("[GD.live.info, SER.closed, SER.log.slice(-1)[0]]"))
        # Zelio : mots SL Out
        await pg.select_option('#mTarget', 'zelio'); await pg.wait_for_timeout(200)
        print('modèle :', await pg.evaluate("GD.model.mapping.zelioModel"))
        al = await pg.evaluate("(() => { const a = GC.allocate(GD.comp, GD.model.mapping); return { in: a.in, out: a.out, step: a.step }; })()"); print('repères :', al)
        await pg.evaluate("SER.kind = 'zelio'; SER.sl = [0b0100, 0b0001, 1 << 2, 0];")
        await pg.click('#mPlcConn'); await pg.wait_for_timeout(1500)
        print('Zelio :', await pg.evaluate("[GD.live.info, JSON.stringify(SER.opts)]"))
        print('X =', await pg.evaluate("[...GD.live.sim.X].join(',')"), '| S3 =', await pg.evaluate("GD.live.sim.vals.S3"), '| E1 =', await pg.evaluate("GD.live.sim.inputs.E1"))
        await pg.screenshot(path='/tmp/plc_zelio.png')
        await pg.click('#mPlcConn'); await pg.wait_for_timeout(400)
        await pg.click('#mXfer'); await pg.wait_for_timeout(200); print('transfert :', await pg.evaluate("GD.live.info"))
        print('\n'.join(errs) or "pas d'erreur JS"); await b.close()
asyncio.run(main())
