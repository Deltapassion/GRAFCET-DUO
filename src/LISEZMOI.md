# Sources de GRAFCET DUO

`GRAFCET-DUO.html` est assemblé à partir de ces fichiers :

```
python3 i18n/conv.py   # produit i18n/<langue>.json à partir de i18n/src/*.txt
node build.js          # produit GRAFCET-DUO.html (à copier à la racine du dépôt et dans docs/app/)
```

- `template.html` : page, styles, emplacements `/*CORE*/`, `/*UI*/`, `/*PO*/`, `/*SCH*/`, `/*RAC*/`, `/*SYMS*/`
- `core.js` : modèle GRAFCET, simulation, génération des programmes (ladder Zelio, ST, Arduino)
- `ui.js` : interface (édition, projets en onglets, panneaux) · `po.js` + `po_assets.js` : parties opératives animées
- `schema.js`, `raccord.js`, `symlib_pdfduo.js`, `symlib_extra.js` : schéma de raccordement et bibliothèque de symboles
- `i18n.js` + `i18n/` : traduction de l'interface (12 langues). Les traductions se rédigent dans `i18n/src/<langue>.txt`
  (« index|traduction », aligné sur `i18n/_keys.json`) puis `python3 i18n/conv.py` produit `i18n/<langue>.json`.
