const fs=require('fs');
let t=fs.readFileSync('template.html','utf8');
const core=fs.readFileSync('core.js','utf8').replace("if (typeof module !== 'undefined') module.exports = GC;",'');
t=t.replace('/*SYMS*/',()=>fs.readFileSync('symlib_pdfduo.js','utf8')+fs.readFileSync('symlib_extra.js','utf8')+fs.readFileSync('symlib_boards.js','utf8')).replace('/*RAC*/',()=>fs.readFileSync('raccord.js','utf8')).replace('/*SCH*/',()=>fs.readFileSync('schema.js','utf8').replace("if (typeof module !== 'undefined') module.exports = Schema;",'')).replace('/*PO*/',()=>fs.readFileSync('po_assets.js','utf8')+fs.readFileSync('po.js','utf8').replace("if (typeof module !== 'undefined') module.exports = PO;",'')).replace('/*CORE*/',()=>core+fs.readFileSync('ladder.js','utf8')+fs.readFileSync('ld2g.js','utf8')+fs.readFileSync('g2blk.js','utf8')).replace('/*UI*/',()=>i18nJs()+rtJs()+fs.readFileSync('ladui.js','utf8')+fs.readFileSync('ui.js','utf8'));
// MicroPython (fichiers officiels de micropython.org, licence MIT) inclus dans le fichier HTML, compressés (gzip)
function espJs(){ const zlib=require('zlib'), dir=fs.existsSync('micropython')?'micropython':'../docs/firmware', E={};
  if(fs.existsSync(dir)) for(const f of fs.readdirSync(dir)) if(/\.bin$/.test(f)) E[f]=zlib.gzipSync(fs.readFileSync(dir+'/'+f),{level:9}).toString('base64');
  return fs.readFileSync('esp.js','utf8').replace('const EMB = {};',()=>'const EMB = '+JSON.stringify(E)+';'); }
function rtJs(){ const hex=fs.readFileSync('firmware/gdrt.hex','utf8').trim(); return fs.readFileSync('rt.js','utf8').replace("FIRMWARE_HEX: ''",()=>'FIRMWARE_HEX: '+JSON.stringify(hex))+fs.readFileSync('py.js','utf8')+fs.readFileSync('rx.js','utf8')+fs.readFileSync('plc.js','utf8').replace("if (typeof module !== 'undefined') module.exports = PLC;",'')+fs.readFileSync('vendor/esptool-js.min.js','utf8')+espJs()+blkJs(); }
// programmation par blocs et Python : Blockly, CodeMirror, Skulpt (bibliothèques tierces, licences dans vendor/)
function blkJs(){
  const H={'vendor/blockly.min.js':'/*! Blockly 13 — Copyright Google LLC — Apache License 2.0 — https://github.com/google/blockly */',
    'vendor/blockly-msg.js':'/*! Blockly : textes des menus (12 langues) — Apache License 2.0 */',
    'vendor/cm.min.js':'/*! CodeMirror 6 — Copyright Marijn Haverbeke and others — MIT License — https://codemirror.net */',
    'vendor/skulpt.min.js':'/*! Skulpt 1.2 — Copyright Scott Graham and contributors to the Skulpt Project — MIT License — https://skulpt.org */',
    'vendor/skulpt-lib.js':'/*! Skulpt : modules sys, math, random — MIT License / PSF */'};
  return ['vendor/blockly.min.js','vendor/blockly-msg.js','vendor/cm.min.js','vendor/skulpt.min.js','vendor/skulpt-lib.js','blk_py.js','cpp.js','blk.js','gblk.js','blkconv.js'].map((f)=>(H[f]?H[f]+'\n':'')+fs.readFileSync(f,'utf8')).join('\n;\n'); }
function i18nJs(){ const d={}; for(const f of fs.readdirSync('i18n')) if(f.endsWith('.json')&&!f.startsWith('_')) d[f.slice(0,-5)]=JSON.parse(fs.readFileSync('i18n/'+f,'utf8')); return fs.readFileSync('i18n.js','utf8').replace('/*DICTS*/ {}',()=>JSON.stringify(d)); }
// date de construction (repère pour savoir quel fichier est ouvert)
{ const d=new Date(), p=(n)=>String(n).padStart(2,'0'); t=t.split('__BUILD__').join(d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+' '+p(d.getHours())+':'+p(d.getMinutes())); }
fs.writeFileSync('GRAFCET-DUO.html',t);
console.log('ok',t.length);
