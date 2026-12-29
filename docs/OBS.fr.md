# Guide OBS — VerseCast NDI

Ce guide décrit comment afficher une sortie VerseCast dans OBS Studio pour une diffusion locale ou en ligne. Pour les parcours généraux, voir le [guide utilisateur](guide-utilisateur.md).

NDI® is a registered trademark of Vizrt NDI AB. Plus d’informations sur [ndi.video](https://ndi.video/).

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

## Texte et caméra côte à côte

VerseCast peut n’occuper qu’un côté de l’image et laisser l’autre transparent pour la caméra.

1. Dans **Design**, choisissez la sortie envoyée à votre logiciel vidéo, puis le modèle **Texte et caméra à droite** (ou **à gauche**). Pour garder votre propre thème, réglez plutôt **Espace caméra** dans le panneau **Page**.
2. Choisissez la largeur de la caméra : un tiers, la moitié ou deux tiers.
3. Si un avertissement le propose, cliquez sur **Rendre la sortie transparente**. Enregistrez le thème.
4. Dans OBS ou vMix, placez VerseCast **au-dessus** de la caméra, en plein écran (1920 × 1080).
5. Placez la caméra à l’endroit indiqué dans **Espace caméra**, et recadrez-la pour qu’elle le remplisse sans se déformer. Dans OBS : clic droit sur la caméra → **Transformer** → **Modifier la transformation**.

| Largeur | Caméra à gauche | Caméra à droite | Taille |
|---------|-----------------|-----------------|--------|
| Un tiers | X 0 | X 1280 | 640 × 1080 |
| Moitié | X 0 | X 960 | 960 × 1080 |
| Deux tiers | X 0 | X 640 | 1280 × 1080 |

Le panneau reste affiché entre deux versets, pour que l’image ne change pas de composition. Pour l’enlever à vide, supprimez l’objet **Panneau** de l’onglet **Vide**.

Dans vMix, utilisez la sortie NDI de VerseCast ou une entrée **Web Browser** avec le lien transparent.

## Flouter la caméra derrière le texte

Le réglage **Flou derrière** de Design floute le fond et les objets dessinés dans VerseCast. Pour flouter l’image de fond elle-même, utilisez plutôt **Flou de l’image**. Aucun des deux ne peut flouter la caméra : VerseCast envoie seulement le texte et son cadre, sur fond transparent, et c’est OBS qui les pose sur l’image. Cela vaut pour le NDI comme pour la source Navigateur.

Le flou se fait donc dans OBS, avec l’extension gratuite [Composite Blur](https://github.com/FiniteSingularity/obs-composite-blur) :

1. Installez l’extension, puis redémarrez OBS.
2. Faites un clic droit sur la source de la **caméra** → **Filtres** → **+** → **Composite Blur**.
3. Réglez la force du flou.
4. Dans le masque d’effet (**Effect Mask**), choisissez **Source**, puis la source VerseCast.
5. Utilisez son canal alpha (**Alpha**) et augmentez le multiplicateur si le cadre est peu opaque.

Le flou suit alors le cadre de VerseCast et disparaît avec lui. La caméra et la source VerseCast doivent toutes deux remplir l’image et avoir le même format (16:9), sinon le flou est décalé.

Sans extension, augmentez l’opacité du cadre dans Design : le texte reste lisible sur toute image.

## Fondre un décor dans la caméra

Un **mode de fusion** choisi dans Design mélange les objets de VerseCast entre eux, jamais avec la caméra. OBS sait le faire pour une source entière : clic droit sur la source VerseCast → **Mode de fusion** → **Produit**, **Superposition**, etc.

Ce choix s’applique aussi au texte. Pour garder un texte net, créez deux sorties dans VerseCast, l’une avec le décor seul, l’autre avec le texte seul, et réglez la fusion d’OBS sur la première.

## Animer les textes dans OBS seulement

Une sortie transparente joue le profil d’animation **OBS** du thème, sans rien changer sur le grand écran. Dans **Design**, choisissez le profil **OBS**, réglez les entrées et les sorties, puis enregistrez.

- Une sortie **Chromakey** est opaque : choisissez **OBS** dans **Sorties → Animations**.
- Le volet et surtout le flou demandent plus de calcul. Si l’image saccade en NDI, préférez un fondu ou un glissement.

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

**Pas de flou derrière le texte** — C’est normal : VerseCast ne reçoit pas la caméra. Voir [Flouter la caméra derrière le texte](#flouter-la-camera-derriere-le-texte).

**OBS refuse la connexion WebSocket** — Activez le serveur dans OBS (**Outils → Paramètres du serveur WebSocket**) et vérifiez l’adresse, le port et le mot de passe.

**Accès réseau local** — Copiez les URLs depuis **Préférences → Appareils** ; les adresses alternatives sont proposées si un appareil ne se connecte pas.

Voir aussi [Dépannage](depannage.md) et [Guide OBS en créole](OBS.ht.md).
