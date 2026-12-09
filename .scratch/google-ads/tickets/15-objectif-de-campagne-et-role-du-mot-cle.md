# 15: L'objectif de campagne et le rôle du mot-clé

**Status:** construit — PR #27 (recalée sur main le 2026-12-09, prête pour relecture), branche `google-ads/15-objectif-et-roles`, section 33. Contrôles verts (harnais, tsc, build à 18 routes). Attend : la fusion de la #23 puis le recalage sur main, la section 33 jouée par David, et sa validation de la règle d'écriture (tout membre « Peut agir » écrit, comme les vues enregistrées). Pas encore `resolved` : écriture réelle et rendu non vus.
**Bloqué par:** 14 (même fichier de schéma), 17 (l'écran où les poser)
**Couches:** schéma, écriture, page

Décisions de David (2026-12-06, ticket 12 ; vocabulaire dans `CONTEXT.md`).

**Objectif de campagne** : Notoriété, Trafic ou Conversion, posé une fois par
campagne par l'utilisateur. Quand on fixe une campagne pour l'analyser, il
règle la **vue** de départ, et l'écran dit pourquoi : « Campagne de notoriété
(objectif posé par toi) : la vue part de là ». On peut changer de vue ensuite.
Google ne donne pas l'objectif : Pulse ne le devine jamais. Sans objectif posé,
la vue reste celle de l'URL ou la vue par défaut.

**Rôle du mot-clé** : Conversion, Trafic, Exploration, Marque ou Test. Un seul
par mot-clé, « sans rôle » par défaut. Il se choisit dans un menu sur la ligne
du mot-clé, dans le tableau du cluster et dans la vue d'ensemble. Une légende
dit à quoi sert chaque rôle (texte dans la maquette v15, module d'information).

**À faire** :
- schéma (`saas/data/supabase/migrations/000_run_me_all.sql`, rejouable) : deux
  tables, `google_campaign_objectives` (user_id, campaign_id, objectif) et
  `google_keyword_roles` (user_id, campaign_id, keyword_text,
  keyword_match_type, role). RLS : le propriétaire écrit ; un membre invité
  lit, mais n'écrit pas (règle à vérifier dans `docs/adr` et `CONTEXT.md`).
  Une politique RLS ne voit que la ligne d'arrivée (`CLAUDE.md` §8) ;
- écriture par une server action qui **vérifie l'écriture** : un refus RLS
  touche zéro ligne sans erreur (`CLAUDE.md` §8) ;
- page : le bandeau d'objectif et son sélecteur, la vue de départ, et le menu
  de rôle sur chaque mot-clé.

**Vérification** : harnais sous `.scratch/google-ads/harnais/15-…/` ; `npx tsc
--noEmit` et `npm run build` verts (`CLAUDE.md` §9).

## Comments

**2026-12-09, décision de David sur les droits.** On garde la règle déjà fixée :
le propriétaire donne les droits ; une personne qui a le droit de modifier
(« Peut agir ») pose et garde l'objectif et les rôles ; une personne en lecture
seule les voit sans les menus. C'est ce que fait la PR #27 (`peut_editer()`,
ADR 0004, boucle 15.1). Hors de ce ticket, David veut que le membre sache qui
est le propriétaire, ou les propriétaires : noté au `BACKLOG.md`.
