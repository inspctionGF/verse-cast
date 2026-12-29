# Guide utilisateur

Ce guide s’adresse aux opérateurs de régie, responsables de projection, pasteurs et responsables techniques. L’interface de régie est en français ; les noms bibliques existent en français, anglais et créole haïtien.

## Accéder à l’application

En développement, ouvrez :

- contrôle : `http://localhost:3848` ;
- sortie : `http://localhost:3849/output/` ;
- moniteur : `http://localhost:3848/monitor`.

En production unifiée ou dans l’application bureau, tout est servi sur `http://localhost:3847` :

| Page | Adresse |
|---|---|
| Contrôle | `/` |
| Sortie | `/output/` |
| Moniteur pasteur | `/monitor` |
| Compagnon téléphone | `/companion` |
| Panneau local OBS | `/dock` |
| Design | `/designer` |
| Minuteur | `/minuteur` |

L’application bureau ouvre la fenêtre **Contrôle** ; les sorties peuvent être ouvertes dans le navigateur, dans OBS ou sur un écran de projection.

## Ouvrir la documentation

La documentation est intégrée à l’application et fonctionne hors ligne :

- bouton **Documentation** (icône livre) dans la barre d’outils de la régie ;
- raccourci `F1` ;
- **Préférences → À propos → Aide → Documentation → Ouvrir** ;
- menu **Aide → Documentation VerseCast** dans l’application bureau ;
- adresse directe `/docs/` (par exemple `http://localhost:3847/docs/` en production unifiée).

Dans l’application bureau, la documentation s’ouvre dans une fenêtre dédiée ; dans un navigateur, elle s’ouvre dans un nouvel onglet. Le menu **Aide → Guide OBS** ouvre directement le guide OBS.

## Visite guidée et nouveautés

À la première ouverture de la régie, une visite présente toute l’application en six chapitres : Direct, Préparation, Sorties, Design, Minuteur et Outils. Elle change d’espace toute seule, puis revient à votre point de départ. Cliquez sur un chapitre pour y aller directement. **Suivant**, **Précédent** ou les flèches `←` `→` la parcourent ; **Passer** ou `Échap` la ferme. Pendant la visite, le reste de la régie est inactif.

Pour la revoir, cliquez sur le bouton **Aide** (point d’interrogation) à côté d’**Écran noir** : elle s’ouvre au chapitre de l’espace affiché. Vous pouvez aussi taper « visite » dans la recherche (`Ctrl+K`).

Une visite interrompue reprend à l’étape où vous l’avez laissée, même après avoir fermé VerseCast. Pour repartir du début, cliquez sur le chapitre **Direct**.

Les nouveautés s’affichent ensuite en bas à gauche, sans bloquer la régie. Chacune ne se présente qu’une fois sur chaque navigateur ; la croix les ferme toutes. Pour les relire, tapez « nouveautés » dans la recherche.

Rien ne s’ouvre seul si du contenu est à l’antenne au lancement.

## Les cinq espaces

La barre supérieure propose cinq espaces, accessibles par `Ctrl+1` à `Ctrl+5` :

| Espace | Raccourci | Usage |
|---|---|---|
| **Direct** | `Ctrl+1` | Régie en direct : aperçu, envoi, déroulé, historique, sorties |
| **Préparation** | `Ctrl+2` | Construire et enregistrer un service |
| **Sorties** | `Ctrl+3` | Configurer les sorties, leurs rôles, thèmes, NDI et écrans |
| **Design** | `Ctrl+4` | Modifier les thèmes et les canevas |
| **Minuteur** | `Ctrl+5` | Régler et piloter le minuteur du culte |

Le bouton **Écran noir** de la barre supérieure masque le public ; un second clic ou `B` / `Échap` rétablit l’affichage.

## Direct et Studio

En haut de la régie, le sélecteur **Mode d’envoi** propose :

- **Studio** : un clic sur une diapositive la prépare dans l’aperçu, sans la diffuser ;
- **Direct** : chaque clic envoie immédiatement le contenu au programme.

Le bouton **Envoyer** envoie l’aperçu au programme. **Suivant** avance dans le chant à l’antenne, puis dans le déroulé. Le libellé sous **Suivant** indique ce qui partira.

Le bloc **Envoyer vers** permet de choisir les sorties du prochain envoi : **Toutes** ou une ou plusieurs sorties. Les sorties non visées gardent leur contenu. Les touches `1` à `9` sélectionnent une sortie ; `0` revient à toutes.

## Rechercher et projeter un verset

1. Appuyez sur `Ctrl+K` ou cliquez dans la barre de recherche.
2. Tapez une référence (`Jean 3:16`, `Jan 3:16`, `John 3:16`) ou des mots d’un verset.
3. Les propositions affichent les livres, les chants et les services correspondants. La touche `>` ouvre le mode commandes.
4. Sélectionnez un résultat ou un chapitre dans le **Navigateur → Bible**.
5. La grille centrale affiche les diapositives du passage. Cliquez une diapositive pour la mettre en aperçu.
6. Utilisez **Envoyer** ou `Entrée` pour la diffuser ; `Q` l’ajoute au déroulé.

Pour une plage de versets, `Maj+clic` sélectionne une plage projetée écran par écran. Le nombre de versets par écran se règle dans la grille. Les passages longs peuvent être regroupés en un paragraphe numéroté.

### Choisir la traduction

Dans **Préférences → Général** :

- **Traduction** : traduction par défaut pour la recherche, la grille et la projection ;
- **Deux langues** : affiche aussi une seconde traduction ;
- **Seconde traduction** : choix de la seconde langue ;
- **Chercher dans toutes les traductions** : la recherche porte sur toutes les traductions disponibles.

Le sélecteur de traduction de l’inspecteur permet aussi de changer la version d’un aperçu. Chaque sortie peut imposer sa propre traduction.

## Utiliser les chants

Ouvrez **Navigateur → Chants**.

### Recueils et recherche

- Au départ, la liste montre les **recueils** et **Sans recueil**.
- Ouvrez un recueil pour voir ses chants numérotés.
- Une recherche dans le champ **Chercher dans tous les chants** porte sur toute la bibliothèque (titre, auteur, paroles).
- Les boutons permettent de gérer les recueils, ajouter des chants à un recueil, créer un chant ou importer des fichiers.

### Afficher un chant

1. Ouvrez un chant dans la liste ; ses diapositives apparaissent dans la grille.
2. Cliquez une diapositive pour l’aperçu, puis **Envoyer** ou `Entrée`.
3. `Suivant`, `N` ou `Espace` avance dans les diapositives du chant, puis passe au déroulé à la fin.
4. `Maj+R`, `Maj+C`, `Maj+P`, `Maj+A`, `Maj+I` ou `Maj+F` vont au refrain, couplet, pont, pré-refrain, intro ou final du chant ouvert.
5. Le défilement automatique est disponible depuis la grille pour un chant ; il peut suivre le minutage LRC ou un intervalle fixe.

Un chant peut être ajouté plusieurs fois au déroulé. Un verset en double est refusé sauf demande explicite.

### Importer des chants

Le bouton **Importer** accepte :

- des fichiers texte `.txt`, RTF `.rtf`, LRC `.lrc`, `.ldsong` ;
- des documents Word `.docx` et PowerPoint `.pptx` ;
- des recueils `.vpc` ou `.json` ;
- des bases EasyWorship 6/7 `Songs.db` et `SongWords.db`, ou l’import de l’installation EasyWorship détectée ;
- le catalogue en ligne.

Les chants déjà présents (même titre et mêmes paroles) sont signalés comme doublons. Les imports EasyWorship lisent toujours une copie et ne modifient jamais les bases d’origine.

### Préparer un grand nombre de chants

Ouvrez **Importer → Préparer des chants**.

- **Modèle texte** : un seul chant, à remplir dans un éditeur de texte. Une ligne qui commence par `>` est la traduction de la ligne au-dessus.
- **Modèle JSON** : plusieurs chants et leur recueil dans un seul fichier.

Pour confier la mise en forme à une IA :

1. Indiquez le nom du recueil, puis choisissez **Copier**.
2. Collez le prompt dans votre assistant IA et ajoutez vos chants : texte, document ou photos, selon ce que l’assistant accepte.
3. Collez sa réponse dans **Importer le résultat**. Écrivez « suite » à l’assistant pour recevoir les chants suivants, puis importez chaque réponse : le même nom de recueil les réunit.
4. Relisez les paroles. Une IA peut se tromper ou changer un mot.

Un chant mal formé est écarté et nommé dans le résultat ; les autres sont importés. Vérifiez aussi que vous avez le droit d’utiliser les paroles.

#### Format JSON

| Champ | Rôle |
|---|---|
| `format`, `version` | `"versecast-chants"` et `1` |
| `recueil` | `nom`, `abreviation`, `langue`, `description` ; sans recueil, les chants vont dans **Sans recueil** |
| `chants[].titre` | Obligatoire |
| `chants[].numero`, `auteur`, `copyright`, `ccli` | Facultatifs |
| `chants[].sections[]` | Obligatoire : `nom`, `paroles` et `traduction` facultative, une ligne par élément ; un élément vide dans `paroles` change de diapositive |
| `chants[].ordre` | Noms des sections dans l’ordre chanté ; sans ce champ, l’ordre d’écriture |

### Éditer et classer

- **Nouveau** crée un chant ; le crayon permet de modifier un chant existant.
- L’éditeur est une seule page ; voir [Écrire dans la page](#ecrire-dans-la-page). Il gère les sections entre crochets, l’ordre de passage, le nombre de lignes par diapositive, les crédits, l’auteur, le copyright et le CCLI.
- Le bouton de rapport (icône graphique) affiche les chants utilisés et permet d’exporter un CSV pour le rapport CCLI.
- Les propositions envoyées depuis le compagnon apparaissent en haut de la liste ; **Relire** ouvre l’éditeur, **Refuser** les efface.

#### Écrire dans la page

| Pour… | Faites… |
|---|---|
| Ouvrir une section | `[Refrain]`, ou « Pont », « Couplet 2 » seul sur la ligne puis `Entrée` |
| Aller plus vite | `[2]` : Couplet 2 ; `[#]` : couplet suivant ; `[R]`, `[P]`, `[PR]`, `[I]`, `[F]` : refrain, pont, pré-refrain, intro, final |
| Répéter une section | Écrivez son titre sans paroles, ou choisissez **Répéter** dans le menu |
| Séparer deux diapositives | Une ligne vide, ou `Ctrl+Entrée` au milieu d’une ligne |
| Traduire | Bouton **Traduction**, ou `>` suivi d’une espace ; `Entrée` passe à la ligne chantée suivante |
| Noter sans projeter | `//` suivi d’une espace |
| Voir toutes les options | `/` sur une ligne vide |
| Déplacer | Glissez la poignée à gauche, ou `Alt+↑` / `Alt+↓` |

Si « Pont » ou « Final » est une vraie parole, `Ctrl+Z` juste après la conversion la rend telle quelle ; elle le reste une fois enregistrée. Pour coller une traduction entière, placez le curseur dans une ligne de traduction : chaque ligne collée va sous une ligne chantée.

## Préparer un service

Ouvrez **Espace Préparation** (`Ctrl+2`).

1. Cliquez **Nouveau** et partez d’un **Service vide**, d’un **Modèle fourni** (`Culte du dimanche`, `Réunion de prière`) ou d’un modèle enregistré.
2. Ajoutez des éléments avec les boutons **Partie**, **Temps**, **Annonce** ou **Image ou vidéo**.
3. Ajoutez des versets et des chants par glisser-déposer depuis le navigateur ou la grille, ou avec `Q`.
4. Réglez le nom du service, l’heure de début, les durées et les notes. La durée totale et l’heure de fin estimée s’affichent en haut.
5. Réorganisez avec le glisser-déposer ou `Alt+↑` / `Alt+↓` ; supprimez avec `Suppr`.
6. L’enregistrement est automatique ; `Ctrl+Z` et `Ctrl+Y` annulent ou rétablissent une modification.
7. **Passer au Direct** charge le service dans le déroulé. **Envoyer les durées au Minuteur** crée les étapes du minuteur.
8. **Enregistrer en fichier `.vsct`** exporte le service avec ses chants, ses thèmes et ses médias.

### Parties, temps et cartes

- Une **partie** (`kind: section`) regroupe les éléments suivants et sert de repère dans le déroulé ; elle n’est jamais projetée.
- Un **temps** (`kind: step`) a une durée mais ne projette rien (prière, message, offrande).
- Une **annonce** est une carte avec titre et texte.
- Une **image ou vidéo** est une carte média : elle occupe l’écran, une vidéo passe en boucle sans son.

### Charger ou ouvrir un service

- Dans **Navigateur → Services**, **Charger dans le déroulé** remplace le déroulé par le service.
- **Ouvrir un fichier** accepte un `.vsct` ou un ancien agenda `.json`.
- L’ouverture d’un `.vsct` affiche d’abord un résumé (chants nouveaux, thèmes, médias, traductions manquantes) puis demande de choisir **Copier** ou **Remplacer** ; rien n’est écrit avant validation.
- Dans le Direct, le déroulé chargé est une copie du service. **Reporter dans le service** enregistre dans le service l’ordre, les ajouts et les retraits faits au Direct.

## Conduire le Direct

- Le moniteur **Aperçu** montre ce qui partira ; le moniteur **Programme** montre ce qui est à l’antenne.
- Le **Déroulé** en bas affiche les éléments à venir, les éléments déjà passés et les contrôles **Charger un service**, **Enregistrer**, **Vider** et **Reporter dans le service**.
- Les éléments du déroulé peuvent être réordonnés par glisser-déposer ou `Alt+←` / `Alt+→`, retirés avec `Suppr`, et remis en aperçu par clic.
- L’**Historique** est dans **Navigateur → Historique** ; il conserve 50 entrées.
- Les transitions **Coupe** (`C`) et **Fondu** (`F`) s’appliquent à l’envoi suivant. Le thème peut aussi imposer un fondu ou un glissé.
- **Vider le programme** retire le contenu de l’antenne ; l’écran noir est une bascule indépendante.
- En mode Direct, un clic sur une diapositive de la grille l’envoie ; un double-clic fonctionne aussi selon le mode.
- La **Vérification avant le culte** signale les éléments introuvables, médias manquants, sorties coupées ou récepteurs absents.

### Raccourcis clavier

| Touches | Action |
|---|---|
| `Entrée` | Envoyer l’aperçu au programme |
| `N`, `Espace` | Avancer dans le chant, puis dans le déroulé |
| `Pg suiv.`, `Pg préc.` | Télécommande de présentation : avancer ou revenir |
| `Maj+R`, `Maj+C`, `Maj+P`, `Maj+A`, `Maj+I`, `Maj+F` | Aller au refrain, couplet, pont, pré-refrain, intro ou final |
| `B`, `Échap`, `.` | Écran noir, puis retour |
| `←`, `↑`, `↓`, `→` | Parcourir la grille en aperçu |
| `1` à `9`, `0` | Choisir les écrans du prochain envoi, ou tous |
| `Q` | Ajouter l’aperçu au déroulé |
| `C`, `F` | Transition coupe ou fondu |
| `Ctrl+K` | Rechercher ou lancer une commande |
| `Maj+Entrée` | Ajouter au déroulé depuis la recherche |
| Double-clic | Envoyer une diapositive de la grille au programme |
| `Maj+clic` | Sélectionner une plage, projetée écran par écran |
| `Ctrl+1` à `Ctrl+5` | Changer d’espace |
| `Ctrl+B` | Afficher ou masquer le navigateur |
| `Ctrl+I` | Afficher ou masquer l’inspecteur |
| `Ctrl+,` | Préférences |
| `F1` | Ouvrir la documentation |
| `?` | Afficher l’aide des raccourcis |

Le détail des raccourcis est aussi accessible par le bouton `?` et dans `apps/control/src/components/regie/shortcuts.ts`.

## Configurer les sorties

Ouvrez **Espace Sorties** (`Ctrl+3`).

### Types de sorties

| Rôle | Nom | Comportement |
|---|---|---|
| `public` | Public | Écran de la salle, OBS, NDI ; reçoit le programme et l’écran noir |
| `scene` | Retour scène | Garde le texte et la suite même en écran noir ; reçoit le prochain élément |
| `horloge` | Horloge | Ignore le programme ; affiche l’heure et le minuteur |

Jusqu’à 12 sorties peuvent être créées. Chaque sortie a un nom, un thème, une résolution, une transparence, un état actif/coupé, un fond ou une image propres, une éventuelle image de superposition, un état NDI et, en application bureau, un ou plusieurs écrans de projection.

### Contenu par sortie

Dans le panneau d’une sortie :

- **Versets** : comme l’opérateur, une traduction imposée ou **Ne pas afficher** ;
- **Chants** : comme le programme, les paroles, les deux, la traduction ou masqué ;
- **Thème** : en choisir un montre aussi son fond, à la place de la couleur réglée pour la sortie. Un média déjà choisi reste, avec les effets de ce thème ;
- **Lignes par écran** : découpage propre à la sortie, `Comme le chant` ou bloc entier ;
- **Écran d’accueil VerseCast** : le logo et le nom de la sortie. **Écran vide** (par défaut) : dès que rien n’est affiché, sauf en écran noir ; un fond en image, en vidéo ou en couleur choisi pour la sortie garde sa place après le démarrage. **Au démarrage** (par défaut sur une sortie transparente et une horloge) : jusqu’au premier envoi ou à **Vider le programme**. Dans OBS, il couvre la caméra jusque-là : choisissez **Jamais** si votre direct commence avant le premier verset ;
- **Thème** : thème propre à la sortie.

Le découpage des chants suit le pas le plus fin des sorties en service ; chaque sortie affiche ensuite son propre écran. Un seul **Suivant** commande donc toutes les sorties.

Exemple avec un couplet de 8 lignes, **Grand écran** à 4 lignes et **OBS / Stream** à 2 :

| Suivant | Grand écran | OBS / Stream |
|---|---|---|
| Départ | lignes 1 à 4 | lignes 1 et 2 |
| 1 | ne bouge pas | lignes 3 et 4 |
| 2 | lignes 5 à 8 | lignes 5 et 6 |
| 3 | ne bouge pas | lignes 7 et 8 |

Dans la régie, l’**Aperçu** et le **Programme** colorent les lignes de l’étape en cours, et la grille montre l’écran de la sortie suivie : les lignes de l’étape sont nettes, les autres estompées. Changez de sortie en haut de l’Aperçu pour voir le découpage d’OBS. Ces repères ne sont jamais projetés.

Choisissez des nombres dont l’un divise l’autre : 4 et 2, 6 et 3. Avec 4 et 3, les écrans se décalent, et VerseCast vous prévient. Gardez le couplet entier dans l’éditeur : des pointillés y montrent où chaque sortie change d’écran, alors qu’une ligne vide couperait toutes les sorties.

### Sortie transparente et OBS

Activez **Fond transparent** pour une sortie destinée à OBS ou au NDI. L’URL de la sortie est disponible avec le bouton **Copier le lien pour OBS** ou **Ouvrir la sortie**.

Pour créer une source dans OBS :

1. Activez le serveur WebSocket dans OBS (**Outils → Paramètres du serveur WebSocket**).
2. Dans la sortie, ouvrez **Ajouter à OBS** (icône OBS) et renseignez l’adresse, le port et le mot de passe.
3. Choisissez la scène OBS et cliquez **Créer la source**.
4. VerseCast crée ou met à jour une source Navigateur de la taille de la sortie, ajustée à l’image OBS.

Pour un panneau de commande dans OBS, ouvrez **Dock de navigateur personnalisé** et collez l’adresse `/dock` fournie par **Préférences → Appareils** ou par le dialogue OBS. Le dock est réservé aux connexions locales.

Pour montrer le texte **à côté** de la caméra plutôt que par-dessus, utilisez **Espace caméra** dans Design : voir le [guide OBS](OBS.fr.md#texte-et-camera-cote-a-cote).

### NDI

L’envoi NDI nécessite l’application bureau et le module NDI. Dans **Préférences → NDI** :

1. activez **Envoyer les sorties en NDI** ;
2. vérifiez **Démarrer avec VerseCast** ;
3. consultez les sources et leur télémétrie ;
4. utilisez **Relancer** ou **Réinitialiser** si une source manque.

Chaque sortie NDI a son propre processus. Les noms de sources NDI doivent être uniques ; les valeurs par défaut sont `VerseCast-Main` pour le grand écran et `VerseCast-LowerThird` pour la sortie OBS/Stream. Voir [Guide OBS](OBS.fr.md) et [Dépannage](depannage.md).

### Projeter sur un écran

Dans l’application bureau, le bouton **Projeter sur un écran** ouvre la fenêtre de choix des écrans. Choisissez une sortie, cochez un ou plusieurs écrans, puis validez. La sortie s’affiche en plein écran sur chacun. Un écran ne montre qu’une sortie à la fois.

Une sortie sert ainsi de groupe d’écrans. Exemple pour une salle à sept écrans :

| Sortie | Écrans |
|---|---|
| Grand écran (`public`) | Les 4 écrans de la salle |
| Retour scène (`scene`) | Les 2 écrans de la scène |
| Horloge (`horloge`) | Le dernier écran |

**Identifier les écrans** affiche quelques secondes un grand numéro sur chaque écran, le même que dans la fenêtre de choix. Ce numéro passe par-dessus la projection : utilisez-le avant le culte.

Dans **En cours**, chaque écran s’arrête séparément ; **Tout arrêter** les coupe tous. `Échap` sur un écran projeté n’arrête que celui-ci.

Le nombre d’écrans dépend de la carte graphique de l’ordinateur. S’il en manque, placez un répartiteur (splitter) HDMI derrière un port pour les écrans qui montrent la même image, ou ouvrez le lien de la sortie dans le navigateur d’un autre appareil du réseau.

Si un écran est débranché, seule sa projection se ferme, sans recouvrir la régie. Elle revient seule quand il est rebranché, tant que l’application reste ouverte. Rien n’est projeté d’office au lancement : **Reprendre la dernière projection**, en bas de cette fenêtre, remet chaque sortie sur les derniers écrans validés. **Arrêter**, **Tout arrêter** et `Échap` ne les font pas oublier. Le bouton n’apparaît que si au moins un de ces écrans est branché. Sous Windows, réglez l’affichage sur **Étendre** (`Win+P`), pas sur **Dupliquer**.

## Design des thèmes

Ouvrez **Espace Design** (`Ctrl+4`).

1. Choisissez la **sortie** à mettre en forme en haut.
2. Choisissez le contenu à prévisualiser : **Versets** ou **Chants**.
3. Choisissez un thème dans la galerie ou modifiez le thème de la sortie.
4. Deux façons de modifier : les réglages guidés ou le canevas libre avec objets.
5. Le canevas accepte des objets texte, formes, images, ombres, flous, conditions d’affichage et variables (`{{texte}}`, `{{texte2}}`, `{{reference}}`, `{{suivant}}`, `{{heure}}`, `{{minuteur}}`, etc.).
   Le menu **Variable** les range par famille :
   - **Bible** : livre, chapitre, verset, sigle ou nom complet de chaque traduction, deuxième référence ;
   - **Chant** : titre, `{{recueil}}`, `{{recueil_abrege}}`, `{{numero}}`, `{{recueil_numero}}`, `{{recueils}}`, partie, auteur, droits, CCLI, diapositive ;
   - **Direct** : `{{service}}` chargé dans le déroulé, `{{sortie}}`, heure, jour, date longue ou courte, minuteur.

   Un chant rangé dans plusieurs recueils montre le premier où il a été ajouté ; `{{recueils}}` les cite tous. Une variable sans valeur reste vide.
6. Le bouton **Enregistrer** enregistre le thème personnalisé ; **Enregistrer sous** crée un nouveau thème.
7. Les modifications non enregistrées restent dans un brouillon. Le commutateur d’aperçu permet de les montrer ou non sur la sortie avant enregistrement.
8. `Ctrl+Z`, `Ctrl+Y` et `Ctrl+S` fonctionnent dans l’espace Design.

Les thèmes intégrés incluent notamment **Classique**, **Minuit**, **Royal**, **Recueillement**, **Chromakey OBS**, **Louange**, **Bandeau vidéo**, **Lumière**, **Retour scène** et **Horloge**. Les thèmes personnalisés peuvent être supprimés ; les sorties concernées reviennent à **Classique**.

Un thème peut avoir un style de chant distinct (`theme.song`) ou laisser les chants suivre le style des versets.

### Dessiner chaque situation à part

Dans **Canevas**, les onglets en haut à droite sont des arrangements **indépendants**. Un objet ajouté, déplacé ou supprimé dans l’un ne change pas les autres. Versets et chants ont chacun les leurs.

| Onglet | Quand il s’affiche |
|---|---|
| **Court** | Un texte dans une seule langue, sous la longueur choisie |
| **Long** | Un texte dans une seule langue, à partir de cette longueur |
| **Deux langues** | Dès qu’une deuxième langue est affichée, courte ou longue |
| **Vide** | Rien à l’antenne ; il se dessine avec les versets |

- **Texte long à partir de** règle le passage de **Court** à **Long** : `220` caractères par défaut. Dans un chant, une ligne compte pour au moins 40 caractères.
- **Reprendre les objets de** copie un autre onglet dans celui-ci. Pour un seul objet : `Ctrl+C`, l’autre onglet, puis `Ctrl+V`.
- Un **modèle** remplace l’onglet ouvert, ou tous les onglets avec le fond.
- Le **fond de la page** et la transition restent communs aux onglets.
- Sur un écran public, un onglet **Vide** dessiné remplace l’écran d’accueil VerseCast, sauf au démarrage ou si vous l’avez réglé vous-même dans **Sorties**.

Un thème plus ancien garde son aspect : ses objets sont présents dans chaque onglet où ils apparaissaient déjà. Supprimez-les là où vous n’en voulez pas.

### Animer l’entrée et la sortie

Chaque objet du canevas peut entrer et sortir à sa façon : fondu, glissement, échelle, volet ou flou.

1. Sélectionnez un objet, puis ouvrez l’onglet **Animation**.
2. Choisissez **Entrée** ou **Sortie**, le type, la direction, la durée et le délai.
3. Ouvrez **Courbe** pour prendre une courbe prête ou déplacer les deux points. **Enregistrer** garde la vôtre pour les autres thèmes.
4. Le bouton **Animations**, sous la page, montre le déroulé : glissez une barre pour le délai, son bord droit pour la durée. **Ensemble**, **À la suite** et **En cascade** règlent les départs d’un coup.
5. **Aperçu**, au-dessus de la page, ou la touche **Espace** joue tout sur le canevas : entrée, verset suivant, sortie. Les poignées disparaissent pendant la lecture ; **Échap** ou un clic l’arrête.
6. Sous la page, **Entrée**, **Verset suivant**, **Sortie** et **Tout jouer** montrent le résultat, tel que la sortie le jouera.

| Moment | Ce qui se joue |
| --- | --- |
| Premier contenu après un écran vide | L’entrée, une seule fois |
| Verset ou diapositive qui suit | Le texte change, l’entrée ne se rejoue pas |
| Verset puis chant, avec des dessins séparés | La sortie de l’un et l’entrée de l’autre |
| **Vider le programme** | La sortie |
| **Écran noir**, envoi en **Coupe** | Rien : le changement est immédiat |

**Écran** et **OBS** sont deux profils du même thème, réglés séparément. Une sortie transparente joue **OBS**, les autres **Écran** ; **Sorties → Animations** permet d’en décider autrement, par exemple pour une sortie Chromakey. **Copier vers le profil…** reprend tous les réglages dans l’autre. Les deux sorties doivent utiliser ce thème.

#### Images clés

Pour régler chaque propriété à son rythme :

1. Sélectionnez un objet. Dans l’onglet **Animation**, choisissez le type **Images clés**.
2. À la question **Que voulez-vous animer ?**, choisissez une propriété : position, taille, échelle, rotation, opacité, couleur, arrondi, volet ou flou. Sa première image clé s’ouvre.
3. Réglez l’objet **directement sur la page** : déplacez-le, redimensionnez-le, tournez-le. Ou tapez les valeurs dans le panneau de l’image clé, à droite. L’image clé retient tout.
4. Cliquez sur un autre losange du déroulé pour régler un autre instant. **Terminer** ou **Échap** revient à la page normale.

**Auto-key** va plus vite : activez-le, glissez la tête de lecture sur la règle du temps, puis changez l’objet. Chaque réglage crée une image clé à cet instant.

Dans le déroulé : double-clic sur une piste pour ajouter une image clé, glisser pour la déplacer, **Ctrl+D** pour la dupliquer, **Suppr** pour l’enlever, clic sur un trait pour sa courbe.

#### Supprimer une animation

- **Une image clé** : cliquez dessus, puis **Suppr**. La voisine, sur la même piste, est choisie à son tour. Pendant ce réglage, **Suppr** n’enlève jamais l’objet.
- **Un instant entier** : la corbeille du panneau de l’image clé.
- **Une piste** : la croix à côté de son nom.
- **L’entrée, la sortie ou la réaction d’un objet** : la corbeille de sa ligne dans le déroulé, ou **Supprimer l’entrée** dans l’onglet **Animation**.
- **Tout** : **Supprimer toutes ses animations** pour un objet ; sans sélection, **Supprimer toutes les animations** pour la page.

**Ctrl+Z** rétablit chaque suppression.

Régler la fin d’une entrée règle aussi ce qui reste à l’écran. Une valeur posée après la fin prolonge l’animation.

Un losange creux porte la valeur de l’objet au repos : la fin d’une entrée, le début d’une sortie. Pour la changer, modifiez l’objet lui-même. Le texte garde sa taille finale pendant que son cadre s’ouvre ; pour l’agrandir, animez **Échelle**.

**Verset suivant** anime un objet resté à l’écran, par exemple une légère impulsion, sans rejouer son entrée.

Élastique et Rebond ne sont pas proposés pour un fondu ou un flou. Un thème en mode **Simple** garde sa transition habituelle.

### Limiter la longueur des lignes

Dans **Canevas**, sélectionnez un texte, puis **Texte → Dans le cadre → Limiter la longueur des lignes**. Choisissez le nombre de caractères par ligne, environ ; VerseCast équilibre alors les lignes.

### Annoncer la suite sur le retour scène

Le thème **Retour scène** montre la suite en gris, avec un chevron, juste sous le texte en cours :

- pour un **chant**, la diapositive suivante ; à la fin du chant, le premier élément du déroulé ;
- pour un **verset**, le premier élément du déroulé ; si le déroulé est vide, les versets suivants du chapitre.

C’est ce que la commande **Suivant** du clicker enverra. La suite est limitée à quatre lignes, pour laisser la place au texte en cours. Dans **Canevas**, sélectionnez **Texte et suite**, puis **Texte → Suite sous le texte** pour changer les couleurs et la taille, ou pour l’ajouter à un thème personnel.

### Dessiner un décor dans Photoshop

Photoshop, Photopea, GIMP ou Affinity servent au décor ; VerseCast garde le texte, qui change à chaque verset ou chant.

1. Dans **Canevas**, ouvrez **Décor → Exporter le gabarit**. Deux PNG de 1920 × 1080 sont enregistrés : les **zones** de texte, sur fond transparent, et l’**aperçu**. Ils concernent l’onglet ouvert (**Court**, **Long**, **Deux langues** ou **Vide**).
2. Ouvrez les zones dans votre logiciel et dessinez sur un calque en dessous. Chaque cadre bleu montre la place maximale du texte.
3. Masquez le gabarit et l’aperçu, puis exportez en PNG, sans changer la taille.
4. Choisissez **Décor → Importer un décor**. L’image remplit l’onglet ouvert, derrière les textes, et reste verrouillée. Vous pouvez aussi la glisser sur le canevas.

Pour corriger le décor, réimportez-le : il remplace le précédent. Sur une sortie transparente, il n’apparaît qu’avec un texte ; changez ce choix dans les réglages de l’objet **Décor**. Un mode de fusion de Photoshop n’agit pas sur la caméra : seule la transparence est conservée.

### Flouter une image de fond

Choisissez une image ou une vidéo comme fond, puis un type dans **Flou de l’image**. En mode **Canevas**, le fond d’un thème classique est l’objet **Image de fond** : sélectionnez-le, puis ouvrez **Forme → Remplissage**.

| Flou | Effet | Réglages |
|---|---|---|
| **Gaussien** | Même flou partout | Force |
| **Mouvement** | Traînée dans une direction | Longueur, direction |
| **Par points (Field)** | Un flou différent selon l’endroit | Jusqu’à 6 points, chacun avec sa force ; `0` garde l’image nette |
| **Tilt-shift** | Bande nette, flou autour | Force, bande nette, transition, inclinaison |

Glissez les points sur la vignette, ou déplacez-les avec les flèches (`Maj` pour aller plus vite). L’image d’origine n’est pas modifiée.

Le flou est visible sur les écrans, dans OBS et en NDI. Il demande une carte graphique : sans elle, seul le flou gaussien reste disponible. Sur le téléphone compagnon, une vidéo reste nette.

### Régler une image et la fondre dans le fond

En mode **Canevas**, sélectionnez un objet et ouvrez **Forme** :

- **Remplissage** : **Luminosité**, **Contraste** et **Saturation** d’une image ou d’une vidéo. `100 %` garde l’original ; **Image d’origine** annule tout. Sans sélection, les mêmes réglages s’appliquent au fond de la page. Ils existent aussi en mode **Simple**, dans le fond.
- **Fondu des bords** : le fond de l’objet s’efface vers ses bords. **Côtés** règle chaque bord séparément, **Ovale** garde le centre. Le texte et le contour de l’objet restent entiers.
- **Disposition → Mode de fusion** : mélange l’objet avec le fond et les objets placés dessous. **Produit** efface le blanc d’une texture, **Superposition** efface le noir d’un effet de lumière.

Un mode de fusion n’agit pas sur la caméra d’OBS : sur une sortie transparente, il ne concerne que les objets de la page. Le [guide OBS](OBS.fr.md#fondre-un-decor-dans-la-camera) explique comment obtenir l’effet dans OBS.

## Médias et couches média

Ouvrez **Navigateur → Médias**.

- **Médiathèque** ouvre la bibliothèque : **Mes médias** et **Chercher en ligne**.
- Ajoutez des images ou des vidéos MP4/WebM ; elles sont copiées dans `assets/` et servent hors ligne.
- Les fonds fournis (`Aube`, `Lumière`, `Nuit`, `Parchemin`, `Scintillement`, `Soie`, `Vitrail`) sont toujours disponibles.
- La recherche en ligne utilise Wikimedia Commons, Pexels et Pixabay. Wikimedia fonctionne sans clé ; Pexels et Pixabay demandent une clé enregistrée dans **Médiathèque → Chercher en ligne**. Un média choisi est téléchargé sur le poste.
- Un média utilisé par un thème, une sortie, un service ou le déroulé ne peut pas être supprimé.

Dans le panneau Médias, choisissez un média pour préparer une **couche média** : il remplace le fond du thème sans toucher au texte. Réglez le cadrage (**Remplir** ou **Entier**) et la luminosité (`100 %`, `70 %`, `40 %`). **Retirer** rend le fond du thème.

Le média prend les **effets du thème** : si l’image de fond du thème a dans **Design** un flou (par exemple une bascule), des réglages d’image ou une opacité réduite, ils s’appliquent au média envoyé, image ou vidéo. L’opacité du thème s’ajoute à la luminosité choisie ici. Versets et chants gardent chacun leurs effets.

Une sortie transparente et le retour scène sont épargnés par défaut par une couche média ; ciblez-les explicitement dans **Envoyer vers** si nécessaire.

## Minuteur du culte

Ouvrez **Espace Minuteur** (`Ctrl+5`) ou le panneau rapide dans la barre supérieure.

### Mode manuel

- **Durée** : minutes et texte affiché ; raccourcis 1, 3, 5, 10, 15, 30 minutes.
- **Jusqu’à** : heure de fin ; une heure déjà passée vise le lendemain.
- **Chronomètre** : compte depuis zéro.

Commandes : **Démarrer**, **Pause**, **Reprendre**, **+1 min**, **−1 min**, **Arrêter**. Le panneau permet aussi de régler les alertes, le clignotement, la continuation après zéro, l’affichage de l’heure en pause, le format, les polices, la taille, l’alignement, la progression et l’animation.

### Programme

Ouvrez l’onglet **Programme** pour ajouter des étapes avec un nom et une durée, les réordonner, les supprimer, activer le passage automatique à l’étape suivante, définir une heure de fin souhaitée et importer/coller un ordre du culte. Un programme peut être importé depuis un fichier VerseCast ou un `.ldsch` ; il peut être exporté.

### Affichage

Le minuteur peut être :

- **Masqué** : visible seulement par la régie et le moniteur pasteur ;
- **Plein écran** : grand compte à rebours tant que rien n’est au programme ;
- **Coin** : en haut à droite, avec le texte à l’écran.

Le panneau **Écran Horloge** et **TimerTargets** permettent de choisir les sorties qui affichent le minuteur et celles qu’il occupe entièrement (`onAir`). Un nouvel envoi vers une sortie la libère du minuteur.

Raccourcis dans la page minuteur : `Espace` démarre, met en pause ou reprend ; `B` bascule l’écran noir ; `N` passe à l’étape suivante.

## Moniteur pasteur

Le moniteur est une page autonome : `/monitor?stage=main`. Il affiche :

- le texte à l’antenne ;
- l’état **À l’antenne**, **Écran noir** ou **Rien à l’antenne** ;
- le titre et la référence ou la partie du chant ;
- les éléments suivants (suite du chant puis début du déroulé) ;
- le minuteur et l’heure.

Les contrôles (choix de sortie, thème clair/sombre, plein écran) apparaissent au mouvement et disparaissent après quelques secondes. En écran noir, le moniteur garde le dernier texte pour que l’équipe continue à lire, même si la salle ne voit rien.

Le menu du bureau propose **Afficher le moniteur pasteur** et **Masquer le moniteur pasteur**.

## Préférences des chants, sécurité et journal

- **Préférences → Chants** : mise en forme des paroles collées, réglages de départ du défilement et licence CCLI de l’église. Les chants déjà enregistrés ne changent pas.
- **Préférences → Appareils → Mode protégé** : un téléphone peut seulement passer au suivant ou au précédent. Le panneau OBS de cet ordinateur garde toutes ses commandes.
- **Préférences → Commandes → OSC** : limite de messages, réception réservée à cet ordinateur et retour de l’état de l’antenne vers votre console.
- **Préférences → À propos → Journal des actions** : envois et changements depuis l’ouverture de VerseCast. Il s’efface à la fermeture.

## Sauvegarde et restauration

**Préférences → Sauvegarde** (ou, dans l’application bureau, **Fichier → Sauvegarde…**) copie vos données sur une clé USB, un disque externe ou un dossier réseau.

- Choisissez le **dossier de sauvegarde** : il sera créé s’il n’existe pas. Un dossier qui contient déjà des fichiers étrangers à VerseCast est refusé.
- Cochez les catégories à copier : **chants et recueils**, **bibles importées**, **médias**, **services** et **réglages et thèmes**.
- Pour chaque catégorie, **Conserver** laisse dans le dossier les fichiers qui n’existent plus sur cet ordinateur ; **Effacer avant** vide le dossier de la catégorie avant de copier.
- **Sauvegarder maintenant** écrit les fichiers et le manifeste `sauvegarde.json`. Les catégories déjà sauvegardées dans le dossier et non refaites restent disponibles.

La sauvegarde n’est jamais écrite dans le dossier des données de VerseCast. Elle peut être relancée sur le même dossier ; les catégories non cochées restent dans le manifeste tant que leurs fichiers sont présents.

**Restaurer** une sauvegarde du dossier :

1. Le dossier est lu et la date de la sauvegarde est affichée avec le contenu de chaque catégorie.
2. Cochez les catégories à remettre, puis **Restaurer la sélection**.
3. Avant de remplacer quoi que ce soit, VerseCast copie vos données actuelles dans `sauvegarde-avant-restauration-…` à l’intérieur du même dossier.
4. Après la restauration, **Recharger la régie** affiche les données restaurées.

## Compagnon téléphone

Le compagnon permet de piloter la régie depuis un téléphone sur le même réseau Wi-Fi.

### Activer et connecter

1. Sur le poste de régie : **Préférences → Appareils → Compagnon téléphone**.
2. Activez le compagnon. Un code PIN à 6 chiffres est affiché une seule fois ; notez-le.
3. Ouvrez l’adresse du compagnon (ou scannez son QR code) sur le téléphone.
4. Saisissez le PIN.

Le bouton **Nouveau code** remplace l’ancien PIN. Une session dure 24 heures. Le compagnon doit être activé pour accepter une connexion distante ; le panneau local `/dock` reste indépendant.

### Utiliser le compagnon

Le compagnon comporte quatre onglets :

- **Antenne** : image de la sortie suivie, boutons **Verset / Diapositive d’avant** et **d’après**, envoi, écran noir, **Vider l’écran**, choix **Direct** ou aperçu ;
- **Bible** : recherche, navigation par livre et chapitre, mode **Passage**, nombre de versets par écran, ajout au déroulé ;
- **Chants** : recueils d’abord, recherche par titre ou numéro dans le recueil ouvert, diapositives, traduction, proposition d’un chant ;
- **Déroulé** : file, services préparés, éléments déjà projetés.

Le bouton **Direct** du compagnon envoie immédiatement ce qui est touché ; désactivé, il passe d’abord par l’aperçu. Les actions **Envoyer** et **Suivant** suivent l’état préparé ou le premier élément du déroulé.

## Commandes MIDI, OSC et clicker

Dans **Préférences → Commandes** :

- **Télécommande de présentation** : les touches `Pg suiv.` / `Pg préc.` fonctionnent sans réglage en Direct ;
- **MIDI** : activez l’écoute, associez un bouton à **Suivant**, **Précédent**, **Écran noir**, **Vider les écrans**, **Suivant du déroulé**, **Aller au refrain / couplet / pont**, **Défilement automatique**, **Pause du minuteur** ou **Étape suivante du minuteur** ;
- **OSC** : activez la réception, choisissez le port (1024 à 65535, `8765` par défaut) et utilisez les adresses `/versecast/...` affichées.

Le MIDI est lu par le navigateur de la régie ; l’OSC est reçu par le serveur en UDP.

## Préférences

| Section | Réglages |
|---|---|
| **Général** | Traduction, deux langues, seconde traduction, recherche globale, thème projeté, interface claire/sombre, palette **Régie**, **Minéral**, **Solaris** ou **Lavande** |
| **Appareils** | Liens moniteur, compagnon, sorties navigateur, panneau OBS, adresses réseau alternatives |
| **Commandes** | Clicker, MIDI, OSC |
| **Sauvegarde** | Dossier de destination, catégories à copier, manière de copier, restauration avec copie de sécurité |
| **NDI** | Activation, démarrage automatique, sources, télémétrie, relance, réinitialisation |
| **À propos** | Mises à jour, aide, diagnostic, crédits, licence |

Les couleurs rouge, verte et ambre restent réservées à Programme, Aperçu et Suivant, quel que soit le thème de l’interface.

### Démarrage et arrière-plan

Dans l’application bureau, **Préférences → Général → Démarrage et arrière-plan** propose :

- **Ouvrir avec Windows** : VerseCast se lance à l’ouverture de la session. **Démarrer en arrière-plan** le fait sans afficher de fenêtre ;
- **Garder en arrière-plan à la fermeture** : la croix masque la régie au lieu de proposer de quitter.

En arrière-plan, le serveur, les projections, le NDI, OBS et le compagnon continuent. Cliquez sur l’icône VerseCast près de l’horloge pour rouvrir la régie ; clic droit puis **Quitter** pour tout arrêter. Windows range parfois l’icône derrière la flèche `^`.

Sans ce réglage, la question posée à la fermeture propose aussi **Garder en arrière-plan**. « Ouvrir avec Windows » n’apparaît que dans l’application installée.

## Voir aussi

- [Installation](installation.md)
- [Dépannage](depannage.md)
- [FAQ](faq.md)
- [Guide OBS](OBS.fr.md)
