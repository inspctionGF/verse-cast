# Glossaire

| Terme | Définition |
|---|---|
| **Agenda / Service** | Déroulé de culte enregistré : parties, temps, versets, chants, annonces et médias. Le code et l’API utilisent encore le mot « agenda ». |
| **Aperçu** | Contenu préparé par l’opérateur mais pas encore envoyé au programme. Affiché dans le moniteur d’aperçu. |
| **API** | Interface HTTP du serveur, sous `/api/...`, utilisée par le panneau de contrôle, le renderer, le compagnon et les scripts. |
| **Application bureau** | Application Electron (`apps/desktop`) qui embarque le serveur, les fenêtres, NDI, les mises à jour et l’ouverture des `.vsct`. |
| **Canevas** | Dessin libre d’un thème en pixels 1920 × 1080 : objets, textes, formes, images et conditions d’affichage. |
| **Carte** | Contenu de service ou de déroulé qui est une annonce (titre et texte) ou un média plein écran. |
| **CCLI** | Organisme de licence de chants ; VerseCast suit l’utilisation des chants et exporte un rapport CSV avec le numéro CCLI. |
| **Clicker** | Télécommande de présentation qui envoie page suivante / précédente. |
| **Compagnon** | Interface téléphone (`/companion`) protégée par un PIN, qui permet de piloter la régie. |
| **Coupe / Fondu** | Transitions d’envoi : coupe immédiate (`C`) ou fondu (`F`) selon le thème. |
| **Déroulé** | File des contenus à envoyer au programme, limitée à 200 éléments. |
| **Direct** | Mode où chaque clic envoie immédiatement au programme. Aussi nom de l’espace de régie (`Ctrl+1`). |
| **Dock** | Panneau `/dock` utilisable comme dock de navigateur OBS, réservé aux connexions locales. |
| **EasyWorship** | Logiciel de projection concurrent ; VerseCast importe ses chants depuis une copie de `Songs.db` et `SongWords.db`. |
| **Écran noir** | Masque le public sans effacer le contenu ; les rôles `scene` et `horloge` conservent leur affichage interne. |
| **FTS5** | Extension SQLite de recherche plein texte utilisée pour les versets et les chants. |
| **Hôte NDI** | Processus séparé lancé par l’application bureau pour dessiner et envoyer une sortie NDI. |
| **LRC** | Format de paroles avec minutage ; VerseCast l’importe et peut s’en servir pour le défilement automatique. |
| **`.ldsong`** | Format texte structuré de chant avec en-têtes et sections. |
| **`.ldsch`** | Format de programme de minuteur importable par VerseCast. |
| **Moniteur pasteur** | Page `/monitor` qui montre le texte à l’antenne, la suite et le minuteur à l’équipe. |
| **NDI** | Network Device Interface : protocole de transport vidéo sur réseau local utilisé pour publier les sorties vers OBS, vMix ou un mélangeur. |
| **OBS** | OBS Studio, logiciel de diffusion ; VerseCast s’y intègre par source Navigateur, Chroma Key, fenêtre ou NDI. |
| **`onAir`** | Liste des sorties occupées par le minuteur ; un nouvel envoi vers une sortie l’en retire. |
| **OSC** | Open Sound Control : protocole UDP de commande utilisé par des consoles et outils comme TouchOSC ou QLab. |
| **PIN** | Code à 6 chiffres du compagnon, stocké sous forme de hash salé. |
| **Programme** | Contenu actuellement à l’antenne. |
| **Renderer** | Application `apps/renderer` qui affiche une sortie 1920 × 1080. |
| **REST** | Interface HTTP à base de méthodes GET/POST/PUT/PATCH/DELETE utilisée par l’API. |
| **Retour scène** | Rôle de sortie qui garde le texte et la suite même en écran noir. |
| **Rôle de sortie** | Comportement d’une sortie : `public`, `scene` ou `horloge`. Ce n’est pas un rôle utilisateur. |
| **Service** | Voir **Agenda / Service**. |
| **Sortie / Stage** | Canal d’affichage configurable (jusqu’à 6) : écran public, OBS/Stream, retour scène, horloge, etc. |
| **SQLite** | Base de données locale fichier utilisée pour la Bible, les chants et les traductions importées. |
| **Studio** | Mode où un clic prépare l’aperçu sans diffuser. |
| **Thème** | Ensemble de styles pour les versets et éventuellement les chants : polices, couleurs, fond, transitions, canevas. |
| **`.vpc`** | Archive de recueil ou de Bible importable (ZIP, éventuellement chiffrée WinZip AES-256). |
| **`.vsct`** | Archive ZIP de service VerseCast (`service.json` + `medias/`). |
| **Watchdog** | Mécanisme de l’application bureau qui relance le serveur local jusqu’à trois fois s’il s’arrête. |
| **WebSocket** | Canal bidirectionnel persistant `/ws` qui pousse les états de régie aux interfaces. |
