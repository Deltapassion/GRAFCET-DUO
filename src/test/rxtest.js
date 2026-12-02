// Banc d'essai RX03T : compile un GRAFCET, décode l'image, exécute les boucles dans un interpréteur
const fs = require('fs'), vm = require('vm'), path = require('path');
const D = path.join(__dirname, '..');
const ctx = { console, TextEncoder, TextDecoder, setTimeout, Raccord: { compOf: (mp, n) => ((mp.comps || {})[n] || 'bp') } };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(D + '/core.js', 'utf8').replace("if (typeof module !== 'undefined') module.exports = GC;", '') + ';this.GC=GC;', ctx);
vm.runInContext(fs.readFileSync(D + '/rt.js', 'utf8') + ';this.RT=RT;', ctx);
vm.runInContext(fs.readFileSync(D + '/rx.js', 'utf8') + ';this.RX=RX;', ctx);
const { GC, RX } = ctx;

// interpréteur : chaque boucle exécute ses commandes, les attentes bloquent, pas de 10 ms
function Machine(img) {
  const tasks = [];
  for (let t = 0; t < 16; t++) {
    const k = 1024 + t * 512, n = img[k + 1] | (img[k + 2] << 8), L = [];
    for (let i = 0; i < n; i++) L.push([img[k + 62 + 3 * i], img[k + 63 + 3 * i] | (img[k + 64 + 3 * i] << 8)]);
    tasks.push({ on: !!(img[k] & 10) && n > 0, L, pc: 0, until: 0, cnt: 0 });
  }
  const m = { X: new Array(8).fill(0), Y: new Array(7).fill(0), B: new Array(24).fill(0), cnt: 0, t: 0, tasks, log: [] };
  m.step = () => {
    tasks.forEach((tk, ti) => {
      if (!tk.on) return;
      for (let guard = 0; guard < 300; guard++) {
        if (tk.pc >= tk.L.length) tk.pc = 0; // fin de boucle : on reprend au début
        const [c, p] = tk.L[tk.pc];
        const adv = () => { tk.pc++; };
        if (c === 2) { if (m.X[p & 127] === (p & 128 ? 1 : 0)) adv(); else return; }
        else if (c === 3) { if (m.B[p & 127] === (p & 128 ? 1 : 0)) adv(); else return; }
        else if (c === 4) { if (!tk.until) tk.until = m.t + p * 100; if (m.t >= tk.until) { tk.until = 0; adv(); } else return; }
        else if (c === 16) { m.Y[p & 127] = p & 256 ? 1 - m.Y[p & 127] : p & 128 ? 1 : 0; adv(); }
        else if (c === 17) { m.B[p & 127] = p & 256 ? 1 - m.B[p & 127] : p & 128 ? 1 : 0; adv(); }
        else if (c === 32) {
          const line = p >> 8, n = p & 63;
          const ok = n === 63 ? true : (p & 128 ? m.X[n] : m.B[n]) === (p & 64 ? 1 : 0);
          if (ok) { const back = line <= tk.pc; tk.pc = line; if (back) return; } else adv();
        } else if (c === 50 || c === 66) {
          const r = []; for (let i = 0; i < 4; i++) { const v = (p >> (4 * i)) & 15; if (v !== 15) r.push(m.X[v & 7] === (v & 8 ? 1 : 0)); }
          if (c === 50 ? r.every(Boolean) : r.some(Boolean)) adv(); else return;
        } else if (c === 160) { const k = p; (k === 255 ? tasks : [tasks[k]]).forEach((x) => { x.pc = 0; x.until = 0; }); adv(); }
        else if (c === 196) { if (p === 0) { m.cnt = 0; adv(); } else if (p === 65535) { m.cnt++; adv(); } else if (m.cnt >= p) adv(); else return; }
        else throw new Error('commande ' + c);
      }
    });
    m.t += 10;
  };
  m.run = (ms) => { const end = m.t + ms; while (m.t < end) m.step(); };
  return m;
}

function load(model) { return GC.compile(model, model.mapping); }
module.exports = { GC, RX, Machine, load };

if (require.main === module) {
  const model = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
  const comp = load(model);
  const res = RX.compile(comp, model.mapping, model.title);
  console.log(RX.listing(res, comp));
  if (res.errors.length) process.exit(1);
  const img = RX.image(res, 'GD1.1.0');
  const mrx = RX.mrx(res, 'GD1.1.0');
  if (process.argv[3]) fs.writeFileSync(process.argv[3], Buffer.from(mrx));
  // scénario : arret (X07) = 0, bp (X06)
  const m = Machine(img);
  const trace = [];
  const snap = (lbl) => trace.push(lbl.padEnd(34) + ' Y01=' + m.Y[1] + ' Y02=' + m.Y[2]);
  const blink = (ms) => { let ch = 0, prev = m.Y[1]; const end = m.t + ms; while (m.t < end) { m.step(); if (m.Y[1] !== prev) { ch++; prev = m.Y[1]; } } return ch; };
  m.run(50); snap('mise sous tension');
  trace.push('  changements de Y01 en 6 s : ' + blink(6000) + ' (attendu ≈ 6)');
  m.X[7] = 1; m.run(50); snap('X07 = 1 (arrêt)');
  trace.push('  changements de Y01 en 3 s : ' + blink(3000) + ' (attendu 0)');
  m.X[6] = 1; m.run(50); snap('X06 = 1');
  m.X[6] = 0; m.run(50); snap('X06 = 0');
  m.X[7] = 0; m.run(50); snap('X07 = 0 (reprise)');
  trace.push('  changements de Y01 en 4 s : ' + blink(4000) + ' (attendu ≈ 4)');
  m.X[6] = 1; m.run(500); snap('X06 = 1 pendant le clignotement');
  m.X[6] = 0; m.run(50); snap('X06 = 0');
  console.log('\n--- Simulation ---\n' + trace.join('\n'));
}
