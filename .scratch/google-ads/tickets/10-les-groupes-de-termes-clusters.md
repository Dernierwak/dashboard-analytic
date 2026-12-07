# 10: Les Groupes de termes, mode Clusters Google

**Status:** resolved

**Blocked by:** 09

**What to build:** un sélecteur **Mots-clés | Clusters Google** en tête du
module. En mode Clusters, les mêmes termes se rangent sous les groupes que
Google forme ; le coût s'écrit « — » et le réglage de taille Coût est barré.
« Sans cluster » et « N petits clusters » (≤ 5 clics) sont hachurés, en
dernier, avec leur raison.

Spec : § Les colonnes et tables nouvelles (clusters), § Groupes de termes,
§ Further Notes 1 et 2 (choix par défaut). Faits d'API : ticket 19 de la carte.

- [ ] Récolte par campagne Search (`campaign_search_term_insight`, une campagne par requête) et au niveau compte (`customer_search_term_insight`), **fenêtre agrégée des 90 derniers jours pleins**, sans `segments.date`, relue en entier à chaque passage ; cluster (`id`, libellé), impressions, clics, conversions, termes listés.
- [ ] Harnais récolte : aucun coût écrit ; fourre-tout au libellé vide conservé.
- [ ] Le module écrit sa fenêtre de 90 jours quand elle diffère de la période du Bandeau.
- [ ] « Toutes les campagnes » lit le niveau compte et dit qu'il mêle Search et PMax, sans comparaison avec le mode Mots-clés.
- [ ] Un terme rangé dans deux clusters relie les deux grappes ; part masquée = total du cluster − termes listés ; une phrase dit qu'un sujet peut faire un cluster par langue.
- [ ] Harnais page : coût « — », petits clusters regroupés, fourre-tout, terme dans deux grappes.
- [ ] `py_compile`, `tsc`, `build` verts, 18 routes. Visible après un passage du worker — le dire.

## Answer

Construit sur `google-ads/10-les-groupes-de-termes-clusters`, fusionné dans `google-ads/construction` (`7102f5d`), arrivé dans `main` par la PR #14 (`google-ads/comme-meta`). Harnais : `.scratch/google-ads/harnais/10-les-groupes-de-termes-clusters/`. À la fusion : tous les harnais présents relancés et verts, `tsc` et `build` verts, 18 routes, `py_compile` sur le Python touché.

**Non vérifié ici** : l'écran sur un compte réel et l'appel réel à Google — c'est le contrôle bout à bout du ticket 11.

<details><summary>Journal de livraison (choix par défaut, écarts, reste à voir en vrai)</summary>

# Livré — ticket 10 : les Groupes de termes, mode Clusters Google

Branche `google-ads/10-les-groupes-de-termes-clusters`, `4c85f9e` (poussé), partie de
`origin/google-ads/construction` = `2ab6980` (toujours à jour au push).

## Construit
- Récolte : `fetchers/clusters_termes.py` — `fenetre_de(today)` = 90 jours pleins (veille incluse, jour en cours
  exclu) ; liste des campagnes `SEARCH` avec impressions dans la fenêtre, puis le compte (`customer_search_term_insight`)
  et chaque campagne (`campaign_search_term_insight`, `campaign_id = X`) : clusters (id, libellé, impr., clics, conv.)
  puis termes (`segments.search_term` + `search_subcategory`). Date en WHERE seulement, jamais au SELECT ; aucun coût.
  Si la requête de termes sans filtre de cluster est refusée → relue un cluster à la fois (la doc v26 ne tranche pas).
  Une erreur sur un niveau → rien écrit pour lui, NOMMÉ dans le mot de fin. `lignes_de` pur.
  `source_data/google.py` `upsert_google_clusters_termes` (lots de 1 000, conflit `user_id,campaign_id,cluster_id`) ;
  `sync.py` : étape après les termes, toujours la fenêtre de 90 j (`depuis` sans effet).
- Schéma : **section 3septies** `google_ads_search_term_clusters` (avant la 15) — `campaign_id ''` = compte, `terms` jsonb,
  `window_start/end`, pas de coût ; unique (user, campagne, cluster) ; RLS `*_own`, 15.1, CONTRÔLE ; contrôle A 23 → 24.
  Rien n'est effacé : un cluster disparu garde sa ligne et son ancienne fenêtre, la page ne lit que le dernier passage.
  SQL exact : `notes/sql-10.sql`.
- Page : `lib/google/termes.ts` — `ModeGroupes` + `"clusters"`, `TAILLES_SANS_OBJET`, `LigneClusterGoogle`,
  `contenuClusters` (petits ≤ 5 clics regroupés, « Sans cluster », masques par grappe, `fenetre`, `phrases`) ; `non-lu`
  porte le mode. `donnees.ts` `lireClusters` (paginé, seulement si `gm=clusters`). `groupes-de-termes.tsx` : sélecteur
  visible aussi en non-lu, Coût barré (span `line-through`, `aria-disabled`), phrases sous les totaux, sous-titre par mode.

## Harnais
- `python3.12 -I .scratch/google-ads/harnais/10-les-groupes-de-termes-clusters/test_recolte.py` → vert
- `sh .scratch/google-ads/harnais/10-les-groupes-de-termes-clusters/lancer.sh` → 18/18
- 05 et 09 Python : l'étape 10 neutralisée dans leur essai de sync ; 01–09 TS et Python verts.
- tsc vert, build vert, 18 routes ; py_compile OK.

## Reste à vérifier en vrai (ordre)
1. **David joue la section 3septies du `000`** avant le worker. La page tient sans (« n'ont pas pu être lus »).
   Migration non essayée (pas de Postgres local).
2. **Un passage du worker** : `weekly-fetch.yml` à la main (`mode=mise_a_jour`, `force` non nécessaire — la fenêtre de
   90 j est relue à chaque passage) ou le cron 07:00 UTC. Visible seulement après.
3. Appel réel non fait (pas de secrets locaux) : à confirmer au 1er passage — que `segments.date` en WHERE seul est
   accepté, le nom JSON `categoryLabel`, et si la requête de termes sans filtre de cluster passe (sinon ≈ 960 requêtes
   au compte chez A : durée du passage à surveiller).
4. Chrome : bascule des modes, Coût barré, petits clusters / Sans cluster hachurés, phrases, « Toutes les campagnes ».

## Écarts / choix
- Ordre des spéciales : « N petits clusters » puis « Sans cluster » (dernier).
- Un cluster aux clics non rendus n'est pas déclaré petit. Part masquée globale `null` dès qu'un cluster a des termes
  au-delà de son total. Les phrases ne s'affichent que s'il y a des grappes.
- Mot de fin : « tranche(s) clusters REFUSÉE(S) » (gabarit commun), alors qu'il s'agit d'un niveau.

</details>
