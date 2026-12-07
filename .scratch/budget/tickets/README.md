# Tickets — La page Budget devient un plan

Carte : [`../map.md`](../map.md). Vocabulaire : `CONTEXT.md` (Enveloppe,
Allocation, Poste, Non rangées). Prototype validé : branche jetable
`prototype/budget-plan`, `saas/web/components/prototype-budget/`,
`/couts?variant=1` (verdict dans la carte).

## Ordre de construction

| # | Ticket | Bloqué par |
|---|---|---|
| 01 | [Les Postes et le rangement en base](01-les-postes-et-le-rangement-en-base.md) | — |
| 02 | [Le budget Meta ne compte que les ad sets qui tournent](02-le-budget-meta-ne-compte-que-les-ad-sets-qui-tournent.md) | — |
| 03 | [La lecture du plan](03-la-lecture-du-plan.md) | 01 |
| 04 | [La page `/couts` devient le plan](04-la-page-couts-devient-le-plan.md) | 01, 03 |

01 et 02 peuvent partir en parallèle (fichiers disjoints : migration SQL d'un
côté, récolte Python de l'autre). 02 ne se voit qu'après un passage du worker.
