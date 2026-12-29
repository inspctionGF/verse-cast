# Site web VerseCast NDI — Notes et contenus

> Document de référence pour la conception et la rédaction du site web vitrine de **VerseCast NDI**.
> Source : PRD (`VerseCast_NDI_PRD.md`), fiche fonctionnelle (`docs/LANDING-PAGE.fr.md`), `README.md`, `RELEASE_NOTES.md`.
> **Éditeur :** Jean Kemy Morose · **Version produit :** 1.0.x · **Langue du site :** français (variantes créole / anglais en option).

---

## 1. Objectif du site

Le site web a un but unique et clair : **présenter VerseCast NDI et amener le visiteur à télécharger l'installateur Windows** (ou à réserver une démo / contacter pour un déploiement pilote).

Objectifs secondaires :

- Expliquer la valeur du produit aux églises haïtiennes et francophones (offline, NDI, créole).
- Rassurer sur le côté technique (intégration OBS, fonctionnement local, hors ligne).
- Servir de point d'entrée vers la documentation, le dépôt GitHub et le support.

**Cible principale :** opérateurs de projection, directeurs média, responsables IT paroissiaux, organisateurs de conférences.

---

## 2. Identité visuelle (alignée sur l'application)

Reprendre les jetons de design réels de l'application (`apps/control/src/index.css`) pour une cohérence parfaite entre le site et le produit.

### Palette — thème sombre (par défaut, à privilégier pour le site)

| Rôle | Couleur | Hex |
|------|---------|-----|
| Fond principal | Bleu nuit profond | `#0b1529` |
| Fond surélevé | Bleu nuit | `#0f1d38` |
| Surface / cartes | Bleu ardoise | `#132040` |
| Texte principal | Blanc cassé | `#e8ecf4` |
| Texte atténué | Gris bleuté | `rgba(232,236,244,0.58)` |
| **Accent (doré)** | **Or chaud** | **`#d4a054`** |
| Accent survol | Or clair | `#e0b06a` |
| Indicateur « Live » | Vert émeraude | `#34d399` |
| Alerte / danger | Rouge corail | `#f87171` |

### Palette — thème clair (variante optionnelle)

| Rôle | Hex |
|------|-----|
| Fond | `#f7f2ea` (crème chaud) |
| Surface | `#fffcf7` |
| Texte | `#1c2438` |
| Accent doré | `#b8832e` |

### Typographie

| Usage | Police |
|-------|--------|
| Titres / display | **Space Grotesk** ou **Playfair Display** (pour un ton plus solennel) |
| Corps de texte | **DM Sans** |
| Code / éléments techniques | **JetBrains Mono** |

> Polices déjà chargées dans l'app via `fonts.bunny.net` (alternative respectueuse de la vie privée à Google Fonts).

### Direction artistique

- Ambiance **sombre, premium, recueillie** : bleu nuit + or, comme les presets « Royal » / « Minuit » du Designer.
- Coins arrondis doux (`10–12 px`), ombres profondes, effets « glass » (flou d'arrière-plan) pour les barres et cartes.
- Accent doré réservé aux **CTA** et éléments clés (pas de surcharge).
- Visuels : captures réelles de l'overlay 1080p, du panneau opérateur, du Designer et de la sortie OBS.
- Icônes : jeu d'icônes en ligne cohérent (ex. Lucide), associées à chaque fonctionnalité (recherche, file, thèmes, réseau, NDI, écran).

---

## 3. Arborescence du site (sitemap)

| Page | Rôle | Priorité |
|------|------|----------|
| **Accueil** (`/`) | Page d'atterrissage principale, tout le pitch + CTA | P0 |
| **Fonctionnalités** (`/fonctionnalites`) | Détail complet des modules | P1 |
| **Téléchargement** (`/telechargement`) | Installateur Windows + prérequis | P0 |
| **Documentation** (`/docs`) | Liens vers guides (installation, OBS, checklist) | P1 |
| **Démo / Pilote** (`/pilote`) | Formulaire de contact pour églises pilotes | P2 |
| **À propos** (`/a-propos`) | Jean Kemy Morose, mission, licence open source | P2 |

> Une **landing page unique** (one-page) avec ancres peut suffire pour la v1 du site, avec les pages Téléchargement et Docs séparées.

---

## 4. Contenu de la page d'accueil (section par section)

### 4.1 En-tête / navigation

- Logo **VerseCast NDI** (à créer : symbole « verset + onde NDI » dans les tons or/bleu nuit).
- Liens : Fonctionnalités · Documentation · Pilote · GitHub.
- CTA principal en haut à droite : **« Télécharger »** (bouton doré).

### 4.2 Section héros (hero)

**Titre :**
> Tous les écrans du bâtiment. Un seul opérateur.

**Sous-titre :**
> VerseCast NDI projette vos versets bibliques en 1080p — en créole, français et anglais — vers OBS, NDI et tous vos écrans de scène. Sans câble, sans abonnement, et **100 % hors ligne** pendant le culte.

**Boutons :**
- Primaire : **« Télécharger pour Windows »**
- Secondaire : **« Voir les fonctionnalités »**

**Visuel :** capture de l'overlay verset 1080p (preset Royal) sur fond de scène, ou mockup du panneau opérateur.

**Bandeau de confiance (sous le héros) :**
> Compatible OBS Studio · ProPresenter · vMix · Wirecast — via NDI

### 4.3 Le problème (accroche émotionnelle)

> Les logiciels de projection existants sont chers, facturés en dollars, et **aucun ne propose le créole haïtien**. L'intégration NDI est souvent bloquée derrière des offres « Pro », et les solutions cloud lâchent dès que la connexion faiblit.

Trois points de douleur (cartes) :
1. **Pas de créole** — aucune solution majeure ne gère les traductions haïtiennes.
2. **Trop cher, trop complexe** — licences USD, configuration OBS manuelle ingérable.
3. **Dépendant d'Internet** — les outils cloud échouent en plein culte.

### 4.4 La solution / proposition de valeur

Reprendre le tableau de valeur de `docs/LANDING-PAGE.fr.md` :

| Avantage | Détail |
|----------|--------|
| **Rapide** | Recherche full-text, navigation livre/chapitre/verset, raccourcis clavier |
| **Multilingue natif** | LSG, KJV, KWK (créole haïtien complet) + mode bilingue à l'écran |
| **Professionnel** | Overlay 1920×1080, thèmes personnalisables, transitions fluides |
| **Connecté au réseau** | Panneau opérateur LAN, moniteur pasteur, compagnon téléphone, NDI |
| **Hors ligne** | Base biblique SQLite locale — aucune connexion requise en culte |
| **Gratuit & open source** | Licence GNU GPL version 3, installateur Windows inclus |

### 4.5 Fonctionnalités clés (grille de cartes)

Chaque carte : icône + titre + 1–2 phrases.

1. **Recherche instantanée** — Trouvez n'importe quel verset par référence (`Jean 3:16`) ou mot-clé, en moins de 5 secondes, dans une ou toutes les traductions.
2. **Mode bilingue** — Affichez simultanément deux traductions (ex. KWK + LSG) pour un public mixte.
3. **File d'attente & agendas** — Préparez jusqu'à 40 versets et chants à l'avance, sauvegardez des agendas de culte réutilisables.
4. **Thèmes & Designer** — Cinq presets intégrés + un éditeur visuel complet (typographie, fond, dégradé, filigrane, transitions).
5. **Sortie NDI 1080p** — Diffusez l'overlay comme source NDI découverte automatiquement sur le réseau local.
6. **Intégration OBS** — Capture de fenêtre ou source navigateur, thèmes chromakey et transparent inclus.
7. **Moniteur pasteur** — Écran de confiance en lecture seule, synchronisé en temps réel.
8. **Compagnon téléphone** — Contrôle mobile sécurisé par code PIN depuis n'importe quel appareil du LAN.
9. **Multi-écrans (Stages)** — Pilotez plusieurs sorties indépendantes avec un thème par écran.

### 4.6 Comment ça marche (flux en 3–4 étapes)

1. **Installez** l'application sur le PC de la régie (installateur Windows unique).
2. **Cherchez et préparez** vos versets dans le panneau opérateur.
3. **Diffusez** en un clic vers l'écran, OBS et le réseau via NDI.
4. **Restez hors ligne** — tout fonctionne en local, sans Internet pendant le culte.

> Schéma à illustrer : Régie → API WebSocket → Renderer 1080p → NDI / OBS / écrans.

### 4.7 Pour qui ? (personas)

- **Opérateur de projection** — cherche et diffuse sans quitter la régie.
- **Directeur média / technique** — intègre VerseCast dans OBS, NDI ou un flux navigateur.
- **Pasteur / prédicateur** — consulte le verset sur un moniteur de confiance.
- **Responsable IT paroissial** — installe une solution locale, sans abonnement cloud.
- **Organisateur de conférence** — prépare des agendas, personnalise l'identité visuelle.

### 4.8 Traductions disponibles

| Code | Langue | Statut |
|------|--------|--------|
| **LSG** | Français — Louis Segond | Inclus |
| **KJV** | Anglais — King James Version | Inclus |
| **KWK** | Créole haïtien (texte complet) | Inclus |

> Mettre en avant le **créole haïtien** comme différenciateur principal.

### 4.9 Performances / chiffres clés (preuves)

- **< 200 ms** de latence entre la saisie et l'écran.
- **1920 × 1080** px, 60 fps visés.
- **100 % hors ligne** après installation.
- **< 15 s** de démarrage à froid.
- Installateur **< 150 Mo**.

### 4.10 CTA final

> Prêt à projeter vos versets sur tous vos écrans ?
> **Téléchargez VerseCast NDI gratuitement** — installateur Windows, open source, sans abonnement.

Bouton doré : **« Télécharger pour Windows »** + lien secondaire « Lire le guide d'installation ».

### 4.11 Pied de page

- Logo + courte description.
- Colonnes : Produit (Fonctionnalités, Téléchargement) · Ressources (Documentation, GitHub, Issues) · Légal (Licence GNU GPL version 3). Mention obligatoire en pied de page : « NDI® is a registered trademark of Vizrt NDI AB », avec un lien vers ndi.video.
- Crédits : « Développé par Jean Kemy Morose · Textes bibliques LSG, KJV, KWK soumis aux droits de leurs éditeurs ».
- Mention : © 2026 Jean Kemy Morose.

---

## 5. Page Téléchargement

- Bouton principal : **`VerseCast-NDI-1.0.x-Setup.exe`** (récupérer la dernière version, cf. `RELEASE_NOTES.md`).
- Lien vers les **releases GitHub** (`github.com/inspctionGF/verse-cast`).
- **Prérequis** (depuis le PRD) :
  - Windows 10/11 (macOS 13+ envisagé).
  - CPU Intel Core i3 8ᵉ gén. ou équivalent.
  - ≥ 400 Mo de RAM disponible.
  - Réseau Ethernet 100 Mbps ou Wi-Fi 5 (pas d'IP statique requise).
- **Notes de version** : afficher le contenu de `RELEASE_NOTES.md` (Markdown formaté).
- Étapes post-installation : lancer l'app, ouvrir OBS, ajouter une capture de fenêtre — renvoyer vers `docs/OBS.fr.md`.

---

## 6. Page Documentation

Lier les guides existants du dépôt :

| Document | Description |
|----------|-------------|
| `docs/INSTALLATION.fr.md` / `.ht.md` | Installation (français / créole) |
| `docs/OBS.fr.md` / `.ht.md` | Intégration OBS |
| `docs/CHECKLIST-PILOTE.fr.md` | Checklist de déploiement en église |
| `docs/REFS-KWK-QA.md` | Validation des références créoles |

---

## 7. Ton et style éditorial

- **Langue : français**, textes **justifiés** sur le site (sauf cartes : alignées à gauche), conformément aux conventions du projet.
- Ton **clair, chaleureux, professionnel** — parler à des bénévoles d'église, pas à des ingénieurs.
- Éviter le jargon ; expliquer « NDI » simplement (« diffusez l'image sur le réseau, sans câble vidéo »).
- Mettre en avant les valeurs : **gratuit, local, hors ligne, créole**.
- Attention à l'**encodage** : accents français corrects (é, è, à, ç…), pas de caractères cassés.

---

## 8. Recommandations techniques (site web)

> À confirmer selon les préférences de l'équipe. Le dépôt est déjà un monorepo npm (React + Vite + TypeScript).

- **Stack suggérée :** Next.js (App Router) ou Astro pour un site vitrine rapide et bien référencé, en TypeScript.
- **Style :** Tailwind CSS (déjà utilisé dans `apps/control`) avec les jetons de couleur ci-dessus.
- **Hébergement :** Vercel (déploiement statique/SSG, previews automatiques).
- **Composants :** réutiliser l'esthétique « glass » et les arrondis du produit.
- **Performance :** images optimisées (captures de l'app), polices via `fonts.bunny.net`, score Lighthouse élevé.
- **Accessibilité :** contraste suffisant (texte clair sur fond nuit), navigation clavier, attributs `alt`.
- **Responsive :** mobile-first (beaucoup de visiteurs sur téléphone).

---

## 9. SEO et métadonnées

- **Titre :** « VerseCast NDI — Projection de versets bibliques en créole, français et anglais ».
- **Description :** « Logiciel local et gratuit pour projeter des versets en 1080p vers OBS et NDI. Créole haïtien, français, anglais. Hors ligne, sans abonnement. »
- **Mots-clés :** projection versets, église, NDI, OBS, créole haïtien, ProPresenter alternative, logiciel culte gratuit.
- **Open Graph / Twitter Card :** visuel de l'overlay 1080p + logo.
- **Langues :** balises `hreflang` si versions créole / anglais ajoutées.
- **Localisation cible :** Haïti, diaspora haïtienne, Caraïbes francophones.

---

## 10. Ressources / visuels à produire

- [ ] Logo VerseCast NDI (versions claire et sombre, favicon).
- [ ] Capture de l'overlay 1080p (presets Royal, Minuit, Recueillement).
- [ ] Capture du panneau opérateur (régie).
- [ ] Capture de l'éditeur Designer.
- [ ] Capture de l'intégration OBS (source de capture).
- [ ] Mockup du moniteur pasteur sur tablette et du compagnon téléphone.
- [ ] Schéma du flux de données (Régie → NDI / OBS / écrans).
- [ ] Courte vidéo de démonstration (15–30 s) — optionnelle mais recommandée.
- [ ] Tutoriel vidéo en créole (mentionné dans le plan pilote du PRD).

---

## 11. Ce qu'il ne faut PAS promettre (v1.0)

Pour cadrer les attentes sur le site :

- Pas de paroles de chants / hymnes.
- Pas de synchronisation cloud multi-campus.
- Pas d'application mobile native (le **compagnon web** couvre le mobile).
- Pas de plans de lecture ni de contenus éducatifs.
- Pas d'encodeur NDI matériel dédié.
- Pas d'intégration YouTube/Facebook (déléguée à OBS en aval).

---

## 12. Feuille de route (à teaser sur le site, section « Bientôt »)

- Module paroles de chants / hymnes avec même sortie NDI.
- Application opérateur sur tablette.
- Intégration NDI native (sans OBS).
- Synchronisation multi-campus.
- Suggestion de versets assistée par IA (speech-to-text).
- Import de traductions personnalisées.

---

*Document de cadrage du site web · VerseCast NDI · Jean Kemy Morose · 2026*
