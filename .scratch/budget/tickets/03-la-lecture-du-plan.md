# 03: La lecture du plan

**What to build:** un module pur qui, à partir de l'Enveloppe, des Postes, du
rangement, du dernier relevé de `platform_budgets` et de la dépense réelle,
rend tout ce que la page affiche : par Poste l'Allocation, le planifié, l'écart,
le dépensé à ce jour, les dates couvertes ; les Non rangées ; le reste à
allouer ; la dépense cumulée par Poste ; et la liste « À régler ». Aucun
chiffre fabriqué.

**Blocked by:** 01

**Status:** open

**Références :** [carte](../map.md) — La page de haut en bas, Décisions ;
prototype `components/prototype-budget/donnees.ts` (`planifie`, `lirePoste`,
`lire` et les textes d'alerte : c'est la référence des règles et des mots,
pas du code à recopier tel quel) ; `lib/budgets.ts` (lecture actuelle de
`platform_budgets`) ; `lib/couts.ts` (dépense réelle par campagne).

- [ ] Module sans directive dans `lib/budget/` (CLAUDE.md §8 : pas de
      constante exportée d'un module `"use client"`), et la lecture de la
      base séparée du calcul.
- [ ] Planifié d'une Campagne : total → total ; journalier avec fin →
      journalier × jours ; **sans fin → aucun chiffre** ; lancée avant
      l'année → **exclue**, signalée. Un Poste dont une Campagne n'a pas de
      chiffre affiche un planifié incomplet (le « ? ») — jamais un total
      présenté comme complet.
- [ ] Dates du Poste = union de ses dates saisies et de celles des Campagnes,
      sauf : une Campagne sans fin n'étend pas la fin, une Campagne lancée
      avant l'année n'étend pas le début.
- [ ] Écart = planifié / Allocation − 1 ; hors tolérance au-delà de ±10 %.
      Pas d'écart quand le planifié est incomplet.
- [ ] Dépensé : réel, **jour en cours exclu** ; Postes + Non rangées = dépense
      de l'année au franc près.
- [ ] Dépense cumulée par Poste : depuis la dépense **jour par jour**
      réelle — pas d'étalement uniforme comme dans le prototype.
- [ ] « À régler » : les six cas de la carte, chacun en
      cible + problème / pourquoi / correction (les textes du prototype) ;
      ceux qui se corrigent chez Meta ou Google portent la date du prochain
      passage, lue sur le Jour de travail (`lib/jour-de-travail.ts`).
- [ ] Harnais `.scratch/budget/harnais/03-…/` : le plan fictif du prototype
      donne les mêmes Postes, écarts et alertes ; plus les cas limites
      (Poste vide, Enveloppe à 0, Campagne relancée, aucun relevé encore).
- [ ] `tsc` vert.
