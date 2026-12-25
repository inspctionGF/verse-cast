# VerseCast : notes pour les agents

- `DESIGN.md` fait autorité pour l'interface opérateur (`apps/control`). Rouge, vert et ambre sont réservés à Programme, Aperçu et Suivant.
- Texte de l'interface en français uniquement.
- Vérification : `npm run build -w @verse-cast/shared`, puis `npx tsc --noEmit -p <paquet>` pour `packages/server`, `apps/control`, `apps/renderer`, `apps/desktop`, puis `npx vite build` dans `apps/control`.
- Tests : `npm test` (serveur complet sur un dossier temporaire, aucune donnée réelle).
- `packages/shared` est consommé depuis `dist` : le recompiler après toute modification.
- `npm run dev` libère les ports 3847 à 3849 en arrêtant les processus qui les occupent.
- Pour tester sans toucher aux données réelles, lancer le serveur avec `PORT`, `SETTINGS_PATH`, `AGENDAS_PATH`, `SONGS_DB_PATH`, `TIMER_PATH`, `SESSION_PATH`, `CONTROL_DIST` et `RENDERER_DIST` pointant vers un dossier temporaire.
- `VerseOverlay.tsx`, `TimerOverlay.tsx`, `CanvasLayer.tsx`, `overlay-scenes.ts`, `useThemeWebFont.ts` et `useVerseCrossfade.ts` existent en double (`apps/control` et `apps/renderer`) : modifier les deux.
- better-sqlite3 (v13 et plus) embarque un binaire commun à Node et Electron : aucune recompilation. Le paquet bureau ne garde que ceux du système courant (`scripts/prepare-desktop-pack.mjs`).
- Chants : bibliothèque dans `songs.sqlite`, à côté de `settings.json`. Éditeur : `song-draft.ts` (modèle), `song-tidy.ts` (collage, RTF, LRC), `SongEditor.tsx`.
- Licence MIT/Apache-2.0 : ne copier aucun code de LyricDisplay (GPL-3.0) et ne jamais fusionner la branche `gpl/lyricdisplay-editor`, qui en contient. La GPL est incompatible avec la bibliothèque NDI embarquée.
- Thèmes : `ThemeConfig` décrit les versets, `theme.song` le style complet des chants (`null` = ils suivent les versets). Toujours passer par `resolveContentTheme` et `withContentTheme`. Pour effacer un champ dans un brouillon, envoyer `null` ou `[]` : `undefined` disparaît du JSON et l'ancienne valeur revient.
- Versets et chants partagent les mêmes modules (déroulé, agendas, historique, sorties, moniteur, télécommande) : toute nouvelle fonction doit traiter les deux. Ce qu'une sortie montre est décidé dans `StageManager.composeContent` (`contentOverride.verses` et `contentOverride.songs`). Déroulé et historique : `session.json` ; usage des chants : table `song_uses` de `songs.sqlite`.
- Canevas : `theme.canvas` (et `theme.song.canvas`) décrit un dessin libre en pixels 1920 × 1080 ; `null` garde la mise en page classique. Variables, conditions d'affichage, modèles et conversion d'un thème classique : `packages/shared/src/canvas.ts` ; géométrie : `canvas-geometry.ts`. Un nouveau champ d'objet doit aussi entrer dans `canvasSchema` (`routes/schemas.ts`), sinon le serveur l'efface.
- Types de sortie (`stage.role`) : `public`, `scene` (garde le texte en écran noir et reçoit `next`), `horloge` (ignore le programme). Un état `off` vient d'une sortie désactivée ; `publicBlack` signale l'écran noir du public.
