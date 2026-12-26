# Guide OBS — VerseCast NDI

Ce guide décrit comment afficher une sortie VerseCast dans OBS Studio pour une diffusion locale ou en ligne. Pour les parcours généraux, voir le [guide utilisateur](guide-utilisateur.md).

## Méthode 1 — Source Navigateur transparente (recommandée)

1. Lancez VerseCast : application bureau, ou `npm run dev` en développement.
2. Dans le panneau opérateur, ouvrez **Liens** (bouton **Appareils et liens**) et copiez l’URL d’une sortie, ou utilisez **Sorties → Copier le lien pour OBS**.
   - En production unifiée : `http://localhost:3847/output/?stage=stream&transparent=1`
   - En développement : `http://localhost:3849/output/?stage=stream&transparent=1`
   - L’URL exacte dépend de la sortie et de son réglage **Fond transparent**.
3. Dans **OBS Studio** → **Sources** → **+** → **Navigateur**.
4. Collez l’URL, largeur **1920**, hauteur **1080**.
5. Cochez **Redémarrer la source si elle devient active** si vous souhaitez qu’OBS recharge la page quand la source redevient visible.

Vous pouvez aussi laisser VerseCast créer la source : dans **Sorties**, ouvrez le dialogue **Ajouter à OBS** (serveur WebSocket OBS), choisissez la scène et cliquez **Créer la source**.

## Méthode 2 — Chromakey

Si la transparence pose problème sur votre PC :

1. Dans VerseCast, sélectionnez le thème **Chromakey OBS** pour la sortie concernée.
2. Source Navigateur : l’URL de la sortie sans `transparent=1` (par exemple `http://localhost:3847/output/?stage=stream`).
3. Dans OBS, ajoutez le filtre **Chroma Key** sur la source, couleur vert `#00FF00`.

## Méthode 3 — Capture de fenêtre (bureau)

1. Dans l’application bureau, ouvrez la fenêtre de sortie depuis **Sorties → Ouvrir la sortie** ou par l’URL de sortie.
2. Dans OBS : **Sources → Capture de fenêtre** → choisissez la fenêtre VerseCast correspondante.
3. La sortie est conçue en 1920 × 1080 ; vérifiez le cadrage dans OBS.

> Par défaut, l’application bureau ouvre la fenêtre **Contrôle** ; les sorties sont préparées en arrière-plan ou servies par URL. La fenêtre de sortie ne s’ouvre pas automatiquement sauf demande explicite.

## Méthode 4 — NDI natif (application bureau)

1. Installez le runtime NDI / **NDI Tools** sur le poste de régie (voir [Dépannage](depannage.md) si le module ne démarre pas).
2. Dans **Préférences → NDI**, activez **Envoyer les sorties en NDI**.
3. Les sorties dont le NDI est activé apparaissent sur le réseau. Les noms par défaut sont :
   - **VerseCast-Main** — grand écran ;
   - **VerseCast-LowerThird** — sortie OBS/Stream transparente.
4. Sur un autre poste du réseau, ajoutez une source **NDI** dans OBS ou vMix et sélectionnez la source voulue.
5. Si une source manque, cliquez **Relancer** dans les préférences, puis rafraîchissez la liste OBS. Utilisez **Réinitialiser** si nécessaire.

Chaque sortie NDI a son propre processus et peut être relancée indépendamment. Les noms NDI doivent être uniques.

> **Fallback** : si le module NDI n’est pas disponible, utilisez une source Navigateur transparente, le thème Chromakey ou une capture de fenêtre.

## Scène type pour un culte

| Couche | Source | Description |
|---|---|---|
| 1 (bas) | Fond vidéo / caméra | Flux principal |
| 2 | VerseCast (transparent ou chromakey) | Verset ou chant superposé |
| 3 (haut) | Logo église | PNG transparent |

Utilisez le bouton **Écran noir** ou la touche **B** / **Échap** pour masquer instantanément le contenu du public.

## Moniteur de confiance

Copiez l’URL **Moniteur pasteur** depuis **Préférences → Appareils** (ou **Liens**), ou ouvrez `/monitor` sur un écran secondaire ou une tablette du réseau local. Le moniteur garde le dernier texte en écran noir pour l’équipe.

## Raccourcis opérateur

| Touche | Action |
|---|---|
| `Entrée` | Envoyer l’aperçu au programme |
| `N`, `Espace` | Suivant : diapositive du chant, puis déroulé |
| `Échap`, `B`, `.` | Écran noir / retour |
| `Q` | Ajouter l’aperçu au déroulé |
| `C`, `F` | Transition coupe ou fondu |
| `Ctrl+K` | Rechercher ou lancer une commande |
| `?` | Aide des raccourcis |

La liste complète est dans [Guide utilisateur](guide-utilisateur.md#raccourcis-clavier).

## Dépannage OBS

**Écran noir** — Vérifiez que la sortie est active, que le serveur répond sur le port `3847` et que l’URL contient le bon `stage`.

**Bandes noires ou fond opaque** — Utilisez une sortie avec **Fond transparent** et `?transparent=1`, ou le thème Chromakey.

**NDI invisible** — Vérifiez le runtime NDI / NDI Tools, le pare-feu, l’activation NDI dans **Préférences → NDI**, l’activation NDI de la sortie et l’unicité du nom de source.

**OBS refuse la connexion WebSocket** — Activez le serveur dans OBS (**Outils → Paramètres du serveur WebSocket**) et vérifiez l’adresse, le port et le mot de passe.

**Accès réseau local** — Copiez les URLs depuis **Préférences → Appareils** ; les adresses alternatives sont proposées si un appareil ne se connecte pas.

Voir aussi [Dépannage](depannage.md) et [Guide OBS en créole](OBS.ht.md).
