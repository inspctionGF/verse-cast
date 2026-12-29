# Contribuer à VerseCast NDI

Merci de votre intérêt pour VerseCast NDI. Ce guide présente l’installation de développement, les conventions du dépôt et les vérifications attendues avant une contribution.

## Lire avant de commencer

- [`AGENTS.md`](AGENTS.md) : conventions techniques et pièges connus.
- [`DESIGN.md`](DESIGN.md) : direction artistique et règles de l’interface de contrôle.
- [`docs/architecture.md`](docs/architecture.md) : vue d’ensemble et flux principaux.
- [`docs/installation.md`](docs/installation.md) : installation et vérifications.
- [`SECURITY.md`](SECURITY.md) : signalement des problèmes de sécurité.

## Installer l’environnement

```bash
git clone https://github.com/inspctionGF/verse-cast.git
cd verse-cast
npm install
npm run build -w @verse-cast/shared
npm run db:import
npm run dev
```

Consultez [docs/installation.md](docs/installation.md) pour les prérequis, les modes de lancement et les résultats attendus. `npm run db:import` nécessite Internet la première fois et lit `@verse-cast/shared` depuis `dist`. Avec npm 12, si `npm install` renvoie `EALLOWGIT`, utilisez `npm install --allow-git=all` (dépendance Git `@electron/node-gyp`).

## Structure du projet

| Dossier | Rôle |
|---|---|
| `apps/control` | Panneau opérateur React, Design, Minuteur, compagnon, dock |
| `apps/renderer` | Sortie 1920 × 1080 |
| `apps/desktop` | Electron, NDI, mises à jour, fichiers `.vsct`, watchdog |
| `packages/server` | API Fastify, WebSocket, régie, stockage |
| `packages/shared` | Types et logique partagée, consommés depuis `dist` |
| `packages/bible-data` | Import initial de la base biblique |
| `docs` | Documentation Markdown et site VitePress |
| `scripts` | Ports, packaging, catalogue, icônes, benchmark |

## Conventions de code

- L’interface de contrôle est en **français uniquement**.
- Pour l’interface de contrôle, `DESIGN.md` fait autorité. Le rouge, le vert et l’ambre sont réservés à Programme, Aperçu et Suivant.
- Ne jamais utiliser `window.confirm` ni `window.alert` : utiliser `confirm` et `pickImage` de `useDialogs()` (`apps/control/src/components/dialogs/`).
- Les infobulles n’utilisent jamais l’attribut `title` : poser `data-tip` sur l’élément (`data-tip-placement="top"` si besoin). `TooltipLayer` est monté dans `App.tsx`.
- `packages/shared` est consommé depuis `dist` : recompilez-le après toute modification.
- Les composants présents en double dans `apps/control` et `apps/renderer` doivent être modifiés dans les deux : `VerseOverlay.tsx`, `TimerOverlay.tsx`, `CanvasLayer.tsx`, `overlay-scenes.ts`, `useThemeWebFont.ts`, `useVerseCrossfade.ts`, `BackdropLayer.tsx`, `shared-video.ts`.
- Versets, chants et cartes partagent les mêmes modules (déroulé, services, historique, sorties, moniteur, télécommande). Une nouvelle fonction doit traiter les trois.
- Pour effacer un champ dans un brouillon de thème, envoyer `null` ou `[]` ; `undefined` disparaît du JSON et l’ancienne valeur revient.
- Un nouveau champ d’objet du canevas doit être déclaré dans `canvasSchema` (`packages/server/src/routes/schemas.ts`).
- Ne pas copier de code de LyricDisplay (GPL-3.0) et ne jamais fusionner la branche `gpl/lyricdisplay-editor`. Son code n’a pas l’exception qui permet de livrer la bibliothèque NDI, et seul son auteur peut l’accorder. La même règle vaut pour tout code GPL d’un tiers.
- Toute contribution est publiée sous la licence du projet : GNU GPL version 3 **avec l’exception NDI**. Voir `LICENSE`, `LICENSE-NDI-EXCEPTION` et `NOTICE`.

## Base de données et données locales

- Ne jamais réinitialiser, supprimer ou écraser les bases de données sans sauvegarde et accord explicite.
- `npm run db:import` reconstruit uniquement `data/bible.sqlite`, base générée et ignorée par Git.
- Les tests utilisent un dossier temporaire et ne lisent aucune donnée réelle.
- Les fichiers `.env`, `data/`, `catalogue/` et les bases locales ne doivent pas être commités.

## Vérifications avant contribution

Depuis la racine :

```bash
npm run build -w @verse-cast/shared
npx tsc --noEmit -p packages/server
npx tsc --noEmit -p apps/control
npx tsc --noEmit -p apps/renderer
npx tsc --noEmit -p apps/desktop
npx vite build
npm test
```

`npx vite build` doit être lancé dans `apps/control`. Le script `npm run lint` est déclaré dans `package.json`, mais ESLint n’est pas présent dans les dépendances du paquet racine : la commande échoue dans un clone propre (`eslint n’est pas reconnu`). De plus, `eslint.config.js` ne cible que `**/*.{js,jsx}`. Utilisez les vérifications TypeScript ci-dessus en attendant la correction de l’outillage.

Pour la documentation :

```bash
npm run docs:build
```

## Tests

`npm test` construit `@verse-cast/shared` puis exécute les tests Node avec `tsx`. Le harnais serveur crée un dossier temporaire avec une petite base biblique de test et des chemins isolés.

Les tests couvrent notamment : versets, chants, recueils, services `.vsct`, contrôle, timer, thèmes, canevas, médias, catalogue, lignes de chant par sortie, NDI côté serveur et watchdog du bureau.

## Processus de contribution

1. Créez une branche dédiée à partir de `main`.
2. Limitez la modification à un sujet clair.
3. Ajoutez ou adaptez les tests lorsque le comportement change.
4. Mettez à jour la documentation et le site si une commande, une route, un réglage ou un parcours change.
5. Vérifiez les commandes ci-dessus.
6. Ouvrez une pull request en décrivant le problème, la solution et les vérifications effectuées.

## Documentation

Le site est généré par VitePress à partir des fichiers Markdown de `docs/` et servi par l’application sous `/docs/`. Ne créez pas une seconde source de contenu : modifiez les fichiers `docs/*.md`. `npm run docs:build` reconstruit le site ; `npm run build`, `npm run dev` et `npm run dev:desktop` le construisent aussi.

- Nouveaux documents en français.
- Les documents en créole haïtien existants (`INSTALLATION.ht.md`, `OBS.ht.md`, `ONBOARDING-SCRIPT.ht.md`) sont préservés.
- Les informations non vérifiables dans le code sont marquées « À CONFIRMER » et ajoutées à [`docs/QUESTIONS.md`](docs/QUESTIONS.md).
- Les incohérences non liées à la sécurité sont ajoutées à [`docs/CONSTATS.md`](docs/CONSTATS.md).
- Les problèmes de sécurité ne sont pas détaillés dans la documentation publique ; suivez [`SECURITY.md`](SECURITY.md).
