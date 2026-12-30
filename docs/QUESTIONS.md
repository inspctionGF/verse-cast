# Questions ouvertes

Les questions ci-dessous sont marquées « À CONFIRMER » dans la documentation. Elles ont été relevées lors de l’exploration du dépôt et de la rédaction. Mettre à jour le statut lorsqu’une décision est prise.

| ID | Question | Contexte / éléments observés | Statut |
|---|---|---|---|
| Q1 | Quelle est la version minimale officielle de Node.js et de npm ? | La documentation existante annonce Node.js 20+ et npm 10+ ; aucun champ `engines` n’est présent ; la CI utilise Node.js 24 ; npm 12 a été observé sur le poste de vérification et demande `--allow-git=all` lorsque les dépendances Git sont bloquées. | À CONFIRMER |
| Q2 | Quelle version doit être affichée comme version de référence ? | La racine, le serveur, le contrôle, le renderer et le shared sont en `1.0.0` ; `apps/desktop/package.json` et `RELEASE_NOTES.md` sont en `1.5.0` ; les tags montent jusqu’à `1.4.0`. | À CONFIRMER |
| Q3 | Quels systèmes d’exploitation sont officiellement supportés ? | La documentation parle de Windows/macOS et de Linux en développement ; `electron-builder` configure Windows NSIS, macOS DMG et Linux AppImage/deb. | À CONFIRMER |
| Q4 | Quels sont les prérequis NDI exacts ? | Le code utilise `@stagetimerio/grandiose`, mentionne NDI Tools et un runtime NDI ; la documentation existante parle du SDK NDI. | À CONFIRMER |
| Q5 | Quel est le titulaire des droits à afficher ? | Jean Kemy Morose, dans l’application, les licences et la documentation. | RÉSOLU |
| Q6 | Comment documenter la création de `GH_TOKEN` ? | `GH_TOKEN` est utilisé par `dist:desktop:publish` et par `scripts/dist-desktop.mjs`, mais n’était pas dans `.env.example`. Le scope recommandé et la procédure de création ne sont pas décrits dans le dépôt. | À CONFIRMER |
| Q7 | Quel est l’usage prévu de `scripts/gen-latest-yml.mjs` ? | Le script existe mais n’est appelé par aucun script npm ni workflow. | À CONFIRMER |
| Q8 | Quelle est la procédure officielle de construction du catalogue ? | `scripts/build-catalog.mjs` exige deux dossiers en arguments ; `npm run catalog:build` ne les fournit pas. Le dépôt ne contient pas le site vitrine `versecast.tech`. | À CONFIRMER |
| Q9 | Quel est le mode de déploiement réseau recommandé au-delà du réseau local ? | Le dépôt ne contient ni configuration TLS, ni reverse proxy, ni workflow de déploiement serveur. Le serveur écoute sur `0.0.0.0` par défaut. | À CONFIRMER |
| Q10 | Existe-t-il une procédure officielle de sauvegarde/restauration ? | **Préférences → Sauvegarde** et **Fichier → Sauvegarde…** copient et restaurent chants, bibles, médias, services et réglages ; voir le guide utilisateur. | RÉSOLU |
| Q11 | Quel est le statut de `VerseCast_NDI_PRD.md` ? | Le document est en anglais et décrit une version 1.0 ; il peut avoir divergé du code actuel. Est-il historique, contractuel ou archive ? | À CONFIRMER |
| Q12 | Faut-il mettre à jour les documents en créole haïtien ? | `INSTALLATION.ht.md`, `OBS.ht.md` et `ONBOARDING-SCRIPT.ht.md` contiennent des informations anciennes (port 3000, version 1.0.0, deux fenêtres). Ils sont actuellement préservés en l’état. | À CONFIRMER |
| Q13 | Quelle est l’adresse de publication officielle du site de documentation ? | VitePress est configuré et produit un site statique, mais aucun workflow ni domaine de publication n’est défini dans le dépôt. | À CONFIRMER |
| Q14 | Quelle est l’adresse de contact sécurité officielle ? | `SECURITY.md` renvoie vers GitHub Security Advisories ou un canal privé de l’éditeur, sans adresse dédiée dans le dépôt. | À CONFIRMER |
| Q15 | Faut-il documenter les versions antérieures dans `CHANGELOG.md` ? | Les tags existent (`v1.0.1` à `1.3.0`), mais `RELEASE_NOTES.md` ne détaille que la version courante (`1.5.0`). | À CONFIRMER |
| Q16 | Les captures d’écran de l’interface doivent-elles être ajoutées à la documentation ? | Aucune capture n’est utilisée dans les nouvelles pages ; l’interface est décrite par ses libellés réels. | À CONFIRMER |

## Questions traitées

Aucune pour le moment.
