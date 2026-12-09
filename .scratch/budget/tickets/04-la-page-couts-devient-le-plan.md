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

- [x] Partent : budget mensuel ÷ 12, moyenne quotidienne, anneau
      Meta/Google, courbe par plateforme, bandeau de période. La page est
      sur l'année ; le sélecteur d'année reste si plusieurs années existent.
- [x] L'Enveloppe : la saisie existante (`channel_budgets`), dans le module.
- [x] « À régler » : pastille dans le module de l'Enveloppe, tiroir groupé
      par Poste ; un clic déplie le Poste, défile, surligne la ligne. Le « ? »
      d'un Poste mène à la Campagne en cause ; celui d'une Campagne ouvre la
      bulle.
- [x] Frise : déplacer / étirer un Poste enregistre ses dates ; il ne se
      resserre pas en deçà de ses Campagnes. Campagnes fixes.
- [x] « Nouveau Poste » en tête ; « + Ajouter une campagne » propose les
      Campagnes non rangées ; « Retirer » au survol ; « Ranger… » sur les Non
      rangées. Une Campagne déjà rangée n'est jamais proposée deux fois.
- [x] Invité : tout est lisible, rien n'est modifiable (pas de champ, pas de
      poignée, pas de bouton).
- [x] États : aucun Poste (le plan invite à créer le premier) ; aucun relevé
      de budget encore (dit, pas un zéro) ; compte sans campagne.
- [x] Le prototype et le court-circuit `?variant=` de `app/couts/page.tsx`
      ne sont **pas** sur `main` (ils vivent sur `prototype/budget-plan`).
- [x] `rm -rf .next tsconfig.tsbuildinfo`, `tsc` et `build` verts, 18 routes.
- [ ] Vérifié dans Chrome sur un vrai compte : un Poste créé, une Campagne
      rangée, une date étirée — relus en base.

## Comments (2026-12-07)

**Reste ouvert pour une seule raison** : le dernier critère (« vérifié dans
Chrome sur un vrai compte, relu en base ») est impossible tant que la
migration 028 n'est pas appliquée. Tout le reste est construit et vérifié
ci-dessous. À faire par David : jouer
`saas/data/supabase/migrations/031_les_postes_du_plan_budget.sql` (ou la
section 31 de `000_run_me_all.sql`), puis sur `/couts` créer un Poste, y ranger
une Campagne, étirer une date, et relire `budget_postes` / `budget_rangements`.
Aucun passage du worker n'est nécessaire : tout ce que la page écrit est relu
immédiatement (seul le planifié Meta corrigé par le ticket 02 attend un
passage).

**Fait.**
- `app/couts/page.tsx` réécrite : Bandeau sans période (« Ton plan 2026. »),
  `TrouDeRecolte`, sélecteur d'année (`?annee=`, seulement s'il y a plusieurs
  années), puis `components/budget/plan-budget.tsx` (`annee.tsx` : Enveloppe
  modifiable sur place via `saveBudget("an:global", …, "AAAA-01-01")`,
  pastille « N à régler » → tiroir groupé par Poste, clic = déplie, défile,
  surligne ; courbe cumulée par Poste étiquetée en bout de ligne ;
  `frise.tsx` : Postes repliables, « Tout replier », « Nouveau Poste »,
  barres déplacées / étirées sans passer sous le plancher de leurs Campagnes,
  Campagnes fixes (sans fin : estompée), Allocation modifiable, planifié coloré
  selon l'écart et « ? » qui mène à la Campagne en cause, bulle sur la
  Campagne, « + Ajouter une campagne » (Non rangées seulement), « Retirer »,
  « Ranger… », « Supprimer » un Poste avec confirmation).
- États : aucun Poste (invitation à créer le premier), aucun relevé (dit,
  planifié « — » + « ? », jamais 0), compte sans campagne, régie muette
  (« — »), migration absente (message au lieu d'un plan vide).
- Invité : aucun champ, aucune poignée, aucun bouton (rendus absents).
- Partis : `components/couts-modules.tsx`, `components/budget-editor.tsx`,
  `lib/couts.ts`, `lib/budgets.ts`, `lib/periode-couts.ts` (mensuel ÷ 12,
  moyenne quotidienne, anneau, courbe par plateforme, bandeau de période).
  `saas/web/CLAUDE.md` mis à jour.
- Ni le prototype ni `?variant=` sur la branche (`git grep` propre).

**Vérifié.**
- `tsc` et `build` verts, 18 routes ; harnais 03 toujours vert (21).
- Rendu dans Chrome sur une page de contrôle temporaire (plan fictif du
  prototype passé par `lirePlan`, supprimée avant le commit) : année, courbe,
  frise, tiroir, saut vers la ligne (Winter — Relance surlignée), Non rangées,
  mode invité sans aucun contrôle. Une Allocation modifiée sans session
  répond « Rien enregistré » et le champ revient à sa valeur — pas de faux
  « enregistré ». Ce rendu a trouvé et fait corriger un défaut : les gestes
  au survol, invisibles mais dans le flux, réduisaient à zéro le nom des
  Campagnes Non rangées.

**Non vérifié.**
- Aucune écriture réelle (pas de base avec la migration) : créer, ranger,
  retirer, supprimer, déplacer n'ont pas été relus en base.
- Le glisser-déposer d'une barre n'a pas pu être déclenché par l'automate de
  Chrome (aucun appel parti) : le geste lui-même n'est vérifié qu'à la
  lecture du code.

**Décisions prises seul.** « Supprimer » un Poste ajouté (absent du
prototype, mais l'action existe au ticket 01 et un Poste créé par erreur ne
pouvait plus partir). Pas de renommage de Poste dans cette version.

**2026-12-09 — migration appliquée en production.** `031_les_postes_du_plan_budget.sql`
jouée sur le projet lié (`supabase db query --linked -f`), après contrôle :
tables absentes, `a_acces()` / `peut_editer()` présentes. Relu ensuite en
base : `budget_postes` et `budget_rangements` existent, RLS active, quatre
politiques chacune, déclencheurs de garde et contraintes en place ; les
advisors de sécurité ne signalent rien sur ces tables. Reste le dernier
critère : sur `/couts` (branche déployée), créer un Poste, y ranger une
Campagne, étirer une date, et relire les deux tables.
