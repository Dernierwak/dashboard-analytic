# 03: La lecture du plan

**What to build:** un module pur qui, à partir de l'Enveloppe, des Postes, du
rangement, du dernier relevé de `platform_budgets` et de la dépense réelle,
rend tout ce que la page affiche : par Poste l'Allocation, le planifié, l'écart,
le dépensé à ce jour, les dates couvertes ; les Non rangées ; le reste à
allouer ; la dépense cumulée par Poste ; et la liste « À régler ». Aucun
chiffre fabriqué.

**Blocked by:** 01

**Status:** resolved

**Références :** [carte](../map.md) — La page de haut en bas, Décisions ;
prototype `components/prototype-budget/donnees.ts` (`planifie`, `lirePoste`,
`lire` et les textes d'alerte : c'est la référence des règles et des mots,
pas du code à recopier tel quel) ; `lib/budgets.ts` (lecture actuelle de
`platform_budgets`) ; `lib/couts.ts` (dépense réelle par campagne).

- [x] Module sans directive dans `lib/budget/` (CLAUDE.md §8 : pas de
      constante exportée d'un module `"use client"`), et la lecture de la
      base séparée du calcul.
- [x] Planifié d'une Campagne : total → total ; journalier avec fin →
      journalier × jours ; **sans fin → aucun chiffre** ; lancée avant
      l'année → **exclue**, signalée. Un Poste dont une Campagne n'a pas de
      chiffre affiche un planifié incomplet (le « ? ») — jamais un total
      présenté comme complet.
- [x] Dates du Poste = union de ses dates saisies et de celles des Campagnes,
      sauf : une Campagne sans fin n'étend pas la fin, une Campagne lancée
      avant l'année n'étend pas le début.
- [x] Écart = planifié / Allocation − 1 ; hors tolérance au-delà de ±10 %.
      Pas d'écart quand le planifié est incomplet.
- [x] Dépensé : réel, **jour en cours exclu** ; Postes + Non rangées = dépense
      de l'année au franc près.
- [x] Dépense cumulée par Poste : depuis la dépense **jour par jour**
      réelle — pas d'étalement uniforme comme dans le prototype.
- [x] « À régler » : les six cas de la carte, chacun en
      cible + problème / pourquoi / correction (les textes du prototype) ;
      ceux qui se corrigent chez Meta ou Google portent la date du prochain
      passage, lue sur le Jour de travail (`lib/jour-de-travail.ts`).
- [x] Harnais `.scratch/budget/harnais/03-…/` : le plan fictif du prototype
      donne les mêmes Postes, écarts et alertes ; plus les cas limites
      (Poste vide, Enveloppe à 0, Campagne relancée, aucun relevé encore).
- [x] `tsc` vert.

## Réponse (2026-12-07)

**Fait.**
- `saas/web/lib/budget/plan.ts` — module pur, sans directive ni import :
  `lirePlan(entree)` rend par Poste l'Allocation, le planifié connu, le nombre
  de Campagnes sans planifié, l'écart, le hors-tolérance, le dépensé, les dates
  saisies et couvertes, le plancher (bornes en deçà desquelles le Poste ne se
  resserre pas) ; les Non rangées ; alloué, reste, dépense de l'année ; la
  dépense cumulée par Poste jour par jour ; « À régler » avec les mots du
  prototype (cible + problème / pourquoi / correction, `visibleLe` = prochain
  passage pour ce qui se corrige chez Meta ou Google).
- `saas/web/lib/budget/donnees.ts` — `getPlan(annee?)` lit l'Enveloppe
  (`channel_budgets` `an:global` au 1er janvier), les Postes, les rangements,
  le dernier relevé `platform_budgets` par canal, la dépense jour par jour
  (`meta_ads_insights`, `google_ads_insights`, paginées, jour en cours non lu),
  les canaux muets et le prochain Jour de travail. Rend `etat: "migration"` si
  la table des Postes manque (42P01 / PGRST205).

**Vérifié.** Harnais `.scratch/budget/harnais/03-la-lecture-du-plan/lancer.sh` :
21 tests verts — le plan fictif du prototype donne les mêmes Postes, écarts
(−3,7 % Lancement, −16,7 % Salon), dates couvertes et les 7 alertes dans
l'ordre et avec les mêmes mots ; plus Poste vide, Enveloppe à 0 / absente,
Enveloppe dépassée, Campagne relancée (dépense 2025 exclue), aucun relevé,
jour en cours exclu, cumul jour par jour, ±10 % pile (le harnais a attrapé une
erreur de flottant : 1 100/1 000 − 1 > 0,1 — la comparaison se fait en
centimes), Allocation à 0 (pas de « +∞ % »), plateforme muette (dépense
inconnue, jamais 0), réconciliation au centime. `tsc` et `build` verts,
18 routes.

**Non vérifié.** `donnees.ts` n'a tourné contre aucune base (migration 028 pas
appliquée) — seule sa forme est vérifiée par `tsc`.

**Décisions prises seul.**
- Une Enveloppe à 0 vaut « pas fixée » (comme `budgetAnnuel > 0` partout dans
  la page actuelle), et l'Enveloppe d'une année est sa seule ligne du 1er
  janvier : plus de report depuis l'année précédente (une Enveloppe 2025 n'est
  pas une décision 2026).
- Deux cas que la carte ne nommait pas, traités sans rien estimer :
  · une Campagne **sans relevé de budget** (`sans-budget`) : planifié inconnu,
    pas d'alerte (aucun geste du client n'y change rien) — le « ? » l'explique ;
  · un **budget total qui court sur l'année suivante** (`deborde`) : pas de
    planifié, alerte miroir de la relancée. Un journalier qui déborde, lui,
    compte ses seuls jours de l'année (montant par jour : exact).
- Les lignes Meta récoltées **avant les identifiants** (`campaign_id` NULL)
  comptent dans la dépense (sinon pas de réconciliation), regroupées par nom
  dans les Non rangées, non rangeables, avec un point « n'a pas d'identifiant
  de campagne ».
- Une Campagne supprimée chez la plateforme sans dépense dans l'année n'entre
  pas dans le plan.
