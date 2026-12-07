# 07: La Comparaison, variante A

**Status:** resolved

**Blocked by:** 04, 05

**What to build:** entre la Tendance et le Tableau, le client compare jusqu'à
quatre campagnes, groupes ou annonces. Au-dessus, trois réglages : Type de
campagne (Tous, ou un type présent), Niveau (Campagnes › Groupes › Annonces),
deux métriques de la vue. Dessous, côte à côte : le nuage de la période (taille
= coût, non cochées en gris) et la courbe jour par jour des cochées.

Spec : § Comparaison — la mécanique. Décision : ticket 16 de la carte
(prototype sur la branche jetable `prototype/comparaison`, référence visuelle
seulement). **La Comparaison de Meta ne change pas.**

- [ ] Niveau « Groupes » = groupes d'annonces et Groupes d'éléments ensemble, avec le repère de type ; « Annonces » absent quand PMax est seul ; sur « Tous », une phrase dit que PMax n'a pas d'annonces.
- [ ] La première métrique classe la liste (croissante pour un coût), « — » en bas ; choisir pour l'une la métrique de l'autre les échange.
- [ ] Liste sur deux colonnes, étiquette du type sur chaque ligne ; quatre cases au plus, la 5ᵉ se refuse visiblement ; changer de type ou de niveau repart du pré-cochage.
- [ ] La courbe bascule entre les deux métriques ; les noms qui se chevauchent dans le nuage ont une solution lisible (point laissé ouvert au ticket 16).
- [ ] Les annonces portent une cible « Lire » visible au repos (elle ouvrira le panneau au 08 ; d'ici là absente ou inerte, à dire dans le ticket).
- [ ] Réglages et cochées dans l'URL.
- [ ] Harnais page : niveaux par type, échange de métriques, plafond de quatre, pré-cochage.
- [ ] `tsc`, `build` verts, 18 routes ; vérifié dans Chrome (Tous, Search seul, PMax seul).

## Answer

Construit sur `google-ads/07-la-comparaison-variante-a`, fusionné dans `google-ads/construction` (`9cf4eee`), arrivé dans `main` par la PR #14 (`google-ads/comme-meta`). Harnais : `.scratch/google-ads/harnais/07-la-comparaison-variante-a/`. À la fusion : tous les harnais présents relancés et verts, `tsc` et `build` verts, 18 routes, `py_compile` sur le Python touché.

**Non vérifié ici** : l'écran sur un compte réel et l'appel réel à Google — c'est le contrôle bout à bout du ticket 11.

<details><summary>Journal de livraison (choix par défaut, écarts, reste à voir en vrai)</summary>

# Livré — ticket 07 : la Comparaison, variante A

Branche `google-ads/07-la-comparaison-variante-a`, commit `9c4b4e6` (poussé), partie de
`origin/google-ads/construction` = `c0e8765` (toujours à jour au push).

## Construit
- `saas/web/lib/google/comparaison.ts` (pur) : `comparaisonDe({campagnes, annonces, groupesElements, repartition}, c, ctx)`.
  Types présents sur la période (ordre de l'écran, `TYPE_URL` : search/pmax/display/video/demand-gen/autres) ;
  niveaux Campagnes › Groupes › Annonces (Groupes = `g:<ad_group_id>` + `ge:<asset_group_id>`) ; « Annonces »
  retiré si PMax seul (type choisi OU seul type présent), un niveau retiré retombe sur le plus proche ;
  `pmaxSansAnnonces` (Annonces sur Tous avec du PMax). Métriques prises DANS la vue (spec), échange, classement
  (croissant pour un coût, « — » en bas avec raison), places/5ᵉ refusée/pré-cochage 3 (recopiés de Meta),
  `courbe` = l'une des deux. Groupe d'éléments à compteur NULL → « — », trou ce jour-là. Valeur/ROAS : règle « sans
  valeur » par campagne (le Groupe d'éléments prend celle de sa campagne) ; « — » + raison aux groupes d'annonces/annonces.
- `components/google/comparaison.tsx` : réglages en pastilles, liste deux colonnes + `ReperType`, nuage SVG
  (taille = coût, gris = non cochées, **rang dans le point + légende** = solution des noms qui se chevauchent),
  courbe (`components/courbe.tsx`) qui bascule m1/m2.
- `lib/google/tableau.ts` : `ligneComplete` exportée (seul changement). `tableauDe` NON regroupé en objet (pas touché).
- `liens.ts` : `METRIQUES_DE_LA_VUE` (m1, m2, courbe à null) sur les liens de vue (Sélecteur + Bandeau) ;
  Bandeau : choisir une campagne retire `comparer`. `donnees.ts` : `comparaison` dans `DonneesGoogle`,
  `getDonneesGoogle(c: CommandesComparaison)`. `page.tsx` : module entre Tendance et Tableau ; params
  `type, niveau, m1, m2, comparer (répété), courbe`. `saas/web/CLAUDE.md` ligne `/google`.

## Harnais
`sh .scratch/google-ads/harnais/07-la-comparaison-variante-a/lancer.sh` → 21/21. 01→20, 02→8, 03→20, 04→19, 05→17, 06→14.
tsc vert, build vert, 18 routes.

## Vérifié / reste à vérifier
- Chrome sur données FICTIVES via une page de contrôle temporaire (supprimée, `git grep` propre) : Tous, PMax seul
  (Annonces absent, retombe sur Groupes), Annonces sur Tous (phrase PMax), places avec trou. **Pas sur compte réel**
  (pas de session) : visible dès le déploiement, aucune migration ni passage du worker (lit des tables déjà là ;
  les Groupes d'éléments exigent la section 3quinquies du 05 jouée, sinon PMax n'a aucun groupe au niveau Groupes).

## Écarts / choix
- « Lire » **absent** (autorisé par le ticket) : le 08 l'ajoute sur les lignes `niveau === "annonce"` (`annonceId` déjà porté).
- Campagne choisie au Bandeau : type imposé (réglage masqué), niveau Campagnes retiré. Réglage Type masqué s'il n'y a qu'un type.
- Niveau par défaut = Campagnes (prototype). Pas de points de changement sur la courbe (pas demandé).
- Liste deux colonnes lue ligne par ligne (rang 1 à gauche, 2 à droite), comme le prototype.
- Conflit attendu avec le 09 dans `page.tsx` / `donnees.ts` : garder les deux.

</details>
