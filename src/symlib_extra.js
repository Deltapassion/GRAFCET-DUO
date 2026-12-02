/* Symboles complémentaires (capteurs) au format de PDF DUO :
   fil horizontal à y = 10, contact NO = lame en pente vers le bas et vers la gauche, sous le fil. */
const EXTRA_SYMBOLS = {
  fc_no: { n: 'Capteur fin de course à galet (NO)', c: 'Capteurs', w: 40, h: 40, p: [[0, 10], [40, 10]],
    b: '<path d="M0 10 H14 M26 10 H40 M26 10 L12 17"/><path d="M19 14 V27" stroke-dasharray="2 2"/><circle cx="19" cy="31" r="3.5"/><path d="M12 27 H26"/>' },
  fc_nf: { n: 'Capteur fin de course à galet (NF)', c: 'Capteurs', w: 40, h: 40, p: [[0, 10], [40, 10]],
    b: '<path d="M0 10 H14 V3 M26 10 H40 M26 10 L12 3.5"/><path d="M19 6.8 V27" stroke-dasharray="2 2"/><circle cx="19" cy="31" r="3.5"/><path d="M12 27 H26"/>' },
  ils: { n: 'Interrupteur à lame souple (ILS)', c: 'Capteurs', w: 40, h: 40, p: [[0, 10], [40, 10]],
    b: '<path d="M0 10 H14 M26 10 H40 M26 10 L12 17"/><rect x="8" y="4" width="24" height="16" rx="3"/><path d="M19 21 V27" stroke-dasharray="2 2"/><rect x="12" y="27" width="14" height="7"/><path d="M19 27 V34"/><text x="15.5" y="32.6" font-size="5" fill="CC" stroke="none" text-anchor="middle">N</text><text x="22.5" y="32.6" font-size="5" fill="CC" stroke="none" text-anchor="middle">S</text>' },
  ind: { n: 'Détecteur de proximité inductif (3 fils)', c: 'Capteurs', w: 40, h: 40, p: [[0, 10], [40, 10]], three: true,
    b: '<path d="M0 10 H14 M26 10 H40 M26 10 L12 17"/><path d="M19 14 V23" stroke-dasharray="2 2"/><path d="M19 23 L26 30 L19 37 L12 30 Z"/><path d="M15.5 30 q1.2 -2.4 2.4 0 t2.4 0 t2.4 0" stroke-width="0.9"/>' },
  cap: { n: 'Détecteur de proximité capacitif (3 fils)', c: 'Capteurs', w: 40, h: 40, p: [[0, 10], [40, 10]], three: true,
    b: '<path d="M0 10 H14 M26 10 H40 M26 10 L12 17"/><path d="M19 14 V23" stroke-dasharray="2 2"/><path d="M19 23 L26 30 L19 37 L12 30 Z"/><path d="M17.5 26.5 V33.5 M20.5 26.5 V33.5" stroke-width="1"/>' },
  photo: { n: 'Détecteur photoélectrique / infrarouge (3 fils)', c: 'Capteurs', w: 40, h: 40, p: [[0, 10], [40, 10]], three: true,
    b: '<path d="M0 10 H14 M26 10 H40 M26 10 L12 17"/><path d="M19 14 V23" stroke-dasharray="2 2"/><path d="M19 23 L26 30 L19 37 L12 30 Z"/><path d="M15 33 L22 27 M19.5 27 H22 V29.5" stroke-width="0.9"/>' },
  pir: { n: 'Détecteur de mouvement / présence (3 fils)', c: 'Capteurs', w: 40, h: 40, p: [[0, 10], [40, 10]], three: true,
    b: '<path d="M0 10 H14 M26 10 H40 M26 10 L12 17"/><path d="M19 14 V23" stroke-dasharray="2 2"/><path d="M19 23 L26 30 L19 37 L12 30 Z"/><path d="M28 26 a5 5 0 0 1 0 8 M31 23.5 a8.5 8.5 0 0 1 0 13" stroke-width="0.9"/>' },
  flotteur: { n: 'Interrupteur à flotteur (niveau)', c: 'Capteurs', w: 40, h: 40, p: [[0, 10], [40, 10]],
    b: '<path d="M0 10 H14 M26 10 H40 M26 10 L12 17"/><path d="M19 14 V24" stroke-dasharray="2 2"/><circle cx="19" cy="29" r="5"/><path d="M9 33 H29 M11 36 H27" stroke-width="0.9"/>' },
  pressostat: { n: 'Pressostat (contact commandé par la pression)', c: 'Capteurs', w: 40, h: 40, p: [[0, 10], [40, 10]],
    b: '<path d="M0 10 H14 M26 10 H40 M26 10 L12 17"/><path d="M19 14 V24" stroke-dasharray="2 2"/><rect x="13" y="24" width="12" height="11"/><text x="19" y="32.6" font-size="8" fill="CC" stroke="none" text-anchor="middle">p</text>' },
  thermostat: { n: 'Thermostat (contact commandé par la température)', c: 'Capteurs', w: 40, h: 40, p: [[0, 10], [40, 10]],
    b: '<path d="M0 10 H14 M26 10 H40 M26 10 L12 17"/><path d="M19 14 V24" stroke-dasharray="2 2"/><rect x="13" y="24" width="12" height="11"/><text x="19" y="32.6" font-size="8" fill="CC" stroke="none" text-anchor="middle">θ</text>' },
  ultrason: { n: 'Détecteur à ultrasons (3 fils)', c: 'Capteurs', w: 40, h: 40, p: [[0, 10], [40, 10]], three: true,
    b: '<path d="M0 10 H14 M26 10 H40 M26 10 L12 17"/><path d="M19 14 V23" stroke-dasharray="2 2"/><path d="M19 23 L26 30 L19 37 L12 30 Z"/><path d="M15 27.5 q1.5 2.5 0 5 M17.8 26.5 q2 3.5 0 7 M20.6 25.5 q2.5 4.5 0 9" stroke-width="0.8"/>' },
  ind3: { n: 'Détecteur inductif 3 fils (BN +, BU −, BK sortie)', c: 'Capteurs', w: 50, h: 60, p: [[14, 0], [40, 0], [14, 60]], pn: 'BN BU BK', s3: true,
    b: '<path d="M14 0 V10" stroke="#8b5a2b" stroke-width="1.8"/><path d="M40 0 V10" stroke="#2563eb" stroke-width="1.8"/><path d="M14 50 V60" stroke-width="1.8"/>' +
      '<rect x="2" y="10" width="46" height="40" rx="2"/><path d="M14 10 V20 M14 36 V50 M14 36 L7 22"/><path d="M11 29 H25" stroke-dasharray="2 2" stroke-width="1"/><path d="M33 22 L41 30 L33 38 L25 30 Z"/>' +
      '<circle cx="42" cy="16" r="2.6" fill="LEDF" stroke-width="0.9"/><text x="9" y="7" font-size="7" fill="#8b5a2b" stroke="none" text-anchor="middle">+</text><text x="45" y="7" font-size="8" fill="#2563eb" stroke="none" text-anchor="middle">−</text>' +
      '<path d="M29.5 30 q0.9 -1.8 1.8 0 t1.8 0 t1.8 0" stroke-width="0.9"/>' },
  cap3: { n: 'Détecteur capacitif 3 fils (BN +, BU −, BK sortie)', c: 'Capteurs', w: 50, h: 60, p: [[14, 0], [40, 0], [14, 60]], pn: 'BN BU BK', s3: true,
    b: '<path d="M14 0 V10" stroke="#8b5a2b" stroke-width="1.8"/><path d="M40 0 V10" stroke="#2563eb" stroke-width="1.8"/><path d="M14 50 V60" stroke-width="1.8"/>' +
      '<rect x="2" y="10" width="46" height="40" rx="2"/><path d="M14 10 V20 M14 36 V50 M14 36 L7 22"/><path d="M11 29 H25" stroke-dasharray="2 2" stroke-width="1"/><path d="M33 22 L41 30 L33 38 L25 30 Z"/>' +
      '<circle cx="42" cy="16" r="2.6" fill="LEDF" stroke-width="0.9"/><text x="9" y="7" font-size="7" fill="#8b5a2b" stroke="none" text-anchor="middle">+</text><text x="45" y="7" font-size="8" fill="#2563eb" stroke="none" text-anchor="middle">−</text>' +
      '<path d="M31.5 26.5 V33.5 M34.5 26.5 V33.5" stroke-width="1"/>' },
  photo3: { n: 'Détecteur photoélectrique 3 fils (BN +, BU −, BK sortie)', c: 'Capteurs', w: 50, h: 60, p: [[14, 0], [40, 0], [14, 60]], pn: 'BN BU BK', s3: true,
    b: '<path d="M14 0 V10" stroke="#8b5a2b" stroke-width="1.8"/><path d="M40 0 V10" stroke="#2563eb" stroke-width="1.8"/><path d="M14 50 V60" stroke-width="1.8"/>' +
      '<rect x="2" y="10" width="46" height="40" rx="2"/><path d="M14 10 V20 M14 36 V50 M14 36 L7 22"/><path d="M11 29 H25" stroke-dasharray="2 2" stroke-width="1"/><path d="M33 22 L41 30 L33 38 L25 30 Z"/>' +
      '<circle cx="42" cy="16" r="2.6" fill="LEDF" stroke-width="0.9"/><text x="9" y="7" font-size="7" fill="#8b5a2b" stroke="none" text-anchor="middle">+</text><text x="45" y="7" font-size="8" fill="#2563eb" stroke="none" text-anchor="middle">−</text>' +
      '<path d="M30 33 L36 27 M33.5 27 H36 V29.5" stroke-width="0.9"/>' },
  pir3: { n: 'Détecteur de mouvement 3 fils (BN +, BU −, BK sortie)', c: 'Capteurs', w: 50, h: 60, p: [[14, 0], [40, 0], [14, 60]], pn: 'BN BU BK', s3: true,
    b: '<path d="M14 0 V10" stroke="#8b5a2b" stroke-width="1.8"/><path d="M40 0 V10" stroke="#2563eb" stroke-width="1.8"/><path d="M14 50 V60" stroke-width="1.8"/>' +
      '<rect x="2" y="10" width="46" height="40" rx="2"/><path d="M14 10 V20 M14 36 V50 M14 36 L7 22"/><path d="M11 29 H25" stroke-dasharray="2 2" stroke-width="1"/><path d="M33 22 L41 30 L33 38 L25 30 Z"/>' +
      '<circle cx="42" cy="16" r="2.6" fill="LEDF" stroke-width="0.9"/><text x="9" y="7" font-size="7" fill="#8b5a2b" stroke="none" text-anchor="middle">+</text><text x="45" y="7" font-size="8" fill="#2563eb" stroke="none" text-anchor="middle">−</text>' +
      '<path d="M31 27.5 a3 3 0 0 1 0 5 M33.2 26 a5 5 0 0 1 0 8" stroke-width="0.9"/>' },
  us3: { n: 'Détecteur à ultrasons 3 fils (BN +, BU −, BK sortie)', c: 'Capteurs', w: 50, h: 60, p: [[14, 0], [40, 0], [14, 60]], pn: 'BN BU BK', s3: true,
    b: '<path d="M14 0 V10" stroke="#8b5a2b" stroke-width="1.8"/><path d="M40 0 V10" stroke="#2563eb" stroke-width="1.8"/><path d="M14 50 V60" stroke-width="1.8"/>' +
      '<rect x="2" y="10" width="46" height="40" rx="2"/><path d="M14 10 V20 M14 36 V50 M14 36 L7 22"/><path d="M11 29 H25" stroke-dasharray="2 2" stroke-width="1"/><path d="M33 22 L41 30 L33 38 L25 30 Z"/>' +
      '<circle cx="42" cy="16" r="2.6" fill="LEDF" stroke-width="0.9"/><text x="9" y="7" font-size="7" fill="#8b5a2b" stroke="none" text-anchor="middle">+</text><text x="45" y="7" font-size="8" fill="#2563eb" stroke="none" text-anchor="middle">−</text>' +
      '<path d="M30 28 q1 2 0 4 M32.4 27 q1.6 3 0 6 M34.8 26 q2 4 0 8" stroke-width="0.8"/>' },
  ind2: { n: 'Détecteur inductif 2 fils (BN, BU : en série avec l\'entrée)', c: 'Capteurs', w: 50, h: 60, p: [[14, 0], [14, 60]], pn: 'BN BU', s2: true,
    b: '<path d="M14 0 V10" stroke="#8b5a2b" stroke-width="1.8"/><path d="M14 50 V60" stroke="#2563eb" stroke-width="1.8"/>' +
      '<rect x="2" y="10" width="46" height="40" rx="2"/><path d="M14 10 V20 M14 36 V50 M14 36 L7 22"/><path d="M11 29 H25" stroke-dasharray="2 2" stroke-width="1"/><path d="M33 22 L41 30 L33 38 L25 30 Z"/>' +
      '<circle cx="42" cy="16" r="2.6" fill="LEDF" stroke-width="0.9"/>' +
      '<path d="M29.5 30 q0.9 -1.8 1.8 0 t1.8 0 t1.8 0" stroke-width="0.9"/>' },
  cap2: { n: 'Détecteur capacitif 2 fils (BN, BU : en série avec l\'entrée)', c: 'Capteurs', w: 50, h: 60, p: [[14, 0], [14, 60]], pn: 'BN BU', s2: true,
    b: '<path d="M14 0 V10" stroke="#8b5a2b" stroke-width="1.8"/><path d="M14 50 V60" stroke="#2563eb" stroke-width="1.8"/>' +
      '<rect x="2" y="10" width="46" height="40" rx="2"/><path d="M14 10 V20 M14 36 V50 M14 36 L7 22"/><path d="M11 29 H25" stroke-dasharray="2 2" stroke-width="1"/><path d="M33 22 L41 30 L33 38 L25 30 Z"/>' +
      '<circle cx="42" cy="16" r="2.6" fill="LEDF" stroke-width="0.9"/>' +
      '<path d="M31.5 26.5 V33.5 M34.5 26.5 V33.5" stroke-width="1"/>' },
  ev_bobine: { n: 'Bobine d\'électrovanne / de distributeur (Y)', c: 'Capteurs', w: 40, h: 20, p: [[0, 10], [40, 10]],
    b: '<path d="M0 10 H15 M25 10 H40"/><rect x="15" y="1" width="10" height="18"/><path d="M15 19 L25 1" stroke-width="0.9"/>' },
  inter_maintenu: { n: 'Commutateur / interrupteur à accrochage', c: 'Capteurs', w: 40, h: 40, p: [[0, 10], [40, 10]],
    b: '<path d="M0 10 H14 M26 10 H40 M26 10 L12 17"/><path d="M19 14 V30" stroke-dasharray="2 2"/><path d="M14 30 H24 M14 30 L12 34 M24 30 L26 26"/>' },
};
