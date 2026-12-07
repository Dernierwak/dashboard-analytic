# 04: La page `/couts` devient le plan

**What to build:** `/couts` montre le plan de l'année tel que validé sur le
prototype (variante « Tiroir ») : l'Enveloppe modifiable avec la pastille
« N à régler » qui ouvre le tiroir, la courbe cumulée par Poste, puis le plan
en frise — Postes repliables qu'on déplace et étire, Campagnes dessous,
Allocation modifiable, planifié coloré selon l'écart, dépensé — et les Non
rangées qu'on range au survol. Tout ce qui se modifie s'enregistre.

**Blocked by:** 01, 03

**Status:** open

**Références :** [carte](../map.md) — Prototype, verdict ; prototype
`components/prototype-budget/commun.tsx` et `variantes.tsx` (`Tiroir`) ;
`saas/web/CLAUDE.md` (grammaire d'un module, `jour-recolte.tsx`) ;
`app/couts/page.tsx`, `components/couts-modules.tsx`,
`components/budget-editor.tsx` (ce qui part).

- [ ] Partent : budget mensuel ÷ 12, moyenne quotidienne, anneau
      Meta/Google, courbe par plateforme, bandeau de période. La page est
      sur l'année ; le sélecteur d'année reste si plusieurs années existent.
- [ ] L'Enveloppe : la saisie existante (`channel_budgets`), dans le module.
- [ ] « À régler » : pastille dans le module de l'Enveloppe, tiroir groupé
      par Poste ; un clic déplie le Poste, défile, surligne la ligne. Le « ? »
      d'un Poste mène à la Campagne en cause ; celui d'une Campagne ouvre la
      bulle.
- [ ] Frise : déplacer / étirer un Poste enregistre ses dates ; il ne se
      resserre pas en deçà de ses Campagnes. Campagnes fixes.
- [ ] « Nouveau Poste » en tête ; « + Ajouter une campagne » propose les
      Campagnes non rangées ; « Retirer » au survol ; « Ranger… » sur les Non
      rangées. Une Campagne déjà rangée n'est jamais proposée deux fois.
- [ ] Invité : tout est lisible, rien n'est modifiable (pas de champ, pas de
      poignée, pas de bouton).
- [ ] États : aucun Poste (le plan invite à créer le premier) ; aucun relevé
      de budget encore (dit, pas un zéro) ; compte sans campagne.
- [ ] Le prototype et le court-circuit `?variant=` de `app/couts/page.tsx`
      ne sont **pas** sur `main` (ils vivent sur `prototype/budget-plan`).
- [ ] `rm -rf .next tsconfig.tsbuildinfo`, `tsc` et `build` verts, 18 routes.
- [ ] Vérifié dans Chrome sur un vrai compte : un Poste créé, une Campagne
      rangée, une date étirée — relus en base.
