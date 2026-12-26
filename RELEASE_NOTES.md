## VerseCast NDI 1.1.1

Version majeure centrée sur les chants et la préparation du culte : VerseCast
dispose désormais d’une bibliothèque de chants complète avec recueils et
catalogue en ligne, d’un espace de préparation de services, d’un atelier de
design avec canevas libre et d’un minuteur intégré. Le tout reste utilisable
hors ligne pendant le culte.

### Chants et recueils

- **Bibliothèque de chants native** : les chants partagent le déroulé, les
  services, les thèmes, les sorties et la télécommande avec les versets. La
  diapositive à l’antenne est figée au moment de l’envoi : modifier un chant ne
  change jamais l’écran en direct.
- **Éditeur de chants réécrit** : édition des diapositives avec la traduction
  côte à côte, sections et ordre de passage, annuler/rétablir, collage de
  paroles de recueil ou de grille d’accords, import Word, PowerPoint, RTF,
  texte, LRC, `.ldsong` et EasyWorship.
- **Recueils personnels** : créez, renommez et supprimez vos recueils, ajoutez
  des chants existants ou créez-en directement dedans, filtrez la bibliothèque
  par recueil et affichez les numéros d’origine. Supprimer un recueil ou en
  retirer un chant ne supprime jamais le chant.
- **Catalogue en ligne** : un modal d’import unique (Recueils / Bibles) liste
  les ressources disponibles avec leur état installé. Cochez ce que vous voulez
  télécharger ; les imports de fichiers locaux `.vpc` et `.json` restent
  disponibles, même sans connexion.
- **Lignes par écran pour chaque sortie** : choisissez de 1 à 12 lignes, le
  bloc entier ou le découpage du chant, séparément pour le Grand écran et pour
  OBS. Les lignes remplissent chaque écran dans l’ordre : 10 lignes réglées à 6
  donnent 6 puis 4. Le chant avance au rythme de la sortie la plus fine, chaque
  sortie garde son propre écran et le changement s’applique en direct sans
  couper les paroles à l’antenne.
- **Suivant dans la régie** : le bouton, `N` et `Espace` avancent dans les paroles
  à l’antenne, puis passent au déroulé à la fin du chant. « Suivant du déroulé »,
  dans la recherche `Ctrl+K`, y passe directement.
- **Double-clic sur une diapositive** : elle part aussitôt au programme, sans
  passer par « Envoyer ».

### Régie et préparation

- **Services** : les agendas deviennent de véritables services composés de
  parties, temps, annonces et médias, avec enregistrement automatique,
  annulation et report du Direct vers le service. Les fichiers `.vsct`
  emportent chants, thèmes et médias, et s’ouvrent depuis le système.
- **Atelier Design** : styles des versets et des chants séparés, brouillons
  visibles en direct ou non, canevas libre en 1920 × 1080 avec calques,
  alignement, guides, polices et réglages par objet.
- **Minuteur du culte** : programme et étapes, affichage plein écran ou dans un
  coin sur les sorties choisies, dépassement visible uniquement par l’équipe.
- **Médias** : médiathèque locale, recherche d’images en ligne et copie hors
  ligne automatique, fonds et images propres à chaque sortie. Un média s’envoie
  aussi seul, derrière le texte, sans l’interrompre.
- **Sorties** : rôles Public, Retour scène et Horloge, envoi ciblé vers
  certaines sorties, NDI par sortie, passages de versets sur plusieurs écrans
  et contrôle de ce que chaque sortie montre des versets et des chants.
- **Télécommande et contrôles** : propositions de chants depuis un téléphone,
  langues bilingues, contrôle MIDI, OSC et clicker, défilement automatique des
  chants et vérification de préparation avant le culte.
- **NDI isolé** : chaque sortie NDI tourne dans son propre processus. Si l’une
  s’arrête, elle est relancée seule, sans toucher à la régie ni aux autres
  sorties. Une sortie projetée en plein écran garde son flux NDI indépendant.
- **Préférences** : un grand modal s’ouvre par-dessus l’écran en cours.
- **Mises à jour** : les nouveautés s’affichent avant tout téléchargement, qui
  attend votre accord, se suit, s’annule et continue en arrière-plan.
- **Fiabilité** : passage à Electron 45 et better-sqlite3 13, rendu NDI exact
  en 1920 × 1080 sous Windows, maintien de l’écran éveillé plus robuste et
  corrections de la régie en direct.

### Build et distribution

- **Installation allégée** : les copies inutiles de la bibliothèque NDI et des
  modules du serveur ne sont plus installées.
- **Bible importée** : les traductions ajoutées depuis le catalogue ou un
  fichier sont conservées dans une base complémentaire, fusionnée en lecture
  avec la base biblique livrée. La base livrée reste intacte.
- **Catalogue par défaut** : `https://versecast.tech/catalogue/`, avec le
  dossier `catalogue/` généré par `scripts/build-catalog.mjs`.

### Installation

Téléchargez `VerseCast-NDI-1.1.1-Setup.exe` ci-dessous, puis suivez
l’assistant d’installation. Vos réglages, vos chants, vos recueils et vos
traductions importées sont conservés lors de la mise à jour depuis une version
précédente.
