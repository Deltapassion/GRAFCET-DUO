<p align="center"><img src="docs/icon.png" width="96" alt="GRAFCET DUO"></p>

# GRAFCET DUO

**Site : [deltapassion.github.io/GRAFCET-DUO](https://deltapassion.github.io/GRAFCET-DUO/)** · **Version en ligne : [ouvrir](https://deltapassion.github.io/GRAFCET-DUO/app/GRAFCET-DUO.html)** · **Téléchargements : [Releases](https://github.com/Deltapassion/GRAFCET-DUO/releases/latest)** · **Notice : [12 langues](https://deltapassion.github.io/GRAFCET-DUO/notice/)**

Logiciel libre pour **dessiner un GRAFCET clair**, le **simuler avec une partie opérative animée** tirée de vrais TP,
puis obtenir les **programmes d'automates** : ladder Zelio avec sa fiche de saisie, OpenPLC (texte structuré) et Arduino
avec supervision en direct. Les élèves dessinent aussi le **schéma de raccordement** avec la bibliothèque de
[PDF DUO](https://deltapassion.github.io/PDF-DUO/).

*Jacques Branas, en collaboration avec Claude.ai* — licence GNU GPL v3 ou ultérieure.

![GRAFCET DUO](docs/notice/img/fr/01-ecran.jpg)

**Vidéos de présentation :** [en français](https://youtu.be/1c9ry7XGq6Q) · [in English](https://youtu.be/XAFYucfxG_k)

## Fonctions (version 1.0.0)

- **GRAFCET aéré** : étapes, transitions, actions, divergences et convergences en OU / en ET, reprises de séquence,
  temporisations (`5s/X2`), fronts (`↑a`, `↓a`), compteurs (`C1>=3`). Au clavier : **Entrée** ajoute la transition et l'étape
  suivantes ; « Aérer tout le GRAFCET » remet de l'espace partout ; vérification automatique.
- **Simulation** : étapes actives, transitions validées, pas à pas, vitesse ×0,25 à ×5 ; entrées actionnées depuis le panneau
  ou directement sur la partie opérative.
- **Parties opératives animées** tirées de TP : barrière de parking, perceuse (moteurs embarqués), porte coulissante avec
  personnes, transfert de pièces avec bac de réception, chariot, dégraissage, cuve, remplissage d'un réservoir…
  Chaque système affiche le **fonctionnement à programmer**.
- **Créer ses sujets** : tous les appareils se déplacent et se règlent (moteurs un ou deux sens, vérins, tapis, boutons,
  voyants, arrêt d'urgence, **12 types de capteurs**) ; **export du sujet élève** (fichier `.grafcet` sans GRAFCET ni schéma).
- **Hydraulique** : pompes, tuyaux, coudes, tés, croix, robinets, électrovannes, réservoirs, bâches, évacuations ;
  l'eau circule vraiment et les capteurs de niveau basculent.
- **Affectation** : repères Zelio, adresses OpenPLC, broches Arduino ; Zelio SR2B121BD, SR2E201BD, Crouzet Millenium 3 ;
  verrouillages des moteurs à deux sens.
- **Programmes** : ladder Zelio en monitoring, **fiche de saisie** pour Zelio Soft 2 / Crouzet Soft, équations,
  **OpenPLC (ST)**, **Arduino (.ino)** ; **supervision Arduino** en direct par le câble USB (Chrome, Edge).
- **Schéma de raccordement** : bibliothèque de symboles de PDF DUO, fils, repères déplaçables (à gauche par défaut),
  contacts animés en simulation, **relais thermique** qui se déclenche et se réarme, **corrigé automatique**.
- **Projets en onglets** (réduire, plein écran, fermer), Annuler / Rétablir / Supprimer, enregistrement automatique,
  fichiers `.grafcet`, export SVG.
- **12 langues** : français, anglais, espagnol, portugais, allemand, italien, grec, chinois, russe, ukrainien, arabe, albanais.

## Installation

Rien à installer : GRAFCET DUO tient dans **un seul fichier**, `GRAFCET-DUO.html`.

1. Téléchargez `GRAFCET-DUO.zip` depuis les [Releases](https://github.com/Deltapassion/GRAFCET-DUO/releases/latest)
   (le zip passe là où les réseaux d'établissement bloquent les `.exe`) et décompressez-le ;
2. double-cliquez sur `GRAFCET-DUO.html`. Il fonctionne **sans Internet**.

Navigateur conseillé : **Chrome** ou **Edge** (indispensables pour la supervision Arduino par USB) ; Firefox convient pour le reste.
On peut aussi l'utiliser directement **en ligne** depuis le site.

## Contenu du dépôt

| Chemin | Rôle |
|---|---|
| `GRAFCET-DUO.html` | le logiciel (fichier unique, hors ligne) |
| `docs/` | le site GitHub Pages : `index.html`, `app/` (version en ligne), `notice/` (une page HTML et un PDF par langue) |
| `src/` | les sources du logiciel (`node build.js`) |
| `packaging/notice/` | génération de la notice : `caps.py` (captures), `textes.py` (12 langues), `gen.py` (HTML + PDF) |
| `packaging/site/` | génération du site : `texts.py`, `gen_site.py` (liens des vidéos YouTube à renseigner dans `VIDEOS`) |
| `packaging/icon/` | icône |

## Soutenir le projet

GRAFCET DUO est gratuit et le restera. Pour le soutenir : **[ko-fi.com/djlatinjazz](https://ko-fi.com/djlatinjazz)**.
Contact : **deltapassion@gmx.com**.

---

## English

**GRAFCET DUO** is free software to **draw a clear GRAFCET**, **simulate it with an animated operative part** taken from real
lab exercises, and get **PLC programs**: Zelio ladder with its input sheet, OpenPLC (structured text) and Arduino with live
supervision. Students can also draw the **wiring diagram** with the PDF DUO symbol library. A single HTML file, nothing to install,
works offline; interface and user guide in 12 languages.
Site: [deltapassion.github.io/GRAFCET-DUO](https://deltapassion.github.io/GRAFCET-DUO/) — video: [English presentation](https://youtu.be/XAFYucfxG_k) — GNU GPL v3 — Jacques Branas, in collaboration with Claude.ai.
