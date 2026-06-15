# Guide OBS — VerseCast NDI

Ce guide décrit comment capturer la sortie VerseCast dans OBS Studio pour diffusion locale ou en ligne.

## Méthode 1 — Source Navigateur transparente (recommandée)

Idéale pour superposer les versets sans bandes noires.

1. Lancez VerseCast (`npm run dev:desktop` ou l'installateur).
2. Dans le panneau opérateur, ouvrez **Liens régie** et copiez l'URL **Overlay OBS (transparent)**.
   - Exemple : `http://localhost:3847/output/?transparent=1`
3. Dans **OBS Studio** → Sources → **+** → **Navigateur**.
4. Collez l'URL, largeur **1920**, hauteur **1080**.
5. Cochez **Redémarrer la source si elle devient active**.

## Méthode 2 — Chromakey

Si la transparence pose problème sur votre PC :

1. Dans VerseCast, sélectionnez le thème **Chromakey OBS**.
2. Source Navigateur : `http://localhost:3847/output/` (sans paramètre transparent).
3. Dans OBS, ajoutez le filtre **Chroma Key** sur la source (couleur vert `#00FF00`).

## Méthode 3 — Capture de fenêtre (bureau)

1. Lancez VerseCast Desktop — la fenêtre **Sortie OBS** s'ouvre en 1920×1080.
2. OBS → Sources → **Capture de fenêtre** → fenêtre VerseCast Sortie.

## Méthode 4 — NDI natif (VerseCast Desktop)

1. Installez le [SDK NDI](https://ndi.video/) sur le PC opérateur.
2. Dans **Préférences → NDI**, activez **Activer le NDI**.
3. Deux sources apparaissent sur le réseau :
   - **VerseCast-Main** — grand écran (plein écran)
   - **VerseCast-LowerThird** — stage OBS / Stream (lower third transparent)
4. Sur un autre poste du réseau, ajoutez une source **NDI** dans OBS ou vMix et sélectionnez la source voulue.
5. Si une source manque, cliquez sur **Relancer NDI** dans les préférences puis rafraîchissez la liste OBS.

> **Fallback** : si le module NDI n'est pas disponible, utilisez obs-ndi avec capture de fenêtre ou la source Navigateur transparente (`/output/?stage=stream&transparent=1`).

## Scène type pour un culte

| Couche | Source | Description |
|---|---|---|
| 1 (bas) | Fond vidéo / caméra | Flux principal |
| 2 | VerseCast (transparent ou chromakey) | Verset superposé |
| 3 (haut) | Logo église | PNG transparent |

Utilisez **Kache écran** (touche **B** ou **Échap**) pour masquer instantanément le verset.

## Moniteur de confiance

Copiez l'URL **Moniteur pasteur** depuis **Liens régie**, ou ouvrez `/monitor` sur un écran secondaire.

## Raccourcis opérateur

| Touche | Action |
|---|---|
| Entrée | Voyé live |
| Espace | Verset suivant (file) |
| Échap | Kache écran (noir) |
| B | Kache écran |
| Q | Ajouter à la file |
| N | Suivant dans la file |
| ↑ / ↓ | Naviguer dans les résultats |
| Ctrl+K | Focus recherche |

## Bouton Basculer

Le bouton **Basculer** enchaîne : verset live → écran noir → vide → restauration du dernier verset.

## Dépannage OBS

**Écran noir** — Vérifiez l'indicateur **Live** vert et que le serveur répond sur le port **3847**.

**Bandes noires** — Utilisez `?transparent=1` ou le thème Chromakey.

**NDI invisible** — SDK NDI installé, pare-feu autorise NDI, VerseCast Desktop actif avec NDI coché.

**Accès LAN** — Copiez les URLs depuis **Liens régie** (QR moniteur disponible).
