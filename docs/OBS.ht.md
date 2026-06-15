# Gid OBS — VerseCast NDI

Gid sa a eksplike kijan pou kaptire sòti VerseCast nan OBS Studio pou difizyon lokal oswa an liy.

## Metòd 1 — Navigatè transparan (rekòmande)

1. Louvri VerseCast (`npm run dev:desktop` oswa enstalatè a).
2. Nan panèl **Kontwòl**, louvri **Lyen reji** epi kopye **Overlay OBS (transparan)**.
   - Egzanp : `http://localhost:3847/output/?transparent=1`
3. OBS → **Sous** → **Navigateur** — 1920×1080.

## Metòd 2 — Chromakey

1. Chwazi tèm **Chromakey OBS** nan VerseCast.
2. Sous Navigateur san paramèt `transparent`.
3. Ajoute filtre **Chroma Key** (#00FF00) nan OBS.

## Metòd 3 — Kaptire fenèt (Desktop)

Kaptire fenèt **VerseCast — Sortie OBS** an 1920×1080.

## Metòd 4 — NDI natif (Desktop)

1. Enstale [SDK NDI](https://ndi.video/) sou PC a.
2. Nan **Lyen reji**, aktive **NDI natif**.
3. Sou lòt PC sou rezo a, ajoute sous **NDI** — non **VerseCast**.

## Touche enpòtan

| Touche | Aksyon |
|--------|--------|
| Antre | Voyé live |
| Espas | Vès kap vini (fil) |
| Echap | Kache ekran |
| B | Kache ekran |
| Q | Ajoute nan fil |
| N | Kap vini |
| Ctrl+K | Rechèch |

## Monitè konfyans

Kopye URL **Monitè pastè** nan **Lyen reji** oswa louvri `/monitor`.

## Depanaj

**Ekran nwa** — Endikatè **Live** vèt, pò **3847** reponn.

**NDI pa parèt** — SDK NDI enstale, VerseCast Desktop ak NDI aktive.
