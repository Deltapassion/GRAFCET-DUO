# -*- coding: utf-8 -*-
"""Textes de la notice dans les 12 langues : T[langue] = {title, sub, intro, sec, cap, ui}"""
T = {}

# ======================================================== fr
T['fr'] = {
'title': "Notice d'utilisation",
'sub': "GRAFCET, simulation, parties opératives animées et programmes d'automates — logiciel libre",
'intro': "GRAFCET DUO sert à dessiner un GRAFCET clair et aéré, à le simuler avec une partie opérative animée tirée de vrais TP (barrière, perceuse, porte coulissante, transfert de pièces, réservoir…), puis à obtenir les programmes : ladder Zelio avec sa fiche de saisie, OpenPLC (ST) et Arduino avec supervision. Les élèves peuvent aussi dessiner le schéma de raccordement avec la bibliothèque de PDF DUO. Les numéros rouges des captures renvoient aux listes placées dessous.",
'sec': [
 ("1. Installation et lancement", [
  "GRAFCET DUO tient dans <b>un seul fichier</b> : <code>GRAFCET-DUO.html</code>. Il n'y a rien à installer. Double-cliquez dessus : il s'ouvre dans le navigateur et fonctionne <b>sans Internet</b>.",
  "Utilisez de préférence <b>Chrome</b> ou <b>Edge</b> : ce sont les seuls navigateurs qui savent parler à une carte Arduino par le câble USB (supervision). Firefox convient pour tout le reste.",
  "Si le réseau de l'établissement bloque les téléchargements, prenez <code>GRAFCET-DUO.zip</code> : décompressez-le et ouvrez le fichier HTML. Vous pouvez aussi l'utiliser en ligne depuis le site, sans rien télécharger.",
  "Le travail est <b>enregistré automatiquement</b> dans le navigateur : en rouvrant le fichier sur le même ordinateur, vous retrouvez vos projets. Pour changer d'ordinateur, utilisez <i>Enregistrer</i> (fichier <code>.grafcet</code>)."]),
 ("2. L'écran", [
  "En haut : les boutons de fichier, la <b>langue</b> de l'interface et, juste dessous, les <b>onglets de projets</b> (plusieurs projets ouverts en même temps).",
  "La deuxième ligne donne les onglets de travail : <b>GRAFCET</b>, <b>Ladder (Zelio)</b>, <b>Programmes générés</b>, <b>Partie opérative</b>, <b>Affectation</b>, <b>Raccordement</b>, puis <b>Annuler</b>, <b>Rétablir</b>, <b>Supprimer</b> et les trois modes <b>Édition</b>, <b>Simulation</b>, <b>Supervision Arduino</b>.",
  "À droite, le panneau change selon ce qui est sélectionné : propriétés de l'étape ou de la transition, variables du système, vérification du GRAFCET et aide-mémoire des réceptivités."]),
 ("3. Dessiner un GRAFCET", [
  "Cliquez sur une étape, une action ou une réceptivité pour la modifier ; glissez pour déplacer ; <b>Suppr</b> efface, la molette zoome.",
  "Le plus rapide : sélectionnez une étape et appuyez sur <b>Entrée</b> (ou « ＋ Transition et étape en dessous ») ; la suite se place toute seule, bien espacée. « Aérer tout le GRAFCET » remet de l'air partout.",
  "Réceptivités : <code>a·b</code> ou <code>a.b</code> pour ET, <code>a+b</code> pour OU, <code>/a</code> pour NON, <code>↑a</code> front montant, <code>↓a</code> front descendant, <code>5s/X2</code> temporisation, <code>X3</code> étape active, <code>C1>=3</code> compteur, <code>=1</code> toujours vraie.",
  "Divergences et convergences en OU ou en ET, reprises de séquence : utilisez les boutons du panneau et « Relier à cette étape ». Le panneau <i>Vérification</i> signale les erreurs (étape sans sortie, variable inconnue…)."]),
 ("4. Simuler", [
  "Passez en mode <b>Simulation</b> puis <b>Lancer</b>. Les étapes actives sont en vert, les transitions validées en orange. <b>Pas à pas</b> avance d'un cycle, <b>Init</b> revient à l'étape initiale, la vitesse se règle de ×0,25 à ×5.",
  "Cliquez sur les entrées à droite pour les actionner, ou directement sur la partie opérative : boutons, capteurs, boîtes, personnes, véhicules… Les sorties s'allument et le système bouge."]),
 ("5. La partie opérative", [
  "L'onglet <b>Partie opérative</b> propose des systèmes prêts tirés de TP : barrière de parking, perceuse, porte coulissante, transfert de pièces, chariot, cuve, remplissage d'un réservoir… <i>Charger le système</i> donne la partie opérative seule (pour que les élèves écrivent le GRAFCET) ; <i>Système + GRAFCET corrigé</i> charge aussi la correction.",
  "Le cadre jaune <b>Fonctionnement à programmer</b> affiche le scénario du TP ; il se modifie et se réduit.",
  "Tout se déplace : moteurs, vérins, capteurs, éléments du décor. Glissez un appareil pour le placer, cliquez dessus pour régler ses variables, <b>R</b> le fait pivoter. « ↺ Tout remettre à sa place » annule les déplacements. Le menu <i>Ajouter</i> donne boutons, voyants, arrêt d'urgence, douze types de capteurs, moteurs (un ou deux sens), vérins, tapis, éléments hydrauliques…",
  "Pour créer un sujet, partez d'une page blanche ou d'un système existant, puis <b>Exporter le sujet élève</b> : vous obtenez un fichier <code>.grafcet</code> sans GRAFCET ni schéma, à ouvrir sur un autre ordinateur avec <i>Ouvrir</i>. (« Exporter SVG » ne fait qu'une image du GRAFCET.)"]),
 ("6. Hydraulique", [
  "Pompes, tuyaux, coudes, tés, croix, robinets manuels, électrovannes, réservoirs, bâches et évacuations se posent sur une grille et se raccordent tout seuls par leurs piquages.",
  "En simulation, l'eau circule réellement : la pompe aspire dans une bâche ou un réservoir et refoule, les réservoirs se vident par gravité quand un robinet est ouvert, et les flèches montrent le sens de l'eau. Les capteurs de niveau (haut, moyen, bas ou intermédiaires) basculent quand l'eau les atteint."]),
 ("7. Affectation et automates", [
  "L'onglet <b>Affectation</b> attribue chaque variable à une entrée ou une sortie : repère Zelio (I1, Q1…), adresse OpenPLC (%IX0.0…) et broche Arduino. Les repères sont proposés automatiquement mais vous pouvez imposer les vôtres pour coller à votre câblage.",
  "Choisissez le modèle d'automate (Zelio générique, SR2B121BD, SR2E201BD ou Crouzet Millenium 3 CD20), le composant de chaque variable pour le schéma, et les verrouillages électriques et mécaniques des moteurs à deux sens."]),
 ("8. Programmes et transfert", [
  "<b>Ladder (Zelio)</b> : le programme en ladder, avec un relais auxiliaire M par étape. En simulation, contacts et bobines s'allument (monitoring). Le bouton <b>Fiche Zelio</b> donne une fiche imprimable pour saisir le programme dans Zelio Soft 2 (ou Crouzet Soft).",
  "<b>Programmes générés</b> : équations, ladder Zelio en texte, <b>OpenPLC</b> en texte structuré (ST) et <b>Arduino</b> (.ino). Copiez-les ou téléchargez-les.",
  "<b>Supervision Arduino</b> : téléversez le programme Arduino, branchez la carte en USB, passez en mode Supervision Arduino et, dans Chrome ou Edge, cliquez sur <i>Connecter l'Arduino</i>. Le GRAFCET et la partie opérative suivent en direct ce que fait la carte."]),
 ("9. Schéma de raccordement", [
  "Dans l'onglet <b>Raccordement</b>, l'élève dessine le schéma avec la bibliothèque de symboles de PDF DUO : alimentation, protections, automate, boutons, capteurs, bobines, moteurs. L'outil <b>Fil</b> relie les bornes ; <b>Pivoter</b>, <b>Miroir</b> et <b>Supprimer</b> agissent sur la sélection.",
  "Le repère de chaque appareil (KM1, S1…) est placé à gauche pour laisser passer les fils ; il se déplace à la souris ou se choisit dans le panneau. Donnez à un symbole sa variable du GRAFCET : en simulation, le contact s'ouvre ou se ferme comme sur l'installation.",
  "<b>Relais thermique</b> : en simulation, cliquez sur le relais thermique (F1) : il clignote en orange foncé et ses contacts portant le même repère basculent (le contact à ouverture s'ouvre). Cliquez sur le contact ouvert pour le refermer : le relais est réarmé et s'arrête de clignoter.",
  "La case <b>Corrigé automatique</b> affiche le schéma de raccordement complet tiré de l'affectation, pour la correction."]),
 ("10. Projets, fichiers et langues", [
  "Chaque projet a son onglet : « ＋ » en ouvre un nouveau, <b>–</b> le réduit, <b>□</b> l'affiche en plein écran, <b>×</b> le ferme (avec confirmation). Au démarrage, une page blanche vous attend à côté de vos projets.",
  "<i>Enregistrer</i> télécharge un fichier <code>.grafcet</code> ; <i>Ouvrir</i> le recharge. <i>Exemple</i> charge un GRAFCET de démonstration ; <i>Exporter SVG</i> produit une image du GRAFCET pour un document.",
  "L'interface existe en douze langues : français, anglais, espagnol, portugais, allemand, italien, grec, chinois, russe, ukrainien, arabe et albanais. Le choix se fait en haut à droite et reste mémorisé."]),
 ("11. Soutenir le projet", [
  "GRAFCET DUO est un logiciel libre (GNU GPL v3) créé par Jacques Branas, professeur en lycée professionnel, en collaboration avec Claude.ai. Il est gratuit et le restera.",
  "Pour signaler un problème ou proposer une idée : <b>deltapassion@gmx.com</b>. Pour soutenir le projet : <b>ko-fi.com/djlatinjazz</b>.",
  "Site : <b>deltapassion.github.io/GRAFCET-DUO</b> — voir aussi <b>PDF DUO</b> (PDF, schémas électriques, plans) : <b>deltapassion.github.io/PDF-DUO</b>."]),
],
'cap': {
 '01-ecran.jpg': ("L'écran de GRAFCET DUO : transfert de pièces avec sa partie opérative", ["Onglets de projets : réduire, plein écran, fermer, ＋ nouveau", "Fichier : Nouveau, Ouvrir, Enregistrer, Exemple, Exporter SVG, Fiche Zelio, À propos", "Langue de l'interface", "Onglets de travail", "Annuler, Rétablir, Supprimer", "Modes Édition, Simulation, Supervision Arduino", "Partie opérative affichée à côté du GRAFCET", "Outils : sélection, étape initiale, relier, annuler, zoom, partie opérative", "Panneau : propriétés, variables, vérification, aide-mémoire"]),
 '02-edition.jpg': ("Construire le GRAFCET à partir d'une étape sélectionnée", ["Étape sélectionnée", "＋ Action", "＋ Transition", "Transition et étape en dessous (touche Entrée)", "Divergence en OU (2 branches)"]),
 '03-simulation.jpg': ("La simulation", ["Étapes actives en vert, transitions validées en orange", "Entrées : cliquer pour actionner", "Sorties", "Lancer / Pause, Pas à pas, Init, vitesse", "La partie opérative bouge en même temps"]),
 '04-partie-operative.jpg': ("L'onglet Partie opérative : la perceuse et son GRAFCET", ["Système prêt", "Charger le système, ou avec le GRAFCET corrigé", "Exporter le sujet élève", "Ajouter un appareil", "Fonctionnement à programmer (Modifier, Réduire)", "Système animé : glisser pour placer, cliquer pour régler", "GRAFCET affiché à côté"]),
 '05-hydraulique.jpg': ("Remplissage d'un réservoir en simulation : la pompe refoule, le robinet ouvert vide la cuve", []),
 '06-affectation.jpg': ("L'affectation des entrées et sorties", ["Modèle d'automate", "Repère Zelio", "Adresse OpenPLC", "Composant dans le schéma", "Verrouillage des moteurs à deux sens"]),
 '07-ladder.jpg': ("Le ladder Zelio en monitoring pendant la simulation", []),
 '09-programmes.jpg': ("Le programme Arduino généré", []),
 '08-raccordement.jpg': ("Le schéma de raccordement dessiné par l'élève", ["Bibliothèque de symboles", "Outils : Sélection, Fil, Pivoter, Miroir, Supprimer, zoom", "Corrigé automatique", "Panneau du symbole : repère, variable, place du repère"]),
},
'ui': {'dl': "Télécharger le PDF", 'back': "Retour au site", 'toc': "Sommaire", 'lang': "Langue", 'by': "Jacques Branas, en collaboration avec Claude.ai"},
}

# ======================================================== en
T['en'] = {
'title': "User guide",
'sub': "GRAFCET, simulation, animated operative parts and PLC programs — free software",
'intro': "GRAFCET DUO lets you draw a clear, well-spaced GRAFCET, simulate it with an animated operative part taken from real lab exercises (barrier, drill, sliding door, part transfer, tank…), then get the programs: Zelio ladder with its input sheet, OpenPLC (ST) and Arduino with live supervision. Students can also draw the wiring diagram with the PDF DUO symbol library. The red numbers on the screenshots refer to the lists below them.",
'sec': [
 ("1. Installing and starting", [
  "GRAFCET DUO is <b>a single file</b>: <code>GRAFCET-DUO.html</code>. There is nothing to install. Double-click it: it opens in your browser and works <b>without Internet</b>.",
  "Preferably use <b>Chrome</b> or <b>Edge</b>: they are the only browsers that can talk to an Arduino board over the USB cable (supervision). Firefox is fine for everything else.",
  "If the school network blocks downloads, take <code>GRAFCET-DUO.zip</code>: unzip it and open the HTML file. You can also use it online from the website, without downloading anything.",
  "Your work is <b>saved automatically</b> in the browser: when you reopen the file on the same computer, your projects are back. To move to another computer, use <i>Save</i> (a <code>.grafcet</code> file)."]),
 ("2. The screen", [
  "At the top: the file buttons, the interface <b>language</b> and, just below, the <b>project tabs</b> (several projects open at the same time).",
  "The second line holds the work tabs: <b>GRAFCET</b>, <b>Ladder (Zelio)</b>, <b>Generated programs</b>, <b>Operative part</b>, <b>Assignment</b>, <b>Wiring</b>, then <b>Undo</b>, <b>Redo</b>, <b>Delete</b> and the three modes <b>Edit</b>, <b>Simulation</b>, <b>Arduino supervision</b>.",
  "On the right, the panel follows the selection: properties of the step or transition, system variables, GRAFCET check and a reminder of the receptivity syntax."]),
 ("3. Drawing a GRAFCET", [
  "Click a step, an action or a receptivity to edit it; drag to move; <b>Del</b> deletes, the mouse wheel zooms.",
  "Fastest way: select a step and press <b>Enter</b> (or “＋ Transition and step below”); the next part is placed automatically, well spaced. “Space out the whole GRAFCET” gives air everywhere again.",
  "Receptivities: <code>a·b</code> or <code>a.b</code> for AND, <code>a+b</code> for OR, <code>/a</code> for NOT, <code>↑a</code> rising edge, <code>↓a</code> falling edge, <code>5s/X2</code> timer, <code>X3</code> active step, <code>C1>=3</code> counter, <code>=1</code> always true.",
  "OR and AND divergences and convergences, sequence jumps: use the panel buttons and “Link to this step”. The <i>Check</i> panel reports errors (step without exit, unknown variable…)."]),
 ("4. Simulating", [
  "Switch to <b>Simulation</b> mode, then <b>Run</b>. Active steps are green, enabled transitions orange. <b>Step by step</b> advances one cycle, <b>Init</b> returns to the initial step, speed goes from ×0.25 to ×5.",
  "Click the inputs on the right to operate them, or directly on the operative part: buttons, sensors, boxes, people, vehicles… The outputs light up and the system moves."]),
 ("5. The operative part", [
  "The <b>Operative part</b> tab offers ready-made systems taken from lab exercises: car park barrier, drill, sliding door, part transfer, trolley, tank, tank filling… <i>Load the system</i> gives the operative part alone (so that students write the GRAFCET); <i>System + GRAFCET answer key</i> also loads the solution.",
  "The yellow box <b>Operation to program</b> shows the exercise scenario; it can be edited and collapsed.",
  "Everything can be moved: motors, cylinders, sensors, scenery. Drag a device to place it, click it to set its variables, <b>R</b> rotates it. “↺ Put everything back in place” cancels the moves. The <i>Add</i> menu gives buttons, lamps, emergency stop, twelve sensor types, motors (one or two directions), cylinders, conveyors, hydraulic parts…",
  "To create an exercise, start from a blank page or an existing system, then <b>Export the student exercise</b>: you get a <code>.grafcet</code> file without GRAFCET or diagram, to open on another computer with <i>Open</i>. (“Export SVG” only makes a picture of the GRAFCET.)"]),
 ("6. Hydraulics", [
  "Pumps, pipes, elbows, tees, crosses, manual valves, solenoid valves, tanks, sumps and drains are placed on a grid and connect by themselves through their ports.",
  "In simulation, water really flows: the pump draws from a sump or a tank and delivers, tanks empty by gravity when a valve is open, and arrows show the direction of flow. Level sensors (high, middle, low or intermediate) switch when the water reaches them."]),
 ("7. Assignment and PLCs", [
  "The <b>Assignment</b> tab maps each variable to an input or output: Zelio address (I1, Q1…), OpenPLC address (%IX0.0…) and Arduino pin. Addresses are proposed automatically, but you can force your own to match your wiring.",
  "Choose the PLC model (generic Zelio, SR2B121BD, SR2E201BD or Crouzet Millenium 3 CD20), the component of each variable for the diagram, and the electrical and mechanical interlocks of reversing motors."]),
 ("8. Programs and transfer", [
  "<b>Ladder (Zelio)</b>: the ladder program, with one auxiliary relay M per step. In simulation, contacts and coils light up (monitoring). The <b>Zelio sheet</b> button gives a printable sheet to enter the program in Zelio Soft 2 (or Crouzet Soft).",
  "<b>Generated programs</b>: equations, Zelio ladder as text, <b>OpenPLC</b> in structured text (ST) and <b>Arduino</b> (.ino). Copy or download them.",
  "<b>Arduino supervision</b>: upload the Arduino program, plug the board in over USB, switch to Arduino supervision mode and, in Chrome or Edge, click <i>Connect the Arduino</i>. The GRAFCET and the operative part follow what the board does, live."]),
 ("9. Wiring diagram", [
  "In the <b>Wiring</b> tab, students draw the diagram with the PDF DUO symbol library: power supply, protection, PLC, push buttons, sensors, coils, motors. The <b>Wire</b> tool joins terminals; <b>Rotate</b>, <b>Mirror</b> and <b>Delete</b> act on the selection.",
  "Each device label (KM1, S1…) is placed on the left to leave room for the wires; drag it with the mouse or choose its position in the panel. Give a symbol its GRAFCET variable: in simulation, the contact opens or closes as on the real installation.",
  "<b>Thermal overload relay</b>: in simulation, click the overload relay (F1): it flashes dark orange and its contacts with the same label switch (the NC contact opens). Click the open contact to close it again: the relay is reset and stops flashing.",
  "The <b>Automatic answer key</b> box shows the complete wiring diagram built from the assignment, for marking."]),
 ("10. Projects, files and languages", [
  "Each project has its own tab: “＋” opens a new one, <b>–</b> collapses it, <b>□</b> shows it full screen, <b>×</b> closes it (with confirmation). At start-up, a blank page waits next to your projects.",
  "<i>Save</i> downloads a <code>.grafcet</code> file; <i>Open</i> loads it again. <i>Example</i> loads a demonstration GRAFCET; <i>Export SVG</i> makes a picture of the GRAFCET for a document.",
  "The interface exists in twelve languages: French, English, Spanish, Portuguese, German, Italian, Greek, Chinese, Russian, Ukrainian, Arabic and Albanian. Choose at the top right; the choice is remembered."]),
 ("11. Supporting the project", [
  "GRAFCET DUO is free software (GNU GPL v3) created by Jacques Branas, a vocational high school teacher, in collaboration with Claude.ai. It is free and will remain so.",
  "To report a problem or suggest an idea: <b>deltapassion@gmx.com</b>. To support the project: <b>ko-fi.com/djlatinjazz</b>.",
  "Website: <b>deltapassion.github.io/GRAFCET-DUO</b> — see also <b>PDF DUO</b> (PDF, electrical diagrams, plans): <b>deltapassion.github.io/PDF-DUO</b>."]),
],
'cap': {
 '01-ecran.jpg': ("The GRAFCET DUO screen: part transfer with its operative part", ["Project tabs: collapse, full screen, close, ＋ new", "File: New, Open, Save, Example, Export SVG, Zelio sheet, About", "Interface language", "Work tabs", "Undo, Redo, Delete", "Edit, Simulation, Arduino supervision modes", "Operative part shown next to the GRAFCET", "Tools: select, initial step, link, undo, zoom, operative part", "Panel: properties, variables, check, reminder"]),
 '02-edition.jpg': ("Building the GRAFCET from a selected step", ["Selected step", "＋ Action", "＋ Transition", "Transition and step below (Enter key)", "OR divergence (2 branches)"]),
 '03-simulation.jpg': ("Simulation", ["Active steps in green, enabled transitions in orange", "Inputs: click to operate", "Outputs", "Run / Pause, Step by step, Init, speed", "The operative part moves at the same time"]),
 '04-partie-operative.jpg': ("The Operative part tab: the drill and its GRAFCET", ["Ready-made system", "Load the system, or with the GRAFCET answer key", "Export the student exercise", "Add a device", "Operation to program (Edit, Collapse)", "Animated system: drag to place, click to set", "GRAFCET shown alongside"]),
 '05-hydraulique.jpg': ("Tank filling in simulation: the pump delivers, the open valve empties the tank", []),
 '06-affectation.jpg': ("Input and output assignment", ["PLC model", "Zelio address", "OpenPLC address", "Component in the diagram", "Interlock of reversing motors"]),
 '07-ladder.jpg': ("Zelio ladder in monitoring during simulation", []),
 '09-programmes.jpg': ("The generated Arduino program", []),
 '08-raccordement.jpg': ("The wiring diagram drawn by the student", ["Symbol library", "Tools: Select, Wire, Rotate, Mirror, Delete, zoom", "Automatic answer key", "Symbol panel: label, variable, label position"]),
},
'ui': {'dl': "Download the PDF", 'back': "Back to website", 'toc': "Contents", 'lang': "Language", 'by': "Jacques Branas, in collaboration with Claude.ai"},
}

# ======================================================== es
T['es'] = {
'title': "Manual de uso",
'sub': "GRAFCET, simulación, partes operativas animadas y programas de autómatas — software libre",
'intro': "GRAFCET DUO sirve para dibujar un GRAFCET claro y espaciado, simularlo con una parte operativa animada sacada de prácticas reales (barrera, taladro, puerta corredera, transferencia de piezas, depósito…) y obtener los programas: ladder Zelio con su ficha de introducción, OpenPLC (ST) y Arduino con supervisión. Los alumnos también pueden dibujar el esquema de cableado con la biblioteca de símbolos de PDF DUO. Los números rojos de las capturas remiten a las listas de debajo.",
'sec': [
 ("1. Instalación y arranque", [
  "GRAFCET DUO cabe en <b>un solo archivo</b>: <code>GRAFCET-DUO.html</code>. No hay nada que instalar. Haga doble clic: se abre en el navegador y funciona <b>sin Internet</b>.",
  "Utilice preferiblemente <b>Chrome</b> o <b>Edge</b>: son los únicos navegadores capaces de comunicarse con una placa Arduino por el cable USB (supervisión). Firefox sirve para todo lo demás.",
  "Si la red del centro bloquea las descargas, utilice <code>GRAFCET-DUO.zip</code>: descomprímalo y abra el archivo HTML. También puede usarlo en línea desde el sitio web, sin descargar nada.",
  "El trabajo se <b>guarda automáticamente</b> en el navegador: al volver a abrir el archivo en el mismo ordenador, recupera sus proyectos. Para cambiar de ordenador, use <i>Guardar</i> (archivo <code>.grafcet</code>)."]),
 ("2. La pantalla", [
  "Arriba: los botones de archivo, el <b>idioma</b> de la interfaz y, justo debajo, las <b>pestañas de proyectos</b> (varios proyectos abiertos a la vez).",
  "La segunda línea contiene las pestañas de trabajo: <b>GRAFCET</b>, <b>Ladder (Zelio)</b>, <b>Programas generados</b>, <b>Parte operativa</b>, <b>Asignación</b>, <b>Cableado</b>, después <b>Deshacer</b>, <b>Rehacer</b>, <b>Eliminar</b> y los tres modos <b>Edición</b>, <b>Simulación</b>, <b>Supervisión Arduino</b>.",
  "A la derecha, el panel cambia según la selección: propiedades de la etapa o de la transición, variables del sistema, verificación del GRAFCET y recordatorio de las receptividades."]),
 ("3. Dibujar un GRAFCET", [
  "Haga clic en una etapa, una acción o una receptividad para modificarla; arrastre para mover; <b>Supr</b> borra, la rueda del ratón hace zoom.",
  "Lo más rápido: seleccione una etapa y pulse <b>Intro</b> (o «＋ Transición y etapa debajo»); lo siguiente se coloca solo, bien espaciado. «Espaciar todo el GRAFCET» vuelve a airear todo.",
  "Receptividades: <code>a·b</code> o <code>a.b</code> para Y, <code>a+b</code> para O, <code>/a</code> para NO, <code>↑a</code> flanco ascendente, <code>↓a</code> flanco descendente, <code>5s/X2</code> temporización, <code>X3</code> etapa activa, <code>C1>=3</code> contador, <code>=1</code> siempre verdadera.",
  "Divergencias y convergencias en O o en Y, saltos de secuencia: use los botones del panel y «Unir a esta etapa». El panel <i>Verificación</i> indica los errores (etapa sin salida, variable desconocida…)."]),
 ("4. Simular", [
  "Pase al modo <b>Simulación</b> y luego <b>Iniciar</b>. Las etapas activas están en verde, las transiciones validadas en naranja. <b>Paso a paso</b> avanza un ciclo, <b>Init</b> vuelve a la etapa inicial, la velocidad va de ×0,25 a ×5.",
  "Haga clic en las entradas de la derecha para accionarlas, o directamente en la parte operativa: botones, sensores, cajas, personas, vehículos… Las salidas se encienden y el sistema se mueve."]),
 ("5. La parte operativa", [
  "La pestaña <b>Parte operativa</b> propone sistemas listos sacados de prácticas: barrera de aparcamiento, taladro, puerta corredera, transferencia de piezas, carro, cuba, llenado de un depósito… <i>Cargar el sistema</i> da la parte operativa sola (para que los alumnos escriban el GRAFCET); <i>Sistema + GRAFCET corregido</i> carga también la solución.",
  "El recuadro amarillo <b>Funcionamiento que hay que programar</b> muestra el escenario de la práctica; se puede modificar y reducir.",
  "Todo se puede mover: motores, cilindros, sensores, decorado. Arrastre un aparato para colocarlo, haga clic para ajustar sus variables, <b>R</b> lo gira. «↺ Volver a colocar todo en su sitio» anula los desplazamientos. El menú <i>Añadir</i> ofrece pulsadores, pilotos, paro de emergencia, doce tipos de sensores, motores (uno o dos sentidos), cilindros, cintas, elementos hidráulicos…",
  "Para crear un ejercicio, parta de una página en blanco o de un sistema existente y luego <b>Exportar el ejercicio del alumno</b>: obtiene un archivo <code>.grafcet</code> sin GRAFCET ni esquema, que se abre en otro ordenador con <i>Abrir</i>. («Exportar SVG» solo crea una imagen del GRAFCET.)"]),
 ("6. Hidráulica", [
  "Bombas, tubos, codos, tes, cruces, grifos manuales, electroválvulas, depósitos, cisternas y desagües se colocan en una cuadrícula y se conectan solos por sus tomas.",
  "En simulación el agua circula de verdad: la bomba aspira de una cisterna o de un depósito e impulsa, los depósitos se vacían por gravedad cuando un grifo está abierto, y las flechas muestran el sentido del agua. Los sensores de nivel (alto, medio, bajo o intermedios) cambian cuando el agua los alcanza."]),
 ("7. Asignación y autómatas", [
  "La pestaña <b>Asignación</b> atribuye cada variable a una entrada o salida: referencia Zelio (I1, Q1…), dirección OpenPLC (%IX0.0…) y pin Arduino. Las referencias se proponen automáticamente, pero puede imponer las suyas para que coincidan con su cableado.",
  "Elija el modelo de autómata (Zelio genérico, SR2B121BD, SR2E201BD o Crouzet Millenium 3 CD20), el componente de cada variable para el esquema y los enclavamientos eléctricos y mecánicos de los motores de dos sentidos."]),
 ("8. Programas y transferencia", [
  "<b>Ladder (Zelio)</b>: el programa en ladder, con un relé auxiliar M por etapa. En simulación, contactos y bobinas se encienden (monitorización). El botón <b>Ficha Zelio</b> da una ficha imprimible para introducir el programa en Zelio Soft 2 (o Crouzet Soft).",
  "<b>Programas generados</b>: ecuaciones, ladder Zelio en texto, <b>OpenPLC</b> en texto estructurado (ST) y <b>Arduino</b> (.ino). Cópielos o descárguelos.",
  "<b>Supervisión Arduino</b>: cargue el programa Arduino, conecte la placa por USB, pase al modo Supervisión Arduino y, en Chrome o Edge, haga clic en <i>Conectar el Arduino</i>. El GRAFCET y la parte operativa siguen en directo lo que hace la placa."]),
 ("9. Esquema de cableado", [
  "En la pestaña <b>Cableado</b>, el alumno dibuja el esquema con la biblioteca de símbolos de PDF DUO: alimentación, protecciones, autómata, pulsadores, sensores, bobinas, motores. La herramienta <b>Cable</b> une los bornes; <b>Girar</b>, <b>Espejo</b> y <b>Eliminar</b> actúan sobre la selección.",
  "La referencia de cada aparato (KM1, S1…) se coloca a la izquierda para dejar pasar los cables; se desplaza con el ratón o se elige en el panel. Dé a un símbolo su variable del GRAFCET: en simulación, el contacto se abre o se cierra como en la instalación.",
  "<b>Relé térmico</b>: en simulación, haga clic en el relé térmico (F1): parpadea en naranja oscuro y sus contactos con la misma referencia cambian (el contacto normalmente cerrado se abre). Haga clic en el contacto abierto para volver a cerrarlo: el relé se rearma y deja de parpadear.",
  "La casilla <b>Corrección automática</b> muestra el esquema de cableado completo obtenido de la asignación, para la corrección."]),
 ("10. Proyectos, archivos e idiomas", [
  "Cada proyecto tiene su pestaña: «＋» abre uno nuevo, <b>–</b> lo reduce, <b>□</b> lo muestra a pantalla completa, <b>×</b> lo cierra (con confirmación). Al arrancar, una página en blanco le espera junto a sus proyectos.",
  "<i>Guardar</i> descarga un archivo <code>.grafcet</code>; <i>Abrir</i> lo vuelve a cargar. <i>Ejemplo</i> carga un GRAFCET de demostración; <i>Exportar SVG</i> crea una imagen del GRAFCET para un documento.",
  "La interfaz existe en doce idiomas: francés, inglés, español, portugués, alemán, italiano, griego, chino, ruso, ucraniano, árabe y albanés. Se elige arriba a la derecha y queda memorizado."]),
 ("11. Apoyar el proyecto", [
  "GRAFCET DUO es software libre (GNU GPL v3) creado por Jacques Branas, profesor de formación profesional, en colaboración con Claude.ai. Es gratuito y lo seguirá siendo.",
  "Para señalar un problema o proponer una idea: <b>deltapassion@gmx.com</b>. Para apoyar el proyecto: <b>ko-fi.com/djlatinjazz</b>.",
  "Sitio web: <b>deltapassion.github.io/GRAFCET-DUO</b> — vea también <b>PDF DUO</b> (PDF, esquemas eléctricos, planos): <b>deltapassion.github.io/PDF-DUO</b>."]),
],
'cap': {
 '01-ecran.jpg': ("La pantalla de GRAFCET DUO: transferencia de piezas con su parte operativa", ["Pestañas de proyectos: reducir, pantalla completa, cerrar, ＋ nuevo", "Archivo: Nuevo, Abrir, Guardar, Ejemplo, Exportar SVG, Ficha Zelio, Acerca de", "Idioma de la interfaz", "Pestañas de trabajo", "Deshacer, Rehacer, Eliminar", "Modos Edición, Simulación, Supervisión Arduino", "Parte operativa junto al GRAFCET", "Herramientas: selección, etapa inicial, unir, deshacer, zoom, parte operativa", "Panel: propiedades, variables, verificación, recordatorio"]),
 '02-edition.jpg': ("Construir el GRAFCET a partir de una etapa seleccionada", ["Etapa seleccionada", "＋ Acción", "＋ Transición", "Transición y etapa debajo (tecla Intro)", "Divergencia en O (2 ramas)"]),
 '03-simulation.jpg': ("La simulación", ["Etapas activas en verde, transiciones validadas en naranja", "Entradas: clic para accionar", "Salidas", "Iniciar / Pausa, Paso a paso, Init, velocidad", "La parte operativa se mueve al mismo tiempo"]),
 '04-partie-operative.jpg': ("La pestaña Parte operativa: el taladro y su GRAFCET", ["Sistema listo", "Cargar el sistema, o con el GRAFCET corregido", "Exportar el ejercicio del alumno", "Añadir un aparato", "Funcionamiento que hay que programar (Modificar, Reducir)", "Sistema animado: arrastrar para colocar, clic para ajustar", "GRAFCET al lado"]),
 '05-hydraulique.jpg': ("Llenado de un depósito en simulación: la bomba impulsa, el grifo abierto vacía la cuba", []),
 '06-affectation.jpg': ("La asignación de entradas y salidas", ["Modelo de autómata", "Referencia Zelio", "Dirección OpenPLC", "Componente en el esquema", "Enclavamiento de los motores de dos sentidos"]),
 '07-ladder.jpg': ("El ladder Zelio en monitorización durante la simulación", []),
 '09-programmes.jpg': ("El programa Arduino generado", []),
 '08-raccordement.jpg': ("El esquema de cableado dibujado por el alumno", ["Biblioteca de símbolos", "Herramientas: Selección, Cable, Girar, Espejo, Eliminar, zoom", "Corrección automática", "Panel del símbolo: referencia, variable, posición de la referencia"]),
},
'ui': {'dl': "Descargar el PDF", 'back': "Volver al sitio", 'toc': "Índice", 'lang': "Idioma", 'by': "Jacques Branas, en colaboración con Claude.ai"},
}

# ======================================================== pt
T['pt'] = {
'title': "Manual de utilização",
'sub': "GRAFCET, simulação, partes operativas animadas e programas de autómatos — software livre",
'intro': "O GRAFCET DUO serve para desenhar um GRAFCET claro e arejado, simulá-lo com uma parte operativa animada tirada de trabalhos práticos reais (barreira, berbequim, porta de correr, transferência de peças, reservatório…) e obter os programas: ladder Zelio com a sua ficha de introdução, OpenPLC (ST) e Arduino com supervisão. Os alunos também podem desenhar o esquema de cablagem com a biblioteca de símbolos do PDF DUO. Os números vermelhos das capturas remetem para as listas abaixo.",
'sec': [
 ("1. Instalação e arranque", [
  "O GRAFCET DUO cabe em <b>um único ficheiro</b>: <code>GRAFCET-DUO.html</code>. Não há nada a instalar. Faça duplo clique: abre no navegador e funciona <b>sem Internet</b>.",
  "Use de preferência o <b>Chrome</b> ou o <b>Edge</b>: são os únicos navegadores capazes de comunicar com uma placa Arduino pelo cabo USB (supervisão). O Firefox serve para tudo o resto.",
  "Se a rede da escola bloquear as transferências, use <code>GRAFCET-DUO.zip</code>: descomprima-o e abra o ficheiro HTML. Também pode usá-lo online a partir do site, sem transferir nada.",
  "O trabalho é <b>guardado automaticamente</b> no navegador: ao reabrir o ficheiro no mesmo computador, encontra os seus projetos. Para mudar de computador, use <i>Guardar</i> (ficheiro <code>.grafcet</code>)."]),
 ("2. O ecrã", [
  "Em cima: os botões de ficheiro, o <b>idioma</b> da interface e, logo abaixo, os <b>separadores de projetos</b> (vários projetos abertos ao mesmo tempo).",
  "A segunda linha tem os separadores de trabalho: <b>GRAFCET</b>, <b>Ladder (Zelio)</b>, <b>Programas gerados</b>, <b>Parte operativa</b>, <b>Atribuição</b>, <b>Cablagem</b>, depois <b>Anular</b>, <b>Refazer</b>, <b>Eliminar</b> e os três modos <b>Edição</b>, <b>Simulação</b>, <b>Supervisão Arduino</b>.",
  "À direita, o painel muda conforme a seleção: propriedades da etapa ou da transição, variáveis do sistema, verificação do GRAFCET e lembrete das recetividades."]),
 ("3. Desenhar um GRAFCET", [
  "Clique numa etapa, numa ação ou numa recetividade para a modificar; arraste para mover; <b>Delete</b> apaga, a roda do rato faz zoom.",
  "O mais rápido: selecione uma etapa e prima <b>Enter</b> (ou «＋ Transição e etapa abaixo»); a continuação coloca-se sozinha, bem espaçada. «Arejar todo o GRAFCET» volta a dar espaço a tudo.",
  "Recetividades: <code>a·b</code> ou <code>a.b</code> para E, <code>a+b</code> para OU, <code>/a</code> para NÃO, <code>↑a</code> flanco ascendente, <code>↓a</code> flanco descendente, <code>5s/X2</code> temporização, <code>X3</code> etapa ativa, <code>C1>=3</code> contador, <code>=1</code> sempre verdadeira.",
  "Divergências e convergências em OU ou em E, retomas de sequência: use os botões do painel e «Ligar a esta etapa». O painel <i>Verificação</i> assinala os erros (etapa sem saída, variável desconhecida…)."]),
 ("4. Simular", [
  "Passe ao modo <b>Simulação</b> e depois <b>Iniciar</b>. As etapas ativas ficam a verde, as transições validadas a laranja. <b>Passo a passo</b> avança um ciclo, <b>Init</b> volta à etapa inicial, a velocidade vai de ×0,25 a ×5.",
  "Clique nas entradas à direita para as acionar, ou diretamente na parte operativa: botões, sensores, caixas, pessoas, veículos… As saídas acendem-se e o sistema mexe-se."]),
 ("5. A parte operativa", [
  "O separador <b>Parte operativa</b> propõe sistemas prontos tirados de trabalhos práticos: barreira de parque, berbequim, porta de correr, transferência de peças, carro, cuba, enchimento de um reservatório… <i>Carregar o sistema</i> dá apenas a parte operativa (para os alunos escreverem o GRAFCET); <i>Sistema + GRAFCET corrigido</i> carrega também a correção.",
  "A caixa amarela <b>Funcionamento a programar</b> mostra o cenário do trabalho prático; pode ser modificada e reduzida.",
  "Tudo se pode deslocar: motores, cilindros, sensores, cenário. Arraste um aparelho para o colocar, clique nele para regular as variáveis, <b>R</b> roda-o. «↺ Repor tudo no lugar» anula os deslocamentos. O menu <i>Adicionar</i> dá botões, sinalizadores, paragem de emergência, doze tipos de sensores, motores (um ou dois sentidos), cilindros, tapetes, elementos hidráulicos…",
  "Para criar um exercício, parta de uma página em branco ou de um sistema existente e depois <b>Exportar o exercício do aluno</b>: obtém um ficheiro <code>.grafcet</code> sem GRAFCET nem esquema, para abrir noutro computador com <i>Abrir</i>. («Exportar SVG» apenas cria uma imagem do GRAFCET.)"]),
 ("6. Hidráulica", [
  "Bombas, tubos, curvas, tês, cruzetas, torneiras manuais, eletroválvulas, reservatórios, cisternas e esgotos colocam-se numa grelha e ligam-se sozinhos pelas suas tomadas.",
  "Em simulação a água circula mesmo: a bomba aspira de uma cisterna ou de um reservatório e impulsiona, os reservatórios esvaziam-se por gravidade quando uma torneira está aberta, e as setas mostram o sentido da água. Os sensores de nível (alto, médio, baixo ou intermédios) comutam quando a água os atinge."]),
 ("7. Atribuição e autómatos", [
  "O separador <b>Atribuição</b> atribui cada variável a uma entrada ou saída: referência Zelio (I1, Q1…), endereço OpenPLC (%IX0.0…) e pino Arduino. As referências são propostas automaticamente, mas pode impor as suas para corresponderem à sua cablagem.",
  "Escolha o modelo de autómato (Zelio genérico, SR2B121BD, SR2E201BD ou Crouzet Millenium 3 CD20), o componente de cada variável para o esquema e os encravamentos elétricos e mecânicos dos motores com dois sentidos."]),
 ("8. Programas e transferência", [
  "<b>Ladder (Zelio)</b>: o programa em ladder, com um relé auxiliar M por etapa. Em simulação, contactos e bobinas acendem-se (monitorização). O botão <b>Ficha Zelio</b> dá uma ficha imprimível para introduzir o programa no Zelio Soft 2 (ou Crouzet Soft).",
  "<b>Programas gerados</b>: equações, ladder Zelio em texto, <b>OpenPLC</b> em texto estruturado (ST) e <b>Arduino</b> (.ino). Copie-os ou transfira-os.",
  "<b>Supervisão Arduino</b>: carregue o programa Arduino, ligue a placa por USB, passe ao modo Supervisão Arduino e, no Chrome ou no Edge, clique em <i>Ligar o Arduino</i>. O GRAFCET e a parte operativa seguem em direto o que a placa faz."]),
 ("9. Esquema de cablagem", [
  "No separador <b>Cablagem</b>, o aluno desenha o esquema com a biblioteca de símbolos do PDF DUO: alimentação, proteções, autómato, botões, sensores, bobinas, motores. A ferramenta <b>Fio</b> liga os bornes; <b>Rodar</b>, <b>Espelho</b> e <b>Eliminar</b> atuam sobre a seleção.",
  "A referência de cada aparelho (KM1, S1…) fica à esquerda para deixar passar os fios; desloca-se com o rato ou escolhe-se no painel. Dê a um símbolo a sua variável do GRAFCET: em simulação, o contacto abre ou fecha como na instalação.",
  "<b>Relé térmico</b>: em simulação, clique no relé térmico (F1): pisca a laranja escuro e os seus contactos com a mesma referência comutam (o contacto normalmente fechado abre). Clique no contacto aberto para o voltar a fechar: o relé é rearmado e deixa de piscar.",
  "A caixa <b>Correção automática</b> mostra o esquema de cablagem completo obtido da atribuição, para a correção."]),
 ("10. Projetos, ficheiros e idiomas", [
  "Cada projeto tem o seu separador: «＋» abre um novo, <b>–</b> reduz, <b>□</b> mostra em ecrã inteiro, <b>×</b> fecha (com confirmação). No arranque, uma página em branco espera por si ao lado dos seus projetos.",
  "<i>Guardar</i> transfere um ficheiro <code>.grafcet</code>; <i>Abrir</i> volta a carregá-lo. <i>Exemplo</i> carrega um GRAFCET de demonstração; <i>Exportar SVG</i> cria uma imagem do GRAFCET para um documento.",
  "A interface existe em doze idiomas: francês, inglês, espanhol, português, alemão, italiano, grego, chinês, russo, ucraniano, árabe e albanês. A escolha faz-se em cima à direita e fica memorizada."]),
 ("11. Apoiar o projeto", [
  "O GRAFCET DUO é software livre (GNU GPL v3) criado por Jacques Branas, professor do ensino profissional, em colaboração com o Claude.ai. É gratuito e continuará a sê-lo.",
  "Para assinalar um problema ou propor uma ideia: <b>deltapassion@gmx.com</b>. Para apoiar o projeto: <b>ko-fi.com/djlatinjazz</b>.",
  "Site: <b>deltapassion.github.io/GRAFCET-DUO</b> — veja também o <b>PDF DUO</b> (PDF, esquemas elétricos, plantas): <b>deltapassion.github.io/PDF-DUO</b>."]),
],
'cap': {
 '01-ecran.jpg': ("O ecrã do GRAFCET DUO: transferência de peças com a sua parte operativa", ["Separadores de projetos: reduzir, ecrã inteiro, fechar, ＋ novo", "Ficheiro: Novo, Abrir, Guardar, Exemplo, Exportar SVG, Ficha Zelio, Sobre", "Idioma da interface", "Separadores de trabalho", "Anular, Refazer, Eliminar", "Modos Edição, Simulação, Supervisão Arduino", "Parte operativa ao lado do GRAFCET", "Ferramentas: seleção, etapa inicial, ligar, anular, zoom, parte operativa", "Painel: propriedades, variáveis, verificação, lembrete"]),
 '02-edition.jpg': ("Construir o GRAFCET a partir de uma etapa selecionada", ["Etapa selecionada", "＋ Ação", "＋ Transição", "Transição e etapa abaixo (tecla Enter)", "Divergência em OU (2 ramos)"]),
 '03-simulation.jpg': ("A simulação", ["Etapas ativas a verde, transições validadas a laranja", "Entradas: clicar para acionar", "Saídas", "Iniciar / Pausa, Passo a passo, Init, velocidade", "A parte operativa mexe-se ao mesmo tempo"]),
 '04-partie-operative.jpg': ("O separador Parte operativa: o berbequim e o seu GRAFCET", ["Sistema pronto", "Carregar o sistema, ou com o GRAFCET corrigido", "Exportar o exercício do aluno", "Adicionar um aparelho", "Funcionamento a programar (Modificar, Reduzir)", "Sistema animado: arrastar para colocar, clicar para regular", "GRAFCET ao lado"]),
 '05-hydraulique.jpg': ("Enchimento de um reservatório em simulação: a bomba impulsiona, a torneira aberta esvazia a cuba", []),
 '06-affectation.jpg': ("A atribuição das entradas e saídas", ["Modelo de autómato", "Referência Zelio", "Endereço OpenPLC", "Componente no esquema", "Encravamento dos motores com dois sentidos"]),
 '07-ladder.jpg': ("O ladder Zelio em monitorização durante a simulação", []),
 '09-programmes.jpg': ("O programa Arduino gerado", []),
 '08-raccordement.jpg': ("O esquema de cablagem desenhado pelo aluno", ["Biblioteca de símbolos", "Ferramentas: Seleção, Fio, Rodar, Espelho, Eliminar, zoom", "Correção automática", "Painel do símbolo: referência, variável, posição da referência"]),
},
'ui': {'dl': "Transferir o PDF", 'back': "Voltar ao site", 'toc': "Índice", 'lang': "Idioma", 'by': "Jacques Branas, em colaboração com o Claude.ai"},
}

# ======================================================== de
T['de'] = {
'title': "Bedienungsanleitung",
'sub': "GRAFCET, Simulation, animierte Prozesse und SPS-Programme — freie Software",
'intro': "Mit GRAFCET DUO zeichnen Sie einen klaren, luftigen GRAFCET, simulieren ihn mit einem animierten Prozess aus echten Laborübungen (Schranke, Bohrmaschine, Schiebetür, Teiletransfer, Behälter…) und erhalten die Programme: Zelio-Ladder mit Eingabeblatt, OpenPLC (ST) und Arduino mit Überwachung. Die Lernenden können außerdem den Anschlussplan mit der Symbolbibliothek von PDF DUO zeichnen. Die roten Nummern auf den Bildern verweisen auf die Listen darunter.",
'sec': [
 ("1. Installation und Start", [
  "GRAFCET DUO besteht aus <b>einer einzigen Datei</b>: <code>GRAFCET-DUO.html</code>. Es muss nichts installiert werden. Doppelklicken Sie darauf: Die Datei öffnet sich im Browser und funktioniert <b>ohne Internet</b>.",
  "Verwenden Sie vorzugsweise <b>Chrome</b> oder <b>Edge</b>: Nur diese Browser können über das USB-Kabel mit einem Arduino-Board kommunizieren (Überwachung). Für alles andere genügt Firefox.",
  "Wenn das Schulnetz Downloads sperrt, nehmen Sie <code>GRAFCET-DUO.zip</code>: entpacken und die HTML-Datei öffnen. Sie können das Programm auch online auf der Website nutzen, ohne etwas herunterzuladen.",
  "Die Arbeit wird <b>automatisch im Browser gespeichert</b>: Wenn Sie die Datei auf demselben Rechner wieder öffnen, sind Ihre Projekte da. Für einen anderen Rechner verwenden Sie <i>Speichern</i> (Datei <code>.grafcet</code>)."]),
 ("2. Der Bildschirm", [
  "Oben: die Dateischaltflächen, die <b>Sprache</b> der Oberfläche und direkt darunter die <b>Projektregisterkarten</b> (mehrere Projekte gleichzeitig geöffnet).",
  "Die zweite Zeile enthält die Arbeitsregisterkarten: <b>GRAFCET</b>, <b>Ladder (Zelio)</b>, <b>Erzeugte Programme</b>, <b>Prozess</b>, <b>Zuordnung</b>, <b>Verdrahtung</b>, dann <b>Rückgängig</b>, <b>Wiederholen</b>, <b>Löschen</b> und die drei Modi <b>Bearbeiten</b>, <b>Simulation</b>, <b>Arduino-Überwachung</b>.",
  "Rechts zeigt das Seitenfeld je nach Auswahl: Eigenschaften des Schritts oder der Transition, Systemvariablen, GRAFCET-Prüfung und eine Kurzübersicht der Weiterschaltbedingungen."]),
 ("3. Einen GRAFCET zeichnen", [
  "Klicken Sie auf einen Schritt, eine Aktion oder eine Bedingung, um sie zu ändern; ziehen zum Verschieben; <b>Entf</b> löscht, das Mausrad zoomt.",
  "Am schnellsten: Schritt auswählen und <b>Eingabe</b> drücken (oder „＋ Transition und Schritt darunter“); die Fortsetzung wird automatisch mit gutem Abstand platziert. „Ganzen GRAFCET auflockern“ schafft überall wieder Platz.",
  "Bedingungen: <code>a·b</code> oder <code>a.b</code> für UND, <code>a+b</code> für ODER, <code>/a</code> für NICHT, <code>↑a</code> steigende Flanke, <code>↓a</code> fallende Flanke, <code>5s/X2</code> Zeitglied, <code>X3</code> aktiver Schritt, <code>C1>=3</code> Zähler, <code>=1</code> immer wahr.",
  "ODER- und UND-Verzweigungen und -Zusammenführungen, Rücksprünge: Nutzen Sie die Schaltflächen im Seitenfeld und „Mit diesem Schritt verbinden“. Das Feld <i>Prüfung</i> meldet Fehler (Schritt ohne Ausgang, unbekannte Variable…)."]),
 ("4. Simulieren", [
  "Wechseln Sie in den Modus <b>Simulation</b> und klicken Sie auf <b>Start</b>. Aktive Schritte sind grün, freigegebene Transitionen orange. <b>Schrittbetrieb</b> rückt einen Zyklus vor, <b>Init</b> kehrt zum Anfangsschritt zurück, die Geschwindigkeit reicht von ×0,25 bis ×5.",
  "Klicken Sie rechts auf die Eingänge, um sie zu betätigen, oder direkt auf den Prozess: Taster, Sensoren, Kisten, Personen, Fahrzeuge… Die Ausgänge leuchten und das System bewegt sich."]),
 ("5. Der Prozess", [
  "Die Registerkarte <b>Prozess</b> bietet fertige Systeme aus Laborübungen: Parkplatzschranke, Bohrmaschine, Schiebetür, Teiletransfer, Wagen, Becken, Befüllen eines Behälters… <i>System laden</i> liefert nur den Prozess (damit die Lernenden den GRAFCET schreiben); <i>System + GRAFCET-Lösung</i> lädt auch die Lösung.",
  "Der gelbe Kasten <b>Zu programmierende Funktion</b> zeigt das Szenario der Übung; er lässt sich ändern und einklappen.",
  "Alles ist verschiebbar: Motoren, Zylinder, Sensoren, Kulisse. Ziehen Sie ein Gerät, um es zu platzieren, klicken Sie darauf, um seine Variablen einzustellen, <b>R</b> dreht es. „↺ Alles zurück an seinen Platz“ macht die Verschiebungen rückgängig. Das Menü <i>Hinzufügen</i> bietet Taster, Leuchtmelder, Not-Aus, zwölf Sensortypen, Motoren (eine oder zwei Drehrichtungen), Zylinder, Förderbänder, Hydraulikteile…",
  "Um eine Aufgabe zu erstellen, beginnen Sie mit einer leeren Seite oder einem vorhandenen System und wählen dann <b>Schüleraufgabe exportieren</b>: Sie erhalten eine <code>.grafcet</code>-Datei ohne GRAFCET und ohne Plan, die auf einem anderen Rechner mit <i>Öffnen</i> geladen wird. („SVG exportieren“ erzeugt nur ein Bild des GRAFCET.)"]),
 ("6. Hydraulik", [
  "Pumpen, Rohre, Bögen, T-Stücke, Kreuzstücke, Handventile, Magnetventile, Behälter, Sammelbecken und Abläufe werden auf ein Raster gesetzt und verbinden sich selbst über ihre Anschlüsse.",
  "In der Simulation fließt das Wasser wirklich: Die Pumpe saugt aus einem Sammelbecken oder Behälter und fördert, Behälter leeren sich durch Schwerkraft, wenn ein Ventil offen ist, und Pfeile zeigen die Fließrichtung. Füllstandssensoren (oben, Mitte, unten oder Zwischenstände) schalten, wenn das Wasser sie erreicht."]),
 ("7. Zuordnung und Steuerungen", [
  "Die Registerkarte <b>Zuordnung</b> weist jeder Variablen einen Ein- oder Ausgang zu: Zelio-Kennzeichen (I1, Q1…), OpenPLC-Adresse (%IX0.0…) und Arduino-Pin. Die Kennzeichen werden automatisch vorgeschlagen, Sie können aber eigene vorgeben, passend zu Ihrer Verdrahtung.",
  "Wählen Sie das Steuerungsmodell (Zelio generisch, SR2B121BD, SR2E201BD oder Crouzet Millenium 3 CD20), das Bauteil jeder Variablen für den Plan sowie die elektrischen und mechanischen Verriegelungen der Wendemotoren."]),
 ("8. Programme und Übertragung", [
  "<b>Ladder (Zelio)</b>: das Ladder-Programm mit einem Hilfsrelais M pro Schritt. In der Simulation leuchten Kontakte und Spulen (Monitoring). Die Schaltfläche <b>Zelio-Blatt</b> liefert ein druckbares Blatt, um das Programm in Zelio Soft 2 (oder Crouzet Soft) einzugeben.",
  "<b>Erzeugte Programme</b>: Gleichungen, Zelio-Ladder als Text, <b>OpenPLC</b> in strukturiertem Text (ST) und <b>Arduino</b> (.ino). Kopieren oder herunterladen.",
  "<b>Arduino-Überwachung</b>: Arduino-Programm hochladen, Board per USB anschließen, in den Modus Arduino-Überwachung wechseln und in Chrome oder Edge auf <i>Arduino verbinden</i> klicken. GRAFCET und Prozess folgen live dem, was das Board tut."]),
 ("9. Anschlussplan", [
  "In der Registerkarte <b>Verdrahtung</b> zeichnen die Lernenden den Plan mit der Symbolbibliothek von PDF DUO: Versorgung, Schutzorgane, Steuerung, Taster, Sensoren, Spulen, Motoren. Das Werkzeug <b>Leitung</b> verbindet Klemmen; <b>Drehen</b>, <b>Spiegeln</b> und <b>Löschen</b> wirken auf die Auswahl.",
  "Das Kennzeichen jedes Geräts (KM1, S1…) steht links, damit die Leitungen frei bleiben; es lässt sich mit der Maus verschieben oder im Seitenfeld wählen. Geben Sie einem Symbol seine GRAFCET-Variable: In der Simulation öffnet oder schließt der Kontakt wie in der Anlage.",
  "<b>Thermisches Überlastrelais</b>: Klicken Sie in der Simulation auf das Überlastrelais (F1): Es blinkt dunkelorange und seine Kontakte mit demselben Kennzeichen schalten um (der Öffner öffnet). Klicken Sie auf den offenen Kontakt, um ihn wieder zu schließen: Das Relais wird zurückgesetzt und hört auf zu blinken.",
  "Das Kästchen <b>Automatische Lösung</b> zeigt den vollständigen Anschlussplan aus der Zuordnung, zur Korrektur."]),
 ("10. Projekte, Dateien und Sprachen", [
  "Jedes Projekt hat eine eigene Registerkarte: „＋“ öffnet ein neues, <b>–</b> klappt es ein, <b>□</b> zeigt es im Vollbild, <b>×</b> schließt es (mit Bestätigung). Beim Start wartet eine leere Seite neben Ihren Projekten.",
  "<i>Speichern</i> lädt eine <code>.grafcet</code>-Datei herunter; <i>Öffnen</i> lädt sie wieder. <i>Beispiel</i> lädt einen Demo-GRAFCET; <i>SVG exportieren</i> erzeugt ein Bild des GRAFCET für ein Dokument.",
  "Die Oberfläche gibt es in zwölf Sprachen: Französisch, Englisch, Spanisch, Portugiesisch, Deutsch, Italienisch, Griechisch, Chinesisch, Russisch, Ukrainisch, Arabisch und Albanisch. Die Auswahl erfolgt oben rechts und wird gespeichert."]),
 ("11. Das Projekt unterstützen", [
  "GRAFCET DUO ist freie Software (GNU GPL v3), entwickelt von Jacques Branas, Lehrer an einer Berufsschule, in Zusammenarbeit mit Claude.ai. Es ist kostenlos und bleibt es.",
  "Um ein Problem zu melden oder eine Idee vorzuschlagen: <b>deltapassion@gmx.com</b>. Um das Projekt zu unterstützen: <b>ko-fi.com/djlatinjazz</b>.",
  "Website: <b>deltapassion.github.io/GRAFCET-DUO</b> — siehe auch <b>PDF DUO</b> (PDF, Schaltpläne, Grundrisse): <b>deltapassion.github.io/PDF-DUO</b>."]),
],
'cap': {
 '01-ecran.jpg': ("Der Bildschirm von GRAFCET DUO: Teiletransfer mit seinem Prozess", ["Projektregisterkarten: einklappen, Vollbild, schließen, ＋ neu", "Datei: Neu, Öffnen, Speichern, Beispiel, SVG exportieren, Zelio-Blatt, Über", "Sprache der Oberfläche", "Arbeitsregisterkarten", "Rückgängig, Wiederholen, Löschen", "Modi Bearbeiten, Simulation, Arduino-Überwachung", "Prozess neben dem GRAFCET", "Werkzeuge: Auswahl, Anfangsschritt, verbinden, rückgängig, Zoom, Prozess", "Seitenfeld: Eigenschaften, Variablen, Prüfung, Kurzübersicht"]),
 '02-edition.jpg': ("Den GRAFCET von einem ausgewählten Schritt aus aufbauen", ["Ausgewählter Schritt", "＋ Aktion", "＋ Transition", "Transition und Schritt darunter (Eingabetaste)", "ODER-Verzweigung (2 Zweige)"]),
 '03-simulation.jpg': ("Die Simulation", ["Aktive Schritte grün, freigegebene Transitionen orange", "Eingänge: zum Betätigen anklicken", "Ausgänge", "Start / Pause, Schrittbetrieb, Init, Geschwindigkeit", "Der Prozess bewegt sich gleichzeitig"]),
 '04-partie-operative.jpg': ("Die Registerkarte Prozess: die Bohrmaschine und ihr GRAFCET", ["Fertiges System", "System laden, oder mit GRAFCET-Lösung", "Schüleraufgabe exportieren", "Gerät hinzufügen", "Zu programmierende Funktion (Ändern, Einklappen)", "Animiertes System: ziehen zum Platzieren, klicken zum Einstellen", "GRAFCET daneben"]),
 '05-hydraulique.jpg': ("Befüllen eines Behälters in der Simulation: Die Pumpe fördert, das offene Ventil leert den Behälter", []),
 '06-affectation.jpg': ("Die Zuordnung der Ein- und Ausgänge", ["Steuerungsmodell", "Zelio-Kennzeichen", "OpenPLC-Adresse", "Bauteil im Plan", "Verriegelung der Wendemotoren"]),
 '07-ladder.jpg': ("Zelio-Ladder im Monitoring während der Simulation", []),
 '09-programmes.jpg': ("Das erzeugte Arduino-Programm", []),
 '08-raccordement.jpg': ("Der von den Lernenden gezeichnete Anschlussplan", ["Symbolbibliothek", "Werkzeuge: Auswahl, Leitung, Drehen, Spiegeln, Löschen, Zoom", "Automatische Lösung", "Symbolfeld: Kennzeichen, Variable, Position des Kennzeichens"]),
},
'ui': {'dl': "PDF herunterladen", 'back': "Zurück zur Website", 'toc': "Inhalt", 'lang': "Sprache", 'by': "Jacques Branas, in Zusammenarbeit mit Claude.ai"},
}

# ======================================================== it
T['it'] = {
'title': "Manuale d'uso",
'sub': "GRAFCET, simulazione, parti operative animate e programmi per PLC — software libero",
'intro': "GRAFCET DUO serve a disegnare un GRAFCET chiaro e arioso, a simularlo con una parte operativa animata tratta da vere esercitazioni (barriera, trapano, porta scorrevole, trasferimento di pezzi, serbatoio…) e a ottenere i programmi: ladder Zelio con la sua scheda di inserimento, OpenPLC (ST) e Arduino con supervisione. Gli studenti possono anche disegnare lo schema di cablaggio con la libreria di simboli di PDF DUO. I numeri rossi delle immagini rimandano agli elenchi sottostanti.",
'sec': [
 ("1. Installazione e avvio", [
  "GRAFCET DUO sta in <b>un solo file</b>: <code>GRAFCET-DUO.html</code>. Non c'è niente da installare. Fate doppio clic: si apre nel browser e funziona <b>senza Internet</b>.",
  "Usate preferibilmente <b>Chrome</b> o <b>Edge</b>: sono gli unici browser in grado di comunicare con una scheda Arduino tramite il cavo USB (supervisione). Firefox va bene per tutto il resto.",
  "Se la rete della scuola blocca i download, prendete <code>GRAFCET-DUO.zip</code>: decomprimetelo e aprite il file HTML. Potete anche usarlo online dal sito, senza scaricare nulla.",
  "Il lavoro viene <b>salvato automaticamente</b> nel browser: riaprendo il file sullo stesso computer ritrovate i vostri progetti. Per cambiare computer usate <i>Salva</i> (file <code>.grafcet</code>)."]),
 ("2. Lo schermo", [
  "In alto: i pulsanti dei file, la <b>lingua</b> dell'interfaccia e, subito sotto, le <b>schede dei progetti</b> (più progetti aperti contemporaneamente).",
  "La seconda riga contiene le schede di lavoro: <b>GRAFCET</b>, <b>Ladder (Zelio)</b>, <b>Programmi generati</b>, <b>Parte operativa</b>, <b>Assegnazione</b>, <b>Cablaggio</b>, poi <b>Annulla</b>, <b>Ripeti</b>, <b>Elimina</b> e le tre modalità <b>Modifica</b>, <b>Simulazione</b>, <b>Supervisione Arduino</b>.",
  "A destra il pannello cambia secondo la selezione: proprietà della tappa o della transizione, variabili del sistema, verifica del GRAFCET e promemoria delle recettività."]),
 ("3. Disegnare un GRAFCET", [
  "Fate clic su una tappa, un'azione o una recettività per modificarla; trascinate per spostare; <b>Canc</b> elimina, la rotellina del mouse fa lo zoom.",
  "Il modo più rapido: selezionate una tappa e premete <b>Invio</b> (o «＋ Transizione e tappa sotto»); il seguito si posiziona da solo, ben distanziato. «Distanziare tutto il GRAFCET» ridà spazio ovunque.",
  "Recettività: <code>a·b</code> o <code>a.b</code> per E, <code>a+b</code> per O, <code>/a</code> per NON, <code>↑a</code> fronte di salita, <code>↓a</code> fronte di discesa, <code>5s/X2</code> temporizzazione, <code>X3</code> tappa attiva, <code>C1>=3</code> contatore, <code>=1</code> sempre vera.",
  "Divergenze e convergenze in O o in E, ripresa di sequenza: usate i pulsanti del pannello e «Collega a questa tappa». Il pannello <i>Verifica</i> segnala gli errori (tappa senza uscita, variabile sconosciuta…)."]),
 ("4. Simulare", [
  "Passate alla modalità <b>Simulazione</b> e poi <b>Avvia</b>. Le tappe attive sono in verde, le transizioni abilitate in arancione. <b>Passo a passo</b> avanza di un ciclo, <b>Init</b> torna alla tappa iniziale, la velocità va da ×0,25 a ×5.",
  "Fate clic sugli ingressi a destra per azionarli, oppure direttamente sulla parte operativa: pulsanti, sensori, scatole, persone, veicoli… Le uscite si accendono e il sistema si muove."]),
 ("5. La parte operativa", [
  "La scheda <b>Parte operativa</b> propone sistemi pronti tratti da esercitazioni: barriera di parcheggio, trapano, porta scorrevole, trasferimento di pezzi, carrello, vasca, riempimento di un serbatoio… <i>Caricare il sistema</i> fornisce solo la parte operativa (perché gli studenti scrivano il GRAFCET); <i>Sistema + GRAFCET corretto</i> carica anche la soluzione.",
  "Il riquadro giallo <b>Funzionamento da programmare</b> mostra lo scenario dell'esercitazione; si può modificare e ridurre.",
  "Tutto si può spostare: motori, cilindri, sensori, scenografia. Trascinate un apparecchio per posizionarlo, fate clic per regolarne le variabili, <b>R</b> lo ruota. «↺ Rimettere tutto a posto» annulla gli spostamenti. Il menu <i>Aggiungi</i> offre pulsanti, spie, arresto di emergenza, dodici tipi di sensori, motori (uno o due sensi), cilindri, nastri, elementi idraulici…",
  "Per creare un esercizio, partite da una pagina bianca o da un sistema esistente, poi <b>Esporta l'esercizio studente</b>: ottenete un file <code>.grafcet</code> senza GRAFCET né schema, da aprire su un altro computer con <i>Apri</i>. («Esporta SVG» crea solo un'immagine del GRAFCET.)"]),
 ("6. Idraulica", [
  "Pompe, tubi, curve, raccordi a T, croci, rubinetti manuali, elettrovalvole, serbatoi, vasche di raccolta e scarichi si posano su una griglia e si collegano da soli tramite i loro attacchi.",
  "In simulazione l'acqua scorre davvero: la pompa aspira da una vasca o da un serbatoio e spinge, i serbatoi si svuotano per gravità quando un rubinetto è aperto, e le frecce mostrano il verso dell'acqua. I sensori di livello (alto, medio, basso o intermedi) commutano quando l'acqua li raggiunge."]),
 ("7. Assegnazione e PLC", [
  "La scheda <b>Assegnazione</b> attribuisce ogni variabile a un ingresso o a un'uscita: sigla Zelio (I1, Q1…), indirizzo OpenPLC (%IX0.0…) e pin Arduino. Le sigle sono proposte automaticamente, ma potete imporre le vostre per adattarle al cablaggio.",
  "Scegliete il modello di PLC (Zelio generico, SR2B121BD, SR2E201BD o Crouzet Millenium 3 CD20), il componente di ogni variabile per lo schema e gli interblocchi elettrici e meccanici dei motori a due sensi di marcia."]),
 ("8. Programmi e trasferimento", [
  "<b>Ladder (Zelio)</b>: il programma in ladder, con un relè ausiliario M per tappa. In simulazione contatti e bobine si accendono (monitoraggio). Il pulsante <b>Scheda Zelio</b> fornisce una scheda stampabile per inserire il programma in Zelio Soft 2 (o Crouzet Soft).",
  "<b>Programmi generati</b>: equazioni, ladder Zelio in testo, <b>OpenPLC</b> in testo strutturato (ST) e <b>Arduino</b> (.ino). Copiateli o scaricateli.",
  "<b>Supervisione Arduino</b>: caricate il programma Arduino, collegate la scheda via USB, passate alla modalità Supervisione Arduino e, in Chrome o Edge, fate clic su <i>Collega l'Arduino</i>. Il GRAFCET e la parte operativa seguono in diretta ciò che fa la scheda."]),
 ("9. Schema di cablaggio", [
  "Nella scheda <b>Cablaggio</b> lo studente disegna lo schema con la libreria di simboli di PDF DUO: alimentazione, protezioni, PLC, pulsanti, sensori, bobine, motori. Lo strumento <b>Filo</b> collega i morsetti; <b>Ruota</b>, <b>Specchio</b> ed <b>Elimina</b> agiscono sulla selezione.",
  "La sigla di ogni apparecchio (KM1, S1…) è posta a sinistra per lasciare passare i fili; si sposta con il mouse o si sceglie nel pannello. Date a un simbolo la sua variabile del GRAFCET: in simulazione il contatto si apre o si chiude come sull'impianto.",
  "<b>Relè termico</b>: in simulazione fate clic sul relè termico (F1): lampeggia in arancione scuro e i suoi contatti con la stessa sigla commutano (il contatto normalmente chiuso si apre). Fate clic sul contatto aperto per richiuderlo: il relè viene riarmato e smette di lampeggiare.",
  "La casella <b>Correzione automatica</b> mostra lo schema di cablaggio completo ricavato dall'assegnazione, per la correzione."]),
 ("10. Progetti, file e lingue", [
  "Ogni progetto ha la sua scheda: «＋» ne apre uno nuovo, <b>–</b> lo riduce, <b>□</b> lo mostra a schermo intero, <b>×</b> lo chiude (con conferma). All'avvio vi aspetta una pagina bianca accanto ai vostri progetti.",
  "<i>Salva</i> scarica un file <code>.grafcet</code>; <i>Apri</i> lo ricarica. <i>Esempio</i> carica un GRAFCET dimostrativo; <i>Esporta SVG</i> crea un'immagine del GRAFCET per un documento.",
  "L'interfaccia esiste in dodici lingue: francese, inglese, spagnolo, portoghese, tedesco, italiano, greco, cinese, russo, ucraino, arabo e albanese. La scelta si fa in alto a destra e viene memorizzata."]),
 ("11. Sostenere il progetto", [
  "GRAFCET DUO è software libero (GNU GPL v3) creato da Jacques Branas, insegnante di istituto professionale, in collaborazione con Claude.ai. È gratuito e lo resterà.",
  "Per segnalare un problema o proporre un'idea: <b>deltapassion@gmx.com</b>. Per sostenere il progetto: <b>ko-fi.com/djlatinjazz</b>.",
  "Sito: <b>deltapassion.github.io/GRAFCET-DUO</b> — vedi anche <b>PDF DUO</b> (PDF, schemi elettrici, piante): <b>deltapassion.github.io/PDF-DUO</b>."]),
],
'cap': {
 '01-ecran.jpg': ("Lo schermo di GRAFCET DUO: trasferimento di pezzi con la sua parte operativa", ["Schede dei progetti: riduci, schermo intero, chiudi, ＋ nuovo", "File: Nuovo, Apri, Salva, Esempio, Esporta SVG, Scheda Zelio, Informazioni", "Lingua dell'interfaccia", "Schede di lavoro", "Annulla, Ripeti, Elimina", "Modalità Modifica, Simulazione, Supervisione Arduino", "Parte operativa accanto al GRAFCET", "Strumenti: selezione, tappa iniziale, collega, annulla, zoom, parte operativa", "Pannello: proprietà, variabili, verifica, promemoria"]),
 '02-edition.jpg': ("Costruire il GRAFCET da una tappa selezionata", ["Tappa selezionata", "＋ Azione", "＋ Transizione", "Transizione e tappa sotto (tasto Invio)", "Divergenza in O (2 rami)"]),
 '03-simulation.jpg': ("La simulazione", ["Tappe attive in verde, transizioni abilitate in arancione", "Ingressi: clic per azionare", "Uscite", "Avvia / Pausa, Passo a passo, Init, velocità", "La parte operativa si muove contemporaneamente"]),
 '04-partie-operative.jpg': ("La scheda Parte operativa: il trapano e il suo GRAFCET", ["Sistema pronto", "Caricare il sistema, o con il GRAFCET corretto", "Esporta l'esercizio studente", "Aggiungi un apparecchio", "Funzionamento da programmare (Modifica, Riduci)", "Sistema animato: trascinare per posizionare, clic per regolare", "GRAFCET accanto"]),
 '05-hydraulique.jpg': ("Riempimento di un serbatoio in simulazione: la pompa spinge, il rubinetto aperto svuota la vasca", []),
 '06-affectation.jpg': ("L'assegnazione di ingressi e uscite", ["Modello di PLC", "Sigla Zelio", "Indirizzo OpenPLC", "Componente nello schema", "Interblocco dei motori a due sensi"]),
 '07-ladder.jpg': ("Il ladder Zelio in monitoraggio durante la simulazione", []),
 '09-programmes.jpg': ("Il programma Arduino generato", []),
 '08-raccordement.jpg': ("Lo schema di cablaggio disegnato dallo studente", ["Libreria di simboli", "Strumenti: Selezione, Filo, Ruota, Specchio, Elimina, zoom", "Correzione automatica", "Pannello del simbolo: sigla, variabile, posizione della sigla"]),
},
'ui': {'dl': "Scarica il PDF", 'back': "Torna al sito", 'toc': "Indice", 'lang': "Lingua", 'by': "Jacques Branas, in collaborazione con Claude.ai"},
}

# ======================================================== el
T['el'] = {
'title': "Εγχειρίδιο χρήσης",
'sub': "GRAFCET, προσομοίωση, κινούμενα επιχειρησιακά μέρη και προγράμματα PLC — ελεύθερο λογισμικό",
'intro': "Το GRAFCET DUO χρησιμεύει για να σχεδιάσετε ένα καθαρό, ευάερο GRAFCET, να το προσομοιώσετε με ένα κινούμενο επιχειρησιακό μέρος από πραγματικές εργαστηριακές ασκήσεις (μπάρα, δράπανο, συρόμενη πόρτα, μεταφορά τεμαχίων, δεξαμενή…) και να πάρετε τα προγράμματα: ladder Zelio με το φύλλο καταχώρισης, OpenPLC (ST) και Arduino με επίβλεψη. Οι μαθητές μπορούν επίσης να σχεδιάσουν το σχέδιο καλωδίωσης με τη βιβλιοθήκη συμβόλων του PDF DUO. Οι κόκκινοι αριθμοί στις εικόνες παραπέμπουν στους καταλόγους από κάτω.",
'sec': [
 ("1. Εγκατάσταση και εκκίνηση", [
  "Το GRAFCET DUO είναι <b>ένα μόνο αρχείο</b>: <code>GRAFCET-DUO.html</code>. Δεν χρειάζεται εγκατάσταση. Κάντε διπλό κλικ: ανοίγει στον φυλλομετρητή και λειτουργεί <b>χωρίς Internet</b>.",
  "Προτιμήστε <b>Chrome</b> ή <b>Edge</b>: είναι οι μόνοι φυλλομετρητές που επικοινωνούν με πλακέτα Arduino μέσω του καλωδίου USB (επίβλεψη). Ο Firefox αρκεί για όλα τα υπόλοιπα.",
  "Αν το δίκτυο του σχολείου μπλοκάρει τις λήψεις, πάρτε το <code>GRAFCET-DUO.zip</code>: αποσυμπιέστε το και ανοίξτε το αρχείο HTML. Μπορείτε επίσης να το χρησιμοποιήσετε online από τον ιστότοπο, χωρίς λήψη.",
  "Η εργασία <b>αποθηκεύεται αυτόματα</b> στον φυλλομετρητή: όταν ξανανοίξετε το αρχείο στον ίδιο υπολογιστή, βρίσκετε τα έργα σας. Για άλλο υπολογιστή, χρησιμοποιήστε <i>Αποθήκευση</i> (αρχείο <code>.grafcet</code>)."]),
 ("2. Η οθόνη", [
  "Επάνω: τα κουμπιά αρχείου, η <b>γλώσσα</b> της διεπαφής και, ακριβώς από κάτω, οι <b>καρτέλες έργων</b> (πολλά έργα ανοιχτά ταυτόχρονα).",
  "Η δεύτερη γραμμή έχει τις καρτέλες εργασίας: <b>GRAFCET</b>, <b>Ladder (Zelio)</b>, <b>Παραγόμενα προγράμματα</b>, <b>Επιχειρησιακό μέρος</b>, <b>Αντιστοίχιση</b>, <b>Καλωδίωση</b>, έπειτα <b>Αναίρεση</b>, <b>Επανάληψη</b>, <b>Διαγραφή</b> και τις τρεις λειτουργίες <b>Επεξεργασία</b>, <b>Προσομοίωση</b>, <b>Επίβλεψη Arduino</b>.",
  "Δεξιά, το πλαίσιο αλλάζει ανάλογα με την επιλογή: ιδιότητες του βήματος ή της μετάβασης, μεταβλητές του συστήματος, έλεγχος του GRAFCET και υπενθύμιση των συνθηκών μετάβασης."]),
 ("3. Σχεδίαση GRAFCET", [
  "Κάντε κλικ σε ένα βήμα, μια ενέργεια ή μια συνθήκη για να την αλλάξετε· σύρετε για μετακίνηση· το <b>Delete</b> διαγράφει, η ροδέλα του ποντικιού κάνει ζουμ.",
  "Ο πιο γρήγορος τρόπος: επιλέξτε ένα βήμα και πατήστε <b>Enter</b> (ή «＋ Μετάβαση και βήμα από κάτω»)· η συνέχεια τοποθετείται μόνη της, με καλή απόσταση. Η «Αραίωση όλου του GRAFCET» δίνει ξανά χώρο παντού.",
  "Συνθήκες: <code>a·b</code> ή <code>a.b</code> για ΚΑΙ, <code>a+b</code> για Ή, <code>/a</code> για ΟΧΙ, <code>↑a</code> ανερχόμενο μέτωπο, <code>↓a</code> κατερχόμενο μέτωπο, <code>5s/X2</code> χρονοκαθυστέρηση, <code>X3</code> ενεργό βήμα, <code>C1>=3</code> μετρητής, <code>=1</code> πάντα αληθής.",
  "Αποκλίσεις και συγκλίσεις Ή και ΚΑΙ, επαναλήψεις ακολουθίας: χρησιμοποιήστε τα κουμπιά του πλαισίου και το «Σύνδεση με αυτό το βήμα». Το πλαίσιο <i>Έλεγχος</i> επισημαίνει τα λάθη (βήμα χωρίς έξοδο, άγνωστη μεταβλητή…)."]),
 ("4. Προσομοίωση", [
  "Περάστε στη λειτουργία <b>Προσομοίωση</b> και πατήστε <b>Εκκίνηση</b>. Τα ενεργά βήματα είναι πράσινα, οι επικυρωμένες μεταβάσεις πορτοκαλί. Το <b>Βήμα προς βήμα</b> προχωρά έναν κύκλο, το <b>Init</b> επιστρέφει στο αρχικό βήμα, η ταχύτητα κυμαίνεται από ×0,25 έως ×5.",
  "Κάντε κλικ στις εισόδους δεξιά για να τις ενεργοποιήσετε ή απευθείας στο επιχειρησιακό μέρος: κουμπιά, αισθητήρες, κιβώτια, πρόσωπα, οχήματα… Οι έξοδοι ανάβουν και το σύστημα κινείται."]),
 ("5. Το επιχειρησιακό μέρος", [
  "Η καρτέλα <b>Επιχειρησιακό μέρος</b> προσφέρει έτοιμα συστήματα από εργαστηριακές ασκήσεις: μπάρα στάθμευσης, δράπανο, συρόμενη πόρτα, μεταφορά τεμαχίων, βαγονέτο, δεξαμενή, πλήρωση δεξαμενής… Η <i>Φόρτωση του συστήματος</i> δίνει μόνο το επιχειρησιακό μέρος (για να γράψουν οι μαθητές το GRAFCET)· το <i>Σύστημα + λύση GRAFCET</i> φορτώνει και τη λύση.",
  "Το κίτρινο πλαίσιο <b>Λειτουργία προς προγραμματισμό</b> δείχνει το σενάριο της άσκησης· μπορεί να τροποποιηθεί και να συμπτυχθεί.",
  "Όλα μετακινούνται: κινητήρες, κύλινδροι, αισθητήρες, σκηνικό. Σύρετε μια συσκευή για να την τοποθετήσετε, κάντε κλικ πάνω της για να ρυθμίσετε τις μεταβλητές της, το <b>R</b> την περιστρέφει. Το «↺ Επαναφορά όλων στη θέση τους» ακυρώνει τις μετακινήσεις. Το μενού <i>Προσθήκη</i> δίνει κουμπιά, ενδεικτικές λυχνίες, στάση έκτακτης ανάγκης, δώδεκα τύπους αισθητήρων, κινητήρες (μίας ή δύο φορών), κυλίνδρους, ταινίες, υδραυλικά στοιχεία…",
  "Για να δημιουργήσετε άσκηση, ξεκινήστε από κενή σελίδα ή από υπάρχον σύστημα και έπειτα <b>Εξαγωγή της άσκησης του μαθητή</b>: παίρνετε ένα αρχείο <code>.grafcet</code> χωρίς GRAFCET και χωρίς σχέδιο, που ανοίγει σε άλλον υπολογιστή με <i>Άνοιγμα</i>. (Η «Εξαγωγή SVG» φτιάχνει μόνο μια εικόνα του GRAFCET.)"]),
 ("6. Υδραυλικά", [
  "Αντλίες, σωλήνες, γωνίες, ταυ, σταυροί, χειροκίνητες βάνες, ηλεκτροβάνες, δεξαμενές, φρεάτια και αποχετεύσεις τοποθετούνται σε πλέγμα και συνδέονται μόνα τους μέσω των στομίων τους.",
  "Στην προσομοίωση το νερό κυκλοφορεί πραγματικά: η αντλία αναρροφά από φρεάτιο ή δεξαμενή και καταθλίβει, οι δεξαμενές αδειάζουν με τη βαρύτητα όταν μια βάνα είναι ανοιχτή, και τα βέλη δείχνουν τη φορά του νερού. Οι αισθητήρες στάθμης (υψηλή, μεσαία, χαμηλή ή ενδιάμεσες) αλλάζουν κατάσταση όταν τους φτάσει το νερό."]),
 ("7. Αντιστοίχιση και PLC", [
  "Η καρτέλα <b>Αντιστοίχιση</b> αποδίδει κάθε μεταβλητή σε είσοδο ή έξοδο: κωδικός Zelio (I1, Q1…), διεύθυνση OpenPLC (%IX0.0…) και ακροδέκτης Arduino. Οι κωδικοί προτείνονται αυτόματα, αλλά μπορείτε να ορίσετε τους δικούς σας ώστε να ταιριάζουν με την καλωδίωσή σας.",
  "Επιλέξτε το μοντέλο PLC (γενικό Zelio, SR2B121BD, SR2E201BD ή Crouzet Millenium 3 CD20), το εξάρτημα κάθε μεταβλητής για το σχέδιο και τις ηλεκτρικές και μηχανικές αλληλομανδαλώσεις των κινητήρων δύο φορών."]),
 ("8. Προγράμματα και μεταφορά", [
  "<b>Ladder (Zelio)</b>: το πρόγραμμα ladder, με έναν βοηθητικό ηλεκτρονόμο M ανά βήμα. Στην προσομοίωση επαφές και πηνία ανάβουν (παρακολούθηση). Το κουμπί <b>Φύλλο Zelio</b> δίνει εκτυπώσιμο φύλλο για την καταχώριση του προγράμματος στο Zelio Soft 2 (ή Crouzet Soft).",
  "<b>Παραγόμενα προγράμματα</b>: εξισώσεις, ladder Zelio σε κείμενο, <b>OpenPLC</b> σε δομημένο κείμενο (ST) και <b>Arduino</b> (.ino). Αντιγράψτε ή κατεβάστε τα.",
  "<b>Επίβλεψη Arduino</b>: φορτώστε το πρόγραμμα Arduino, συνδέστε την πλακέτα με USB, περάστε στη λειτουργία Επίβλεψη Arduino και, σε Chrome ή Edge, κάντε κλικ στο <i>Σύνδεση του Arduino</i>. Το GRAFCET και το επιχειρησιακό μέρος ακολουθούν ζωντανά ό,τι κάνει η πλακέτα."]),
 ("9. Σχέδιο καλωδίωσης", [
  "Στην καρτέλα <b>Καλωδίωση</b> ο μαθητής σχεδιάζει με τη βιβλιοθήκη συμβόλων του PDF DUO: τροφοδοσία, προστασίες, PLC, κουμπιά, αισθητήρες, πηνία, κινητήρες. Το εργαλείο <b>Καλώδιο</b> συνδέει τους ακροδέκτες· <b>Περιστροφή</b>, <b>Κατοπτρισμός</b> και <b>Διαγραφή</b> δρουν στην επιλογή.",
  "Ο κωδικός κάθε συσκευής (KM1, S1…) τοποθετείται αριστερά ώστε να περνούν τα καλώδια· μετακινείται με το ποντίκι ή επιλέγεται στο πλαίσιο. Δώστε σε ένα σύμβολο τη μεταβλητή του GRAFCET: στην προσομοίωση η επαφή ανοίγει ή κλείνει όπως στην εγκατάσταση.",
  "<b>Θερμικό ρελέ</b>: στην προσομοίωση κάντε κλικ στο θερμικό ρελέ (F1): αναβοσβήνει σε σκούρο πορτοκαλί και οι επαφές του με τον ίδιο κωδικό αλλάζουν (η κανονικά κλειστή επαφή ανοίγει). Κάντε κλικ στην ανοιχτή επαφή για να την ξανακλείσετε: το ρελέ επανοπλίζεται και σταματά να αναβοσβήνει.",
  "Το πλαίσιο <b>Αυτόματη λύση</b> δείχνει το πλήρες σχέδιο καλωδίωσης από την αντιστοίχιση, για τη διόρθωση."]),
 ("10. Έργα, αρχεία και γλώσσες", [
  "Κάθε έργο έχει τη δική του καρτέλα: το «＋» ανοίγει νέο, το <b>–</b> το συμπτύσσει, το <b>□</b> το δείχνει σε πλήρη οθόνη, το <b>×</b> το κλείνει (με επιβεβαίωση). Στην εκκίνηση σας περιμένει μια κενή σελίδα δίπλα στα έργα σας.",
  "Η <i>Αποθήκευση</i> κατεβάζει ένα αρχείο <code>.grafcet</code>· το <i>Άνοιγμα</i> το ξαναφορτώνει. Το <i>Παράδειγμα</i> φορτώνει ένα GRAFCET επίδειξης· η <i>Εξαγωγή SVG</i> φτιάχνει εικόνα του GRAFCET για ένα έγγραφο.",
  "Η διεπαφή υπάρχει σε δώδεκα γλώσσες: γαλλικά, αγγλικά, ισπανικά, πορτογαλικά, γερμανικά, ιταλικά, ελληνικά, κινεζικά, ρωσικά, ουκρανικά, αραβικά και αλβανικά. Η επιλογή γίνεται πάνω δεξιά και απομνημονεύεται."]),
 ("11. Υποστήριξη του έργου", [
  "Το GRAFCET DUO είναι ελεύθερο λογισμικό (GNU GPL v3) που δημιούργησε ο Jacques Branas, καθηγητής επαγγελματικού λυκείου, σε συνεργασία με το Claude.ai. Είναι δωρεάν και θα παραμείνει.",
  "Για να αναφέρετε πρόβλημα ή να προτείνετε ιδέα: <b>deltapassion@gmx.com</b>. Για να υποστηρίξετε το έργο: <b>ko-fi.com/djlatinjazz</b>.",
  "Ιστότοπος: <b>deltapassion.github.io/GRAFCET-DUO</b> — δείτε επίσης το <b>PDF DUO</b> (PDF, ηλεκτρολογικά σχέδια, κατόψεις): <b>deltapassion.github.io/PDF-DUO</b>."]),
],
'cap': {
 '01-ecran.jpg': ("Η οθόνη του GRAFCET DUO: μεταφορά τεμαχίων με το επιχειρησιακό της μέρος", ["Καρτέλες έργων: σύμπτυξη, πλήρης οθόνη, κλείσιμο, ＋ νέο", "Αρχείο: Νέο, Άνοιγμα, Αποθήκευση, Παράδειγμα, Εξαγωγή SVG, Φύλλο Zelio, Σχετικά", "Γλώσσα της διεπαφής", "Καρτέλες εργασίας", "Αναίρεση, Επανάληψη, Διαγραφή", "Λειτουργίες Επεξεργασία, Προσομοίωση, Επίβλεψη Arduino", "Επιχειρησιακό μέρος δίπλα στο GRAFCET", "Εργαλεία: επιλογή, αρχικό βήμα, σύνδεση, αναίρεση, ζουμ, επιχειρησιακό μέρος", "Πλαίσιο: ιδιότητες, μεταβλητές, έλεγχος, υπενθύμιση"]),
 '02-edition.jpg': ("Κατασκευή του GRAFCET από ένα επιλεγμένο βήμα", ["Επιλεγμένο βήμα", "＋ Ενέργεια", "＋ Μετάβαση", "Μετάβαση και βήμα από κάτω (πλήκτρο Enter)", "Απόκλιση Ή (2 κλάδοι)"]),
 '03-simulation.jpg': ("Η προσομοίωση", ["Ενεργά βήματα πράσινα, επικυρωμένες μεταβάσεις πορτοκαλί", "Είσοδοι: κλικ για ενεργοποίηση", "Έξοδοι", "Εκκίνηση / Παύση, Βήμα προς βήμα, Init, ταχύτητα", "Το επιχειρησιακό μέρος κινείται ταυτόχρονα"]),
 '04-partie-operative.jpg': ("Η καρτέλα Επιχειρησιακό μέρος: το δράπανο και το GRAFCET του", ["Έτοιμο σύστημα", "Φόρτωση του συστήματος ή με τη λύση GRAFCET", "Εξαγωγή της άσκησης του μαθητή", "Προσθήκη συσκευής", "Λειτουργία προς προγραμματισμό (Τροποποίηση, Σύμπτυξη)", "Κινούμενο σύστημα: σύρετε για τοποθέτηση, κλικ για ρύθμιση", "GRAFCET δίπλα"]),
 '05-hydraulique.jpg': ("Πλήρωση δεξαμενής σε προσομοίωση: η αντλία καταθλίβει, η ανοιχτή βάνα αδειάζει τη δεξαμενή", []),
 '06-affectation.jpg': ("Η αντιστοίχιση εισόδων και εξόδων", ["Μοντέλο PLC", "Κωδικός Zelio", "Διεύθυνση OpenPLC", "Εξάρτημα στο σχέδιο", "Αλληλομανδάλωση κινητήρων δύο φορών"]),
 '07-ladder.jpg': ("Το ladder Zelio σε παρακολούθηση κατά την προσομοίωση", []),
 '09-programmes.jpg': ("Το παραγόμενο πρόγραμμα Arduino", []),
 '08-raccordement.jpg': ("Το σχέδιο καλωδίωσης που σχεδίασε ο μαθητής", ["Βιβλιοθήκη συμβόλων", "Εργαλεία: Επιλογή, Καλώδιο, Περιστροφή, Κατοπτρισμός, Διαγραφή, ζουμ", "Αυτόματη λύση", "Πλαίσιο συμβόλου: κωδικός, μεταβλητή, θέση του κωδικού"]),
},
'ui': {'dl': "Λήψη του PDF", 'back': "Επιστροφή στον ιστότοπο", 'toc': "Περιεχόμενα", 'lang': "Γλώσσα", 'by': "Jacques Branas, σε συνεργασία με το Claude.ai"},
}

# ======================================================== zh
T['zh'] = {
'title': "使用说明",
'sub': "GRAFCET、仿真、动画被控对象和 PLC 程序 —— 自由软件",
'intro': "GRAFCET DUO 用于绘制清晰、疏朗的 GRAFCET，并用取自真实实训的动画被控对象（道闸、钻床、移门、工件传送、水箱……）进行仿真，然后生成程序：带录入表的 Zelio 梯形图、OpenPLC（ST）以及带监控的 Arduino 程序。学生还可以用 PDF DUO 的符号库绘制接线图。截图上的红色编号对应下方的列表。",
'sec': [
 ("1. 安装与启动", [
  "GRAFCET DUO 只有<b>一个文件</b>：<code>GRAFCET-DUO.html</code>。无需安装。双击即可在浏览器中打开，<b>不联网</b>也能使用。",
  "建议使用 <b>Chrome</b> 或 <b>Edge</b>：只有这两种浏览器能通过 USB 线与 Arduino 板通信（监控）。其余功能用 Firefox 也可以。",
  "如果学校网络拦截下载，请使用 <code>GRAFCET-DUO.zip</code>：解压后打开 HTML 文件。也可以直接在网站上在线使用，无需下载。",
  "工作内容会<b>自动保存</b>在浏览器中：在同一台电脑上再次打开文件即可找回项目。要换电脑，请使用<i>保存</i>（<code>.grafcet</code> 文件）。"]),
 ("2. 界面", [
  "顶部：文件按钮、界面<b>语言</b>，其下方是<b>项目标签页</b>（可同时打开多个项目）。",
  "第二行是工作标签页：<b>GRAFCET</b>、<b>梯形图（Zelio）</b>、<b>生成的程序</b>、<b>被控对象</b>、<b>分配</b>、<b>接线</b>，然后是<b>撤销</b>、<b>重做</b>、<b>删除</b>以及三种模式：<b>编辑</b>、<b>仿真</b>、<b>Arduino 监控</b>。",
  "右侧面板随所选对象变化：步或转换的属性、系统变量、GRAFCET 检查以及转换条件速查。"]),
 ("3. 绘制 GRAFCET", [
  "单击步、动作或转换条件即可修改；拖动可移动；<b>Delete</b> 删除，鼠标滚轮缩放。",
  "最快的方法：选中一个步并按 <b>Enter</b>（或“＋ 下方添加转换和步”），后续部分会自动放好，间距合适。“拉开整个 GRAFCET”可让整体重新疏朗。",
  "转换条件：<code>a·b</code> 或 <code>a.b</code> 表示与，<code>a+b</code> 表示或，<code>/a</code> 表示非，<code>↑a</code> 上升沿，<code>↓a</code> 下降沿，<code>5s/X2</code> 定时，<code>X3</code> 步激活，<code>C1>=3</code> 计数器，<code>=1</code> 恒为真。",
  "或分支、与分支及其汇合、序列跳转：使用面板按钮和“连接到此步”。<i>检查</i>面板会指出错误（没有出口的步、未知变量……）。"]),
 ("4. 仿真", [
  "切换到<b>仿真</b>模式，然后点击<b>运行</b>。激活的步为绿色，已使能的转换为橙色。<b>单步</b>前进一个周期，<b>Init</b> 回到初始步，速度可在 ×0.25 到 ×5 之间调节。",
  "单击右侧的输入即可操作，也可以直接点击被控对象：按钮、传感器、箱子、行人、车辆……输出点亮，系统随之运动。"]),
 ("5. 被控对象", [
  "<b>被控对象</b>标签页提供取自实训的现成系统：停车场道闸、钻床、移门、工件传送、小车、槽罐、水箱注水……<i>载入系统</i>只载入被控对象（让学生自己写 GRAFCET）；<i>系统 + GRAFCET 参考答案</i>同时载入答案。",
  "黄色框<b>需要编程的运行过程</b>显示实训的工作情景，可修改，也可收起。",
  "所有东西都能移动：电机、气缸、传感器、布景。拖动设备即可摆放，单击可设置其变量，<b>R</b> 键旋转。“↺ 全部复原”可撤销所有移动。<i>添加</i>菜单提供按钮、指示灯、急停、十二种传感器、电机（单向或双向）、气缸、输送带、液压元件等。",
  "要编写新题目，可从空白页或现有系统开始，然后<b>导出学生题目</b>：得到一个不含 GRAFCET 和接线图的 <code>.grafcet</code> 文件，在另一台电脑上用<i>打开</i>载入。（“导出 SVG”只生成 GRAFCET 的图片。）"]),
 ("6. 液压", [
  "水泵、管道、弯头、三通、四通、手动阀、电磁阀、水箱、集水池和排水口放在网格上，通过接口自动连接。",
  "仿真时水真的会流动：水泵从集水池或水箱吸水并输出，阀门打开时水箱靠重力排空，箭头显示水流方向。液位传感器（高、中、低或中间位置）在水位到达时动作。"]),
 ("7. 分配与 PLC", [
  "<b>分配</b>标签页把每个变量分配到输入或输出：Zelio 标号（I1、Q1……）、OpenPLC 地址（%IX0.0……）和 Arduino 引脚。标号会自动给出，也可以自行指定，以符合实际接线。",
  "选择 PLC 型号（通用 Zelio、SR2B121BD、SR2E201BD 或 Crouzet Millenium 3 CD20）、每个变量在接线图中的元件，以及正反转电机的电气和机械互锁。"]),
 ("8. 程序与下载", [
  "<b>梯形图（Zelio）</b>：梯形图程序，每个步对应一个辅助继电器 M。仿真时触点和线圈会点亮（监视）。<b>Zelio 表</b>按钮生成可打印的表格，用于在 Zelio Soft 2（或 Crouzet Soft）中录入程序。",
  "<b>生成的程序</b>：方程、文本形式的 Zelio 梯形图、结构化文本（ST）的 <b>OpenPLC</b> 程序和 <b>Arduino</b> 程序（.ino）。可复制或下载。",
  "<b>Arduino 监控</b>：上传 Arduino 程序，用 USB 连接开发板，切换到 Arduino 监控模式，在 Chrome 或 Edge 中点击<i>连接 Arduino</i>。GRAFCET 和被控对象会实时显示开发板的运行情况。"]),
 ("9. 接线图", [
  "在<b>接线</b>标签页中，学生用 PDF DUO 的符号库绘制接线图：电源、保护、PLC、按钮、传感器、线圈、电机。<b>导线</b>工具连接端子；<b>旋转</b>、<b>镜像</b>和<b>删除</b>作用于所选对象。",
  "每个电器的标号（KM1、S1……）默认放在左侧，以便走线；可用鼠标拖动，也可在面板中选择位置。为符号指定 GRAFCET 变量后，仿真时触点会像实际设备一样断开或闭合。",
  "<b>热继电器</b>：仿真时单击热继电器（F1），它会以深橙色闪烁，具有相同标号的触点随之动作（常闭触点断开）。单击断开的触点使其重新闭合：热继电器复位并停止闪烁。",
  "勾选<b>自动参考答案</b>可显示根据分配生成的完整接线图，便于批改。"]),
 ("10. 项目、文件与语言", [
  "每个项目都有自己的标签页：“＋”新建，<b>–</b> 收起，<b>□</b> 全屏显示，<b>×</b> 关闭（需确认）。启动时，项目旁边会有一张空白页。",
  "<i>保存</i>下载 <code>.grafcet</code> 文件；<i>打开</i>重新载入。<i>示例</i>载入演示用的 GRAFCET；<i>导出 SVG</i>生成 GRAFCET 图片，用于文档。",
  "界面提供十二种语言：法语、英语、西班牙语、葡萄牙语、德语、意大利语、希腊语、中文、俄语、乌克兰语、阿拉伯语和阿尔巴尼亚语。在右上角选择，选择会被记住。"]),
 ("11. 支持本项目", [
  "GRAFCET DUO 是自由软件（GNU GPL v3），由职业高中教师 Jacques Branas 与 Claude.ai 合作开发。它是免费的，并将一直免费。",
  "报告问题或提出建议：<b>deltapassion@gmx.com</b>。支持本项目：<b>ko-fi.com/djlatinjazz</b>。",
  "网站：<b>deltapassion.github.io/GRAFCET-DUO</b> —— 另请参阅 <b>PDF DUO</b>（PDF、电气图、平面图）：<b>deltapassion.github.io/PDF-DUO</b>。"]),
],
'cap': {
 '01-ecran.jpg': ("GRAFCET DUO 界面：工件传送及其被控对象", ["项目标签页：收起、全屏、关闭、＋ 新建", "文件：新建、打开、保存、示例、导出 SVG、Zelio 表、关于", "界面语言", "工作标签页", "撤销、重做、删除", "编辑、仿真、Arduino 监控模式", "被控对象显示在 GRAFCET 旁边", "工具：选择、初始步、连接、撤销、缩放、被控对象", "面板：属性、变量、检查、速查"]),
 '02-edition.jpg': ("从选中的步开始构建 GRAFCET", ["选中的步", "＋ 动作", "＋ 转换", "下方添加转换和步（Enter 键）", "或分支（2 个分支）"]),
 '03-simulation.jpg': ("仿真", ["激活的步为绿色，已使能的转换为橙色", "输入：单击操作", "输出", "运行 / 暂停、单步、Init、速度", "被控对象同时运动"]),
 '04-partie-operative.jpg': ("被控对象标签页：钻床及其 GRAFCET", ["现成系统", "载入系统，或连同 GRAFCET 参考答案", "导出学生题目", "添加设备", "需要编程的运行过程（修改、收起）", "动画系统：拖动摆放，单击设置", "旁边显示 GRAFCET"]),
 '05-hydraulique.jpg': ("水箱注水仿真：水泵输出，打开的阀门使水箱排空", []),
 '06-affectation.jpg': ("输入输出分配", ["PLC 型号", "Zelio 标号", "OpenPLC 地址", "接线图中的元件", "正反转电机的互锁"]),
 '07-ladder.jpg': ("仿真时监视 Zelio 梯形图", []),
 '09-programmes.jpg': ("生成的 Arduino 程序", []),
 '08-raccordement.jpg': ("学生绘制的接线图", ["符号库", "工具：选择、导线、旋转、镜像、删除、缩放", "自动参考答案", "符号面板：标号、变量、标号位置"]),
},
'ui': {'dl': "下载 PDF", 'back': "返回网站", 'toc': "目录", 'lang': "语言", 'by': "Jacques Branas，与 Claude.ai 合作"},
}

# ======================================================== ru
T['ru'] = {
'title': "Руководство пользователя",
'sub': "GRAFCET, моделирование, анимированные объекты управления и программы для ПЛК — свободная программа",
'intro': "GRAFCET DUO позволяет нарисовать понятный и просторный GRAFCET, промоделировать его на анимированном объекте управления из настоящих лабораторных работ (шлагбаум, сверлильный станок, раздвижная дверь, перенос деталей, резервуар…) и получить программы: ladder Zelio с листом для ввода, OpenPLC (ST) и Arduino с наблюдением. Учащиеся также могут нарисовать схему подключения с библиотекой символов PDF DUO. Красные номера на снимках относятся к спискам под ними.",
'sec': [
 ("1. Установка и запуск", [
  "GRAFCET DUO — это <b>один файл</b>: <code>GRAFCET-DUO.html</code>. Ничего устанавливать не нужно. Дважды щёлкните по нему: он откроется в браузере и работает <b>без Интернета</b>.",
  "Лучше используйте <b>Chrome</b> или <b>Edge</b>: только эти браузеры умеют связываться с платой Arduino по USB-кабелю (наблюдение). Для всего остального подойдёт Firefox.",
  "Если сеть учебного заведения блокирует загрузки, возьмите <code>GRAFCET-DUO.zip</code>: распакуйте и откройте HTML-файл. Можно также работать онлайн с сайта, ничего не скачивая.",
  "Работа <b>сохраняется автоматически</b> в браузере: открыв файл снова на том же компьютере, вы найдёте свои проекты. Чтобы перейти на другой компьютер, используйте <i>Сохранить</i> (файл <code>.grafcet</code>)."]),
 ("2. Экран", [
  "Вверху: кнопки работы с файлами, <b>язык</b> интерфейса и сразу под ними <b>вкладки проектов</b> (можно открыть несколько проектов одновременно).",
  "Во второй строке — рабочие вкладки: <b>GRAFCET</b>, <b>Ladder (Zelio)</b>, <b>Созданные программы</b>, <b>Объект управления</b>, <b>Назначение</b>, <b>Подключение</b>, затем <b>Отменить</b>, <b>Повторить</b>, <b>Удалить</b> и три режима: <b>Правка</b>, <b>Моделирование</b>, <b>Наблюдение Arduino</b>.",
  "Справа панель меняется в зависимости от выделения: свойства шага или перехода, переменные системы, проверка GRAFCET и памятка по условиям переходов."]),
 ("3. Рисование GRAFCET", [
  "Щёлкните по шагу, действию или условию, чтобы изменить его; перетаскивайте для перемещения; <b>Delete</b> удаляет, колёсико мыши масштабирует.",
  "Быстрее всего: выделите шаг и нажмите <b>Enter</b> (или «＋ Переход и шаг ниже»); продолжение встанет само, с хорошим интервалом. «Разрядить весь GRAFCET» снова добавляет простор везде.",
  "Условия: <code>a·b</code> или <code>a.b</code> — И, <code>a+b</code> — ИЛИ, <code>/a</code> — НЕ, <code>↑a</code> передний фронт, <code>↓a</code> задний фронт, <code>5s/X2</code> выдержка времени, <code>X3</code> активный шаг, <code>C1>=3</code> счётчик, <code>=1</code> всегда истинно.",
  "Ветвления и слияния ИЛИ и И, возвраты последовательности: используйте кнопки панели и «Соединить с этим шагом». Панель <i>Проверка</i> сообщает об ошибках (шаг без выхода, неизвестная переменная…)."]),
 ("4. Моделирование", [
  "Перейдите в режим <b>Моделирование</b>, затем нажмите <b>Пуск</b>. Активные шаги зелёные, разрешённые переходы оранжевые. <b>Пошагово</b> выполняет один цикл, <b>Init</b> возвращает к начальному шагу, скорость — от ×0,25 до ×5.",
  "Щёлкайте по входам справа, чтобы их задействовать, или прямо по объекту управления: кнопки, датчики, коробки, люди, автомобили… Выходы загораются, и система движется."]),
 ("5. Объект управления", [
  "Вкладка <b>Объект управления</b> предлагает готовые системы из лабораторных работ: шлагбаум парковки, сверлильный станок, раздвижная дверь, перенос деталей, тележка, ванна, наполнение резервуара… <i>Загрузить систему</i> даёт только объект (чтобы учащиеся сами написали GRAFCET); <i>Система + решение GRAFCET</i> загружает и решение.",
  "Жёлтая рамка <b>Работа, которую нужно запрограммировать</b> показывает сценарий работы; её можно изменить и свернуть.",
  "Всё можно перемещать: двигатели, цилиндры, датчики, декорации. Перетащите устройство, чтобы поставить его, щёлкните, чтобы настроить его переменные, <b>R</b> поворачивает. «↺ Вернуть всё на место» отменяет перемещения. Меню <i>Добавить</i> содержит кнопки, сигнальные лампы, аварийный останов, двенадцать типов датчиков, двигатели (одно- или двухсторонние), цилиндры, конвейеры, гидравлические элементы…",
  "Чтобы создать задание, начните с пустой страницы или существующей системы, затем <b>Экспортировать задание для учеников</b>: вы получите файл <code>.grafcet</code> без GRAFCET и схемы, который открывается на другом компьютере командой <i>Открыть</i>. («Экспорт SVG» создаёт лишь изображение GRAFCET.)"]),
 ("6. Гидравлика", [
  "Насосы, трубы, отводы, тройники, крестовины, ручные краны, электроклапаны, резервуары, приёмные баки и сливы ставятся на сетку и соединяются сами через свои патрубки.",
  "При моделировании вода действительно течёт: насос забирает воду из бака или резервуара и нагнетает, резервуары опорожняются самотёком при открытом кране, а стрелки показывают направление потока. Датчики уровня (верхний, средний, нижний или промежуточные) срабатывают, когда вода их достигает."]),
 ("7. Назначение и ПЛК", [
  "Вкладка <b>Назначение</b> связывает каждую переменную со входом или выходом: обозначение Zelio (I1, Q1…), адрес OpenPLC (%IX0.0…) и вывод Arduino. Обозначения предлагаются автоматически, но можно задать свои, чтобы они совпадали с вашим монтажом.",
  "Выберите модель ПЛК (Zelio общий, SR2B121BD, SR2E201BD или Crouzet Millenium 3 CD20), компонент каждой переменной для схемы, а также электрические и механические блокировки реверсивных двигателей."]),
 ("8. Программы и загрузка", [
  "<b>Ladder (Zelio)</b>: программа на языке ladder, по одному вспомогательному реле M на шаг. При моделировании контакты и катушки подсвечиваются (мониторинг). Кнопка <b>Лист Zelio</b> даёт лист для печати, чтобы ввести программу в Zelio Soft 2 (или Crouzet Soft).",
  "<b>Созданные программы</b>: уравнения, ladder Zelio в текстовом виде, <b>OpenPLC</b> на структурированном тексте (ST) и <b>Arduino</b> (.ino). Скопируйте или скачайте их.",
  "<b>Наблюдение Arduino</b>: загрузите программу в Arduino, подключите плату по USB, перейдите в режим Наблюдение Arduino и в Chrome или Edge нажмите <i>Подключить Arduino</i>. GRAFCET и объект управления в реальном времени показывают, что делает плата."]),
 ("9. Схема подключения", [
  "На вкладке <b>Подключение</b> учащийся рисует схему с библиотекой символов PDF DUO: питание, защита, ПЛК, кнопки, датчики, катушки, двигатели. Инструмент <b>Провод</b> соединяет клеммы; <b>Повернуть</b>, <b>Зеркально</b> и <b>Удалить</b> действуют на выделение.",
  "Обозначение каждого аппарата (KM1, S1…) ставится слева, чтобы не мешать проводам; его можно перетащить мышью или выбрать положение на панели. Задайте символу переменную GRAFCET: при моделировании контакт размыкается или замыкается, как в реальной установке.",
  "<b>Тепловое реле</b>: при моделировании щёлкните по тепловому реле (F1): оно мигает тёмно-оранжевым, и его контакты с тем же обозначением переключаются (размыкающий контакт размыкается). Щёлкните по разомкнутому контакту, чтобы снова замкнуть его: реле взводится и перестаёт мигать.",
  "Флажок <b>Автоматическое решение</b> показывает полную схему подключения, построенную по назначению, — для проверки."]),
 ("10. Проекты, файлы и языки", [
  "У каждого проекта своя вкладка: «＋» открывает новый, <b>–</b> сворачивает, <b>□</b> разворачивает на весь экран, <b>×</b> закрывает (с подтверждением). При запуске рядом с вашими проектами вас ждёт пустая страница.",
  "<i>Сохранить</i> скачивает файл <code>.grafcet</code>; <i>Открыть</i> загружает его снова. <i>Пример</i> загружает демонстрационный GRAFCET; <i>Экспорт SVG</i> создаёт изображение GRAFCET для документа.",
  "Интерфейс доступен на двенадцати языках: французском, английском, испанском, португальском, немецком, итальянском, греческом, китайском, русском, украинском, арабском и албанском. Язык выбирается вверху справа и запоминается."]),
 ("11. Поддержать проект", [
  "GRAFCET DUO — свободная программа (GNU GPL v3), созданная Жаком Бранасом (Jacques Branas), преподавателем профессионального лицея, в сотрудничестве с Claude.ai. Она бесплатна и останется такой.",
  "Сообщить о проблеме или предложить идею: <b>deltapassion@gmx.com</b>. Поддержать проект: <b>ko-fi.com/djlatinjazz</b>.",
  "Сайт: <b>deltapassion.github.io/GRAFCET-DUO</b> — см. также <b>PDF DUO</b> (PDF, электрические схемы, планы): <b>deltapassion.github.io/PDF-DUO</b>."]),
],
'cap': {
 '01-ecran.jpg': ("Экран GRAFCET DUO: перенос деталей с объектом управления", ["Вкладки проектов: свернуть, во весь экран, закрыть, ＋ новый", "Файл: Новый, Открыть, Сохранить, Пример, Экспорт SVG, Лист Zelio, О программе", "Язык интерфейса", "Рабочие вкладки", "Отменить, Повторить, Удалить", "Режимы Правка, Моделирование, Наблюдение Arduino", "Объект управления рядом с GRAFCET", "Инструменты: выбор, начальный шаг, соединить, отменить, масштаб, объект управления", "Панель: свойства, переменные, проверка, памятка"]),
 '02-edition.jpg': ("Построение GRAFCET от выделенного шага", ["Выделенный шаг", "＋ Действие", "＋ Переход", "Переход и шаг ниже (клавиша Enter)", "Ветвление ИЛИ (2 ветви)"]),
 '03-simulation.jpg': ("Моделирование", ["Активные шаги зелёные, разрешённые переходы оранжевые", "Входы: щёлкнуть, чтобы задействовать", "Выходы", "Пуск / Пауза, Пошагово, Init, скорость", "Объект управления движется одновременно"]),
 '04-partie-operative.jpg': ("Вкладка Объект управления: сверлильный станок и его GRAFCET", ["Готовая система", "Загрузить систему или вместе с решением GRAFCET", "Экспортировать задание для учеников", "Добавить устройство", "Работа, которую нужно запрограммировать (Изменить, Свернуть)", "Анимированная система: перетащить, чтобы поставить, щёлкнуть, чтобы настроить", "GRAFCET рядом"]),
 '05-hydraulique.jpg': ("Наполнение резервуара при моделировании: насос нагнетает, открытый кран опорожняет резервуар", []),
 '06-affectation.jpg': ("Назначение входов и выходов", ["Модель ПЛК", "Обозначение Zelio", "Адрес OpenPLC", "Компонент на схеме", "Блокировка реверсивных двигателей"]),
 '07-ladder.jpg': ("Ladder Zelio в режиме мониторинга при моделировании", []),
 '09-programmes.jpg': ("Созданная программа Arduino", []),
 '08-raccordement.jpg': ("Схема подключения, нарисованная учащимся", ["Библиотека символов", "Инструменты: Выбор, Провод, Повернуть, Зеркально, Удалить, масштаб", "Автоматическое решение", "Панель символа: обозначение, переменная, положение обозначения"]),
},
'ui': {'dl': "Скачать PDF", 'back': "Вернуться на сайт", 'toc': "Содержание", 'lang': "Язык", 'by': "Jacques Branas, в сотрудничестве с Claude.ai"},
}

# ======================================================== uk
T['uk'] = {
'title': "Посібник користувача",
'sub': "GRAFCET, моделювання, анімовані об'єкти керування та програми для ПЛК — вільна програма",
'intro': "GRAFCET DUO дає змогу намалювати зрозумілий і просторий GRAFCET, змоделювати його на анімованому об'єкті керування зі справжніх лабораторних робіт (шлагбаум, свердлильний верстат, розсувні двері, перенесення деталей, резервуар…) і отримати програми: ladder Zelio з аркушем для введення, OpenPLC (ST) та Arduino зі спостереженням. Учні також можуть намалювати схему підключення з бібліотекою символів PDF DUO. Червоні номери на знімках відповідають спискам під ними.",
'sec': [
 ("1. Встановлення та запуск", [
  "GRAFCET DUO — це <b>один файл</b>: <code>GRAFCET-DUO.html</code>. Нічого встановлювати не потрібно. Двічі клацніть по ньому: він відкриється в браузері й працює <b>без Інтернету</b>.",
  "Краще використовуйте <b>Chrome</b> або <b>Edge</b>: лише ці браузери вміють зв'язуватися з платою Arduino через USB-кабель (спостереження). Для всього іншого підійде Firefox.",
  "Якщо мережа навчального закладу блокує завантаження, візьміть <code>GRAFCET-DUO.zip</code>: розпакуйте й відкрийте HTML-файл. Можна також працювати онлайн із сайту, нічого не завантажуючи.",
  "Робота <b>зберігається автоматично</b> в браузері: відкривши файл знову на тому самому комп'ютері, ви знайдете свої проєкти. Щоб перейти на інший комп'ютер, використайте <i>Зберегти</i> (файл <code>.grafcet</code>)."]),
 ("2. Екран", [
  "Угорі: кнопки роботи з файлами, <b>мова</b> інтерфейсу і одразу під ними <b>вкладки проєктів</b> (кілька проєктів відкрито одночасно).",
  "У другому рядку — робочі вкладки: <b>GRAFCET</b>, <b>Ladder (Zelio)</b>, <b>Створені програми</b>, <b>Об'єкт керування</b>, <b>Призначення</b>, <b>Підключення</b>, далі <b>Скасувати</b>, <b>Повторити</b>, <b>Видалити</b> і три режими: <b>Редагування</b>, <b>Моделювання</b>, <b>Спостереження Arduino</b>.",
  "Праворуч панель змінюється залежно від виділення: властивості кроку чи переходу, змінні системи, перевірка GRAFCET і пам'ятка з умов переходів."]),
 ("3. Малювання GRAFCET", [
  "Клацніть по кроку, дії чи умові, щоб змінити її; перетягуйте для переміщення; <b>Delete</b> видаляє, коліщатко миші змінює масштаб.",
  "Найшвидше: виділіть крок і натисніть <b>Enter</b> (або «＋ Перехід і крок нижче»); продовження стане саме, з добрим інтервалом. «Розрідити весь GRAFCET» знову додає простору всюди.",
  "Умови: <code>a·b</code> або <code>a.b</code> — І, <code>a+b</code> — АБО, <code>/a</code> — НЕ, <code>↑a</code> передній фронт, <code>↓a</code> задній фронт, <code>5s/X2</code> витримка часу, <code>X3</code> активний крок, <code>C1>=3</code> лічильник, <code>=1</code> завжди істинна.",
  "Розгалуження та злиття АБО та І, повернення послідовності: використовуйте кнопки панелі та «З'єднати з цим кроком». Панель <i>Перевірка</i> повідомляє про помилки (крок без виходу, невідома змінна…)."]),
 ("4. Моделювання", [
  "Перейдіть у режим <b>Моделювання</b>, потім натисніть <b>Пуск</b>. Активні кроки зелені, дозволені переходи помаранчеві. <b>Покроково</b> виконує один цикл, <b>Init</b> повертає до початкового кроку, швидкість — від ×0,25 до ×5.",
  "Клацайте по входах праворуч, щоб їх задіяти, або просто по об'єкту керування: кнопки, датчики, коробки, люди, автомобілі… Виходи світяться, і система рухається."]),
 ("5. Об'єкт керування", [
  "Вкладка <b>Об'єкт керування</b> пропонує готові системи з лабораторних робіт: шлагбаум паркування, свердлильний верстат, розсувні двері, перенесення деталей, візок, ванна, наповнення резервуара… <i>Завантажити систему</i> дає лише об'єкт (щоб учні самі написали GRAFCET); <i>Система + розв'язок GRAFCET</i> завантажує ще й розв'язок.",
  "Жовта рамка <b>Робота, яку треба запрограмувати</b> показує сценарій роботи; її можна змінити й згорнути.",
  "Усе можна переміщати: двигуни, циліндри, датчики, декорації. Перетягніть пристрій, щоб поставити його, клацніть, щоб налаштувати його змінні, <b>R</b> повертає. «↺ Повернути все на місце» скасовує переміщення. Меню <i>Додати</i> містить кнопки, сигнальні лампи, аварійну зупинку, дванадцять типів датчиків, двигуни (одно- чи двобічні), циліндри, конвеєри, гідравлічні елементи…",
  "Щоб створити завдання, почніть із порожньої сторінки або наявної системи, потім <b>Експортувати завдання для учнів</b>: ви отримаєте файл <code>.grafcet</code> без GRAFCET і схеми, який відкривається на іншому комп'ютері командою <i>Відкрити</i>. («Експорт SVG» створює лише зображення GRAFCET.)"]),
 ("6. Гідравліка", [
  "Насоси, труби, коліна, трійники, хрестовини, ручні крани, електроклапани, резервуари, приймальні баки та зливи ставляться на сітку й з'єднуються самі через свої патрубки.",
  "Під час моделювання вода справді тече: насос забирає воду з бака чи резервуара й нагнітає, резервуари спорожняються самопливом, коли кран відкрито, а стрілки показують напрямок потоку. Датчики рівня (верхній, середній, нижній або проміжні) спрацьовують, коли вода їх досягає."]),
 ("7. Призначення та ПЛК", [
  "Вкладка <b>Призначення</b> пов'язує кожну змінну з входом чи виходом: позначення Zelio (I1, Q1…), адреса OpenPLC (%IX0.0…) і вивід Arduino. Позначення пропонуються автоматично, але можна задати свої, щоб вони збігалися з вашим монтажем.",
  "Виберіть модель ПЛК (Zelio загальний, SR2B121BD, SR2E201BD або Crouzet Millenium 3 CD20), компонент кожної змінної для схеми, а також електричні й механічні блокування реверсивних двигунів."]),
 ("8. Програми та завантаження", [
  "<b>Ladder (Zelio)</b>: програма мовою ladder, по одному допоміжному реле M на крок. Під час моделювання контакти й котушки підсвічуються (моніторинг). Кнопка <b>Аркуш Zelio</b> дає аркуш для друку, щоб ввести програму в Zelio Soft 2 (або Crouzet Soft).",
  "<b>Створені програми</b>: рівняння, ladder Zelio у текстовому вигляді, <b>OpenPLC</b> структурованим текстом (ST) і <b>Arduino</b> (.ino). Скопіюйте або завантажте їх.",
  "<b>Спостереження Arduino</b>: завантажте програму в Arduino, під'єднайте плату через USB, перейдіть у режим Спостереження Arduino і в Chrome чи Edge натисніть <i>Під'єднати Arduino</i>. GRAFCET і об'єкт керування в реальному часі показують, що робить плата."]),
 ("9. Схема підключення", [
  "На вкладці <b>Підключення</b> учень малює схему з бібліотекою символів PDF DUO: живлення, захист, ПЛК, кнопки, датчики, котушки, двигуни. Інструмент <b>Провід</b> з'єднує клеми; <b>Повернути</b>, <b>Віддзеркалити</b> і <b>Видалити</b> діють на виділення.",
  "Позначення кожного апарата (KM1, S1…) ставиться ліворуч, щоб не заважати проводам; його можна перетягнути мишею або вибрати положення на панелі. Задайте символу змінну GRAFCET: під час моделювання контакт розмикається чи замикається, як у реальній установці.",
  "<b>Теплове реле</b>: під час моделювання клацніть по тепловому реле (F1): воно блимає темно-помаранчевим, а його контакти з тим самим позначенням перемикаються (розмикальний контакт розмикається). Клацніть по розімкненому контакту, щоб знову замкнути його: реле зводиться й перестає блимати.",
  "Прапорець <b>Автоматичний розв'язок</b> показує повну схему підключення, побудовану за призначенням, — для перевірки."]),
 ("10. Проєкти, файли та мови", [
  "Кожен проєкт має свою вкладку: «＋» відкриває новий, <b>–</b> згортає, <b>□</b> розгортає на весь екран, <b>×</b> закриває (з підтвердженням). Під час запуску поряд із вашими проєктами на вас чекає порожня сторінка.",
  "<i>Зберегти</i> завантажує файл <code>.grafcet</code>; <i>Відкрити</i> завантажує його знову. <i>Приклад</i> відкриває демонстраційний GRAFCET; <i>Експорт SVG</i> створює зображення GRAFCET для документа.",
  "Інтерфейс доступний дванадцятьма мовами: французькою, англійською, іспанською, португальською, німецькою, італійською, грецькою, китайською, російською, українською, арабською та албанською. Мову вибирають угорі праворуч, і вибір запам'ятовується."]),
 ("11. Підтримати проєкт", [
  "GRAFCET DUO — вільна програма (GNU GPL v3), створена Жаком Бранасом (Jacques Branas), викладачем професійного ліцею, у співпраці з Claude.ai. Вона безкоштовна й такою залишиться.",
  "Повідомити про проблему чи запропонувати ідею: <b>deltapassion@gmx.com</b>. Підтримати проєкт: <b>ko-fi.com/djlatinjazz</b>.",
  "Сайт: <b>deltapassion.github.io/GRAFCET-DUO</b> — див. також <b>PDF DUO</b> (PDF, електричні схеми, плани): <b>deltapassion.github.io/PDF-DUO</b>."]),
],
'cap': {
 '01-ecran.jpg': ("Екран GRAFCET DUO: перенесення деталей з об'єктом керування", ["Вкладки проєктів: згорнути, на весь екран, закрити, ＋ новий", "Файл: Новий, Відкрити, Зберегти, Приклад, Експорт SVG, Аркуш Zelio, Про програму", "Мова інтерфейсу", "Робочі вкладки", "Скасувати, Повторити, Видалити", "Режими Редагування, Моделювання, Спостереження Arduino", "Об'єкт керування поряд із GRAFCET", "Інструменти: вибір, початковий крок, з'єднати, скасувати, масштаб, об'єкт керування", "Панель: властивості, змінні, перевірка, пам'ятка"]),
 '02-edition.jpg': ("Побудова GRAFCET від виділеного кроку", ["Виділений крок", "＋ Дія", "＋ Перехід", "Перехід і крок нижче (клавіша Enter)", "Розгалуження АБО (2 гілки)"]),
 '03-simulation.jpg': ("Моделювання", ["Активні кроки зелені, дозволені переходи помаранчеві", "Входи: клацнути, щоб задіяти", "Виходи", "Пуск / Пауза, Покроково, Init, швидкість", "Об'єкт керування рухається одночасно"]),
 '04-partie-operative.jpg': ("Вкладка Об'єкт керування: свердлильний верстат і його GRAFCET", ["Готова система", "Завантажити систему або разом із розв'язком GRAFCET", "Експортувати завдання для учнів", "Додати пристрій", "Робота, яку треба запрограмувати (Змінити, Згорнути)", "Анімована система: перетягнути, щоб поставити, клацнути, щоб налаштувати", "GRAFCET поряд"]),
 '05-hydraulique.jpg': ("Наповнення резервуара під час моделювання: насос нагнітає, відкритий кран спорожняє резервуар", []),
 '06-affectation.jpg': ("Призначення входів і виходів", ["Модель ПЛК", "Позначення Zelio", "Адреса OpenPLC", "Компонент на схемі", "Блокування реверсивних двигунів"]),
 '07-ladder.jpg': ("Ladder Zelio в режимі моніторингу під час моделювання", []),
 '09-programmes.jpg': ("Створена програма Arduino", []),
 '08-raccordement.jpg': ("Схема підключення, намальована учнем", ["Бібліотека символів", "Інструменти: Вибір, Провід, Повернути, Віддзеркалити, Видалити, масштаб", "Автоматичний розв'язок", "Панель символу: позначення, змінна, положення позначення"]),
},
'ui': {'dl': "Завантажити PDF", 'back': "Повернутися на сайт", 'toc': "Зміст", 'lang': "Мова", 'by': "Jacques Branas, у співпраці з Claude.ai"},
}

# ======================================================== ar
T['ar'] = {
'title': "دليل الاستخدام",
'sub': "GRAFCET، المحاكاة، أجزاء تشغيلية متحركة وبرامج المتحكمات — برنامج حر",
'intro': "يتيح GRAFCET DUO رسم مخطط GRAFCET واضح ومتباعد، ومحاكاته بجزء تشغيلي متحرك مأخوذ من أعمال تطبيقية حقيقية (حاجز، مثقاب، باب منزلق، نقل قطع، خزان…)، ثم الحصول على البرامج: Ladder لـ Zelio مع بطاقة الإدخال، وOpenPLC (ST)، وArduino مع المراقبة. ويمكن للتلاميذ أيضًا رسم مخطط التوصيل بمكتبة رموز PDF DUO. تشير الأرقام الحمراء في الصور إلى القوائم الموجودة تحتها.",
'sec': [
 ("1. التثبيت والتشغيل", [
  "يتكوّن GRAFCET DUO من <b>ملف واحد</b>: <code>GRAFCET-DUO.html</code>. لا حاجة إلى أي تثبيت. انقر عليه نقرًا مزدوجًا: يُفتح في المتصفح ويعمل <b>دون إنترنت</b>.",
  "يُفضَّل استخدام <b>Chrome</b> أو <b>Edge</b>: فهما المتصفحان الوحيدان القادران على الاتصال بلوحة Arduino عبر كابل USB (المراقبة). أما Firefox فيكفي لكل ما عدا ذلك.",
  "إذا كانت شبكة المؤسسة تمنع التنزيلات، فاستخدم <code>GRAFCET-DUO.zip</code>: فُكّ ضغطه وافتح ملف HTML. ويمكنك أيضًا استخدامه مباشرة من الموقع دون تنزيل أي شيء.",
  "يُحفَظ العمل <b>تلقائيًا</b> في المتصفح: عند إعادة فتح الملف على الحاسوب نفسه تجد مشاريعك. وللانتقال إلى حاسوب آخر استخدم <i>حفظ</i> (ملف <code>.grafcet</code>)."]),
 ("2. الشاشة", [
  "في الأعلى: أزرار الملفات، و<b>لغة</b> الواجهة، وتحتها مباشرة <b>ألسنة المشاريع</b> (عدة مشاريع مفتوحة في الوقت نفسه).",
  "يضم السطر الثاني ألسنة العمل: <b>GRAFCET</b> و<b>Ladder (Zelio)</b> و<b>البرامج المولَّدة</b> و<b>الجزء التشغيلي</b> و<b>التعيين</b> و<b>التوصيل</b>، ثم <b>تراجع</b> و<b>إعادة</b> و<b>حذف</b>، والأنماط الثلاثة <b>التحرير</b> و<b>المحاكاة</b> و<b>مراقبة Arduino</b>.",
  "على اليمين، تتغير اللوحة حسب العنصر المحدد: خصائص المرحلة أو الانتقال، ومتغيرات النظام، والتحقق من GRAFCET، ومذكّرة بشروط الانتقال."]),
 ("3. رسم GRAFCET", [
  "انقر على مرحلة أو فعل أو شرط انتقال لتعديله؛ اسحب للتحريك؛ يحذف <b>Delete</b>، وتُكبّر عجلة الفأرة وتُصغّر.",
  "الطريقة الأسرع: حدّد مرحلة واضغط <b>Enter</b> (أو «＋ انتقال ومرحلة تحتها»)؛ يُوضع ما يلي تلقائيًا بتباعد جيد. ويعيد «تهوية كل GRAFCET» المسافات في كل مكان.",
  "شروط الانتقال: <code>a·b</code> أو <code>a.b</code> لـ «و»، <code>a+b</code> لـ «أو»، <code>/a</code> لـ «لا»، <code>↑a</code> جبهة صاعدة، <code>↓a</code> جبهة هابطة، <code>5s/X2</code> تأخير زمني، <code>X3</code> مرحلة نشطة، <code>C1>=3</code> عدّاد، <code>=1</code> صحيح دائمًا.",
  "التفرعات والتقاربات «أو» و«و»، والرجوع في التسلسل: استخدم أزرار اللوحة و«ربط بهذه المرحلة». تشير لوحة <i>التحقق</i> إلى الأخطاء (مرحلة بلا مخرج، متغير غير معروف…)."]),
 ("4. المحاكاة", [
  "انتقل إلى نمط <b>المحاكاة</b> ثم <b>تشغيل</b>. المراحل النشطة باللون الأخضر، والانتقالات المفعّلة باللون البرتقالي. يتقدّم <b>خطوة بخطوة</b> دورة واحدة، ويعيد <b>Init</b> إلى المرحلة الابتدائية، وتتراوح السرعة بين ×0.25 و×5.",
  "انقر على المداخل على اليمين لتفعيلها، أو مباشرة على الجزء التشغيلي: أزرار، حساسات، صناديق، أشخاص، مركبات… تضيء المخارج ويتحرك النظام."]),
 ("5. الجزء التشغيلي", [
  "يقدّم لسان <b>الجزء التشغيلي</b> أنظمة جاهزة مأخوذة من أعمال تطبيقية: حاجز موقف سيارات، مثقاب، باب منزلق، نقل قطع، عربة، حوض، ملء خزان… يعطي <i>تحميل النظام</i> الجزء التشغيلي وحده (ليكتب التلاميذ GRAFCET)؛ ويحمّل <i>النظام + حل GRAFCET</i> الحل أيضًا.",
  "يعرض الإطار الأصفر <b>طريقة التشغيل المطلوب برمجتها</b> سيناريو العمل التطبيقي؛ ويمكن تعديله وطيّه.",
  "كل شيء قابل للتحريك: المحركات والأسطوانات والحساسات والديكور. اسحب الجهاز لوضعه، وانقر عليه لضبط متغيراته، ويدوّره <b>R</b>. يلغي «↺ إعادة كل شيء إلى مكانه» التحريكات. وتقدّم قائمة <i>إضافة</i> أزرارًا ومصابيح إشارة وتوقف طوارئ واثني عشر نوعًا من الحساسات ومحركات (باتجاه واحد أو اتجاهين) وأسطوانات وأحزمة نقل وعناصر هيدروليكية…",
  "لإنشاء تمرين، ابدأ من صفحة فارغة أو من نظام موجود، ثم <b>تصدير تمرين التلميذ</b>: تحصل على ملف <code>.grafcet</code> بلا GRAFCET ولا مخطط، يُفتح على حاسوب آخر بالأمر <i>فتح</i>. (أما «تصدير SVG» فيصنع صورة لـ GRAFCET فقط.)"]),
 ("6. الهيدروليك", [
  "توضع المضخات والأنابيب والأكواع ووصلات T والصلبان والصنابير اليدوية والصمامات الكهربائية والخزانات والأحواض ومخارج التصريف على شبكة، وتتصل تلقائيًا عبر فتحاتها.",
  "في المحاكاة يجري الماء فعلًا: تسحب المضخة من حوض أو خزان وتدفع، وتفرغ الخزانات بالجاذبية عندما يكون صنبور مفتوحًا، وتبيّن الأسهم اتجاه الماء. وتتبدّل حالة حساسات المستوى (عالٍ، متوسط، منخفض أو وسيطة) عندما يبلغها الماء."]),
 ("7. التعيين والمتحكمات", [
  "يربط لسان <b>التعيين</b> كل متغير بمدخل أو مخرج: الرمز التعريفي لـ Zelio (I1، Q1…)، وعنوان OpenPLC (%IX0.0…)، ومنفذ Arduino. تُقترح الرموز تلقائيًا، ويمكنك فرض رموزك لتطابق توصيلك.",
  "اختر طراز المتحكم (Zelio عام، SR2B121BD، SR2E201BD أو Crouzet Millenium 3 CD20)، والمكوّن الخاص بكل متغير في المخطط، والإقفال الكهربائي والميكانيكي للمحركات ذات الاتجاهين."]),
 ("8. البرامج والنقل", [
  "<b>Ladder (Zelio)</b>: البرنامج بلغة Ladder، مع مرحّل مساعد M لكل مرحلة. في المحاكاة تضيء التلامسات والملفات (المراقبة الحية). ويعطي زر <b>بطاقة Zelio</b> بطاقة قابلة للطباعة لإدخال البرنامج في Zelio Soft 2 (أو Crouzet Soft).",
  "<b>البرامج المولَّدة</b>: المعادلات، وLadder لـ Zelio نصًا، و<b>OpenPLC</b> بالنص المهيكل (ST)، و<b>Arduino</b> (.ino). انسخها أو نزّلها.",
  "<b>مراقبة Arduino</b>: حمّل برنامج Arduino إلى اللوحة، ووصّلها عبر USB، وانتقل إلى نمط مراقبة Arduino، ثم انقر في Chrome أو Edge على <i>توصيل Arduino</i>. يتبع GRAFCET والجزء التشغيلي ما تفعله اللوحة مباشرةً."]),
 ("9. مخطط التوصيل", [
  "في لسان <b>التوصيل</b> يرسم التلميذ المخطط بمكتبة رموز PDF DUO: التغذية، والحماية، والمتحكم، والأزرار، والحساسات، والملفات، والمحركات. تربط أداة <b>سلك</b> المرابط، وتعمل <b>تدوير</b> و<b>مرآة</b> و<b>حذف</b> على العناصر المحددة.",
  "يوضع الرمز التعريفي لكل جهاز (KM1، S1…) على اليسار لترك المجال للأسلاك؛ ويمكن تحريكه بالفأرة أو اختيار موضعه في اللوحة. أعطِ الرمز متغيره في GRAFCET: في المحاكاة يُفتح التلامس أو يُغلق كما في التركيب الحقيقي.",
  "<b>المرحّل الحراري</b>: في المحاكاة، انقر على المرحّل الحراري (F1): يومض باللون البرتقالي الداكن وتتبدّل تلامساته التي تحمل الرمز نفسه (يُفتح التلامس المغلق عادة). انقر على التلامس المفتوح لإغلاقه من جديد: يُعاد تسليح المرحّل ويتوقف عن الوميض.",
  "تعرض خانة <b>حل آلي</b> مخطط التوصيل الكامل المستخرج من التعيين، للتصحيح."]),
 ("10. المشاريع والملفات واللغات", [
  "لكل مشروع لسانه: يفتح «＋» مشروعًا جديدًا، ويطويه <b>–</b>، ويعرضه <b>□</b> بملء الشاشة، ويغلقه <b>×</b> (مع تأكيد). عند التشغيل تنتظرك صفحة فارغة بجانب مشاريعك.",
  "ينزّل <i>حفظ</i> ملف <code>.grafcet</code>، ويعيد <i>فتح</i> تحميله. يحمّل <i>مثال</i> مخطط GRAFCET للعرض، ويصنع <i>تصدير SVG</i> صورة لـ GRAFCET لاستعمالها في مستند.",
  "الواجهة متوفرة باثنتي عشرة لغة: الفرنسية والإنجليزية والإسبانية والبرتغالية والألمانية والإيطالية واليونانية والصينية والروسية والأوكرانية والعربية والألبانية. يتم الاختيار في أعلى اليمين ويُحفَظ."]),
 ("11. دعم المشروع", [
  "GRAFCET DUO برنامج حر (GNU GPL v3) أنشأه جاك براناس (Jacques Branas)، أستاذ في ثانوية مهنية، بالتعاون مع Claude.ai. وهو مجاني وسيبقى كذلك.",
  "للإبلاغ عن مشكلة أو اقتراح فكرة: <b>deltapassion@gmx.com</b>. لدعم المشروع: <b>ko-fi.com/djlatinjazz</b>.",
  "الموقع: <b>deltapassion.github.io/GRAFCET-DUO</b> — انظر أيضًا <b>PDF DUO</b> (ملفات PDF، المخططات الكهربائية، المخططات المعمارية): <b>deltapassion.github.io/PDF-DUO</b>."]),
],
'cap': {
 '01-ecran.jpg': ("شاشة GRAFCET DUO: نقل القطع مع جزئه التشغيلي", ["ألسنة المشاريع: طيّ، ملء الشاشة، إغلاق، ＋ جديد", "ملف: جديد، فتح، حفظ، مثال، تصدير SVG، بطاقة Zelio، حول البرنامج", "لغة الواجهة", "ألسنة العمل", "تراجع، إعادة، حذف", "أنماط التحرير والمحاكاة ومراقبة Arduino", "الجزء التشغيلي بجانب GRAFCET", "الأدوات: تحديد، مرحلة ابتدائية، ربط، تراجع، تكبير، الجزء التشغيلي", "اللوحة: الخصائص، المتغيرات، التحقق، المذكّرة"]),
 '02-edition.jpg': ("بناء GRAFCET انطلاقًا من مرحلة محددة", ["المرحلة المحددة", "＋ فعل", "＋ انتقال", "انتقال ومرحلة تحتها (مفتاح Enter)", "تفرع «أو» (2 فروع)"]),
 '03-simulation.jpg': ("المحاكاة", ["المراحل النشطة بالأخضر، والانتقالات المفعّلة بالبرتقالي", "المداخل: انقر للتفعيل", "المخارج", "تشغيل / إيقاف مؤقت، خطوة بخطوة، Init، السرعة", "الجزء التشغيلي يتحرك في الوقت نفسه"]),
 '04-partie-operative.jpg': ("لسان الجزء التشغيلي: المثقاب وGRAFCET الخاص به", ["نظام جاهز", "تحميل النظام، أو مع حل GRAFCET", "تصدير تمرين التلميذ", "إضافة جهاز", "طريقة التشغيل المطلوب برمجتها (تعديل، طي)", "نظام متحرك: اسحب للوضع، انقر للضبط", "GRAFCET بجانبه"]),
 '05-hydraulique.jpg': ("ملء خزان في المحاكاة: المضخة تدفع، والصنبور المفتوح يفرغ الخزان", []),
 '06-affectation.jpg': ("تعيين المداخل والمخارج", ["طراز المتحكم", "الرمز التعريفي لـ Zelio", "عنوان OpenPLC", "المكوّن في المخطط", "إقفال المحركات ذات الاتجاهين"]),
 '07-ladder.jpg': ("Ladder لـ Zelio في المراقبة الحية أثناء المحاكاة", []),
 '09-programmes.jpg': ("برنامج Arduino المولَّد", []),
 '08-raccordement.jpg': ("مخطط التوصيل الذي رسمه التلميذ", ["مكتبة الرموز", "الأدوات: تحديد، سلك، تدوير، مرآة، حذف، تكبير", "حل آلي", "لوحة الرمز: الرمز التعريفي، المتغير، موضع الرمز التعريفي"]),
},
'ui': {'dl': "تنزيل PDF", 'back': "العودة إلى الموقع", 'toc': "المحتويات", 'lang': "اللغة", 'by': "Jacques Branas، بالتعاون مع Claude.ai"},
}

# ======================================================== sq
T['sq'] = {
'title': "Udhëzues përdorimi",
'sub': "GRAFCET, simulim, pjesë operative të animuara dhe programe për PLC — softuer i lirë",
'intro': "GRAFCET DUO shërben për të vizatuar një GRAFCET të qartë e të hapur, për ta simuluar me një pjesë operative të animuar nga ushtrime reale laboratori (barrierë, trapan, derë rrëshqitëse, transferim pjesësh, rezervuar…) dhe për të marrë programet: ladder Zelio me fletën e futjes, OpenPLC (ST) dhe Arduino me mbikëqyrje. Nxënësit mund të vizatojnë edhe skemën e kabllimit me bibliotekën e simboleve të PDF DUO. Numrat e kuq në pamje i referohen listave poshtë tyre.",
'sec': [
 ("1. Instalimi dhe nisja", [
  "GRAFCET DUO është <b>një skedar i vetëm</b>: <code>GRAFCET-DUO.html</code>. Nuk ka asgjë për të instaluar. Klikoni dy herë mbi të: hapet në shfletues dhe punon <b>pa internet</b>.",
  "Përdorni mundësisht <b>Chrome</b> ose <b>Edge</b>: janë të vetmit shfletues që komunikojnë me një pllakë Arduino përmes kabllit USB (mbikëqyrja). Firefox mjafton për gjithçka tjetër.",
  "Nëse rrjeti i shkollës bllokon shkarkimet, merrni <code>GRAFCET-DUO.zip</code>: shpaketojeni dhe hapni skedarin HTML. Mund ta përdorni edhe në internet nga faqja, pa shkarkuar asgjë.",
  "Puna <b>ruhet automatikisht</b> në shfletues: kur e rihapni skedarin në të njëjtin kompjuter, gjeni projektet tuaja. Për të kaluar në një kompjuter tjetër, përdorni <i>Ruaj</i> (skedar <code>.grafcet</code>)."]),
 ("2. Ekrani", [
  "Lart: butonat e skedarëve, <b>gjuha</b> e ndërfaqes dhe, menjëherë poshtë, <b>skedat e projekteve</b> (disa projekte të hapura njëkohësisht).",
  "Rreshti i dytë përmban skedat e punës: <b>GRAFCET</b>, <b>Ladder (Zelio)</b>, <b>Programet e krijuara</b>, <b>Pjesa operative</b>, <b>Caktimi</b>, <b>Kabllimi</b>, pastaj <b>Anulo</b>, <b>Ribëj</b>, <b>Fshi</b> dhe tri mënyrat <b>Redaktim</b>, <b>Simulim</b>, <b>Mbikëqyrja Arduino</b>.",
  "Djathtas, paneli ndryshon sipas përzgjedhjes: vetitë e hapit ose të tranzicionit, variablat e sistemit, kontrolli i GRAFCET-it dhe një përmbledhje e kushteve të tranzicionit."]),
 ("3. Vizatimi i një GRAFCET-i", [
  "Klikoni mbi një hap, një veprim ose një kusht për ta ndryshuar; tërhiqni për ta zhvendosur; <b>Delete</b> fshin, rrota e miut zmadhon.",
  "Mënyra më e shpejtë: zgjidhni një hap dhe shtypni <b>Enter</b> (ose «＋ Tranzicion dhe hap poshtë»); vazhdimi vendoset vetë, me hapësirë të mirë. «Hap hapësirë në gjithë GRAFCET-in» rikthen hapësirën kudo.",
  "Kushtet: <code>a·b</code> ose <code>a.b</code> për DHE, <code>a+b</code> për OSE, <code>/a</code> për JO, <code>↑a</code> front në rritje, <code>↓a</code> front në rënie, <code>5s/X2</code> vonesë kohore, <code>X3</code> hap aktiv, <code>C1>=3</code> numërues, <code>=1</code> gjithmonë e vërtetë.",
  "Degëzime dhe bashkime OSE dhe DHE, rikthime sekuence: përdorni butonat e panelit dhe «Lidh me këtë hap». Paneli <i>Kontrolli</i> sinjalizon gabimet (hap pa dalje, variabël e panjohur…)."]),
 ("4. Simulimi", [
  "Kaloni në mënyrën <b>Simulim</b> dhe pastaj <b>Nis</b>. Hapat aktivë janë të gjelbër, tranzicionet e aktivizuara portokalli. <b>Hap pas hapi</b> përparon një cikël, <b>Init</b> kthen te hapi fillestar, shpejtësia shkon nga ×0,25 deri në ×5.",
  "Klikoni hyrjet djathtas për t'i vepruar, ose drejtpërdrejt mbi pjesën operative: butona, sensorë, kuti, njerëz, automjete… Daljet ndizen dhe sistemi lëviz."]),
 ("5. Pjesa operative", [
  "Skeda <b>Pjesa operative</b> ofron sisteme të gatshme nga ushtrime laboratori: barrierë parkimi, trapan, derë rrëshqitëse, transferim pjesësh, karrocë, vaskë, mbushje rezervuari… <i>Ngarko sistemin</i> jep vetëm pjesën operative (që nxënësit të shkruajnë GRAFCET-in); <i>Sistemi + GRAFCET i korrigjuar</i> ngarkon edhe zgjidhjen.",
  "Kutia e verdhë <b>Funksionimi për t'u programuar</b> shfaq skenarin e ushtrimit; mund të ndryshohet dhe të paloset.",
  "Gjithçka zhvendoset: motorë, cilindra, sensorë, dekor. Tërhiqni një pajisje për ta vendosur, klikoni mbi të për të rregulluar variablat, <b>R</b> e rrotullon. «↺ Ktheji të gjitha në vend» anulon zhvendosjet. Menuja <i>Shto</i> ofron butona, llamba sinjalizuese, ndalesë emergjence, dymbëdhjetë lloje sensorësh, motorë (një ose dy kahe), cilindra, rripa transportues, elemente hidraulike…",
  "Për të krijuar një ushtrim, nisni nga një faqe bosh ose nga një sistem ekzistues, pastaj <b>Eksporto ushtrimin e nxënësit</b>: merrni një skedar <code>.grafcet</code> pa GRAFCET dhe pa skemë, që hapet në një kompjuter tjetër me <i>Hap</i>. («Eksporto SVG» krijon vetëm një figurë të GRAFCET-it.)"]),
 ("6. Hidraulika", [
  "Pompat, tubat, bërrylat, rakordet T, kryqet, rubinetat manuale, elektrovalvulat, rezervuarët, gropat grumbulluese dhe shkarkimet vendosen në një rrjetë dhe lidhen vetë përmes grykave të tyre.",
  "Në simulim uji rrjedh vërtet: pompa thith nga një gropë ose rezervuar dhe shtyn, rezervuarët zbrazen me gravitet kur një rubinet është i hapur, dhe shigjetat tregojnë kahun e ujit. Sensorët e nivelit (lart, mes, poshtë ose të ndërmjetëm) ndërrojnë gjendje kur uji i arrin."]),
 ("7. Caktimi dhe kontrolluesit", [
  "Skeda <b>Caktimi</b> i cakton çdo variabli një hyrje ose dalje: shenja Zelio (I1, Q1…), adresa OpenPLC (%IX0.0…) dhe kunja Arduino. Shenjat propozohen automatikisht, por mund të vendosni tuajat që të përputhen me kabllimin tuaj.",
  "Zgjidhni modelin e kontrolluesit (Zelio i përgjithshëm, SR2B121BD, SR2E201BD ose Crouzet Millenium 3 CD20), përbërësin e çdo variabli për skemën dhe bllokimet elektrike e mekanike të motorëve me dy kahe."]),
 ("8. Programet dhe transferimi", [
  "<b>Ladder (Zelio)</b>: programi në ladder, me një rele ndihmëse M për çdo hap. Në simulim kontaktet dhe bobinat ndizen (monitorim). Butoni <b>Fleta Zelio</b> jep një fletë për printim për të futur programin në Zelio Soft 2 (ose Crouzet Soft).",
  "<b>Programet e krijuara</b>: ekuacionet, ladder Zelio si tekst, <b>OpenPLC</b> në tekst të strukturuar (ST) dhe <b>Arduino</b> (.ino). Kopjojini ose shkarkojini.",
  "<b>Mbikëqyrja Arduino</b>: ngarkoni programin Arduino, lidhni pllakën me USB, kaloni në mënyrën Mbikëqyrja Arduino dhe, në Chrome ose Edge, klikoni <i>Lidh Arduino-n</i>. GRAFCET-i dhe pjesa operative ndjekin drejtpërdrejt atë që bën pllaka."]),
 ("9. Skema e kabllimit", [
  "Te skeda <b>Kabllimi</b>, nxënësi vizaton skemën me bibliotekën e simboleve të PDF DUO: furnizimi, mbrojtjet, kontrolluesi, butonat, sensorët, bobinat, motorët. Mjeti <b>Tel</b> lidh kapëset; <b>Rrotullo</b>, <b>Pasqyrë</b> dhe <b>Fshi</b> veprojnë mbi përzgjedhjen.",
  "Shenja e çdo aparati (KM1, S1…) vendoset majtas që të kalojnë telat; zhvendoset me miun ose zgjidhet në panel. Jepini një simboli variablin e tij të GRAFCET-it: në simulim kontakti hapet ose mbyllet si në instalim.",
  "<b>Releja termike</b>: në simulim klikoni mbi relenë termike (F1): ajo pulson në portokalli të errët dhe kontaktet e saj me të njëjtën shenjë ndërrojnë (kontakti normalisht i mbyllur hapet). Klikoni mbi kontaktin e hapur për ta mbyllur përsëri: releja rivendoset dhe ndalon së pulsuari.",
  "Kutia <b>Zgjidhje automatike</b> shfaq skemën e plotë të kabllimit të nxjerrë nga caktimi, për korrigjim."]),
 ("10. Projektet, skedarët dhe gjuhët", [
  "Çdo projekt ka skedën e vet: «＋» hap një të ri, <b>–</b> e palos, <b>□</b> e shfaq në ekran të plotë, <b>×</b> e mbyll (me konfirmim). Në nisje, një faqe bosh ju pret pranë projekteve tuaja.",
  "<i>Ruaj</i> shkarkon një skedar <code>.grafcet</code>; <i>Hap</i> e ringarkon. <i>Shembull</i> ngarkon një GRAFCET demonstrues; <i>Eksporto SVG</i> krijon një figurë të GRAFCET-it për një dokument.",
  "Ndërfaqja ekziston në dymbëdhjetë gjuhë: frëngjisht, anglisht, spanjisht, portugalisht, gjermanisht, italisht, greqisht, kinezisht, rusisht, ukrainisht, arabisht dhe shqip. Zgjedhja bëhet lart djathtas dhe mbahet mend."]),
 ("11. Mbështetni projektin", [
  "GRAFCET DUO është softuer i lirë (GNU GPL v3) i krijuar nga Jacques Branas, mësues në një shkollë të mesme profesionale, në bashkëpunim me Claude.ai. Është falas dhe do të mbetet i tillë.",
  "Për të raportuar një problem ose për të propozuar një ide: <b>deltapassion@gmx.com</b>. Për të mbështetur projektin: <b>ko-fi.com/djlatinjazz</b>.",
  "Faqja: <b>deltapassion.github.io/GRAFCET-DUO</b> — shihni edhe <b>PDF DUO</b> (PDF, skema elektrike, planimetri): <b>deltapassion.github.io/PDF-DUO</b>."]),
],
'cap': {
 '01-ecran.jpg': ("Ekrani i GRAFCET DUO: transferim pjesësh me pjesën e tij operative", ["Skedat e projekteve: palos, ekran i plotë, mbyll, ＋ i ri", "Skedari: I ri, Hap, Ruaj, Shembull, Eksporto SVG, Fleta Zelio, Rreth", "Gjuha e ndërfaqes", "Skedat e punës", "Anulo, Ribëj, Fshi", "Mënyrat Redaktim, Simulim, Mbikëqyrja Arduino", "Pjesa operative pranë GRAFCET-it", "Mjetet: zgjedhje, hap fillestar, lidh, anulo, zmadhim, pjesa operative", "Paneli: vetitë, variablat, kontrolli, përmbledhja"]),
 '02-edition.jpg': ("Ndërtimi i GRAFCET-it nga një hap i zgjedhur", ["Hapi i zgjedhur", "＋ Veprim", "＋ Tranzicion", "Tranzicion dhe hap poshtë (tasti Enter)", "Degëzim OSE (2 degë)"]),
 '03-simulation.jpg': ("Simulimi", ["Hapat aktivë të gjelbër, tranzicionet e aktivizuara portokalli", "Hyrjet: kliko për të vepruar", "Daljet", "Nis / Pauzë, Hap pas hapi, Init, shpejtësia", "Pjesa operative lëviz njëkohësisht"]),
 '04-partie-operative.jpg': ("Skeda Pjesa operative: trapani dhe GRAFCET-i i tij", ["Sistem i gatshëm", "Ngarko sistemin, ose me GRAFCET-in e korrigjuar", "Eksporto ushtrimin e nxënësit", "Shto një pajisje", "Funksionimi për t'u programuar (Ndrysho, Palos)", "Sistem i animuar: tërhiq për ta vendosur, kliko për ta rregulluar", "GRAFCET-i anash"]),
 '05-hydraulique.jpg': ("Mbushja e një rezervuari në simulim: pompa shtyn, rubineti i hapur zbraz rezervuarin", []),
 '06-affectation.jpg': ("Caktimi i hyrjeve dhe daljeve", ["Modeli i kontrolluesit", "Shenja Zelio", "Adresa OpenPLC", "Përbërësi në skemë", "Bllokimi i motorëve me dy kahe"]),
 '07-ladder.jpg': ("Ladder Zelio në monitorim gjatë simulimit", []),
 '09-programmes.jpg': ("Programi Arduino i krijuar", []),
 '08-raccordement.jpg': ("Skema e kabllimit e vizatuar nga nxënësi", ["Biblioteka e simboleve", "Mjetet: Zgjedhje, Tel, Rrotullo, Pasqyrë, Fshi, zmadhim", "Zgjidhje automatike", "Paneli i simbolit: shenja, variabli, vendi i shenjës"]),
},
'ui': {'dl': "Shkarko PDF-në", 'back': "Kthehu te faqja", 'toc': "Përmbajtja", 'lang': "Gjuha", 'by': "Jacques Branas, në bashkëpunim me Claude.ai"},
}
