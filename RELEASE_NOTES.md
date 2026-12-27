## VerseCast NDI 1.1.2

La documentation est désormais embarquée dans l’application, les textes
s’ajustent à leur cadre et les réglages se manipulent dans des volets.

### Documentation intégrée

- **Guide complet hors ligne** : le guide utilisateur, l’installation, le
  guide OBS, l’API, l’architecture, le dépannage et la FAQ sont livrés avec
  l’application, sous `/docs/`. Tout fonctionne sans internet.
- **Depuis la régie** : bouton **Documentation** dans la barre supérieure,
  raccourci `F1`, commande dans la palette `Ctrl+K` et entrée dans
  **Préférences → À propos**.
- **Depuis le bureau** : menu **Aide → Documentation VerseCast** (fenêtre
  dédiée) et **Aide → Guide OBS**.
- **Installation vérifiée** : les étapes d’une installation neuve et les
  notes sur les versions ont été revues sur une copie propre du dépôt.

### Textes des versets et chants

- **Le texte tient dans sa zone** : dans les thèmes classiques, le texte
  rapetisse maintenant pour tenir dans les cadres à position libre, le cadre
  du texte, les éléments posés (textes, traduction) et les panneaux de
  contenu. L’option « Réduire si ça dépasse » s’applique à tous ces cadres.
- **Canevas plus intelligent** : lorsqu’une référence ou un titre est posé
  sur le haut ou le bas de la zone du verset, le texte s’arrête à sa place
  et rapetisse pour occuper la place restante. La première ligne ne passe
  plus sous la référence.
- **Mesure fiable** : l’ajustement tient compte des polices web chargées
  après l’affichage, d’un redimensionnement du cadre et d’un texte trop
  large.
- **Badge de traduction** : il suit aussi la réduction automatique dans un
  cadre.

### Réglages

- **Curseurs dans un volet** : chaque curseur s’affiche dans une pastille
  avec sa valeur. Un clic ouvre un volet avec un curseur dessiné sur mesure,
  une saisie numérique exacte et les bornes min/max. Le glisser-déposer, les
  flèches, `Début`, `Fin` et `Échap` fonctionnent.
- **Sélecteur de couleur** : le volet propose un carré saturation/luminosité,
  une bande de teinte, un aperçu et un champ hexadécimal (`#abc` ou
  `#A1B2C3`), à la place du sélecteur du navigateur.
- **Curseur de la grille** : le nombre de colonnes utilise le même curseur
  dessiné sur mesure, en ligne dans la barre de la grille.
- **Infobulles** : elles s’affichent au-dessus de leur bouton quand il
  manque de place en dessous (barre du bas du canevas, par exemple) et
  restent au-dessus des panneaux, des volets et des modales.

### Projection sur un écran

- **Écran débranché** : sa projection se ferme au lieu de recouvrir la régie,
  puis revient seule quand l’écran est rebranché.
- **Résolution modifiée** : la projection se replace si l’écran change de
  taille, d’échelle ou de position.

### Installation

Téléchargez `VerseCast-NDI-1.1.2-Setup.exe` ci-dessous, puis suivez
l’assistant d’installation. Vos réglages, vos chants, vos recueils et vos
traductions importées sont conservés lors de la mise à jour depuis une
version précédente.
