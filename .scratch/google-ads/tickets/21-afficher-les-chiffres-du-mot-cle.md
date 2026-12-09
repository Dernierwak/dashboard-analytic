# 21: Afficher les chiffres du mot-clé dans le tableau du cluster

**Status:** construit — PR #28 (empilée sur la #27), branche `google-ads/21-chiffres-mot-cle`. Contrôles verts (15 harnais TS, tsc, build à 18 routes) ; lecture vérifiée sur données réelles, sans écriture. Pas encore `resolved` : le rendu n'a pas été vu dans un navigateur.
**Bloqué par:** 14 (la table), 17 (l'écran)
**Couches:** lecture, page

Le ticket 14 récolte `google_ads_keywords`, mais aucun écran ne la lit encore.
Le groupe « Mot-clé · rapport Google » du tableau du cluster (ticket 17) affiche
« — » avec « à récolter (ticket 14) ».

**À faire** :
- lire `google_ads_keywords` pour la campagne choisie, sur la fenêtre des
  clusters, sans le jour en cours, en paginant (PostgREST plafonne à 1 000
  lignes). Joindre par texte + type de correspondance, comme le lien terme ↔
  mot-clé ;
- remplir le groupe avec les colonnes de la vue ;
- dire l'écart entre le mot-clé et la somme de ses termes détaillés (« X clics
  de ce mot-clé viennent de termes que Google ne détaille pas ») ;
- retirer la mention « à récolter (ticket 14) ».

**Vérification** : harnais de lecture sur des lignes inventées ; `tsc` et build
verts à 18 routes.
