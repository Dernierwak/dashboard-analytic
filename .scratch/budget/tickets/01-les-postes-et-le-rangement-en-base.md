# 01: Les Postes et le rangement en base

**What to build:** le client peut créer un Poste (nom, Allocation, début,
fin) dans son plan d'une année, le modifier, le supprimer, et y ranger des
Campagnes Meta ou Google réelles. Une Campagne ne peut être rangée que dans un
seul Poste à la fois — la base le refuse, pas seulement l'écran. Le
propriétaire du compte écrit ; un membre invité lit.

**Blocked by:** None (can start immediately)

**Status:** resolved

**Références :** [carte](../map.md) — Décisions ; `CONTEXT.md` — Poste,
Allocation, Non rangées ; `saas/data/supabase/migrations/000_run_me_all.sql`
(section 12, `a_acces()` / `peut_editer()`, et le modèle de `platform_budgets`
pour les politiques) ; CLAUDE.md §8 (RLS : un refus d'`update` ne lève rien ;
une politique ne voit que la ligne d'arrivée).

- [x] Table des Postes : `user_id`, année, nom, Allocation (CHF, ≥ 0), début,
      fin (fin ≥ début, toutes deux dans l'année du Poste), ordre d'affichage.
- [x] Table du rangement : `user_id`, Poste, `channel` (`meta`/`google`),
      `campaign_id`. **Unicité (`user_id`, `channel`, `campaign_id`) par
      année** : une Campagne dans un seul Poste. Supprimer un Poste remet ses
      Campagnes dans les Non rangées (le rangement part en cascade, jamais la
      Campagne).
- [x] La clé de campagne Meta est l'id (migration 997), jamais le nom.
- [x] RLS : lecture par `a_acces(user_id)`, écriture par
      `peut_editer(user_id)`. Un membre invité qui tente d'écrire ne change
      rien — vérifié en lisant la base, pas la réponse.
- [x] L'Enveloppe reste où elle est (`channel_budgets`, ligne annuelle au
      1er janvier) : pas de deuxième source pour le même chiffre.
- [x] Les **dates des Campagnes ne s'écrivent pas** dans Pulse (« début
      retenu » écarté) : aucune colonne de date sur le rangement.
- [x] Les server actions : créer / modifier / supprimer un Poste, ranger /
      retirer une Campagne. Chacune relit la ligne écrite avant de répondre
      « enregistré ».
- [x] Migration nouvelle **et** reportée dans `000_run_me_all.sql`. Aucun
      `DROP`/`DELETE`/`TRUNCATE` sans le signaler à David.
- [x] `tsc` et `build` verts, 18 routes.

## Réponse (2026-12-07)

**Fait.**
- Migration `saas/data/supabase/migrations/031_les_postes_du_plan_budget.sql`,
  reportée en **section 31** de `000_run_me_all.sql` (même corps ; en-tête,
  liste « CE QU'IL INSTALLE » et requête de contrôle mises à jour : deux tables
  et la fonction `budget_plan_garde()`). **Non appliquée sur aucune base** :
  David la joue (fichier seul, ou `000_run_me_all.sql` en entier).
- `budget_postes` (user_id, annee, nom, allocation ≥ 0, debut, fin, ordre) :
  CHECK fin ≥ début et dates dans l'année du Poste.
- `budget_rangements` (user_id, annee, poste_id, channel, campaign_id) :
  UNIQUE (user_id, annee, channel, campaign_id) ; clé étrangère composite
  (poste_id, user_id, annee) → le rangement porte forcément le compte et
  l'année de son Poste (sinon l'unicité se contournait en déclarant une autre
  année) ; ON DELETE CASCADE. Aucune colonne de date.
- Déclencheur `budget_plan_garde` : `user_id` et `annee` ne changent pas sur une
  ligne existante (une politique ne voit que la ligne d'arrivée, §8).
- RLS : SELECT `a_acces(user_id)`, INSERT/UPDATE/DELETE `peut_editer(user_id)`,
  politiques `budget_*` créées seulement si absentes. Aucun DROP / DELETE /
  TRUNCATE dans la migration (ni même de `DROP POLICY IF EXISTS` : `CREATE OR
  REPLACE TRIGGER` et un test `pg_policies` à la place).
- Server actions `saas/web/app/actions-budget.ts` : `creerPoste`,
  `modifierPoste`, `supprimerPoste`, `rangerCampagne`, `retirerCampagne`.
  Chacune relit (`.select()` après l'écriture) et dit « zéro ligne » en mots
  (Poste disparu ou refus d'écriture, relu pour trancher). L'année d'un
  rangement est lue sur le Poste, jamais reçue du client.

**Vérifié.**
- Harnais `.scratch/budget/harnais/01-les-postes-en-base/lancer.sh` : la
  migration jouée **deux fois** (rejouable) sur un vrai PostgreSQL local
  (PGlite/WASM), `auth.uid()` et les fonctions de partage recréées : 22 ok,
  0 KO — double rangement refusé, année fausse refusée, dates hors année /
  inversées refusées, l'invité (viewer) lit tout, et ses UPDATE / DELETE ne
  changent rien **relu en base**, ses INSERT lèvent ; un tiers ne lit rien ;
  supprimer un Poste remet ses Campagnes dans les Non rangées ; un membre
  « Peut agir » écrit.
- `tsc` et `build` verts, 18 routes.

**Non vérifié.**
- Rien n'a tourné sur la base Supabase réelle (migration non appliquée) : les
  server actions n'ont été exercées contre aucune base.

**Décision prise seul.** « Le propriétaire écrit ; un membre invité lit » est
appliqué comme partout ailleurs dans Pulse : écriture par `peut_editer`, donc
un membre invité au rôle « Peut agir » (`editor`) peut aussi modifier le plan ;
un « viewer » non. C'est ce que demande le critère RLS du ticket.

## Comments

**2026-12-08 — renumérotée de 28 en 31.** Au moment du commit, les sections
26 à 29 de `000_run_me_all.sql` sont prises par la PR #22 (Meta + stories) et
la session Google Ads réserve la 30. La migration devient
`031_les_postes_du_plan_budget.sql`, reportée en section 31 ; références mises
à jour dans le code (`actions-budget.ts`, `couts/page.tsx`, `lib/budget/donnees.ts`,
`saas/web/CLAUDE.md`), la requête de contrôle et le harnais. Harnais 01
(22 ok) et 03 (21 ok) et `tsc` relancés verts après le renommage. Au merge,
vérifier qu'aucune autre branche n'a pris 31 entre-temps.
