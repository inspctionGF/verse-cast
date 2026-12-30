# Changelog

Toutes les versions publiées de l’application bureau sont accessibles dans les releases GitHub du dépôt. Les notes détaillées de la version courante se trouvent dans [`RELEASE_NOTES.md`](RELEASE_NOTES.md).

## 1.5.0

Animations de canevas avec images clés, sauvegarde et restauration, espace caméra et minuteur jusqu’à une heure.

### Design et animations

- **Animations d’objets** : entrée et sortie en fondu, glissement, échelle, volet ou flou, avec durée, délai et courbe ; champ `motion` par objet.
- **Images clés** : pistes de propriétés (position, taille, échelle, rotation, opacité, couleur, arrondi, volet, flou), auto-key, déroulé, lecture et grattage dans l’éditeur.
- **Profils Écran et OBS** : réglages séparés dans le même thème ; **Sorties → Animations** choisit le profil par sortie.
- **Espace caméra** : tiers, moitié ou deux tiers de la page réservés à la caméra (`camera`), avec les modèles **Texte et caméra à droite** et **à gauche**.
- **Écran d’accueil** : sorties d’objets coordonnées avec le retour de l’écran d’accueil.

### Sauvegarde et restauration

- **Sauvegarde** : chants et recueils, bibles importées, médias, services, réglages et thèmes copiés vers un dossier choisi, avec manifeste `sauvegarde.json`.
- **Copie contrôlée** : mode **Conserver** ou **Effacer avant** par catégorie ; un dossier contenant des fichiers étrangers est refusé.
- **Restauration** : catégories au choix, copie de sécurité `sauvegarde-avant-restauration-…` avant remplacement, puis rechargement de la régie.
- **API** : `/api/backup`, `/api/backup/restore` et `/api/backup/status` ; progression en flux pour les sauvegardes, restaurations et imports de catalogue.

### Minuteur

- **Fin à une heure précise** : nouveau mode `start-until` à côté de la durée en minutes.
- **Panneau** : positionnement sous le bouton, limité à la fenêtre.

### Régie et interface

- **Glisser-déposer** : réordonnancement plus fiable dans le déroulé, les services et l’éditeur de chants.
- **Infobulles** : placement corrigé près des bords et des barres d’outils.
- **Progression** : barre de progression pour les imports de Bibles, recueils et catalogue.

### Technique

- Dépendances mises à jour, dont Electron Builder, Sharp, Zod 4 et Fastify Static.
- macOS : builds arm64 et x64 sur des runners séparés ; Windows et Linux inchangés.

## 1.4.0

Éditeur de chants sur une page, dessins indépendants par situation, lignes en cours dans les moniteurs et licence GPL.

### Licence

- VerseCast passe sous **GNU GPL version 3**, avec une exception pour la bibliothèque NDI. L’utilisation reste libre et gratuite ; une version modifiée et distribuée doit publier son code. Les versions jusqu’à la 1.3.1 restent sous MIT ou Apache 2.0.
- Mention de la marque NDI® et lien vers ndi.video dans **À propos**, **Préférences → NDI** et **Sorties**.

### Éditeur de chants

- **Une seule page** : tout le chant s’écrit d’une traite ; sélection, copie et correction traversent les sections.
- **Mots-clés** : `[Refrain]`, `[2]`, `[#]` ou « Pont » seul sur sa ligne ouvre une section. « Annuler » rend le mot à chanter.
- **Menu `/`** et **poignée** : ajouter, déplacer, répéter ou supprimer une section ou une diapositive.
- **Traduction** : sous chaque ligne, et non plus dans une colonne ; `Entrée` passe à la ligne suivante.
- **Découpage par sortie** : des pointillés montrent où chaque sortie change d’écran, et l’aperçu suit le nombre de lignes de la sortie suivie.
- **Format des chants inchangé** : aucune conversion de la bibliothèque.

### Design

- **Onglets indépendants** : **Court**, **Long**, **Deux langues** et **Vide** ont chacun leurs objets et leur disposition, pour les versets et pour les chants. La longueur qui sépare Court et Long se règle. Un thème existant garde son aspect.
- **Effets du fond** : le flou, les réglages d’image et l’opacité posés sur l’image de fond d’un thème s’appliquent à tout média choisi à sa place, dans la régie ou dans **Sorties**, image ou vidéo.
- **Fond du thème** : choisir un thème montre son fond, même si une couleur était réglée pour la sortie. Un média choisi reste en place.
- **Nouvelles variables** : recueil, abréviation et numéro du chant, tous ses recueils, droits d’auteur, nom complet des traductions, deuxième référence, service en cours, nom de la sortie, jour et date courte. Le menu **Variable** est rangé par famille.

### Régie

- **Déroulé** : cartes plus basses, sur plusieurs colonnes, avec un défilement vertical. L’élément suivant reste en haut de la liste après chaque envoi.

### Sorties

- **Écran d’accueil** : une sortie vide montre le logo VerseCast et son nom, sauf en écran noir ; le retour scène ajoute l’heure. Il remplace « VerseCast NDI, En attente ». Une sortie transparente et l’horloge ne le montrent qu’au démarrage. **Dans OBS, il couvre donc la caméra jusqu’au premier envoi, ou jusqu’à « Vider le programme ».** Réglage par sortie : **Sorties → Écran d’accueil VerseCast**.
- **Fond transparent** : l’interrupteur agit enfin sur la sortie OBS / Stream d’origine, qui restait transparente.
- **Lignes en cours** : quand une autre sortie avance plus vite, les moniteurs colorent les lignes de l’étape, en vert dans l’Aperçu et en rouge au Programme. Rien n’apparaît sur les sorties.
- **Grille** : chaque carte montre l’écran de la sortie suivie, avec les lignes de l’étape en évidence.
- **Lignes par écran** : avertissement quand deux sorties changent d’écran à contretemps, avec les nombres qui conviennent.

## 1.3.1

Suite sur le retour scène, préparation des chants et vérification complétée.

### Import de chants

- **Préparer des chants** : modèles texte et JSON à télécharger, prompt prêt à copier pour une IA, import direct de sa réponse.
- **Format `versecast-chants`** : plusieurs chants par fichier, recueil, numéros, ordre de passage et traduction. Un chant fautif est écarté avec sa raison, sans bloquer les autres.
- **Fichiers `.json`** : le sélecteur de fichiers des chants les accepte désormais.

### Préférences

- **Chants** : nouvel onglet pour les paroles collées (rangement, lignes par diapositive, majuscules, noms sacrés, caractères simples), le défilement automatique et la licence CCLI de l’église.
- **Mode protégé** : un téléphone peut seulement passer au suivant ou au précédent.
- **OSC** : limite de messages, réception réservée à cet ordinateur, retour de l’état de l’antenne.
- **Journal des actions**, infobulles désactivables, thème de l’ordinateur, affichage sans la carte graphique.

### Vérification avant le culte et OBS

- **Vérification** : serveur, antenne, projection, sources NDI et version, avec le nombre de points en ordre et l’heure du contrôle.
- **Source OBS** : nom, taille, images par seconde, verrouillage et adresse réglables.

### Design

- **Longueur des lignes** : `text.lineLength` limite et équilibre les lignes d’un objet du canevas.
- **Variable `{{licence}}`** : licence CCLI de l’église, reprise aussi par les crédits d’un thème sans licence propre.

### Retour scène

- **Suite sous le texte** : la diapositive ou le verset suivant s’affiche en gris, avec un chevron, juste sous le texte en cours.
- **Versets** : la suite du chapitre est annoncée ; si le déroulé contient un élément, c’est lui, avec son titre et son texte.
- **Design** : réglage **Texte → Suite sous le texte** pour tout objet du canevas, champ `text.follow`.

### Réglages

- **Fichier verrouillé** : lecture et écriture de `settings.json` réessayées ; un fichier illisible ne passe plus pour vide.

## 1.3.0

Décors Photoshop, fusion, fondus et flou des images.

### Décors et effets dans Design

- **Décor** : export d’un gabarit PNG (zones de texte et aperçu) pour Photoshop ou un autre logiciel, import de l’image en pleine page derrière les textes.
- **Modes de fusion** : douze modes par objet, champ `blend`.
- **Réglages d’image** : luminosité, contraste et saturation, en mode Canevas (`adjust`) et Simple (`backgroundImageAdjust`).
- **Fondu des bords** : par côté ou en ovale, champ `edgeFade`.
- **« Flou derrière »** : agit aussi sur un objet translucide, ombré ou fusionné. Un thème qui combinait ces réglages peut donc changer d’aspect.

### Flou des images de fond

- **Design** : flou gaussien, de mouvement, par points (Field) et tilt-shift, pour les fonds et les objets image ou vidéo.
- **Rendu** : calculé par la carte graphique dans la page de sortie, sans modifier le fichier ; champs `backgroundImageBlur` et `imageBlur`.

### Aperçu des sorties

- **Image de test** : « Flou derrière » n’atteint plus la fausse caméra, comme dans OBS et en NDI ; explication dans Design et dans le guide OBS.

## 1.2.0

Projection sur plusieurs écrans, arrière-plan et visite guidée.

### Projection sur plusieurs écrans

- **Plusieurs écrans par sortie** : une fenêtre par écran choisi ; un écran n’appartient qu’à une sortie.
- **Identifier les écrans** : numéro affiché quelques secondes sur chaque écran.
- **Arrêt séparé** : écran par écran, ou tous à la fois.
- **Reprendre la dernière projection** : les derniers écrans validés sont gardés, même après un arrêt.
- **Limite** : 12 sorties au lieu de 6 ; touches `1` à `9` pour cibler un envoi.
- **Réglages et API** : `electron.displayIds` et `electron.lastDisplayIds` remplacent `electron.displayId`, converti à la lecture.

### Application bureau

- **Arrière-plan** : icône près de l’horloge, fermeture sans arrêt de la diffusion, ouverture avec la session (Windows et macOS).
- **Désinstallation** : l’entrée de démarrage de Windows est effacée, sauf lors d’une mise à jour.
- **Écran de démarrage** : nouveau visuel, résultat réel de chaque étape, police et photo embarquées.

### Visite guidée et nouveautés

- **Visite guidée** : six chapitres couvrant les cinq espaces et les outils, reprise à l’étape interrompue, bouton **Aide** dans chaque espace.
- **Nouveautés** : annonces non bloquantes, affichées une fois et consultables depuis `Ctrl+K`.
- **Direct protégé** : rien ne s’ouvre seul si du contenu est à l’antenne au lancement.

### Catalogue en ligne

- **Indisponibilité** : messages sans détail technique, import de fichiers locaux rappelé.

## 1.1.2

Documentation intégrée, ajustement des textes à leur cadre et réglages dans des volets.

### Documentation intégrée

- **Site VitePress** : le site de documentation est construit avec l’application et servi localement sous `/docs/`.
- **Accès depuis la régie** : bouton **Documentation** dans la barre supérieure, raccourci `F1`, commande dans la palette `Ctrl+K` et entrée dans **Préférences → À propos**.
- **Accès depuis le bureau** : menu **Aide → Documentation VerseCast** (fenêtre dédiée) et **Aide → Guide OBS**.
- **Application bureau** : le site est embarqué dans `resources/docs/` et fonctionne hors ligne.
- **Guide et dépannage** : guide utilisateur, installation, OBS, API, architecture, base de données, configuration, déploiement, dépannage, FAQ et glossaire.

### Textes des versets et chants

- **Ajustement aux cadres** : réduction automatique dans les cadres à position libre, le cadre du texte, les éléments posés et les panneaux de contenu ; le badge de traduction suit la réduction.
- **Canevas** : la zone du texte tient compte d’une référence ou d’un titre posé sur son bord, puis rapetisse pour occuper la place restante.
- **Mesure** : prise en compte des polices chargées tardivement, du redimensionnement et du débordement horizontal.

### Réglages

- **Curseurs dans un volet** : curseur dessiné sur mesure, saisie numérique exacte, bornes min/max, clavier et glisser-déposer.
- **Sélecteur de couleur** : carré saturation/luminosité, bande de teinte, aperçu et champ hexadécimal.
- **Grille** : le nombre de colonnes utilise le même curseur, en ligne dans la barre.
- **Infobulles** : bascule au-dessus de l’ancre quand la place manque, et reste au-dessus des panneaux, volets et modales.

### Projection sur un écran

- **Écran débranché** : la projection se ferme sans recouvrir la régie et revient au rebranchement.
- **Résolution modifiée** : la projection se replace quand l’écran change de taille, d’échelle ou de position.

## 1.1.1

Améliorations des chants en direct, du compagnon sur téléphone, de l’interface et de la fiabilité.

### Chants en direct

- **Suivant avance dans les paroles** : le bouton, `N` et `Espace` passent à la diapositive suivante du chant à l’antenne, puis au déroulé à la fin du chant. Le bouton annonce ce qui va partir. Pour passer directement à l’élément suivant du déroulé, ouvrir la recherche avec `Ctrl+K` et choisir « Suivant du déroulé ».
- **Double-clic pour envoyer** : un double-clic sur une diapositive de la grille l’envoie au programme sans passer par « Envoyer ». Fonctionne pour les chants, les versets et les résultats de recherche.
- **Lignes par écran remplies dans l’ordre** : 10 lignes réglées à 6 donnent 6 puis 4, au lieu de 5 et 5. Le Grand écran et OBS gardent chacun leur réglage. « Comme le chant » et « Bloc entier » ne changent pas.

### Compagnon sur téléphone

- **Recueils d’abord** : choisir un recueil, puis un chant ; la recherche accepte aussi le numéro du chant dans un recueil.
- **Plus rapide** : chargement à la demande des écrans, listes progressives, compression des données, image fixe pour les fonds vidéo.
- **Retour au même endroit** : la liste reprend là où elle était en quittant un chant.

### Interface

- **Quatre palettes** : Régie, Minéral, Solaris et Lavande, en sombre et en clair. Les couleurs du direct ne changent pas.
- **Nouvel aspect** : panneaux translucides, commandes arrondies, thème clair ivoire.
- **Raccourcis plus lisibles** : chaque touche est montrée séparément.
- **Infobulles unifiées** : les survols de la régie utilisent la bulle VerseCast.

### Fiabilité

- **NDI isolé** : chaque sortie NDI fonctionne séparément et est relancée seule si elle s’arrête.
- **Redémarrage automatique** : le serveur local est relancé jusqu’à trois fois avant l’affichage d’une erreur.
- **Sans internet** : le chargement des polices en ligne ne retarde plus l’ouverture de la régie.
- **Catalogue en ligne** : distinction entre catalogue non publié et panne de connexion.
- **Installation allégée** : fichiers livrés en double retirés.

### À vérifier après la mise à jour

Si une sortie a un nombre de lignes par écran imposé, contrôler les chants déjà placés dans un déroulé ou un service enregistré : une diapositive au milieu d’un chant peut correspondre à d’autres paroles.

### Installation

Télécharger `VerseCast-NDI-1.1.1-Setup.exe` dans la release, puis suivre l’assistant. Les réglages, chants, recueils et traductions importées sont conservés lors de la mise à jour depuis une version précédente.

## Versions antérieures

Tags présents dans le dépôt : `v1.0.1`, `v1.0.5`, `v1.0.6`, `v1.0.7`, `v1.0.8`, `v1.0.9`, `v1.1.0`, `v1.1.1`, `1.1.2`.

Les notes détaillées des versions antérieures ne sont pas toutes présentes dans `RELEASE_NOTES.md`. Consultez les releases GitHub du dépôt pour l’historique complet. **À CONFIRMER** : faut-il reconstituer ces entrées à partir des tags et des pull requests ?

## Version 1.0.0

Version initiale annoncée dans l’ancienne documentation et plusieurs `package.json`. Les notes de version détaillées ne sont pas présentes dans le dépôt.
