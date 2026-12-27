# Sécurité

## Signaler un problème de sécurité

Merci de ne pas ouvrir d’issue publique contenant des détails exploitables. Signalez le problème par un canal privé :

- utilisez GitHub Security Advisories si le dépôt le permet ;
- sinon, contactez l’éditeur ou le mainteneur par un canal privé indiqué sur son profil GitHub.

Indiquez si possible :

- la version concernée (`apps/desktop/package.json` et `RELEASE_NOTES.md`) ;
- le système d’exploitation et le mode d’exécution (développement, serveur unifié, application bureau) ;
- les étapes de reproduction ;
- l’impact estimé ;
- toute mesure d’atténuation connue.

**À CONFIRMER** : l’adresse de contact sécurité officielle et le délai de réponse ne sont pas définis dans le dépôt.

## Versions suivies

La version publiée de référence est celle de `apps/desktop/package.json` et de `RELEASE_NOTES.md` (actuellement `1.2.0`). Les versions antérieures ne font pas l’objet d’une politique de support écrite dans le dépôt.

## Modèle de sécurité et bonnes pratiques

- L’application est conçue pour un **réseau local de confiance**. N’exposez pas directement le serveur ou les interfaces sur Internet sans protection supplémentaire.
- Le panneau opérateur, les sorties et le moniteur sont destinés aux appareils de l’équipe de régie. Limitez l’accès au réseau de l’église et au poste de régie.
- Le **compagnon téléphone** utilise un PIN optionnel et des sessions de 24 heures. Activez-le uniquement lorsque nécessaire et régénérez le PIN si vous le jugez compromis.
- Le panneau **`/dock`** est réservé aux requêtes locales sur le poste de régie.
- Les réglages sensibles (mot de passe OBS, clés des sites de médias, hash du PIN du compagnon) sont stockés localement dans `settings.json`. Protégez l’accès au dossier de données du poste.
- Ne placez jamais de secret dans un fichier suivi par Git. Le fichier `.env` local est ignoré ; `.env.example` ne doit contenir que des valeurs fictives.
- `GH_TOKEN` ne sert qu’à la publication des releases ; utilisez un jeton à portée limitée et révoquez-le s’il a été exposé.
- Les imports de services `.vsct` sont vérifiés avant écriture ; les thèmes reçus perdent `customHtml` et `customCss`.
- Les bases EasyWorship sont toujours lues sur une copie, jamais modifiées.

## Périmètre

Sont notamment concernés : le serveur Fastify, l’API et le WebSocket, le panneau de contrôle, le renderer, l’application bureau, les imports de fichiers, le catalogue et les processus NDI.

Les problèmes de sécurité identifiés lors de l’audit de documentation sont transmis directement à l’éditeur et ne sont pas détaillés dans les documents publics.
