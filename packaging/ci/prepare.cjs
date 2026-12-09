// Prepare the existing desktop application from the checked-in autonomous HTML.
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '../..');
const at = p => path.join(root,p);
const hash = data => crypto.createHash('sha256').update(data).digest('hex');
const html = fs.readFileSync(at('GRAFCET-DUO.html'));
const text = html.toString('utf8');
const pkg = JSON.parse(fs.readFileSync(at('desktop/package.json'),'utf8'));
const ui = text.lastIndexOf('GRAFCET DUO — interface');
const version = ui < 0 ? null : text.slice(ui).match(/\bconst VERSION\s*=\s*['"]([^'"]+)['"]/);
if (!version || version[1] !== pkg.version) throw Error('Version HTML/package.json incohérente');
if (process.env.GITHUB_REF_TYPE === 'tag' && process.env.GITHUB_REF_NAME !== 'v'+pkg.version) throw Error('Le tag doit correspondre à v'+pkg.version);
for (const p of ['docs/app/GRAFCET-DUO.html','src/GRAFCET-DUO.html']) {
  if (!fs.existsSync(at(p)) || hash(fs.readFileSync(at(p))) !== hash(html)) throw Error('HTML absent ou différent : '+p);
}
for (const p of ['desktop/main.js','desktop/preload.js','desktop/dicts/fr-FR-3-0.bdic']) if (!fs.existsSync(at(p))) throw Error('Fichier requis : '+p);
fs.mkdirSync(at('desktop/app/firmware'),{recursive:true});
fs.writeFileSync(at('desktop/app/GRAFCET-DUO.html'),html);
// Recover the exact official MicroPython binaries embedded in the autonomous HTML.
const embedded = text.match(/\bconst EMB\s*=\s*(\{[^\r\n]*\});/);
if (!embedded) throw Error('Firmwares intégrés introuvables');
const firmwares = JSON.parse(embedded[1]);
if (!Object.keys(firmwares).length) throw Error('Aucun firmware intégré');
for (const [name,data] of Object.entries(firmwares)) {
  if (!/^[\w.-]+\.bin$/.test(name)) throw Error('Nom firmware invalide');
  fs.writeFileSync(at('desktop/app/firmware/'+name),zlib.gunzipSync(Buffer.from(data,'base64')));
}
fs.mkdirSync(at('desktop/build'),{recursive:true});
function fallback(dest, sources) {
  if (fs.existsSync(at(dest))) return;
  const source = sources.find(p=>fs.existsSync(at(p)));
  if (!source) throw Error('Ressource manquante : '+dest);
  fs.copyFileSync(at(source),at(dest));
}
fallback('desktop/build/icon.png',['desktop/icon.png','docs/icon.png','packaging/ci/icon.png']);
fallback('desktop/icon.png',['desktop/build/icon.png']);
fallback('desktop/build/LICENSE.txt',['LICENSE','LICENSE.txt','packaging/ci/LICENSE.txt']);
// Keep the original icon-editing hook if present; never reference a missing hook.
if (pkg.build.afterPack && !fs.existsSync(path.resolve(at('desktop'),pkg.build.afterPack))) {
  console.warn('::warning::afterPack absent : désactivé pour ce build uniquement (personnalisation EXE non garantie).');
  delete pkg.build.afterPack;
  fs.writeFileSync(at('desktop/package.json'),JSON.stringify(pkg,null,2)+'\n');
}
console.log('Préparation OK — v'+pkg.version+' — SHA256 '+hash(html)+' — '+Object.keys(firmwares).length+' firmwares');
