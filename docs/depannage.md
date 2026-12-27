# Dépannage

Cette page regroupe les problèmes fréquents et les vérifications utiles. Pour les points non tranchés, voir [Questions ouvertes](QUESTIONS.md).

## Démarrage et ports

### Le port 3847, 3848 ou 3849 est occupé

En développement :

```bash
npm run ports:free
```

`predev` exécute déjà cette libération avant `npm run dev`. Si l’application installée est ouverte, le script refuse de démarrer pour ne pas couper ses sorties : fermez **VerseCast NDI**, puis relancez.

Le script de libération utilise des commandes Windows. Sous macOS ou Linux, fermez manuellement le processus qui écoute sur le port si `ports:free` ne le fait pas.

### Le serveur ne démarre pas

- Vérifiez que `data/bible.sqlite` existe ou que `BIBLE_DB_PATH` pointe vers une base valide.
- Lancez `npm run db:import` si la base est absente.
- Vérifiez `curl http://localhost:3847/api/health`.
- En mode bureau empaqueté, consultez `server.log` dans le dossier utilisateur ; le menu **Aide → Dossier de données** ouvre ce dossier.
- Si le serveur s’arrête seul, le watchdog essaie de le relancer jusqu’à trois fois (délais 1 s, 2 s, 4 s) avant d’afficher une erreur.

### L’interface affiche « Connexion au serveur perdue »

- Vérifiez que le serveur est lancé sur le port `3847`.
- Vérifiez que le WebSocket `/ws` n’est pas bloqué par un pare-feu ou un proxy.
- Rechargez la page ; le renderer tente une reconnexion automatique toutes les 1,5 s.
- En développement, vérifiez que `VERSE_CAST_MULTI_DEV=1` est bien défini par `npm run dev`.

### `npm run dev:all` échoue au démarrage du bureau

`predev:all` ne compile pas `apps/desktop`, contrairement à `predev:desktop`. Utilisez :

```bash
npm run dev:desktop
```

ou compilez d’abord :

```bash
npm run build -w @verse-cast/desktop
```

## Bible et recherche

### Aucun résultat de recherche

- Vérifiez que `data/bible.sqlite` existe et que `GET /api/translations` renvoie des traductions.
- Vérifiez la traduction sélectionnée dans **Préférences → Général**.
- Pour chercher dans toutes les traductions, activez **Chercher dans toutes les traductions**.
- Relancez `npm run db:import` si la base est absente ou incomplète.
- En application bureau empaquetée, une base absente provoque une erreur au démarrage ; réinstallez l’application si nécessaire.

### Une référence créole n’est pas reconnue

Les noms et abréviations français, anglais et créole sont acceptés par `packages/shared/src/reference-parser.ts`. Essayez une autre abréviation ou le nom complet. La checklist [REFS-KWK-QA.md](REFS-KWK-QA.md) permet de tester vingt références.

### Une traduction importée n’apparaît pas

- Vérifiez que le fichier est un `.vpc` ou `.json` lisible.
- Vérifiez `GET /api/bibles/imported` ou la liste des traductions dans l’application.
- Une traduction déjà présente dans la base livrée est signalée comme existante.
- La base importée est `bibles-imported.sqlite` à côté de `settings.json`.

## Chants et imports

### Un import de chant est refusé

- Vérifiez l’extension : `.txt`, `.rtf`, `.lrc`, `.ldsong`, `.docx`, `.pptx`, `.vpc`, `.json` ou bases EasyWorship `.db`.
- Un chant sans titre ou sans paroles est refusé.
- « JSON incomplet ou mal formé » : la réponse de l’IA a sans doute été coupée. Demandez-lui moins de chants à la fois.
- Un fichier `.ldsong` d’une version plus récente est refusé.
- Un PowerPoint protégé ou au format `.ppt` doit être enregistré en `.pptx`.
- Un chant déjà présent avec le même titre et les mêmes paroles est signalé comme doublon.

### EasyWorship n’est pas détecté

- EasyWorship 6 ou 7 doit être installé sur le poste, ou vous pouvez choisir manuellement `Songs.db` et `SongWords.db`.
- Fermez EasyWorship avant l’import.
- L’import lit toujours une copie ; les bases d’origine ne sont pas modifiées.
- La détection cherche dans les dossiers Documents de l’utilisateur et dans `C:\Users\Public\Documents\Softouch`.

### Le chant n’avance pas comme prévu

- Le découpage dépend du nombre de lignes par écran de chaque sortie. Vérifiez **Sorties → Lignes par écran**.
- `Suivant` avance dans le chant à l’antenne, puis dans le déroulé. Pour passer directement à l’élément suivant du déroulé, utilisez **Suivant du déroulé** dans la palette `Ctrl+K`.
- Un chant modifié ou supprimé ne change pas la diapositive déjà à l’antenne ; seul le contenu figé au moment de l’envoi est affiché.

## OBS

### La source Navigateur est noire ou sans transparence

- Utilisez l’URL de la sortie transparente fournie dans **Préférences → Appareils** ou **Sorties → Copier le lien pour OBS**.
- En développement, l’URL du renderer est `http://localhost:3849/output/?stage=stream&transparent=1` ; en production unifiée, `http://localhost:3847/output/?stage=stream&transparent=1`.
- Vérifiez que la sortie est **Active** et qu’elle reçoit bien le contenu.
- Pour un thème opaque, utilisez le thème **Chromakey OBS** avec un filtre Chroma Key `#00FF00`.

### Le serveur WebSocket OBS refuse la connexion

- Dans OBS : **Outils → Paramètres du serveur WebSocket** ; activez le serveur et vérifiez le port (`4455` par défaut) et le mot de passe.
- Renseignez les mêmes valeurs dans le dialogue **Ajouter à OBS**.
- Le message « Mot de passe OBS incorrect » indique un mot de passe différent ; le message « Connexion à OBS impossible » indique un serveur WebSocket inactif ou une adresse inaccessible.

### La fenêtre de sortie ne s’ouvre pas toute seule

Par défaut, l’application bureau ouvre la fenêtre **Contrôle**. Les sorties sont préparées en arrière-plan et accessibles par URL, par **Sorties → Ouvrir la sortie**, ou via `VERSE_CAST_OPEN_OUTPUT=1` / `VERSE_CAST_OUTPUT_ONLY=1`. Voir [Installation](installation.md).

## NDI

### Le NDI n’est pas disponible

- L’envoi NDI nécessite l’application bureau, pas seulement le navigateur.
- Vérifiez que le module NDI est installé et que le runtime NDI / NDI Tools est présent. Le message d’erreur peut demander d’installer NDI Tools depuis `ndi.video/tools`.
- Vérifiez `NDI_ENABLED` : la valeur `0` désactive complètement l’envoi.
- Dans **Préférences → NDI**, activez **Envoyer les sorties en NDI**.
- Vérifiez que la sortie concernée a son NDI activé dans **Sorties**.
- Deux sorties ne peuvent pas partager le même nom NDI.

### Une source NDI manque ou s’arrête

- Cliquez **Relancer** puis rafraîchissez les sources dans OBS.
- Utilisez **Réinitialiser** si la relance ne suffit pas.
- Chaque sortie NDI tourne dans son propre processus ; `NdiHostProcess` la relance automatiquement avec un délai progressif.
- Vérifiez le pare-feu et que le poste est sur le même réseau.
- Consultez la télémétrie (images par seconde, images perdues, durée d’une image) dans **Préférences → NDI**.

## Compagnon et dock

### Le compagnon est désactivé ou le PIN est refusé

- Activez **Compagnon téléphone** dans **Préférences → Appareils**.
- Un PIN n’est affiché qu’à sa création ou après **Nouveau code**. S’il est perdu, générez-en un nouveau.
- Le téléphone doit être sur le même Wi-Fi que le poste de régie.
- Une session expire après 24 heures ; reconnectez-vous avec le PIN.

### `/dock` ne s’ouvre pas depuis un autre appareil

Le panneau `/dock` est réservé aux requêtes locales (`127.0.0.1` / `::1`). Il est prévu pour un dock de navigateur dans OBS sur l’ordinateur de la régie. Depuis un autre appareil, utilisez `/companion` avec le PIN.

## Médias et services

### Un média ne s’affiche pas ou est refusé

- Formats acceptés : images PNG, JPEG, WebP, GIF, SVG ; vidéos MP4 et WebM.
- Taille maximale : 300 Mo pour un import de fichier média ; 5 Mo pour un envoi base64 d’image.
- Le contenu réel du fichier décide du format, pas son extension.
- Un média utilisé par un thème, une sortie, un service ou le déroulé ne peut pas être supprimé.
- La **Vérification avant le culte** signale les médias manquants.

### Un fichier `.vsct` est refusé

- Le fichier doit être une archive ZIP contenant `service.json` ou un ancien agenda `.json`.
- Un fichier plus récent que la version prise en charge est refusé ; mettez l’application à jour.
- Un fichier incomplet ou abîmé est refusé avant toute écriture.
- Les médias et thèmes sont fusionnés selon le résumé affiché ; choisissez **Copier** ou **Remplacer**.

## Minuteur

- Un minuteur sans fin est oublié après 6 heures au redémarrage.
- Si une action est refusée, vérifiez l’heure ou l’étape choisie ; le serveur renvoie un message explicite.
- Le minuteur n’apparaît que sur les sorties choisies dans **Affichage** et `stageIds`. En plein écran, il laisse la place au texte ; l’écran noir le cache.
- Un nouvel envoi vers une sortie la retire de `onAir`.
- Le programme du minuteur peut être importé depuis un fichier VerseCast ou un `.ldsch` ; une étape sans durée reçoit 10 minutes.

## Données et sauvegarde

### Où sont mes données ?

En développement : dans `data/`. En application bureau : dans le dossier utilisateur, accessible par **Aide → Dossier de données**. Voir [Base de données](base-de-donnees.md).

### Comment sauvegarder ?

Fermez l’application, puis copiez les fichiers et dossiers listés dans [Base de données](base-de-donnees.md). Ne supprimez pas les bases de chants ou les services pour résoudre un problème sans sauvegarde préalable.
