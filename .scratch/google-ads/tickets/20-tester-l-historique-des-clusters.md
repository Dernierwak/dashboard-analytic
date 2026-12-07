# 20: Tester l'historique des clusters (recherche)

**Status:** ready-for-agent
**Type:** recherche, sans code de produit
**Bloqué par:** —

L'avant / après (ticket 12) compare les clusters de la semaine avant et de la
semaine après un jour de modification. Aujourd'hui,
`google_ads_search_term_clusters` est **écrasée à chaque passage** (une seule
fenêtre de 90 jours, aucun historique). Deux pistes :
- **(a) Demander à Google les clusters d'une semaine précise**, au moment où on
  en a besoin : `campaign_search_term_insight` accepte un filtre
  `segments.date` dans le WHERE (mais pas dans le SELECT) ;
- **(b) Garder une photo par semaine** dans une table d'historique.

Avant de choisir, il faut mesurer, sur deux campagnes Search (une à fort
volume, une à faible volume) :
1. **Une fenêtre de 7 jours est-elle acceptée** ? Combien de clusters et de
   clics rend-elle, face à la fenêtre de 90 jours ?
2. **Les `cluster_id` sont-ils stables d'une fenêtre à l'autre** ? Pour trois
   semaines consécutives : part des identifiants communs, et même libellé pour
   un même identifiant ? Un identifiant de la semaine 1 est-il dans la fenêtre
   de 90 jours ?
3. **La part du fourre-tout** (libellé vide) sur 7 jours, face à 90 jours, en
   clics et en impressions.
4. **La part des clics détaillés** : la somme des termes listés face au total
   du cluster, sur 7 jours.
5. **Jusqu'où remonte-t-on** ? La plus ancienne semaine que Google rend encore.
6. **Le coût en requêtes** : combien d'appels pour une lecture avant / après (2
   semaines × 1 campagne).

**Règles** :
- **Aucune donnée client dans le dépôt** (`CLAUDE.md` §7). Les sorties brutes
  et les noms réels vont dans `.scratch/prive/` (ignoré par git). Ce ticket ne
  reçoit que des résultats anonymisés : « campagne A (fort volume) »,
  « campagne B (faible volume) », des parts et des comptes, aucun nom de
  cluster ni de terme.
- **Aucun secret affiché** : les jetons se lisent dans l'environnement ou en
  base, et ne s'impriment jamais.
- **Lecture seule**, chez Google comme en base.

**Rendu** : une section `## Answer` dans ce ticket. Elle donne les six
réponses, puis une recommandation entre (a) et (b) avec sa raison.
