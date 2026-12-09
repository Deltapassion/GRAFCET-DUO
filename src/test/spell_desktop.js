// lance main.js puis vérifie le correcteur : téléchargement local du dictionnaire et mots soulignés
const { app, session, BrowserWindow } = require('electron');
require('./main.js');
const log = (...a) => console.log('[TEST]', ...a);
app.whenReady().then(() => {
  const ses = session.defaultSession;
  ses.on('spellcheck-dictionary-initialized', (e, l) => log('initialisé', l));
  ses.on('spellcheck-dictionary-download-begin', (e, l) => log('début', l));
  ses.on('spellcheck-dictionary-download-success', (e, l) => log('téléchargé', l));
  ses.on('spellcheck-dictionary-download-failure', (e, l) => log('ÉCHEC', l));
  setTimeout(async () => {
    log('disponibles', (ses.availableSpellCheckerLanguages || []).filter((x) => /^(fr|de|en|es|pt|it|el|ru|uk|sq|ar|zh)/.test(x)).join(' '));
    log('langues', ses.getSpellCheckerLanguages().join(' '));
    const w = BrowserWindow.getAllWindows()[0];
    w.webContents.on('context-menu', (e, p) => log('menu', JSON.stringify({ mot: p.misspelledWord, sugg: p.dictionarySuggestions })));
    // la page demande l'allemand comme le ferait le choix « Deutsch »
    const r = await w.webContents.executeJavaScript("window.gdDesktop.spell('fr', true, 'fr')"); log('gd-spell de', JSON.stringify(r));
    await new Promise((r) => setTimeout(r, 2500));
    log('langues', ses.getSpellCheckerLanguages().join(' '));
    await w.webContents.executeJavaScript("(() => { const t = document.createElement('div'); t.id = 'tt'; t.contentEditable = 'true'; t.spellcheck = true; t.lang = 'fr'; t.style.cssText = 'position:fixed;left:10px;top:10px;width:400px;height:80px;z-index:99999;background:#fff;font:20px sans-serif'; document.body.appendChild(t); t.focus(); return 1; })()");
    await w.webContents.insertText('La fenetre est ouvert avec un capteurr ');
    await new Promise((r) => setTimeout(r, 2500));
    const pos = await w.webContents.executeJavaScript("(() => { const t = document.getElementById('tt'), n = t.firstChild, r = document.createRange(), i = n.textContent.indexOf('capteurr'); r.setStart(n, i + 2); r.setEnd(n, i + 3); const b = r.getBoundingClientRect(); return { x: Math.round(b.x + b.width / 2), y: Math.round(b.y + b.height / 2), txt: n.textContent }; })()");
    log('position', JSON.stringify(pos));
    w.webContents.sendInputEvent({ type: 'mouseDown', x: pos.x, y: pos.y, button: 'right', clickCount: 1 });
    w.webContents.sendInputEvent({ type: 'mouseUp', x: pos.x, y: pos.y, button: 'right', clickCount: 1 });
    await new Promise((r) => setTimeout(r, 1500));
    app.exit(0);
  }, 4000);
});
