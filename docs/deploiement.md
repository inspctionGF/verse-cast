# Déploiement

Cette page couvre le développement local, le serveur unifié, l’application bureau, la publication GitHub, le catalogue et le site de documentation.

## Choisir un mode

| Mode | Usage | Commande | Interfaces |
|---|---|---|---|
| Développement | Travail sur le code, hot reload | `npm run dev` | Ports 3847, 3848, 3849 |
| Serveur unifié | Poste de régie ou petit serveur local | `npm run build && npm start` | Tout sur `3847` |
| Application bureau | Poste Windows/macOS/Linux avec fenêtres et NDI | `npm run dev:desktop` ou installateur | Tout sur `3847` + fenêtres Electron |
| Site de documentation | Consultation hors ligne ou hébergement statique | `npm run docs:build` | `docs/.vitepress/dist/` |

## Développement

```bash
npm install
npm run db:import
npm run dev
```

`npm run dev` libère les ports 3847 à 3849 et refuse de démarrer si l’application installée est ouverte. Voir [Installation](installation.md) et [Configuration](configuration.md).

## Serveur unifié

```bash
npm install
npm run db:import
npm run build
npm start
```

Le serveur écoute par défaut sur `0.0.0.0:3847`. Il sert :

- le contrôle à `/` ;
- la sortie à `/output/` ;
- le moniteur à `/monitor` ;
- le compagnon à `/companion` ;
- le dock OBS à `/dock` ;
- le Design à `/designer` ;
- le minuteur à `/minuteur` ;
- les médias à `/uploads/` et `/fonds/` ;
- l’API à `/api/...` et le WebSocket à `/ws`.

Pour un déploiement sur un poste dédié, prévoyez :

- un dossier persistant pour les données (`SETTINGS_PATH`, `AGENDAS_PATH`, `SONGS_DB_PATH`, `ASSETS_PATH`, `SESSION_PATH`, `TIMER_PATH`, `PROPOSALS_PATH`, `BIBLE_EXTRA_DB_PATH`) ;
- `data/bible.sqlite` ou `BIBLE_DB_PATH` pointant vers la base livrée ;
- un accès réseau limité au réseau local de l’église ;
- une sauvegarde des données utilisateur (voir [Base de données](base-de-donnees.md)).

Le dépôt ne fournit pas de configuration TLS ni de reverse proxy. Pour une exposition au-delà du réseau local, prévoyez une protection adaptée (reverse proxy HTTPS, pare-feu, accès restreint) et validez le besoin. Ce point est **à confirmer** pour une procédure officielle.

## Application bureau et installateur

### Build local

```bash
npm run build
npm run start -w @verse-cast/desktop
```

### Installateur

```bash
npm run dist:desktop
```

Le script `scripts/dist-desktop.mjs` :

1. génère les icônes (`scripts/generate-app-icons.mjs`) ;
2. lance `npm run build` ;
3. importe la base biblique si `data/bible.sqlite` est absente ou inférieure à 1 Mo ;
4. force le journal rollback de la base ;
5. lance `electron-builder` dans `apps/desktop`.

Les artefacts sont écrits dans `apps/desktop/release/`. Les cibles configurées dans `apps/desktop/package.json` sont :

- Windows : NSIS, `VerseCast-NDI-<version>-Setup.exe` ;
- macOS : DMG arm64 et x64 ;
- Linux : AppImage et deb, exécutable `versecast-ndi`.

Le paquet bureau inclut le serveur compilé, le contrôle, le renderer, `@verse-cast/shared`, les dépendances de production du serveur et `@stagetimerio/grandiose`. `scripts/prepare-desktop-pack.mjs` ne conserve que les binaires `better-sqlite3` du système courant.

### Publication GitHub

```bash
npm run dist:desktop:publish
```

`GH_TOKEN` est obligatoire pour publier. Le dépôt cible `inspctionGF/verse-cast` avec une release de type brouillon (`releaseType: "draft"`). Le workflow `.github/workflows/release-desktop.yml` :

- se déclenche manuellement ou sur un tag `v*` ;
- construit sur Windows 2022, macOS 15 (arm64), macOS 15 Intel et Ubuntu ;
- utilise Node.js 24 ;
- sans publication, construit et téléverse les installateurs en artefacts ; sur un tag, exécute `npm ci` puis `npm run dist:desktop:publish` avec `secrets.GITHUB_TOKEN` ;
- désactive la découverte automatique de certificat macOS (`CSC_IDENTITY_AUTO_DISCOVERY=false`).

**Avant de taguer**, vérifiez que la version de `apps/desktop/package.json`, `RELEASE_NOTES.md` et le tag correspondent. Le dépôt présente actuellement un écart entre `1.0.0` dans plusieurs paquets et `1.5.0` pour le bureau ; voir [Constats](CONSTATS.md).

Le script `scripts/gen-latest-yml.mjs` existe pour produire un fichier `latest.yml` à partir d’un installateur Windows et de `RELEASE_NOTES.md`, mais il n’est appelé par aucun script npm ni workflow. Son usage est **à confirmer**.

## Catalogue en ligne

Le catalogue est un dossier statique :

```text
catalogue/
├── index.json
├── recueils/*.vpc
└── bibles/*.vpc|*.json
```

Construction :

```bash
npm run build -w @verse-cast/server
node scripts/build-catalog.mjs <dossier-recueils> <dossier-bibles> [dossier-sortie]
```

Le script lit les fichiers `.vpc` et `.json`, produit `index.json`, copie les fichiers et crée une archive ZIP. Il attend deux dossiers en argument ; `npm run catalog:build` seul ne les fournit pas. Utilisez la forme avec arguments ou `npm run catalog:build -- <recueils> <bibles> [sortie]`.

Le serveur lit par défaut `https://versecast.tech/catalogue/` ; modifiez `CATALOG_URL` pour une autre adresse. Le script indique de copier le contenu du dossier dans `public/catalogue/` du site `versecast.tech`, puis de redéployer ce site. Le dépôt ne contient pas ce site vitrine.

## Site de documentation

Le site est généré par VitePress à partir des fichiers Markdown de `docs/` avec la base `/docs/` :

```bash
npm run docs:dev
npm run docs:build
npm run docs:preview
```

`npm run docs:build` écrit le site statique dans `docs/.vitepress/dist/`. Le serveur le sert automatiquement sous `/docs/` lorsqu’il existe ; `npm run build` et les scripts `predev` le construisent avant le lancement. En application bureau empaquetée, le dossier est copié dans `resources/docs/` et le serveur le sert avec `DOCS_DIST`.

Le dossier `docs/` reste la seule source de contenu. Les documents racine `CONTRIBUTING.md`, `CHANGELOG.md` et `SECURITY.md` sont liés depuis le site vers GitHub ; ils ne sont pas dupliqués.

Le site peut être publié sur n’importe quel hébergement statique (GitHub Pages, Netlify, serveur web classique). Pour un hébergement à la racine d’un domaine, adaptez `base` dans `docs/.vitepress/config.mts` (actuellement `/docs/`). L’adresse officielle et le workflow de publication ne sont pas définis dans le dépôt : **à confirmer**.

## Mises à jour de l’application bureau

L’application utilise `electron-updater` avec :

- `autoDownload = false` : rien n’est téléchargé sans accord ;
- `autoInstallOnAppQuit = true` ;
- les mises à jour automatiques ne sont disponibles que dans l’installateur empaqueté.

Les releases sont publiées sur GitHub. Le journal du serveur intégré est écrit dans le dossier utilisateur sous `server.log` ; le menu **Aide → Dossier de données** ouvre ce dossier.

## Sauvegarde avant mise à jour

Avant de mettre à jour une installation utilisée en production :

1. fermez VerseCast ;
2. copiez le dossier de données utilisateur (ou les chemins personnalisés) ;
3. installez la nouvelle version ;
4. vérifiez que les réglages, chants, recueils, services, médias et traductions importées sont présents.

Les notes de version indiquent que les réglages, chants, recueils et traductions importées sont conservés lors d’une mise à jour depuis une version précédente.
