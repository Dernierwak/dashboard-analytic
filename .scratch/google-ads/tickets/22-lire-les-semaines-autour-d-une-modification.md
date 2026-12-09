# 22: Lire les clusters des semaines autour d'une modification (worker)

**Status:** ready-for-agent (après la fusion de #24 et #25 : même parcours de récolte)
**Bloqué par:** 19 (les négatifs), 20 (la recherche)
**Couches:** schéma (section 34), récolte

Décidé par David (ticket 12, 2026-12-07) : l'avant / après compare la **semaine
avant** et la **semaine après** un jour de modification de mots-clés (ajout,
suppression, pause, réactivation, négatif ajouté ou retiré). Le ticket 20 a
mesuré que Google rend les clusters d'une semaine précise, exacts et stables, sur
au moins 2 ans, pour 2 appels.

**À faire** :
- à chaque passage, pour chaque jour de modification de la catégorie `motcle`
  (lu dans `platform_changes`, `extra_data.motcle` depuis le ticket 19), lire
  `campaign_search_term_insight` sur la semaine avant (J−7 à J−1) et la semaine
  après (J+1 à J+7), et les écrire dans une table
  `google_ads_cluster_weeks` (user_id, campaign_id, jour_modification, semaine
  `avant`/`apres`, cluster_id, category_label, impressions, clics,
  conversions), section **34** ;
- tant que la semaine après n'est pas finie (le jour en cours exclu), la
  lecture est « en cours » et se refait au passage suivant ; une fois finie, on
  ne la relit plus ;
- les termes de chaque cluster (un appel par cluster) ne sont **pas** lus ici :
  l'écran tire leur écart de `google_ads_search_terms`, déjà quotidien ;
- les anciens changements sans `extra_data.motcle` (hors des 30 jours de
  `change_event`) ne déclenchent rien.

**Vérification** : harnais sur des réponses figées et inventées ; le résultat
réel après la section 34 jouée et un passage du worker.
