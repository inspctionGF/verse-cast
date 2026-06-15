# Installation — VerseCast NDI

VerseCast NDI est une plateforme locale de projection de versets bibliques en 1080p, conçue pour les églises francophones et haïtiennes.

## Prérequis

- **Node.js** 20 ou plus récent
- **npm** 10+
- **Windows 10/11** ou **macOS** (Linux en mode développement)
- Environ **500 Mo** d'espace disque (base biblique incluse)

## Installation développeur

```bash
git clone https://github.com/votre-org/verse-cast.git
cd verse-cast
npm install
npm run db:import
npm run dev
```

### URLs en développement

| Service | URL |
|---|---|
| Panneau opérateur | http://localhost:3848 |
| Sortie 1080p | http://localhost:3849/output/ |
| Moniteur scène | http://localhost:3848/monitor |
| API | http://localhost:3847 |

## Installation production (serveur unifié)

```bash
npm install
npm run db:import
npm run build
npm start
```

Toutes les interfaces sont servies sur le port **3847** :

- Contrôle : http://localhost:3847/
- Sortie : http://localhost:3847/output/
- Moniteur : http://localhost:3847/monitor

## Accès réseau local (LAN)

Le serveur écoute sur `0.0.0.0`. Les autres postes du réseau peuvent ouvrir le panneau opérateur via l'adresse IP affichée dans **OBS / NDI → Accès LAN** du tableau de bord.

Exemple : `http://192.168.1.42:3847/`

## Installateur Windows (v1.0)

Pour les églises sans environnement de développement :

```bash
npm run dist:desktop
```

Le fichier `VerseCast-NDI-1.0.0-Setup.exe` se trouve dans `apps/desktop/release/`.

Après installation :
- Lancez **VerseCast NDI** depuis le menu Démarrer
- Deux fenêtres s'ouvrent : **Contrôle** et **Sortie OBS**
- Guide créole : [INSTALLATION.ht.md](INSTALLATION.ht.md)

## Application bureau (développement)

Pour une fenêtre de sortie dédiée OBS (1920×1080, sans bordure) :

**Étape 1 —** Lancez le serveur et les apps en dev :

```bash
npm run dev
```

**Étape 2 —** Lancez l'application bureau (ou tout en une commande) :

```bash
npm run dev:desktop
# ou
npm run dev:all
```

L'application bureau ouvre **deux fenêtres** :
- **Contrôle** — panneau opérateur complet (recherche, file, thèmes)
- **Sortie OBS** — écran 1080p « En attente d'un verset » jusqu'à ce qu'un verset soit affiché

> La fenêtre « Sortie OBS » est normale quand elle est vide : affichez un verset depuis le panneau **Contrôle**.

Pour n'ouvrir que la sortie OBS (capture fenêtre) :  
`VERSE_CAST_OUTPUT_ONLY=1 npm run dev -w @verse-cast/desktop`

### Mode autonome (sans dev)

Après un build complet :

```bash
npm run build
npm run start -w @verse-cast/desktop
```

Le serveur intégré démarre sur le port 3847 et sert la sortie depuis `/output/`.

Pour un package installable Windows :

```bash
npm run dist:desktop
```

Le fichier `.exe` se trouve dans `apps/desktop/release/`.

## Base biblique

| Code | Traduction | Statut |
|---|---|---|
| LSG | Louis Segond (FR) | Complet (~31 000 versets) |
| KJV | King James (EN) | Complet |
| KWK | Créole haïtien (1985) | Complet (~31 000 versets) |

Réimport : `npm run db:import`

## Dépannage

**Port VerseCast occupé (3847–3849)** — Exécutez `npm run ports:free`, puis relancez. Le script `predev` le fait automatiquement avant `npm run dev`.

**Tout en une commande** — `npm run dev:all` démarre serveur, contrôle, renderer et fenêtre bureau.

**Recherche sans résultat** — Vérifiez que `data/bible.sqlite` existe (`npm run db:import`).

**WebSocket hors ligne** — Le serveur backend doit être actif sur le port 3847.

## Support

Pour toute assistance, contactez l'équipe IGF Digital.
