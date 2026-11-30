# 11: Reprise de l'historique et contrôle bout à bout

**Status:** ready-for-agent

**Blocked by:** 01, 02, 03, 04, 05, 06, 07, 08, 09, 10

**What to build:** la page Google a du passé et ses chiffres se retrouvent dans
Google Ads. L'historique par jour est repris par la récolte complète (37 mois au
plus) ; un contrôle de bout en bout, après un passage réel du worker, confirme
chaque module dans Chrome.

Spec : § La récolte (reprise), § Testing Decisions (ce qui ne se teste qu'en
vrai).

- [ ] Reprise lancée par la récolte complète (départ forcé) depuis l'onglet GitHub Actions — commande et paramètres écrits dans le ticket ; `change_event` garde ses 30 jours.
- [ ] Totaux d'octobre 2026 du compte A face à Google Ads (repère du ticket 10 de la carte : 182 679 impressions, 15 688 clics, 8 703,37 CHF, 303,69 conversions) ; tout écart est expliqué ou devient un ticket.
- [ ] Chrome : les trois vues, une campagne choisie, la Comparaison (Tous / Search / PMax), le Tableau déplié sur un Search et un PMax, point → panneau du jour, « Lire » → une annonce Search, les deux modes des Groupes de termes, un lien partagé qui rouvre le même état.
- [ ] Aucune page de contrôle temporaire restante, aucune référence à son échafaudage ; 18 routes.
- [ ] La carte (`../map.md`) et la spec notent ce qui a été construit ; les suites relevées en chemin vont au `BACKLOG.md` ou en ticket.

## Marche à suivre (écrite le 2026-11-30, attend David)

État : `google-ads/construction` (`5413bba`) = `main` + ticket 08 + corrections de revue. 01–07, 09, 10 sont déjà dans `main` (PR #14).

1. **SQL Editor**, sections additives du `saas/data/supabase/migrations/000_run_me_all.sql` (aucun DELETE/TRUNCATE ; les seuls DROP sont `DROP … IF EXISTS` suivis de leur `CREATE`) — vérifier d'abord lesquelles existent déjà en base :
   - 3quater `google_ads_conversion_actions`, `google_ads_conversions_by_action` (ticket 03)
   - 3quinquies `google_ads_asset_group_insights` (05)
   - 3sexies `google_ads_search_terms` (09)
   - 3septies `google_ads_search_term_clusters` (10)
   - 3octies `google_ads_ad_contents` (08)
   puis le bloc CONTRÔLE de fin de fichier.
2. **Fusionner `google-ads/construction` dans `main`** (PR) → déploiement Vercel.
3. **Reprise de l'historique** : GitHub Actions → `weekly-fetch.yml`, mode complet avec départ forcé (`mode=complete`, `force=true`, `depuis` = le plus ancien jour voulu, 37 mois au plus). `change_event` reste à 30 jours.
4. **Contrôle** : totaux d'octobre 2026 du compte A face à Google Ads ; puis Chrome, la liste ci-dessus — plus les Groupes de termes qui suivent le Bandeau, le tri du Classement, Coût barré en mode Clusters.
5. Au premier passage : regarder la durée de l'étape clusters (repli possible à ~960 requêtes chez A) et si une valeur de conversion NULL isolée ne met pas toute la sélection à « — » (BACKLOG).

Décisions attendues de David : bucket des images d'annonces (public/privé) ; date du journal pour un membre invité (RLS `couverture_recolte`) ; vue par défaut Notoriété ; devise CHF en dur.
