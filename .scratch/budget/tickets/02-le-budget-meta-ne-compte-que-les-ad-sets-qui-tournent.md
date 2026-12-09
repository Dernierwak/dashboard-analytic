# 02: Le budget Meta ne compte que les ad sets qui tournent

**What to build:** quand une Campagne Meta porte son budget sur ses ad sets
(CBO désactivé), son budget planifié relevé ne compte que les ad sets **actifs
ou programmés**, chacun sur **ses propres dates**. Un ad set en pause ou
terminé ne gonfle plus la Campagne. Un ad set journalier sans date de fin met
la Campagne en « sans fin » — elle apparaîtra dans « À régler » au lieu d'un
chiffre faux.

**Blocked by:** None (can start immediately)

**Status:** resolved

**Références :** [carte](../map.md) — Décisions, « Meta, budget sur les ad
sets » ; `BACKLOG.md` — « Les ad sets en pause comptent dans le budget
planifié Meta » ; `saas/data/fetch_data/sources/meta/ads/fetchers/budgets.py`
(`_budget_des_adsets`, `recuperer`) ; `platform_budgets` dans
`000_run_me_all.sql` (section 13).

Constat d'aujourd'hui : `_budget_des_adsets` demande seulement
`daily_budget,lifetime_budget` et additionne tous les ad sets, pauses
comprises ; le total est ensuite daté aux dates de la Campagne.

- [x] Demander aussi `effective_status`, `start_time`, `end_time` des ad sets ;
      ne garder que ceux qui tournent ou vont tourner (statut à vérifier
      contre la doc Meta avant d'écrire la liste, pas de mémoire).
- [x] Le planifié de la Campagne = somme des planifiés des ad sets retenus :
      total → le total ; journalier avec fin → journalier × ses jours.
      Écrit en `total_budget` (le planifié devient un total connu).
- [x] Un ad set journalier retenu **sans fin** → la Campagne est écrite sans
      total (`daily_budget` seul, `end_date` NULL) : planifié inconnu, jamais
      estimé (§7).
- [x] La Campagne dont le budget est au niveau Campagne ne change pas.
- [x] Harnais du ticket (`.scratch/budget/harnais/02-…/`) : trois ad sets
      (un actif daté, un en pause, un journalier sans fin) → la sortie de
      `recuperer` est celle attendue, sans appel réseau.
- [x] `python3.12 -m py_compile` sur ce qui est touché.
- [x] **Visible seulement après un passage du worker** (cron du Jour de
      travail ou lancement à la main de `weekly-fetch.yml`, sans
      `report_only` : c'est la récolte qui change).

## Réponse (2026-12-07)

**Fait** — `saas/data/fetch_data/sources/meta/ads/fetchers/budgets.py` :

- `_budget_des_adsets` demande `effective_status,daily_budget,lifetime_budget,start_time,end_time`
  et ne retient que les ad sets dont `effective_status` est ACTIVE, IN_PROCESS
  ou WITH_ISSUES **et** dont `end_time` n'est pas passé.
- Statuts vérifiés contre la référence Meta Marketing API, objet Ad Set
  (`developers.facebook.com/docs/marketing-api/reference/ad-campaign/`, lue le
  2026-12-07) : l'énumération est ACTIVE, PAUSED, DELETED, CAMPAIGN_PAUSED,
  ARCHIVED, IN_PROCESS, WITH_ISSUES. **Aucune valeur « programmé » ni
  « terminé »** : programmé = ACTIVE avec `start_time` futur (retenu), terminé
  = ACTIVE avec `end_time` passé (écarté par la date). Garder IN_PROCESS et
  WITH_ISSUES est une **hypothèse** (la doc ne les décrit pas) : ce sont des ad
  sets laissés allumés par le client. Écrite dans le commentaire de
  `_STATUTS_QUI_TOURNENT`.
- Planifié d'un ad set : total → le total ; journalier avec fin → journalier ×
  jours comptés sur ses horodatages (arrondi au jour supérieur : 1er 00:00 →
  10 23:59 = 10 jours). Somme écrite en `total_budget`.
- Un ad set retenu sans planifié (journalier sans fin, ou budget illisible) →
  campagne « sans fin » : `daily_budget` = somme des journaliers retenus,
  `end_date` NULL, `total_budget` NULL.
- **Dates de la ligne** quand le budget vient des ad sets : celles des ad sets
  retenus (plus tôt début, plus tard fin). C'est sur elles que le total est
  promis, et `lib/budgets.ts` (`montantSurFenetre`) exige les deux dates pour
  proratiser un total — les dates de campagne (souvent sans `stop_time` quand
  le budget est sur les ad sets) l'auraient rendu illisible. Aucun ad set
  retenu → la ligne garde les dates de la campagne, sans budget.
- Campagne à budget niveau campagne : inchangée (extraite dans
  `_budget_de_la_campagne`) ; ses ad sets ne sont pas lus.

**Vérifié hors ligne** — `harnais/02-…/harnais.py` (faux `pages`, aucun jeton,
aucun réseau) : CBO inchangée et ses ad sets non lus ; campagne datée = 1 000
(total actif) + 20 × 10 jours (programmé) = 1 200, pause / CAMPAIGN_PAUSED /
terminé ignorés ; campagne avec un journalier sans fin → 15/jour, fin NULL,
pas de total ; campagne dont rien ne tourne → aucun budget. Rouge avant le
correctif (champs non demandés), vert après. `py_compile` vert sur
`budgets.py`, `activities.py` (importe `centimes`) et le harnais.

**Pas vérifié** : aucune récolte réelle lancée. Visible **seulement après un
passage du worker** — cron du Jour de travail (07:00 UTC) ou lancement à la
main de `weekly-fetch.yml` **sans** `report_only` (c'est la récolte qui
change).
