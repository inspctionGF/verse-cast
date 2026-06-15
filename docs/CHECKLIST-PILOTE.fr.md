# Checklist pilote église — VerseCast NDI v1.0

Scénario : culte de 2 heures. Cocher chaque point après validation sur site.

## Avant le culte (30 min)

- [ ] Installateur Windows testé sur le PC projection
- [ ] VerseCast démarre : fenêtre Contrôle + Sortie OBS
- [ ] OBS : source « Capture fenêtre » → VerseCast Sortie OBS
- [ ] obs-ndi actif (si diffusion LAN requise)
- [ ] Moniteur pasteur : `/monitor` sur second écran ou tablette LAN
- [ ] Ethernet recommandé pour le PC opérateur
- [ ] Thème visuel du jour sélectionné

## Pendant le culte

- [ ] Recherche référence `< 5 s` (ex. Jean 3:16, Psaumes 23:1)
- [ ] Affichage verset → visible Sortie OBS `< 200 ms` (ressenti)
- [ ] Mode noir (B) entre deux lectures — flux OBS stable
- [ ] File d'attente : 3 versets préparés, touche N fonctionne
- [ ] Mode bilingue KWK+LSG testé (si public mixte)
- [ ] Historique : réafficher un verset précédent
- [ ] WebSocket « Live » vert pendant toute la session
- [ ] Aucun crash serveur / Electron sur 2 h

## Après le culte

- [ ] Noter latence perçue (1–5)
- [ ] Noter stabilité NDI/OBS (1–5)
- [ ] Lister versets créoles mal résolus (voir REFS-KWK-QA.md)
- [ ] Tickets support ≤ 2 par déploiement (objectif PRD)

## Sign-off

| Rôle | Nom | Date | OK |
|------|-----|------|-----|
| Opérateur | | | |
| Directeur média | | | |
| IT | | | |
