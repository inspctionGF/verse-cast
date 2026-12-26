# Configuration

Cette page décrit les variables d’environnement, les chemins de données et les réglages réellement lus par VerseCast NDI. Les valeurs entre guillemets sont fictives et servent uniquement d’exemple.

## Fichier `.env`

Le serveur charge le fichier `.env` situé à la racine du monorepo au démarrage (`packages/server/src/load-env.ts`). Une variable déjà présente dans l’environnement n’est pas écrasée. Le script `scripts/dist-desktop.mjs` charge aussi ce fichier pour la publication.

- `.env` est ignoré par Git.
- `.env.example` est suivi par Git et ne doit contenir que des valeurs fictives.
- Ne placez jamais de jeton GitHub, de clé API, de mot de passe OBS ou de secret d’église dans un fichier suivi par Git.

## Variables du serveur

| Variable | Rôle | Obligatoire | Défaut | Exemple fictif |
|---|---|---|---|---|
| `PORT` | Port HTTP du serveur | Non | `3847` | `3847` |
| `HOST` | Interface d’écoute | Non | `0.0.0.0` | `127.0.0.1` |
| `BIBLE_DB_PATH` | Base biblique livrée, ouverte en lecture seule | Non | `<racine>/data/bible.sqlite` | `C:\VerseCast\data\bible.sqlite` |
| `BIBLE_EXTRA_DB_PATH` | Base des traductions importées | Non | `bibles-imported.sqlite` à côté de `settings.json` | `C:\VerseCast\data\bibles-imported.sqlite` |
| `SETTINGS_PATH` | Fichier JSON des thèmes, sorties et réglages | Non | `<racine>/data/settings.json`, ou dossier utilisateur si `VERSE_CAST_ROOT` est défini | `C:\VerseCast\data\settings.json` |
| `ASSETS_PATH` | Dossier des images et vidéos importées | Non | `<racine>/data/assets` | `C:\VerseCast\data\assets` |
| `AGENDAS_PATH` | Dossier des services JSON | Non | `agendas/` à côté de `settings.json` | `C:\VerseCast\data\agendas` |
| `SONGS_DB_PATH` | Base SQLite des chants | Non | `songs.sqlite` à côté de `settings.json` | `C:\VerseCast\data\songs.sqlite` |
| `SESSION_PATH` | Déroulé, historique et service chargé | Non | `session.json` à côté de `settings.json` | `C:\VerseCast\data\session.json` |
| `PROPOSALS_PATH` | Propositions de chants du compagnon | Non | `chants-proposes.json` à côté de `settings.json` | `C:\VerseCast\data\chants-proposes.json` |
| `TIMER_PATH` | Réglages et exécution du minuteur | Non | `timer.json` à côté de `settings.json` | `C:\VerseCast\data\timer.json` |
| `CONTROL_DIST` | Build du panneau opérateur | Non | `<racine>/apps/control/dist` | `C:\VerseCast\apps\control\dist` |
| `RENDERER_DIST` | Build de la sortie | Non | `<racine>/apps/renderer/dist` | `C:\VerseCast\apps\renderer\dist` |
| `DOCS_DIST` | Build du site de documentation servi sous `/docs/` | Non | `<racine>/docs/.vitepress/dist` | `C:\VerseCast\docs` |
| `CATALOG_URL` | Adresse du manifeste `index.json` du catalogue | Non | `https://versecast.tech/catalogue/` | `https://exemple.test/catalogue/` |
| `GOOGLE_FONTS_API_KEY` | Clé Google Fonts Developer | Non | Aucune ; repli sur l’endpoint public de métadonnées | `cle-google-fonts-fictive` |
| `VERSE_CAST_ROOT` | Racine d’exécution empaquetée ; influe sur les chemins utilisateur | Interne | Non définie en développement | `C:\Program Files\VerseCast NDI\resources` |
| `VERSE_CAST_MULTI_DEV` | Désactive le mode réseau unifié | Interne développement | Non définie ; `1` dans les scripts `dev` | `1` |

### Comportement des chemins

- En développement, sans variables de chemin, les données sont lues et écrites dans `data/` à la racine du dépôt.
- En mode bureau empaqueté, Electron définit `VERSE_CAST_ROOT`, `BIBLE_DB_PATH`, `SETTINGS_PATH`, `ASSETS_PATH`, `AGENDAS_PATH`, `CONTROL_DIST` et `RENDERER_DIST`. Les autres fichiers (`songs.sqlite`, `session.json`, `timer.json`, `bibles-imported.sqlite`, `chants-proposes.json`) sont placés à côté de `settings.json`, donc dans le dossier utilisateur.
- Si `SETTINGS_PATH` est défini sans `AGENDAS_PATH`, les services vont dans `agendas/` à côté de ce fichier.
- `VERSE_CAST_ROOT` est positionné par Electron ; ne le définissez pas à la main sauf pour reproduire un environnement empaqueté.

## Variables du bureau et du développement

| Variable | Rôle | Valeur observée |
|---|---|---|
| `VERSE_CAST_SKIP_SERVER` | Ne pas lancer le serveur intégré ; utiliser un serveur déjà démarré | `1` dans le script `dev` du bureau |
| `VERSE_CAST_CONTROL_URL` | URL du panneau opérateur pour Electron | `http://127.0.0.1:3848/` en développement |
| `VERSE_CAST_OUTPUT_URL` | URL de base de la sortie pour Electron | `http://127.0.0.1:3849/output/` en développement |
| `VERSE_CAST_CONTROL_PORT` | Port de développement du contrôle | `3848` par défaut |
| `VERSE_CAST_RENDERER_PORT` | Port de développement du renderer | `3849` par défaut |
| `VERSE_CAST_OUTPUT_ONLY` | N’ouvrir que la fenêtre de sortie | `1` pour le mode sortie seule |
| `VERSE_CAST_OPEN_OUTPUT` | Ouvrir aussi une fenêtre de sortie au démarrage | `1` pour ouvrir la sortie avec le contrôle |
| `VERSE_CAST_NDI_HOST` | Configuration JSON interne transmise au processus hôte NDI | Interne ; ne pas définir manuellement |
| `NDI_ENABLED` | Désactiver complètement l’envoi NDI côté bureau | `0` pour désactiver |
| `ELECTRON_RUN_AS_NODE` | Interne Electron pour exécuter le serveur empaqueté | Positionné par Electron |
| `NODE_PATH` | Interne bureau pour résoudre les modules empaquetés | Positionné par Electron |
| `PUBLIC` | Variable système Windows utilisée pour chercher les bases EasyWorship | `C:\Users\Public` |
| `APPDATA` | Variable système Windows utilisée pour calculer le dossier de données | `C:\Users\<utilisateur>\AppData\Roaming` |

### Publication

| Variable | Rôle | Obligatoire |
|---|---|---|
| `GH_TOKEN` | Jeton GitHub utilisé par `npm run dist:desktop:publish` pour publier une release | Oui pour publier ; non pour un build local |

`GH_TOKEN` n’est pas nécessaire au fonctionnement de l’application. Utilisez un jeton à portée limitée et révoquez-le s’il a été exposé.

## Ports et modes réseau

| Mode | Ports | Remarque |
|---|---|---|
| Développement (`npm run dev`) | API `3847`, contrôle `3848`, renderer `3849` | `VERSE_CAST_MULTI_DEV=1` ; Vite relaie `/api`, `/uploads` et `/ws` vers l’API |
| Production unifiée (`npm start`) | API `3847` | Sert aussi `/`, `/output/`, `/monitor`, `/companion`, `/dock`, `/designer` et `/minuteur` |
| Bureau empaqueté | API `3847` | Même serveur unifié ; les sorties NDI tournent dans des processus séparés |

En développement, `npm run ports:free` et le `predev` libèrent les ports 3847 à 3849. Le script utilise des commandes Windows (`taskkill`, PowerShell, `netstat`) ; son comportement sous macOS/Linux est à vérifier.

## Réglages dans `settings.json`

Le fichier `settings.json` contient notamment :

- les thèmes personnalisés et le thème actif ;
- les brouillons de thèmes et de sorties ;
- la liste des sorties, leurs rôles, thèmes, options NDI, écran et contenu ;
- les préférences NDI (`ndiAutoStart`, `ndiEnabled`) ;
- l’activation du compagnon et le hash salé de son PIN ;
- les clés des sites de médias (`mediaKeys`) ;
- la connexion OBS (`host`, `port`, `password`) ;
- les réglages OSC (`enabled`, `port`).

Ces réglages sont locaux au poste. Les mots de passe OBS et les clés de sites de médias y sont enregistrés en clair ; protégez l’accès au dossier de données du poste. Voir [Base de données](base-de-donnees.md).

## Réglages dans l’interface

Les réglages non liés à l’environnement se font dans **Préférences** (`Ctrl+,`) :

| Section | Contenu |
|---|---|
| Général | Traduction par défaut, seconde traduction, recherche dans toutes les traductions, thème projeté, interface claire/sombre, palette |
| Appareils | Liens moniteur, compagnon, sorties navigateur, panneau OBS `/dock`, adresses réseau alternatives |
| Commandes | Télécommande de présentation, MIDI, OSC |
| NDI | Activation de l’envoi NDI, démarrage automatique, relance, réinitialisation, sources et télémétrie |
| À propos | Mises à jour, aide, diagnostic, crédits et licence |

## Exemple de configuration locale

```dotenv
# Serveur
PORT=3847
HOST=127.0.0.1
SETTINGS_PATH=C:\VerseCast\data\settings.json
BIBLE_DB_PATH=C:\VerseCast\data\bible.sqlite
CATALOG_URL=https://exemple.test/catalogue/
GOOGLE_FONTS_API_KEY=cle-google-fonts-fictive

# Publication (optionnel)
GH_TOKEN=jeton-github-fictif
```

Pour un poste de régie accessible uniquement depuis le réseau local, `HOST=0.0.0.0` est la valeur par défaut. Pour un usage strictement local, `HOST=127.0.0.1` limite l’écoute à la boucle locale. Voir [Déploiement](deploiement.md) pour les précautions réseau.
