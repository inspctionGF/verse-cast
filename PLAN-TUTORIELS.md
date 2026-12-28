# Plan de la série de tutoriels VerseCast

> Version 1.3.1 · Document de travail · Décembre 2026
> Série vidéo en français, 16:9, 1920 × 1080, pour YouTube et versecast.tech.
> Les paroles de la saison 1 sont dans [`SCRIPTS-SAISON-1.md`](SCRIPTS-SAISON-1.md) ; leur version prompteur dans [`PAROLES-SAISON-1.md`](PAROLES-SAISON-1.md).

## 1. L’objectif

En 11 vidéos courtes (saison 1), un bénévole doit pouvoir **installer VerseCast et conduire son premier culte** : verset, chant, service préparé, sorties, OBS, télécommande, vérification. Les saisons 2 et 3 montrent ensuite les thèmes, les décors Photoshop, les effets et les outils avancés.

- **Public** : bénévoles de régie, responsables média, pasteurs et responsables techniques. Aucune compétence technique n’est supposée.
- **Promesse de la série** : « De l’installation au culte du dimanche. »
- **Principe** : une vidéo = une tâche. On montre le résultat d’abord, les réglages ensuite. On ne fait pas le tour des fonctions.
- **Ce qui existe déjà** : le guide utilisateur (`docs/guide-utilisateur.md`), le guide OBS (`docs/OBS.fr.md`), la FAQ et le dépannage couvrent chaque étape. Chaque vidéo reprend une section et renvoie vers elle.

## 2. Format et principes

| Point | Choix recommandé |
|---|---|
| Format | 1920 × 1080, 30 i/s, MP4 H.264 + AAC |
| Durée | 3 à 7 min (maximum 8 min) |
| Langue | Français, sous-titres français systématiques |
| Voix | Voix off + démonstration à l’écran ; si vous préférez sans voix, écrivez les étapes à l’écran et gardez les sous-titres |
| Introduction | 5 s maximum, pas de générique long |
| Musique | Seulement à l’intro et à la fin ; jamais sous la voix |
| Données | Toujours le même profil de démonstration, jamais les données réelles de votre église |
| Conclusion | 15 à 20 s : récapitulatif, prochaine vidéo, lien vers le guide |

**Structure type d’un épisode**

| Temps | À l’écran | Ce que vous faites |
|---|---|---|
| 0:00 – 0:15 | Le résultat final | « Voici ce que vous saurez faire à la fin. » |
| 0:15 – 0:30 | Prérequis | « Il faut… » (une phrase) |
| 0:30 – fin | La démonstration | Étapes numérotées, une action par phrase |
| Fin | Récapitulatif | « Retenez : … » + prochaine vidéo + lien |

**Règles de tournage**

- Montrez toujours le **résultat sur une vraie sortie** (fenêtre de sortie, écran ou OBS), pas seulement la régie.
- Une seule fonction par vidéo. Si un épisode dépasse 7 min, coupez-le en deux.
- Gardez les mêmes exemples dans toute la série : Jean 3:16, Psaumes 23, un chant du domaine public, un service « Culte du dimanche — démo ». Le spectateur s’y retrouve.
- Ne montrez jamais : nom ou adresse de votre église, numéros de téléphone, vrais noms, PIN ou QR code réels, onglets personnels du navigateur, barre des tâches encombrée.
- Activez le zoom de l’interface (125 %) ou zoomez au montage : la régie est dense.

## 3. Par quoi commencer

**Réponse courte : commencez par la saison 1, dans l’ordre, et publiez d’abord le film de 45 secondes comme bande-annonce.**

1. **Bande-annonce** : le film de 45 s déjà produit (projet HyperFrames dans `~/Videos/versecast-1-3-0`) peut ouvrir la playlist. Mettez sa carte de fin à jour en **1.3.1** si vous le réutilisez.
2. **Les 4 premières vidéos à tourner** : 1 Installer, 2 Premier verset, 3 Un chant, 4 Préparer le service. Ce sont les questions qu’un bénévole se pose dans cet ordre.
3. **Ensuite** : 5 Conduire le direct, 6 Les sorties, 7 Retour scène, 8 Projection, 9 OBS, 10 Téléphone, 11 Vérification.
4. **Production par lots de 3** : 1–3, puis 4–6, puis 7–9, puis 10–11. Gardez deux vidéos d’avance.
5. **Publication** : une vidéo par semaine, même jour, dans une playlist « VerseCast — Tutoriels ».
6. **Si vous ne devez en faire que 5** : 1 Installer, 2 Premier verset, 3 Un chant, 5 Conduire le direct, 9 OBS. C’est le parcours minimum pour tenir un culte.

## 4. La série en un coup d’œil

### Saison 1 — Premiers pas (11 vidéos, ~52 min)

| N° | Titre | Durée | Ce que le spectateur sait faire | Doc liée |
|---|---|---|---|---|
| 1 | Installer VerseCast sur Windows | 3 min | Installer, ouvrir, relancer la visite | Installation |
| 2 | Afficher un verset à l’écran | 5 min | Chercher, projeter, changer de traduction, écran noir | Rechercher et projeter un verset |
| 3 | Projeter un chant, diapositive par diapositive | 5 min | Ouvrir un chant, envoyer, avancer, sauter au refrain | Utiliser les chants |
| 4 | Préparer tout le service à l’avance | 6 min | Créer un service, ajouter versets, chants, parties, annonces | Préparer un service |
| 5 | Conduire le culte en direct sans stress | 7 min | Studio/Direct, aperçu, envoi, suivant, transitions, déroulé | Conduire le Direct |
| 6 | Les sorties : public, retour scène, horloge | 5 min | Créer une sortie et choisir ce qu’elle montre | Configurer les sorties |
| 7 | Le retour scène et la suite sous le texte | 3 min | Comprendre la suite annoncée, adapter un thème perso | Annoncer la suite sur le retour scène |
| 8 | Projeter sur un écran ou plusieurs | 4 min | Choisir les écrans, identifier, arrêter, reprendre | Projeter sur un écran |
| 9 | Ajouter VerseCast à OBS | 6 min | Source Navigateur transparente, caméra floutée, dock | Guide OBS |
| 10 | Votre téléphone comme télécommande | 4 min | Connecter le compagnon, piloter, mode protégé | Compagnon téléphone |
| 11 | Vérifier avant le culte | 4 min | Lancer la vérification, lire les points, corriger | Vérification avant le culte |

### Saison 2 — Personnaliser et gagner du temps (11 vidéos, ~59 min)

| N° | Titre | Durée | Ce que le spectateur sait faire | Doc liée |
|---|---|---|---|---|
| 12 | Créer un thème à votre image (mode Simple) | 6 min | Modifier police, couleurs, fond, référence, crédits, enregistrer | Design des thèmes |
| 13 | Changer le fond avec une image ou une vidéo | 5 min | Médiathèque, fonds fournis, couche média | Médias et couches média |
| 14 | Le Canevas : composer librement | 7 min | Objets, variables, conditions, calques | Design des thèmes |
| 15 | Dessiner un décor dans Photoshop et l’importer | 7 min | Exporter le gabarit, dessiner, importer, remplacer | Dessiner un décor dans Photoshop |
| 16 | Fondre et mélanger une image dans le fond | 6 min | Fondu des bords, modes de fusion, réglages d’image | Régler une image et la fondre |
| 17 | Flouter un fond sans perdre le texte | 5 min | Gaussien, mouvement, Field, tilt-shift | Flouter une image de fond |
| 18 | Importer vos chants : fichiers, EasyWorship, catalogue | 6 min | Importer, gérer les recueils, éditer, rapport CCLI | Importer des chants |
| 19 | Préparer tout un recueil avec une IA | 5 min | Prompt, modèle JSON, import de la réponse, relecture | Préparer un grand nombre de chants |
| 20 | Le minuteur et le programme du culte | 5 min | Minuteur, étapes, affichage, sorties | Minuteur du culte |
| 21 | Le moniteur pasteur | 3 min | Afficher le moniteur, comprendre ce qu’il montre | Moniteur pasteur |
| 22 | Sauvegarder et transporter un service (.vsct) | 4 min | Exporter, ouvrir ailleurs, sauvegarder les données | FAQ, Base de données |

### Saison 3 — Bonus, à la demande (5 vidéos, ~24 min)

| N° | Titre | Durée | Ce que le spectateur sait faire | Doc liée |
|---|---|---|---|---|
| 23 | NDI : envoyer vos sorties sur le réseau | 4 min | Activer NDI, recevoir dans OBS ou vMix | NDI, Guide OBS |
| 24 | MIDI, OSC et clicker : piloter autrement | 6 min | Clicker, associer un bouton MIDI, adresses OSC | Commandes MIDI, OSC et clicker |
| 25 | Afficher deux langues à l’écran | 4 min | Deuxième traduction, mise en page, chants traduits | Choisir la traduction |
| 26 | Dépannage : les pannes les plus fréquentes | 6 min | Réparer serveur, OBS, NDI, chants, compagnon | Dépannage |
| 27 | Préférences et confort | 4 min | Thème, infobulles, arrière-plan, mode protégé, journal | Préférences |

## 5. Ce qu’il faut préparer une seule fois

### 5.1 Un profil de démonstration

Ne tournez pas avec les données de votre église : un PIN, un nom ou un chant peuvent apparaître à l’écran.

- **Le plus simple** : un second compte Windows « VerseCast Démo » sur le même ordinateur (chaque compte a ses propres réglages et données).
- **Autre solution** : sur un autre ordinateur ou une machine virtuelle dédiée aux vidéos.
- **Pour les développeurs** : lancer le serveur avec un dossier temporaire (`PORT`, `SETTINGS_PATH`, `AGENDAS_PATH`, `SONGS_DB_PATH`, `TIMER_PATH`, `SESSION_PATH`, `ASSETS_PATH`), voir `AGENTS.md`.

### 5.2 Le contenu de démo à créer

- [ ] **2 ou 3 chants du domaine public** (par exemple « À toi la gloire » d’Edmond Budry, « Grand Dieu, nous te bénissons ») et un chant en créole, avec crédits et CCLI si possible.
- [ ] **Un service « Culte du dimanche — démo »** : parties Accueil, Louange, Annonces, Message ; deux versets ; deux chants ; une annonce ; un temps.
- [ ] **Un thème « Démo »** en mode Simple, et un thème en Canevas avec un décor.
- [ ] **Un décor Photoshop** prêt à l’emploi, avec son gabarit exporté (pour les avant/après).
- [ ] **Un fichier de recueil JSON** de démonstration et un modèle texte rempli.
- [ ] **Un PNG de 1920 × 1080** pour montrer le glisser-déposer d’un décor.
- [ ] **Une scène OBS** : image de test comme caméra, source Navigateur VerseCast, dock.
- [ ] **Un second appareil** (téléphone ou tablette) sur le même Wi-Fi pour le compagnon, et si possible un second écran ou un écran virtuel.
- [ ] **Des versets d’exemple** : Jean 3:16 (LSG), Psaumes 23:1-3, et un passage en KWK ou BSA pour la vidéo 25.

### 5.3 Les outils

- **OBS Studio** pour capturer l’écran (déjà installé sur cette machine).
- **Un micro-casque** ou un micro USB pour la voix.
- **Un logiciel de montage** : DaVinci Resolve, CapCut ou Kdenlive.
- **FFmpeg** pour l’encodage final (installé sur cette machine).
- **HyperFrames** (facultatif) pour un habillage d’intro/de fin ou pour la bande-annonce ; gardez l’intro sous 5 s.
- **Photoshop, Photopea, GIMP ou Affinity** pour la vidéo 15 ; Photopea (gratuit, dans le navigateur) suffit pour la démonstration.

### 5.4 La charte visuelle

- Fond sombre `#0B1529`, accent `#F4C464` (voir `DESIGN.md`).
- Logo : `apps/control/public/logo-yellow.svg`.
- Miniatures : même modèle pour toute la série — logo, numéro d’épisode, titre en 3 à 5 mots, capture de l’application.
- Police : Instrument Sans (ou la police par défaut de VerseCast) pour les titres.

## 6. Le détail des épisodes

Chaque fiche donne : la promesse, le déroulé avec des repères de temps, les pièges à signaler et la section du guide à citer en description.

### Saison 1 — Premiers pas

#### 1. Installer VerseCast sur votre ordinateur
**3 min · Cœur · Prérequis : aucun**
**À la fin** : VerseCast est installé et ouvert ; vous savez relancer la visite guidée et ouvrir le guide.
- **0:00** Résultat : un verset projeté. « Voici ce qu’on va obtenir. »
- **0:10** Aller sur `versecast.tech` → **Télécharger pour Windows** → exécuter l’installateur → laisser l’assistant terminer.
- **0:45** Premier lancement : la visite guidée s’ouvre. La passer pour l’instant ; montrer qu’on la relance avec **Aide** (point d’interrogation).
- **1:30** Repères : les cinq espaces (Direct, Préparation, Sorties, Design, Minuteur) en 20 secondes, sans détailler.
- **2:10** `F1` ouvre le guide hors ligne. L’application fonctionne sans Internet après l’installation.
- **2:40** Récapitulatif + « Dans la prochaine vidéo, votre premier verset. »
**Pièges** : ne pas montrer de données réelles ; dire que l’installation se fait depuis le site officiel uniquement.
**Doc** : Installation · Guide utilisateur → Accéder à l’application · Visite guidée.

#### 2. Afficher votre premier verset à l’écran
**5 min · Cœur · Prérequis : 1**
**À la fin** : rechercher un verset, le mettre en aperçu, l’envoyer, changer de traduction et couper l’écran.
- **0:00** Résultat : Jean 3:16 apparaît sur la sortie.
- **0:10** Se repérer dans **Direct** : barre de recherche, Navigateur (Bible), grille au centre, Inspecteur à droite, moniteurs **Aperçu** et **Programme**.
- **0:40** `Ctrl+K` → taper `Jean 3:16` → choisir le résultat. La grille montre les versets du passage.
- **1:20** Cliquer une diapositive : elle passe en **Aperçu** (vert). **Envoyer** ou `Entrée` : elle passe en **Programme** (rouge).
- **2:10** Changer de traduction : **Préférences → Général** ou sélecteur de l’Inspecteur ; montrer le sigle `LSG`.
- **2:50** `B` ou `Échap` : écran noir, puis retour.
- **3:30** `Q` ajoute l’aperçu au déroulé (annonce de la vidéo 4). Mentionner `Maj+clic` pour une plage de versets.
- **4:10** Récapitulatif + prochaine vidéo : un chant.
**Pièges** : ne pas confondre Aperçu (vous seul) et Programme (la salle) ; vérifier qu’une sortie est active.
**Doc** : Rechercher et projeter un verset · Choisir la traduction.

#### 3. Projeter un chant, diapositive par diapositive
**5 min · Cœur · Prérequis : 2**
**À la fin** : trouver un chant, l’envoyer, avancer et sauter à une partie.
- **0:00** Résultat : un chant qui défile à l’écran.
- **0:10** **Navigateur → Chants** : les recueils et **Sans recueil** ; ouvrir un recueil ou chercher dans **Chercher dans tous les chants**.
- **0:50** Ouvrir le chant : la grille montre les diapositives (couplets, refrain).
- **1:30** Cliquer une diapositive → **Envoyer** ; **Suivant**, `N` ou `Espace` avance dans le chant.
- **2:40** Sauts directs : `Maj+R` refrain, `Maj+C` couplet, `Maj+P` pont, etc.
- **3:30** Défilement automatique depuis la grille : minutage LRC ou durée fixe.
- **4:10** Récapitulatif + prochaine vidéo : préparer le service.
**Pièges** : un chant peut être ajouté plusieurs fois au déroulé ; le nombre de lignes par écran peut changer selon la sortie (vidéo 6).
**Doc** : Utiliser les chants.

#### 4. Préparer tout le service à l’avance
**6 min · Cœur · Prérequis : 2, 3**
**À la fin** : créer un service complet et le charger dans le Direct.
- **0:00** Résultat : un service avec parties, versets, chants et une annonce.
- **0:10** `Ctrl+2` → **Nouveau** : **Service vide** ou **Modèle fourni** (`Culte du dimanche`, `Réunion de prière`) ; nom et heure de début.
- **0:50** Ajouter **Partie**, **Temps**, **Annonce**, **Image ou vidéo** : expliquer la différence (une partie n’est jamais projetée, un temps a une durée sans image, une annonce est une carte, un média passe en boucle sans son).
- **1:50** Ajouter des versets et des chants : glisser depuis le navigateur ou la grille, ou `Q`.
- **2:50** Durées et notes ; durée totale et heure de fin estimée ; réordonner (glisser, `Alt+↑`/`Alt+↓`) ; `Suppr`.
- **3:50** Enregistrement automatique, `Ctrl+Z`/`Ctrl+Y` ; **Passer au Direct** charge le service dans le déroulé ; mentionner **Envoyer les durées au Minuteur** (vidéo 20).
- **4:50** Récapitulatif + prochaine vidéo : conduire le direct.
**Pièges** : dans le Direct, le déroulé est une copie du service ; **Reporter dans le service** enregistre les changements.
**Doc** : Préparer un service.

#### 5. Conduire le culte en direct sans stress
**7 min · Cœur · Prérequis : 4**
**À la fin** : gérer aperçu, envoi, suivant, transitions, ciblage des sorties, écran noir, déroulé et historique.
- **0:00** Résultat : un culte en direct.
- **0:10** **Mode d’envoi** : **Studio** prépare dans l’aperçu ; **Direct** envoie au clic.
- **0:50** **Aperçu** (vert), **Programme** (rouge), **Suivant** (ambre) ; **Envoyer** ou `Entrée`.
- **1:40** **Suivant** avance dans le chant à l’antenne, puis dans le déroulé ; le libellé sous le bouton dit ce qui partira.
- **2:30** **Envoyer vers** : **Toutes** ou une sortie ; touches `1` à `9`, `0` pour toutes ; les sorties non visées gardent leur contenu.
- **3:20** Transitions : `C` coupe, `F` fondu ; le thème peut imposer un fondu ou un glissé.
- **4:00** **Déroulé** : charger un service, réordonner, retirer (`Suppr`), remettre en aperçu ; **Historique** dans le Navigateur (50 entrées).
- **5:10** **Écran noir** (`B`, `Échap`, `.`) et **Vider le programme** : expliquer la différence.
- **5:50** Raccourcis utiles : `?` pour l’aide, `Ctrl+K` pour la recherche, `Maj+Entrée` pour ajouter au déroulé, `Q`.
- **6:30** Récapitulatif + prochaine vidéo : les sorties.
**Pièges** : en Studio, cliquer sur une diapositive ne l’envoie pas ; l’écran noir est une bascule indépendante du contenu.
**Doc** : Conduire le Direct · Raccourcis clavier.

#### 6. Les sorties : public, retour scène, horloge
**5 min · Cœur · Prérequis : 5**
**À la fin** : comprendre les rôles et régler ce que chaque sortie montre.
- **0:00** Résultat : trois sorties — Grand écran, Retour scène, Horloge.
- **0:10** `Ctrl+3` → **Sorties** : jusqu’à 12 sorties ; chaque carte a un nom, un thème, une résolution, la transparence et un état actif ou coupé.
- **0:50** Les trois rôles : **Public** (salle, OBS, NDI), **Retour scène** (garde le texte et la suite même en écran noir), **Horloge** (ignore le programme, affiche heure et minuteur).
- **1:50** Contenu par sortie : versets (comme l’opérateur, traduction imposée, ne pas afficher), chants (comme le programme, paroles, les deux, traduction, masqué), lignes par écran, thème propre.
- **3:20** Exemple : une sortie **OBS / Stream** en 1920 × 1080 avec **Fond transparent**, une sortie **Retour scène**, une sortie **Horloge**.
- **4:20** Récapitulatif + prochaine vidéo : le retour scène en détail.
**Pièges** : le découpage des chants suit la sortie la plus fine ; chaque sortie affiche ensuite son propre écran.
**Doc** : Configurer les sorties.

#### 7. Le retour scène et la suite sous le texte
**3 min · Cœur · Prérequis : 6**
**À la fin** : l’équipe sur scène voit la suite sous le texte ; vous savez l’ajouter à un thème personnel.
- **0:00** Résultat : à la scène, le texte en blanc et la suite en gris avec un chevron.
- **0:10** Rôle **Retour scène** : garde le texte et la suite même en écran noir ; **Suivant** annonce ce qui part.
- **0:50** Chant : la diapositive suivante ; fin du chant : le premier élément du déroulé. Verset : le premier élément du déroulé, sinon les versets suivants du chapitre.
- **1:40** Le thème **Retour scène** fourni affiche déjà la suite sous le texte (4 lignes maximum) et l’heure en bas à gauche.
- **2:10** Pour un thème modifié ou copié : **Design → Canevas** → sélectionner **Texte et suite** → **Texte → Suite sous le texte** (activer, couleurs, chevron, taille).
- **2:50** Récapitulatif.
**Pièges** : un thème personnel garde son ancienne disposition ; c’est à vous de l’activer dans Design.
**Doc** : Annoncer la suite sur le retour scène.

#### 8. Projeter sur un écran ou plusieurs
**4 min · Cœur · Prérequis : 6 · Application bureau**
**À la fin** : projeter une sortie sur un ou plusieurs écrans et gérer les écrans pendant le culte.
- **0:00** Résultat : une salle avec trois écrans — grand écran, retour scène, horloge.
- **0:10** Bouton **Projeter sur un écran** : choisir la sortie, cocher un ou plusieurs écrans, valider.
- **1:00** Un écran ne montre qu’une sortie à la fois ; exemple d’une salle à sept écrans (4 grand écran, 2 retour scène, 1 horloge).
- **1:50** **Identifier les écrans** affiche un grand numéro quelques secondes : à faire avant le culte.
- **2:30** Fenêtre **En cours** : arrêter un écran, **Tout arrêter** ; `Échap` sur un écran n’arrête que celui-ci.
- **3:00** Écran débranché : seule sa projection se ferme, elle revient au rebranchement ; **Reprendre la dernière projection**.
- **3:40** Windows : `Win+P` → **Étendre**. Si la carte graphique limite le nombre d’écrans : répartiteur HDMI ou lien de la sortie dans le navigateur d’un autre appareil.
- **4:00** Récapitulatif.
**Pièges** : ne pas être en mode « Dupliquer » sous Windows ; rien n’est projeté d’office au lancement.
**Doc** : Projeter sur un écran.

#### 9. Ajouter VerseCast à OBS (et flouter la caméra)
**6 min · Cœur · Prérequis : 6 · OBS installé**
**À la fin** : une source Navigateur transparente dans OBS, la caméra floutée derrière, et le panneau de commande dans OBS.
- **0:00** Résultat : le texte VerseCast par-dessus la caméra dans OBS.
- **0:10** Préparer la sortie **OBS / Stream** avec **Fond transparent**. Dans OBS : **Outils → Paramètres du serveur WebSocket** → activer, noter le port et le mot de passe.
- **1:00** Dans la sortie : **Ajouter à OBS** → adresse `127.0.0.1`, port `4455`, mot de passe → **Se connecter**.
- **1:50** Scène, nom de la source, **Autres réglages** : taille (Ajuster, Étirer, Taille réelle), images par seconde, verrouiller, OBS sur cet ordinateur ou sur le réseau, adresse de la source → **Créer la source**.
- **3:00** Vérifier l’ordre des sources dans OBS : le texte au-dessus de la caméra. **Flou derrière** n’agit pas sur la caméra : utiliser Composite Blur (ou équivalent) sur la source caméra ; voir le guide OBS.
- **4:00** Panneau de commande dans OBS : **Docks → Docks de navigateur personnalisés** → coller l’adresse `/dock`.
- **4:50** **Image de test** pour vérifier ; mentionner **Fondre un décor dans la caméra** (guide OBS).
- **5:30** Récapitulatif.
**Pièges** : un mode de fusion de VerseCast n’agit pas sur la caméra d’OBS ; la sortie doit être transparente pour laisser voir la caméra.
**Doc** : Guide OBS · Sortie transparente et OBS · Flouter la caméra.

#### 10. Votre téléphone comme télécommande
**4 min · Cœur · Prérequis : 5 · Même Wi-Fi**
**À la fin** : piloter VerseCast depuis un téléphone et activer le mode protégé.
- **0:00** Résultat : téléphone en main, verset envoyé.
- **0:10** **Préférences → Appareils → Compagnon téléphone** : activer ; le PIN à 6 chiffres s’affiche une seule fois (le noter) ; QR code et adresse.
- **0:50** Sur le téléphone : scanner le QR ou ouvrir l’adresse, saisir le PIN. Session de 24 h ; **Nouveau code** remplace l’ancien.
- **1:40** Les onglets : **Antenne** (avant/après, envoyer, écran noir, vider, Direct ou aperçu), **Bible**, **Chants**, **Déroulé**.
- **2:50** **Mode protégé** : **Préférences → Appareils → Mode protégé** — le téléphone peut seulement passer au suivant ou au précédent ; le panneau OBS local garde toutes ses commandes.
- **3:40** Récapitulatif.
**Pièges** : ne pas montrer de vrai PIN ni de vrai QR code ; le compagnon a besoin du même réseau Wi-Fi que le poste de régie.
**Doc** : Compagnon téléphone · Préférences des chants, sécurité et journal.

#### 11. Vérifier avant le culte
**4 min · Cœur · Prérequis : 5, 6, 9**
**À la fin** : lancer la vérification, lire les points et corriger avant le culte.
- **0:00** Résultat : « Tout est prêt » (ou les points à régler).
- **0:10** Bouton **Vérification avant le culte** (bouclier) dans la barre du Direct. Ce qu’elle contrôle : serveur, antenne, sorties, projection, sources NDI, version, déroulé, médias, espace disque, écran noir, minuteur.
- **1:20** Lire le score « X sur Y en ordre » et l’heure du contrôle ; boutons d’action (Sorties, Projeter, NDI) ; **Vérifier encore**.
- **2:00** Exemple : couper une sortie ou retirer un média → point rouge ; corriger → le point redevient vert.
- **2:50** **Journal des actions** : **Préférences → À propos → Journal des actions** — qui a envoyé quoi, depuis quel appareil ; il s’efface à la fermeture.
- **3:30** Récapitulatif : à lancer dix minutes avant le culte.
**Pièges** : un point rouge sur une sortie de retour scène ou une sortie secondaire n’empêche pas la salle de voir, mais il faut le savoir.
**Doc** : Vérification avant le culte.

### Saison 2 — Personnaliser et gagner du temps

#### 12. Créer un thème à votre image (mode Simple)
**6 min · Confort · Prérequis : 6**
**À la fin** : modifier un thème sans le Canevas et l’enregistrer.
- **0:00** Résultat : avant/après.
- **0:10** `Ctrl+4` → **Design** : choisir la sortie, le contenu (**Versets** ou **Chants**) et un thème de la galerie.
- **0:50** Deux façons de modifier : **Simple** ou **Canevas** ; ici, Simple.
- **1:20** Position du texte (haut, centre, bas, bandeau), largeur, marges.
- **2:10** Texte : police, taille, graisse, interligne, espacement, **Réduire si ça dépasse** ; lisibilité : contour, ombre.
- **3:10** Fond : couleur, dégradé, image, flou (mention) ; bandeau derrière le texte.
- **4:00** Référence : couleur, taille, cadre, position ; sigle de traduction ; deuxième langue.
- **4:50** Crédits et CCLI, cadre du texte, transition ; **Enregistrer sous** pour créer un thème, **Enregistrer** pour modifier ; brouillon et aperçu.
- **5:40** Récapitulatif + prochaine vidéo : changer le fond.
**Pièges** : un thème de chant peut suivre les versets ou avoir son propre style ; les modifications non enregistrées restent dans un brouillon.
**Doc** : Design des thèmes.

#### 13. Changer le fond avec une image ou une vidéo
**5 min · Confort · Prérequis : 12**
**À la fin** : mettre une image ou une vidéo derrière le texte, ou remplacer le fond par une couche média.
- **0:00** Résultat : texte sur une photo ou une vidéo.
- **0:10** **Navigateur → Médias** : **Mes médias** et **Chercher en ligne** (Wikimedia, Pexels, Pixabay ; clés pour Pexels et Pixabay ; le média choisi est téléchargé sur le poste).
- **1:00** Les fonds fournis : Aube, Lumière, Nuit, Parchemin, Scintillement, Soie, Vitrail.
- **1:40** **Couche média** : choisir un média → il remplace le fond du thème sans toucher au texte ; cadrage **Remplir** ou **Entier** ; luminosité 100 %, 70 %, 40 % ; **Retirer** rend le fond du thème.
- **2:50** Ciblage : une sortie transparente et le retour scène sont épargnés par défaut ; **Envoyer vers** pour les cibler.
- **3:40** Dans Design : fond image ou vidéo du thème (Simple) ou objet **Image de fond** (Canevas) ; renvoi vers la vidéo 17 pour le flou.
- **4:30** Récapitulatif.
**Pièges** : un média utilisé par un thème, une sortie, un service ou le déroulé ne peut pas être supprimé.
**Doc** : Médias et couches média.

#### 14. Le Canevas : composer librement
**7 min · Confort · Prérequis : 12**
**À la fin** : créer un thème libre avec des objets et des variables.
- **0:00** Résultat : un canevas avec une forme, du texte et des variables.
- **0:10** Passer en **Canevas** : page 1920 × 1080 ; objets listés du fond vers l’avant (calques) ; ajouter **Texte**, **Forme**, **Média** ; déplacer, redimensionner, rotation, aimantation.
- **1:30** Texte : variables `{{texte}}`, `{{reference}}`, `{{texte2}}`, `{{heure}}`… ; casse, couleur, police, alignement, ajustement (taille fixe, réduire, remplir), **Limiter la longueur des lignes**, **Suite sous le texte**.
- **3:00** Forme : remplissage couleur, dégradé, image ou vidéo ; contour, rayon, ombre, opacité, **Flou derrière** ; conditions d’affichage (toujours, contenu, vide, une langue, deux langues, première ou dernière diapositive).
- **4:40** Affichage : visibilité, verrouillage ; ordre des calques ; **Copier le style** ; renommer.
- **5:40** **Enregistrer** / **Enregistrer sous** ; brouillon ; `Ctrl+Z`, `Ctrl+Y`, `Ctrl+S`.
- **6:30** Récapitulatif + prochaine vidéo : le décor Photoshop.
**Pièges** : une variable inconnue disparaît (le public ne voit jamais d’accolades) ; les conditions évitent d’afficher un cadre vide.
**Doc** : Design des thèmes · Canevas.

#### 15. Dessiner un décor dans Photoshop et l’importer
**7 min · Confort · Prérequis : 14**
**À la fin** : exporter le gabarit, dessiner dans Photoshop (ou Photopea, GIMP, Affinity) et importer le décor.
- **0:00** Résultat : un décor vitrail derrière un verset qui change.
- **0:10** Le principe : le décor est une image fixe ; VerseCast garde le texte vivant.
- **0:40** **Canevas → Décor → Exporter le gabarit** : deux PNG 1920 × 1080 — les **zones** (bleu : une langue ; jaune : deux langues ; blanc : cadres communs ; marges et centre) et l’**aperçu** du thème.
- **1:40** Dans Photoshop (ou Photopea, GIMP, Affinity) : ouvrir les zones, dessiner sur un calque en dessous, masquer le gabarit et l’aperçu, exporter en PNG sans changer la taille.
- **3:20** **Décor → Importer un décor** : l’image remplit la page, derrière les textes, verrouillée. Glisser un PNG 1920 × 1080 sur le canevas propose aussi **Poser comme décor**.
- **4:30** Réimporter remplace le décor précédent, sans empiler ; vérifier en changeant de verset ou de chant.
- **5:20** Sortie transparente : le décor n’apparaît qu’avec un texte (réglage dans l’objet **Décor**) ; un mode de fusion Photoshop n’agit pas sur la caméra (voir la vidéo 9 et le guide OBS).
- **6:20** Récapitulatif.
**Pièges** : ne pas déplacer le gabarit dans Photoshop (les zones doivent rester alignées) ; ne pas changer la taille de l’image à l’export.
**Doc** : Dessiner un décor dans Photoshop.

#### 16. Fondre et mélanger une image dans le fond
**6 min · Confort · Prérequis : 14 ou 15**
**À la fin** : fondre les bords, mélanger une image au fond et régler sa luminosité.
- **0:00** Résultat : une texture qui s’efface dans le fond.
- **0:10** Canevas → sélectionner l’image → **Forme → Remplissage** : **Luminosité**, **Contraste**, **Saturation** (100 % = original ; **Image d’origine** annule tout). Sans sélection, les mêmes réglages s’appliquent au fond de la page ; ils existent aussi en mode Simple.
- **1:30** **Fondu des bords** : **Côtés** (chaque bord séparément) ou **Ovale** (le centre reste entier) ; le texte et le contour restent intacts.
- **3:00** **Disposition → Mode de fusion** : douze modes ; **Produit** efface le blanc d’une texture, **Superposition** efface le noir d’une lumière ; l’objet se mélange au fond et aux objets placés dessous.
- **4:30** **Copier le style** reprend ces réglages.
- **5:00** Caméra OBS : un mode de fusion n’agit pas sur la caméra ; voir le guide OBS pour fondre un décor dans la caméra.
- **5:30** Récapitulatif.
**Pièges** : le fichier d’origine n’est jamais modifié ; pour une sortie transparente, la fusion ne concerne que les objets de la page.
**Doc** : Régler une image et la fondre dans le fond · Guide OBS.

#### 17. Flouter un fond sans perdre le texte
**5 min · Confort · Prérequis : 12 ou 13**
**À la fin** : choisir un flou d’image ou de vidéo et le régler.
- **0:00** Résultat : fond flouté, texte net.
- **0:10** Choisir une image ou une vidéo comme fond, puis **Flou de l’image** ; en Canevas, l’objet **Image de fond** → **Forme → Remplissage**.
- **0:50** Les quatre flous : **Gaussien** (force), **Mouvement** (longueur, direction), **Field** (jusqu’à 6 points à glisser sur la vignette, flèches, `0` = net), **Tilt-shift** (force, bande nette, transition, inclinaison).
- **2:50** Le fichier d’origine n’est pas modifié ; le flou est visible sur les écrans, dans OBS et en NDI ; il demande une carte graphique (sinon seul le gaussien reste disponible) ; sur le téléphone compagnon, une vidéo reste nette.
- **3:50** **Flou derrière** pour un objet translucide ou ombré ; **Flou derrière** ne floute pas la caméra d’OBS ; l’**Image de test** isole la sortie.
- **4:30** Récapitulatif.
**Pièges** : ne pas confondre flou de l’image et flou derrière ; expliquer que la caméra se floute dans OBS.
**Doc** : Flouter une image de fond · Guide OBS.

#### 18. Importer vos chants : fichiers, EasyWorship, catalogue
**6 min · Confort · Prérequis : 3**
**À la fin** : importer des chants et gérer les recueils.
- **0:00** Résultat : un recueil importé.
- **0:10** Le bouton **Importer** : `.txt`, `.rtf`, `.lrc`, `.ldsong`, `.docx`, `.pptx`, recueils `.vpc` ou `.json`, bases EasyWorship, catalogue en ligne.
- **0:50** **EasyWorship 6/7** : installation détectée ou choix de `Songs.db` et `SongWords.db` ; VerseCast lit une copie et ne modifie jamais les bases d’origine.
- **1:50** **Catalogue en ligne** : recueils et Bibles ; import de la sélection.
- **2:50** **Recueils** : ouvrir, renommer, ajouter des chants, numéros ; doublons signalés (même titre et mêmes paroles) ; un chant peut être dans plusieurs recueils.
- **4:00** Éditer un chant : sections, ordre de passage, lignes par diapositive, crédits, auteur, copyright, CCLI ; rapport d’utilisation et export CSV.
- **5:00** Récapitulatif + prochaine vidéo : préparer tout un recueil avec une IA.
**Pièges** : vérifier les droits d’utilisation des paroles ; un fichier `.ldsong` d’une version plus récente est refusé.
**Doc** : Importer des chants · FAQ.

#### 19. Préparer tout un recueil avec une IA
**5 min · Confort · Prérequis : 18**
**À la fin** : préparer un recueil avec un assistant IA et l’importer.
- **0:00** Résultat : un recueil complet importé.
- **0:10** **Importer → Préparer des chants** : **Modèle texte** (un chant, `>` pour la traduction) et **Modèle JSON** (plusieurs chants et leur recueil).
- **1:00** **Prompt** : indiquer le nom du recueil, **Copier**, coller dans l’assistant avec les paroles (texte, document, photos) ; écrire « suite » pour les chants suivants.
- **2:00** Coller la réponse dans **Importer le résultat** ; un chant mal formé est écarté avec sa raison, les autres sont importés.
- **3:00** Relire les paroles : une IA peut se tromper ou changer un mot. Vérifier aussi les droits.
- **3:50** **Préférences → Chants** : rangement des paroles collées, lignes par diapositive, majuscules, noms sacrés (Jésus, Bondye…), caractères simples, défilement, licence CCLI.
- **4:40** Récapitulatif.
**Pièges** : si la réponse est coupée, le JSON est refusé : demander moins de chants à la fois.
**Doc** : Préparer un grand nombre de chants · Préférences.

#### 20. Le minuteur et le programme du culte
**5 min · Confort · Prérequis : 5**
**À la fin** : régler le minuteur et son programme, l’afficher dans le coin de l’écran.
- **0:00** Résultat : compte à rebours dans le coin de l’écran, avec le programme.
- **0:10** `Ctrl+5` → **Minuteur** : mode manuel (durée 1, 3, 5, 10, 15, 30 minutes ; **Jusqu’à** ; chronomètre) ; **Démarrer**, **Pause**, **+1 min**, **−1 min**, **Arrêter** ; alertes, clignotement, continuer après zéro, format, polices, taille, alignement, progression, animation.
- **1:40** Onglet **Programme** : étapes (nom et durée), réordonner, supprimer, passage automatique, heure de fin souhaitée, importer ou coller un ordre du culte (`.ldsch` ou fichier VerseCast), exporter.
- **3:00** **Affichage** : **Masqué**, **Plein écran** ou **Coin** ; choisir les sorties qui affichent le minuteur ; un nouvel envoi vers une sortie la libère du minuteur.
- **4:00** Raccourcis : `Espace`, `B`, `N` ; depuis Préparation : **Envoyer les durées au Minuteur**.
- **4:40** Récapitulatif.
**Pièges** : le minuteur n’occupe pas la sortie tant qu’on ne l’y envoie pas ; le mode Coin laisse le texte visible.
**Doc** : Minuteur du culte.

#### 21. Le moniteur pasteur
**3 min · Confort · Prérequis : 6, 8**
**À la fin** : afficher le moniteur pasteur sur un écran ou une tablette.
- **0:00** Résultat : moniteur avec le texte, la suite et le minuteur.
- **0:10** Menu du bureau : **Afficher le moniteur pasteur** ; ou adresse `/monitor?stage=main` ; choisir la sortie suivie.
- **0:50** Ce qu’il montre : texte à l’antenne, état (**À l’antenne**, **Écran noir**, **Rien à l’antenne**), titre et référence ou partie du chant, éléments suivants, minuteur et heure.
- **1:40** Écran noir : le moniteur garde le dernier texte pour l’équipe ; plein écran ; thème clair ou sombre ; les contrôles apparaissent au mouvement.
- **2:20** Récapitulatif.
**Doc** : Moniteur pasteur.

#### 22. Sauvegarder et transporter un service (.vsct)
**4 min · Confort · Prérequis : 4**
**À la fin** : exporter un service, l’ouvrir sur un autre ordinateur et sauvegarder ses données.
- **0:00** Résultat : un service ouvert sur un autre ordinateur.
- **0:10** **Préparation → Enregistrer en fichier `.vsct`** : le service avec ses chants, ses thèmes et ses médias.
- **1:00** Sur l’autre ordinateur : **Ouvrir un fichier** (`.vsct` ou ancien `.json`) ; résumé des chants nouveaux, thèmes, médias et traductions manquantes ; choisir **Copier** ou **Remplacer** ; rien n’est écrit avant validation.
- **2:20** Dans le Direct, le déroulé est une copie du service ; **Reporter dans le service** enregistre les modifications.
- **3:00** Sauvegarde : fermer l’application, copier le dossier de données (**Aide → Dossier de données**) ; ne pas supprimer les bases sans sauvegarde.
- **3:40** Récapitulatif.
**Pièges** : un thème reçu perd son code HTML et CSS personnalisé ; un fichier `.vsct` d’une autre version peut être refusé.
**Doc** : FAQ · Base de données (sauvegarde et restauration).

### Saison 3 — Bonus, à la demande

#### 23. NDI : envoyer vos sorties sur le réseau
**4 min · Avancé · Prérequis : 9 · Application bureau + NDI Tools**
**À la fin** : VerseCast est reçu comme source NDI dans OBS, vMix ou un autre logiciel.
- **0:00** Résultat : VerseCast reçu en NDI dans OBS.
- **0:10** Prérequis : application bureau, module NDI, NDI Tools, même réseau local.
- **0:40** **Préférences → NDI** : **Envoyer les sorties en NDI**, **Démarrer avec VerseCast**, sources et télémétrie, **Relancer**, **Réinitialiser**.
- **1:40** Chaque sortie NDI a son propre processus et un nom unique (`VerseCast-Main`, `VerseCast-LowerThird` par défaut).
- **2:20** Dans OBS : ajouter une source NDI ; dans vMix ou un autre logiciel ; vérifier la réception.
- **3:00** Dépannage : source absente, relancer, pare-feu et réseau ; guide OBS.
- **3:40** Récapitulatif.
**Pièges** : deux sorties ne peuvent pas partager le même nom NDI ; le NDI exige l’application bureau.
**Doc** : NDI · Guide OBS · Dépannage.

#### 24. MIDI, OSC et clicker : piloter autrement
**6 min · Avancé · Prérequis : 5**
**À la fin** : piloter VerseCast avec un clicker, un contrôleur MIDI ou OSC.
- **0:00** Résultat : un bouton physique qui avance.
- **0:10** **Clicker** : `Pg suiv.` / `Pg préc.` fonctionnent sans réglage en Direct.
- **0:40** **MIDI** : **Préférences → Commandes → MIDI** ; activer, choisir l’appareil, **Associer** un bouton (pressez le bouton du contrôleur), actions disponibles ; **Dernier signal reçu** ; **Oublier**.
- **2:20** **OSC** : activer, port (1024 à 65535, `8765` par défaut), adresses `/versecast/...` copiables ; limites de messages par seconde, accepter les appareils du réseau, retour de l’état de l’antenne (port de retour et adresses `/versecast/etat/...`).
- **4:00** Exemple : TouchOSC, QLab ou Stream Deck ; réserver la réception à cet ordinateur si besoin.
- **5:00** Récapitulatif.
**Doc** : Commandes MIDI, OSC et clicker · Préférences → Commandes.

#### 25. Afficher deux langues à l’écran
**4 min · Confort · Prérequis : 2, 12**
**À la fin** : afficher un verset en deux langues et traduire les chants.
- **0:00** Résultat : un verset en français et en créole.
- **0:10** **Préférences → Général** : **Deux langues**, **Seconde traduction**, **Chercher dans toutes les traductions**.
- **0:50** Sélecteur de traduction de l’Inspecteur ; une sortie peut imposer sa traduction.
- **1:30** Thèmes : mode Simple (deuxième langue : taille, couleur) ou Canevas (`{{texte2}}`, condition **deux langues** ; le gabarit montre les zones bleues et jaunes).
- **2:30** Chants : traduction avec `>` dans les paroles ; sortie en **Les deux** ou **Traduction**.
- **3:20** Récapitulatif.
**Doc** : Choisir la traduction · Utiliser les chants.

#### 26. Dépannage : les pannes les plus fréquentes
**6 min · Avancé · Prérequis : toute la saison 1**
**À la fin** : réparer les cinq pannes les plus courantes.
- **0:00** Résultat : on répare en direct.
- **0:10** « Connexion au serveur perdue » ou serveur arrêté : relancer ; l’application bureau relance le serveur d’elle-même.
- **1:20** OBS : source noire ou sans transparence (fond transparent, URL, source Navigateur) ; serveur WebSocket refusé (activer, port, mot de passe).
- **2:30** NDI : indisponible (module, NDI Tools) ; source manquante (relancer, pare-feu).
- **3:30** Chants : import refusé ; EasyWorship non détecté ; le chant n’avance pas comme prévu (lignes par sortie).
- **4:30** Compagnon désactivé ou PIN refusé ; `/dock` inaccessible depuis un autre appareil ; `.vsct` refusé ; sauvegarde des données.
- **5:30** Récapitulatif + renvoi vers `docs/depannage.md`.
**Doc** : Dépannage.

#### 27. Préférences et confort
**4 min · Confort · Prérequis : 1**
**À la fin** : régler la régie à votre goût.
- **0:00** Résultat : une régie configurée.
- **0:10** **Général** : thème **Ordinateur**, palettes, infobulles, démarrage et arrière-plan (ouverture avec Windows, démarrer en arrière-plan, garder en arrière-plan à la fermeture).
- **1:20** **Appareils** : mode protégé, liens moniteur, compagnon, OBS et dock, adresses réseau.
- **2:00** **À propos** : mises à jour, documentation, diagnostic, journal des actions, crédits ; affichage sans carte graphique en cas de scintillement.
- **3:00** **NDI** (démarrage automatique) et **Commandes** (renvoi vers la vidéo 24).
- **3:40** Récapitulatif.
**Doc** : Préférences · Démarrage et arrière-plan.

## 7. Production et diffusion

### 7.1 Tournage

1. **Préparez la démo** avant d’appuyer sur Enregistrer : service chargé, chants prêts, thème choisi, sortie ouverte sur un second écran.
2. **Capturez avec OBS** : 1920 × 1080, 30 i/s, une scène « Régie » et une scène « Sortie » si vous voulez montrer les deux.
3. **Enregistrez la voix à part** après le montage : c’est plus facile à refaire qu’une démonstration.
4. **Montez court** : coupez les temps morts, zoomez sur les boutons, ajoutez des flèches ou des encadrés discrets.
5. **Ajoutez des sous-titres** : ils servent aux spectateurs sans son et améliorent la découverte.
6. **Terminez par une carte** : prochaine vidéo, `versecast.tech`, playlist.

### 7.2 Titres, descriptions, miniatures

- **Titre YouTube** : reprenez le titre de la fiche, avec le mot-clé au début (« Installer VerseCast… », « OBS VerseCast… »).
- **Description** : une phrase de promesse, les chapitres (0:00, 0:10…), le lien vers la section du guide, le lien vers la playlist et `versecast.tech`.
- **Miniature** : même modèle pour toute la série ; numéro d’épisode, titre en 3 à 5 mots, capture réelle de l’application.
- **Chapitres** : un par étape, avec des noms courts.
- **Épinglez** un commentaire avec le lien de la prochaine vidéo.
- **Shorts** : coupez 30 à 60 s dans les meilleurs moments (le décor qui apparaît, le fondu, le téléphone qui envoie) pour renvoyer vers la vidéo complète.

### 7.3 Où diffuser

- **YouTube** : playlist « VerseCast — Tutoriels », dans l’ordre 1 à 27 ; la bande-annonce en tête.
- **Site `versecast.tech`** : ajouter une page ou une section « Tutoriels » avec la playlist et les liens directs.
- **Documentation** : plus tard, une page « Tutoriels vidéo » ou des liens dans les sections du guide (les vidéos restent alors synchronisées avec `docs/guide-utilisateur.md`).
- **Réseaux** : un extrait par semaine sur Facebook et WhatsApp, avec le lien vers la vidéo complète.
- **Créole** : les documents d’installation, OBS et onboarding existent en créole. Après le lancement en français, sous-titrez ou doublez les 5 premières vidéos en créole haïtien, puis les suivantes selon les demandes.

### 7.4 Après la publication

- Lisez les commentaires et notez les questions : elles deviennent des FAQ, des épisodes bonus ou des précisions dans le guide.
- Vérifiez que chaque vidéo est bien dans la playlist, avec la bonne miniature et les chapitres.
- Mettez à jour ce document quand une version change l’interface ou une fonction.

## 8. Suivi de production

Cochez au fur et à mesure.

| N° | Épisode | Script | Tournage | Montage | Publié |
|---|---|---|---|---|---|
| 0 | Bande-annonce (film 45 s) | — | — | ☐ | ☐ |
| 1 | Installer VerseCast | ☐ | ☐ | ☐ | ☐ |
| 2 | Premier verset | ☐ | ☐ | ☐ | ☐ |
| 3 | Projeter un chant | ☐ | ☐ | ☐ | ☐ |
| 4 | Préparer le service | ☐ | ☐ | ☐ | ☐ |
| 5 | Conduire le direct | ☐ | ☐ | ☐ | ☐ |
| 6 | Les sorties | ☐ | ☐ | ☐ | ☐ |
| 7 | Retour scène et suite | ☐ | ☐ | ☐ | ☐ |
| 8 | Projeter sur un ou plusieurs écrans | ☐ | ☐ | ☐ | ☐ |
| 9 | Ajouter VerseCast à OBS | ☐ | ☐ | ☐ | ☐ |
| 10 | Téléphone comme télécommande | ☐ | ☐ | ☐ | ☐ |
| 11 | Vérifier avant le culte | ☐ | ☐ | ☐ | ☐ |
| 12 | Thème en mode Simple | ☐ | ☐ | ☐ | ☐ |
| 13 | Changer le fond | ☐ | ☐ | ☐ | ☐ |
| 14 | Le Canevas | ☐ | ☐ | ☐ | ☐ |
| 15 | Décor Photoshop | ☐ | ☐ | ☐ | ☐ |
| 16 | Fondre et mélanger une image | ☐ | ☐ | ☐ | ☐ |
| 17 | Flouter un fond | ☐ | ☐ | ☐ | ☐ |
| 18 | Importer des chants | ☐ | ☐ | ☐ | ☐ |
| 19 | Recueil avec une IA | ☐ | ☐ | ☐ | ☐ |
| 20 | Minuteur et programme | ☐ | ☐ | ☐ | ☐ |
| 21 | Moniteur pasteur | ☐ | ☐ | ☐ | ☐ |
| 22 | Sauvegarder et transporter un service | ☐ | ☐ | ☐ | ☐ |
| 23 | NDI | ☐ | ☐ | ☐ | ☐ |
| 24 | MIDI, OSC et clicker | ☐ | ☐ | ☐ | ☐ |
| 25 | Deux langues à l’écran | ☐ | ☐ | ☐ | ☐ |
| 26 | Dépannage | ☐ | ☐ | ☐ | ☐ |
| 27 | Préférences et confort | ☐ | ☐ | ☐ | ☐ |

## 9. Modèle de fiche pour un nouvel épisode

```markdown
#### N. Titre
**Durée · Priorité · Prérequis : N**
**À la fin** : phrase qui commence par « vous savez… ».
- **0:00** Résultat final à l’écran.
- **0:10** Prérequis en une phrase.
- **0:30** Étape 1.
- **1:30** Étape 2.
- **…** Récapitulatif + prochaine vidéo.
**Pièges** : ce qui fait rater l’étape.
**Doc** : section(s) du guide.
```
