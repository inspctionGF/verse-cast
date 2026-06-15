# VerseCast NDI

Plateforme de projection de versets bibliques en **1080p** pour églises haïtiennes et francophones, avec sortie OBS/NDI.

**Version :** 1.0.0

## Aperçu

VerseCast NDI est une plateforme locale de projection de versets bibliques en 1080p, conçue pour les églises haïtiennes et francophones. Elle diffuse les versets en temps réel vers OBS, NDI et les écrans de scène, sans dépendance Internet pendant le culte.

Un opérateur, un ordinateur portable, tous les écrans du bâtiment — versets en direct en créole, français et anglais, poussés vers OBS et la scène via NDI.

## Fonctionnalités clés

- Recherche full-text et navigation livre / chapitre / verset
- Traductions **LSG**, **KJV**, **KWK** (créole haïtien complet)
- Mode bilingue, file d'attente (20), historique (50)
- Thèmes visuels + éditeur custom (fond, dégradé, filigrane)
- Panneau opérateur web + moniteur pasteur + fenêtre sortie OBS
- Application bureau Windows (installateur NSIS)
- Fonctionnement 100 % hors ligne après installation

## Crédits

| Rôle | Détail |
|------|--------|
| **Développement** | IGF Digital — conception, développement et maintenance |
| **Textes bibliques** | LSG, KJV, KWK — soumis aux droits respectifs de leurs éditeurs |
| **Composants open source** | React, Electron, Fastify, SQLite et autres — voir `package.json` |
| **Licence logicielle** | Double licence MIT ou Apache 2.0 (au choix) |

## Support

- **Documentation** : [docs/](docs/) (installation, OBS, checklist pilote)
- **Dépôt GitHub** : [github.com/inspctionGF/verse-cast](https://github.com/inspctionGF/verse-cast)
- **Signaler un problème** : [Issues GitHub](https://github.com/inspctionGF/verse-cast/issues)
- **Assistance** : contactez l'équipe IGF Digital

Dans l'application, ouvrez **Préférences → À propos** pour consulter ces informations directement dans le panneau opérateur.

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
