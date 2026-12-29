# API

Le serveur VerseCast NDI expose une API REST JSON et un WebSocket. En développement, l’API est sur `http://localhost:3847` ; en production unifiée et en application bureau, elle est sur le même port que les interfaces (`3847` par défaut). Les clients web passent par des URLs relatives `/api/...` et `/ws`.

Le code des routes se trouve dans `packages/server/src/routes/`. Les schémas de validation sont dans `packages/server/src/routes/schemas.ts` et dans les fichiers de routes concernés.

## Conventions

- Les corps de requête et les réponses sont en JSON, sauf les imports de fichiers binaires (`application/octet-stream`).
- Les erreurs utilisent le format `{ "error": "message", "code": "…", "route": "…" }`. Les erreurs de validation Zod renvoient généralement `400` avec `Données invalides : rien n’a été modifié.` ou un message métier.
- Les réponses supérieures à 1 Ko de type texte, JSON, JavaScript ou SVG sont compressées en gzip si le client envoie `Accept-Encoding: gzip`.
- Les limites notables : file d’attente 200 éléments, historique 50 entrées, service jusqu’à 500 éléments, 12 sorties maximum, 12 lignes par écran de chant au maximum, minuteur jusqu’à 24 h et 30 étapes.
- Il n’existe pas de compte utilisateur dans l’application. Le compagnon utilise un PIN et un jeton de session ; le panneau `/dock` est limité aux requêtes locales. Les routes de régie sont destinées à un réseau local de confiance.

## Authentification et sessions

| Mécanisme | Détail |
|---|---|
| Compagnon téléphone | `POST /api/companion/login` avec `{ "pin": "123456" }` renvoie `{ "ok": true, "token": "…", "expiresAt": "…" }`. Le jeton est ensuite envoyé dans l’en-tête `x-companion-token`. La session dure 24 h. |
| Compagnon local | `POST /api/companion/local` crée une session sans PIN si la requête vient de la boucle locale. Utilisé par `/dock`. |
| Déconnexion | `POST /api/companion/logout` avec l’en-tête `x-companion-token`. |
| Statut | `GET /api/companion/status` renvoie `{ enabled, activeSessions }`. |
| Configuration du compagnon | `POST /api/companion/setup` avec `{ "enabled": true, "regenerate": false }`. Le PIN généré n’est renvoyé qu’au moment de sa création ou régénération. |

Le PIN est généré à 6 chiffres et stocké sous forme de hash salé dans `settings.json`. La session vit en mémoire du serveur.

## Santé, diagnostic et réseau

| Méthode | Route | Rôle |
|---|---|---|
| GET | `/api/health` | `{ "ok": true }` |
| GET | `/api/diagnostics` | Versions Node/Electron, plateforme, chemins, traductions chargées |
| GET | `/api/network` | Adresses et URLs locales par interface, mode unifié ou multi-ports, URLs par sortie |
| GET | `/api/runtime` | Registre des sorties, états composés et programme courant |
| GET | `/api/readiness` | Éléments de déroulé introuvables, médias manquants, espace disque libre |

## Bible

| Méthode | Route | Paramètres / corps |
|---|---|---|
| GET | `/api/translations` | Liste des traductions |
| GET | `/api/books?translation=LSG` | Arbre des livres |
| GET | `/api/search?q=Jean%203:16&translation=LSG&limit=30` | Recherche par référence ou plein texte |
| GET | `/api/search/all?q=amour&limit=30` | Recherche dans toutes les traductions |
| GET | `/api/verse?ref=Jean%203:16&translation=LSG` | Versets d’une référence ou d’une plage |
| GET | `/api/verse/preview?ref=…&translation=…&dual=…&secondaryTranslation=…&song=…&slide=…&card=…&stage=…` | Aperçu résolu d’un verset, d’un chant ou d’une carte |
| GET | `/api/chapter?book=43&chapter=3&translation=LSG` | Versets d’un chapitre |
| GET | `/api/fonts/google` | Catalogue Google Fonts ; renvoie `502` si indisponible |
| POST | `/api/bibles/import?filename=…` | Corps binaire `.vpc` ou `.json` |
| DELETE | `/api/bibles/imported/:code` | Supprime une traduction importée |

Exemple de recherche :

```http
GET /api/search?q=Jean%203:16&translation=LSG
```

Réponse : tableau de résultats avec `reference`, `text`, `translationCode`, `bookId`, `chapter`, `verse`, `bookName`, `snippet`.

## Thèmes et Design

| Méthode | Route | Rôle |
|---|---|---|
| GET | `/api/themes` | Thème actif, presets intégrés et personnalisés, brouillon, sortie de prévisualisation |
| POST | `/api/themes/active` | `{ "themeId": "…" }` active un thème pour la sortie de prévisualisation |
| POST | `/api/themes/draft` | Enregistre un brouillon de thème (`theme`, `themeId` éventuel) |
| POST | `/api/themes/preview` | Envoie un thème en aperçu à une sortie (`theme`, `themeId`, `stageId`) |
| POST | `/api/themes` | Crée un thème personnalisé (`name`, `theme`) |
| PUT | `/api/themes/:id` | Modifie un thème personnalisé |
| DELETE | `/api/themes/:id` | Supprime un thème personnalisé ; les sorties concernées reviennent à `Classique` |

Les thèmes sont validés par `themeConfigSchema`. Un thème classique utilise les champs de `ThemeConfig` ; un thème canevas utilise `canvas` avec des objets de `packages/shared/src/canvas.ts`. `theme.song` permet un style propre aux chants.

## Médias

| Méthode | Route | Rôle |
|---|---|---|
| GET | `/api/assets` | Liste des médias importés et des fonds fournis, avec usage et crédit |
| POST | `/api/assets` | `{ "filename": "image.png", "data": "<base64>" }` ; images jusqu’à 5 Mo |
| POST | `/api/assets/file?name=…` | Corps binaire ; images jusqu’à 30 Mo, vidéos MP4/WebM jusqu’à 300 Mo |
| DELETE | `/api/assets` | `{ "urls": ["/uploads/…"] }` ou tout ; les médias utilisés sont conservés |
| PUT | `/api/media-layer` | `{ "media": { "url": "/uploads/…", "fit": "cover", "opacity": 1 } \| null, "stageIds": [...], "transition": "cut" \| "fade" }` |
| GET | `/api/library/sources` | Sources en ligne prêtes ou nécessitant une clé |
| PUT | `/api/library/key` | `{ "source": "commons" \| "pexels" \| "pixabay", "key": "…" \| null }` |
| GET | `/api/library/search?source=commons&q=…&kind=image&page=1` | Recherche en ligne |
| POST | `/api/library/import` | `{ "id": "…" }` copie un média déjà trouvé dans la médiathèque |

Les médias importés sont toujours copiés dans `assets/` et servis sous `/uploads/`. Les fonds fournis sont servis sous `/fonds/`.

## Déroulé et historique

| Méthode | Route | Rôle |
|---|---|---|
| GET | `/api/queue` | Déroulé courant |
| POST | `/api/queue` | Ajoute un verset, un chant ou une carte (`ref`, `translation`, `dual`, `secondaryTranslation`, `song`, `card`, `stageIds`, `repeat`) |
| POST | `/api/queue/batch` | Ajoute un lot `{ "items": [...] }` en une écriture, sans dépasser 200 |
| DELETE | `/api/queue/:id?played=true` | Retire un élément ; `played=true` le conserve dans les éléments passés |
| DELETE | `/api/queue` | Vide le déroulé et le service chargé |
| PATCH | `/api/queue/reorder` | `{ "ids": [...] }` réordonne le déroulé |
| POST | `/api/queue/next` | Envoie le premier élément du déroulé et le retire |
| GET | `/api/history` | Historique (50 entrées) |
| DELETE | `/api/history` | Efface l’historique |

Exemple d’ajout d’un verset :

```json
POST /api/queue
{
  "ref": "Jean 3:16",
  "translation": "LSG",
  "dual": true,
  "secondaryTranslation": "KWK"
}
```

Un verset déjà présent est refusé sauf si `"repeat": true`. Un chant ou une carte peut être ajouté plusieurs fois.

## Services

| Méthode | Route | Rôle |
|---|---|---|
| GET | `/api/agendas` | Liste des services |
| GET | `/api/agendas/:id` | Service, chants manquants et problèmes de résolution |
| GET | `/api/agendas/:id/export` | Export JSON avec les chants cités |
| POST | `/api/agendas` | Crée un service (`name`, `items`, `description`, `startsAt`, `template`) |
| PUT | `/api/agendas/:id` | Modifie un service |
| DELETE | `/api/agendas/:id` | Supprime un service |
| POST | `/api/agendas/import` | Importe un ancien agenda JSON ou un bundle d’agenda |
| POST | `/api/agendas/:id/load` | Charge le service dans le déroulé (limite 200) |
| POST | `/api/session/service` | Reporte dans le service chargé l’ordre et les changements faits au Direct |
| GET | `/api/agendas/:id/file-info` | Nombre et taille des médias embarqués dans un futur `.vsct` |
| GET | `/api/agendas/:id/file` | Télécharge le service au format `.vsct` |
| POST | `/api/services/open` | Corps binaire `.vsct` ou `.json` ; renvoie un résumé et un jeton, sans rien écrire |
| POST | `/api/services/open/:token` | `{ "mode": "copy" \| "replace" }` ouvre le service après résumé |
| DELETE | `/api/services/open/:token` | Abandonne un fichier en attente |

Un `.vsct` est une archive ZIP contenant `service.json` et `medias/`. Un thème reçu perd `customHtml` et `customCss`.

## Envoi et affichage

| Méthode | Route | Rôle |
|---|---|---|
| POST | `/api/display` | Envoie un verset, un chant ou une carte au programme |
| POST | `/api/clear` | Écran noir (ou bascule avec `toggle`) ; `stageIds` limite aux sorties visées |
| POST | `/api/reset` | Vide le programme ou les sorties visées et libère le minuteur |
| POST | `/api/flip` | Bascule programme → noir → vide → dernier contenu |

Exemple :

```json
POST /api/display
{
  "ref": "Jean 3:16",
  "translation": "LSG",
  "dual": false,
  "stageIds": ["main"],
  "transition": "fade"
}
```

Pour un chant : `{ "ref": "", "translation": "", "dual": false, "song": { "id": "song-…", "slide": 0 } }`. Pour une carte : `{ "ref": "", "translation": "", "dual": false, "card": { "title": "Annonce", "text": "…" } }`.

## Sorties

| Méthode | Route | Rôle |
|---|---|---|
| GET | `/api/stages` | Registre, états composés et programme |
| POST | `/api/stages` | `{ "name": "…", "templateStageId": "…", "role": "public" \| "scene" \| "horloge" }` |
| PATCH | `/api/stages/:id` | Modifie nom, rôle, activation, thème, contenu, écran, sortie, NDI, écran Electron |
| DELETE | `/api/stages/:id` | Supprime une sortie (au moins une doit rester) |
| POST | `/api/stages/reorder` | `{ "ids": [...] }` |
| POST | `/api/stages/preview` | `{ "stageId": "…" }` choisit la sortie suivie par les moniteurs |
| POST | `/api/stages/live` | `{ "stageIds": [...] }` définit les sorties actives |
| POST | `/api/stages/:id/sync` | Renvoie l’état de la sortie à ses écrans |
| GET | `/api/stages/:id/theme?themeId=…` | Thème effectif et brouillon |
| POST | `/api/stages/:id/theme` | `{ "themeId": "…" }` applique un thème à la sortie |
| POST | `/api/stages/:id/theme/preview` | `{ "theme": {...}, "themeId": "…", "live": true }` prévisualise un thème |
| DELETE | `/api/stages/:id/theme/draft` | Abandonne le brouillon de thème de la sortie |
| GET | `/api/stages/:id/ndi` | État NDI de la sortie |
| PATCH | `/api/stages/:id/ndi` | `{ "enabled": true \| false }` |
| GET | `/api/monitor/state?stage=main` | État d’une sortie pour le moniteur |

Les rôles de sortie sont décrits dans [Guide utilisateur](guide-utilisateur.md#types-de-sorties). `contentOverride` accepte notamment `translation`, `dual`, `secondaryTranslation`, `layout`, `verses`, `songs` et `songLines`.

## Chants et recueils

| Méthode | Route | Rôle |
|---|---|---|
| GET | `/api/songs?q=…&songbook=…` | Recherche ou liste ; `songbook=aucun` cible les chants sans recueil |
| GET | `/api/songs/:id` | Fiche complète d’un chant |
| POST | `/api/songs` | Crée un chant |
| PUT | `/api/songs/:id` | Modifie un chant |
| DELETE | `/api/songs/:id` | Supprime un chant |
| POST | `/api/songs/import` | `{ "files": [{ "filename": "…", "content": "…" }] }` |
| GET | `/api/songs/usage?days=90` | Utilisation sur la période |
| GET | `/api/songs/usage.csv?days=90` | Export CSV compatible tableur français |
| GET | `/api/songs/easyworship` | Détecte EasyWorship sur le poste |
| POST | `/api/songs/easyworship` | Importe EasyWorship (sans fichier) ou deux fichiers `.db` concaténés avec `?songs=<taille>` |
| GET | `/api/songs/proposals` | Propositions du compagnon |
| DELETE | `/api/songs/proposals/:id` | Refuse une proposition |
| GET | `/api/songbooks` | Recueils et nombre de chants sans recueil |
| POST | `/api/songbooks` | Crée un recueil |
| GET | `/api/songbooks/:id` | Recueil et chants |
| PUT | `/api/songbooks/:id` | Modifie un recueil |
| DELETE | `/api/songbooks/:id` | Supprime un recueil sans supprimer ses chants |
| POST | `/api/songbooks/:id/songs` | `{ "songIds": [...] }` ajoute des chants |
| DELETE | `/api/songbooks/:id/songs/:songId` | Retire un chant du recueil |
| PUT | `/api/songs/:id/songbooks` | `{ "songbookIds": [...] }` remplace les recueils d’un chant |
| POST | `/api/songbooks/import?filename=…` | Corps binaire `.vpc` ou `.json` (recueil ou format `versecast-chants`) ; `skipped` liste les chants écartés |

Le corps d’un chant (`songBody`) contient `title`, `author`, `copyright`, `ccli`, `lyrics`, `arrangement`, `linesPerSlide` et éventuellement `timings`.

## Minuteur

| Méthode | Route | Rôle |
|---|---|---|
| GET | `/api/timer` | État du minuteur |
| PATCH | `/api/timer` | Modifie partiellement les réglages |
| POST | `/api/timer` | Exécute une action |

Actions acceptées par `POST /api/timer` :

- `{ "type": "start", "label": "…", "minutes": 10 }` ;
- `{ "type": "start-until", "label": "…", "time": "10:30" }` ;
- `{ "type": "start-up", "label": "…" }` ;
- `{ "type": "start-step", "stepId": "…" }` ;
- `{ "type": "next-step" }`, `pause`, `resume`, `stop`, `flash` ;
- `{ "type": "adjust", "minutes": -1 }`.

Les réglages incluent `display` (`hidden`, `full`, `corner`), `stageIds`, `onAir`, `hideAtZero`, `steps`, `autoNext`, `idealEnd` et `look`.

## Commandes, OBS et OSC

| Méthode | Route | Rôle |
|---|---|---|
| POST | `/api/command` | Exécute une commande de régie : `next`, `previous`, `black`, `clear`, `rundown`, `autoplay`, `slide`, `section`, `timer-toggle`, `timer-stop`, `timer-step`, `timer-add` |
| POST | `/api/autoplay` | Démarre le défilement d’un chant (`songId`, `slide`, `mode`, `seconds`, `loop`, `dual`, `stageIds`) |
| DELETE | `/api/autoplay` | Arrête le défilement |
| GET / PUT | `/api/osc` | Lit ou configure `{ "enabled": true, "port": 8765 }` |
| GET | `/api/obs` | Dernière connexion OBS connue (`host`, `port`, `hasPassword`) |
| POST | `/api/obs/scenes` | `{ "host": "127.0.0.1", "port": 4455, "password": "…" }` ; liste les scènes OBS et enregistre la connexion |
| POST | `/api/obs/source` | Crée ou met à jour une source Navigateur dans une scène OBS |

Adresses OSC : `/versecast/suivant`, `/versecast/precedent`, `/versecast/deroule`, `/versecast/diapositive`, `/versecast/partie`, `/versecast/noir`, `/versecast/vider`, `/versecast/defilement`, `/versecast/minuteur/pause`, `/versecast/minuteur/arret`, `/versecast/minuteur/etape`, `/versecast/minuteur/ajouter`.

## Catalogue

| Méthode | Route | Rôle |
|---|---|---|
| GET | `/api/catalog` | Manifeste, état installé et erreur éventuelle |
| POST | `/api/catalog/import` | `{ "songbooks": ["id"], "bibles": ["id"] }` télécharge et importe ; `?progress=1` renvoie l’avancement en NDJSON |

L’adresse du manifeste est `CATALOG_URL` (par défaut `https://versecast.tech/catalogue/`).

## Sauvegarde

| Méthode | Route | Rôle |
|---|---|---|
| GET | `/api/backup?folder=…` | Contenu à sauvegarder (chants, bibles, médias, services, réglages) et état du dossier choisi |
| POST | `/api/backup` | `{ "folder": "…", "categories": { "songs": "keep" \| "clean", … } }` écrit la sauvegarde et son manifeste |
| POST | `/api/backup/restore` | `{ "folder": "…", "categories": ["songs", …] }` copie d’abord les données actuelles dans un dossier de sécurité, puis restaure la sélection |

Le dossier contient `sauvegarde.json` (manifeste) et un sous-dossier par catégorie : `chants/`, `bibles/`, `medias/`, `services/`, `reglages/`. Les chemins viennent uniquement de ces noms fixes ; un dossier déjà rempli par d’autres fichiers, ou placé dans les données de VerseCast, est refusé.

`POST /api/backup?progress=1` et `POST /api/backup/restore?progress=1` répondent en NDJSON : une ligne `{ "type": "progress", "progress": { "task", "label", "fraction", "loaded?", "total?" } }` par avancement, puis `{ "type": "result", "result": … }` ou `{ "type": "error", "error": "…" }`.

## NDI et préférences

| Méthode | Route | Rôle |
|---|---|---|
| GET | `/api/ndi` | États NDI globaux et par sortie |
| POST | `/api/ndi` | `{ "enabled": true \| false }` |
| POST | `/api/ndi/runtime` | Rapport interne des processus NDI (état, télémétrie, erreur) |
| POST | `/api/ndi/info` | Informations du module NDI côté bureau |
| GET | `/api/preferences` | Préférences `ndiAutoStart` et `ndiEnabled` |
| PATCH | `/api/preferences` | Met à jour partiellement ces préférences |

## Compagnon

| Méthode | Route | Rôle |
|---|---|---|
| GET | `/api/companion/status` | Statut public du compagnon |
| POST | `/api/companion/setup` | Active/désactive ou régénère le PIN |
| POST | `/api/companion/login` | Connexion par PIN |
| POST | `/api/companion/local` | Session locale sans PIN (boucle locale) |
| POST | `/api/companion/logout` | Ferme la session |
| GET | `/api/companion/runtime` | Registre, états et programme |
| GET | `/api/companion/queue` | Déroulé |
| GET | `/api/companion/search?q=…&translation=LSG&limit=12` | Recherche biblique |
| GET | `/api/companion/songs?q=…&songbook=…` | Chants d’un recueil ou recherche |
| GET | `/api/companion/songbooks` | Recueils |
| GET | `/api/companion/songs/:id` | Diapositives d’un chant |
| POST | `/api/companion/proposals` | Propose un chant |
| POST | `/api/companion/preview` | Prépare un contenu sans le diffuser |
| POST | `/api/companion/display` | Diffuse un contenu |
| POST | `/api/companion/queue/next` | Envoie le premier élément du déroulé |
| POST | `/api/companion/clear` | Écran noir |
| POST | `/api/companion/reset` | Vide l’écran |
| POST | `/api/companion/flip` | Bascule l’affichage |

Les routes de données du compagnon (`runtime`, `queue`, `search`, `songs`, `songbooks`, `songs/:id`, `proposals`, `preview`, `display`, `queue/next`, `clear`, `reset`, `flip`) attendent `x-companion-token`. Les routes `status`, `setup`, `login`, `local` et `logout` n’exigent pas ce jeton.

## WebSocket

```text
ws://localhost:3847/ws
```

Le client envoie d’abord :

```json
{ "type": "client:hello", "payload": { "role": "renderer", "stageId": "main" } }
```

Rôles : `control`, `renderer`, `preview`, `monitor`, `companion`.

Messages serveur : `state:sync`, `display:verse`, `display:clear`, `display:black`, `display:flip`, `display:theme`, `stage:sync`, `stage:state`, `session:sync`, `song:next`, `timer:sync`, `autoplay:sync`, `proposals:sync`, `outputs:sync`, `ndi:state`, `ndi:stage:state`.

Les clients `renderer` et `monitor` sont filtrés par `stageId`. Le détail des types est dans `packages/shared/src/ws-messages.ts`.

## Voir aussi

- [Architecture](architecture.md)
- [Base de données](base-de-donnees.md)
- [Guide utilisateur](guide-utilisateur.md)
- `packages/server/src/routes/` pour les schémas et messages d’erreur exacts.
