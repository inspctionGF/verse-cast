## VerseCast NDI 1.0.9

Version centrée sur le confort de régie en direct : le moniteur pasteur passe
en plein écran fidèle, les liens de diffusion gagnent une présentation en
cartes plus lisible, et l'application prépare ses installeurs multiplateformes
(Windows, macOS, Linux).

### Améliorations

- **Moniteur pasteur plein écran** : le verset occupe désormais tout l'écran à
  la bonne échelle (rendu fidèle 1920×1080, identique à la sortie réelle), avec
  seulement une fine bande d'informations en surimpression (état, référence,
  traduction et stage suivi). Plus de panneaux ni de cadres qui réduisaient la
  zone de lecture.
- **Liens de diffusion en deux colonnes** : la section « Sorties disponibles »
  s'affiche en cartes sur deux colonnes pour repérer plus vite chaque lien
  (stages, moniteur pasteur, compagnon, API LAN).
- **Fenêtre des liens entièrement défilable** : la fenêtre des liens de
  diffusion défile désormais de bout en bout (en-tête, liens, compagnon, QR et
  préférences), sans jamais dépasser la hauteur de l'écran.
- **État du moniteur plus clair** : une pastille colorée signale en un coup
  d'œil le direct, l'attente, l'écran noir ou la perte de connexion, avec un
  voile dédié quand le serveur est injoignable.

### Build et distribution

- **Installeurs macOS et Linux** : ajout des cibles de génération `.dmg`
  (macOS Intel et Apple Silicon) ainsi que `AppImage` et `.deb` (Linux), en
  complément de l'installeur Windows.
- **Publication multiplateforme automatisée** : un flux d'intégration continue
  construit et publie chaque système (Windows, macOS, Linux) dans la même
  release.

### Installation

Téléchargez `VerseCast-NDI-1.0.9-Setup.exe` ci-dessous, puis suivez
l'assistant d'installation. Vos réglages et vos données sont conservés lors de
la mise à jour depuis une version précédente.
