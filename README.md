# VerseCast NDI

Plateforme locale de régie et de projection pour les cultes et services d’église : versets bibliques, chants, services, annonces, médias, thèmes, minuteur, moniteur pasteur, OBS et NDI.

**Version publiée de l’application bureau :** voir `apps/desktop/package.json` et [RELEASE_NOTES.md](RELEASE_NOTES.md).

**Éditeur :** Jean Kemy Morose — conception, développement et maintenance.

**Licence :** [GNU GPL version 3](LICENSE), avec une [exception pour la bibliothèque NDI](LICENSE-NDI-EXCEPTION).

## Ce que fait VerseCast NDI

- Recherche de versets par référence ou plein texte, navigation livre / chapitre / verset, mode bilingue.
- Traductions intégrées **KJV**, **LSG**, **KWK** et **BSA**, avec possibilité d’importer d’autres Bibles.
- Bibliothèque de chants, recueils, import de chants, minutage LRC et suivi d’utilisation.
- Préparation de services avec parties, temps, versets, chants, annonces et médias.
- Régie en direct avec aperçu, déroulé, historique, envois ciblés, écran noir et transitions.
- Plusieurs sorties configurables (jusqu’à 6) : écran public, sortie OBS/Stream transparente, retour scène et horloge.
- Thèmes visuels classiques ou en canevas libre 1920 × 1080.
- Minuteur de culte, moniteur pasteur, compagnon téléphone et panneau local pour OBS.
- Fonctionnement hors ligne pendant le culte après installation des données et des médias.
- Application bureau Windows, macOS et Linux avec installateur et mises à jour.

## Démarrage rapide développeur

Prérequis : Node.js 22 recommandé (version utilisée en CI), npm 10 ou plus récent, accès Internet pour le premier `db:import`. La version minimale exacte n’est pas verrouillée par un champ `engines` ; voir [docs/installation.md](docs/installation.md).

```bash
git clone https://github.com/inspctionGF/verse-cast.git
cd verse-cast
npm install
npm run build -w @verse-cast/shared
npm run db:import
npm run dev
```

Avec npm 12 et une configuration qui bloque les dépendances Git, `npm install` peut échouer avec `EALLOWGIT` à cause de `@electron/node-gyp` (dépendance de `electron-builder`). Dans ce cas, utilisez `npm install --allow-git=all`.

URLs de développement :

| Service | URL |
|---|---|
| Contrôle | http://localhost:3848 |
| Sortie | http://localhost:3849/output/ |
| Moniteur | http://localhost:3848/monitor |
| API | http://localhost:3847 |

`npm run db:import` télécharge les traductions depuis l’API helloao et construit `data/bible.sqlite`. Cette étape nécessite Internet la première fois ; ensuite, la projection fonctionne sans connexion.

Tout-en-un avec fenêtre bureau :

```bash
npm run dev:desktop
```

`npm run dev:all` existe aussi, mais `predev:all` ne compile pas `apps/desktop` ; préférez `dev:desktop` ou compilez d’abord le bureau.

## Production

```bash
npm run build
npm start
```

Toutes les interfaces sont alors servies sur le port `3847` : `/`, `/output/`, `/monitor`, `/companion`, `/dock`, `/designer` et `/minuteur`.

Installateur local :

```bash
npm run dist:desktop
```

Le fichier généré se trouve dans `apps/desktop/release/`. La publication GitHub nécessite `GH_TOKEN` :

```bash
npm run dist:desktop:publish
```

## Documentation

La documentation complète est dans [`docs/`](docs/). Elle est également publiée comme site statique généré à partir des mêmes fichiers Markdown et servi par l’application sous `/docs/` (bouton **Documentation** ou `F1` dans la régie, menu **Aide → Documentation VerseCast** dans le bureau) :

```bash
npm run docs:dev
npm run docs:build
npm run docs:preview
```

En développement, le site est accessible sur `http://localhost:3848/docs/` ; en production unifiée et en application bureau, sur `http://localhost:3847/docs/`.

Pages principales :

- [Installation](docs/installation.md)
- [Configuration](docs/configuration.md)
- [Guide utilisateur](docs/guide-utilisateur.md)
- [Architecture](docs/architecture.md)
- [Base de données](docs/base-de-donnees.md)
- [API](docs/api.md)
- [Déploiement](docs/deploiement.md)
- [Dépannage](docs/depannage.md)
- [FAQ](docs/faq.md)
- [Glossaire](docs/glossaire.md)
- [Contribuer](CONTRIBUTING.md)
- [Changements](CHANGELOG.md)
- [Sécurité](SECURITY.md)
- [Questions ouvertes](docs/QUESTIONS.md)
- [Constats](docs/CONSTATS.md)

Documents historiques et annexes :

- [Installation en créole haïtien](docs/INSTALLATION.ht.md)
- [Guide OBS en créole haïtien](docs/OBS.ht.md)
- [Script d’onboarding en créole haïtien](docs/ONBOARDING-SCRIPT.ht.md)
- [Guide OBS en français](docs/OBS.fr.md)
- [Checklist pilote](docs/CHECKLIST-PILOTE.fr.md)
- [Validation KWK](docs/REFS-KWK-QA.md)
- [Notes produit pour la landing page](docs/LANDING-PAGE.fr.md)
- [Notes pour le site vitrine](docs/SITE-WEB.fr.md)

## Structure du dépôt

```text
verse-cast/
├── apps/
│   ├── control/        # Panneau opérateur, Design, Minuteur, compagnon, dock
│   ├── renderer/       # Sortie 1920 × 1080
│   └── desktop/        # Electron, NDI, mises à jour, fichiers .vsct
├── packages/
│   ├── server/         # API Fastify, WebSocket, stockage et régie
│   ├── shared/         # Types et logique partagée
│   └── bible-data/     # Import de la base biblique initiale
├── docs/               # Documentation Markdown et site VitePress
├── scripts/            # Ports, packaging, catalogue, icônes, benchmark
└── data/               # Données locales générées ou importées (ignoré par Git)
```

## Tests et vérifications

```bash
npm test
npm run build -w @verse-cast/shared
npx tsc --noEmit -p packages/server
npx tsc --noEmit -p apps/control
npx tsc --noEmit -p apps/renderer
npx tsc --noEmit -p apps/desktop
npx vite build
```

Le détail des conventions et des vérifications se trouve dans [CONTRIBUTING.md](CONTRIBUTING.md) et [AGENTS.md](AGENTS.md).

## Support et licence

- Dépôt : [github.com/inspctionGF/verse-cast](https://github.com/inspctionGF/verse-cast)
- Problèmes : [Issues GitHub](https://github.com/inspctionGF/verse-cast/issues)
- Sécurité : voir [SECURITY.md](SECURITY.md)
- Licence : GNU GPL version 3, avec une exception pour la bibliothèque NDI. Voir [LICENSE](LICENSE), [LICENSE-NDI-EXCEPTION](LICENSE-NDI-EXCEPTION) et [NOTICE](NOTICE).
- Vous pouvez utiliser, partager et modifier VerseCast. Si vous distribuez une version modifiée, publiez son code sous la même licence.
- Les versions jusqu’à la 1.3.1 ont été publiées sous MIT ou Apache 2.0 et le restent.

NDI® is a registered trademark of Vizrt NDI AB. Plus d’informations sur [ndi.video](https://ndi.video/).

Copyright © 2026 Jean Kemy Morose.
