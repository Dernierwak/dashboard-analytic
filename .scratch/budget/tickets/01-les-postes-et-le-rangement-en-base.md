# 01: Les Postes et le rangement en base

**What to build:** le client peut créer un Poste (nom, Allocation, début,
fin) dans son plan d'une année, le modifier, le supprimer, et y ranger des
Campagnes Meta ou Google réelles. Une Campagne ne peut être rangée que dans un
seul Poste à la fois — la base le refuse, pas seulement l'écran. Le
propriétaire du compte écrit ; un membre invité lit.

**Blocked by:** None (can start immediately)

**Status:** open

**Références :** [carte](../map.md) — Décisions ; `CONTEXT.md` — Poste,
Allocation, Non rangées ; `saas/data/supabase/migrations/000_run_me_all.sql`
(section 12, `a_acces()` / `peut_editer()`, et le modèle de `platform_budgets`
pour les politiques) ; CLAUDE.md §8 (RLS : un refus d'`update` ne lève rien ;
une politique ne voit que la ligne d'arrivée).

- [ ] Table des Postes : `user_id`, année, nom, Allocation (CHF, ≥ 0), début,
      fin (fin ≥ début, toutes deux dans l'année du Poste), ordre d'affichage.
- [ ] Table du rangement : `user_id`, Poste, `channel` (`meta`/`google`),
      `campaign_id`. **Unicité (`user_id`, `channel`, `campaign_id`) par
      année** : une Campagne dans un seul Poste. Supprimer un Poste remet ses
      Campagnes dans les Non rangées (le rangement part en cascade, jamais la
      Campagne).
- [ ] La clé de campagne Meta est l'id (migration 997), jamais le nom.
- [ ] RLS : lecture par `a_acces(user_id)`, écriture par
      `peut_editer(user_id)`. Un membre invité qui tente d'écrire ne change
      rien — vérifié en lisant la base, pas la réponse.
- [ ] L'Enveloppe reste où elle est (`channel_budgets`, ligne annuelle au
      1er janvier) : pas de deuxième source pour le même chiffre.
- [ ] Les **dates des Campagnes ne s'écrivent pas** dans Pulse (« début
      retenu » écarté) : aucune colonne de date sur le rangement.
- [ ] Les server actions : créer / modifier / supprimer un Poste, ranger /
      retirer une Campagne. Chacune relit la ligne écrite avant de répondre
      « enregistré ».
- [ ] Migration nouvelle **et** reportée dans `000_run_me_all.sql`. Aucun
      `DROP`/`DELETE`/`TRUNCATE` sans le signaler à David.
- [ ] `tsc` et `build` verts, 18 routes.
