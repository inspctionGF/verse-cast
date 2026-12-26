# Installation

Cette page décrit l’installation de VerseCast NDI pour trois usages : développeur, serveur local unifié et application bureau. Le code de référence se trouve dans le dépôt [inspctionGF/verse-cast](https://github.com/inspctionGF/verse-cast).

> **À CONFIRMER** : la version minimale exacte de Node.js et de npm n’est pas verrouillée par un champ `engines` dans les `package.json`. La documentation existante annonce Node.js 20+ et npm 10+ ; la CI utilise Node.js 22. Utilisez Node.js 22 ou plus récent pour suivre cette page.

## Prérequis

| Élément | Nécessité | Remarque |
|---|---|---|
| Node.js | Développement, serveur, build du bureau | Node.js 22 recommandé (version de la CI) ; version minimale à confirmer |
| npm | Développement et build | npm 10+ annoncé dans l’ancienne documentation ; npm 12 observé sur le poste de vérification |
| Windows 10/11, macOS ou Linux | Selon l’usage | Windows et macOS sont les cibles principales annoncées ; `electron-builder` configure aussi AppImage et deb sous Linux — support officiel **à confirmer** |
| Espace disque | Environ 500 Mo | La base biblique, les dépendances et les médias augmentent l’espace utilisé |
| Accès Internet | Premier `npm install` et premier `npm run db:import` | La projection fonctionne ensuite hors ligne |
| OBS Studio | Optionnel | Pour la sortie navigateur, Chroma Key ou NDI |
| NDI Tools / runtime NDI | Optionnel | Nécessaire pour l’envoi NDI depuis l’application bureau ; prérequis exact **à confirmer** |
| EasyWorship 6/7 | Optionnel | Import de chants ; les bases d’EasyWorship sont toujours lues sur une copie |

## Installation développeur

### 1. Récupérer le dépôt

```bash
git clone https://github.com/inspctionGF/verse-cast.git
cd verse-cast
```

**Résultat attendu :** le dossier `verse-cast` contient `package.json`, `apps/`, `packages/`, `docs/` et `scripts/`.

### 2. Installer les dépendances

```bash
npm install
```

Pour une installation reproductible à partir du verrouillage :

```bash
npm ci
```

Avec npm 12 et une configuration qui bloque les dépendances Git, l’installation peut échouer avec `EALLOWGIT` : `electron-builder` dépend de `@electron/node-gyp` via une URL Git verrouillée dans `package-lock.json`. Dans ce cas, utilisez :

```bash
npm install --allow-git=all
```

**Résultat attendu :** `node_modules/` est créé et la commande se termine sans erreur. Les modules natifs `better-sqlite3` et, pour le bureau, `@stagetimerio/grandiose` sont installés. Des avertissements `install-scripts` peuvent apparaître avec npm 12 ; les builds et les tests ont fonctionné dans la vérification.

### 3. Compiler les types partagés

```bash
npm run build -w @verse-cast/shared
```

`packages/shared` est consommé depuis `dist` par le serveur et par `db:import`. Sans cette étape, `npm run db:import` échoue avec `Cannot find module .../@verse-cast/shared/dist/index.js`.

**Résultat attendu :** `packages/shared/dist/index.js` et les fichiers de déclaration sont générés.

### 4. Construire la base biblique

```bash
npm run db:import
```

Cette commande exécute `packages/bible-data/src/import.ts`. Elle télécharge les traductions depuis `https://bible.helloao.org/api` si elles ne sont pas déjà dans `data/cache/`, puis reconstruit `data/bible.sqlite`.

**Résultat attendu :** le fichier `data/bible.sqlite` existe et la sortie affiche les statistiques des traductions importées :

- `KJV` — King James Version (anglais) ;
- `LSG` — Louis Segond 1910 (français) ;
- `KWK` — Bib La 1985 (créole haïtien) ;
- `BSA` — Bib Sen An 2023 (créole haïtien).

La base est ouverte en lecture seule par le serveur. `data/bible.sqlite` est ignoré par Git.

### 5. Lancer le mode développement

```bash
npm run dev
```

Le script `predev` libère les ports 3847 à 3849, compile `@verse-cast/shared` et construit le site de documentation. Il refuse de démarrer si l’application installée est ouverte. Le serveur écoute sur `PORT=3847` et le mode multi-ports est activé par `VERSE_CAST_MULTI_DEV=1`.

**Résultat attendu :**

| Service | Adresse |
|---|---|
| API | http://localhost:3847 |
| Contrôle | http://localhost:3848 |
| Sortie | http://localhost:3849/output/ |
| Moniteur | http://localhost:3848/monitor |
| Compagnon | http://localhost:3848/companion |
| Design | http://localhost:3848/designer |
| Minuteur | http://localhost:3848/minuteur |
| Documentation | http://localhost:3848/docs/ |

Vérifiez l’API :

```bash
curl http://localhost:3847/api/health
```

**Résultat attendu :** `{"ok":true}`.

### 6. Vérifier le fonctionnement

Ouvrez http://localhost:3848, recherchez `Jean 3:16`, sélectionnez un résultat et utilisez **Envoyer** ou la touche `Entrée`. La sortie doit afficher le verset sur http://localhost:3849/output/.

## Serveur local unifié

Le mode production sert toutes les interfaces depuis le seul port API. Il est adapté à un poste de régie ou à un petit serveur local.

```bash
npm install
npm run build -w @verse-cast/shared
npm run db:import
npm run build
npm start
```

**Résultat attendu :**

- `npm run build` produit `packages/shared/dist`, `apps/control/dist`, `apps/renderer/dist`, `packages/server/dist`, `apps/desktop/dist` et le site de documentation dans `docs/.vitepress/dist` ;
- `npm start` démarre `packages/server/dist/index.js` sur le port `3847` ;
- toutes les pages sont accessibles sur `http://localhost:3847/` : `/`, `/output/`, `/monitor`, `/companion`, `/dock`, `/designer`, `/minuteur` et `/docs/` ;
- les médias importés sont servis sous `/uploads/` et les fonds fournis sous `/fonds/`.

Le serveur écoute par défaut sur `0.0.0.0`. Réservez l’accès au réseau local de l’église et n’exposez pas directement le port sur Internet. Voir [Déploiement](deploiement.md) et [Configuration](configuration.md).

## Application bureau en développement

```bash
npm run dev:desktop
```

Le script `predev:desktop` libère les ports, compile `@verse-cast/shared` et `apps/desktop`, puis lance le serveur, le contrôle, le renderer et Electron. Le bureau utilise les serveurs Vite de développement via `VERSE_CAST_CONTROL_URL` et `VERSE_CAST_OUTPUT_URL`.

**Résultat attendu :** une fenêtre **VerseCast — Contrôle** s’ouvre. Les sorties sont préparées en arrière-plan pour NDI si l’envoi NDI est activé. Pour ouvrir une sortie dédiée, utilisez l’espace **Sorties** ou l’URL de sortie.

> **Remarque :** `npm run dev:all` existe, mais `predev:all` ne compile pas `apps/desktop`. Si `apps/desktop/dist` n’existe pas encore, exécutez d’abord `npm run build -w @verse-cast/desktop` ou utilisez `npm run dev:desktop`.

Pour n’ouvrir que la sortie dans Electron, lancez les serveurs de développement puis :

```bash
VERSE_CAST_OUTPUT_ONLY=1 npm run dev -w @verse-cast/desktop
```

## Application bureau autonome

Après un build complet :

```bash
npm run build
npm run start -w @verse-cast/desktop
```

**Résultat attendu :** l’application démarre son serveur intégré sur `3847` et ouvre la fenêtre de contrôle.

Pour générer l’installateur :

```bash
npm run dist:desktop
```

Le script :

1. génère les icônes (`scripts/generate-app-icons.mjs`) ;
2. construit tous les paquets ;
3. importe la base biblique si `data/bible.sqlite` est absente ou trop petite ;
4. convertit la base en journal rollback pour la lecture seule ;
5. lance `electron-builder`.

**Résultat attendu :** un installateur est créé dans `apps/desktop/release/`. Sous Windows, le nom suit `VerseCast-NDI-<version>-Setup.exe`.

Pour publier une release GitHub :

```bash
npm run dist:desktop:publish
```

`GH_TOKEN` doit être défini dans l’environnement ou dans `.env` à la racine. Voir [Déploiement](deploiement.md).

## Installation de l’application publiée

1. Téléchargez l’installateur correspondant à votre système depuis les releases GitHub du dépôt.
2. Lancez l’assistant d’installation. Sous Windows, l’installateur NSIS permet de choisir le dossier d’installation et propose les raccourcis Bureau et menu Démarrer.
3. Ouvrez **VerseCast NDI**.

**Résultat attendu :** la fenêtre **Contrôle** s’ouvre et le serveur local démarre sur le port `3847`. La base biblique livrée est recherchée dans `resources/data/bible.sqlite`. Si elle est absente, l’application affiche une erreur et demande une réinstallation.

Les réglages, chants, recueils, services, médias et traductions importées sont conservés dans le dossier utilisateur de l’application. Le menu **Aide → Dossier de données** permet de l’ouvrir. Voir [Base de données](base-de-donnees.md).

## Base biblique et traductions

| Code | Nom | Langue | Source |
|---|---|---|---|
| KJV | King James Version | Anglais | helloao `eng_kjv` |
| LSG | Louis Segond 1910 | Français | helloao `fra_lsg` |
| KWK | Bib La (1985) | Créole haïtien | helloao `hat_pds` |
| BSA | Bib Sen An (2023) | Créole haïtien | helloao `hat_bsa` |

Pour reconstruire la base livrée : `npm run db:import`. Les traductions ajoutées depuis le catalogue ou un fichier `.vpc`/`.json` sont stockées séparément dans `bibles-imported.sqlite` et ne modifient pas `bible.sqlite`.

## Vérifications après installation

```bash
npm run build -w @verse-cast/shared
npx tsc --noEmit -p packages/server
npx tsc --noEmit -p apps/control
npx tsc --noEmit -p apps/renderer
npx tsc --noEmit -p apps/desktop
npx vite build
npm test
```

`npx vite build` doit être exécuté depuis `apps/control` si vous ne passez pas par `npm run build`.

Le test `npm test` utilise un dossier temporaire et ne lit ni ne modifie les données réelles.

## Étapes suivantes

- [Configuration](configuration.md) : variables, chemins et modes réseau.
- [Guide utilisateur](guide-utilisateur.md) : parcours dans l’interface.
- [Dépannage](depannage.md) : erreurs fréquentes.
- [Guide OBS en français](OBS.fr.md) et [guide OBS en créole](OBS.ht.md).
