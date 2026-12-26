# Base de données et fichiers de données

VerseCast NDI n’utilise pas de serveur de base de données externe. Les données sont stockées dans des fichiers SQLite et JSON locaux. En développement, ils sont dans `data/` à la racine du dépôt. En application bureau empaquetée, la base biblique est livrée dans `resources/data/` et les données utilisateur sont dans le dossier utilisateur de l’application.

> **À CONFIRMER** : l’emplacement exact du dossier utilisateur dépend du système et de la configuration Electron. Sous Windows, il est accessible par **Aide → Dossier de données** dans l’application bureau ; il est généralement sous `%APPDATA%\VerseCast`.

## Emplacements

| Donnée | Développement | Application bureau empaquetée |
|---|---|---|
| Base biblique livrée | `data/bible.sqlite` | `resources/data/bible.sqlite` |
| Traductions importées | `bibles-imported.sqlite` à côté de `settings.json` | Dossier utilisateur |
| Chants, recueils, usages | `songs.sqlite` à côté de `settings.json` | Dossier utilisateur |
| Réglages, thèmes, sorties | `data/settings.json` | Dossier utilisateur |
| Services | `data/agendas/*.json` | Dossier utilisateur `agendas/` |
| Déroulé et historique | `data/session.json` | Dossier utilisateur |
| Minuteur | `data/timer.json` | Dossier utilisateur |
| Propositions de chants | `data/chants-proposes.json` | Dossier utilisateur |
| Médias importés | `data/assets/` | Dossier utilisateur `assets/` |
| Cache d’import biblique | `data/cache/` | Non utilisé au runtime |

Les chemins peuvent être déplacés avec les variables d’environnement décrites dans [Configuration](configuration.md).

## `bible.sqlite`

Base générée par `npm run db:import` à partir de `packages/bible-data/src/import.ts`. Elle est ouverte en lecture seule par `packages/server/src/db.ts` (`readonly: true`, `query_only = ON`).

### Tables

| Table | Colonnes principales | Rôle |
|---|---|---|
| `translations` | `id`, `code` (unique), `name`, `language` | Traductions disponibles (KJV, LSG, KWK, BSA) |
| `books` | `id`, `translation_id`, `book_order`, `name_fr`, `name_en`, `name_ht`, `abbr_fr`, `abbr_en`, `abbr_ht`, `chapter_count` | 66 livres par traduction, avec noms et abréviations trilingues |
| `verses` | `id`, `book_id`, `chapter`, `verse`, `text` | Versets ; contrainte unique `(book_id, chapter, verse)` |
| `verses_fts` | `text`, `reference`, `translation_code` | Index FTS5 sans contenu, tokenizer `unicode61 remove_diacritics 2` |

Relations : `books.translation_id` référence `translations.id` ; `verses.book_id` référence `books.id`. `verses_fts` est synchronisé avec les versets lors de l’import.

La base est livrée en journal rollback (`DELETE`) pour éviter les fichiers `-wal`/`-shm` dans un dossier en lecture seule comme `Program Files`.

## `bibles-imported.sqlite`

Base complémentaire créée au premier import d’une Bible depuis le catalogue ou un fichier `.vpc`/`.json`. Elle est fusionnée en lecture avec `bible.sqlite` par `db.ts`.

### Tables

| Table | Colonnes principales |
|---|---|
| `translations` | `id`, `code` (unique), `name`, `language`, `copyright`, `source`, `source_file`, `source_guid`, `imported_at` |
| `books` | `id`, `translation_id`, `book_order`, noms et abréviations FR/EN/HT, `chapter_count` |
| `verses` | `id`, `book_id`, `chapter`, `verse`, `text` |
| `verses_fts` | Index FTS5 sans contenu avec `contentless_delete=1` |

Les identifiants renvoyés par l’API pour les enregistrements de cette base sont décalés de `10 000 000` pour éviter les collisions avec la base livrée. La fusion utilise le code de traduction pour choisir la base source.

## `songs.sqlite`

Base de la bibliothèque de chants, créée automatiquement par `packages/server/src/songs/store.ts`. Elle est indépendante de `bible.sqlite`, car la base biblique peut être remplacée à chaque mise à jour.

### Tables

| Table | Colonnes principales | Rôle |
|---|---|---|
| `songs` | `id` (TEXT, clé primaire), `title`, `author`, `copyright`, `ccli`, `lyrics`, `arrangement`, `lines_per_slide`, `created_at`, `updated_at`, `timings` | Fiches de chants ; `arrangement` est une liste de sections séparées par des virgules ; `timings` est un JSON de minutage LRC |
| `songs_fts` | `id` (UNINDEXED), `title`, `author`, `lyrics` | Recherche plein texte des chants |
| `song_uses` | `song_id`, `title`, `author`, `copyright`, `ccli`, `used_at` | Historique d’utilisation pour le rapport CCLI ; un chant utilisé plusieurs fois dans une même fenêtre de 4 h ne compte qu’une fois |
| `songbooks` | `id`, `name`, `abbreviation`, `description`, `language`, `source`, `source_guid`, `source_file`, `created_at`, `updated_at` | Recueils ; `source` vaut `local` ou `catalog` |
| `songbook_songs` | `songbook_id`, `song_id`, `number`, `added_at` | Appartenance d’un chant à un recueil, avec numéro ; clé primaire `(songbook_id, song_id)` |

Index : `song_uses_by_song (song_id, used_at)`, `songbook_songs_by_song (song_id)`, `songbook_songs_by_book (songbook_id, number)`.

Un chant peut appartenir à plusieurs recueils. Supprimer un recueil retire ses liens mais conserve les chants. La colonne `timings` est ajoutée par `ALTER TABLE` si elle manque dans une base existante.

## Fichiers JSON

### `settings.json`

Fichier des réglages locaux, lu et écrit par `packages/server/src/settings/file.ts`. Il contient notamment :

- `customThemes`, `activeThemeId`, `themeDraft` ;
- `ndiAutoStart`, `ndiEnabled` ;
- `companionEnabled`, `companionPinHash`, `companionPinSalt` ;
- `stages`, `previewStageId`, `liveStageIds`, `stageThemeDrafts` ;
- `mediaKeys` ;
- `osc`, `obs`.

Les écritures passent par un fichier temporaire puis un renommage. En cas de fichier absent ou illisible, le serveur repart sur des réglages par défaut.

### `agendas/*.json`

Chaque service est un fichier JSON dont le nom est l’identifiant (`agenda-...json`). Le format est décrit par `packages/shared/src/agenda-types.ts` :

- `format: "versecast-agenda"`, `version: 1` ;
- `id`, `name`, `description`, `startsAt`, `template` ;
- `items[]` : versets, chants, cartes, parties (`kind: "section"`) ou temps (`kind: "step"`), avec `minutes`, `note`, `stageIds` éventuels ;
- `createdAt`, `updatedAt`.

Un service peut aussi être exporté au format `.vsct` (archive ZIP avec `service.json` et `medias/`) ou en `.json` compatible avec les anciens agendas.

### `session.json`

État de session de la régie, écrit par `SessionManager` :

- `queue` : déroulé en cours ;
- `played` : éléments déjà envoyés ;
- `service` : service chargé (`id`, `name`, `itemIds`) ;
- `history` : historique des contenus affichés ;
- `savedAt` : horodatage.

Au redémarrage, le déroulé n’est repris que s’il a moins de 12 heures. L’historique est conservé.

### `timer.json`

Contient `settings` (réglages du minuteur) et `run` (exécution en cours ou en pause). Un minuteur sans fin est oublié après 6 heures.

### `chants-proposes.json`

Liste des propositions de chants envoyées depuis le compagnon. Limite : 30 propositions en attente. Les entrées contiennent `id`, `title`, `lyrics`, `from` et `createdAt`.

### `assets/noms.json`

Associe chaque fichier importé dans `assets/` à son nom d’origine et, éventuellement, à son crédit média (`author`, `source`, `url`). Les fichiers sont renommés avec un identifiant unique pour ne jamais s’écraser.

## Catalogue et cache

- `catalogue/` est un dossier généré par `scripts/build-catalog.mjs` (manifeste `index.json`, dossiers `recueils/` et `bibles/`, archive ZIP). Il est ignoré par Git et destiné à être déployé sur le site du catalogue.
- `data/cache/` contient les réponses JSON téléchargées lors de `npm run db:import`. Il est ignoré par Git.

## Sauvegarde et restauration

Avant une sauvegarde ou une restauration :

1. fermez VerseCast et vérifiez qu’aucun serveur local ne tourne ;
2. copiez les fichiers et dossiers ci-dessus, en particulier `settings.json`, `songs.sqlite`, `agendas/`, `assets/`, `timer.json`, `session.json`, `bibles-imported.sqlite` et `chants-proposes.json` ;
3. pour une restauration, replacez-les aux mêmes chemins ou définissez les variables de chemin correspondantes ;
4. ne supprimez pas `bible.sqlite` pour « réparer » l’application : il est généré par `npm run db:import` et peut être reconstruit, mais les données utilisateur ne le sont pas.

**Ne pas exécuter de réinitialisation destructive** sur les bases de chants, les services ou les réglages sans sauvegarde et sans accord explicite. `npm run db:import` reconstruit uniquement la base biblique générée.

## Voir aussi

- [Configuration](configuration.md)
- [Déploiement](deploiement.md)
- [Dépannage](depannage.md)
- `AGENTS.md` pour les règles de sécurité des données.
