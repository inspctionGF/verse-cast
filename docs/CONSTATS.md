# Constats

Ce fichier recense les incohérences et problèmes observés lors de l’exploration et de la rédaction, **hors failles de sécurité** (celles-ci sont transmises directement à l’éditeur et ne sont pas détaillées ici). Le code applicatif n’a pas été modifié.

| ID | Fichier(s) / zone | Constat | Impact documentaire | Statut |
|---|---|---|---|---|
| C1 | `package.json`, `apps/desktop/package.json`, `RELEASE_NOTES.md`, tags | Versions incohérentes : `1.0.0` dans plusieurs paquets, `1.1.1` pour le bureau et les notes de version ; tags jusqu’à `v1.1.1`. | README et installation évitent de figer une version ; `CHANGELOG.md` signale l’écart. | À corriger / confirmer |
| C2 | `README.md`, `docs/LANDING-PAGE.fr.md`, `packages/shared/src/about.ts` | Tailles de file d’attente divergentes : README indique 20, la landing page et `about.ts` indiquent 40, le code utilise `MAX_QUEUE_ITEMS = 200`. | Le guide utilisateur et l’API retiennent 200, valeur du code. | Documenté ; sources anciennes à corriger |
| C3 | `README.md`, `packages/shared/src/about.ts` | Les listes de traductions citent LSG, KJV et KWK, alors que `packages/bible-data/src/import.ts` importe aussi BSA. | Installation, configuration et guide listent les quatre traductions. | Corrigé dans la nouvelle documentation |
| C4 | `docs/INSTALLATION.fr.md` (avant mise à jour) | URL de clone fictive `github.com/votre-org/...`, version d’installateur 1.0.0, affirmation que deux fenêtres s’ouvrent par défaut. | Page transformée en renvoi vers `installation.md` ; comportement réel décrit dans installation et architecture. | Corrigé |
| C5 | `docs/INSTALLATION.ht.md` | Mentionne le port `3000`, la version `1.0.0` et deux fenêtres au démarrage. | Document créole préservé ; écarts signalés ici et dans `QUESTIONS.md` (Q12). | À confirmer |
| C6 | `docs/OBS.fr.md` et `docs/OBS.ht.md` | Libellés anciens (« Liens régie », « OBS / NDI »), ouverture automatique supposée de la fenêtre de sortie, prérequis NDI formulé comme « SDK NDI ». | `OBS.fr.md` a été actualisé ; `OBS.ht.md` est préservé. | Partiellement corrigé |
| C7 | `package.json` (`predev:all`) | `predev:all` ne compile pas `apps/desktop`, alors que `predev:desktop` le fait ; `npm run dev:all` peut échouer si `apps/desktop/dist` n’existe pas. | Signalé dans README, installation, dépannage et FAQ ; `dev:desktop` est recommandé. | À corriger dans le code |
| C8 | `scripts/free-dev-ports.mjs` | Utilise `taskkill`, PowerShell et `netstat` Windows ; le comportement sous macOS/Linux n’est pas portable. | Signalé dans configuration et dépannage. | À confirmer / corriger |
| C9 | `eslint.config.js` | La configuration ESLint ne cible que `**/*.{js,jsx}` ; les fichiers TypeScript ne sont pas couverts par `npm run lint`. | Signalé dans `CONTRIBUTING.md` et les vérifications. | À corriger ou documenter |
| C10 | `scripts/gen-latest-yml.mjs` | Script présent mais non référencé dans `package.json` ni dans `.github/workflows/release-desktop.yml`. | Signalé dans déploiement et `QUESTIONS.md` (Q7). | À confirmer |
| C11 | `scripts/build-catalog.mjs` / script `catalog:build` | Le script exige deux dossiers en arguments ; le script npm `catalog:build` ne les transmet pas. | Forme correcte documentée dans déploiement ; Q8. | À confirmer / corriger |
| C12 | `LICENSE`, `README.md`, `packages/shared/src/about.ts` | Copyright « IGF Digital » dans `LICENSE`/README, « Jean Kemy Morose » dans l’interface À propos. | Documenté dans README et `QUESTIONS.md` (Q5). | À confirmer |
| C13 | Racine `src/assets/` | Fichiers `hero.png`, `react.svg`, `vite.svg` sans lien évident avec l’application ; semblent être des restes de modèle Vite. | Non référencés dans la nouvelle documentation. | À vérifier |
| C14 | Installation hors ligne | Le fonctionnement hors ligne est réel après installation, mais `npm run db:import` nécessite un accès réseau au premier import si le cache et la base sont absents. | Précision ajoutée dans README, installation et FAQ. | Documenté |
| C15 | `docs/LANDING-PAGE.fr.md`, `docs/SITE-WEB.fr.md`, `docs/CHECKLIST-PILOTE.fr.md` | Documents historiques/annexes avec versions 1.0.x, libellés ou parcours antérieurs. | Conservés comme annexes, signalés comme non contractuels dans l’index ; versions non mises à jour. | À confirmer |
| C16 | `VerseCast_NDI_PRD.md` | Document de spécification en anglais, version 1.0, potentiellement divergent du code 1.1.1. | Conservé comme référence historique ; statut à confirmer (Q11). | À confirmer |
| C17 | `packages/bible-data/src/import.ts`, `package.json` | `npm run db:import` lit `@verse-cast/shared` depuis `dist` ; dans un clone vierge, il échoue si `npm run build -w @verse-cast/shared` n’a pas été exécuté avant. | Guide d’installation, README et CONTRIBUTING ajoutent la compilation de `shared` avant `db:import`. | Documenté ; script à améliorer éventuellement |
| C18 | `package-lock.json`, npm 12 | Avec une configuration npm 12 qui bloque les dépendances Git (`allow-git=none`), `npm install` échoue sur `@electron/node-gyp` (`EALLOWGIT`). L’option `--allow-git=all` a permis l’installation dans la vérification. | Signalé dans installation, README et CONTRIBUTING. Ne pas modifier la politique npm globale sans décision explicite. | Documenté ; configuration à confirmer |

## Remarque sur les tests de la phase 4

La vérification de l’installation dans un environnement vierge et les résultats des commandes exécutées sont consignés dans le bilan de la pull request. Les éventuelles corrections apportées à la documentation à la suite de cette vérification sont incluses dans la branche.
