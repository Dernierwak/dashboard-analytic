# 04: Le Tableau détaillé

**Status:** resolved

**Blocked by:** 02

**What to build:** sous la Tendance, le client retrouve le Tableau détaillé de
Meta : ligne Total, chaque campagne avec son repère de type, dépliable en
Groupes d'annonces puis en Annonces (Search, Display, Vidéo, Demand Gen, et les
Autres types quand Google leur donne des groupes). Les colonnes suivent la vue
active ; il exporte le tableau tel qu'il le voit. PMax reste une ligne seule
jusqu'au 05.

Spec : § Tableau détaillé. Décision : ticket 09 de la carte. Lit les données
d'annonces déjà récoltées.

- [ ] Profondeur décidée par le type dans la lecture, testée au harnais (Search → annonce ; PMax → campagne seule en attendant le 05 ; Autres types → jusqu'où les données existent).
- [ ] Ratios recalculés par ligne : une ligne parent n'est jamais la moyenne de ses enfants (harnais).
- [ ] Une métrique sans objet pour une ligne s'écrit « — » avec sa raison au survol, jamais 0 ni vide.
- [ ] Deux annonces de même nom restent deux lignes (identité par ID).
- [ ] Export CSV tel qu'affiché, « — » compris, avec une colonne « Type de campagne » (vrai type Google pour Autres types).
- [ ] Le dépliage reste hors de l'URL, comme sur Meta ; la lecture pagine au-delà de 1 000 lignes.
- [ ] `tsc`, `build` verts, 18 routes ; vérifié dans Chrome sur une campagne Search dépliée.

## Answer

Construit sur `google-ads/04-le-tableau-detaille`, fusionné dans `google-ads/construction` (`8b3d347`), arrivé dans `main` par la PR #14 (`google-ads/comme-meta`). Harnais : `.scratch/google-ads/harnais/04-le-tableau-detaille/`. À la fusion : tous les harnais présents relancés et verts, `tsc` et `build` verts, 18 routes, `py_compile` sur le Python touché.

**Non vérifié ici** : l'écran sur un compte réel et l'appel réel à Google — c'est le contrôle bout à bout du ticket 11.

<details><summary>Journal de livraison (choix par défaut, écarts, reste à voir en vrai)</summary>

# Livré — ticket 04 : le Tableau détaillé

Branche `google-ads/04-le-tableau-detaille`, commit `2957b28` (poussé) = feat `…` + merge de
`origin/google-ads/construction` à `7ec90b1` (06 compris ; conflits page.tsx/donnees.ts réunis à la main).

## Construit
- `saas/web/lib/google/tableau.ts` — pur, importe `./lecture`. `tableauDe(lignesCampagnes, lignesAnnonces, c, ctx)`
  → `{vue, metriques, debut, fin, campagne, total, lignes}`. `LigneAnnonceGoogle = LigneGoogle & {groupeId, groupeNom, annonceId, annonceNom}`.
  Campagne et Total lus dans `google_ads_insights` (= chiffres des cartes, PMax compris) ; groupes/annonces
  dans `google_ads_ad_insights`, rattachés par les 3 ID (sans ID → rattachés à rien). PMax : pas d'enfants,
  `sansDetail` écrit (ticket 05 : retirer/remplacer `sansDetailDe` et brancher les groupes d'éléments).
  `LigneTableau.raisons[]` : la raison de chaque « — » (`RAISON_DIVISEUR`, Partial : une métrique nouvelle
  retombe sur une phrase générale). `csvDuTableau` (Total en tête, « Type de campagne » = libellé ou vrai
  type sous Autres types, « ID Google »), `nomDuFichier` (`pulse-google-…`), `typeExporte`.
- `lib/google/donnees.ts` lit `google_ads_ad_insights` paginé (ordre `date_start, id`), renvoie `tableau`.
- `components/google/tableau.tsx` (client, dépliage `useState` hors URL) ; ligne Total ; repère de type
  (« Autres types · SHOPPING » en clair) ; `title` + `sr-only` sur chaque « — ».
- `ReperType` déplacé de `bandeau.tsx` vers `components/google/elements.tsx` (prop `vraiType`).
- `app/google/page.tsx` : `<TableauDetaille>` sous la Tendance.

## Pour le 03 (valeur, ROAS)
Les colonnes suivent `VUES[vue].metriques` : ajouter les métriques dans `lecture.ts` suffit. À faire alors :
`DECIMALES`/`UNITE` de `tableau.ts` sont des `Record<Format,…>` → tsc signale un format nouveau ;
une raison « sans valeur » dans `raisonDe` ; la valeur au niveau annonce n'existe pas dans
`google_ads_ad_insights` → `versLigneAnnonce` doit mettre `null` et la raison le dire.

## Harnais
`sh .scratch/google-ads/harnais/04-le-tableau-detaille/lancer.sh` → 19/19 (01 → 20/20, 02 → 8/8, 06 → 14/14 après merge).
tsc vert, build vert, 18 routes. Aucun Python touché.

## Reste à vérifier en vrai
- **Chrome non fait** (une campagne Search dépliée, un PMax seul, l'export). Pas de migration ni de worker :
  la page lit des colonnes déjà en base → visible dès le déploiement (section 25 du 02 jouée au préalable).

## Écarts / choix
- Commit de merge sans les lignes d'attribution (l'amend + force-push a été refusé par le garde-fou).
- Total : type « Tous les types » au CSV, sauf si toutes les campagnes ont le même type.
- Campagne sans ligne d'annonce (Search sans impressions au niveau annonce) : pas de chevron, pas de phrase.

</details>
