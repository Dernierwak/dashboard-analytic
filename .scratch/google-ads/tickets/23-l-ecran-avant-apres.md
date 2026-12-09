# 23: L'écran de l'avant / après

**Status:** needs-triage (attend le 22 et la fusion de la #23)
**Bloqué par:** 22, 17
**Couches:** lecture, page

La maquette de l'avant / après, validée par David le 2026-12-07 (« j'aime bien
qu'on voit l'évolution… terme disparu, nouveau terme… les grosses métriques en
dessus ; ce jour, on a modifié ; avant, après »). Elle est hors du dépôt
(données client).

**Le parcours** : dans la Tendance, un jour de modification est marqué ; un clic
ouvre le panneau du jour, qui dit ce qui a changé, puis montre :
- les **totaux** de la campagne, de la semaine avant à la semaine après
  (clics, impressions, CTR, CPC), avec les termes hors clusters ;
- le **tableau des clusters** (semaine avant en gris, semaine après, écart),
  rangé par écart de clics, avec les étiquettes « nouveau » et « disparu » ;
  un clic sur un cluster montre ses mots-clés, avant → après, puis les
  **termes apparus et disparus** ;
- le **déplacement** de chaque cluster : une flèche de l'avant vers l'après,
  en impressions × clics ;
- un encadré « Comment lire », avec ses pièges (la saison, les petits nombres,
  ce qu'un écart ne prouve pas) ;
- « en cours » tant que la semaine après n'est pas finie, sans écart.

**Correction demandée sur la maquette** : utiliser **les clusters propres à
chaque semaine** (ticket 22), et non le rangement des 90 jours appliqué aux deux.

**Vérification** : harnais de lecture sur des lignes inventées ; `tsc` et build
verts à 18 routes ; rendu regardé dans un navigateur.
