/* Cartes programmables et alimentations (avec leurs fiches) pour le schéma de raccordement.
   Arduino Uno R3, Raspberry Pi 4 / 5 (connecteur 40 broches), Raspberry Pi Pico ;
   blocs secteur 230 V ∼ / 9 V ⎓ (jack), chargeurs USB 5 V ⎓ (USB-B, micro-USB) et alimentation USB-C du Raspberry Pi.
   Les bornes sont sur une grille de 10 pour que les fils s'y accrochent. */
const BOARD_SYMBOLS = (function () {
  const T = (x, y, s, o) => '<text x="' + x + '" y="' + y + '" font-size="' + ((o && o.fs) || 7) + '" fill="' + ((o && o.c) || '#fff') + '" stroke="none" font-family="Helvetica, Arial, sans-serif"' + (o && o.a ? ' text-anchor="' + o.a + '"' : '') + (o && o.w ? ' font-weight="700"' : '') + (o && o.r ? ' transform="rotate(' + o.r + ' ' + x + ' ' + y + ')"' : '') + '>' + s + '</text>';
  const PCB = 'fill="#0e7490" stroke="#164e63" stroke-width="1.4"';
  const MET = 'fill="#d1d5db" stroke="#6b7280" stroke-width="1.2"';
  const BLK = 'fill="#1f2937" stroke="#111827" stroke-width="1"';
  const pinCol = (n) => (/^GND/.test(n) ? '#111827' : /^(5V|VIN|VBUS|VSYS)/.test(n) ? '#dc2626' : /^3V3/.test(n) ? '#f97316' : '#e5e7eb');
  const lead = (x, y0, y1, n) => '<path d="M' + x + ' ' + y0 + ' V' + y1 + '" stroke="#111827" stroke-width="1.4"/><rect x="' + (x - 3.5) + '" y="' + (Math.min(y0, y1) + Math.abs(y1 - y0) - 7) + '" width="7" height="7" fill="' + pinCol(n) + '" stroke="#111827" stroke-width="0.8"/>';
  const S = {};

  // ---------------------------------------------------------------- Arduino Uno R3
  (function () {
    const W = 400, H = 220, top = [], bot = [];
    const TOP = ['GND', 'D13', 'D12', 'D11', 'D10', 'D9', 'D8', '', 'D7', 'D6', 'D5', 'D4', 'D3', 'D2', 'D1', 'D0'];
    TOP.forEach((n, i) => { if (n) top.push([n, 80 + i * 20]); });
    const BOT = ['3V3', '5V', 'GND', 'GND', 'VIN', '', 'A0', 'A1', 'A2', 'A3', 'A4', 'A5'];
    BOT.forEach((n, i) => { if (n) bot.push([n, 120 + i * 20]); });
    let b = '<rect x="0" y="10" width="' + W + '" height="' + (H - 20) + '" rx="8" ' + PCB + '/>';
    b += '<rect x="70" y="14" width="' + (top[top.length - 1][1] - 60) + '" height="13" fill="#111827"/>';
    b += '<rect x="110" y="' + (H - 27) + '" width="' + (bot[bot.length - 1][1] - 100) + '" height="13" fill="#111827"/>';
    top.forEach(([n, x]) => { b += lead(x, 0, 24, n) + T(x, 38, n.replace(/^D(\d)/, '$1'), { a: 'middle', fs: n === 'GND' ? 6 : 7.5, w: 1 }); });
    bot.forEach(([n, x]) => { b += lead(x, H, H - 24, n) + T(x, H - 31, n, { a: 'middle', fs: 7, w: 1 }); });
    b += T(140, 50, 'DIGITAL (PWM ~)', { a: 'middle', fs: 7 }) + T(150, H - 44, 'POWER', { a: 'middle', fs: 7 }) + T(290, H - 44, 'ANALOG IN', { a: 'middle', fs: 7 });
    b += T(330, 50, 'TX 1 · RX 0 (USB)', { a: 'middle', fs: 6.5 });
    // microcontrôleur, LED L sur D13, bouton RESET
    b += '<rect x="230" y="95" width="120" height="34" rx="2" ' + BLK + '/>' + T(290, 116, 'ATMEGA328P', { a: 'middle', fs: 8 });
    b += '<rect x="96" y="62" width="10" height="6" fill="#fbbf24" stroke="#92400e" stroke-width="0.6"/>' + T(112, 68, 'L', { fs: 7 });
    b += '<circle cx="60" cy="40" r="6" fill="#e5e7eb" stroke="#374151"/>' + T(52, 58, 'RESET', { fs: 6 });
    b += T(150, 92, 'ARDUINO', { a: 'middle', fs: 15, w: 1 }) + T(150, 112, 'UNO', { a: 'middle', fs: 13, w: 1 });
    // prise USB-B (programmation et alimentation 5 V) et prise jack 7-12 V
    b += '<rect x="-16" y="50" width="56" height="46" rx="2" ' + MET + '/><path d="M-6 62 H24 V84 H-6 Z" fill="#9ca3af" stroke="#4b5563"/>' + T(12, 106, 'USB-B', { a: 'middle', fs: 7 });
    b += '<rect x="-12" y="140" width="52" height="40" rx="3" ' + BLK + '/><circle cx="0" cy="160" r="9" fill="#374151" stroke="#9ca3af"/><circle cx="0" cy="160" r="2.5" fill="#d1d5db"/>' + T(-8, 192, 'JACK 7-12 V', { fs: 6.5, c: '#e5e7eb' });
    const pins = top.map(([, x]) => [x, 0]).concat(bot.map(([, x]) => [x, H]), [[-20, 70], [-20, 160]]);
    const names = top.map(([n]) => n).concat(bot.map(([n]) => n), ['USB', 'JACK']);
    b += '<path d="M-20 70 H-16 M-20 160 H-9" stroke="#111827" stroke-width="1.4"/>';
    S.ard_uno = { n: 'Arduino Uno R3 (ATmega328P)', c: 'Cartes programmables', w: W, h: H, p: pins, pn: names.join(' '), board: 'arduino', b,
      th: '<svg viewBox="0 0 60 40" width="46" height="32"><rect x="2" y="5" width="56" height="30" rx="3" fill="#0e7490"/><rect x="0" y="10" width="9" height="8" fill="#d1d5db"/><rect x="1" y="24" width="8" height="7" fill="#1f2937"/><rect x="14" y="5" width="42" height="3" fill="#111"/><rect x="22" y="32" width="32" height="3" fill="#111"/><text x="34" y="24" font-size="7" fill="#fff" text-anchor="middle" font-weight="700">UNO</text></svg>' };
  })();

  // ---------------------------------------------------------------- Raspberry Pi 4 / 5 : connecteur 40 broches (rangée impaire et rangée paire décalées)
  (function () {
    const W = 520, H = 340;
    const G = ['3V3', '5V', 'GPIO2', '5V', 'GPIO3', 'GND', 'GPIO4', 'GPIO14', 'GND', 'GPIO15', 'GPIO17', 'GPIO18', 'GPIO27', 'GND', 'GPIO22', 'GPIO23', '3V3', 'GPIO24', 'GPIO10', 'GND',
      'GPIO9', 'GPIO25', 'GPIO11', 'GPIO8', 'GND', 'GPIO7', 'GPIO0', 'GPIO1', 'GPIO5', 'GND', 'GPIO6', 'GPIO12', 'GPIO13', 'GND', 'GPIO19', 'GPIO16', 'GPIO26', 'GPIO20', 'GND', 'GPIO21'];
    let b = '<rect x="0" y="20" width="' + W + '" height="' + (H - 20) + '" rx="10" ' + 'fill="#15803d" stroke="#14532d" stroke-width="1.4"/>';
    b += '<rect x="50" y="24" width="410" height="30" fill="#111827"/>';
    const pins = [], names = [];
    G.forEach((n, i) => {
      const col = Math.floor(i / 2), odd = i % 2 === 0, x = 60 + col * 20 + (odd ? 0 : 10);
      const y1 = odd ? 48 : 30;
      b += '<path d="M' + x + ' 0 V' + y1 + '" stroke="#111827" stroke-width="1.2"/><circle cx="' + x + '" cy="' + y1 + '" r="3.2" fill="' + pinCol(n) + '" stroke="#facc15" stroke-width="1"/>';
      b += T(x + 2.5, odd ? 60 : -3, n.replace('GPIO', ''), { fs: 6, r: odd ? 90 : -90, c: odd ? '#fff' : '#111827', w: 1 });
      pins.push([x, 0]); names.push(n);
    });
    b += T(54, 92, '1', { fs: 7 }) + T(470, 92, '39', { fs: 7 }) + T(260, 108, 'Numéros GPIO (BCM) · 3,3 V maximum', { a: 'middle', fs: 8 });
    b += '<rect x="190" y="150" width="90" height="80" rx="3" fill="#9ca3af" stroke="#4b5563"/>' + T(235, 194, 'SoC', { a: 'middle', fs: 10, c: '#111827', w: 1 });
    b += T(120, 180, 'Raspberry Pi', { a: 'middle', fs: 14, w: 1 }) + T(120, 198, '4 / 5', { a: 'middle', fs: 11, w: 1 });
    // USB et Ethernet à droite, USB-C (alimentation) et micro-HDMI en bas
    b += '<rect x="470" y="70" width="64" height="70" rx="2" ' + MET + '/><rect x="470" y="150" width="64" height="70" rx="2" ' + MET + '/><rect x="470" y="235" width="64" height="80" rx="2" fill="#e5e7eb" stroke="#6b7280"/>' + T(502, 280, 'RJ45', { a: 'middle', fs: 8, c: '#111827' });
    b += '<rect x="70" y="' + (H - 6) + '" width="36" height="14" rx="6" ' + MET + '/>' + T(88, H - 12, 'USB-C', { a: 'middle', fs: 7 });
    b += '<rect x="140" y="' + (H - 6) + '" width="26" height="12" rx="2" ' + MET + '/><rect x="196" y="' + (H - 6) + '" width="26" height="12" rx="2" ' + MET + '/>' + T(181, H - 12, 'micro-HDMI', { a: 'middle', fs: 6.5 });
    b += '<path d="M90 ' + (H + 8) + ' V' + (H + 20) + '" stroke="#111827" stroke-width="1.4"/>';
    pins.push([90, H + 20]); names.push('USB-C');
    S.rpi = { n: 'Raspberry Pi 4 / 5 (connecteur GPIO 40 broches)', c: 'Cartes programmables', w: W + 20, h: H + 20, p: pins, pn: names.join(' '), board: 'pi', b,
      th: '<svg viewBox="0 0 60 40" width="46" height="32"><rect x="2" y="6" width="52" height="30" rx="3" fill="#15803d"/><rect x="8" y="7" width="40" height="4" fill="#111"/><rect x="50" y="12" width="9" height="8" fill="#d1d5db"/><rect x="50" y="22" width="9" height="8" fill="#d1d5db"/><text x="26" y="27" font-size="7" fill="#fff" text-anchor="middle" font-weight="700">Pi</text></svg>' };
  })();

  // ---------------------------------------------------------------- Raspberry Pi Pico (vertical, USB en haut)
  (function () {
    const W = 180, H = 440;
    const L = ['GP0', 'GP1', 'GND', 'GP2', 'GP3', 'GP4', 'GP5', 'GND', 'GP6', 'GP7', 'GP8', 'GP9', 'GND', 'GP10', 'GP11', 'GP12', 'GP13', 'GND', 'GP14', 'GP15'];
    const R = ['VBUS', 'VSYS', 'GND', '3V3_EN', '3V3', 'ADC_VREF', 'GP28', 'AGND', 'GP27', 'GP26', 'RUN', 'GP22', 'GND', 'GP21', 'GP20', 'GP19', 'GP18', 'GND', 'GP17', 'GP16'];
    let b = '<rect x="20" y="20" width="' + (W - 40) + '" height="' + (H - 20) + '" rx="6" fill="#15803d" stroke="#14532d" stroke-width="1.4"/>';
    const pins = [], names = [];
    L.forEach((n, i) => { const y = 40 + i * 20; b += '<path d="M0 ' + y + ' H26" stroke="#111827" stroke-width="1.3"/><circle cx="27" cy="' + y + '" r="3.2" fill="' + pinCol(n) + '" stroke="#facc15"/>' + T(34, y + 2.5, n, { fs: 7, w: 1 }) + T(-2, y - 3, String(i + 1), { fs: 5.5, c: '#64748b', a: 'end' }); pins.push([0, y]); names.push(n); });
    R.forEach((n, i) => { const y = 40 + i * 20; b += '<path d="M' + W + ' ' + y + ' H' + (W - 26) + '" stroke="#111827" stroke-width="1.3"/><circle cx="' + (W - 27) + '" cy="' + y + '" r="3.2" fill="' + pinCol(n) + '" stroke="#facc15"/>' + T(W - 34, y + 2.5, n, { fs: 7, w: 1, a: 'end' }) + T(W + 2, y - 3, String(40 - i), { fs: 5.5, c: '#64748b' }); pins.push([W, y]); names.push(n); });
    b += '<rect x="70" y="200" width="40" height="40" rx="2" ' + BLK + '/>' + T(90, 223, 'RP2040', { a: 'middle', fs: 6.5 });
    b += T(90, 270, 'Raspberry Pi', { a: 'middle', fs: 8, w: 1, r: 0 }) + T(90, 282, 'Pico', { a: 'middle', fs: 10, w: 1 }) + T(90, 296, '3,3 V max', { a: 'middle', fs: 6.5 });
    b += '<rect x="76" y="24" width="7" height="5" fill="#86efac"/>' + T(86, 29, 'LED GP25', { fs: 5 });
    b += '<rect x="72" y="4" width="36" height="22" rx="3" ' + MET + '/>' + T(90, 40, 'micro-USB', { a: 'middle', fs: 6.5 });
    b += '<path d="M90 4 V-10" stroke="#111827" stroke-width="1.4"/>';
    pins.push([90, -10]); names.push('USB');
    S.pico = { n: 'Raspberry Pi Pico / Pico W (RP2040)', c: 'Cartes programmables', w: W, h: H, p: pins, pn: names.join(' '), board: 'pico', b,
      th: '<svg viewBox="0 0 60 40" width="46" height="32"><rect x="21" y="5" width="18" height="34" rx="2" fill="#15803d"/><rect x="26" y="1" width="8" height="5" fill="#d1d5db"/><rect x="26" y="18" width="8" height="8" fill="#111"/><path d="M19 9 V37 M41 9 V37" stroke="#facc15" stroke-dasharray="1.5 2"/></svg>' };
  })();

  // ---------------------------------------------------------------- alimentations et leurs fiches
  // bloc secteur : fiche Europe (L, N) en haut, câble, embout en bas (borne au bout de l'embout)
  const prise = (x) => '<rect x="' + (x - 22) + '" y="10" width="44" height="36" rx="5" fill="#f8fafc" stroke="#334155" stroke-width="1.3"/>' +
    '<path d="M' + (x - 8) + ' 10 V0 M' + (x + 8) + ' 10 V0" stroke="#6b7280" stroke-width="3" stroke-linecap="round"/>';
  const cable = (x, y0, y1) => '<path d="M' + x + ' ' + y0 + ' C' + (x + 16) + ' ' + (y0 + 18) + ' ' + (x - 16) + ' ' + (y1 - 22) + ' ' + x + ' ' + (y1 - 4) + '" fill="none" stroke="#111827" stroke-width="3"/>';
  const TIPS = {
    // fiche jack 5,5 × 2,1 mm, centre + : pictogramme de polarité
    jack: (x, y) => '<rect x="' + (x - 7) + '" y="' + y + '" width="14" height="18" rx="2" fill="#1f2937"/><rect x="' + (x - 5) + '" y="' + (y + 18) + '" width="10" height="16" fill="#d1d5db" stroke="#6b7280"/><rect x="' + (x - 1.5) + '" y="' + (y + 18) + '" width="3" height="16" fill="#6b7280"/>' +
      '<g transform="translate(' + (x + 12) + ',' + (y + 4) + ')"><circle cx="16" cy="6" r="5" fill="none" stroke="#111827" stroke-width="1"/><circle cx="16" cy="6" r="1.6" fill="#111827"/><path d="M8 6 H11 M21 6 H24" stroke="#111827" stroke-width="1"/>' + T(2, 9, '−', { fs: 9, c: '#111827', w: 1 }) + T(26, 9, '+', { fs: 9, c: '#dc2626', w: 1 }) + '</g>',
    usbb: (x, y) => '<rect x="' + (x - 9) + '" y="' + y + '" width="18" height="16" rx="2" fill="#1f2937"/><path d="M' + (x - 7) + ' ' + (y + 16) + ' H' + (x + 7) + ' V' + (y + 30) + ' L' + (x + 4) + ' ' + (y + 34) + ' H' + (x - 4) + ' L' + (x - 7) + ' ' + (y + 30) + ' Z" fill="#d1d5db" stroke="#6b7280"/><rect x="' + (x - 3) + '" y="' + (y + 21) + '" width="6" height="9" fill="#f8fafc" stroke="#9ca3af" stroke-width="0.6"/>',
    usbm: (x, y) => '<rect x="' + (x - 7) + '" y="' + y + '" width="14" height="18" rx="2" fill="#1f2937"/><path d="M' + (x - 6) + ' ' + (y + 18) + ' H' + (x + 6) + ' V' + (y + 27) + ' L' + (x + 4) + ' ' + (y + 30) + ' H' + (x - 4) + ' L' + (x - 6) + ' ' + (y + 27) + ' Z" fill="#d1d5db" stroke="#6b7280"/>',
    usbc: (x, y) => '<rect x="' + (x - 8) + '" y="' + y + '" width="16" height="18" rx="3" fill="#f8fafc" stroke="#334155"/><rect x="' + (x - 6) + '" y="' + (y + 18) + '" width="12" height="13" rx="4.5" fill="#d1d5db" stroke="#6b7280"/><rect x="' + (x - 3) + '" y="' + (y + 22) + '" width="6" height="5" rx="2" fill="#6b7280"/>',
  };
  function alim(key, name, out, tip, tipName, th) {
    const W = 140, H = 160, x = 40;
    let b = prise(x) + '<rect x="' + (x - 30) + '" y="44" width="60" height="44" rx="6" fill="' + (tip === 'usbc' ? '#f8fafc' : '#1f2937') + '" stroke="#334155" stroke-width="1.3"/>';
    const tc = tip === 'usbc' ? '#111827' : '#f8fafc';
    b += T(x, 60, '230 V ∼', { a: 'middle', fs: 8, c: tc, w: 1 }) + T(x, 73, out, { a: 'middle', fs: 8, c: tc, w: 1 });
    if (tip !== 'jack') b += '<rect x="' + (x - 9) + '" y="80" width="18" height="6" fill="#9ca3af" stroke="#4b5563" stroke-width="0.6"/>';
    b += cable(x, 88, 112) + TIPS[tip](x, 108);
    b += T(x + 14, tip === 'jack' ? 138 : 128, tipName, { fs: 7.5, c: '#111827', w: 1 });
    b += '<path d="M' + x + ' ' + (tip === 'jack' ? 142 : 140) + ' V' + (H - 10) + '" stroke="#111827" stroke-width="1.2"/>';
    S[key] = { n: name, c: 'Alimentation', w: W, h: H, p: [[x - 10, 0], [x + 10, 0], [x, H - 10]], pn: 'N L ' + (tip === 'jack' ? 'JACK' : tip === 'usbc' ? 'USB-C' : 'USB'), b, th };
  }
  const thA = (fill, tipSvg) => '<svg viewBox="0 0 60 40" width="46" height="32"><rect x="10" y="4" width="22" height="18" rx="3" fill="' + fill + '" stroke="#334155"/><path d="M17 4 V0 M25 4 V0" stroke="#6b7280" stroke-width="2"/><path d="M21 22 C30 30 40 20 44 28" fill="none" stroke="#111" stroke-width="2"/>' + tipSvg + '</svg>';
  alim('alim_9v', 'Bloc secteur 230 V ∼ / 9 V ⎓ 1 A, fiche jack 5,5 × 2,1 mm (centre +) — Arduino Uno', '9 V ⎓', 'jack', 'jack 5,5 × 2,1 (centre +)', thA('#1f2937', '<rect x="42" y="27" width="7" height="6" fill="#1f2937"/><rect x="49" y="28" width="7" height="4" fill="#d1d5db"/>'));
  alim('alim_usbb', 'Chargeur 230 V ∼ / 5 V ⎓ USB, câble USB-A → USB-B — Arduino Uno', '5 V ⎓ USB', 'usbb', 'USB-B', thA('#1f2937', '<rect x="42" y="26" width="7" height="8" fill="#1f2937"/><path d="M49 27 H55 V33 H49 Z" fill="#d1d5db"/>'));
  alim('alim_usbm', 'Chargeur 230 V ∼ / 5 V ⎓ USB, câble USB-A → micro-USB — Raspberry Pi Pico, Arduino Nano', '5 V ⎓ USB', 'usbm', 'micro-USB', thA('#1f2937', '<rect x="42" y="27" width="7" height="6" fill="#1f2937"/><path d="M49 28 H54 L53 32 H50 Z" fill="#d1d5db"/>'));
  alim('alim_usbc', 'Alimentation Raspberry Pi 230 V ∼ / 5,1 V ⎓ 3 A (Pi 4) ou 5 A (Pi 5), fiche USB-C', '5,1 V ⎓ USB-C', 'usbc', 'USB-C', thA('#f8fafc', '<rect x="42" y="27" width="7" height="6" fill="#f8fafc" stroke="#334155"/><rect x="49" y="28" width="7" height="4" rx="2" fill="#d1d5db"/>'));
  // noms courts pour la palette
  const SN = { ard_uno: 'Arduino Uno', pico: 'Raspberry Pi Pico', rpi: 'Raspberry Pi 4 / 5', alim_9v: 'Bloc 9 V (jack)', alim_usbb: 'Chargeur 5 V (USB-B)', alim_usbm: 'Chargeur 5 V (micro-USB)', alim_usbc: 'Alim. Raspberry (USB-C)' };
  Object.keys(SN).forEach((k) => (S[k].sn = SN[k]));
  return S;
})();
