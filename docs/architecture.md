# Architecture

VerseCast NDI est un monorepo npm composé de paquets partagés et de trois applications. Le serveur détient l’état de la régie ; les interfaces web et le bureau sont des clients.

## Vue d’ensemble

```mermaid
flowchart LR
    subgraph Clients
        C[Panneau opérateur<br/>apps/control]
        R[Sortie 1920 × 1080<br/>apps/renderer]
        M[Moniteur pasteur<br/>/monitor]
        P[Compagnon téléphone<br/>/companion]
        D[Dock OBS<br/>/dock]
        E[Application bureau<br/>apps/desktop]
    end

    subgraph Serveur["Serveur Fastify — packages/server"]
        API[Routes REST /api]
        WS[WebSocket /ws]
        PM[ProgramManager]
        SM[StageManager]
        SE[SessionManager]
        TM[TimerManager]
        CT[Controller<br/>commandes, OSC, autoplay]
        DB[(SQLite<br/>bible.sqlite<br/>songs.sqlite<br/>bibles-imported.sqlite)]
        FS[(Fichiers<br/>settings.json<br/>agendas, session<br/>timer, assets)]
    end

    subgraph Sorties
        OBS[OBS Studio / vMix / Wirecast]
        NDI[NDI<br/>processus hôte par sortie]
        PROJ[Écran de projection]
    end

    C -->|HTTP + WS| API
    C --> WS
    R --> WS
    M --> WS
    P -->|HTTP + WS| API
    P --> WS
    D -->|HTTP + WS| API
    D --> WS
    E -->|HTTP + WS| API
    E -->|HTTP| API

    API --> PM
    API --> SM
    API --> SE
    API --> TM
    API --> CT
    API --> DB
    API --> FS
    WS --> PM
    WS --> SM
    WS --> SE
    WS --> TM

    SM -->|états par sortie| WS
    PM -->|programme| WS
    WS --> R
    WS --> M
    WS --> C
    WS --> P
    WS --> D

    R --> OBS
    R --> PROJ
    E --> NDI
    E --> PROJ
    NDI --> OBS
    OBS -->|source Navigateur| API
```

## Rôle des paquets

| Paquet | Responsabilité |
|---|---|
| `packages/shared` | Types TypeScript, contrats d’API, logique de thèmes, canevas, chants, services, minuteur, références bibliques et messages WebSocket. Consommé depuis `dist` : il faut le recompiler après modification. |
| `packages/server` | Serveur Fastify, routes REST, WebSocket, gestion de l’état de régie, stockage SQLite/JSON, imports, catalogue, médias, OBS/OSC. |
| `packages/bible-data` | Script d’import initial des traductions depuis l’API helloao vers `data/bible.sqlite`. |
| `apps/control` | Interface React du panneau opérateur, du Design, du Minuteur, du compagnon et du dock. |
| `apps/renderer` | Interface React de la sortie 1920 × 1080, mise à l’échelle pour tenir dans la fenêtre. |
| `apps/desktop` | Application Electron : fenêtre de contrôle, sorties, NDI, moniteur pasteur, mises à jour, association `.vsct`, serveur intégré et watchdog. |

## Flux d’un envoi vers les sorties

```mermaid
sequenceDiagram
    participant Op as Opérateur
    participant UI as apps/control
    participant API as Serveur Fastify
    participant SM as StageManager
    participant PM as ProgramManager
    participant WS as WsHub
    participant R as Renderer / Moniteur

    Op->>UI: Choisit un verset ou une diapositive
    UI->>API: POST /api/display
    API->>API: resolveTarget() vérifie la référence, le chant ou la carte
    API->>SM: holdOthers(stageIds) et clearStageOverrides()
    API->>API: releaseTimer()
    API->>PM: show(programme)
    API->>API: recordHistory()
    API->>SM: composeEvery(programme)
    SM->>SM: applique thème, transparence, contenu par sortie, média, minuteur, rôle
    API->>WS: display:verse ou stage:state
    WS-->>R: état de la sortie concernée
    API-->>UI: états et ok
```

Points clés :

- `ProgramManager` garde le dernier programme et son mode (`verse`, `black`, `empty`).
- `StageManager.composeContent` décide ce que chaque sortie affiche réellement : versets masqués, chants, traduction propre, lignes par écran, carte ou média.
- Un envoi ciblé fige les autres sorties dans `StageManager.heldPrograms`.
- L’écran noir global s’applique à toutes les sorties ; les rôles `scene` et `horloge` gardent leur contenu interne selon les règles de `composeStageState`.
- Le minuteur peut occuper une sortie (`timer.onAir`) ; un nouvel envoi la libère.

## Modes d’exécution

### Développement multi-ports

- `npm run dev` lance le serveur (`tsx watch`), le contrôle Vite et le renderer Vite.
- Le serveur écoute sur `3847` avec `VERSE_CAST_MULTI_DEV=1`.
- Le contrôle (`3848`) relaie `/api`, `/uploads`, `/ws` et `/output` vers les autres serveurs.
- Le renderer (`3849`) relaie `/api`, `/uploads` et `/ws`.
- `ws://` est utilisé ; le port WebSocket est choisi par `packages/shared/src/urls.ts`.

### Production unifiée

- `npm run build` compile les paquets et les applications.
- `npm start` sert le contrôle à `/`, le renderer à `/output/`, les médias à `/uploads/` et `/fonds/`, et le site de documentation à `/docs/`.
- Les routes inconnues hors `/api` et `/ws` renvoient l’application de contrôle ou le renderer selon le préfixe.
- Le site de documentation est généré dans `docs/.vitepress/dist` (ou `resources/docs` en application bureau) et servi par `@fastify/static` sous `/docs/`.
- La compression gzip est appliquée aux textes, JSON et SVG de plus de 1 Ko si le client l’accepte.

### Application bureau

```mermaid
flowchart TD
    A[Electron démarre] --> B{VERSE_CAST_NDI_HOST ?}
    B -->|Oui| H[Processus hôte NDI<br/>dessine une sortie hors écran<br/>et l'envoie en NDI]
    B -->|Non| C[Fenêtre splash]
    C --> D[Serveur intégré<br/>ou serveur de développement]
    D --> E[Base biblique et API]
    E --> F[Fenêtre de contrôle]
    E --> G[Sorties en arrière-plan<br/>fenêtres projetées<br/>processus NDI]
    F --> I[Menu, mises à jour, ouverture .vsct]
```

- En mode empaqueté, Electron lance `resources/server/index.js` avec `ELECTRON_RUN_AS_NODE=1`.
- `server-watchdog.ts` relance le serveur jusqu’à trois fois (délais 1 s, 2 s, 4 s) avant d’afficher une erreur.
- `StageOutputController` gère les fenêtres de sortie, la projection sur un écran et les processus NDI.
- `NdiHostProcess` lance un processus par sortie NDI et le relance avec un délai progressif s’il tombe.
- `updater.ts` utilise `electron-updater` avec `autoDownload = false` : le téléchargement n’est lancé qu’après accord.
- `service-files.ts` transmet les fichiers `.vsct` ouverts depuis le système au serveur, qui les vérifie avant toute écriture.

## WebSocket

Le point d’entrée est `/ws`. Un client envoie `client:hello` avec un rôle (`control`, `renderer`, `preview`, `monitor`, `companion`) et éventuellement un `stageId`.

Le serveur envoie :

- `stage:sync` et `stage:state` pour le registre et l’état des sorties ;
- `state:sync` et les messages `display:*` pour la compatibilité et les mises à jour d’affichage ;
- `session:sync` pour le déroulé, l’historique et le service ;
- `song:next` pour la diapositive suivante d’un chant ;
- `timer:sync` et `autoplay:sync` ;
- `proposals:sync` pour les chants proposés par le compagnon ;
- `outputs:sync` pour le nombre de récepteurs par sortie ;
- `ndi:state` et `ndi:stage:state` pour l’état NDI.

Les clients `renderer` et `monitor` ne reçoivent que les messages de leur sortie. Les rôles `control`, `preview` et `companion` reçoivent l’ensemble des états.

## Stockage et persistance

```mermaid
flowchart LR
    S[Serveur] --> B[(data/bible.sqlite<br/>lecture seule)]
    S --> X[(bibles-imported.sqlite<br/>traductions importées)]
    S --> C[(songs.sqlite<br/>chants, recueils, usages)]
    S --> J[settings.json]
    S --> A[agendas/*.json]
    S --> Q[session.json]
    S --> T[timer.json]
    S --> P[chants-proposes.json]
    S --> M[assets/<br/>médias et noms.json]
```

Le détail des tables et des fichiers se trouve dans [Base de données](base-de-donnees.md).

## Décisions structurantes du code

- **Versets et chants partagent les mêmes modules** : déroulé, services, historique, sorties, moniteur et télécommande. Une nouvelle fonction doit traiter les deux, ainsi que les cartes.
- **Le rendu de chaque sortie est décidé côté serveur** dans `StageManager.composeContent` (`contentOverride.verses`, `contentOverride.songs`, `songLines`).
- **Les chants sont découpés selon les sorties en service** : `songLimitsOf`, `cutSong`, `getSongLimits()`. Un changement de découpage renumérote les diapositives déjà désignées via `onSongLimitsChange`.
- **Le fond et le texte sont séparés** : `BackdropLayer` reste monté sous les scènes de texte ; la couche média est gérée par `resolveBackdrop` et `StageManager.mediaLayers`.
- **Les vidéos de la régie sont lues une seule fois par fichier** et dessinées dans des canevas (`shared-video.ts`, `PreviewVideoContext`). Dans `apps/control`, utiliser `LoopVideo` sous `PreviewStage` et `MediaThumb` pour une vignette.
- **Les fichiers en double** `VerseOverlay.tsx`, `TimerOverlay.tsx`, `CanvasLayer.tsx`, `overlay-scenes.ts`, `useThemeWebFont.ts`, `useVerseCrossfade.ts`, `BackdropLayer.tsx` et `shared-video.ts` existent dans `apps/control` et `apps/renderer` : toute modification doit être reportée dans les deux.
- **Les routes et les schémas Zod** sont dans `packages/server/src/routes/`. Un champ d’objet ajouté au canevas doit aussi être déclaré dans `canvasSchema` (`routes/schemas.ts`), sinon le serveur l’efface.
- **Le thème** est décrit par `ThemeConfig` pour les versets et `theme.song` pour les chants. Toujours passer par `resolveContentTheme` et `withContentTheme`. Pour effacer un champ dans un brouillon, envoyer `null` ou `[]`.
- **NDI** : chaque sortie a son processus (`apps/desktop/src/ndi/host.ts`), relancé par `NdiHostProcess`. Le point d’entrée `apps/desktop/src/index.ts` ne doit rien attendre qui dépende de `app.whenReady()` au niveau du module.

## Carte des fichiers

| Sujet | Fichiers de départ |
|---|---|
| Démarrage serveur | `packages/server/src/index.ts`, `app.ts` |
| Routes | `packages/server/src/routes/*.ts` |
| Affichage et envois | `packages/server/src/display/*.ts`, `stage/manager.ts`, `stage/broadcast.ts` |
| Session et historique | `packages/server/src/session/*.ts` |
| Chants et recueils | `packages/server/src/songs/*.ts` |
| Thèmes et sorties | `packages/server/src/settings/*.ts` |
| Minuteur | `packages/server/src/timer/manager.ts` |
| Contrôles | `packages/server/src/control/*.ts` |
| Médias et catalogue | `packages/server/src/assets.ts`, `library.ts`, `catalog.ts` |
| Application bureau | `apps/desktop/src/main.ts`, `stage-output-controller.ts`, `ndi/*.ts` |
| Interface de contrôle | `apps/control/src/App.tsx`, `pages/ControlPage.tsx`, `components/` |
| Sortie | `apps/renderer/src/App.tsx`, `VerseOverlay.tsx` |
| Modèles partagés | `packages/shared/src/*.ts` |

## Voir aussi

- [Base de données](base-de-donnees.md)
- [API](api.md)
- [Déploiement](deploiement.md)
- `AGENTS.md` et `DESIGN.md` pour les conventions internes.
