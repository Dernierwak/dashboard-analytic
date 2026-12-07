# 20: Tester l'historique des clusters (recherche)

**Status:** resolved (2026-12-07) — recommandation (a), à valider par David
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

## Answer

Mesuré le 2026-12-07, en lecture seule (API v26, `googleAds:searchStream`,
86 appels). Les fenêtres s'arrêtent au plus tard la veille. Trois campagnes
Search du même compte : **A** (fort volume), **B** (faible volume), **C**
(active sans interruption depuis fin août 2024, témoin d'ancienneté). Les sorties
brutes restent hors du dépôt.

Requête des clusters :
```
SELECT campaign_search_term_insight.id, campaign_search_term_insight.category_label,
       metrics.impressions, metrics.clicks, metrics.conversions
FROM campaign_search_term_insight
WHERE segments.date BETWEEN '<début>' AND '<fin>'
  AND campaign_search_term_insight.campaign_id = <id>
```

1. **Fenêtre de 7 jours : acceptée**, pour toutes les semaines essayées.
   - **A** : 39 à 40 clusters par semaine, contre 40 sur 90 jours.
   - **B** : 14 à 17 clusters par semaine, contre 25 à 27 sur 90 jours.
   - **Les semaines s'additionnent exactement** : chez A, la somme de trois
     semaines égale la fenêtre de 90 jours, sans aucun écart sur les 40
     clusters (recalculé par le coordinateur : 14 774 clics des deux côtés).
   - Sur 10 semaines de B et C, la somme des clusters, fourre-tout compris,
     égale le total de la campagne (`FROM campaign`).
2. **Les `cluster_id` sont stables.** Aucun identifiant n'a changé de
   libellé, et aucun libellé n'a été porté par deux identifiants.
   - **A** : d'une semaine à la suivante, Jaccard de 0,95 à 0,97 ; 38
     identifiants sur 40 sont présents dans les trois semaines ;
   - **B** : Jaccard de 0,68 à 0,72. Le roulement vient de clusters à 0 clic ;
   - tout identifiant d'une semaine se retrouve dans la fenêtre de 90 jours,
     avec le même libellé ;
   - **C** : 20 identifiants communs entre décembre 2024 et novembre 2026, avec
     les mêmes libellés.
   - *Non mesuré* : si Google réapplique son découpage actuel au passé, ce que
     la stabilité sur deux ans suggère, et si une même semaine passée change
     d'une lecture à l'autre. Il faudra la relire dans quelques semaines.
3. **Fourre-tout : un seul par fenêtre, et la semaine ne le gonfle pas.**
   - **A** : 1,6 à 2,5 % des clics par semaine, 2,2 % sur 90 jours ;
     8,8 à 9,9 % des impressions, contre 9,3 %.
   - **B** : 34 à 45 % des clics, 42 à 47,5 % sur 90 jours ; environ 50 % des
     impressions.
   - Sa part dépend de la campagne (chez C, de 15 à 50 % selon les périodes),
     pas de la durée de la fenêtre.
4. **Clics détaillés, sur une semaine** : A 92 % (94 % hors fourre-tout),
   B 43,8 % (73,7 % hors fourre-tout). Les termes demandent **un appel par
   cluster** : sans filtre sur un cluster, Google refuse la requête
   (`REQUIRES_FILTER_BY_SINGLE_RESOURCE`). Le fourre-tout ne liste jamais de
   termes. `search_subcategory` revient toujours vide.
5. **Aucune limite trouvée dans le passé.** Google rend les clusters dès la
   première semaine de diffusion : 2 ans et 3 mois pour C, avec des chiffres
   complets ; une semaine sans diffusion rend 0 ligne, sans erreur.
   *Non mesuré* : au-delà de 2 ans et 3 mois, faute de campagne Search plus
   ancienne.
6. **Coût d'une lecture avant / après** (2 semaines × 1 campagne) :
   - **2 appels** pour les clusters seuls ;
   - **environ 30 à 80 appels** avec leurs termes (un par cluster et par
     semaine, fourre-tout sauté).

   Les deux semaines ne tiennent pas dans un seul appel : `segments.week` est
   refusé dans le SELECT (`PROHIBITED_SEGMENT_IN_SELECT_OR_WHERE_CLAUSE`).

**Recommandation : (a), interroger Google par semaine, à la demande.**
- La semaine est acceptée et exacte.
- Google garde l'historique lui-même, sur au moins 2 ans.
- Les identifiants sont stables : avant et après se rapprochent sans table de
  correspondance.
- Le coût est faible : 2 appels, et les termes peuvent se lire seulement à
  l'ouverture d'un cluster.

Une photo hebdomadaire (b) n'apporterait rien de plus, et ne couvrirait que les
semaines écoulées depuis sa création. **Réserve** : si Google réapplique son
découpage actuel au passé, l'avant / après montre le découpage d'aujourd'hui.
C'est cohérent pour comparer, mais ce n'est pas « ce que Google affichait à
l'époque ».

**Précision du coordinateur : comment (a) se traduit dans Pulse.** Le site
n'appelle jamais Google ; tout passe par le worker, qui écrit dans Supabase.
« À la demande » devient donc : **à chaque passage, pour chaque jour de
modification de la campagne, le worker lit les clusters de la semaine avant et
de la semaine après (2 appels), et les enregistre, rattachés à ce jour.**
- Tant que la semaine après n'est pas finie, la lecture est « en cours » et se
  refait au passage suivant.
- Les termes (un appel par cluster) peuvent n'être lus que pour les clusters qui
  bougent, ou pas du tout au début : leur écart se lit déjà dans
  `google_ads_search_terms`, qui est quotidien.
- Ce n'est pas une photo par semaine (b) : seules les semaines autour d'une
  modification sont lues, et elles peuvent l'être après coup, puisque Google
  garde l'historique.
