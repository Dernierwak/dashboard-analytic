# 02: Le budget Meta ne compte que les ad sets qui tournent

**What to build:** quand une Campagne Meta porte son budget sur ses ad sets
(CBO désactivé), son budget planifié relevé ne compte que les ad sets **actifs
ou programmés**, chacun sur **ses propres dates**. Un ad set en pause ou
terminé ne gonfle plus la Campagne. Un ad set journalier sans date de fin met
la Campagne en « sans fin » — elle apparaîtra dans « À régler » au lieu d'un
chiffre faux.

**Blocked by:** None (can start immediately)

**Status:** open

**Références :** [carte](../map.md) — Décisions, « Meta, budget sur les ad
sets » ; `BACKLOG.md` — « Les ad sets en pause comptent dans le budget
planifié Meta » ; `saas/data/fetch_data/sources/meta/ads/fetchers/budgets.py`
(`_budget_des_adsets`, `recuperer`) ; `platform_budgets` dans
`000_run_me_all.sql` (section 13).

Constat d'aujourd'hui : `_budget_des_adsets` demande seulement
`daily_budget,lifetime_budget` et additionne tous les ad sets, pauses
comprises ; le total est ensuite daté aux dates de la Campagne.

- [ ] Demander aussi `effective_status`, `start_time`, `end_time` des ad sets ;
      ne garder que ceux qui tournent ou vont tourner (statut à vérifier
      contre la doc Meta avant d'écrire la liste, pas de mémoire).
- [ ] Le planifié de la Campagne = somme des planifiés des ad sets retenus :
      total → le total ; journalier avec fin → journalier × ses jours.
      Écrit en `total_budget` (le planifié devient un total connu).
- [ ] Un ad set journalier retenu **sans fin** → la Campagne est écrite sans
      total (`daily_budget` seul, `end_date` NULL) : planifié inconnu, jamais
      estimé (§7).
- [ ] La Campagne dont le budget est au niveau Campagne ne change pas.
- [ ] Harnais du ticket (`.scratch/budget/harnais/02-…/`) : trois ad sets
      (un actif daté, un en pause, un journalier sans fin) → la sortie de
      `recuperer` est celle attendue, sans appel réseau.
- [ ] `python3.12 -m py_compile` sur ce qui est touché.
- [ ] **Visible seulement après un passage du worker** (cron du Jour de
      travail ou lancement à la main de `weekly-fetch.yml`, sans
      `report_only` : c'est la récolte qui change).
