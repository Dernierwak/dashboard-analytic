# 12: Les changements de campagne lisibles sur la courbe

**Status:** needs-triage — **à faire absolument** (David, 2026-12-01 : « il faut
absolument qu'on travaille là-dessus et pas qu'on l'oublie »)

**Demande de David :** quand une campagne a été modifiée, on doit le voir sur les
graphes, et d'abord sur la courbe de la Tendance : quelle modification, à quel
moment. Il faut le même principe que les changements sur Meta ou les posts publiés
sur Instagram pendant la période.

**Ce qui existe déjà (vérifié le 2026-12-01) :**
- `components/google/tendance.tsx` pose un point orange (`ORANGE_REPERE`) chaque
  jour qui porte au moins un changement. Le libellé dit seulement « N changements ·
  clique pour les voir », et le clic ouvre le panneau du jour (ticket 06).
- `platform_changes` contient 805 lignes `channel = 'google'`, du 2026-07-28 au
  2026-11-30. Les données sont donc là.
- On ne lit **pas encore la nature** du changement sur la courbe (budget, statut,
  enchère, annonce…), et rien n'est visible sur les autres graphes (Comparaison).

**À trancher avec David avant de construire** (grilling) :
1. Que montrer au survol, sans clic : la catégorie, le résumé, la campagne ?
2. Sur quels graphes : la Tendance seule, ou aussi la Comparaison ?
3. Faut-il filtrer les points par la campagne choisie au Bandeau ? (Aujourd'hui,
   ce sont « les changements dans ton compte ».)
4. Faut-il distinguer les catégories par la couleur ou par la forme ?
5. Faut-il aligner Meta et Instagram sur le même rendu ? Un module a le même rôle
   sur chaque plateforme (`CONTEXT.md`, Module).

**Limite connue :** `change_event` de Google ne remonte pas au-delà de 30 jours.
L'historique antérieur à la première récolte n'existera jamais
(`docs/mesures-impossibles.md`). La courbe doit le dire, pas laisser croire qu'il
ne s'est rien passé.
