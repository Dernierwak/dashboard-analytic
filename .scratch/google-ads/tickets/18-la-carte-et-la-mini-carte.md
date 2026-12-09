# 18: La carte de proximité et la mini-carte

**Status:** construit — PR #31 (empilée sur la #28), branche `google-ads/18-carte`. Contrôles verts (16 harnais TS dont le 18 à 29 tests, tsc, build à 18 routes). Pas encore `resolved` : rendu non vu dans un navigateur, vraies positions après la #26, la section 32 et un passage du worker.
**Bloqué par:** 16, 17
**Couches:** page

La carte de la maquette v15, au-dessus du module du ticket 17 :
- **Les termes** sont des points aux positions du ticket 16, à la couleur claire
  de leur cluster.
- **Les clusters** sont des disques au milieu de leurs termes : taille =
  impressions, couleur = cluster ; une simulation de collisions évite les
  chevauchements. Les étiquettes : les 8 plus gros clusters, ceux à l'écart, et
  le choisi.
- **Au clic** sur un cluster, il est choisi ; ses termes passent en couleur
  forte, les autres s'effacent, et il est seul nommé. Un nouveau clic, un clic
  dans le vide ou Échap désélectionnent.
- **Le survol d'un mot-clé** (tableau ou vue d'ensemble) allume ses termes ; un
  clic le fixe. Dans la vue d'ensemble, les termes prennent la couleur de leur
  cluster.
- **La mini-carte** « Performance des clusters · ● cluster · ◆ mot-clé » : les
  impressions en échelle log, les clics en symlog, et des lignes de CTR à 5 %
  et 20 %. Les mots-clés du cluster choisi y sont en losange. Le survol d'un
  disque allume son point, et inversement.
- **« Hors carte »** : les clusters sans terme détaillé sont nommés sous la
  carte.
- Bouton « Agrandir la carte ». Une légende d'une ligne.

**Vérification** : comme le 17, plus un contrôle visuel dans le navigateur en
local (`next dev` sur un `.next` propre).
