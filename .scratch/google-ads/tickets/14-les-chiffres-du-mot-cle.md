# 14: Récolter les chiffres du mot-clé lui-même

**Status:** resolved (2026-12-08). Réalisé et vérifié en production : la somme
des mots-clés égale les totaux des 13 campagnes Search. PR #24 prête à fusionner
(branche `google-ads/14-mots-cles`, section 30 du schéma). Tant qu'elle n'est
pas fusionnée, le passage quotidien (qui tourne sur `main`) ne remplit pas la
table. L'affichage des chiffres à l'écran est le ticket 21.
Sorti du ticket 12. Il remplit le groupe « Mot-clé · rapport Google » du tableau
du cluster (ticket 17, qui affiche « — » en attendant).
**Couches:** schéma, récolte

**Demande de David (2026-12-06)** : « le mot-clé et le total des termes de
recherche font les mêmes résultats ou pas ? Si pas, ajoute une colonne mot-clé
seul. »

**Réponse mesurée : non.** Le rapport des termes de recherche de Google ne
détaille pas les termes à faible volume. Leur somme est donc plus petite que les
chiffres de la campagne, et sera plus petite que ceux de chaque mot-clé. Mesure
sur la fenêtre des clusters, sans le jour en cours (`google_ads_insights` contre
`google_ads_search_terms`) :

| Campagne | Clics campagne | Clics des termes | Impr. campagne | Impr. des termes | Coût campagne | Coût des termes |
|---|---|---|---|---|---|---|
| campagne B | 276 | 142 (51 %) | 8 944 | 4 411 (49 %) | 1 170,43 CHF | 602,42 CHF (51 %) |
| campagne A | 10 175 | 9 434 (93 %) | 35 720 | 30 635 (86 %) | 627,15 CHF | 581,10 CHF (93 %) |

Sur la campagne B, la moitié des clics et du coût passent par des termes que Google ne
détaille pas. La colonne « Le mot-clé entier » de la maquette v13 (somme de ses
termes) **sous-estime donc le mot-clé** d'autant.

**Ce qui manque** : aucune table de mots-clés en base, et la récolte ne lit pas
`keyword_view` (`git grep keyword_view saas/collecte` est vide).

**À faire** :
- récolter `keyword_view` par jour : `ad_group_criterion.criterion_id`,
  `keyword.text`, `keyword.match_type`, clics, impressions, coût et
  conversions. C'est une nouvelle table `google_ads_keywords`, ajoutée à
  `000_run_me_all.sql` ;
- dans le tableau du cluster, ajouter la colonne **« Mot-clé (rapport
  Google) »** : ses clics, impressions, CTR et CPC tels que Google les compte ;
- garder « somme de ses termes » à côté, et nommer l'écart (« X clics de ce
  mot-clé viennent de termes que Google ne détaille pas ») ;
- vérification : la somme des mots-clés d'une campagne Search doit retomber sur
  `google_ads_insights` de la campagne. Ce n'est visible **qu'après un passage
  du worker** : lancer `weekly-fetch.yml` à la main, avec `force` et le
  `user_id`.

## Comments

**2026-12-06, construction (agent) et contrôle (coordinateur).**
- Livré dans la PR #24 :
  - `fetchers/mots_cles.py` ;
  - `upsert_google_mots_cles` dans `source_data/google.py`, par lots de 1 000,
    avec la clé `user_id, campaign_id, ad_group_id, criterion_id, date_start` ;
  - un point de reprise propre (30 jours de recouvrement), et une étape juste
    après les termes dans `sync.py` ;
  - la section 3decies de `000_run_me_all.sql` (RLS, partage invité, contrôle
    final).
- **Champs GAQL corrigés par l'agent** : `ad_group_criterion.keyword.text` et
  `ad_group_criterion.keyword.match_type` (et non `keyword.text`). La date
  s'appelle `date_start`, comme les autres tables Google.
- **Contrôlé par le coordinateur** : les harnais 14, 02, 05 et 10 sont verts.
  Les seuls `DROP` sont des `DROP POLICY` et `DROP TRIGGER IF EXISTS`, suivis de
  leur recréation (le script reste rejouable, aucune donnée détruite).
- **Corrigé par le coordinateur** : l'agent avait commité `supabase/.temp/`
  (version de la CLI, nom du projet et de l'organisation). Ils sont retirés et
  ignorés. La PR a été refaite en un seul commit propre (#24) : plus rien
  dans l'historique de la branche.
- **Ordre de mise en service** :
  1. rejouer `000_run_me_all.sql` (sinon l'étape des mots-clés plante et coupe
     la fin de la récolte Google) ;
  2. fusionner ;
  3. lancer `weekly-fetch.yml` à la main (`force`, `user_id`) ;
  4. passer la requête de contrôle de la PR : la somme des mots-clés doit
     retomber sur `google_ads_insights`.
- **Leçon pour les briefs d'agents** : leur faire relire `git status` avant de
  commiter, et nommer `supabase/.temp/` comme interdit.

**2026-12-07, mise en service et contrôle (coordinateur).**
- **Schéma** : seule la section 3decies (la table, ses politiques et le
  partage invité) a été jouée en production, pas tout `000_run_me_all.sql`.
  Le script complet contient des instructions destructrices venues de `main`
  (`DROP COLUMN IF EXISTS`, `DROP TABLE IF EXISTS`, un `UPDATE`) qu'il n'y avait
  aucune raison de rejouer. Contrôlé ensuite : la table existe, avec ses 14
  colonnes, la RLS active et 8 politiques.
- **Passage du worker** lancé sur la branche de la PR, pour un seul compte
  (`weekly-fetch.yml`, `mise_a_jour`, `user_id`) : succès ; 23 738 lignes de
  mots-clés, aucune tranche refusée, rapport republié (aucun email envoyé).
- **Contrôle du ticket** : sur les 30 derniers jours, sans le jour en cours, la
  somme des mots-clés retombe **exactement** sur `google_ads_insights` pour les
  13 campagnes Search, en clics, en impressions et en coût. Premier jour récolté
  : 2026-01-01.
