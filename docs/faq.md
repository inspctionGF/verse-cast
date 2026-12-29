# FAQ

## L’application fonctionne-t-elle sans Internet ?

Oui, pendant le culte, une fois l’application installée et les données présentes. `npm run db:import` et `npm install` nécessitent Internet lors de la première installation ; les médias importés sont copiés localement. La recherche en ligne de médias, le catalogue et les mises à jour nécessitent une connexion.

## Quelles traductions bibliques sont incluses ?

La base livrée contient **KJV** (anglais), **LSG** (français), **KWK** (créole haïtien) et **BSA** (créole haïtien). D’autres traductions peuvent être importées depuis le catalogue ou un fichier `.vpc`/`.json` ; elles sont stockées dans `bibles-imported.sqlite`.

## Peut-on projeter deux langues en même temps ?

Oui. Activez **Deux langues** dans **Préférences → Général** et choisissez la **Seconde traduction**. Chaque sortie peut aussi imposer sa propre traduction ou masquer les versets.

## Combien de sorties peut-on configurer ?

Jusqu’à **12 sorties**, et chacune peut occuper plusieurs écrans. Les rôles disponibles sont **Public**, **Retour scène** et **Horloge**. Le rôle n’est pas un rôle utilisateur : c’est le comportement d’une sortie.

## Quelle est la taille du déroulé et de l’historique ?

Le déroulé accepte jusqu’à **200 éléments**. L’historique conserve **50 entrées**. Un service peut contenir jusqu’à 500 éléments ; un chant peut être répété, un verset en double est refusé sauf demande explicite.

## Comment fonctionne « Suivant » ?

`Suivant`, `N`, `Espace` et le bouton **Suivant** avancent d’abord dans les diapositives du chant à l’antenne, puis dans le déroulé à la fin du chant. Pour aller directement à l’élément suivant du déroulé, utilisez **Suivant du déroulé** dans la palette `Ctrl+K`.

## Pourquoi les paroles d’un chant changent-elles de diapositive selon la sortie ?

Chaque sortie peut imposer un nombre de lignes par écran. Le chant avance au pas le plus fin de toutes les sorties en service et chaque sortie affiche son propre écran. Un nombre imposé se remplit dans l’ordre (par exemple 10 lignes à 6 donnent 6 puis 4) ; **Comme le chant** équilibre.

## Quels formats de chants peut-on importer ?

Texte `.txt`, RTF `.rtf`, LRC `.lrc`, `.ldsong`, Word `.docx`, PowerPoint `.pptx`, recueils `.vpc`/`.json` et bases EasyWorship 6/7. Les fichiers PowerPoint doivent être en `.pptx` (pas `.ppt`). Un chant sans titre ou sans paroles est refusé.

## Comment importer des chants depuis EasyWorship ?

L’application peut détecter une installation EasyWorship 6/7 sur le poste ou importer `Songs.db` et `SongWords.db` choisis manuellement. Elle lit toujours une copie et ne modifie jamais les bases d’origine. Voir [Guide utilisateur](guide-utilisateur.md#importer-des-chants).

## Qu’est-ce qu’un fichier `.vsct` ?

C’est le fichier de service VerseCast : une archive ZIP contenant `service.json` et les médias utilisés. Il emporte l’agenda, les chants cités, les thèmes personnalisés des sorties et les médias. À l’ouverture, un résumé est affiché avant de choisir **Copier** ou **Remplacer**. Les thèmes reçus perdent `customHtml` et `customCss`.

## Comment ouvrir un service sur un autre ordinateur ?

Exportez-le en `.vsct` depuis l’espace **Préparation**, puis ouvrez le fichier sur l’autre poste via **Navigateur → Services → Ouvrir un fichier**. Les chants et médias sont embarqués ; les traductions absentes sont signalées dans le résumé.

## Où sont enregistrées les données ?

En développement dans `data/` ; en application bureau dans le dossier utilisateur, accessible par **Aide → Dossier de données**. Voir [Base de données](base-de-donnees.md).

## Comment sauvegarder ou restaurer ?

Fermez l’application et copiez les fichiers de données (réglages, chants, services, médias, minuteur, session, traductions importées). Voir [Base de données](base-de-donnees.md#sauvegarde-et-restauration).

## Y a-t-il des comptes utilisateur ou des mots de passe ?

Il n’existe pas de compte utilisateur ni de rôle applicatif. Le **compagnon téléphone** utilise un PIN optionnel et une session de 24 heures ; le panneau `/dock` est réservé aux requêtes locales. L’application est prévue pour un réseau local de confiance ; ne l’exposez pas directement sur Internet.

## Plusieurs téléphones peuvent-ils utiliser le compagnon ?

Le compagnon gère plusieurs sessions actives ; le statut affiche leur nombre. Chaque session expire après 24 heures. Un nouveau code PIN remplace l’ancien.

## Le compagnon est-il disponible sans Internet ?

Oui, si le téléphone et le poste de régie sont sur le même réseau local Wi-Fi. Le compagnon n’a pas besoin d’Internet.

## OBS et NDI sont-ils obligatoires ?

Non. La sortie peut être affichée dans un navigateur, une fenêtre de sortie ou un écran de projection. OBS et NDI sont des options d’intégration. NDI nécessite l’application bureau et le module/runtime NDI.

## Comment utiliser OBS avec VerseCast ?

Utilisez une source Navigateur avec l’URL de la sortie transparente, ou créez la source depuis le dialogue **Ajouter à OBS** via le serveur WebSocket d’OBS. Le guide détaillé est dans [OBS.fr.md](OBS.fr.md).

## Comment fonctionne le minuteur ?

Il propose un mode manuel (**Durée**, **Jusqu’à**, **Chronomètre**) et un **Programme** d’étapes. Il peut s’afficher en plein écran ou en coin, alerter à des seuils, clignoter, continuer après zéro et occuper des sorties (`onAir`). Voir [Guide utilisateur](guide-utilisateur.md#minuteur-du-culte).

## Le minuteur a disparu après redémarrage

Un minuteur sans fin est oublié après 6 heures ; un minuteur en cours est conservé dans `timer.json`. Vérifiez que vous avez lancé le serveur avec le bon `TIMER_PATH`.

## Quelle est la licence ?

VerseCast NDI est un logiciel libre, distribué sous **GNU GPL version 3**, avec une exception qui permet de le livrer avec la bibliothèque NDI. Voir `LICENSE`, `LICENSE-NDI-EXCEPTION` et `NOTICE`.

- Vous pouvez l’utiliser, le copier et le partager librement, y compris dans plusieurs églises.
- Vous pouvez le modifier. Si vous distribuez votre version, vous devez publier son code sous la même licence.
- Il est fourni sans garantie.

Les versions jusqu’à la 1.3.1 restent sous MIT ou Apache 2.0. Vos chants, thèmes et services vous appartiennent : la licence ne les concerne pas. Pour proposer du code, voir [Contribuer](https://github.com/inspctionGF/verse-cast/blob/main/CONTRIBUTING.md).

## Comment ouvrir la documentation depuis l’application ?

Utilisez le bouton **Documentation** (icône livre) de la barre d’outils, la touche `F1`, **Préférences → À propos → Aide → Documentation**, ou le menu **Aide → Documentation VerseCast** dans l’application bureau. Le site est servi localement sous `/docs/` et fonctionne hors ligne. Le menu **Aide → Guide OBS** ouvre directement le guide OBS.

## Comment contribuer ou signaler un problème ?

Lisez [Contribuer](https://github.com/inspctionGF/verse-cast/blob/main/CONTRIBUTING.md). Pour un problème de sécurité, suivez [SECURITY.md](https://github.com/inspctionGF/verse-cast/blob/main/SECURITY.md) et n’ouvrez pas d’issue publique détaillée.

## Pourquoi `npm run dev:all` ne démarre-t-il pas ?

`predev:all` ne compile pas `apps/desktop`. Utilisez `npm run dev:desktop` ou compilez d’abord `npm run build -w @verse-cast/desktop`. Voir [Dépannage](depannage.md).

## La documentation existe-t-elle en créole ?

Oui : [Installation en créole](INSTALLATION.ht.md), [Guide OBS en créole](OBS.ht.md) et [Script d’onboarding en créole](ONBOARDING-SCRIPT.ht.md). Ces pages sont conservées dans leur langue. La documentation principale est en français.
