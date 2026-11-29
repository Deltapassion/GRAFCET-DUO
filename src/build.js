const fs=require('fs');
let t=fs.readFileSync('template.html','utf8');
const core=fs.readFileSync('core.js','utf8').replace("if (typeof module !== 'undefined') module.exports = GC;",'');
t=t.replace('/*SYMS*/',()=>fs.readFileSync('symlib_pdfduo.js','utf8')+fs.readFileSync('symlib_extra.js','utf8')).replace('/*RAC*/',()=>fs.readFileSync('raccord.js','utf8')).replace('/*SCH*/',()=>fs.readFileSync('schema.js','utf8').replace("if (typeof module !== 'undefined') module.exports = Schema;",'')).replace('/*PO*/',()=>fs.readFileSync('po_assets.js','utf8')+fs.readFileSync('po.js','utf8').replace("if (typeof module !== 'undefined') module.exports = PO;",'')).replace('/*CORE*/',()=>core).replace('/*UI*/',()=>i18nJs()+fs.readFileSync('ui.js','utf8'));
function i18nJs(){ const d={}; for(const f of fs.readdirSync('i18n')) if(f.endsWith('.json')) d[f.slice(0,-5)]=JSON.parse(fs.readFileSync('i18n/'+f,'utf8')); return fs.readFileSync('i18n.js','utf8').replace('/*DICTS*/ {}',()=>JSON.stringify(d)); }
fs.writeFileSync('GRAFCET-DUO.html',t);
console.log('ok',t.length);
