# Sources de GRAFCET DUO

`GRAFCET-DUO.html` est assemblé à partir de ces fichiers :

```
sh firmware/build.sh   # (seulement si gdrt.c a changé) recompile le moteur Arduino → firmware/gdrt.hex (avr-gcc)
python3 i18n/conv.py   # produit i18n/<langue>.json à partir de i18n/src/*.txt
node build.js          # produit GRAFCET-DUO.html (à copier à la racine du dépôt et dans docs/app/)
```

- `template.html` : page, styles, emplacements `/*CORE*/`, `/*UI*/`, `/*PO*/`, `/*SCH*/`, `/*RAC*/`, `/*SYMS*/`
- `core.js` : modèle GRAFCET, simulation, génération des programmes (ladder Zelio, ST, Arduino)
- `ladder.js` : programmation directe en ladder (grille, simulation, ST, Arduino, texte de saisie) · `ladui.js` : son éditeur
- `rt.js` : traduction du GRAFCET / ladder pour le moteur Arduino et téléversement par le bootloader (STK500, Web Serial)
- `firmware/gdrt.c` : moteur d'exécution pour Arduino Uno / Nano (ATmega328P) ; le programme traduit est rangé en flash à 0x4000
- `py.js` : traduction en Python (Raspberry Pi, gpiozero) et MicroPython (Raspberry Pi Pico), transfert vers le Pico (REPL brut)
- `rx.js` : automate RX03T — traduction du GRAFCET en boucles de commandes (16 boucles × 150 lignes, relais internes B00 à B23),
  fichier `.mrx` du logiciel du constructeur (Controller Editor) et transfert direct par USB HID (WebHID, VID 0510 / PID 0005).
  Format de l'image (9216 octets), commandes et protocole décrits en tête du fichier.
  Banc d'essai : `node test/rxtest.js test/rx_essai.grafcet essai.mrx` (listing + exécution simulée des boucles)
- `ui.js` : interface (édition, projets en onglets, panneaux, transfert, couleurs, mise à jour) · `po.js` + `po_assets.js` : parties opératives animées
- `schema.js`, `raccord.js`, `symlib_pdfduo.js`, `symlib_extra.js`, `symlib_boards.js` : schéma de raccordement,
  symboles, cartes Arduino / Raspberry Pi / Pico et alimentations
- `i18n.js` + `i18n/` : traduction de l'interface (12 langues). Les traductions se rédigent dans `i18n/src/<langue>.txt`
  (« index|traduction », aligné sur `i18n/_keys.json`) puis `python3 i18n/conv.py` produit `i18n/<langue>.json`.

Moteur Arduino : format du programme (en-tête `GD` v1, entrées avec drapeaux tirage / NF, sorties, étapes, compteurs,
temporisations ladder, liste V, code d'initialisation et code du cycle) et jeu d'instructions décrits en tête de `rt.js`
et de `firmware/gdrt.c`. Les deux fichiers doivent rester en accord.
