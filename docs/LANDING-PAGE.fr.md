# VerseCast NDI — Fonctionnalités complètes

> Document source pour la landing page, la fiche produit et la communication commerciale.  
> **Version produit :** 1.0.0 · **Éditeur :** IGF Digital · **Licence :** MIT ou Apache 2.0 (au choix)

---

## Accroche

**VerseCast NDI** est une plateforme locale de projection de versets bibliques en **1080p**, pensée pour les églises haïtiennes et francophones. Un opérateur, un ordinateur portable, tous les écrans du bâtiment — versets en direct en créole, français et anglais, poussés vers OBS, NDI et les écrans de scène, **sans dépendance Internet pendant le culte**.

---

## Proposition de valeur

| Avantage | Détail |
|----------|--------|
| **Rapide** | Recherche full-text, navigation livre/chapitre/verset, raccourcis clavier |
| **Multilingue natif** | LSG, KJV, KWK (créole haïtien complet) + mode bilingue à l’écran |
| **Professionnel** | Overlay 1920×1080, thèmes personnalisables, transitions fluides |
| **Connecté au réseau** | Panneau opérateur LAN, moniteur pasteur, compagnon téléphone, NDI |
| **Hors ligne** | Base biblique SQLite locale — aucune connexion requise en culte |
| **Gratuit & open source** | Double licence MIT / Apache 2.0, installateur Windows inclus |

---

## Pour qui ?

- **Opérateur de projection** — cherche et diffuse des versets sans quitter la régie
- **Directeur média / technique** — intègre VerseCast dans OBS, NDI ou un flux navigateur
- **Pasteur / prédicateur** — consulte le verset affiché sur un moniteur de confiance
- **Responsable IT paroissial** — installe une solution locale, sans abonnement cloud
- **Organisateur de conférence** — prépare des agendas de versets à l’avance, personnalise l’identité visuelle

---

## Panneau opérateur (régie)

Interface web React servie localement, optimisée pour une utilisation en conditions réelles de culte.

### Recherche de versets

- **Recherche full-text** dans la traduction active ou dans **toutes les traductions** simultanément
- **Recherche par référence** : `Jean 3:16`, `Jn 3:16`, plages `Jean 3:16-18`
- **Auto-complétion des livres** lors de la saisie (noms français, abréviations)
- **Résultats instantanés** avec extrait du texte, code de traduction et badge de sélection
- **Navigation clavier** : flèches haut/bas dans la liste, Entrée pour afficher
- **Raccourci** `Ctrl+K` pour focaliser la barre de recherche

### Navigation biblique

- Panneau **Livres → Chapitres → Versets** en trois étapes
- Filtre par **Ancien / Nouveau Testament** et recherche de livre
- Saut direct à un numéro de chapitre
- Vue **grille** ou **liste** des versets du chapitre
- Densité d’affichage **compacte** ou **aérée**
- **Clic gauche** : prévisualiser le verset
- **Clic droit** ou bouton **+** : ajouter à la file **sans** changer la prévisualisation

### Prévisualisation et mode Live

- **Aperçu en direct** de ce qui sera (ou est) projeté, par stage
- **Mode Live global** activable/désactivable : en prévisualisation seule, les clics ne touchent pas l’antenne
- Affichage simultané **« à l’antenne »** et **« en attente »** quand un verset est sélectionné mais pas encore diffusé
- Panneau **Verset en attente** avec texte complet, traduction(s), boutons File et Effacer
- Indicateur de connexion WebSocket **Live / Hors ligne**

### Barre d’actions rapides

- **Live global** — active ou désactive la diffusion vers tous les stages live
- **Ajouter à la file (Q)** — enregistre le verset sélectionné dans la file d’attente
- **Basculer** — alterne entre verset affiché, écran noir et écran vide
- **Effacer** — remet l’affichage à vide
- **Sélecteur de traduction** principal (LSG, KJV, KWK…)
- **Commutateur de thème** rapide entre les presets visuels

---

## File d’attente

Préparez plusieurs versets à l’avance pendant que le prédicateur lit ou commente.

| Capacité | Détail |
|----------|--------|
| Taille max | **40 versets et chants** |
| Ajout | Toolbar (Q), panneau verset en attente, bouton + sur les résultats, clic droit, navigation biblique |
| Doublons | Refus si le verset est **déjà dans la file** (l’historique n’empêche pas l’ajout) |
| Réorganisation | **Glisser-déposer** pour changer l’ordre |
| Actions | **Suivant** (N ou Espace) — diffuse le premier verset et le retire de la file |
| Sélection | Clic sur un verset de la file → prévisualisation sans le retirer |
| Vidage | Bouton **Vider** avec confirmation |

---

## Agendas (préparation de culte)

Module de **planification** : enregistrez, chargez et partagez des listes de versets pour préparer un service à l’avance.

### Fonctions

- **Enregistrer** la file actuelle comme nouvel agenda (nom + note optionnelle)
- **Charger** un agenda dans la file d’attente en un clic
- **Mettre à jour** un agenda existant avec le contenu actuel de la file
- **Importer** un fichier `.json` depuis le disque
- **Exporter** un agenda en fichier `.versecast-agenda.json` (partage entre églises ou sauvegarde)
- **Supprimer** un agenda enregistré
- **Aperçu** de tous les versets d’un agenda (référence, traduction, mode bilingue)

### Format de fichier

Chaque agenda est un fichier JSON autonome :

```json
{
  "format": "versecast-agenda",
  "version": 1,
  "name": "Culte du dimanche",
  "description": "Louange + prédication",
  "items": [
    {
      "reference": "Jean 3:16",
      "translation": "LSG",
      "dual": false
    }
  ]
}
```

**Emplacement :**

- Développement : `data/agendas/`
- Application bureau Windows : `%APPDATA%/VerseCast/agendas/`

---

## Historique

- **50 derniers versets** affichés à l’antenne
- Réaffichage en **un clic**
- Horodatage relatif (« Il y a 5 min »)
- Mise à jour automatique si le même verset est rediffusé (pas de doublon dans la liste)

---

## Mode bilingue

- Affichage **simultané de deux traductions** du même verset (ex. KWK + LSG)
- Traduction principale et traduction secondaire configurables dans les **Préférences**
- Prise en charge dans la file, les agendas, la recherche et la diffusion live
- Badge de traduction visible sur l’overlay (configurable)

---

## Traductions bibliques

Base **SQLite** locale, index full-text, importée via `npm run db:import`.

| Code | Langue | Statut |
|------|--------|--------|
| **LSG** | Français — Louis Segond | Inclus |
| **KJV** | Anglais — King James Version | Inclus |
| **KWK** | Créole haïtien | Inclus (texte complet) |

- Recherche et navigation **100 % hors ligne**
- Possibilité de rechercher dans **une seule** traduction ou **toutes** à la fois
- Textes résolus à la volée depuis la base (références stockées, pas le texte complet dans les agendas)

---

## Thèmes visuels et Designer

### Presets intégrés

- **Classique** — fond sombre, texte blanc, accent violet
- **Minuit** — noir pur, contraste élevé
- **Royal** — violet profond, références dorées
- **Recueillement** — tons chauds, typographie plus aérée
- **Chromakey OBS** — fond vert pour incrustation OBS

### Thèmes personnalisés

- **Création, mise à jour, remplacement** de thèmes avec gestion des conflits de noms
- **Brouillon** sauvegardé automatiquement pendant l’édition
- Thème **actif** appliqué en direct sur la sortie

### Éditeur visuel (Designer)

Page dédiée `/designer` avec aperçu temps réel :

- **Position** — placement du verset (centre, tiers inférieur/supérieur, coins, barre basse), largeur, marges de sécurité
- **Typographie** — police (presets + Google Fonts + saisie libre), taille, graisse, interligne, espacement, couleurs texte/référence, alignement
- **Badge référence** — boîte autour de la référence, fond, bordure, opacité, flou
- **Éléments overlay** — badges traduction, texte statique, filigrane, HTML/CSS personnalisé
- **Fond** — couleur unie, dégradé CSS, image uploadée (logo, visuel de culte), variantes de fond multiples
- **Ombres** — décalage X/Y, flou, opacité, couleur
- **Transitions** — fondu ou glissement, durée configurable (défaut 300 ms)
- **Sortie transparente** — fond alpha pour incrustation OBS/NDI
- **Barre lower-third** optionnelle

---

## Stages (multi-écrans)

Gérez plusieurs sorties visuelles indépendantes depuis une seule régie.

- **Stages multiples** — création, duplication, renommage, suppression
- **Stage de prévisualisation** — celui affiché dans l’aperçu opérateur
- **Stages live** — un ou plusieurs écrans reçoivent la diffusion simultanément
- **Thème par stage** — chaque stage peut avoir son propre thème
- **Sortie transparente** par stage (option)
- **Projection bureau** (Windows) — assignation d’un stage à un moniteur physique (HDMI, second écran)
- **Personnalisation** — accès direct au Designer pour le stage sélectionné

Stages types : **Grand écran**, **Stream/OBS**, **Moniteur pasteur**, etc.

---

## Sortie vidéo et diffusion

### Renderer 1080p

- Canvas fixe **1920 × 1080 px**
- Overlay verset avec référence, corps du texte, badge traduction, filigrane
- Modes : **verset**, **noir**, **vide**
- Transitions animées entre les états
- URL de sortie par stage : `/output/?stage=…` (+ variante transparente)

### Intégration OBS

- Capture de fenêtre ou source navigateur sur l’URL de sortie
- Thème **Chromakey** pour fond vert
- Thème **transparent** pour incrustation alpha
- Guide OBS inclus (`docs/OBS.fr.md`, `docs/OBS.ht.md`)

### NDI (Network Device Interface)

- Diffusion du renderer en source **NDI** sur le réseau local
- Nom de source configurable
- Démarrage/arrêt depuis le menu bureau ou les préférences
- Télémétrie : FPS rendu, FPS envoi, frames perdues
- Découverte automatique sur le sous-réseau LAN (mDNS)
- Badge d’état NDI dans la barre de régie

### Liens réseau (LAN)

Panneau **Liens de diffusion** avec :

- URL **sortie overlay** (opaque et transparente)
- URL **moniteur pasteur**
- URL **compagnon téléphone**
- URL **API**
- Liens par **stage**
- **Copie** en un clic et **QR code** pour ouvrir sur tablette/téléphone
- Accès depuis n’importe quel appareil du même réseau Wi-Fi/Ethernet

---

## Moniteur pasteur

- Page dédiée `/monitor?stage=…`
- Affichage **lecture seule** du verset en direct
- Optimisé pour écran de confiance au pupitre ou sur tablette
- Synchronisation WebSocket instantanée avec la régie

---

## Compagnon téléphone

Contrôle simplifié depuis un **smartphone ou une tablette** sur le LAN.

- Activation et **code PIN** configurables par l’opérateur
- URL dédiée : `/companion`
- **Connexion sécurisée** par PIN (hash côté serveur)
- Affichage du verset **à l’antenne**
- Actions : **Suivant** (file), **Basculer**, **Noir**, **Effacer**
- Consultation et diffusion des versets de la **file**
- **Recherche** et affichage direct d’un verset
- Interface mobile-first, textes en français

---

## Préférences

Modal accessible depuis la barre de régie ou le menu Fichier (bureau).

| Section | Contenu |
|---------|---------|
| **Général** | Traduction par défaut, mode bilingue, recherche multi-traductions |
| **Apparence** | Thème clair/sombre de l’interface opérateur |
| **Diffusion** | Liens LAN, QR codes, infos réseau |
| **NDI** | Activation, démarrage automatique, état runtime |
| **OBS** | URLs de sortie, conseils d’intégration |
| **Avancé** | Ports, chemins, diagnostics |
| **À propos** | Version, crédits, licence, support |

---

## Application bureau (Windows)

- Shell **Electron** avec serveur intégré
- **Installateur NSIS** : `VerseCast-NDI-1.0.0-Setup.exe`
- Données utilisateur dans `%APPDATA%/VerseCast/`
- Menu natif : sorties NDI, moniteur pasteur, rechargement, plein écran, guide OBS, dossier de données
- **Barre de titre** intégrée au panneau opérateur
- **Projection multi-écrans** — assignation des stages aux moniteurs Windows
- **Dialogue de confirmation** à la fermeture si NDI actif
- Raccourcis clavier bureau (`Ctrl+Maj+1/2/3`, `F11`, etc.)

---

## Raccourcis clavier (régie)

| Touche | Action |
|--------|--------|
| **Live** (bouton) | Active/désactive la diffusion globale |
| **Q** | Ajouter le verset sélectionné à la file |
| **Entrée** | Afficher le verset sélectionné (si Live actif) |
| **Shift+Entrée** (dans la recherche) | Ajouter à la file |
| **Espace** / **N** | Verset suivant dans la file |
| **B** / **Échap** | Écran noir |
| **Ctrl+K** | Focus barre de recherche |
| **↑ / ↓** | Naviguer dans les résultats de recherche |

---

## Architecture technique (résumé)

| Composant | Technologie |
|-----------|-------------|
| Base biblique | SQLite + FTS5 |
| Serveur API | Node.js, Fastify, WebSocket |
| Interface régie | React, Vite, TypeScript |
| Renderer | React 1080p (Chromium / Electron) |
| NDI | Module natif grandiose (desktop) |
| Desktop | Electron + installateur NSIS |
| Monorepo | npm workspaces (`apps/*`, `packages/*`) |

**Flux de données :** régie → API WebSocket → renderer + moniteur + compagnon → NDI / OBS / projection physique.

Toute la communication reste **locale** (loopback ou LAN). Aucun appel cloud pendant le culte.

---

## Déploiement et accès

### Développement

```bash
npm install
npm run db:import
npm run dev
```

| Service | URL |
|---------|-----|
| Panneau opérateur | http://localhost:3848 |
| Sortie 1080p | http://localhost:3849/output/ |
| Moniteur | http://localhost:3848/monitor |
| Compagnon | http://localhost:3848/companion |
| Designer | http://localhost:3848/designer |
| API | http://localhost:3847 |

### Production / bureau

- Tout sur le port **3847** en mode packagé
- Écoute sur **0.0.0.0** — accessible depuis le réseau local
- Installateur : `npm run dist:desktop`

---

## Fonctionnement hors ligne

- Base biblique embarquée après `db:import`
- Aucune API externe requise en culte
- Agendas, thèmes et réglages stockés **localement** sur le disque
- QR codes et polices Google Fonts : seuls éléments pouvant nécessiter Internet (polices mises en cache après premier chargement)

---

## Ce qui n’est pas inclus (v1.0)

Pour fixer les attentes :

- Paroles de chants / hymnes
- Synchronisation cloud multi-campus
- Application mobile native (le **compagnon web** couvre le contrôle mobile)
- Plans de lecture, dévotions, contenus éducatifs
- Encodeur NDI matériel dédié
- Intégration YouTube/Facebook (déléguée à OBS en aval)

---

## Support et ressources

- **Documentation** : `docs/INSTALLATION.fr.md`, `docs/OBS.fr.md`, `docs/CHECKLIST-PILOTE.fr.md`
- **Créole haïtien** : `docs/INSTALLATION.ht.md`, `docs/OBS.ht.md`
- **Dépôt GitHub** : [github.com/inspctionGF/verse-cast](https://github.com/inspctionGF/verse-cast)
- **Issues** : signalement de bugs et demandes de fonctionnalités
- **Développement & maintenance** : IGF Digital
- **Textes bibliques** : LSG, KJV, KWK — droits respectifs des éditeurs

---

## Résumé en une phrase

**VerseCast NDI** permet à une église de projeter des versets bibliques en créole, français et anglais, de les préparer à l’avance via agendas et files d’attente, de les personnaliser visuellement, et de les diffuser en 1080p vers OBS, NDI et tous les écrans du bâtiment — entièrement hors ligne, depuis un seul poste opérateur.

---

*Document généré pour la landing page VerseCast NDI · IGF Digital · 2026*
