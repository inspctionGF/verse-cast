# VerseCast NDI

Plateforme de projection de versets bibliques en **1080p** pour églises haïtiennes et francophones, avec sortie OBS/NDI.

**Version :** 1.0.0

## Fonctionnalités

- Recherche full-text et navigation livre/chapitre/verset
- Traductions **LSG**, **KJV**, **KWK** (créole haïtien complet)
- Mode bilingue, file d'attente (20), historique (50)
- Thèmes visuels + éditeur custom (fond, dégradé, filigrane)
- Panneau opérateur web + moniteur pasteur + fenêtre sortie OBS
- Application bureau Windows (installateur NSIS)

## Démarrage développeur

```bash
npm install
npm run db:import
npm run dev
```

- Contrôle : http://localhost:3848
- Sortie : http://localhost:3849/output/
- Moniteur : http://localhost:3848/monitor
- API : http://localhost:3847

Tout-en-un avec fenêtre bureau :

```bash
npm run dev:all
```

## Production

```bash
npm run build
npm start
```

Installateur Windows :

```bash
npm run dist:desktop
```

## Documentation

| Document | Langue |
|----------|--------|
| [INSTALLATION.fr.md](docs/INSTALLATION.fr.md) | Français |
| [INSTALLATION.ht.md](docs/INSTALLATION.ht.md) | Créole |
| [OBS.fr.md](docs/OBS.fr.md) | Français |
| [OBS.ht.md](docs/OBS.ht.md) | Créole |
| [CHECKLIST-PILOTE.fr.md](docs/CHECKLIST-PILOTE.fr.md) | QA pilote |
| [REFS-KWK-QA.md](docs/REFS-KWK-QA.md) | Validation KWK |

## Structure

```
verse-cast/
├── apps/control/     # UI opérateur (React)
├── apps/renderer/    # Sortie 1080p
├── apps/desktop/     # Electron + installateur
├── packages/server/  # API Fastify + WebSocket
├── packages/shared/  # Types partagés
└── packages/bible-data/
```

## Licence

VerseCast NDI est distribué sous **double licence** : vous pouvez choisir l'une ou l'autre des licences suivantes :

- [MIT](LICENSE-MIT)
- [Apache 2.0](LICENSE-APACHE)

Voir le fichier [LICENSE](LICENSE) pour les détails. Copyright © 2026 IGF Digital.
