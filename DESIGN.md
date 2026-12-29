# VerseCast — Direction artistique « Régie »

> Refonte complète de l'interface de contrôle, pensée comme une console de régie broadcast.
> Références : ProPresenter, OBS Studio (mode studio), vMix, Blackmagic ATEM, DaVinci Resolve.
> Ce document fait autorité pour toute l'interface opérateur (`apps/control`). Le renderer (`apps/renderer`) et les thèmes d'affichage ne sont pas concernés.

---

## 1. Intention

### 1.1 Le problème

L'interface actuelle est une **application web élégante** : panneaux en verre dépoli, dégradés dorés, rayons généreux. C'est agréable en répétition, mais en plein culte l'opérateur a besoin d'autre chose :

- savoir **en un regard** ce qui est à l'antenne et ce qui va l'être ;
- agir **sans viser** (raccourcis, grandes cibles, positions fixes) ;
- ne jamais douter de l'état d'une sortie (Grand écran, OBS, NDI).

### 1.2 Le concept : la régie

VerseCast devient un **instrument**, pas une page. Le modèle mental est celui d'une table de mixage vidéo :

| Zone | Rôle | Équivalent |
| --- | --- | --- |
| **Aperçu** | Ce qui est préparé, invisible au public | Preview (ATEM, OBS mode studio) |
| **Programme** | Ce que le public voit maintenant | Program |
| **Envoyer** | Le geste qui fait passer l'Aperçu au Programme | TAKE / Transition |
| **Grille** | Les versets disponibles sous forme de diapositives | Slide grid (ProPresenter) |
| **Déroulé** | L'ordre prévu du culte | Playlist (ProPresenter), Rundown (vMix) |
| **Multiview** | L'état de chaque sortie en parallèle | Multiview (ATEM) |
| **Inspecteur** | Les propriétés de l'élément sélectionné | Inspector (Resolve) |

### 1.3 Ce qui doit rester en mémoire

**Le tally.** Rouge = à l'antenne, vert = en aperçu, ambre = prochain. Ces trois couleurs sont réservées, elles n'apparaissent nulle part ailleurs. Un opérateur qui a déjà touché une régie comprend l'écran sans formation.

### 1.4 Principes

1. **L'état avant la décoration.** Chaque pixel coloré porte une information. Le fond est neutre, graphite, silencieux.
2. **Positions fixes.** Les commandes critiques (Envoyer, Écran noir, Suivant) ne bougent jamais, quelle que soit la disposition.
3. **Densité maîtrisée.** Texte de base à 12–13 px, rangées de 28 px. On assume un outil professionnel, avec un mode « Confort » pour les écrans tactiles.
4. **Redondance des signaux.** La couleur n'est jamais seule : libellé, icône et forme accompagnent chaque état.
5. **Rien d'irréversible sans retour.** Une action à l'antenne doit toujours pouvoir être annulée par Écran noir en une touche.

### 1.5 Ce que nous n'empruntons pas

- La complexité des scènes et sources d'OBS : VerseCast n'est pas un logiciel de composition.
- Les menus profonds de ProPresenter : tout réglage de direct est à un clic maximum.
- Les animations décoratives, et le flou sur les surfaces permanentes : coût en performance et en lisibilité pendant le direct.

---

## 2. Anatomie de l'écran — espace « Direct »

```
┌───────────────────────────────────────────────────────────────────────────────────────────┐
│ TRANSPORT  ◉ VerseCast │ Direct · Préparation · Sorties · Design │ ⌕ Ctrl+K │ 10:42:18 │ ■ ÉCRAN NOIR │
├──────────────┬──────────────────────────────────────────────────────────┬─────────────────┤
│ NAVIGATEUR   │  ┌──── APERÇU ────┐   ┌─────────┐   ┌─── PROGRAMME ───┐   │ INSPECTEUR      │
│              │  │                │   │ ENVOYER │   │                 │   │                 │
│ Bibliothèque │  │   16:9 vert    │   │  Coupe  │   │   16:9 rouge    │   │ Jean 3:16       │
│ Agendas      │  │                │   │  Fondu  │   │                 │   │ LSG + KJV       │
│ Historique   │  └────────────────┘   └─────────┘   └─────────────────┘   │ Thème, sortie   │
│              ├──────────────────────────────────────────────────────────┤                 │
│ Livres       │  GRILLE  Jean 3 · 36 versets           [Dense|Confort]   ├─────────────────┤
│ Chapitres    │  ┌──┐ ┌──┐ ┌──┐ ┌──┐ ┌──┐ ┌──┐ ┌──┐ ┌──┐                  │ MULTIVIEW       │
│ Versets      │  │1 │ │2 │ │3 │ │4 │ │5 │ │6 │ │7 │ │8 │   diapositives   │ ▣ Grand écran   │
│              │  └──┘ └──┘ └──┘ └──┘ └──┘ └──┘ └──┘ └──┘                  │ ▣ OBS / Stream  │
├──────────────┴──────────────────────────────────────────────────────────┴─────────────────┤
│ DÉROULÉ  ① Jean 3:16 ▸ ② Rom 8:28 (SUIVANT) ▸ ③ Ps 23:1 ▸ …            Agenda du culte ▾  │
├───────────────────────────────────────────────────────────────────────────────────────────┤
│ ÉTAT  ● Serveur · 2/2 sorties · NDI VerseCast-Main · LSG · Dernier envoi il y a 2 min       │
└───────────────────────────────────────────────────────────────────────────────────────────┘
```

### 2.1 Zones et dimensions par défaut (1920 × 1080)

| Zone | Taille par défaut | Min | Redimensionnable | Repliable |
| --- | --- | --- | --- | --- |
| Transport | 48 px de haut | fixe | non | non |
| Navigateur | 280 px | 220 px | oui (horizontal) | oui |
| Moniteurs | 42 % de la hauteur centrale | 200 px | oui (vertical) | non |
| Grille | reste du centre | 160 px | oui | oui |
| Inspecteur | 320 px | 260 px | oui (horizontal) | oui |
| Multiview | 40 % de la colonne droite | 120 px | oui (vertical) | oui |
| Déroulé | 112 px | 72 px (rangée unique) | oui (vertical) | oui |
| Barre d'état | 24 px | fixe | non | non |

Toutes les poignées réutilisent `ResizeHandle` et la persistance de `StudioLayoutContext` (déjà implémentés) : glisser, flèches du clavier, Entrée ou double-clic pour réinitialiser.

### 2.2 Correspondance avec les modules existants

Aucun module n'est réécrit sans raison : la refonte **déplace et rhabille** l'existant.

| Zone Régie | Module actuel | Évolution |
| --- | --- | --- |
| Transport | `vc-deck-header`, `SearchBar`, `ActionBar`, `ThemeSwitcher`, `PreferencesButton` | Regroupés, Écran noir sort de l'aperçu pour devenir permanent |
| Navigateur | `BrowsePanel`, `AgendaPanel`, `HistoryPanel` | Onglets verticaux ; la liste de versets part dans la Grille |
| Aperçu | `PendingVersePanel` + `PreviewStage` (état `pendingState`) | Devient un vrai moniteur 16:9 |
| Programme | `LivePreview` (état `state`) | Moniteur rouge, verrouillé en lecture |
| Envoyer | `activateVerse`, `displayReference` | Nouveau bloc de transition |
| Grille | `SearchResults` + liste de versets de `BrowsePanel` | Une seule grille de diapositives pour les deux sources |
| Inspecteur | `PendingVersePanel`, options de `StagesPanel` | Panneau contextuel |
| Multiview | `StagesPanel` | Tuiles 16:9 avec tally |
| Déroulé | `QueuePanel` | Grille de cartes à défilement vertical |
| Barre d'état | `StudioStatusBar` | Enrichie |
| Palette de commandes | raccourci `Ctrl+K` de `SearchBar` | Étendue aux commandes |

---

## 3. Espaces de travail

Comme les pages de DaVinci Resolve, l'opérateur change d'espace selon le moment, pas de fenêtre. Les onglets sont dans le Transport, raccourcis `Ctrl+1` à `Ctrl+4`.

| Espace | Moment | Contenu dominant |
| --- | --- | --- |
| **Direct** | Pendant le culte | Moniteurs, Grille, Déroulé, Écran noir |
| **Préparation** | Avant le culte | Agendas en grand, Grille, Inspecteur ; moniteur Aperçu seul |
| **Sorties** | Installation, technique | Matrice de routage : sortie × thème × traduction × NDI × écran × live |
| **Design** | Création des thèmes | Page `DesignerPage` actuelle, intégrée sous le même Transport |

Règles :

- La disposition de chaque espace est mémorisée séparément.
- En espace Préparation, tout envoi à l'antenne demande une confirmation (bandeau ambre « Vous n'êtes pas en Direct »).
- L'Écran noir reste accessible dans **tous** les espaces.

---

## 4. Flux opérateur

### 4.1 Mode studio (par défaut)

1. L'opérateur tape `Jean 3:16` ou clique une diapositive : le verset va dans l'**Aperçu** (bordure verte).
2. Il vérifie le rendu réel, avec le thème de la sortie sélectionnée.
3. Il appuie sur **Entrée** ou sur **Envoyer** : la transition du thème s'exécute, le verset passe au **Programme** (bordure rouge).
4. L'élément suivant du Déroulé se place automatiquement en Aperçu et se marque **SUIVANT** (ambre).

### 4.2 Mode direct

Un clic sur une diapositive l'envoie immédiatement à l'antenne. Ce mode correspond à l'actuel « Live global » (`liveOutputEnabled = true`). Le Transport affiche alors un bandeau rouge discret **DIRECT — chaque clic est diffusé**.

### 4.3 Correspondance technique

| Geste | Mode studio | Mode direct |
| --- | --- | --- |
| Clic diapositive | `setSelectedVerse` (Aperçu) | `activateVerse` (antenne) |
| Entrée / Envoyer | `displayReference` de l'Aperçu | `displayReference` de la sélection |
| Coupe / Fondu | Choix de la transition pour le prochain envoi | Idem |

Changement de comportement à noter : aujourd'hui, avec le live global désactivé, Entrée ne fait rien. En mode studio, Entrée **envoie** l'Aperçu. C'est l'évolution centrale de la refonte.

### 4.4 Transitions

- **Coupe** : remplacement instantané.
- **Fondu** : durée du thème de la sortie (champ de transition existant dans `packages/shared/src/themes.ts`).
- **T-bar manuelle** (glisser pour doser le fondu) : hors périmètre v1, elle nécessiterait un pilotage image par image du renderer.

---

## 5. Système visuel

### 5.1 Couleurs — thème « Régie nuit » (par défaut)

Les surfaces sont bleu nuit, déclinées depuis le fond `#0B1529` : l'interface reste sobre, mais la marque bleue VerseCast est présente partout. Le contenu (les versets, les thèmes) reste la seule autre source de couleur riche.

| Jeton | Valeur | Usage |
| --- | --- | --- |
| `--rg-void` | `#0B1529` | Fond de l'application, entre les panneaux |
| `--rg-chassis` | `#0F1D38` | Fond des panneaux |
| `--rg-raised` | `#15294D` | Contrôles, en-têtes de panneau |
| `--rg-well` | `#070F1E` | Zones creuses : moniteurs, listes, champs |
| `--rg-hover` | `#1B3460` | Survol |
| `--rg-line` | `#1C3154` | Filets de séparation |
| `--rg-line-strong` | `#2A4675` | Bordures de contrôle |
| `--rg-ink` | `#E8EEFB` | Texte principal |
| `--rg-ink-2` | `#A9BBD8` | Texte secondaire |
| `--rg-ink-3` | `#7F94B5` | Texte tertiaire, désactivé |
| `--rg-focus` | `#E8EEFB` | Anneau de focus (blanc, jamais coloré) |

**Accent bleu** — boutons primaires, sélections, interrupteurs, onglets actifs :

| Jeton | Valeur | Usage |
| --- | --- | --- |
| `--rg-select` | `#2563EB` | Fond des boutons primaires et des états sélectionnés |
| `--rg-select-hover` | `#2F6FED` | Survol des boutons primaires |
| `--rg-on-accent` | `#FFFFFF` | Texte et icônes sur l'accent bleu |
| `--rg-select-wash` | `rgb(59 130 246 / 0.16)` | Fond des états sélectionnés discrets |
| `--rg-select-line` | `rgb(96 165 250 / 0.5)` | Bordures des états sélectionnés |

**Couleurs réservées (tally)** — interdites à tout autre usage :

| Jeton | Valeur | Sens | Signal redondant |
| --- | --- | --- | --- |
| `--rg-program` | `#FF3B30` | À l'antenne | Libellé « PROGRAMME », point pulsé, icône `Radio` |
| `--rg-preview` | `#2FD158` | En aperçu | Libellé « APERÇU », icône `Eye` |
| `--rg-cue` | `#FFB020` | Suivant, attention, confirmation | Libellé « SUIVANT », icône `ChevronsRight` |

**Couleurs fonctionnelles :**

| Jeton | Valeur | Usage |
| --- | --- | --- |
| `--rg-signal` | `#47B8FF` | Données réseau : NDI, liens, WebSocket |
| `--rg-danger` | `#FF6B5E` | Erreur système (distincte du rouge Programme par sa teinte plus claire et l'icône `TriangleAlert`) |
| `--rg-brass` | `#F4C464` | Marque VerseCast : logo jaune en mode sombre, espace Design |

Chaque couleur tally a une variante `-wash` à 14 % d'opacité pour les fonds, et `-line` à 55 % pour les bordures.

### 5.2 Thème « Régie jour »

Pour les répétitions en salle éclairée. Mêmes rôles, même famille bleue : surfaces bleu clair, encre bleu nuit et accent bleu ; tally assombri pour garder le contraste AA sur fond clair.

| Jeton | Valeur |
| --- | --- |
| `--rg-void` | `#E9EFF8` |
| `--rg-chassis` | `#F5F8FD` |
| `--rg-raised` | `#FFFFFF` |
| `--rg-well` | `#0B1529` (les moniteurs restent sombres, dans le bleu de la marque) |
| `--rg-ink` | `#0B1529` |
| `--rg-ink-2` | `#3A4F73` |
| `--rg-ink-3` | `#55698A` |
| `--rg-select` | `#2563EB` (survol `#1D4ED8`, texte `#FFFFFF`) |
| `--rg-program` | `#C9261A` |
| `--rg-preview` | `#0F7030` |
| `--rg-cue` | `#8F5600` |

### 5.3 Typographie

| Rôle | Police | Graisse | Pourquoi |
| --- | --- | --- | --- |
| Interface | **Instrument Sans** | 400, 500, 600 | Grotesque nette, bien dessinée en petites tailles, accents français soignés |
| Libellés de console | **Instrument Sans** | 600, casse normale | Une seule famille pour les libellés et les commandes |
| Données | **JetBrains Mono** (déjà chargée) | 500, chiffres tabulaires | Références, horloges, compteurs : rien ne bouge quand les chiffres changent |

Polices chargées depuis `fonts.bunny.net` (comme aujourd'hui), avec repli `system-ui`. DM Sans, Space Grotesk et Playfair Display sont retirées de l'interface opérateur ; elles restent disponibles pour les thèmes d'affichage.

**Échelle (px) :**

| Jeton | Taille / interligne | Usage |
| --- | --- | --- |
| `--rg-text-label` | 10 / 12 | En-têtes de panneau, libellés tally |
| `--rg-text-xs` | 11 / 14 | Métadonnées, barre d'état |
| `--rg-text-sm` | 12 / 16 | Texte de base en mode Dense |
| `--rg-text-md` | 13 / 18 | Texte de base en mode Confort, champs |
| `--rg-text-lg` | 15 / 20 | Titres d'Inspecteur |
| `--rg-text-xl` | 18 / 24, mono | Titres en mono |
| `--rg-text-ref` | 13 / 16, mono 600 | Références bibliques partout |

Alignement : texte aligné à gauche partout, justifié dans les blocs de lecture (extraits de verset de l'Inspecteur). Seules les cartes (diapositives, tuiles Multiview, cartes du Déroulé) centrent leur contenu.

### 5.4 Espacement, rayons, élévation

- **Grille de 4 px.** Pas autorisés : 2, 4, 6, 8, 12, 16, 24.
- **Hauteurs :** rangée 28 px (Dense) ou 36 px (Confort) ; contrôle 26 / 32 px ; en-tête de panneau 28 px ; Transport 48 px ; barre d'état 24 px.
- **Rayons :** pilule (`--rg-radius-control`) pour tout ce qui tient sur une ligne : boutons, champs, onglets, pastilles. 12 px (`--rg-radius-item`) pour rangées, cartes, menus déroulants et zones de texte. 20 px (`--rg-radius-panel`) pour panneaux et modaux. 12 px (`--rg-radius-screen`) pour moniteurs, vignettes et diapositives dans la régie seulement : l'image diffusée garde ses angles droits.
- **Verre :** un halo fixe (`--rg-ambient`) couvre toute la fenêtre. Les panneaux sont translucides (`--rg-glass`), avec un filet et un reflet en haut, sans flou : le halo est déjà lisse. Le vrai flou (`--rg-glass-blur`) est réservé à ce qui flotte : menus, infobulles, volets, modaux.
- **Sélection :** dans un groupe, l'élément choisi est une pastille en relief (`--rg-thumb`), jamais un soulignement.
- **Gouttières :** 10 px entre panneaux. Ce sont les poignées de redimensionnement elles-mêmes.

### 5.5 Iconographie

- Bibliothèque `lucide-react` (déjà installée), 16 px, trait 1,75.
- Icônes à 14 px dans les rangées denses, 20 px dans le Transport.
- Correspondances fixes : `BookOpen` Bible, `Music` Chants, `Hourglass` Minuteur, `CalendarDays` Agendas, `History` Historique, `LayoutGrid` Grille, `ListOrdered` Déroulé, `SlidersHorizontal` Inspecteur, `MonitorPlay` Programme, `Eye` Aperçu, `Radio` Antenne, `Cable` NDI, `Square` Écran noir, `ChevronsRight` Suivant, `Shuffle` Fondu, `Scissors` Coupe.

### 5.6 Mouvement

Le mouvement sert uniquement à confirmer une action ou un changement d'état.

| Événement | Animation | Durée |
| --- | --- | --- |
| Envoi au Programme | Flash de la bordure rouge de 0 à 100 %, puis stabilisation | 240 ms |
| Arrivée en Aperçu | Fondu enchaîné de l'image du moniteur | 160 ms |
| Point « À l'antenne » | Pulsation d'opacité 100 → 45 % | 2 s, en boucle |
| Survol, focus | Couleur et bordure uniquement | 120 ms |
| Ouverture de panneau ou palette | Translation de 4 px et opacité | 160 ms, `cubic-bezier(0.2, 0, 0, 1)` |

Interdits : rebonds, parallaxe, animations au chargement, mouvement continu en dehors du point d'antenne. `prefers-reduced-motion` coupe la pulsation et les translations.

### 5.7 Texture

Une seule exception à la neutralité : une **grille de repérage** très discrète (motif de points de 1 px tous les 8 px à 3 % d'opacité) dans les zones vides des moniteurs et de la Grille. Elle rappelle une mire et aide à percevoir les zones de sécurité.

---

## 6. Composants

### 6.1 Transport

De gauche à droite :

1. **Marque** : logo VerseCast en laiton, 20 px.
2. **Espaces** : onglets segmentés Direct, Préparation, Sorties, Design.
3. **Recherche** : champ large, ouvre la palette de commandes (`Ctrl+K`).
4. **Mode** : bascule Studio / Direct, rouge plein en mode Direct.
5. **Horloge** : pastille avec icône, heure locale en mono 16 px, et chronomètre de culte (démarrer / arrêter, calculé côté client).
6. **Écran noir** : bouton de 40 px de haut, contour rouge, libellé « ÉCRAN NOIR » et icône `Square`. Touche `B` ou `Échap`. Rempli en rouge quand il est actif.

### 6.2 Moniteur

```
┌ APERÇU ───────────────────────────── Grand écran ▾ ┐   ← en-tête 24 px, libellé tally
│                                                    │
│                image 16:9 (PreviewStage)           │   ← bordure 2 px tally
│              zone de sécurité 90 % en option       │
│                                                    │
└ Jean 3:16 · LSG ─────────────────────── Fondu 300 ms┘   ← pied mono
```

- **Aperçu** : bordure `--rg-preview`, libellé vert sur fond `-wash`.
- **Programme** : bordure `--rg-program`, point pulsé, libellé « PROGRAMME · À L'ANTENNE ». Quand l'Écran noir est actif, l'image est remplacée par un noir avec la mention « ÉCRAN NOIR ».
- **Sélecteur de sortie** : choisit quelle sortie (stage) le moniteur représente. Réutilise `previewStageId`.
- **Sorties transparentes** : damier de `--rg-well` (comportement actuel de `PreviewStage`).
- Le ratio 16:9 est garanti : le moniteur se met en boîte aux lettres dans son conteneur, il ne se déforme jamais.

### 6.3 Bloc Envoyer

Colonne étroite (96 px) entre les deux moniteurs :

- Bouton **ENVOYER** carré de 72 px, fond `--rg-raised`. Il s'allume en rouge pendant la transition.
- Choix **Coupe / Fondu** en dessous, sous forme de deux boutons segmentés.
- Rappel de la touche : `Entrée`.
- Sous 1400 px de large, le bloc passe sous les moniteurs, en rangée horizontale.

### 6.4 Diapositive (Grille)

Inspirée de ProPresenter : chaque verset est une carte au ratio 16:9.

- Contenu : numéro du verset (mono, coin supérieur gauche), extrait du texte sur 3 lignes, référence en pied.
- **États :**
  - repos : bordure `--rg-line` ;
  - survol : `--rg-line-strong` ;
  - en Aperçu : bordure verte 2 px et pastille « A » ;
  - au Programme : bordure rouge 2 px et pastille « P » ;
  - dans le Déroulé : pastille ambre avec le numéro d'ordre.
- **Déjà projeté** (Déroulé) : la carte reste entière et cliquable, teintée de bleu, avec une coche à la place du numéro.
- **Passage** : `Maj+clic` sélectionne une plage, projetée écran par écran (bordure claire). « Versets par écran » règle le découpage : 1 par défaut, jusqu'à 5, ou tout ensemble. Envoyer avance d'un écran ; ajouter au Déroulé crée une carte par écran.
- Actions au survol : `ListPlus` (ajouter au Déroulé), `Send` (envoyer directement).
- Taille réglable par un curseur dans l'en-tête de la Grille (de 4 à 10 colonnes), comme le zoom de ProPresenter.
- Source : chapitre ouvert dans le Navigateur, **ou** résultats de recherche (en-tête « Résultats · 12 »).

### 6.5 Carte du Déroulé

- Grille de cartes de 48 px de haut, en autant de colonnes de 224 px au moins que la place le permet ; défilement vertical.
- Deux lignes : référence (mono) ou titre, puis extrait à gauche et traduction à droite. Le numéro d'ordre tient seul dans la marge.
- **États :** passé (coche, sans fond), **SUIVANT** (fond et bordure ambre, libellé), en aperçu (bordure verte), à venir (neutre).
- La rangée de l'élément suivant se place en haut de la liste après chaque envoi. La croix n'apparaît qu'au survol ou au focus, et reste visible au doigt.
- Glisser-déposer pour réordonner (logique actuelle de `QueuePanel`).
- Menu d'en-tête : charger un agenda, enregistrer comme agenda, vider.
- Limite affichée : « 7 / 200 ».
- Une note d'opérateur, saisie dans l'agenda, remplace l'extrait sur la carte. Elle n'est jamais projetée.

### 6.6 Tuile Multiview

- Miniature 16:9 de la sortie, avec son nom et son nom NDI en pied.
- Tally sur la bordure : rouge si la sortie est en live et affiche un verset, gris si elle est désactivée.
- Interrupteur « Live » (logique actuelle `onToggleLive`), menu : personnaliser (ouvre l'espace Design), projection écran (version bureau).

### 6.7 Inspecteur

Panneau contextuel. Il affiche toujours un titre en `--rg-text-lg`, puis des sections repliables avec des libellés en capitales.

| Sélection | Sections |
| --- | --- |
| Verset | Texte complet (justifié), traduction principale, double langue, ajouter au Déroulé |
| Sortie | Thème, traduction forcée, nom NDI, écran de projection, sortie transparente |
| Carte du Déroulé | Mêmes champs que le verset, plus le bouton retirer |
| Rien | Raccourcis clavier et état du système |

### 6.7 bis Espace Design

Trois colonnes : galerie des thèmes, scène, réglages. Le sélecteur **Versets / Chants** au-dessus de la scène décide de ce que les réglages modifient, et la galerie montre le même contenu.

- Les chants suivent les versets jusqu'au premier réglage, qui les sépare. « Suivre les versets » les rattache.
- Les réglages restent invisibles sur la sortie jusqu'à « Enregistrer ». « Montrer en direct » (rouge, car il touche l'antenne) les diffuse au fur et à mesure. « Abandonner » revient au thème enregistré.
- Un geste de curseur compte pour une seule annulation.

**Canevas** (mode par défaut) : galerie et objets à gauche, page au centre, réglages à droite. Sans sélection, les réglages concernent la page ; avec une sélection, l'objet.

- La page montre le vrai rendu de la sortie. Les poignées, repères et règles sont dessinés par-dessus, en couleur de signal ; le magenta est réservé aux repères d'alignement.
- Un thème classique s'ouvre traduit en objets, mais reste classique tant que rien n'est modifié.
- **Simple** garde les réglages guidés.
- **Glisser pour réordonner** : l'élément saisi se soulève, ses voisins s'écartent en 180 ms et un cadre en pointillés garde la place d'arrivée. `Échap` annule, sans infobulle pendant le geste. Même comportement partout.
- **Aperçu** (`Espace`) joue la page à sa place, sans poignées ni repères. `Échap` ou un clic rend la main.
- **Animations** : l'onglet du même nom règle l'objet choisi, le déroulé sous la page règle l'ordre. Une barre se glisse pour le délai, son bord pour la durée. Un objet choisi déplie ses pistes d'images clés : losange plein pour une valeur réglée, creux pour la valeur de l'objet au repos. La tête de lecture et Auto-key sont en couleur de signal, jamais en rouge. Une image clé choisie rend la page modifiable à son instant : un bandeau le dit, et « Terminer » ou `Échap` en sort. Rien ne bouge tant que l'opérateur ne lance pas une lecture ; les règles de mouvement de l'interface (5.6) ne limitent pas ce que l'église dessine pour ses sorties.

### 6.8 Palette de commandes (`Ctrl+K`)

- Une entrée unique pour tout : références (« jn 3 16 »), livres, agendas, commandes (« écran noir », « sortie OBS live », « espace Préparation »).
- Résultats groupés par type, avec icône et raccourci à droite.
- `Entrée` exécute, `Maj+Entrée` ajoute au Déroulé, `Tab` met en Aperçu.

### 6.9 Barre d'état

Base : `StudioStatusBar`, à enrichir.

| Élément | Source | Disponible |
| --- | --- | --- |
| Serveur connecté | `connected` | Oui |
| Sorties live (2/2) | `liveStageIds`, `stages` | Oui |
| État NDI par sortie | `useNdiState` | Oui |
| Traduction | `translation` | Oui |
| Dernier envoi | horodatage de `history` | Oui |
| Images par seconde NDI, latence | — | **Non : à exposer par le serveur** |

---

## 7. Disposition et adaptation

| Largeur | Disposition |
| --- | --- |
| ≥ 1600 px | Régie complète (section 2) |
| 1180 – 1599 px | L'Inspecteur devient un tiroir à droite, ouvert à la demande ; le Multiview passe en rangée sous les moniteurs |
| 720 – 1179 px | Programme et Aperçu empilés à gauche ; dock à onglets à droite (Grille, Navigateur, Déroulé). C'est la disposition « split » actuelle |
| < 720 px | Vue unique et barre d'onglets en bas (disposition « compact » actuelle). Pour piloter depuis un téléphone, on oriente vers la page Companion |

Règles de disposition :

- Les dispositions sont sauvegardées **par espace de travail** et nommables (« Culte du dimanche », « Conférence »), comme les collections de scènes d'OBS.
- « Réinitialiser la disposition » est accessible depuis la barre d'état et le menu Affichage de la version bureau.
- Les moniteurs ne descendent jamais sous 200 px de large : en dessous, l'Aperçu se masque et le Programme reste.
- En version bureau, les panneaux Multiview et Programme peuvent être **détachés** dans une fenêtre Electron séparée, pour un second écran de régie (phase 4).

---

## 7 bis. Écrans hors régie

- **Moniteur pasteur** (`/monitor`, `styles/monitor.css`) : lu debout, de loin. Le texte est composé pour lui, à la plus grande taille qui tient (`useFittedText`), aligné à gauche ; ce n'est pas une copie de la sortie. En bas : Ensuite, minuteur, heure. L'écran noir ne lui retire pas son texte. Les commandes disparaissent après 3,5 s sans mouvement.
- **Compagnon** (`/companion`, `styles/companion.css`) : un opérateur complet, tenu d'une main. Bible (livre, chapitre, verset, passage, version), Chants, Déroulé et agendas : tout se prépare et se projette sans la régie, avec ses règles (aperçu puis envoi, la suite se prépare seule, « Direct » saute l'aperçu). L'aperçu reste au-dessus du bouton, quel que soit l'onglet. Le grand bouton du bas nomme toujours ce qui va partir (« Envoyer » ou « Suivant »). Le bouton plein écran, à côté d'Écran noir, bascule la page en plein écran ; l'écran reste allumé pendant la session (Wake Lock, ou vidéo invisible quand le réseau local n’est pas en HTTPS). Cibles de 44 px au moins, champs de 16 px au moins.
- **Verre du pupitre et du compagnon :** mêmes jetons que la régie, posés sur `--rg-ambient`. Pupitre : une barre d’état et des tuiles en bas, le texte reste sans cadre pour garder sa taille. Compagnon : barre d’état en pilule, listes en cartes, commandes dans un bloc de rayon 28 px. Pas de flou sur le téléphone : la recherche, sous laquelle la liste défile, est pleine. « À l’antenne » et « En aperçu » sont des pastilles pleines, jamais du texte coloré sur un fond de la même teinte.
- **Préférences** (`PreferencesDialog.tsx`, `styles/preferences.css`) : un grand modal par-dessus l'écran en cours, jamais une page (`useAppPanels().openPreferences`). Une ligne par réglage, libellé à gauche, commande à droite (`SettingGroup`, `SettingRow`). Pas de carte ni de bandeau d'accueil. L'aide ne dit que ce que le libellé ne dit pas.
- **Mise à jour** (`UpdateDialog.tsx`) : un modal annonce la version et ses nouveautés, une fois par lancement. Rien n'est téléchargé sans accord. Le téléchargement continue modal fermé, suivi par un bouton de la barre du haut ; quand il finit, rien ne s'ouvre tout seul.

## 7 ter. Visite guidée et nouveautés

- **Visite** (`ProductTour.tsx`) : modal plein écran, une cible éclairée à la fois, contour `--rg-focus`, jamais une couleur de tally. Un chapitre par espace, plus « Outils » ; une idée par étape. Les chapitres sont cliquables, pour ne jamais imposer toute la visite. Une visite interrompue reprend où elle s'est arrêtée, et le bouton Aide l'annonce. Les panneaux repliés s'ouvrent le temps de l'étape, puis reprennent leur état.
- **Nouveautés** (`WhatsNew.tsx`) : carte en bas à gauche, sans voile. Elle ne prend jamais le focus et ne coupe aucun raccourci : `Échap` reste l'écran noir, sauf quand le focus est dans la carte.
- Une seule ouverture automatique par lancement, et aucune si l'antenne est occupée. La visite passe avant les nouveautés.

---

## 8. Raccourcis clavier

| Touche | Action | Espace |
| --- | --- | --- |
| `Entrée` | Envoyer l'Aperçu au Programme | Direct |
| `Maj+Entrée` ou `Q` | Ajouter la sélection au Déroulé | Tous |
| `Espace` ou `N` | SUIVANT : diapositive suivante du chant au Programme, puis élément suivant du Déroulé | Direct |
| Double-clic | Envoyer une diapositive de la Grille au Programme (en mode direct, un clic suffit) | Direct |
| `B` ou `Échap` | Écran noir (bascule) | Tous |
| `C` / `F` | Transition Coupe / Fondu | Direct |
| `←` `→` `↑` `↓` | Naviguer dans la Grille | Direct, Préparation |
| `Ctrl+K` | Palette de commandes | Tous |
| `Ctrl+1` … `Ctrl+4` | Changer d'espace | Tous |
| `Ctrl+B` / `Ctrl+I` | Masquer le Navigateur / l'Inspecteur | Tous |
| `Ctrl+,` | Préférences | Tous |
| `?` | Afficher l'aide des raccourcis | Tous |

Les raccourcis à une lettre sont ignorés quand le focus est dans un champ de saisie (comportement actuel conservé).

---

## 9. Fiabilité et accessibilité en direct

- **Contraste :** texte AA minimum (4,5:1) ; libellés tally AAA sur leur fond `-wash`.
- **Focus :** anneau blanc de 2 px avec un décalage de 2 px, jamais masqué. Toute la régie est utilisable au clavier.
- **Daltonisme :** chaque état tally a un libellé et une forme (pastilles « A », « P », numéro ambre). Testé en simulation deutéranopie et protanopie.
- **Cibles :** 26 px minimum en mode Dense, 40 px en mode Confort, 40 px en permanence pour ENVOYER et ÉCRAN NOIR.
- **Perte de connexion :** bandeau rouge plein sous le Transport, « Connexion au serveur perdue — l'antenne garde la dernière image ». Les commandes d'envoi sont désactivées et l'Écran noir reste actif via le serveur local.
- **Confirmations :** vider le Déroulé, supprimer une sortie, envoyer depuis l'espace Préparation. Jamais pour Écran noir ni pour Envoyer en espace Direct.
- **Performance :** `backdrop-filter` seulement sur les surfaces flottantes, jamais sur un panneau permanent ; aucune ombre floue animée. Les moniteurs sont les seuls éléments lourds. Cible : 60 images par seconde pendant les redimensionnements.

---

## 10. Micro-copie — glossaire

Interface entièrement en français. Les termes broadcast sont traduits, jamais laissés en anglais.

| Concept | Terme affiché | À éviter |
| --- | --- | --- |
| Program | Programme | Live, On air |
| Preview | Aperçu | Preview, Pending |
| Take | Envoyer | Take, Go |
| Cut / Mix | Coupe / Fondu | Cut, Mix |
| Rundown, playlist | Déroulé | Playlist, File |
| Stage, output | Sortie | Stage (on garde l'identifiant technique `stage` dans le code) |
| Black | Écran noir | Kache écran, Black |
| Next | Suivant | Next |
| Inspector | Inspecteur | Propriétés |
| Workspace | Espace | Page, Mode |

Ton : impératif court sur les boutons (« Envoyer », « Ajouter au déroulé »), constat factuel dans les états (« 2 sorties en live »), aucune exclamation.

---

## 11. Plan de migration

La feuille `index.css` fait plus de 12 000 lignes. On ne la réécrit pas d'un bloc : on introduit les nouveaux jetons et on remplace zone par zone.

### Phase 1 — Fondations (sans changement de disposition)

- Créer `apps/control/src/styles/tokens.css` avec les jetons `--rg-*` des deux thèmes.
- Redéfinir les anciennes variables `--vc-*` à partir des nouvelles (`--vc-bg: var(--rg-void)`, etc.) pour que toute l'application bascule d'un coup sur la nouvelle palette.
- Charger Instrument Sans et Barlow Semi Condensed ; appliquer l'échelle typographique.
- (Remplacé par le verre, §5.4) Supprimer `backdrop-filter`, les dégradés décoratifs et les ombres floues de `.vc-panel`.

### Phase 2 — Régie Direct

- Composants `Monitor`, `TakeBlock`, `SlideGrid`, `RundownStrip`, `MultiviewTile` dans `components/regie/`.
- Faire évoluer `StudioWorkspace` vers la grille de la section 2 (navigateur, centre à deux rangées, colonne droite, Déroulé en bas).
- Introduire le mode studio (section 4) dans `ControlPage`.

### Phase 3 — Inspecteur et palette

- `Inspector` contextuel, palette de commandes étendue.
- Enrichissement de la barre d'état.

### Phase 4 — Espaces et fenêtres

- Onglets d'espaces, dispositions nommées par espace.
- Intégration de `DesignerPage` comme espace Design.
- Panneaux détachables (version bureau).
- Exposition des images par seconde et de la latence NDI par le serveur.

Chaque phase est livrable seule et ne touche pas aux données (agendas, thèmes, base biblique).

### État au 24 décembre 2026

Livré : phases 1 à 3, onglets d'espaces, espace Design sous le Transport, images par seconde NDI dans la barre d'état (version bureau).

Écarts assumés :

- Entre 1180 et 1599 px, l'Inspecteur reste une colonne repliable (`Ctrl+I`) plutôt qu'un tiroir : les commandes critiques ne changent pas de place.
- Une référence tapée ouvre tout le chapitre dans la Grille. Après un envoi depuis un chapitre, le verset suivant se place en Aperçu ; après un envoi depuis le Déroulé, c'est l'élément SUIVANT.
- Un mot-clé demande deux `Entrée` : la première met le premier résultat en Aperçu, la seconde envoie.
- Les flèches ne changent que l'Aperçu, même en mode direct.

Reste à faire : dispositions nommées, mode Confort, panneaux détachables, latence NDI.

---

## 12. Critères d'acceptation

- [ ] Un nouvel opérateur identifie ce qui est à l'antenne en moins de 2 secondes, sans explication.
- [ ] Le rouge, le vert et l'ambre n'apparaissent que pour Programme, Aperçu et Suivant.
- [ ] ENVOYER, ÉCRAN NOIR et SUIVANT gardent la même position dans toutes les dispositions ≥ 1180 px.
- [ ] Un culte complet se pilote au clavier seul.
- [ ] Aucun texte de l'interface n'est en anglais et aucun caractère accentué n'est corrompu.
- [ ] Les deux thèmes (nuit, jour) passent les contrôles de contraste AA.
- [ ] Redimensionner un panneau ne fait jamais descendre l'affichage sous 60 images par seconde.
- [ ] Les dispositions survivent à un redémarrage de l'application.

## Préparation d'un service

- Le service occupe le centre, la grille s'ouvre dessous, l'aperçu et les réglages de l'élément choisi sont à droite. Le déroulé du Direct n'y est pas affiché.
- Une partie est un titre souligné avec sa durée totale ; ses éléments suivent sans retrait. L'heure de passage n'apparaît que si le service a une heure de début.
- Tout s'enregistre seul. L'état s'affiche en toutes lettres ; une erreur reste visible avec « Réessayer ».
- Rien ne part à l'antenne depuis cet espace sans confirmation. « Passer au Direct » charge une copie, sans rien projeter.
- Au Direct, un élément passé reste à gauche du déroulé, sans fond et avec une coche.

## Couche média

- Le texte et le média se choisissent séparément et se rejoignent à la sortie. L'onglet Médias du Navigateur prépare le fond (bordure verte), « Envoyer » le met au Programme (bordure rouge) avec le texte en Aperçu, ou seul.
- Changer de verset ou de chant ne touche pas au média. « Vider le programme » retire le texte ; « Retirer le média » rend le fond du thème.
- L'ancien fond reste à l'écran tant que le nouveau n'est pas prêt : jamais d'image noire pendant un chargement.
