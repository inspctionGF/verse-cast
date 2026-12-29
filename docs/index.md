---
layout: home

hero:
  name: VerseCast NDI
  text: Documentation de la régie et de la projection
  tagline: Installer, configurer, utiliser et maintenir l’application locale de projection pour les cultes et services d’église.
  actions:
    - theme: brand
      text: Guide utilisateur
      link: /guide-utilisateur
    - theme: alt
      text: Installation
      link: /installation
    - theme: alt
      text: Contribuer
      link: https://github.com/inspctionGF/verse-cast/blob/main/CONTRIBUTING.md

features:
  - title: Installer et démarrer
    details: Prérequis, installation développeur, serveur unifié, application bureau et vérifications.
    link: /installation
  - title: Comprendre la configuration
    details: Variables d’environnement, chemins de données, modes réseau et réglages locaux.
    link: /configuration
  - title: Utiliser la régie
    details: Rechercher un verset, préparer un service, gérer les chants, les sorties, le minuteur et le compagnon.
    link: /guide-utilisateur
  - title: Architecture et API
    details: Flux REST/WebSocket, sorties, NDI, base de données et référence des routes.
    link: /architecture
---

## Par public

### Opérateur de régie

Commencez par le [guide utilisateur](/guide-utilisateur), puis consultez le [dépannage](/depannage) en cas de problème pendant le culte. Les raccourcis clavier et les parcours par tâche y sont décrits.

### Responsable projection ou installation

Lisez [Installation](/installation), [Configuration](/configuration) et [Déploiement](/deploiement). Pour OBS et NDI, consultez le [guide OBS](/OBS.fr) et la section NDI du guide utilisateur.

### Pasteur ou responsable du moniteur

Le moniteur pasteur est décrit dans le [guide utilisateur](/guide-utilisateur). Il s’ouvre sur `/monitor` et suit la sortie choisie.

### Développeur ou mainteneur

Consultez [Architecture](/architecture), [API](/api), [Base de données](/base-de-donnees) et [Contribuer](https://github.com/inspctionGF/verse-cast/blob/main/CONTRIBUTING.md). Les conventions internes restent dans `AGENTS.md` et `DESIGN.md` à la racine du dépôt.

## Documents existants

- [Installation en créole haïtien](/INSTALLATION.ht)
- [Guide OBS en créole haïtien](/OBS.ht)
- [Script d’onboarding en créole haïtien](/ONBOARDING-SCRIPT.ht)
- [Checklist pilote](/CHECKLIST-PILOTE.fr)
- [Validation KWK](/REFS-KWK-QA)
- [Notes produit pour la landing page](/LANDING-PAGE.fr)
- [Notes pour le site vitrine](/SITE-WEB.fr)

Les documents créoles existants sont conservés dans leur langue et à leur emplacement. Les écarts factuels connus sont consignés dans [Constats](/CONSTATS) et les questions non tranchées dans [Questions ouvertes](/QUESTIONS).

## Licence et support

VerseCast NDI est distribué sous GNU GPL version 3, avec une exception pour la bibliothèque NDI. Voir `LICENSE`, `LICENSE-NDI-EXCEPTION` et `NOTICE` à la racine du dépôt. Le dépôt public est [inspctionGF/verse-cast](https://github.com/inspctionGF/verse-cast).
