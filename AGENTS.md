# VerseCast : notes pour les agents

- `DESIGN.md` fait autorité pour l'interface opérateur (`apps/control`). Rouge, vert et ambre sont réservés à Programme, Aperçu et Suivant.
- Texte de l'interface en français uniquement.
- Vérification : `npm run build -w @verse-cast/shared`, puis `npx tsc --noEmit -p <paquet>` pour `packages/server`, `apps/control`, `apps/renderer`, `apps/desktop`, puis `npx vite build` dans `apps/control`.
- Tests : `npm test` (serveur complet sur un dossier temporaire, aucune donnée réelle).
- `packages/shared` est consommé depuis `dist` : le recompiler après toute modification.
- `npm run dev` libère les ports 3847 à 3849 en arrêtant les processus qui les occupent.
- Pour tester sans toucher aux données réelles, lancer le serveur avec `PORT`, `SETTINGS_PATH`, `AGENDAS_PATH`, `SONGS_DB_PATH`, `CONTROL_DIST` et `RENDERER_DIST` pointant vers un dossier temporaire.
- `VerseOverlay.tsx` et `useVerseCrossfade.ts` existent en double (`apps/control` et `apps/renderer`) : modifier les deux.
- better-sqlite3 : electron-builder écrase le binaire de `node_modules` avec la version Electron. Le serveur charge une copie par ABI de Node (`node_modules/.cache/verse-cast`), préparée par `npm run rebuild:sqlite`.
- Chants : bibliothèque dans `songs.sqlite`, à côté de `settings.json`. Module natif écrit sans code de LyricDisplay (GPL-3.0) : ne rien en copier, la licence de VerseCast est MIT/Apache-2.0.
