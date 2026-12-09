# 05: Google planifié par paliers, campagnes mises de côté, survol

**What to build:** les retours de David sur `/couts` en ligne (2026-12-09).

**Blocked by:** 04

**Status:** resolved

**Demande (David, 2026-12-09, résumée) :**
- Google Ads : budget journalier × jours entre début et fin = un planifié,
  avec une mention « ça peut varier, ce n'est pas comme Meta ». Un changement
  de budget coupe la période : ancien budget jusqu'au changement, nouveau
  ensuite, et on additionne — autant de paliers que de changements.
- Les vieilles campagnes (année passée, sans fin, désactivées, rien dépensé
  cette année) encombrent les Non rangées. Un module repliable
  « anciennes campagnes / à trier plus tard » : on les y met, on les cache,
  on peut revenir dessus. Les Non rangées se replient aussi.
- Le trait des campagnes : bien. Au survol, le nom ET les dates, et que la
  bulle vienne plus vite.

## Plan

1. **La récolte Google ne relevait aucun budget** — constat 2026-12-09 :
   `platform_budgets` n'a aucune ligne `google` ; journal du passage
   48146689901 : « budgets google ignorés : Request contains an invalid
   argument ». L'API v26 n'a plus `campaign.start_date` / `end_date`
   (remplacés par `start_date_time` / `end_date_time`, page des champs v26).
   Même requête cassée dans `statuses.py`. → les deux passent aux champs
   `_date_time`, tronqués au jour.
2. **Paliers** (`lib/budget/plan.ts`) : pour une campagne Google à budget
   journalier, chaque photo de `platform_budgets` de l'année donne le
   journalier de son jour ; un palier court d'un changement au suivant. Le
   planifié = Σ journalier du jour, du max(début, 1er janv.) au
   min(fin, 31 déc.). Avant la première photo, aucune valeur n'est connue :
   on prend celle de la première photo et la bulle le DIT (l'API ne donne
   aucun historique de budget, `budgets.py`). Une campagne Google lancée une
   année précédente n'est plus « relancée » : un journalier se découpe au jour
   près. Sans date de fin : toujours pas de chiffre (David : « s'il y a une
   date de début, date de fin »). Meta inchangé.
3. **« ≈ » et la bulle « Estimé »** sur le planifié Google : les paliers, et
   pourquoi le réel varie (Google peut dépenser jusqu'au double du journalier
   un jour donné).
4. **Mises de côté** : un rangement sans Poste (`poste_id` NULL, section 31
   bis) — l'unicité « une campagne, un seul endroit » vaut aussi pour elles.
   Elles sortent des Non rangées et d'« À régler », leur dépense compte
   toujours dans l'Enveloppe. Les anciennes campagnes s'y rangent d'elles-mêmes :
   rien dépensé cette année, pas en diffusion, lancées avant l'année.
   « Mettre de côté » au survol d'une Non rangée, « Remettre » ou « Ranger… »
   depuis le module. Repliée par défaut ; les Non rangées se replient aussi.
5. **Survol** : bulle immédiate sur la ligne de campagne — nom, du … au …,
   planifié.
6. Vérifier (harnais 03 étendu, tsc, build 18 routes), pousser, mettre en ligne.

## Réponse (2026-12-09)

En ligne : PR #29, fusionnée dans `main` (6bf9657). Récolte lancée à la main sur `main`
(`weekly-fetch.yml`, run 48262314486) : 165 campagnes Google relevées avec
leurs dates et leur budget — avant, aucune. Sur `/couts`, les campagnes Google
à journalier avec fin montrent « ≈ » et la bulle (ex. EN_Search_CT_Sales_CH :
9 CHF/j × 352 j ≈ 3 168, dépensé 2 975) ; celles à budget total (Winter,
Weihnachtsmärkte, PMax Herbst) ont leur total exact. 13 anciennes campagnes
Meta sont passées d'elles-mêmes dans « Mises de côté ».
Harnais 03 : 33 verts (11 nouveaux, `paliers-et-de-cote.test.ts`).

Pas vérifié en cliquant : « Mettre de côté », « Remettre », « Ranger » depuis
les Mises de côté — ces gestes écrivent dans le vrai plan de David.
Les paliers n'auront plus d'un palier qu'au premier changement de budget
relevé ; avant le 9 décembre 2026, aucun historique n'existe.
