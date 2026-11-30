# 06: Les points de changement et le Panneau du jour

**Status:** resolved

**Blocked by:** 01

**What to build:** sur la courbe principale de la Tendance, un petit point marque
chaque jour où quelque chose a changé dans le compte Google Ads. Un clic ouvre
le Panneau latéral avec les changements du jour, rangés par campagne. Une « ⓘ »
sur la légende dit depuis quand le journal existe et ce qu'il garde.

Spec : § Panneau latéral (le jour), § La récolte (journal). Décision : ticket
12 de la carte. Le journal `change_event` est déjà récolté dans
`platform_changes`.

- [ ] Un point par jour (pas par changement), qui grossit au survol ; clic → panneau du jour ; jour dans l'URL ; un jour hors période ne s'ouvre pas.
- [ ] Filtré par campagne quand le Bandeau en a une, groupes et annonces compris ; un élément dont la campagne est inconnue n'apparaît que sans filtre.
- [ ] La liste des catégories gardées pour Google est écrite à côté de la récolte et reprise mot pour mot par la « ⓘ », avec la date de début du journal (première récolte − 30 jours).
- [ ] Un seul panneau à la fois ; ouvrir un jour retire l'annonce de l'URL, rien d'autre.
- [ ] Harnais page : points par jour, filtre campagne, jour hors période refusé.
- [ ] `tsc`, `build` verts, 18 routes ; vérifié dans Chrome.

## Answer

Construit sur `google-ads/06-les-points-de-changement-et-le-panneau-du-jour`, fusionné dans `google-ads/construction` (`7ec90b1`), arrivé dans `main` par la PR #14 (`google-ads/comme-meta`). Harnais : `.scratch/google-ads/harnais/06-les-points-de-changement-et-le-panneau-du-jour/`. À la fusion : tous les harnais présents relancés et verts, `tsc` et `build` verts, 18 routes, `py_compile` sur le Python touché.

**Non vérifié ici** : l'écran sur un compte réel et l'appel réel à Google — c'est le contrôle bout à bout du ticket 11.

<details><summary>Journal de livraison (choix par défaut, écarts, reste à voir en vrai)</summary>

# Livré — ticket 06 : points de changement et Panneau du jour

Branche `google-ads/06-les-points-de-changement-et-le-panneau-du-jour`, `a02e5a3` (poussé),
partie de `origin/google-ads/construction` (`4988298`), puis fusion de la construction avec le 02 dedans (une fusion auto de `donnees.ts`, verte).

## Construit
- `saas/data/.../google/ads/fetchers/changes.py` : `CE_QUE_PULSE_GARDE` (dict catégorie → phrase,
  6 catégories que `_traduire_google` émet : budget, enchere, motcle, statut, creatif, autre).
  Aucun changement de logique de récolte, aucun appel API touché, `_query.py` intact.
- `saas/web/lib/google/changements.ts` (pur) : `changementDe` (jour/heure = 10/5 premiers caractères
  de `occurred_at`, heure du compte écrite par Google, aucune conversion de fuseau), `joursMarques`
  (un point par jour, filtre par ID de campagne), `jourOuvertDe` (hors période → null), `panneauDe`
  (par campagne, ordre des heures, inconnue en dernier, `nonRattaches` sous filtre),
  `CE_QUE_PULSE_GARDE` (copie TS), `aideJournal(debut)`.
- `lib/google/liens.ts` : `SANS_PANNEAU = {jour, annonce}`, `sansJour`.
- `lib/google/donnees.ts` : `lireJournal` (platform_changes channel google, paginé, ordre
  occurred_at+change_id), `lireDebutJournal` (`couverture_recolte` google/journal `sans_trou_depuis`).
- `components/google/tendance.tsx` : repères sur la courbe principale + ⓘ (bouton dépliant).
- `components/google/journal-ouvert.tsx` : panneau du jour calculé dans le navigateur (`useSearchParams`,
  `ouvrirSurPlace`), réutilise `components/meta/panneau.tsx` (coque neutre).
- `app/google/page.tsx` branché ; `saas/web/CLAUDE.md` ligne `/google` complétée.

## Harnais
`sh .scratch/google-ads/harnais/06-les-points-de-changement-et-le-panneau-du-jour/lancer.sh` → 14/14
(lit aussi `changes.py` et compare la liste mot pour mot).
`python3.12 -I .scratch/google-ads/harnais/06-…/test_categories.py` → vert (catégories émises = liste, acceptées par le CHECK).
Harnais 01 (20/20) et 02 (8/8) toujours verts. tsc vert, build vert, 18 routes.

## Reste à vérifier en vrai
- **Chrome non fait** (session authentifiée non disponible) : point → panneau, filtre campagne, ⓘ, jour hors période.
  Pas de migration ni de passage du worker requis : la page lit `platform_changes` et `couverture_recolte` déjà
  en base, c'est visible dès le déploiement. La liste en Python ne change rien à ce qui est écrit.

## Écarts / choix
- La ⓘ dit « Pulse le tient sans trou depuis le <sans_trou_depuis> » : c'est première récolte − 30 j, sauf
  après une panne > 30 j où la couverture repart (règle `etendre`) — la phrase reste vraie dans les deux cas.
- **Membre invité** : `couverture_recolte` n'est lisible que par le propriétaire (RLS, exprès) → la ⓘ dit
  « la date … n'a pas pu être lue ». Non modifié (hors mandat) ; à trancher par David si gênant.
- Pas de sous-niveau groupe/annonce dans le panneau : une ligne Google ne porte que la campagne + la phrase.
- Pas d'onglet « Tous les changements » (pas dans la spec Google).

</details>
