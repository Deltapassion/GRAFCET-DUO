/* =====================================================================
   GRAFCET DUO — programmation par blocs (style Scratch) et en Python
   pour ESP32, ESP32-S3, module 8E/8R et Raspberry Pi Pico (MicroPython).
   Blocs : Blockly (Google, Apache-2.0). Éditeur Python : CodeMirror (MIT).
   Simulation du Python dans le logiciel : Skulpt (MIT).
   Jacques Branas, avec Claude.ai — GPL v3
   ===================================================================== */
var BLK = (function () {
  'use strict';
  let api = null;
  const $ = (s, r) => (r || document).querySelector(s);
  const L = (s) => (typeof I18N !== 'undefined' ? I18N.tr(s) : s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const C = { prog: '#E6A700', ctrl: '#F59E0B', io: '#2F80ED', tmp: '#8B5CF6', cpt: '#C026D3', op: '#16A34A', txt: '#0D9488', disp: '#0EA5E9', var: '#EA580C' };
  // Arduino Uno / Nano : programmé en C/C++ seulement (pas de MicroPython)
  const BOARDS = BLKPY.BOARDS.concat(['uno']);
  const BNAME = { esp32: 'ESP32 DevKit (WROOM-32)', esp32s3: 'ESP32-S3 DevKitC-1', esp8: 'Automate ESP32-S3 8E/8R', pico: 'Raspberry Pi Pico', uno: 'Arduino Uno / Nano' };
  const UNO_DISP = { sda: 18, scl: 19, clk: 16, dio: 17 }; // I2C fixe A4 / A5, TM1637 sur A2 / A3
  const NT = 8, NC = 8; // tempos T1..T8, compteurs C1..C8
  // images de Blockly (zoom, corbeille, flèches) intégrées : le logiciel fonctionne sans Internet
  const MEDIA = {"sprites.svg": "data:image/svg+xml;base64,PD94bWwgdmVyc2lvbj0iMS4wIiBlbmNvZGluZz0idXRmLTgiIHN0YW5kYWxvbmU9Im5vIj8+CjxzdmcgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIiB2ZXJzaW9uPSIxLjEiIHdpZHRoPSI5NnB4IiBoZWlnaHQ9IjEyNHB4Ij4KICA8c3R5bGUgdHlwZT0idGV4dC9jc3MiPgojYmFja2dyb3VuZCB7CiAgZmlsbDogbm9uZTsKfQouYXJyb3dzIHsKICBmaWxsOiAjMDAwOwogIHN0cm9rZTogbm9uZTsKfQouc2VsZWN0ZWQ+LmFycm93cyB7CiAgZmlsbDogI2ZmZjsKfQouY2hlY2ttYXJrIHsKICBmaWxsOiAjMDAwOwogIGZvbnQtZmFtaWx5OiBzYW5zLXNlcmlmOwogIGZvbnQtc2l6ZTogMTBwdDsKICB0ZXh0LWFuY2hvcjogbWlkZGxlOwp9Ci50cmFzaCB7CiAgZmlsbDogIzg4ODsKfQouem9vbSB7CiAgZmlsbDogbm9uZTsKICBzdHJva2U6ICM4ODg7CiAgc3Ryb2tlLXdpZHRoOiAyOwogIHN0cm9rZS1saW5lY2FwOiByb3VuZDsKfQouem9vbT4uY2VudGVyIHsKICBmaWxsOiAjODg4OwogIHN0cm9rZS13aWR0aDogMDsKfQogIDwvc3R5bGU+CiAgPHJlY3QgaWQ9ImJhY2tncm91bmQiIHdpZHRoPSI5NiIgaGVpZ2h0PSIxMjQiIHg9IjAiIHk9IjAiIC8+CgogIDxnPgogICAgPHBhdGggY2xhc3M9ImFycm93cyIgZD0iTSAxMywxLjUgMTMsMTQuNSAxLjc0LDggeiIgLz4KICAgIDxwYXRoIGNsYXNzPSJhcnJvd3MiIGQ9Ik0gMTcuNSwzIDMwLjUsMyAyNCwxNC4yNiB6IiAvPgogICAgPHBhdGggY2xhc3M9ImFycm93cyIgZD0iTSAzNSwxLjUgMzUsMTQuNSA0Ni4yNiw4IHoiIC8+CiAgPC9nPgogIDxnIGNsYXNzPSJzZWxlY3RlZCIgdHJhbnNmb3JtPSJ0cmFuc2xhdGUoMCwgMTYpIj4KICAgIDxwYXRoIGNsYXNzPSJhcnJvd3MiIGQ9Ik0gMTMsMS41IDEzLDE0LjUgMS43NCw4IHoiIC8+CiAgICA8cGF0aCBjbGFzcz0iYXJyb3dzIiBkPSJNIDE3LjUsMyAzMC41LDMgMjQsMTQuMjYgeiIgLz4KICAgIDxwYXRoIGNsYXNzPSJhcnJvd3MiIGQ9Ik0gMzUsMS41IDM1LDE0LjUgNDYuMjYsOCB6IiAvPgogIDwvZz4KCiAgPHRleHQgY2xhc3M9ImNoZWNrbWFyayIgeD0iNTUuNSIgeT0iMjgiPiYjMTAwMDM7PC90ZXh0PgoKICA8ZyBjbGFzcz0idHJhc2giPgogICAgPHBhdGggZD0iTSAyLDQxIHYgNiBoIDQyIHYgLTYgaCAtMTAuNSBsIC0zLC0zIGggLTE1IGwgLTMsMyB6IiAvPgogICAgPHJlY3Qgd2lkdGg9IjM2IiBoZWlnaHQ9IjIwIiB4PSI1IiB5PSI1MCIgLz4KICAgIDxyZWN0IHdpZHRoPSIzNiIgaGVpZ2h0PSI0MiIgeD0iNSIgeT0iNTAiIHJ4PSI0IiByeT0iNCIgLz4KICA8L2c+CgogIDxnIGNsYXNzPSJ6b29tIj4KICAgIDxjaXJjbGUgcj0iMTEuNSIgY3g9IjE2IiBjeT0iMTA4IiAvPgogICAgPGNpcmNsZSByPSI0LjMiIGN4PSIxNiIgY3k9IjEwOCIgY2xhc3M9ImNlbnRlciIgLz4KICAgIDxwYXRoIGQ9Im0gMjgsMTA4IGgzIiAvPgogICAgPHBhdGggZD0ibSAxLDEwOCBoMyIgLz4KICAgIDxwYXRoIGQ9Im0gMTYsMTIwIHYzIiAvPgogICAgPHBhdGggZD0ibSAxNiw5MyB2MyIgLz4KICA8L2c+CgogIDxnIGNsYXNzPSJ6b29tIj4KICAgIDxjaXJjbGUgcj0iMTUiIGN4PSI0OCIgY3k9IjEwOCIgLz4KICAgIDxwYXRoIGQ9Im0gNDgsMTAxLjYgdjEyLjgiIC8+CiAgICA8cGF0aCBkPSJtIDQxLjYsMTA4IGgxMi44IiAvPgogIDwvZz4KCiAgPGcgY2xhc3M9Inpvb20iPgogICAgPGNpcmNsZSByPSIxNSIgY3g9IjgwIiBjeT0iMTA4IiAvPgogICAgPHBhdGggZD0ibSA3My42LDEwOCBoMTIuOCIgLz4KICA8L2c+Cjwvc3ZnPgo=", "dropdown-arrow.svg": "data:image/svg+xml;base64,PHN2ZyBpZD0iTGF5ZXJfMSIgZGF0YS1uYW1lPSJMYXllciAxIiB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxMi43MSIgaGVpZ2h0PSI4Ljc5IiB2aWV3Qm94PSIwIDAgMTIuNzEgOC43OSI+PHRpdGxlPmRyb3Bkb3duLWFycm93PC90aXRsZT48ZyBvcGFjaXR5PSIwLjEiPjxwYXRoIGQ9Ik0xMi43MSwyLjQ0QTIuNDEsMi40MSwwLDAsMSwxMiw0LjE2TDguMDgsOC4wOGEyLjQ1LDIuNDUsMCwwLDEtMy40NSwwTDAuNzIsNC4xNkEyLjQyLDIuNDIsMCwwLDEsMCwyLjQ0LDIuNDgsMi40OCwwLDAsMSwuNzEuNzFDMSwwLjQ3LDEuNDMsMCw2LjM2LDBTMTEuNzUsMC40NiwxMiwuNzFBMi40NCwyLjQ0LDAsMCwxLDEyLjcxLDIuNDRaIiBmaWxsPSIjMjMxZjIwIi8+PC9nPjxwYXRoIGQ9Ik02LjM2LDcuNzlhMS40MywxLjQzLDAsMCwxLTEtLjQyTDEuNDIsMy40NWExLjQ0LDEuNDQsMCwwLDEsMC0yYzAuNTYtLjU2LDkuMzEtMC41Niw5Ljg3LDBhMS40NCwxLjQ0LDAsMCwxLDAsMkw3LjM3LDcuMzdBMS40MywxLjQzLDAsMCwxLDYuMzYsNy43OVoiIGZpbGw9IiNmZmYiLz48L3N2Zz4=", "delete-icon.svg": "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIGhlaWdodD0iMjQiIHZpZXdCb3g9IjAgLTk2MCA5NjAgOTYwIiB3aWR0aD0iMjQiIGZpbGw9IiMwNDFFNDkiPjxwYXRoIGQ9Ik0yODAtMTIwcS0zMyAwLTU2LjUtMjMuNVQyMDAtMjAwdi01MjBoLTQwdi04MGgyMDB2LTQwaDI0MHY0MGgyMDB2ODBoLTQwdjUyMHEwIDMzLTIzLjUgNTYuNVQ2ODAtMTIwSDI4MFptNDAwLTYwMEgyODB2NTIwaDQwMHYtNTIwWk0zNjAtMjgwaDgwdi0zNjBoLTgwdjM2MFptMTYwIDBoODB2LTM2MGgtODB2MzYwWk0yODAtNzIwdjUyMC01MjBaIi8+PC9zdmc+", "foldout-icon.svg": "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIGhlaWdodD0iMjQiIHZpZXdCb3g9IjAgLTk2MCA5NjAgOTYwIiB3aWR0aD0iMjQiIGZpbGw9IiMwNDFFNDkiPjxwYXRoIGQ9Ik00ODAtMzYwIDI4MC01NjBoNDAwTDQ4MC0zNjBaIi8+PC9zdmc+", "resize-handle.svg": "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIGhlaWdodD0iOCIgdmlld0JveD0iMCAwIDggOCIgd2lkdGg9IjgiIGZpbGw9IiMwNDFFNDkiIHN0cm9rZT0iIzAwMCI+CjxnPjxsaW5lIHgxPSIyLjY3IiB5MT0iNyIgeDI9IjciIHkyPSIyLjY3Ij48L2xpbmU+PGxpbmUgeDE9IjUuMzMiIHkxPSI3IiB4Mj0iNyIgeTI9IjUuMzMiPjwvbGluZT48L2c+Cjwvc3ZnPgo=", "handopen.cur": "data:image/x-icon;base64,AAACAAEAEBACAAgABQCwAAAAFgAAACgAAAAQAAAAIAAAAAEAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA////AAPwAAAD8AAAB/AAAA/4AAAf+AAAH/wAAD/8AAB3/AAAZ/4AAAf2AAANtgAADbIAABmwAAAZsAAAAYAAAAAAAAD4BwAA+AcAAPAHAADgAwAAwAMAAMABAACAAQAAAAEAAAAAAACQAAAA4AAAAOAAAADABQAAwAcAAOQPAAD+fwAA", "handclosed.cur": "data:image/x-icon;base64,AAACAAEAICACAAcAAwAwAQAAFgAAACgAAAAgAAAAQAAAAAEAAQAAAAAAgAAAAAAAAAAAAAAAAgAAAAAAAAAAAAAA////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH4AAAB+AAAA/gAAAf8AAAP/AAAD/4AAA/+AAAD/gAAA/4AAAf6AAAG2AAAAAAAAAAAAAA//////////////////////////////////////////////////////////////////////////////////////////////////////AP///wD///4A///8AH//+AB///gAP//4AD///AA///4AP//8AD///AB///5J////////8=", "handdelete.cur": "data:image/x-icon;base64,AAACAAEAICAQAAcAAwDoAgAAFgAAACgAAAAgAAAAQAAAAAEABAAAAAAAAAIAAAAAAAAAAAAAEAAAAAAAAAAAAAAAgICAAP///wAAAP8AQED/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABEAABEAAAAAAAAAAAAAAAAQ0AENAAAAAAAAAAAAAAAAAQ0Q0AAAAAAAAAAAAAAAiIiQzQAAAAAAAAAAAAAAAIiIkM0AAAAAAAAAAAAAAAiIiQ0Q0AAAAAAAAAAAAACIiJDQhQ0AAAAAAAAAAAAIiIiRCIARAAAAAAAAAAAACIiIiIiIAAAAAAAAAAAAAAiIiIiIiAAAAAAAAAAAAAAACIiIiIgAAAAAAAAAAAAAAAiIiIiIAAAAAAAAAAAAAACIiIiICAAAAAAAAAAAAAAAiAiAiAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD//////////////////////////////////////////////////////////////////////////////////////zz///8Y////gf//8AP///AD///gAf//wAD//4AE//+AA///gAP//8AD///gA///wAP//8AH///kn////////w==", "1x1.gif": "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAkAAAEALAAAAAABAAEAAAICTAEAOw=="};

  // ------------------------------------------------------------------ données du projet
  function B() {
    const m = api.App.model;
    if (!m.blk) m.blk = {};
    const b = m.blk;
    if (!b.mode) b.mode = 'blocs';
    if (b.py == null) b.py = BLKPY.START;
    if (b.cpp == null) b.cpp = CPP_START;
    const mt = m.mapping && m.mapping.target === 'arduino' ? 'uno' : m.mapping && m.mapping.target;
    if (!BOARDS.includes(b.target)) b.target = BOARDS.includes(mt) ? mt : 'esp32';
    // même carte que l'onglet « Transfert / supervision » : un changement de carte d'un côté vaut pour l'autre
    if (BOARDS.includes(mt) && b.tSync !== mt) { b.target = mt; b.tSync = mt; }
    if (!b.io) b.io = { in: {}, out: {} };
    // broches des afficheurs : réglage commun aux blocs et aux actions d'affichage du GRAFCET
    m.mapping = m.mapping || {};
    if (!m.mapping.disp) m.mapping.disp = b.disp || {};
    b.disp = m.mapping.disp;
    return b;
  }
  const target = () => B().target;
  const D = () => (target() === 'uno' ? CPP.UNO : PY.DEF[target()]);
  const disp = () => Object.assign({}, target() === 'uno' ? UNO_DISP : BLKPY.DISP[target()] || {}, B().disp[target()] || {});
  const unoPin = (v) => (v >= 14 ? 'A' + (v - 14) : 'D' + v);
  const pinLabel = (kind, i) => {
    const t = target(), v = D()[kind === 'in' ? 'IN' : 'OUT'][i];
    return t === 'esp8' ? v : t === 'uno' ? unoPin(v) : (t === 'pico' ? 'GP' : 'GPIO') + v;
  };
  const isC = () => B().mode === 'cpp';
  // le programme part en C/C++ (fichier pour l'IDE Arduino) : éditeur C/C++, ou blocs pour l'Arduino Uno
  // (ESP32, ESP32-S3, automate 8E/8R, Pico : le C/C++ est traduit en MicroPython et transféré directement, comme le Python)
  const cppOut = () => target() === 'uno' && B().mode !== 'python';
  const ioName = (kind, i) => (B().io[kind] && B().io[kind][i + 1]) || '';
  function ioOpts(kind) {
    return () => {
      const n = D()[kind === 'in' ? 'IN' : 'OUT'].length, P = kind === 'in' ? 'E' : 'S', o = [];
      for (let i = 0; i < n; i++) { const nm = ioName(kind, i); o.push([P + (i + 1) + (nm ? ' ' + nm : ''), String(i + 1)]); }
      return o;
    };
  }
  const list = (p, n) => Array.from({ length: n }, (_, i) => [p + (i + 1), p + (i + 1)]);

  // ------------------------------------------------------------------ définition des blocs
  // msg : texte avec %1, %2… ; args : { t: 'dd' | 'num' | 'txt' | 'in' | 'st' | 'var', name, … } ; out : type de valeur produite
  const SPEC = {};
  function def(type, o) { SPEC[type] = o; }
  function defineAll() {
    SPEC_LIST();
    Object.keys(SPEC).forEach((type) => {
      const o = SPEC[type];
      Blockly.Blocks[type] = {
        init() {
          const parts = L(o.msg).split(/(%\d)/);
          let pend = [];
          const flush = (input) => { pend.forEach((f) => (typeof f === 'string' ? (f.trim() && input.appendField(f.trim())) : input.appendField(f.f, f.name))); pend = []; };
          parts.forEach((p) => {
            const m = p.match(/^%(\d)$/);
            if (!m) { if (p.trim()) pend.push(p); return; }
            const a = o.args[+m[1] - 1];
            if (a.t === 'dd') pend.push({ f: new Blockly.FieldDropdown(typeof a.opts === 'function' ? a.opts : a.opts.map((x) => [L(x[0]), x[1]])), name: a.name });
            else if (a.t === 'num') pend.push({ f: new Blockly.FieldNumber(a.val == null ? 0 : a.val, a.min, a.max, a.prec), name: a.name });
            else if (a.t === 'txt') pend.push({ f: new Blockly.FieldTextInput(a.val == null ? '' : a.val), name: a.name });
            else if (a.t === 'var') pend.push({ f: new Blockly.FieldVariable(a.val || 'x'), name: a.name });
            else if (a.t === 'in') { const inp = this.appendValueInput(a.name); flush(inp); }
            else if (a.t === 'st') { const inp = this.appendStatementInput(a.name); flush(inp); }
          });
          if (pend.length) flush(this.appendDummyInput());
          if (o.hat) { this.setNextStatement(true); this.hat = 'cap'; }
          else if (o.out !== undefined) this.setOutput(true, null);
          else { this.setPreviousStatement(true); this.setNextStatement(true); }
          this.setInputsInline(!!o.inline);
          this.setColour(o.c);
          if (o.tip) this.setTooltip(L(o.tip));
        },
      };
    });
  }
  // types attendus : 'B' condition (vrai / faux), 'N' nombre, '*' n'importe quelle valeur
  function SPEC_LIST() {
    const io = (k) => ({ t: 'dd', name: 'N', opts: ioOpts(k) });
    def('gd_start', { msg: 'quand le programme démarre', args: [], hat: true, c: C.prog, tip: 'Les blocs accrochés dessous s\'exécutent dans l\'ordre, de haut en bas.' });
    def('gd_toujours', { msg: 'répéter indéfiniment %1', args: [{ t: 'st', name: 'DO' }], c: C.ctrl, tip: 'Les blocs à l\'intérieur se répètent sans fin, comme le cycle d\'un automate.' });
    def('gd_repeter', { msg: 'répéter %1 fois %2', args: [{ t: 'in', name: 'N', ty: 'N' }, { t: 'st', name: 'DO' }], c: C.ctrl, inline: true });
    def('gd_tantque', { msg: 'répéter tant que %1 %2', args: [{ t: 'in', name: 'C', ty: 'B' }, { t: 'st', name: 'DO' }], c: C.ctrl, inline: true });
    def('gd_jusqua', { msg: 'répéter jusqu\'à %1 %2', args: [{ t: 'in', name: 'C', ty: 'B' }, { t: 'st', name: 'DO' }], c: C.ctrl, inline: true });
    def('gd_si', { msg: 'si %1 alors %2', args: [{ t: 'in', name: 'C', ty: 'B' }, { t: 'st', name: 'DO' }], c: C.ctrl, inline: true });
    def('gd_sisinon', { msg: 'si %1 alors %2 sinon %3', args: [{ t: 'in', name: 'C', ty: 'B' }, { t: 'st', name: 'DO' }, { t: 'st', name: 'ELSE' }], c: C.ctrl, inline: true });
    def('gd_attendre', { msg: 'attendre %1 secondes', args: [{ t: 'in', name: 'S', ty: 'N' }], c: C.ctrl, inline: true });
    def('gd_attendre_que', { msg: 'attendre jusqu\'à ce que %1', args: [{ t: 'in', name: 'C', ty: 'B' }], c: C.ctrl, inline: true });
    def('gd_stop', { msg: 'arrêter le programme', args: [], c: C.ctrl });
    def('gd_entree', { msg: 'entrée %1 activée', args: [io('in')], out: 'B', c: C.io, inline: true, tip: 'Vrai quand l\'entrée reçoit le signal (bouton appuyé, capteur actionné).' });
    def('gd_front', { msg: 'front %1 de %2', args: [{ t: 'dd', name: 'F', opts: [['montant ↑', 'M'], ['descendant ↓', 'D']] }, io('in')], out: 'B', c: C.io, inline: true, tip: 'Vrai une seule fois, au moment où l\'entrée change d\'état (à tester en boucle).' });
    def('gd_sortie_set', { msg: '%1 la sortie %2', args: [{ t: 'dd', name: 'A', opts: [['allumer', 'on'], ['éteindre', 'off'], ['inverser', 'inv']] }, io('out')], c: C.io, inline: true });
    def('gd_sortie_val', { msg: 'mettre la sortie %1 à %2', args: [io('out'), { t: 'in', name: 'V', ty: 'B' }], c: C.io, inline: true });
    def('gd_sortie_etat', { msg: 'sortie %1 allumée', args: [io('out')], out: 'B', c: C.io, inline: true });
    def('gd_tempo_start', { msg: 'démarrer la tempo %1 de %2 secondes', args: [{ t: 'dd', name: 'T', opts: list('T', NT) }, { t: 'in', name: 'S', ty: 'N' }], c: C.tmp, inline: true });
    def('gd_tempo_fin', { msg: 'tempo %1 terminée', args: [{ t: 'dd', name: 'T', opts: list('T', NT) }], out: 'B', c: C.tmp, inline: true });
    def('gd_tempo_val', { msg: 'temps écoulé de %1 (s)', args: [{ t: 'dd', name: 'T', opts: list('T', NT) }], out: 'N', c: C.tmp, inline: true });
    def('gd_tempo_stop', { msg: 'arrêter la tempo %1', args: [{ t: 'dd', name: 'T', opts: list('T', NT) }], c: C.tmp, inline: true });
    def('gd_ton', { msg: '%1 maintenu pendant %2 s', args: [{ t: 'in', name: 'C', ty: 'B' }, { t: 'in', name: 'S', ty: 'N' }], out: 'B', c: C.tmp, inline: true, tip: 'Retard à l\'enclenchement : devient vrai quand la condition est restée vraie pendant la durée (à tester en boucle).' });
    def('gd_cpt_add', { msg: '%1 au compteur %2', args: [{ t: 'dd', name: 'A', opts: [['ajouter 1', '1'], ['retirer 1', '-1']] }, { t: 'dd', name: 'K', opts: list('C', NC) }], c: C.cpt, inline: true });
    def('gd_cpt_set', { msg: 'mettre le compteur %1 à %2', args: [{ t: 'dd', name: 'K', opts: list('C', NC) }, { t: 'in', name: 'V', ty: 'N' }], c: C.cpt, inline: true });
    def('gd_cpt_val', { msg: 'valeur du compteur %1', args: [{ t: 'dd', name: 'K', opts: list('C', NC) }], out: 'N', c: C.cpt, inline: true });
    def('gd_compare', { msg: '%1 %2 %3', args: [{ t: 'in', name: 'A', ty: 'N' }, { t: 'dd', name: 'OP', opts: [['=', 'EQ'], ['≠', 'NE'], ['<', 'LT'], ['≤', 'LE'], ['>', 'GT'], ['≥', 'GE']] }, { t: 'in', name: 'B', ty: 'N' }], out: 'B', c: C.op, inline: true, tip: 'Comparateur : vrai ou faux selon les deux nombres.' });
    def('gd_logique', { msg: '%1 %2 %3', args: [{ t: 'in', name: 'A', ty: 'B' }, { t: 'dd', name: 'OP', opts: [['et', 'and'], ['ou', 'or']] }, { t: 'in', name: 'B', ty: 'B' }], out: 'B', c: C.op, inline: true });
    def('gd_non', { msg: 'non %1', args: [{ t: 'in', name: 'A', ty: 'B' }], out: 'B', c: C.op, inline: true });
    def('gd_bool', { msg: '%1', args: [{ t: 'dd', name: 'V', opts: [['vrai', 'True'], ['faux', 'False']] }], out: 'B', c: C.op });
    def('gd_nombre', { msg: '%1', args: [{ t: 'num', name: 'V', val: 0 }], out: 'N', c: C.op });
    def('gd_calcul', { msg: '%1 %2 %3', args: [{ t: 'in', name: 'A', ty: 'N' }, { t: 'dd', name: 'OP', opts: [['+', '+'], ['−', '-'], ['×', '*'], ['÷', '/'], ['reste de la division par', '%']] }, { t: 'in', name: 'B', ty: 'N' }], out: 'N', c: C.op, inline: true });
    def('gd_hasard', { msg: 'nombre au hasard entre %1 et %2', args: [{ t: 'in', name: 'A', ty: 'N' }, { t: 'in', name: 'B', ty: 'N' }], out: 'N', c: C.op, inline: true });
    def('gd_texte', { msg: '« %1 »', args: [{ t: 'txt', name: 'V', val: '' }], out: 'T', c: C.txt });
    def('gd_joindre', { msg: 'joindre %1 %2', args: [{ t: 'in', name: 'A', ty: '*' }, { t: 'in', name: 'B', ty: '*' }], out: 'T', c: C.txt, inline: true });
    def('gd_print', { msg: 'console : afficher %1', args: [{ t: 'in', name: 'V', ty: '*' }], c: C.disp, inline: true });
    def('gd_lcd_ecrire', { msg: 'écran LCD : écrire %1 ligne %2 colonne %3', args: [{ t: 'in', name: 'V', ty: '*' }, { t: 'dd', name: 'L', opts: [['1', '1'], ['2', '2']] }, { t: 'num', name: 'C', val: 1, min: 1, max: 16, prec: 1 }], c: C.disp, inline: true });
    def('gd_lcd_effacer', { msg: 'écran LCD : effacer', args: [], c: C.disp });
    def('gd_oled_ecrire', { msg: 'écran OLED : écrire %1 ligne %2', args: [{ t: 'in', name: 'V', ty: '*' }, { t: 'dd', name: 'L', opts: list('', 8) }], c: C.disp, inline: true });
    def('gd_oled_effacer', { msg: 'écran OLED : effacer', args: [], c: C.disp });
    def('gd_seg_afficher', { msg: 'afficheur 7 segments : afficher %1', args: [{ t: 'in', name: 'V', ty: 'N' }], c: C.disp, inline: true });
    def('gd_seg_effacer', { msg: 'afficheur 7 segments : effacer', args: [], c: C.disp });
  }
  const sh = (v) => ({ shadow: { type: 'gd_nombre', fields: { V: v } } });
  function toolbox() {
    const cat = (name, colour, blocks) => ({ kind: 'category', name: L(name), colour, contents: blocks.map((b) => (typeof b === 'string' ? { kind: 'block', type: b } : Object.assign({ kind: 'block' }, b))) });
    return {
      kind: 'categoryToolbox',
      contents: [
        cat('Programme', C.prog, ['gd_start', 'gd_toujours', { type: 'gd_repeter', inputs: { N: sh(3) } }, 'gd_tantque', 'gd_jusqua', 'gd_si', 'gd_sisinon', { type: 'gd_attendre', inputs: { S: sh(1) } }, 'gd_attendre_que', 'gd_stop']),
        cat('Entrées et sorties', C.io, ['gd_entree', 'gd_front', 'gd_sortie_set', { type: 'gd_sortie_val', inputs: { V: { block: { type: 'gd_entree' } } } }, 'gd_sortie_etat']),
        cat('Temporisations', C.tmp, [{ type: 'gd_tempo_start', inputs: { S: sh(5) } }, 'gd_tempo_fin', 'gd_tempo_val', 'gd_tempo_stop', { type: 'gd_ton', inputs: { C: { block: { type: 'gd_entree' } }, S: sh(2) } }]),
        cat('Compteurs', C.cpt, ['gd_cpt_add', { type: 'gd_cpt_set', inputs: { V: sh(0) } }, 'gd_cpt_val', { type: 'gd_compare', inputs: { A: { block: { type: 'gd_cpt_val' } }, B: sh(5) }, fields: { OP: 'GE' } }]),
        cat('Comparateurs et calculs', C.op, [{ type: 'gd_compare', inputs: { A: sh(0), B: sh(0) } }, 'gd_logique', 'gd_non', 'gd_bool', 'gd_nombre', { type: 'gd_calcul', inputs: { A: sh(1), B: sh(1) } }, { type: 'gd_hasard', inputs: { A: sh(1), B: sh(6) } }]),
        cat('Textes', C.txt, ['gd_texte', 'gd_joindre']),
        cat('Affichage', C.disp, [{ type: 'gd_print', inputs: { V: { shadow: { type: 'gd_texte', fields: { V: 'Bonjour' } } } } }, { type: 'gd_lcd_ecrire', inputs: { V: { shadow: { type: 'gd_texte', fields: { V: 'Bonjour' } } } } }, 'gd_lcd_effacer', { type: 'gd_oled_ecrire', inputs: { V: { shadow: { type: 'gd_texte', fields: { V: 'Bonjour' } } } } }, 'gd_oled_effacer', { type: 'gd_seg_afficher', inputs: { V: sh(1234) } }, 'gd_seg_effacer']),
        { kind: 'category', name: L('Variables'), colour: C.var, custom: 'VARIABLE' },
      ],
    };
  }
  // programme de départ : quand le programme démarre → répéter indéfiniment → si E1 alors allumer S1 sinon éteindre S1
  const START_WS = { blocks: { languageVersion: 0, blocks: [{ type: 'gd_start', x: 30, y: 30, next: { block: { type: 'gd_toujours', inputs: { DO: { block: { type: 'gd_sisinon', inputs: { C: { block: { type: 'gd_entree', fields: { N: '1' } } }, DO: { block: { type: 'gd_sortie_set', fields: { A: 'on', N: '1' } } }, ELSE: { block: { type: 'gd_sortie_set', fields: { A: 'off', N: '1' } } } } } } } } } }] } };

  // ------------------------------------------------------------------ traduction des blocs en Python
  const RESERVED = new Set(('False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield ' +
    'entree front_montant front_descendant sortie allumer eteindre inverser sortie_allumee attendre tempo_demarrer tempo_ecoulee tempo_terminee tempo_arreter retard compteur compteur_ajouter compteur_mettre hasard afficher texte lcd oled seg time print int str float range len min max abs NE NS CARTE').split(' '));
  function pyName(name, used) {
    let s = String(name).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9_]/g, '_');
    if (!s || /^\d/.test(s)) s = 'v_' + s;
    if (RESERVED.has(s) || s.startsWith('_')) s = 'v_' + s.replace(/^_+/, '');
    let k = s, i = 2; while (used.has(k)) k = s + '_' + i++;
    used.add(k); return k;
  }
  const q = (s) => JSON.stringify(String(s));
  function gen(ws, opt) {
    opt = opt || {};
    const lines = [], map = [], vars = {}, used = new Set();
    (ws.getAllVariables ? ws.getAllVariables() : ws.getVariableMap().getAllVariables()).forEach((v) => { vars[v.getId()] = pyName(v.getName ? v.getName() : v.name, used); });
    let ton = 0; const tonId = {};
    const emit = (ind, s, id) => { lines.push('    '.repeat(ind) + s); map.push(id || null); };
    const num = (v) => { const n = +v; return Number.isFinite(n) ? String(n) : '0'; };
    const DEF = { B: 'False', N: '0', '*': "''", T: "''" };
    function val(b, name, ty) {
      const t = b.getInputTargetBlock(name);
      return t ? expr(t) : DEF[ty || '*'];
    }
    function expr(b) {
      const f = (n) => b.getFieldValue(n);
      switch (b.type) {
        case 'gd_entree': return 'entree(' + f('N') + ')';
        case 'gd_front': return (f('F') === 'M' ? 'front_montant(' : 'front_descendant(') + f('N') + ')';
        case 'gd_sortie_etat': return 'sortie_allumee(' + f('N') + ')';
        case 'gd_tempo_fin': return 'tempo_terminee(' + q(f('T')) + ')';
        case 'gd_tempo_val': return 'tempo_ecoulee(' + q(f('T')) + ')';
        case 'gd_ton': { if (!tonId[b.id]) tonId[b.id] = 'R' + ++ton; return 'retard(' + q(tonId[b.id]) + ', ' + val(b, 'C', 'B') + ', ' + val(b, 'S', 'N') + ')'; }
        case 'gd_cpt_val': return 'compteur(' + q(f('K')) + ')';
        case 'gd_compare': return '(' + val(b, 'A', 'N') + ' ' + { EQ: '==', NE: '!=', LT: '<', LE: '<=', GT: '>', GE: '>=' }[f('OP')] + ' ' + val(b, 'B', 'N') + ')';
        case 'gd_logique': return '(' + val(b, 'A', 'B') + ' ' + f('OP') + ' ' + val(b, 'B', 'B') + ')';
        case 'gd_non': return '(not ' + val(b, 'A', 'B') + ')';
        case 'gd_bool': return f('V');
        case 'gd_nombre': return num(f('V'));
        case 'gd_calcul': return '(' + val(b, 'A', 'N') + ' ' + f('OP') + ' ' + val(b, 'B', 'N') + ')';
        case 'gd_hasard': return 'hasard(' + val(b, 'A', 'N') + ', ' + val(b, 'B', 'N') + ')';
        case 'gd_texte': return q(f('V'));
        case 'gd_joindre': return '(texte(' + val(b, 'A') + ') + texte(' + val(b, 'B') + '))';
        case 'variables_get': return vars[f('VAR')] || '0';
        default: return '0';
      }
    }
    function stmts(b, ind, depth) {
      let n = 0;
      for (; b; b = b.getNextBlock()) {
        if (b.isEnabled && !b.isEnabled()) continue;
        n++;
        stmt(b, ind, depth);
      }
      return n;
    }
    function body(b, name, ind, depth) {
      if (!stmts(b.getInputTargetBlock(name), ind, depth)) emit(ind, 'pass', b.id);
    }
    function stmt(b, ind, depth) {
      const f = (n) => b.getFieldValue(n), id = b.id;
      if (opt.trace) emit(ind, '_bk(' + q(id) + ')', id);
      switch (b.type) {
        case 'gd_toujours': emit(ind, 'while True:', id); body(b, 'DO', ind + 1, depth); break;
        case 'gd_repeter': emit(ind, 'for _i' + depth + ' in range(int(' + val(b, 'N', 'N') + ')):', id); body(b, 'DO', ind + 1, depth + 1); break;
        case 'gd_tantque': emit(ind, 'while ' + val(b, 'C', 'B') + ':', id); body(b, 'DO', ind + 1, depth); break;
        case 'gd_jusqua': emit(ind, 'while not ' + val(b, 'C', 'B') + ':', id); body(b, 'DO', ind + 1, depth); break;
        case 'gd_si': emit(ind, 'if ' + val(b, 'C', 'B') + ':', id); body(b, 'DO', ind + 1, depth); break;
        case 'gd_sisinon': emit(ind, 'if ' + val(b, 'C', 'B') + ':', id); body(b, 'DO', ind + 1, depth); emit(ind, 'else:', id); body(b, 'ELSE', ind + 1, depth); break;
        case 'gd_attendre': emit(ind, 'attendre(' + val(b, 'S', 'N') + ')', id); break;
        case 'gd_attendre_que': emit(ind, 'while not ' + val(b, 'C', 'B') + ':', id); emit(ind + 1, 'attendre(0.02)', id); break;
        case 'gd_stop': emit(ind, 'raise SystemExit', id); break;
        case 'gd_sortie_set': emit(ind, { on: 'allumer(', off: 'eteindre(', inv: 'inverser(' }[f('A')] + f('N') + ')', id); break;
        case 'gd_sortie_val': emit(ind, 'sortie(' + f('N') + ', ' + val(b, 'V', 'B') + ')', id); break;
        case 'gd_tempo_start': emit(ind, 'tempo_demarrer(' + q(f('T')) + ', ' + val(b, 'S', 'N') + ')', id); break;
        case 'gd_tempo_stop': emit(ind, 'tempo_arreter(' + q(f('T')) + ')', id); break;
        case 'gd_cpt_add': emit(ind, 'compteur_ajouter(' + q(f('K')) + ', ' + f('A') + ')', id); break;
        case 'gd_cpt_set': emit(ind, 'compteur_mettre(' + q(f('K')) + ', ' + val(b, 'V', 'N') + ')', id); break;
        case 'gd_print': emit(ind, 'afficher(' + val(b, 'V') + ')', id); break;
        case 'gd_lcd_ecrire': emit(ind, 'lcd.ecrire(' + val(b, 'V') + ', ' + f('L') + ', ' + num(f('C')) + ')', id); break;
        case 'gd_lcd_effacer': emit(ind, 'lcd.effacer()', id); break;
        case 'gd_oled_ecrire': emit(ind, 'oled.ecrire(' + val(b, 'V') + ', ' + f('L') + ')', id); break;
        case 'gd_oled_effacer': emit(ind, 'oled.effacer()', id); break;
        case 'gd_seg_afficher': emit(ind, 'seg.afficher(' + val(b, 'V', 'N') + ')', id); break;
        case 'gd_seg_effacer': emit(ind, 'seg.effacer()', id); break;
        case 'variables_set': emit(ind, (vars[f('VAR')] || 'x') + ' = ' + val(b, 'VALUE'), id); break;
        case 'math_change': { const v = vars[f('VAR')] || 'x'; emit(ind, v + ' = ' + v + ' + ' + val(b, 'DELTA', 'N'), id); break; }
        default: emit(ind, 'pass', id);
      }
    }
    emit(0, '# ' + String(api.App.model.title || 'Programme').replace(/[\r\n]/g,' ') + ' — programme par blocs, GRAFCET DUO');
    emit(0, '# Carte : ' + BNAME[target()]);
    emit(0, 'from gd import *');
    if (opt.trace) emit(0, 'from _gdsim import blk as _bk');
    const vs = Object.values(vars);
    if (vs.length) { emit(0, ''); emit(0, '# variables'); vs.forEach((v) => emit(0, v + ' = 0')); }
    emit(0, '');
    const hats = ws.getTopBlocks(true).filter((b) => b.type === 'gd_start');
    if (hats.length) stmts(hats[0].getNextBlock(), 0, 1);
    else emit(0, 'pass');
    return { code: lines.join('\n') + '\n', map };
  }

  // ------------------------------------------------------------------ blocs → C/C++ (Arduino, bibliothèque gd.h)
  // les blocs placés avant « répéter indéfiniment » vont dans setup(), le contenu de la boucle dans loop()
  const CRES = new Set(('auto bool break case catch char class const continue default delete do double else enum explicit extern false float for friend goto if inline int long mutable namespace new operator private protected public register return short signed sizeof static struct switch template this throw true try typedef union unsigned using virtual void volatile while and or not xor ' +
    'String byte word boolean setup loop delay millis micros digitalRead digitalWrite pinMode analogRead analogWrite random min max abs map constrain sqrt pow round floor ceil fmod Serial HIGH LOW INPUT OUTPUT PI lcd oled seg texte afficher attendre entree sortie allumer eteindre inverser hasard retard compteur main').split(' '));
  function cName(name, used) {
    let s = String(name).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9_]/g, '_');
    if (!s || /^\d/.test(s)) s = 'v_' + s;
    if (CRES.has(s) || s.startsWith('_') || /^(gd|GD)/.test(s)) s = 'v_' + s.replace(/^_+/, '');
    let k = s, i = 2; while (used.has(k)) k = s + '_' + i++;
    used.add(k); return k;
  }
  const cq = (s) => '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n').replace(/\r/g,'\\r').replace(/\t/g,'\\t') + '"';
  function genC(ws) {
    const lines = [], vars = {}, used = new Set(), isStr = {};
    (ws.getAllVariables ? ws.getAllVariables() : ws.getVariableMap().getAllVariables()).forEach((v) => { vars[v.getId()] = cName(v.getName ? v.getName() : v.name, used); });
    // une variable qui reçoit un texte est une String, les autres des nombres (float)
    ws.getAllBlocks(false).forEach((b) => { if (b.type === 'variables_set') { const t = b.getInputTargetBlock('VALUE'); if (t && (t.type === 'gd_texte' || t.type === 'gd_joindre')) isStr[b.getFieldValue('VAR')] = true; } });
    let ton = 0; const tonId = {};
    const emit = (ind, s) => { lines.push('  '.repeat(ind) + s); };
    const num = (v) => { const n = +v; return Number.isFinite(n) ? String(n) : '0'; };
    const DEF = { B: 'false', N: '0', '*': '""', T: '""' };
    const val = (b, name, ty) => { const t = b.getInputTargetBlock(name); return t ? expr(t) : DEF[ty || '*']; };
    function expr(b) {
      const f = (n) => b.getFieldValue(n);
      switch (b.type) {
        case 'gd_entree': return 'entree(' + f('N') + ')';
        case 'gd_front': return (f('F') === 'M' ? 'front_montant(' : 'front_descendant(') + f('N') + ')';
        case 'gd_sortie_etat': return 'sortie_allumee(' + f('N') + ')';
        case 'gd_tempo_fin': return 'tempo_terminee(' + cq(f('T')) + ')';
        case 'gd_tempo_val': return 'tempo_ecoulee(' + cq(f('T')) + ')';
        case 'gd_ton': { if (!tonId[b.id]) tonId[b.id] = 'R' + ++ton; return 'retard(' + cq(tonId[b.id]) + ', ' + val(b, 'C', 'B') + ', ' + val(b, 'S', 'N') + ')'; }
        case 'gd_cpt_val': return 'compteur(' + cq(f('K')) + ')';
        case 'gd_compare': return '(' + val(b, 'A', 'N') + ' ' + { EQ: '==', NE: '!=', LT: '<', LE: '<=', GT: '>', GE: '>=' }[f('OP')] + ' ' + val(b, 'B', 'N') + ')';
        case 'gd_logique': return '(' + val(b, 'A', 'B') + (f('OP') === 'and' ? ' && ' : ' || ') + val(b, 'B', 'B') + ')';
        case 'gd_non': return '!' + val(b, 'A', 'B');
        case 'gd_bool': return f('V') === 'True' ? 'true' : 'false';
        case 'gd_nombre': return num(f('V'));
        case 'gd_calcul': {
          const a = val(b, 'A', 'N'), c = val(b, 'B', 'N'), op = f('OP');
          if (op === '/') return '((float)(' + a + ') / (' + c + '))'; // division décimale, comme dans les blocs
          if (op === '%') return 'fmod(' + a + ', ' + c + ')';
          return '(' + a + ' ' + op + ' ' + c + ')';
        }
        case 'gd_hasard': return 'hasard(' + val(b, 'A', 'N') + ', ' + val(b, 'B', 'N') + ')';
        case 'gd_texte': return cq(f('V'));
        case 'gd_joindre': return '(texte(' + val(b, 'A') + ') + texte(' + val(b, 'B') + '))';
        case 'variables_get': return vars[f('VAR')] || '0';
        default: return '0';
      }
    }
    const on = (b) => !(b.isEnabled && !b.isEnabled());
    function stmts(b, ind, depth) { let n = 0; for (; b; b = b.getNextBlock()) { if (!on(b)) continue; n++; stmt(b, ind, depth); } return n; }
    function block(b, name, ind, depth) { stmts(b.getInputTargetBlock(name), ind, depth); }
    function stmt(b, ind, depth) {
      const f = (n) => b.getFieldValue(n);
      switch (b.type) {
        case 'gd_toujours': emit(ind, 'while (true) {'); block(b, 'DO', ind + 1, depth); emit(ind, '}'); break;
        case 'gd_repeter': { const i = 'gd_i' + depth; emit(ind, 'for (int ' + i + ' = 0; ' + i + ' < (int)(' + val(b, 'N', 'N') + '); ' + i + '++) {'); block(b, 'DO', ind + 1, depth + 1); emit(ind, '}'); break; }
        case 'gd_tantque': emit(ind, 'while (' + val(b, 'C', 'B') + ') {'); block(b, 'DO', ind + 1, depth); emit(ind, '}'); break;
        case 'gd_jusqua': emit(ind, 'while (!' + val(b, 'C', 'B') + ') {'); block(b, 'DO', ind + 1, depth); emit(ind, '}'); break;
        case 'gd_si': emit(ind, 'if (' + val(b, 'C', 'B') + ') {'); block(b, 'DO', ind + 1, depth); emit(ind, '}'); break;
        case 'gd_sisinon': emit(ind, 'if (' + val(b, 'C', 'B') + ') {'); block(b, 'DO', ind + 1, depth); emit(ind, '} else {'); block(b, 'ELSE', ind + 1, depth); emit(ind, '}'); break;
        case 'gd_attendre': emit(ind, 'attendre(' + val(b, 'S', 'N') + ');'); break;
        case 'gd_attendre_que': emit(ind, 'while (!' + val(b, 'C', 'B') + ') attendre(0.02);'); break;
        case 'gd_stop': emit(ind, 'while (true) attendre(1);  // programme arrêté (la supervision continue)'); break;
        case 'gd_sortie_set': emit(ind, { on: 'allumer(', off: 'eteindre(', inv: 'inverser(' }[f('A')] + f('N') + ');'); break;
        case 'gd_sortie_val': emit(ind, 'sortie(' + f('N') + ', ' + val(b, 'V', 'B') + ');'); break;
        case 'gd_tempo_start': emit(ind, 'tempo_demarrer(' + cq(f('T')) + ', ' + val(b, 'S', 'N') + ');'); break;
        case 'gd_tempo_stop': emit(ind, 'tempo_arreter(' + cq(f('T')) + ');'); break;
        case 'gd_cpt_add': emit(ind, 'compteur_ajouter(' + cq(f('K')) + ', ' + f('A') + ');'); break;
        case 'gd_cpt_set': emit(ind, 'compteur_mettre(' + cq(f('K')) + ', ' + val(b, 'V', 'N') + ');'); break;
        case 'gd_print': emit(ind, 'afficher(' + val(b, 'V') + ');'); break;
        case 'gd_lcd_ecrire': emit(ind, 'lcd.ecrire(' + val(b, 'V') + ', ' + f('L') + ', ' + num(f('C')) + ');'); break;
        case 'gd_lcd_effacer': emit(ind, 'lcd.effacer();'); break;
        case 'gd_oled_ecrire': emit(ind, 'oled.ecrire(' + val(b, 'V') + ', ' + f('L') + ');'); break;
        case 'gd_oled_effacer': emit(ind, 'oled.effacer();'); break;
        case 'gd_seg_afficher': emit(ind, 'seg.afficher(' + val(b, 'V', 'N') + ');'); break;
        case 'gd_seg_effacer': emit(ind, 'seg.effacer();'); break;
        case 'variables_set': { const v = vars[f('VAR')] || 'x'; const t = b.getInputTargetBlock('VALUE'); emit(ind, v + ' = ' + (isStr[f('VAR')] && t && t.type !== 'gd_texte' && t.type !== 'gd_joindre' ? 'texte(' + val(b, 'VALUE') + ')' : val(b, 'VALUE', isStr[f('VAR')] ? 'T' : 'N')) + ';'); break; }
        case 'math_change': { const v = vars[f('VAR')] || 'x'; emit(ind, v + ' += ' + val(b, 'DELTA', 'N') + ';'); break; }
        default: break;
      }
    }
    emit(0, '// ' + String(api.App.model.title || 'Programme').replace(/[\r\n]/g,' ') + ' — programme par blocs, GRAFCET DUO (C/C++ pour l\'IDE Arduino)');
    emit(0, '// Carte : ' + BNAME[target()]);
    emit(0, '#include "gd.h"');
    const ids = Object.keys(vars);
    if (ids.length) { emit(0, ''); emit(0, '// variables'); ids.forEach((id) => emit(0, (isStr[id] ? 'String ' : 'float ') + vars[id] + (isStr[id] ? ' = "";' : ' = 0;'))); }
    const hats = ws.getTopBlocks(true).filter((b) => b.type === 'gd_start');
    const seq = []; for (let b = hats.length ? hats[0].getNextBlock() : null; b; b = b.getNextBlock()) if (on(b)) seq.push(b);
    const k = seq.findIndex((b) => b.type === 'gd_toujours');
    emit(0, ''); emit(0, 'void setup() {');
    (k < 0 ? seq : seq.slice(0, k)).forEach((b) => stmt(b, 1, 1));
    emit(0, '}'); emit(0, '');
    emit(0, 'void loop() {');
    if (k >= 0) stmts(seq[k].getInputTargetBlock('DO'), 1, 1);
    else emit(1, '// rien à répéter : le programme s\'arrête après setup()');
    if (k >= 0 && seq.length > k + 1) emit(1, '// (les blocs placés après « répéter indéfiniment » ne sont jamais exécutés)');
    emit(0, '}');
    return { code: lines.join('\n') + '\n' };
  }

  // ------------------------------------------------------------------ vérification : avertissements et solutions
  const TYNAME = { B: 'une condition (vrai ou faux)', N: 'un nombre', T: 'un texte' };
  function outType(b) { if (b.type === 'variables_get') return '*'; const s = SPEC[b.type]; return s && s.out !== undefined ? s.out : null; }
  function validate(ws) {
    const W = []; // { id, msg }
    const add = (b, msg) => W.push({ id: b.id, msg });
    const tops = ws.getTopBlocks(true);
    const hats = tops.filter((b) => b.type === 'gd_start');
    hats.slice(1).forEach((h) => add(h, L('Un seul bloc « quand le programme démarre » est permis : regroupez les blocs sous le premier, puis supprimez celui-ci.')));
    tops.forEach((t) => {
      if (t.type === 'gd_start') return;
      if (t.outputConnection) add(t, L('Ce bloc n\'est branché nulle part : glissez-le dans un emplacement de même forme d\'un autre bloc.'));
      else add(t, L('Ces blocs ne sont pas reliés au programme : accrochez-les sous « quand le programme démarre » (ils ne s\'exécutent pas).'));
    });
    const all = ws.getAllBlocks(false);
    const started = new Set(), used = new Set();
    all.forEach((b) => { if (b.type === 'gd_tempo_start') started.add(b.getFieldValue('T')); if (b.type === 'gd_tempo_fin' || b.type === 'gd_tempo_val') used.add(b); });
    const t = target(), hasDisp = (k) => all.some((b) => b.type.startsWith('gd_' + k));
    all.forEach((b) => {
      if (b.isShadow()) return;
      const s = SPEC[b.type];
      // bloc placé après « répéter indéfiniment » : jamais exécuté
      const prev = b.getPreviousBlock();
      if (prev && prev.type === 'gd_toujours' && prev.getNextBlock() === b) add(b, L('Ce bloc ne sera jamais exécuté : la boucle « répéter indéfiniment » au-dessus ne s\'arrête pas. Placez-le avant la boucle ou à l\'intérieur.'));
      if (prev && prev.type === 'gd_stop' && prev.getNextBlock() === b) add(b, L('Ce bloc ne sera jamais exécuté : le programme s\'arrête juste avant. Déplacez « arrêter le programme » à la fin.'));
      if (!s) return;
      // valeurs : emplacement vide ou valeur du mauvais type
      (s.args || []).forEach((a) => {
        if (a.t !== 'in') return;
        const v = b.getInputTargetBlock(a.name), ty = a.ty || '*';
        if (!v) {
          if (ty === 'B') add(b, L('Il manque une condition dans ce bloc : glissez par exemple « entrée E1 activée » ou un comparateur.'));
          else if (ty === 'N') add(b, L('Il manque un nombre dans ce bloc : glissez un bloc nombre ou « valeur du compteur ».'));
          else add(b, L('Il manque une valeur dans ce bloc : glissez un texte, un nombre ou une variable.'));
          return;
        }
        const ot = outType(v);
        if (ty === 'B' && ot === 'N') add(v, L('Ici il faut une condition (vrai ou faux), pas un nombre : utilisez un comparateur, par exemple « valeur du compteur C1 ≥ 5 ».'));
        else if (ty === 'B' && ot === 'T') add(v, L('Ici il faut une condition (vrai ou faux), pas un texte : utilisez par exemple « entrée E1 activée ».'));
        else if (ty === 'N' && ot === 'B') add(v, L('Ici il faut un nombre, pas une condition : utilisez par exemple « valeur du compteur C1 » ou « temps écoulé de T1 ».'));
        else if (ty === 'N' && ot === 'T') add(v, L('Ici il faut un nombre, pas un texte : remplacez « … » par le bloc nombre.'));
      });
      // blocs qui n'ont de sens qu'en boucle
      if ((b.type === 'gd_front' || b.type === 'gd_ton') && !inLoop(b)) add(b, L('Ce bloc doit être testé en boucle pour voir le changement : placez-le dans « répéter indéfiniment » ou « répéter tant que ».'));
      if ((b.type === 'gd_tempo_fin' || b.type === 'gd_tempo_val') && !started.has(b.getFieldValue('T'))) add(b, L('La tempo {} n\'est jamais démarrée : ajoutez « démarrer la tempo {} de … secondes » avant de tester sa fin.').split('{}').join(b.getFieldValue('T')));
      if (b.type === 'gd_attendre' && inside(b, 'gd_si') && hasLoopTest(b)) { /* rien */ }
    });
    // afficheurs : broches libres ?
    if (t === 'esp8') {
      all.filter((b) => /^gd_(lcd|oled|seg)_/.test(b.type)).forEach((b) => add(b, L('L\'automate 8E/8R n\'a pas de broche libre pour un afficheur : utilisez « console : afficher » (visible dans GRAFCET DUO).')));
    } else {
      const d = disp(), outs = D().OUT, ins = D().IN;
      const clash = (pins) => {
        const r = [];
        all.forEach((b) => { if (/^gd_sortie_(set|val|etat)$/.test(b.type)) { const n = +b.getFieldValue('N'); if (pins.includes(outs[n - 1])) r.push('S' + n); } if (b.type === 'gd_entree' || b.type === 'gd_front') { const n = +b.getFieldValue('N'); if (pins.includes(ins[n - 1])) r.push('E' + n); } });
        return [...new Set(r)];
      };
      const chk = (k, pins, what) => {
        if (!hasDisp(k)) return;
        const c = clash(pins); if (!c.length) return;
        const first = all.find((b) => b.type.startsWith('gd_' + k));
        add(first, L('{} utilise les broches {}, déjà prises par {} : changez les broches de l\'afficheur dans le panneau de droite, ou utilisez d\'autres entrées / sorties.').replace('{}', L(what)).replace('{}', pins.map((p) => pinPfx() + p).join(', ')).replace('{}', c.join(', ')));
      };
      chk('lcd', [d.sda, d.scl], 'L\'écran LCD');
      chk('oled', [d.sda, d.scl], 'L\'écran OLED');
      chk('seg', [d.clk, d.dio], 'L\'afficheur 7 segments');
    }
    const info = [];
    if (!hats.length) info.push(L('Ajoutez le bloc « quand le programme démarre » (catégorie Programme) : c\'est le début du programme.'));
    else if (!all.some((b) => b.type === 'gd_toujours' || b.type === 'gd_tantque' || b.type === 'gd_jusqua')) info.push(L('Le programme s\'exécute une seule fois puis s\'arrête : pour un automatisme, mettez les blocs dans « répéter indéfiniment ».'));
    return { W, info };
  }
  const pinPfx = () => (target() === 'pico' ? 'GP' : target() === 'uno' ? 'D' : 'GPIO');
  function inLoop(b) { for (let p = b.getSurroundParent(); p; p = p.getSurroundParent()) if (/^gd_(toujours|tantque|jusqua|repeter)$/.test(p.type)) return true; return false; }
  function inside(b, type) { for (let p = b.getSurroundParent(); p; p = p.getSurroundParent()) if (p.type === type) return true; return false; }
  function hasLoopTest() { return false; }

  // ------------------------------------------------------------------ espace de travail Blockly
  let ws = null, wsFor = null, cm = null, cmFor = null, cmMode = null, vTimer = null, lastV = { W: [], info: [] };
  function locale() { const l = typeof I18N !== 'undefined' ? I18N.lang : 'fr'; if (window.BlocklyMsg) Blockly.setLocale(Object.assign({}, window.BlocklyMsg.en, window.BlocklyMsg[l] || window.BlocklyMsg.fr)); }
  function makeWs() {
    const div = $('#blkWs');
    if (!div || !div.offsetWidth) return;
    locale(); defineAll(); fixMedia();
    if (ws) { ws.dispose(); ws = null; }
    ws = Blockly.inject(div, {
      toolbox: toolbox(), renderer: 'zelos', trashcan: true, sounds: false, media: 'gdmedia/', rtl: typeof I18N !== 'undefined' && I18N.lang === 'ar',
      grid: { spacing: 24, length: 2, colour: '#e2e8f0', snap: false },
      zoom: { controls: true, wheel: true, startScale: 0.75, maxScale: 2, minScale: 0.3, scaleSpeed: 1.15 },
      move: { scrollbars: true, drag: true, wheel: false },
    });
    fixMedia();
    const b = B();
    try { Blockly.serialization.workspaces.load(b.ws || START_WS, ws); } catch (e) { Blockly.serialization.workspaces.load(START_WS, ws); }
    wsFor = b;
    ws.addChangeListener((e) => {
      if (e.isUiEvent) return;
      clearTimeout(vTimer);
      vTimer = setTimeout(() => { if (!ws) return; B().ws = Blockly.serialization.workspaces.save(ws); linkCheck(); api.save(); check(); }, 250);
    });
    check();
  }
  // remplace les adresses « gdmedia/… » de Blockly par les images intégrées (styles et images créées ensuite)
  const medUrl = (h) => h.replace(/[^\s"'(]*gdmedia\/([\w.-]+)/g, (m, f) => MEDIA[f] || MEDIA['1x1.gif']);
  let medObs = null;
  // les images de Blockly reçoivent directement l'image intégrée (aucune requête vers un fichier absent)
  (function hookAttr() {
    const P = Element.prototype, sa = P.setAttribute, sn = P.setAttributeNS;
    P.setAttribute = function (n, v) { return sa.call(this, n, typeof v === 'string' && v.indexOf('gdmedia/') >= 0 ? medUrl(v) : v); };
    P.setAttributeNS = function (ns, n, v) { return sn.call(this, ns, n, typeof v === 'string' && v.indexOf('gdmedia/') >= 0 ? medUrl(v) : v); };
    const ct = Document.prototype.createTextNode; // feuille de style de Blockly
    Document.prototype.createTextNode = function (t) { return ct.call(this, typeof t === 'string' && t.indexOf('gdmedia/') >= 0 ? medUrl(t) : t); };
    const td = Object.getOwnPropertyDescriptor(Node.prototype, 'textContent');
    if (td && window.HTMLStyleElement) Object.defineProperty(HTMLStyleElement.prototype, 'textContent', { configurable: true, get() { return td.get.call(this); }, set(v) { td.set.call(this, typeof v === 'string' && v.indexOf('gdmedia/') >= 0 ? medUrl(v) : v); } });
    if (window.CSSStyleSheet) {
      const S = CSSStyleSheet.prototype, rs = S.replaceSync, ins = S.insertRule;
      if (rs) S.replaceSync = function (t) { return rs.call(this, typeof t === 'string' && t.indexOf('gdmedia/') >= 0 ? medUrl(t) : t); };
      if (ins) S.insertRule = function (t, i) { return ins.call(this, typeof t === 'string' && t.indexOf('gdmedia/') >= 0 ? medUrl(t) : t, i); };
    }
  })();
  function fixMedia() {
    document.querySelectorAll('style').forEach((st) => { if (st.textContent.indexOf('gdmedia/') >= 0) st.textContent = medUrl(st.textContent); });
    const fixImg = (im) => { const h = im.getAttribute('href') || im.getAttributeNS('http://www.w3.org/1999/xlink', 'href') || ''; if (h.indexOf('gdmedia/') >= 0) { const v = medUrl(h); im.setAttribute('href', v); im.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', v); } };
    document.querySelectorAll('#blkWs image').forEach(fixImg);
    if (!medObs) {
      medObs = new MutationObserver((list) => list.forEach((m) => {
        if (m.type === 'attributes') { if (m.target.tagName === 'image') fixImg(m.target); return; }
        m.addedNodes.forEach((n) => { if (n.nodeType !== 1) return; if (n.tagName === 'image') fixImg(n); else if (n.querySelectorAll) n.querySelectorAll('image').forEach(fixImg); if (n.tagName === 'STYLE' && n.textContent.indexOf('gdmedia/') >= 0) n.textContent = medUrl(n.textContent); });
      }));
      medObs.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['href', 'xlink:href'] });
      medObs.observe(document.head, { subtree: true, childList: true });
    }
  }
  function statusText() {
    const b = B();
    if (b.mode === 'cpp') return L('Programme C/C++') + ' · ' + L(BNAME[b.target]) + (cppErr ? ' · ' + L('1 erreur d\'écriture') : '');
    if (b.mode === 'python') return L('Programme Python') + ' · ' + L(BNAME[b.target]) + (pyErr ? ' · ' + L('1 erreur d\'écriture') : '');
    const n = ws ? ws.getAllBlocks(false).filter((x) => !x.isShadow()).length : 0;
    return L('Programme par blocs') + ' · ' + n + ' ' + L('blocs') + ' · ' + L(BNAME[b.target]) + (lastV.W.length ? ' · ' + lastV.W.length + ' ' + L('avertissement(s)') : '');
  }
  function showStatus() { const st = document.getElementById('status'); if (st && api.App.tab === 'blk') st.textContent = statusText(); }
  function check() {
    if (!ws) return;
    lastV = validate(ws);
    const byId = {};
    lastV.W.forEach((w) => { (byId[w.id] = byId[w.id] || []).push(w.msg); });
    ws.getAllBlocks(false).forEach((b) => { const m = byId[b.id]; b.setWarningText(m ? [...new Set(m)].join('\n\n') : null); });
    refreshGen(); showStatus();
    if (api.App.tab === 'blk' && !sim && !live) api.renderPanel();
  }
  // ------------------------------------------------------------------ éditeur Python
  function makeCm() {
    const div = $('#blkPy');
    if (!div) return;
    if (cmFor === B() && cmMode === B().mode && cm) {
      // même éditeur : reprend le texte s'il a changé ailleurs (blocs → C++, ouverture d'un fichier)
      const k = cmMode === 'cpp' ? 'cpp' : 'py';
      if (cm.state.doc.toString() !== B()[k]) cm.dispatch({ changes: { from: 0, to: cm.state.doc.length, insert: B()[k] } });
      if (cmMode === 'cpp') cppCheck(); else pyCheck();
      return;
    }
    div.innerHTML = '';
    cmFor = B(); cmMode = B().mode;
    const c = cmMode === 'cpp', key = c ? 'cpp' : 'py';
    cm = new CM.EditorView({
      parent: div,
      state: CM.EditorState.create({
        doc: B()[key],
        extensions: [CM.basicSetup].concat(c ? [] : [CM.python()], [CM.keymap.of([CM.indentWithTab]), CM.EditorView.updateListener.of((u) => {
          if (!u.docChanged) return;
          B()[key] = u.state.doc.toString();
          clearTimeout(vTimer); vTimer = setTimeout(() => { linkCheck(); api.save(); if (c) cppCheck(); else pyCheck(); }, 400);
        })]),
      }),
    });
    if (c) cppCheck(); else pyCheck();
  }
  // ------------------------------------------------------------------ C/C++ (Arduino) : vérification, simulation, fichier pour l'IDE Arduino
  let cppErr = null, cppWarn = [];
  // texte d'erreur traduit : les noms entre « » restent tels quels (gabarits {} du dictionnaire)
  const cppMsg = (m) => CPP.render(m, L);
  function cppCheck() {
    cppErr = null; cppWarn = [];
    if (sim) return;
    try { cppWarn = CPP.toPython(B().cpp, CPP.boardOf(target())).warnings; } catch (e) { cppErr = { line: e.cline || 0, text: (e.cline ? L('Ligne {} :').replace('{}', e.cline) + ' ' : '') + (e.cpp ? cppMsg(e.msg) : L('erreur d\'écriture (syntaxe)') + ' — ' + e.message) }; }
    showStatus();
    if (api.App.tab === 'blk' && !sim && !live) api.renderPanel();
  }
  function setCpp(text) { B().cpp = text; if (cm && cmMode === 'cpp') cm.dispatch({ changes: { from: 0, to: cm.state.doc.length, insert: text } }); }
  // nom du croquis Arduino : lettres, chiffres et _ (le dossier et le fichier .ino portent le même nom)
  function sketchName() {
    const t = api.App.model.title && !/^Nouveau/.test(api.App.model.title) ? api.App.model.title : 'programme_gd';
    let n = t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9_]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40);
    if (!n) n = 'programme_gd'; if (/^\d/.test(n)) n = 'p_' + n;
    return n;
  }
  function exportCpp() {
    if (!linkedReady()) return;
    const t = target();
    if (isC() && cppErr && !confirm(L('Le programme C/C++ a une erreur d\'écriture. L\'exporter quand même ?'))) return;
    if (!isC() && lastV.W.length && !confirm(L('Le programme a des avertissements (blocs marqués d\'un triangle). Transférer quand même ?'))) return;
    if (!isC() && !ws) return;
    const code = isC() ? B().cpp : genC(ws).code;
    const name = sketchName(), sk = CPP.sketch(t, disp(), code, api.App.model.title || name);
    const blob = CPP.zip([[name + '/' + name + '.ino', sk.ino], [name + '/gd.h', sk.gdh], [name + '/LISEZMOI.txt', cppReadme(t, name)]]);
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name + '.zip';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    SS().exported = true; if (api.App.tab === 'blk' && !sim && !live) api.renderPanel();
    cppHelp(t, name);
  }
  const CORE = { uno: 'Arduino AVR Boards → Arduino Uno', esp32: 'esp32 (Espressif Systems) → ESP32 Dev Module', esp32s3: 'esp32 (Espressif Systems) → ESP32S3 Dev Module', esp8: 'esp32 (Espressif Systems) → ESP32S3 Dev Module', pico: 'Raspberry Pi Pico/RP2040 (Earle Philhower) → Raspberry Pi Pico' };
  function cppSteps(t, name) {
    return [
      L('Décompressez le fichier {} : le dossier {} contient le programme ({}) et la bibliothèque gd.h.').replace('{}', name + '.zip').replace('{}', name).replace('{}', name + '.ino'),
      L('Ouvrez {} avec l\'IDE Arduino (gratuit, arduino.cc).').replace('{}', name + '.ino'),
      L('Choisissez la carte : {}.').replace('{}', CORE[t]) + (t === 'pico' ? ' ' + L('Si elle manque, ajoutez dans les préférences l\'adresse du gestionnaire de cartes de Earle Philhower, puis installez-la.') : t === 'uno' ? '' : ' ' + L('Si elle manque : Outils → Type de carte → Gestionnaire de carte, installez « esp32 ».')),
      ...(t === 'esp32s3' || t === 'esp8' ? [L('Carte branchée par son port USB natif : réglez aussi Outils → USB CDC On Boot → Enabled, sinon la supervision ne reçoit rien.')] : []),
      L('Choisissez le port de la carte, puis cliquez sur « Téléverser » (flèche →).'),
      L('Fermez le moniteur série de l\'IDE Arduino, puis cliquez sur « Superviser » dans GRAFCET DUO pour voir les entrées et les sorties.'),
    ];
  }
  function cppReadme(t, name) {
    return 'GRAFCET DUO — ' + L('programme C/C++ pour l\'IDE Arduino') + '\r\n' + L('Carte') + ' : ' + L(BNAME[t]) + '\r\n\r\n' + cppSteps(t, name).map((x, i) => (i + 1) + '. ' + x).join('\r\n') + '\r\n';
  }
  function cppHelp(t, name) {
    const X = api.xferUI;
    const txt = cppSteps(t, name).map((x, i) => (i + 1) + '. ' + x).join('\n');
    if (X && X.info) X.info(L('Programme C/C++ exporté pour l\'IDE Arduino'), txt);
    else alert(L('Programme C/C++ exporté pour l\'IDE Arduino') + '\n\n' + txt);
  }
  let pyErr = null;
  function pyCheck() {
    pyErr = null;
    if (sim) return;
    try { skSetup(); Sk.configure({ __future__: Sk.python3, output: () => {}, read: (x) => Sk.builtinFiles.files[x] }); Sk.compile(B().py, 'main.py', 'exec', true); } catch (e) { pyErr = errText(e, B().py); }
    showStatus();
    if (api.App.tab === 'blk' && !sim && !live) api.renderPanel();
  }
  function setPy(text) { B().py = text; if (cm) cm.dispatch({ changes: { from: 0, to: cm.state.doc.length, insert: text } }); }
  function gotoLine(n) {
    if (!cm || !n) return;
    const l = cm.state.doc.line(Math.min(Math.max(1, n), cm.state.doc.lines));
    cm.dispatch({ selection: { anchor: l.from, head: l.to }, scrollIntoView: true }); cm.focus();
  }

  // ------------------------------------------------------------------ code produit
  function mainCode(trace) {
    if (B().mode === 'python') return { code: B().py, map: [] };
    if (B().mode === 'cpp') { const r = CPP.toPython(B().cpp, CPP.boardOf(target())); return { code: r.code, map: r.map }; }
    if (!ws) return { code: '', map: [] };
    return gen(ws, { trace });
  }
  function refreshGen() {
    const pre = $('#blkGen'); if (!pre || !ws || B().mode !== 'blocs' || !B().showGen) return;
    pre.textContent = (B().showGen === 'cpp' ? genC(ws) : gen(ws)).code;
  }

  // ------------------------------------------------------------------ simulation (Skulpt)
  let sim = null; // { inp, out, cpt, tmp, lcd, oled, seg, con, stop, t0, ... }
  const newState = () => {
    const d = D();
    return { inp: Array(d.IN.length).fill(false), latch: Array(d.IN.length).fill(false), out: Array(d.OUT.length).fill(0), cpt: {}, tmp: {}, lcd: [' '.repeat(16), ' '.repeat(16)], oled: Array(8).fill(''), seg: '', con: [], pins: {}, used: { lcd: false, oled: false, seg: false }, warned: {} };
  };
  function skSetup() {
    const F = Sk.builtinFiles.files;
    F['src/lib/gd.py'] = BLKPY.SIM_GD;
    F['src/lib/time.py'] = BLKPY.SIM_TIME;
    F['src/lib/utime.py'] = 'from time import *\n';
    F['src/lib/machine.py'] = BLKPY.SIM_MACHINE;
    F['src/lib/micropython.py'] = BLKPY.SIM_MICROPYTHON;
    F['src/lib/_gdsim.js'] = 'var $builtinmodule = function (name) { return BLK._mod(); };';
  }
  function jsv(x) { return Sk.ffi.remapToJs(x); }
  function skMod() {
    const S = Sk.builtin, none = S.none.none$, f = (fn) => new S.func(fn);
    const T = (v) => (v ? S.bool.true$ : S.bool.false$);
    const st = () => sim;
    const pinIdx = (id) => {
      const d = D(), n = jsv(id);
      if (target() === 'esp8') { const k = [4, 5, 6, 7, 8, 9, 10, 11].indexOf(+n); return k >= 0 ? { k: 'in', i: k } : null; }
      let i = d.IN.indexOf(+n); if (i >= 0) return { k: 'in', i };
      i = d.OUT.indexOf(+n); if (i >= 0) return { k: 'out', i };
      return null;
    };
    return {
      ne: f(() => new S.int_(D().IN.length)),
      ns: f(() => new S.int_(D().OUT.length)),
      rd: f((i) => T(st().inp[jsv(i)])),
      wr: f((i, v) => { st().out[jsv(i)] = Sk.misceval.isTrue(v) ? 1 : 0; dirty(); return none; }),
      ms: f(() => new S.int_(Math.floor(performance.now() - st().t0))),
      sleep: f((s) => {
        const ms = Math.max(0, +jsv(s) * 1000 || 0);
        return new Sk.misceval.promiseToSuspension(new Promise((r) => { const s2 = st(); s2.wake = () => r(none); s2.timer = setTimeout(() => { s2.wake = null; r(none); }, ms); }));
      }),
      pget: f((id) => { const p = pinIdx(id), s = st(); if (!p) return new S.int_(s.pins[jsv(id)] || 0); return new S.int_(p.k === 'in' ? (s.inp[p.i] ? 0 : 1) : s.out[p.i]); }),
      pset: f((id, v) => { const p = pinIdx(id), s = st(), b = Sk.misceval.isTrue(v) ? 1 : 0; if (p && p.k === 'out') { s.out[p.i] = b; } else s.pins[jsv(id)] = b; dirty(); return none; }),
      disp: f((k, t) => { const s = st(), x = jsv(t); if (jsv(k) === 'L') { s.lcd = x.split('|'); s.used.lcd = true; } else if (jsv(k) === 'D') { s.oled = x.split('|'); s.used.oled = true; } else { s.seg = x; s.used.seg = true; } dirty(); return none; }),
      cpt: f((n, v) => { st().cpt[jsv(n)] = jsv(v); dirty(); return none; }),
      tmp: f((n, t0, d) => { const s = st(); if (jsv(t0) < 0) delete s.tmp[jsv(n)]; else s.tmp[jsv(n)] = [jsv(t0), jsv(d)]; dirty(); return none; }),
      warn: f((w) => { const s = st(), k = jsv(w); if (!s.warned[k]) { s.warned[k] = true; conLine('⚠ ' + L('{} n\'est pas simulé : le programme continue sans lui.').replace('{}', k), 'warn'); } return none; }),
      blk: f((id) => { const s = st(); s.blk = jsv(id); s.blkDirty = true; return none; }),
    };
  }
  const GDN = ['entree', 'front_montant', 'front_descendant', 'sortie', 'allumer', 'eteindre', 'inverser', 'sortie_allumee', 'attendre', 'tempo_demarrer', 'tempo_ecoulee', 'tempo_terminee', 'tempo_arreter', 'retard', 'compteur', 'compteur_ajouter', 'compteur_mettre', 'hasard', 'afficher', 'texte', 'lcd', 'oled', 'seg', 'print', 'range', 'True', 'False', 'while', 'Pin', 'time'];
  function lev(a, b) { const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, (_, i) => [i]); for (let j = 1; j <= n; j++) d[0][j] = j; for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[m][n]; }
  // conseil pour corriger les erreurs les plus fréquentes
  function hint(typ, msg, src, line) {
    const l = (src || '').split('\n')[line - 1] || '';
    if (typ === 'SyntaxError' && /^\s*(if|elif|else|while|for|def|class|try|except|finally|with)\b/.test(l) && !/:\s*(#.*)?$/.test(l)) return L('il manque les deux-points « : » à la fin de la ligne.');
    if (typ === 'SyntaxError' && (l.split('(').length !== l.split(')').length)) return L('vérifiez les parenthèses : il en manque une.');
    if (typ === 'SyntaxError' && /^\s*(if|while|elif)\b[^=!<>]*[^=!<>]=[^=]/.test(l)) return L('pour comparer, écrivez « == » (deux signes égal).');
    if (typ === 'IndentationError' || /indent/i.test(msg)) return L('les lignes d\'un même bloc doivent être décalées du même nombre d\'espaces (4 en général).');
    if (typ === 'NameError') {
      const m = String(msg).match(/name '([^']+)'/); if (!m) return '';
      const nm = m[1], best = GDN.map((g) => [g, lev(nm.toLowerCase(), g.toLowerCase())]).sort((a, b) => a[1] - b[1])[0];
      if (best && best[1] <= 2 && best[0] !== nm) return L('vouliez-vous écrire « {} » ?').replace('{}', best[0]);
      if (/^(entree|allumer|eteindre|attendre|sortie|compteur|tempo)/.test(nm) || !/from\s+gd\s+import/.test(src || '')) return L('ajoutez « from gd import * » au début du programme.');
      return L('donnez-lui une valeur avant de l\'utiliser (par exemple « {} = 0 »).').replace('{}', nm);
    }
    if (typ === 'ImportError' && /network|socket|bluetooth/.test(msg)) return L('le réseau n\'est pas simulé : essayez ce programme dans la carte.');
    return '';
  }
  function errText(e, src) {
    let line = 0, typ = '', msg = '';
    try {
      if (e && e.traceback && e.traceback.length) { const tb = e.traceback.find((x) => /main|stdin/.test(x.filename || '')) || e.traceback[0]; line = tb.lineno; }
      typ = e && e.tp$name ? e.tp$name : (e && e.constructor && e.constructor.name) || 'Erreur';
      msg = e && e.args && e.args.v && e.args.v.length ? String(jsv(e.args.v[0])) : String(e);
    } catch (x) { msg = String(e); }
    if (!line && e && e.lineno) line = e.lineno;
    const FR = { NameError: 'nom inconnu (variable non créée ou faute de frappe)', SyntaxError: 'erreur d\'écriture (syntaxe)', IndentationError: 'décalage des lignes (indentation) incorrect', TypeError: 'type de valeur incorrect', ZeroDivisionError: 'division par zéro', IndexError: 'numéro hors limites (entrée ou sortie qui n\'existe pas ?)', ImportError: 'module inconnu', ValueError: 'valeur incorrecte', AttributeError: 'fonction ou propriété inconnue', KeyError: 'clé inconnue' };
    const fr = FR[typ] ? L(FR[typ]) : typ;
    const hn = hint(typ, msg, src, line);
    return { line, text: (line ? L('Ligne {} :').replace('{}', line) + ' ' : '') + fr + (msg && msg !== 'undefined' && msg !== 'bad input' ? ' — ' + msg.replace(/ on line \d+$/, '') : '') + (hn ? ' → ' + hn : ''), typ };
  }
  let rafP = 0;
  function dirty() { if (rafP) return; rafP = requestAnimationFrame(() => { rafP = 0; paintState(); }); }
  function conLine(t, cls) { const s = sim || live; if (!s) return; s.con.push({ t, cls }); if (s.con.length > 300) { s.con.splice(0, 100); const c = $('#blkCon'); if (c) c.innerHTML = ''; } dirty(); }
  async function simStart() {
    if (!linkedReady()) return;
    if (sim) return;
    if (live) await liveStop();
    if (isC()) { cppCheck(); if (cppErr) { api.flash(L('Le programme C/C++ contient une erreur d\'écriture : corrigez-la avant de le simuler.')); gotoLine(cppErr.line); return; } }
    const prog = mainCode(B().mode === 'blocs');
    if (B().mode === 'blocs' && lastV.W.length && !confirm(L('Le programme a des avertissements (blocs marqués d\'un triangle). Lancer quand même la simulation ?'))) return;
    sim = newState(); sim.t0 = performance.now(); sim.stop = false; sim.map = prog.map; sim.mode = B().mode;
    skSetup();
    Sk.configure({
      output: (t) => { String(t).split('\n').forEach((x, i, a) => { if (i < a.length - 1 || x) conLine(x); }); },
      read: (x) => { const F = Sk.builtinFiles.files; if (F[x] === undefined) throw new Error('File not found: \'' + x + '\''); return F[x]; },
      __future__: Sk.python3, yieldLimit: 30, killableWhile: true, killableFor: true,
      // Python : la ligne en cours est surlignée (appel avant chaque instruction du programme)
      debugging: sim.mode === 'python' || sim.mode === 'cpp',
      breakpoints: (file, line) => {
        if (/^main\.py$/.test(file) && sim) { const n = sim.mode === 'cpp' ? CPP.lineOf(sim.map, line) : line; if (n) { sim.line = n; sim.lineDirty = true; } }
        return true;
      },
    });
    api.renderPanel(); paintToolbar();
    const s = sim;
    try {
      await Sk.misceval.asyncToPromise(() => Sk.importMainWithBody('main', false, prog.code, true), { '*': () => { if (s.stop) throw new Error('GDSTOP'); } });
      if (!s.stop) conLine(L('Fin du programme.'), 'ok');
    } catch (e) {
      if (!(e && e.message === 'GDSTOP') && !(e && e.tp$name === 'SystemExit')) {
        let er = errText(e, prog.code);
        // C/C++ : numéro de ligne du programme C/C++ (le Python produit n'est pas montré)
        if (s.mode === 'cpp') { const pl = er.line, cl = CPP.lineOf(s.map, pl); er = errText(e, ''); const pre = pl ? L('Ligne {} :').replace('{}', pl) + ' ' : ''; er.text = (cl ? L('Ligne {} :').replace('{}', cl) + ' ' : '') + (er.typ === 'IndexError' ? L('case hors du tableau (numéro trop grand ou négatif)') : er.text.slice(pre.length)); er.line = cl; }
        s.err = er; conLine('✖ ' + er.text, 'err');
        if (s.mode === 'blocs' && er.line && s.map[er.line - 1] && ws) { ws.highlightBlock(s.map[er.line - 1]); }
        if ((s.mode === 'python' || s.mode === 'cpp') && er.line) gotoLine(er.line);
      } else if (e && e.tp$name === 'SystemExit') conLine(L('Programme arrêté par le bloc « arrêter le programme ».'), 'ok');
    }
    s.ended = true; if (ws && s.mode === 'blocs' && !s.err) ws.highlightBlock(null);
    paintToolbar(); dirty();
  }
  function simStop() {
    if (!sim) return;
    sim.stop = true; clearTimeout(sim.timer); if (sim.wake) sim.wake();
    if (ws) ws.highlightBlock(null);
    runLine(0); setTimeout(() => animBlocks(null), 0);
    sim = null; api.renderPanel(); paintToolbar();
  }
  // surbrillance du bloc en cours (simulation des blocs) ou de la ligne en cours (simulation du Python)
  setInterval(() => {
    if (sim && sim.blkDirty && ws && sim.mode === 'blocs' && !sim.ended) { sim.blkDirty = false; ws.highlightBlock(sim.blk); }
    if (sim && sim.lineDirty && cm && (sim.mode === 'python' || sim.mode === 'cpp') && !sim.ended) { sim.lineDirty = false; runLine(sim.line); }
  }, 120);
  function runLine(n) {
    const box = $('#blkPy'); if (!cm || !box) return;
    box.classList.toggle('blkrun', !!n);
    if (!n) return;
    const l = cm.state.doc.line(Math.min(Math.max(1, n), cm.state.doc.lines));
    cm.dispatch({ selection: { anchor: l.from }, scrollIntoView: true });
  }
  // ------------------------------------------------------------------ animation des blocs (comme le GRAFCET animé)
  // conditions vraies en vert, sorties allumées en jaune, d'après l'état simulé ou reçu de la carte
  const ANIM = ['gd_entree', 'gd_sortie_etat', 'gd_tempo_fin', 'gd_compare', 'gd_logique', 'gd_non', 'gd_bool', 'gd_sortie_set', 'gd_sortie_val'];
  function condVal(b, s) {
    if (!b) return null;
    const f = (n) => b.getFieldValue(n), num = (n) => { const t = b.getInputTargetBlock(n); return t ? numVal(t, s) : null; };
    switch (b.type) {
      case 'gd_entree': return !!s.inp[+f('N') - 1];
      case 'gd_sortie_etat': return !!s.out[+f('N') - 1];
      case 'gd_bool': return f('V') === 'True';
      case 'gd_tempo_fin': { const v = s.tmp[f('T')]; if (!v) return false; const e = v[2] ? v[0] : Math.min(v[1], performance.now() - s.t0 - v[0]); return e >= v[1]; }
      case 'gd_non': { const v = condVal(b.getInputTargetBlock('A'), s); return v == null ? null : !v; }
      case 'gd_logique': { const a = condVal(b.getInputTargetBlock('A'), s), c = condVal(b.getInputTargetBlock('B'), s); if (a == null || c == null) return null; return f('OP') === 'and' ? a && c : a || c; }
      case 'gd_compare': { const a = num('A'), c = num('B'); if (a == null || c == null) return null; return { EQ: a === c, NE: a !== c, LT: a < c, LE: a <= c, GT: a > c, GE: a >= c }[f('OP')]; }
    }
    return null;
  }
  function numVal(b, s) {
    if (b.type === 'gd_nombre') return +b.getFieldValue('V');
    if (b.type === 'gd_cpt_val') { const v = s.cpt[b.getFieldValue('K')]; return v == null ? 0 : +v; }
    if (b.type === 'gd_tempo_val') { const v = s.tmp[b.getFieldValue('T')]; if (!v) return 0; return (v[2] ? v[0] : Math.min(v[1], performance.now() - s.t0 - v[0])) / 1000; }
    return null;
  }
  function animBlocks(s) {
    if (!ws || B().mode !== 'blocs') return;
    ws.getAllBlocks(false).forEach((b) => {
      if (!ANIM.includes(b.type)) return;
      const r = b.getSvgRoot && b.getSvgRoot(); if (!r) return;
      let on = null, out = false;
      if (s) {
        if (b.type === 'gd_sortie_val' || (b.type === 'gd_sortie_set' && b.getFieldValue('A') !== 'off')) out = !!s.out[+b.getFieldValue('N') - 1];
        else on = condVal(b, s);
      }
      r.classList.toggle('gdT', on === true); r.classList.toggle('gdF', on === false); r.classList.toggle('gdO', out);
    });
  }

  // ------------------------------------------------------------------ transfert et supervision par le câble USB
  let live = null; // { port, io, reader, con, inp, out, ... }
  // étapes de mise en supervision déjà faites pendant cette séance (par projet)
  const sess = new WeakMap();
  const SS = () => { const m = api.App.model; if (!sess.has(m)) sess.set(m, {}); return sess.get(m); };
  function liveInfo() { return live ? { at: live.at, t0: live.t0, board: BNAME[target()] } : null; }
  function blkSteps() {
    const t = target(), ss = SS(), frames = !!(live && live.at && Date.now() - live.at < 3000), conn = !!live;
    const S = [{ t: 'Choisir la carte', sub: BNAME[t], done: true }];
    if (cppOut()) {
      S.push({ t: 'Cliquer sur « ⬇ Exporter pour l\'IDE Arduino »', sub: 'un fichier .zip avec le programme (.ino) et la bibliothèque gd.h', done: !!ss.exported || frames },
        { t: 'Ouvrir le programme avec l\'IDE Arduino et le téléverser dans la carte', sub: 'puis fermer le moniteur série de l\'IDE Arduino (il occupe le port)', done: frames },
        { t: 'Cliquer sur « 📡 Superviser » et choisir le port de la carte', done: conn },
        { t: 'Supervision : la carte envoie son état', sub: conn && !frames ? 'connecté, en attente des trames…' : '', done: frames });
      return { steps: S };
    }
    S.push({ t: 'Brancher la carte sur l\'ordinateur avec un câble USB', sub: 'Chrome, Edge ou la version installée de GRAFCET DUO', done: conn || !!ss.xfer });
    if (PY.isESP(t)) S.push({ t: 'MicroPython dans la carte (une seule fois)', sub: 'proposé tout seul au premier transfert s\'il manque', done: !!ss.xfer || frames, opt: true });
    if (t === 'pico') S.push({ t: 'MicroPython dans le Pico (une seule fois)', sub: 'fichier .uf2 de micropython.org, à glisser sur le Pico branché avec BOOTSEL appuyé', done: !!ss.xfer || frames, opt: true });
    S.push({ t: 'Cliquer sur « ⬆ Transférer dans la carte » et choisir le port', sub: 'si le programme est déjà dans la carte : « 📡 Superviser »', done: !!ss.xfer || frames },
      { t: 'Supervision : la carte envoie son état', sub: conn && !frames ? 'connecté, en attente des trames…' : 'démarre toute seule après le transfert', done: frames });
    return { steps: S, note: isC() ? 'Le programme C/C++ est traduit automatiquement en MicroPython pour la carte. Pour le compiler en vrai C/C++ : « ⬇ IDE Arduino ».' : '' };
  }
  let xferring = false;
  async function transfer(again, port0) {
    if (xferring) return; // un transfert est déjà en cours
    xferring = true;
    try { await transfer1(again, port0); } finally { xferring = false; }
  }
  async function transfer1(again, port0) {
    if (!linkedReady()) return;
    // C/C++ : fichier (croquis) pour l'IDE Arduino, qui compile et téléverse le programme
    if (cppOut()) { exportCpp(); return; }
    if (target() === 'uno') { api.flash(L('L\'Arduino Uno ne peut pas recevoir de programme Python (il n\'a pas MicroPython) : programmez-le avec les blocs ou en C/C++.')); return; }
    if (!('serial' in navigator)) { api.flash(L('Le transfert par USB demande Google Chrome ou Microsoft Edge (ou la version installée de GRAFCET DUO).')); return; }
    if (B().mode === 'blocs' && lastV.W.length && !confirm(L('Le programme a des avertissements (blocs marqués d\'un triangle). Transférer quand même ?'))) return;
    if (B().mode === 'python' && pyErr && !confirm(L('Le programme Python a une erreur d\'écriture. Transférer quand même ?'))) return;
    if (isC()) { cppCheck(); if (cppErr) { api.flash(L('Le programme C/C++ contient une erreur d\'écriture : corrigez-la avant de le transférer (ou « ⬇ IDE Arduino » pour le compiler avec l\'IDE Arduino).')); gotoLine(cppErr.line); return; } }
    if (sim) simStop();
    let port = port0;
    if (!port) { try { port = await navigator.serial.requestPort(); } catch (e) { api.flash(L('Aucun port choisi.') + ' ' + (e && e.name || '')); return; } }
    if (live) await liveStop();
    if (api.releaseSerial) await api.releaseSerial(); // supervision du GRAFCET encore connectée : port libéré
    const t = target(), esp = PY.isESP(t);
    let main = mainCode(false).code;
    if (B().mode === 'python' && !/^\s*(from\s+gd\s+import|import\s+gd)\b/m.test(main)) main = 'import gd  # GRAFCET DUO : supervision (état des entrées / sorties)\n' + main;
    const files = { 'gd.py': BLKPY.hw(t, B().disp[t]) };
    busy(0, L('Préparation…'));
    const X = api.xferUI; if (X) X.open(t);
    try {
      await PY.transferPico(port, main, (f, txt) => { busy(f, txt); if (X) X.prog(f, txt); }, esp, files, t);
      busy(-1, '');
      SS().xfer = true;
      api.flash(L('✔ Programme transféré : il démarre tout seul à chaque mise sous tension.'));
      if (X) X.ok('✔ Programme transféré : il démarre tout seul à chaque mise sous tension.');
      await liveStart(port);
    } catch (e) {
      busy(-1, '');
      const m = String(e && e.message || e);
      if (/^BOARD/.test(m)) { const msg = L('La carte branchée ({}) n\'est pas celle choisie dans la liste « Carte » : choisissez la bonne carte (par exemple « Automate ESP32-S3 8 entrées / 8 relais » pour l\'automate), puis recommencez.').replace('{}', m.slice(6) || '?'); api.flash(msg); if (X) X.fail(msg); return; }
      if (/^REPL/.test(m) && !e.noMpy) { const msg = 'La communication avec MicroPython a été interrompue pendant le transfert. Reconnectez la carte puis réessayez, sans réinstaller MicroPython.'; api.flash(L(msg)); if (X) X.fail(msg, e.seen); return; }
      api.flash(again && /^OPEN/.test(m) ? L('✔ MicroPython est installé. Cliquez maintenant sur « Transférer » et choisissez à nouveau le port (s\'il n\'apparaît plus, débranchez puis rebranchez la carte).')
        : /^OPEN/.test(m) ? L('Le port USB est occupé : fermez les autres logiciels (Thonny, IDE Arduino, autre onglet) puis recommencez.')
        : /^REPL/.test(m) ? (esp ? L('La carte ne répond pas en MicroPython : il n\'est pas encore installé dans cette carte, ou un autre logiciel occupe le port. MicroPython est fourni avec GRAFCET DUO.') : L('La carte ne répond pas en MicroPython : installez d\'abord MicroPython (onglet « Transfert / supervision », bouton « Installer MicroPython »).'))
          : /^PY /.test(m) ? L('Erreur dans la carte :') + ' ' + m.slice(3) : L('Le transfert a échoué :') + ' ' + m);
      // ESP32 sans MicroPython : installation proposée tout de suite (fourni avec GRAFCET DUO), puis transfert
      if (esp && e.noMpy && /^REPL/.test(m) && !again && api.mpyAsk && ESPF.FW[t] && ESPF.FW[t].builtin) {
        api.mpyAsk({ builtin: true, t, port, noMpy: true, seen: e.seen || '', blocked: !!e.blocked,
          hook: (f, txt) => { if (f < 0) { busy(-1, ''); if (txt) api.flash(L(txt)); } else busy(f, L(txt)); },
          after: (p) => transfer(true, p) });
      } else if (X) X.fail(m.startsWith('REPL') ? 'La carte ne répond pas en MicroPython : il n\'est pas encore installé dans cette carte, ou un autre logiciel occupe le port. MicroPython est fourni avec GRAFCET DUO.' : /^OPEN/.test(m) ? 'Le port USB est occupé : fermez les autres logiciels (Thonny, IDE Arduino, autre onglet) puis recommencez.' : 'Le transfert a échoué :' + ' ' + m, e.seen);
    }
  }
  function busy(f, txt) { const b = $('#blkBusy'); if (!b) return; if (f < 0) { b.style.display = 'none'; return; } b.style.display = ''; b.querySelector('i').style.width = Math.round(f * 100) + '%'; b.querySelector('span').textContent = txt; }
  async function liveStart(port) {
    if (sim) simStop();
    if (!port) { if (!('serial' in navigator)) return; try { port = await navigator.serial.requestPort(); } catch (e) { return; } }
    if (api.releaseSerial) await api.releaseSerial();
    try { await PY.portOpen(port, { baudRate: 115200 }); } catch (e) { api.flash(L('Le port USB est occupé : fermez les autres logiciels (Thonny, IDE Arduino, autre onglet) puis recommencez.')); return; }
    if (PY.isESP(target())) { try { await port.setSignals({ dataTerminalReady: true, requestToSend: true }); } catch (e) { /* rien */ } }
    else if (target() === 'pico') { try { await port.setSignals({ dataTerminalReady: true }); } catch (e) { /* rien */ } } // USB du Pico (C/C++) : envoie seulement si DTR
    live = Object.assign(newState(), { port, at: 0, t0: Date.now(), buf: '' });
    api.renderPanel(); paintToolbar();
    const L2 = live, dec = new TextDecoder();
    try {
      L2.reader = port.readable.getReader();
      PY.portHold(port, () => liveStop());
      for (;;) {
        const { value, done } = await L2.reader.read();
        if (done) break;
        L2.buf += dec.decode(value, { stream: true });
        let i;
        while ((i = L2.buf.indexOf('\n')) >= 0) { const l = L2.buf.slice(0, i).replace(/\r$/, ''); L2.buf = L2.buf.slice(i + 1); onLine(L2, l); }
      }
    } catch (e) { /* débranché */ }
    try { L2.reader.releaseLock(); } catch (e) { /* rien */ }
    if (live === L2) { await PY.portClose(port, null); live = null; api.renderPanel(); paintToolbar(); }
  }
  function onLine(s, l) {
    if (l.startsWith('B;')) {
      const first = !s.at || Date.now() - s.at > 3000;
      s.at = Date.now();
      if (first) setTimeout(() => { if (live === s) api.renderPanel(); }, 0);
      const kv = {}; l.slice(2).split(';').forEach((p) => { const k = p.indexOf('='); if (k > 0) kv[p.slice(0, k)] = p.slice(k + 1); });
      if (kv.I) s.inp = kv.I.split('').map((c) => c === '1');
      if (kv.O) s.out = kv.O.split('').map((c) => +c);
      s.boardF = kv.F === '1';
      s.cpt = {}; (kv.C || '').split(',').filter(Boolean).forEach((x) => { const [k, v] = x.split(':'); s.cpt[k] = v; });
      s.tmp = {}; (kv.T || '').split(',').filter(Boolean).forEach((x) => { const [k, v] = x.split(':'); const [a, b] = (v || '').split('/'); s.tmp[k] = [+a, +b, true]; });
      if (kv.L != null) { s.lcd = kv.L.split('|'); if (kv.L.trim() !== '|') s.used.lcd = s.used.lcd || /\S/.test(kv.L.replace('|', '')); }
      if (kv.S != null) { s.seg = kv.S; s.used.seg = s.used.seg || !!kv.S; }
      if (kv.D != null) { s.oled = kv.D.split('|'); s.used.oled = s.used.oled || /\S/.test(kv.D.replace(/\|/g, '')); }
      dirty(); return;
    }
    if (/^G;X=/.test(l)) {
      // trame d'un programme GRAFCET : la carte contient le programme de l'onglet GRAFCET, pas celui-ci
      if (!s.gNote) { s.gNote = true; conLine('⚠ ' + L('La carte contient un programme GRAFCET (onglet GRAFCET) : cliquez sur « ⬆ Transférer dans la carte » pour envoyer ce programme-ci.'), 'warn'); }
      return;
    }
    if (/^GD;ERREUR=/.test(l)) { conLine('⚠ ' + L('Afficheur ou relais absent :') + ' ' + l.slice(10), 'warn'); return; }
    if (/^GD;/.test(l) || l === '' || /^(MPY:|raw REPL|>>>|ets |rst:|boot:|load:|entry |configsip|clk_drv|mode:|ESP-ROM|SPIWP|Build:|I \(\d)/.test(l)) return;
    if (/^Traceback|^\s+File "|Error:|Exception/.test(l)) { conLine(l, 'err'); return; }
    conLine(l);
  }
  async function liveStop() {
    const s = live; if (!s) return;
    if (s.force) { clearInterval(s.forceTimer); await send(s, 'GDF0'); }
    live = null; animBlocks(null);
    await PY.portClose(s.port, s.reader);
    api.renderPanel(); paintToolbar();
  }

  // ------------------------------------------------------------------ vue (barre, blocs / Python)
  function viewHTML() {
    return '<div class="blkbar">' +
      '<div class="seg2"><button id="blkModeB" data-m="blocs">🧩 ' + esc(L('Blocs')) + '</button><button id="blkModeP" data-m="python">🐍 Python</button><button id="blkModeC" data-m="cpp">⚙ C/C++</button></div>' +
      '<label class="small">' + esc(L('Carte')) + ' <select id="blkTarget">' + BOARDS.map((t) => '<option value="' + t + '">' + esc(L(BNAME[t])) + '</option>').join('') + '</select></label>' +
      '<span class="sp"></span>' +
      '<button id="blkSim" class="pri">▶ ' + esc(L('Simuler')) + '</button><button id="blkStop">■ ' + esc(L('Arrêter')) + '</button>' +
      '<button id="blkXfer"></button><button id="blkExp" title="' + esc(L('Programme C/C++ (fichier .ino et bibliothèque gd.h) à compiler et téléverser avec l\'IDE Arduino')) + '">⬇ ' + esc(L('IDE Arduino')) + '</button><button id="blkLive">📡 ' + esc(L('Superviser')) + '</button>' +
      '<span class="sp"></span>' +
      '<button id="blkGenB" title="' + esc(L('Voir le Python produit par les blocs')) + '">{ } Python</button><button id="blkToPy" title="' + esc(L('Copier le Python des blocs dans l\'éditeur Python pour le modifier')) + '">→ 🐍</button>' +
      '<button id="blkGenC" title="' + esc(L('Voir le C/C++ (Arduino) produit par les blocs')) + '">{ } C++</button><button id="blkToC" title="' + esc(L('Copier le C/C++ des blocs dans l\'éditeur C/C++ pour le modifier')) + '">→ C++</button>' +
      '<button id="blkFromG" title="' + esc(L('Refaire le programme (blocs, Python ou C/C++) à partir du GRAFCET du projet ; il suivra ensuite les modifications du GRAFCET')) + '">⟲ ' + esc(L('Depuis le GRAFCET')) + '</button>' +
      '<button id="blkToL" title="' + esc(L('Traduire ce programme (blocs ou Python) en ladder, dans ce projet (le programme par blocs est conservé)')) + '">→ Ladder</button>' +
      '<span class="sp"></span><label class="small">' + esc(L('À côté')) + ' <select id="blkSide"><option value="">—</option><option value="grafcet">GRAFCET</option><option value="ladder">Ladder</option><option value="po">' + esc(L('Partie opérative')) + '</option></select></label>' +
      '</div><div class="xfer" id="blkBusy" style="display:none"><i></i><span></span></div>' +
      '<div class="blkmain"><div id="blkWs" class="notr"></div><pre id="blkGen" class="notr"></pre><div id="blkPy" class="notr"></div>' +
      '<div id="blkSidePane" class="blkside"><div class="blkside-h"><b id="blkSideT"></b><span class="sp"></span><button id="blkSideEd">✎ ' + esc(L('Modifier')) + '</button></div><div class="zwrap zauto" id="blkSideZ"><div class="zscroll" id="blkSideV"></div></div></div></div>';
  }
  let built = false;
  function build() {
    const v = $('#vBlk'); if (!v || built) return;
    v.innerHTML = viewHTML(); built = true;
    $('#blkModeB').onclick = () => setMode('blocs');
    $('#blkModeP').onclick = () => setMode('python');
    $('#blkModeC').onclick = () => setMode('cpp');
    $('#blkExp').onclick = () => exportCpp();
    $('#blkTarget').onchange = (e) => { B().target = e.target.value; B().tSync = e.target.value; api.App.model.mapping.target = e.target.value === 'uno' ? 'arduino' : e.target.value; if(api.App.model.blkLink){const r=fromGrafcet();if(r.error)api.flash(r.error);else api.App.model.blkKey=api.gKey(api.App.model);} api.save(); if (ws) { ws.getAllBlocks(false).forEach((b) => b.render && b.render()); } check(); layout(); if (B().mode === 'cpp') cppCheck(); else if (B().mode === 'python') api.renderPanel(); };
    $('#blkSim').onclick = simStart;
    $('#blkStop').onclick = () => { simStop(); liveStop(); };
    $('#blkXfer').onclick = () => transfer();
    $('#blkLive').onclick = () => (live ? liveStop() : liveStart());
    $('#blkFromG').onclick = fromGrafcetUI;
    $('#blkSide').onchange = (e) => { B().side = e.target.value; api.save(); layout(); if (ws) Blockly.svgResize(ws); };
    if (window.GDZoom) GDZoom.attach($('#blkSideZ'), 'blkSide');
    $('#blkSideEd').onclick = () => { if (api.openTab) api.openTab(B().side === 'ladder' ? 'ladder' : B().side === 'po' ? 'po' : 'grafcet'); };
    $('#blkToL').onclick = () => convert('ladder');
    $('#blkGenB').onclick = () => { B().showGen = B().showGen && B().showGen !== 'cpp' ? false : 'py'; layout(); refreshGen(); };
    $('#blkGenC').onclick = () => { B().showGen = B().showGen === 'cpp' ? false : 'cpp'; layout(); refreshGen(); };
    $('#blkToC').onclick = () => {
      if (!ws) return;
      if (B().cpp && B().cpp.trim() && B().cpp !== CPP_START && !confirm(L('Remplacer le programme de l\'éditeur C/C++ par celui des blocs ?'))) return;
      const code = genC(ws).code; B().cpp = code; cmFor = null; setMode('cpp'); setCpp(code);
    };
    $('#blkToPy').onclick = () => {
      if (!ws) return;
      if (B().py && B().py.trim() && B().py !== BLKPY.START && !confirm(L('Remplacer le programme de l\'éditeur Python par celui des blocs ?'))) return;
      const code = gen(ws).code; B().py = code; cmFor = null; setMode('python'); setPy(code);
    };
  }
  function setMode(m) {
    if (sim) simStop();
    const prev = B().mode;
    if (m !== prev && (m === 'python' || m === 'cpp')) syncText(m, prev);
    B().mode = m; api.save(); render(); api.renderPanel(); showStatus();
  }
  // onglets Python et C/C++ : ils montrent la traduction des blocs, sauf si le texte a été retouché à la main
  function syncText(m, prev) {
    const b = B(), k = m === 'python' ? 'py' : 'cpp', start = m === 'python' ? BLKPY.START : CPP_START;
    // les blocs sont la référence si on vient des blocs, ou si le texte quitté est encore leur traduction
    const fromBlk = prev === 'blocs' || (prev === 'python' && b.py === b.pyAuto) || (prev === 'cpp' && b.cpp === b.cppAuto);
    if (!fromBlk) return;
    const w = ws || headlessWs(); let code;
    try { code = m === 'python' ? gen(w).code : genC(w).code; } catch (e) { return; } finally { if (w !== ws) w.dispose(); }
    const cur = b[k] || '';
    if (cur !== code) {
      const untouched = !cur.trim() || cur === start || cur === b[k + 'Auto'];
      if (!untouched && !confirm(m === 'python' ? L('Le Python a été modifié à la main et ne correspond plus aux blocs. Le remplacer par la traduction des blocs ? (Annuler : garder votre Python.)') : L('Le C/C++ a été modifié à la main et ne correspond plus aux blocs. Le remplacer par la traduction des blocs ? (Annuler : garder votre C/C++.)'))) return;
      b[k] = code;
    }
    b[k + 'Auto'] = code;
  }
  function layout() {
    const b = B(), m = b.mode;
    $('#blkModeB').classList.toggle('on', m === 'blocs'); $('#blkModeP').classList.toggle('on', m === 'python'); $('#blkModeC').classList.toggle('on', m === 'cpp');
    $('#blkWs').style.display = m === 'blocs' ? '' : 'none';
    $('#blkPy').style.display = m === 'python' || m === 'cpp' ? '' : 'none';
    $('#blkGen').style.display = m === 'blocs' && b.showGen ? '' : 'none';
    ['#blkGenB', '#blkToPy', '#blkGenC', '#blkToC'].forEach((id) => { $(id).style.display = m === 'blocs' ? '' : 'none'; });
    // traduction en GRAFCET / ladder : depuis les blocs ou le Python (pas depuis le C/C++)
    $('#blkToL').style.display = m === 'cpp' ? 'none' : '';
    $('#blkFromG').style.display = api.App.model.steps && api.App.model.steps.length ? '' : 'none';
    // GRAFCET ou ladder du projet affiché à côté du programme
    if (b.side == null) b.side = api.App.model.steps && api.App.model.steps.length ? 'grafcet' : PO.hasDevices() ? 'po' : '';
    $('#blkSide').value = b.side;
    $('#blkSidePane').style.display = b.side ? '' : 'none';
    $('#blkSideZ').classList.toggle('zauto', b.side !== 'po');
    if (b.side === 'po') {
      $('#blkSideT').textContent = L('PARTIE OPÉRATIVE');
      if (!PO.hasDevices()) $('#blkSideV').innerHTML = '<p class="small" style="padding:10px">' + esc(L('Ce projet n\'a pas encore de partie opérative : créez-la dans l\'onglet « Partie opérative ».')) + '</p>';
      else { if (!$('#blkPoSvg')) { $('#blkSideV').innerHTML = '<svg id="blkPoSvg" xmlns="http://www.w3.org/2000/svg"></svg>'; PO.bindPane($('#blkPoSvg'), { active: () => !!(sim || live), kick: poKick }); } poRun(); }
    } else if (b.side) {
      const sv = api.sideView ? api.sideView(b.side) : '';
      $('#blkSideT').textContent = b.side === 'ladder' ? 'LADDER' : 'GRAFCET';
      $('#blkSideV').innerHTML = sv || '<p class="small" style="padding:10px">' + esc(L(b.side === 'ladder' ? 'Pas encore de programme ladder dans ce projet.' : 'Le GRAFCET de ce projet est encore vide.')) + '</p>';
    }
    $('#blkFromG').classList.toggle('on', !!api.App.model.blkLink);
    $('#blkGenB').classList.toggle('on', !!b.showGen && b.showGen !== 'cpp'); $('#blkGenC').classList.toggle('on', b.showGen === 'cpp');
    $('#blkExp').style.display = m !== 'python' && target() !== 'uno' ? '' : 'none';
    const xb = $('#blkXfer'), co = cppOut();
    xb.textContent = co ? '⬇ ' + L('Exporter pour l\'IDE Arduino') : '⬆ ' + L('Transférer dans la carte');
    xb.title = co ? L('Crée le dossier du programme C/C++ (fichier .ino et bibliothèque gd.h, dans un .zip) à ouvrir avec l\'IDE Arduino, qui le compile et le transfère dans la carte') : '';
    $('#blkTarget').value = b.target;
    if (ws) Blockly.svgResize(ws);
  }
  function paintToolbar() {
    if (!built) return;
    $('#blkSim').disabled = !!sim; $('#blkStop').disabled = !sim && !live;
    $('#blkXfer').disabled = !!sim; $('#blkLive').disabled = !!sim;
    $('#blkLive').textContent = live ? '⏏ ' + L('Arrêter la supervision') : '📡 ' + L('Superviser');
    $('#blkLive').title = live ? L('Arrêter la supervision et libérer le port') : L('Se connecter à la carte qui contient déjà le programme, sans le transférer à nouveau');
    $('#blkTarget').disabled = !!sim || !!live;
    $('#blkLive').classList.toggle('on', !!live); $('#blkSim').classList.toggle('on', !!sim);
  }
  function render() {
    build(); if (!built) return;
    layout();
    const b = B();
    if (b.mode === 'blocs') { if (!ws || wsFor !== b) requestAnimationFrame(() => { makeWs(); layout(); }); else Blockly.svgResize(ws); }
    else makeCm();
    paintToolbar();
  }
  function relang() {
    if (!built) return;
    const v = $('#vBlk'); built = false; if (ws) { B().ws = Blockly.serialization.workspaces.save(ws); ws.dispose(); ws = null; }
    cmFor = null; cm = null; v.innerHTML = '';
    if (api.App.tab === 'blk') render();
  }

  // ------------------------------------------------------------------ le projet contient-il un programme (blocs, Python ou C/C++) écrit par l'élève ?
  // (le programme d'exemple posé à la première visite de l'onglet ne compte pas)
  const shape = (o) => (Array.isArray(o) ? o.map(shape) : o && typeof o === 'object' ? Object.keys(o).filter((k) => !/^(id|x|y|variables|languageVersion)$/.test(k)).sort().reduce((r, k) => { r[k] = shape(o[k]); return r; }, {}) : o);
  function hasContent(m) {
    const b = m && m.blk;
    if (!b) return false;
    if ((b.py && b.py !== BLKPY.START) || (b.cpp && b.cpp !== CPP_START)) return true;
    return !!b.ws && JSON.stringify(shape(b.ws)) !== JSON.stringify(shape(START_WS));
  }
  // le programme contient-il « attendre » (séquentiel) ?
  function hasWait(src) {
    const seen = new Set(), stack = src.getTopBlocks(true).slice();
    while (stack.length) {
      const b = stack.pop(); if (!b || seen.has(b)) continue; seen.add(b);
      if (/^gd_(attendre|attendre_que|stop)$/.test(b.type)) return true;
      if (b.getNextBlock) stack.push(b.getNextBlock());
      (b.inputList || []).forEach((i) => { const t = i.connection && i.connection.targetBlock(); if (t) stack.push(t); });
    }
    return false;
  }
  // espace de blocs sans affichage (onglet pas encore ouvert) pour traduire le programme enregistré
  function headlessWs() {
    locale(); defineAll();
    const w = new Blockly.Workspace();
    try { Blockly.serialization.workspaces.load(B().ws || START_WS, w); } catch (e) { Blockly.serialization.workspaces.load(START_WS, w); }
    return w;
  }
  // ------------------------------------------------------------------ traduction en GRAFCET ou en ladder (dans le projet courant)
  function convert(kind) {
    let src = ws;
    if (B().mode === 'python') {
      // Python : traduit à partir des fonctions de GRAFCET DUO (entree, allumer, attendre…)
      try { src = BLKCONV.fromPython(B().py); } catch (e) { api.flash(L('Le programme Python contient une erreur d\'écriture : corrigez-la avant de le traduire.')); return; }
    } else if (B().mode === 'cpp') { api.flash(L('Le programme C/C++ ne se traduit pas en GRAFCET ou en ladder : utilisez les blocs ou le Python.')); return; }
    else if (!src) src = headlessWs();
    // variables (X0, FT1… d'un programme fait à partir du GRAFCET) : pas de traduction fidèle en ladder
    if (src.getAllBlocks(false).some((b) => /^variables_/.test(b.type))) {
      if (src !== ws) src.dispose();
      api.flash(L('Ce programme utilise des variables : il ne se traduit pas en ladder. S\'il vient du GRAFCET, utilisez « Ladder direct », qui part du GRAFCET.'));
      return;
    }
    const ctx = { ioName, target: target(), title: api.App.model.title && !/^Nouveau/.test(api.App.model.title) ? api.App.model.title : L('Programme par blocs'), L };
    let r;
    if (kind === 'ladder') r = BLKCONV.toLadder(src, ctx);
    else if (!hasWait(src)) {
      // programme cyclique (sans « attendre ») : on passe par le ladder, puis ladder → GRAFCET (étapes = états des mémoires)
      const l = BLKCONV.toLadder(src, ctx);
      if (l.error) r = BLKCONV.toGrafcet(src, ctx);
      else {
        const g = LD2G.translate({ title: ctx.title, lang: 'ladder', ld: l.model.ld, mapping: l.model.mapping }, L);
        if (g.error) r = BLKCONV.toGrafcet(src, ctx);
        else { g.model.mapping = l.model.mapping; r = { model: g.model, warnings: l.warnings.concat(g.warnings) }; }
      }
    } else r = BLKCONV.toGrafcet(src, ctx);
    if (r.error) { api.flash(r.error); return; }
    if (r.warnings.length && !confirm(L('Traduction partielle :') + '\n\n• ' + r.warnings.map((w) => w.msg).join('\n• ') + '\n\n' + L('Utiliser quand même le résultat ?'))) return;
    api.applyConverted(r.model);
  }
  // ------------------------------------------------------------------ partie opérative à côté du programme : animée par la simulation
  // des blocs / du Python / du C/C++ ou par la carte en supervision ; ses boutons et capteurs commandent les entrées
  const normN = (x) => String(x || '').trim().replace(/\s+/g, '_');
  function ioIdx(kind, name) {
    const m = String(name).match(kind === 'in' ? /^E(\d+)$/ : /^S(\d+)$/); if (m) return +m[1] - 1;
    const io = B().io[kind] || {}; const k = Object.keys(io).find((x) => normN(io[x]) === name);
    return k ? +k - 1 : -1;
  }
  let poRaf = 0, poT = 0, poWarn = 0;
  function poState() { return sim || live || null; }
  function poProbe(s) {
    if (!s) return null;
    const vals = new Proxy({}, { get: (o, n) => { const i = ioIdx('out', n); return i >= 0 ? !!s.out[i] : false; } });
    return { vals, X: new Set(), inputs: {} };
  }
  function poSync(pressed) {
    const s = poState(); if (!s) return;
    const sn = PO.senses();
    Object.keys(sn).forEach((n) => {
      const i = ioIdx('in', n); if (i < 0) return; const v = !!sn[n];
      if (sim && s === sim) { if (!!s.inp[i] !== v) { s.inp[i] = v; dirty(); } }
      else if (live && s === live) {
        if (!s.force) { if (pressed && Date.now() - poWarn > 5000) { poWarn = Date.now(); api.flash(L('Pour que la partie opérative commande la carte, choisissez « Entrées virtuelles (forçage) » dans le panneau de droite.')); } return; }
        s.poWant = s.poWant || []; if (s.poWant[i] === v) return; s.poWant[i] = v; forceIn(s, i, v);
      }
    });
  }
  function poKick(pressed) { poSync(pressed); }
  function poRun() {
    if (poRaf) return;
    poT = performance.now();
    const frame = (t) => {
      poRaf = 0;
      if (api.App.tab !== 'blk' || B().side !== 'po' || !$('#blkPoSvg')) return;
      const dt = Math.min(100, t - poT); poT = t;
      const s = poState(), probe = poProbe(s);
      if (s) { PO.step(dt, { inputs: {}, vals: probe.vals, X: new Set() }, false); poSync(false); }
      PO.renderPane($('#blkPoSvg'), probe);
      poRaf = requestAnimationFrame(frame);
    };
    poRaf = requestAnimationFrame(frame);
  }
  // ------------------------------------------------------------------ GRAFCET → blocs : le programme (blocs, Python, C/C++) suit le GRAFCET du projet
  // repère du programme produit : une retouche à la main (blocs, Python ou C/C++) arrête le suivi
  function blkCode() { const w = ws || headlessWs(); const c = gen(w).code; if (w !== ws) w.dispose(); return c; }
  function markGen() { const b = B(); b.genKey = { b: blkCode(), py: b.py, c: b.cpp }; }
  function edited() {
    const b = B(), g = b.genKey;
    if (!g) return false;
    const body=s=>String(s||'').replace(/^#[^\n]*\n# Carte :[^\n]*\n/,'');
    return b.mode === 'python' ? b.py !== g.py && b.py !== b.pyAuto : b.mode === 'cpp' ? b.cpp !== g.c && b.cpp !== b.cppAuto : body(blkCode()) !== body(g.b);
  }
  function linkCheck() { const m = api.App.model; if (m.blkLink && edited()) { m.blkLink = false; api.flash(L('Programme retouché à la main : il ne suit plus les modifications du GRAFCET (« ⟲ Depuis le GRAFCET » pour le refaire).')); } }
  function linkedReady() {
    const m=api.App.model;
    if(!m.blkLink||m.blkKey===api.gKey(m))return true;
    if(edited()){m.blkLink=false;api.save();return true;}
    const r=fromGrafcet();
    if(r.error){api.flash(r.error+' — '+L('Programme non actualisé : opération annulée.'));return false;}
    m.blkKey=api.gKey(m);api.save();return true;
  }
  function fromGrafcet() {
    const m = api.App.model, b = B(), d = D(), t = target();
    const comp=GC.compile(m,m.mapping||{});
    const pins=t==='uno'?GC.arduinoPins(comp,m.mapping):PY.pins(comp,m.mapping,t);
    const idx=arr=>name=>{const p=String(pins[name]??'').toUpperCase();const v=t==='uno'&&/^A\d+$/.test(p)?14+Number(p.slice(1)):p;const i=arr.findIndex(x=>String(x)===String(v));return i<0?-1:i+1;};
    const r = G2BLK.translate(m, { io: b.io, nIn: d.IN.length, nOut: d.OUT.length, pinIn: idx(d.IN), pinOut: idx(d.OUT), L });
    if (r.error) return r;
    if (sim) simStop();
    const oldIO=b.io; b.io=r.io;
    let w, py, cpp;
    try { locale(); defineAll(); w=new Blockly.Workspace(); Blockly.serialization.workspaces.load(r.ws,w); py=gen(w).code; cpp=genC(w).code; }
    catch(e){b.io=oldIO;return {error:'Erreur de traduction des blocs : '+e.message};}
    finally {if(w)w.dispose();}
    b.ws=r.ws; b.py=b.pyAuto=py; b.cpp=b.cppAuto=cpp;
    // espace de blocs affiché : rechargé sans réenregistrer l'ancien programme
    if (ws) { clearTimeout(vTimer); ws.dispose(); ws = null; wsFor = null; }
    markGen();
    if (built && api.App.tab === 'blk') { render(); api.renderPanel(); }
    return r;
  }
  // bouton « ⟲ Depuis le GRAFCET »
  function fromGrafcetUI() {
    const m = api.App.model;
    if (!m.steps || !m.steps.length) { api.flash(L('Le projet n\'a pas de GRAFCET.')); return; }
    if (hasContent(m) && !m.blkLink && !confirm(L('Remplacer le programme (blocs, Python ou C/C++) par la traduction du GRAFCET du projet ? (↶ Annuler permet de revenir en arrière.)'))) return;
    const before = JSON.stringify(shape(B().ws || {}));
    api.pushUndo();
    const r = fromGrafcet();
    if (r.error) { api.flash(r.error); return; }
    const same = before === JSON.stringify(shape(B().ws || {}));
    m.blkLink = true; m.blkKey = api.gKey(m); api.save();
    if (!B().side) { B().side = 'grafcet'; layout(); if (ws) Blockly.svgResize(ws); }
    api.flash((same ? L('Le programme est déjà la traduction du GRAFCET actuel (GRAFCET affiché à côté) : il suit ses modifications.') : L('Programme traduit depuis le GRAFCET : il suivra les modifications du GRAFCET.')) + (r.warnings.length ? ' ⚠ ' + r.warnings.join(' ') : ''));
  }
  // ------------------------------------------------------------------ panneau de droite
  function panelHTML() {
    const b = B(), s = sim || live;
    let h = '<h3>' + esc(L(s ? (sim ? 'Simulation' : 'Supervision de la carte') : 'Blocs, Python et C/C++')) + '</h3>';
    if (s && sim) return h + stateHTML(s);
    if (s) return h + (api.liveSteps && !(live.at && Date.now() - live.at < 3000) ? api.liveSteps(blkSteps()) : '') + stateHTML(s);
    if (b.mode === 'blocs') {
      if (lastV.info.length) h += lastV.info.map((t) => '<p class="small warnt">ℹ ' + esc(t) + '</p>').join('');
      if (lastV.W.length) {
        h += '<h4>' + esc(L('À corriger')) + ' (' + lastV.W.length + ')</h4><ul class="blkw">' + lastV.W.map((w) => '<li data-id="' + esc(w.id) + '">⚠ ' + esc(w.msg) + '</li>').join('') + '</ul>';
      } else if (ws) h += '<p class="small okt">✔ ' + esc(L('Aucun problème détecté dans les blocs.')) + '</p>';
    } else if (b.mode === 'cpp') {
      h += cppErr ? '<p class="small errt blkpe" data-l="' + cppErr.line + '">✖ ' + esc(cppErr.text) + '</p>' : '<p class="small okt">✔ ' + esc(L('Pas d\'erreur d\'écriture dans le programme C/C++ (vérification de la simulation).')) + '</p>';
      if (!cppErr && cppWarn.length) h += cppWarn.map((w) => '<p class="small warnt blkpe" data-l="' + w.line + '">ℹ ' + esc(L('Ligne {} :').replace('{}', w.line) + ' ' + cppMsg(w.m)) + '</p>').join('');
      h += '<p class="small">' + esc(L('« Simuler » essaie le programme dans GRAFCET DUO. Le bouton d\'export crée le dossier du programme pour l\'IDE Arduino, qui le compile et le transfère dans la carte ; ensuite « Superviser » montre les entrées et les sorties.')) + '</p>';
      h += '<details class="small"><summary>' + esc(L('Fonctions disponibles (#include "gd.h")')) + '</summary><pre class="notr">' + esc(HELP_C) + '</pre></details>';
    } else {
      if (target() === 'uno') h += '<p class="small warnt">⚠ ' + esc(L('L\'Arduino Uno ne peut pas recevoir de programme Python (il n\'a pas MicroPython) : programmez-le avec les blocs ou en C/C++.')) + '</p>';
      h += pyErr ? '<p class="small errt blkpe" data-l="' + pyErr.line + '">✖ ' + esc(pyErr.text) + '</p>' : '<p class="small okt">✔ ' + esc(L('Pas d\'erreur d\'écriture dans le programme Python.')) + '</p>';
      h += '<details class="small"><summary>' + esc(L('Fonctions disponibles (from gd import *)')) + '</summary><pre class="notr">' + esc(HELP) + '</pre></details>';
    }
    if (api.liveSteps) h += '<details class="small lsd"' + (SS().open !== false ? ' open' : '') + '><summary>📡 ' + esc(L('Transfert et supervision de la carte : les étapes')) + '</summary>' + api.liveSteps(blkSteps()) + '</details>';
    const d = D();
    const row = (k, i) => '<tr><td><b>' + (k === 'in' ? 'E' : 'S') + (i + 1) + '</b></td><td class="mono">' + esc(pinLabel(k, i)) + '</td><td><input class="blkio" data-k="' + k + '" data-i="' + (i + 1) + '" value="' + esc(ioName(k, i)) + '" placeholder="' + esc(L('nom (facultatif)')) + '"></td></tr>';
    h += '<h4>' + esc(L('Entrées')) + '</h4><table class="blkt">' + d.IN.map((_, i) => row('in', i)).join('') + '</table>';
    h += '<h4>' + esc(L('Sorties')) + '</h4><table class="blkt">' + d.OUT.map((_, i) => row('out', i)).join('') + '</table>';
    const t = target();
    h += '<p class="small">' + esc(t === 'esp8' ? L('Entrées DI 5-36 V (COM au 0 V), sorties relais.') : t === 'uno' ? L('Entrées : contact entre la broche et le 0 V (GND). Sorties 5 V : passer par un module relais pour commander une charge.') : L('Entrées : contact entre la broche et le 0 V (GND). Sorties 3,3 V : passer par un module relais pour commander une charge.')) + '</p>';
    if (t === 'uno') {
      const dd = disp();
      const fld = (k) => '<label class="small">' + k.toUpperCase() + ' D<input class="blkdp" type="number" min="2" max="19" data-k="' + k + '" value="' + dd[k] + '" style="width:52px"></label> ';
      h += '<h4>' + esc(L('Afficheurs')) + '</h4><p class="small">' + esc(L('Écran LCD 1602 ou OLED (I2C) : SDA sur A4, SCL sur A5 (broches fixes de l\'Arduino Uno).')) + '</p><p class="small">' + esc(L('Afficheur 7 segments TM1637 :')) + ' ' + fld('clk') + fld('dio') + ' <span class="small">(16 = A2, 17 = A3)</span></p>';
    } else if (BLKPY.DISP[t]) {
      const dd = disp(), P = pinPfx();
      const fld = (k) => '<label class="small">' + k.toUpperCase() + ' ' + P + '<input class="blkdp" type="number" min="0" max="48" data-k="' + k + '" value="' + dd[k] + '" style="width:52px"></label> ';
      h += '<h4>' + esc(L('Afficheurs')) + '</h4><p class="small">' + esc(L('Écran LCD 1602 ou OLED (I2C) :')) + ' ' + fld('sda') + fld('scl') + '</p><p class="small">' + esc(L('Afficheur 7 segments TM1637 :')) + ' ' + fld('clk') + fld('dio') + '</p>';
    }
    return h;
  }
  const HELP = `entree(1)            vrai si l'entrée E1 est activée
front_montant(1)     vrai au moment où E1 s'active
allumer(1) / eteindre(1) / inverser(1)
sortie(1, valeur)    sortie_allumee(1)
attendre(0.5)        en secondes
tempo_demarrer('T1', 5)   tempo_terminee('T1')
tempo_ecoulee('T1')       tempo_arreter('T1')
retard('R1', condition, 2)   retard à l'enclenchement
compteur_ajouter('C1', 1)    compteur('C1')
compteur_mettre('C1', 0)
afficher(texte)            console de GRAFCET DUO
lcd.ecrire(texte, ligne, colonne)  lcd.effacer()
oled.ecrire(texte, ligne)  oled.effacer()
seg.afficher(nombre)       seg.effacer()
hasard(1, 6)               texte(valeur)`;
  const HELP_C = `#include "gd.h"            ajouté tout seul s'il manque
void setup() { … }         une fois, au démarrage
void loop() { … }          répété sans fin
entree(1)                  vrai si l'entrée E1 est activée
front_montant(1)   front_descendant(1)
allumer(1);  eteindre(1);  inverser(1);
sortie(1, valeur);   sortie_allumee(1)
attendre(0.5);   delay(500);   millis()
tempo_demarrer("T1", 5);   tempo_terminee("T1")
tempo_ecoulee("T1")   tempo_arreter("T1");
retard("R1", condition, 2)   retard à l'enclenchement
compteur_ajouter("C1", 1);   compteur("C1")
compteur_mettre("C1", 0);
afficher(texte, …);        console de GRAFCET DUO
Serial.print(x);  Serial.println(x);
lcd.ecrire(texte, ligne, colonne);  lcd.effacer();
oled.ecrire(texte, ligne);  oled.effacer();
seg.afficher(nombre);  seg.effacer();
hasard(1, 6)   texte(valeur)   String
digitalRead(broche)  digitalWrite(broche, HIGH)
int  long  float  bool  String  const  #define
if / else  while  do … while  for  switch / case`;
  const CPP_START = `// Mon programme en C/C++ — GRAFCET DUO
// E1 : bouton marche, E2 : bouton arrêt, S1 : voyant

void setup() {
  afficher("Programme démarré");
}

void loop() {
  if (entree(1)) {
    allumer(1);
  }
  if (entree(2)) {
    eteindre(1);
  }
  attendre(0.05);
}
`;
  function stateHTML(s) {
    const d = D(), isSim = s === sim;
    let h = '';
    if (!isSim) h += '<p class="small" id="blkLiveSt"></p>';
    const virt = !isSim && s.force, act = isSim || virt;
    h += '<h4>' + esc(L('Entrées')) + '</h4>';
    if (!isSim) h += '<div class="forcebar"><label><input type="radio" name="blkForce" value="0"' + (virt ? '' : ' checked') + '> ' + esc(L('Entrées physiques')) + '</label><label><input type="radio" name="blkForce" value="1"' + (virt ? ' checked' : '') + '> ' + esc(L('Entrées virtuelles (forçage)')) + '</label></div>' +
      (virt ? '<div class="small warnt forcewarn">⚠ ' + esc(L('Les entrées câblées sont ignorées : cliquez sur les entrées pour commander le programme de la carte. Les sorties réagissent vraiment : seulement sur une carte sans actionneur dangereux branché.')) + '</div>' : '');
    h += '<div class="blkin' + (d.IN.length > 4 ? ' two' : '') + '">' + d.IN.map((_, i) => '<div class="blkir"><button class="bp' + (s.inp[i] ? ' on' : '') + (virt ? ' virt' : '') + '" data-in="' + i + '"' + (act ? '' : ' disabled') + '>E' + (i + 1) + (ioName('in', i) ? ' · ' + esc(ioName('in', i)) : '') + '</button>' + (act ? '<label class="small" title="' + esc(L('Maintenir appuyé')) + '"><input type="checkbox" class="blkl" data-in="' + i + '"' + (s.latch[i] ? ' checked' : '') + '>🔒</label>' : '') + '</div>').join('') + '</div>';
    h += '<h4>' + esc(L('Sorties')) + '</h4><div class="ios" id="blkSOut"></div><div id="blkSDyn"></div>';
    h += '<h4>' + esc(L('Console')) + '</h4><div class="blkcon notr" id="blkCon"></div>';
    return h;
  }
  // parties qui changent pendant le fonctionnement (mises à jour sans reconstruire les boutons)
  function dynHTML(s) {
    const isSim = s === sim;
    let h = '';
    const tk = Object.keys(s.tmp).sort();
    if (tk.length) h += '<h4>' + esc(L('Temporisations')) + '</h4>' + tk.map((k) => { const v = s.tmp[k], e = v[2] ? v[0] : Math.min(v[1], performance.now() - s.t0 - v[0]); return '<div class="tim"><span>' + esc(k) + '</span><span class="bar"><i style="width:' + Math.round(100 * e / Math.max(1, v[1])) + '%"></i></span><span>' + (e / 1000).toFixed(1) + ' / ' + (v[1] / 1000).toFixed(1) + ' s</span></div>'; }).join('');
    const ck = Object.keys(s.cpt).sort();
    if (ck.length) h += '<h4>' + esc(L('Compteurs')) + '</h4>' + ck.map((k) => '<div class="cnt"><b>' + esc(k) + '</b> = ' + esc(s.cpt[k]) + '</div>').join('');
    if (s.used.lcd) h += '<h4>' + esc(L('Écran LCD')) + '</h4><div class="blklcd notr">' + s.lcd.slice(0, 2).map((l) => '<div>' + esc((l || '').padEnd(16).slice(0, 16)).replace(/ /g, '&nbsp;') + '</div>').join('') + '</div>';
    if (s.used.oled) h += '<h4>' + esc(L('Écran OLED')) + '</h4><div class="blkoled notr">' + s.oled.slice(0, 8).map((l) => '<div>' + (esc(l || '').replace(/ /g, '&nbsp;') || '&nbsp;') + '</div>').join('') + '</div>';
    if (s.used.seg) h += '<h4>' + esc(L('Afficheur 7 segments')) + '</h4><div class="blkseg notr">' + segHTML(s.seg) + '</div>';
    if (!isSim && !h) h = '';
    return h;
  }
  function segHTML(t) {
    const out = [];
    for (const ch of String(t || '')) { if ((ch === '.' || ch === ',') && out.length) out[out.length - 1] += '.'; else out.push(ch); }
    const four = ['', '', '', ''].concat(out).slice(-4);
    return four.map((c) => '<span>' + esc(c ? c.replace(/\.$/, '') : ' ') + (c && c.endsWith('.') ? '<b>.</b>' : '') + '</span>').join('');
  }
  function paintState() {
    if (api.App.tab !== 'blk') return;
    const s = sim || live; if (!s || !$('#blkSOut')) return;
    animBlocks(s);
    const d = D();
    document.querySelectorAll('#panel .bp[data-in]').forEach((bt) => bt.classList.toggle('on', !!s.inp[+bt.dataset.in]));
    $('#blkSOut').innerHTML = d.OUT.map((_, i) => '<div class="lamprow"><span class="lamp' + (s.out[i] ? ' on' : '') + '"></span>S' + (i + 1) + (ioName('out', i) ? ' · ' + esc(ioName('out', i)) : '') + '</div>').join('');
    const dyn = dynHTML(s); if ($('#blkSDyn').innerHTML !== dyn) $('#blkSDyn').innerHTML = dyn;
    const st = $('#blkLiveSt');
    if (st) {
      const ok = Date.now() - s.at < 1500, noF = s.force && !s.boardF && Date.now() - (s.forceSince || 0) > 2000;
      st.className = 'small ' + (ok && !noF ? 'okt' : 'warnt');
      st.textContent = noF ? L('Le programme de la carte ne gère pas encore les entrées virtuelles : transférez-le à nouveau.') : ok ? L('✔ La carte envoie son état.') : L('En attente de la carte… (programme transféré avec GRAFCET DUO ?)');
    }
    const con = $('#blkCon');
    const atEnd = con.scrollTop + con.clientHeight >= con.scrollHeight - 20;
    const n = con.childElementCount;
    if (n > s.con.length) con.innerHTML = '';
    for (let i = con.childElementCount; i < s.con.length; i++) { const el = document.createElement('div'); el.className = s.con[i].cls || ''; el.textContent = s.con[i].t; con.appendChild(el); }
    if (con.childElementCount > s.con.length) con.innerHTML = '';
    if (atEnd) con.scrollTop = con.scrollHeight;
  }
  setInterval(() => { if ((sim && Object.keys(sim.tmp).length) || live) dirty(); }, 200);
  // ------------------------------------------------------------------ entrées virtuelles (supervision de la carte)
  async function send(s, txt) {
    if (!s || !s.port || !s.port.writable) return false;
    try {
      const w = s.port.writable.getWriter();
      try { await Promise.race([w.write(new TextEncoder().encode(txt + '\n')), new Promise((r, j) => setTimeout(() => j(new Error('WRITE')), 1500))]); } finally { w.releaseLock(); }
      return true;
    } catch (e) { return false; }
  }
  async function setForce(s, on) {
    if (on && !confirm(L('Entrées virtuelles : les entrées câblées seront ignorées et vous commanderez le programme de la carte en cliquant sur les entrées. Les sorties de la carte réagissent vraiment.') + '\n\n' + L('À utiliser seulement sur une carte sans actionneur dangereux branché. Continuer ?'))) { api.renderPanel(); return; }
    s.force = !!on; s.fv = []; s.latch = []; s.forceSince = Date.now();
    clearInterval(s.forceTimer); s.forceTimer = null;
    await send(s, on ? 'GDF1' : 'GDF0');
    // présence toutes les secondes : sans nouvelle pendant 3 s, la carte reprend ses entrées physiques
    if (on) s.forceTimer = setInterval(() => { if (live !== s || !s.force) { clearInterval(s.forceTimer); return; } send(s, 'GDK'); }, 1000);
    api.renderPanel();
  }
  async function forceIn(s, i, v) {
    v = v ? 1 : 0; s.fvT = s.fvT || [];
    // impulsion d'au moins 400 ms : la carte lit les commandes à chaque lecture d'entrée
    if (!v && s.fvT[i]) { const d = 400 - (Date.now() - s.fvT[i]); if (d > 0) await new Promise((r) => setTimeout(r, d)); }
    s.fv[i] = v; if (v) s.fvT[i] = Date.now();
    await send(s, 'GDE' + i + '=' + v);
  }
  function bindState() {
    if (live && !sim) {
      const s = live;
      document.querySelectorAll('#panel [name=blkForce]').forEach((r) => r.addEventListener('change', () => { if (r.checked) setForce(s, r.value === '1'); }));
      if (!s.force) return;
      document.querySelectorAll('#panel .bp[data-in]').forEach((b) => {
        const i = +b.dataset.in;
        const down = (e) => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (er) { /* rien */ } b.classList.add('pressing'); forceIn(s, i, s.latch[i] ? !s.fv[i] : 1); b.classList.add('on'); };
        const up = () => { if (!b.classList.contains('pressing')) return; b.classList.remove('pressing'); if (!s.latch[i]) { forceIn(s, i, 0); b.classList.remove('on'); } };
        b.addEventListener('pointerdown', down); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
      });
      document.querySelectorAll('#panel .blkl').forEach((c) => c.addEventListener('change', () => { const i = +c.dataset.in; s.latch[i] = c.checked; forceIn(s, i, c.checked); }));
      return;
    }
    const s = sim; if (!s) return;
    document.querySelectorAll('#panel .bp[data-in]').forEach((b) => {
      const i = +b.dataset.in;
      const down = (e) => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (er) { /* rien */ } b.classList.add('pressing'); s.inp[i] = true; b.classList.add('on'); };
      const up = () => { if (!b.classList.contains('pressing')) return; b.classList.remove('pressing'); if (!s.latch[i]) { s.inp[i] = false; b.classList.remove('on'); } };
      b.addEventListener('pointerdown', down); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
    });
    document.querySelectorAll('#panel .blkl').forEach((c) => c.addEventListener('change', () => { const i = +c.dataset.in; s.latch[i] = c.checked; s.inp[i] = c.checked; dirty(); }));
  }
  function bindPanel() {
    if (sim || live) { bindState(); paintState(); return; }
    document.querySelectorAll('#panel .blkw li').forEach((li) => li.addEventListener('click', () => { if (!ws) return; const bl = ws.getBlockById(li.dataset.id); if (bl) { ws.centerOnBlock(bl.id); bl.select(); } }));
    document.querySelectorAll('#panel .blkpe').forEach((pe) => pe.addEventListener('click', () => gotoLine(+pe.dataset.l)));
    const lsd = $('#panel details.lsd'); if (lsd) lsd.addEventListener('toggle', () => { SS().open = lsd.open; });
    document.querySelectorAll('#panel .blkio').forEach((inp) => inp.addEventListener('change', () => {
      const b = B(), k = inp.dataset.k; b.io[k] = b.io[k] || {};
      const v = inp.value.trim().replace(/[^\wÀ-ÿ +\-.]/g, '').slice(0, 20);
      if (v) b.io[k][inp.dataset.i] = v; else delete b.io[k][inp.dataset.i];
      api.save(); if (ws) ws.getAllBlocks(false).forEach((bl) => { const f = bl.getField && bl.getField('N'); if (f && f.forceRerender) f.forceRerender(); });
    }));
    document.querySelectorAll('#panel .blkdp').forEach((inp) => inp.addEventListener('change', () => {
      const b = B(), t = target(); b.disp[t] = Object.assign({}, b.disp[t] || {}, { [inp.dataset.k]: Math.max(0, Math.min(48, Math.round(+inp.value) || 0)) });
      api.save(); check();
    }));
  }

  return {
    init(a) { api = a; },
    render, relang, panelHTML, bindPanel,
    active: () => !!(sim || live),
    status: statusText,
    stopAll: () => { simStop(); return liveStop(); },
    convert, hasContent, liveInfo, fromGrafcet, markGen, edited, _mod: skMod, gen: () => (ws ? gen(ws).code : ''), genC: () => (ws ? genC(ws).code : ''), validate: () => lastV, B: () => B(),
    get ws() { return ws; },
  };
})();
