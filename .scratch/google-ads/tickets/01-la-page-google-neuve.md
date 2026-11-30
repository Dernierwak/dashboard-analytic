# 01: La page Google neuve : Bandeau, Sélecteur, Tendance

**Status:** resolved

**Blocked by:** None (can start immediately)

**What to build:** le client ouvre `/google` et retrouve le haut de sa page
Meta avec les chiffres de Google : le Bandeau de commandes (campagne, période,
« Chiffres Google au <Jour de travail>, 07:00 », pilule au défilement), le
Sélecteur de vue Notoriété / Trafic / Conversion et la Tendance (total jour par
jour, période d'avant en pointillé). L'ancienne page Streamlit disparaît. Tout
se lit sur les colonnes déjà en base ; la vue Conversion montre conversions,
coût par conversion et taux de conversion — valeur et ROAS viennent au 03.

Spec : § Solution, § La structure, § Les vues et leurs métriques, § La
fraîcheur, § L'état de la page vit dans l'URL, § La lecture des données côté
web. Construire en partant des modules Meta construits et de leur grammaire,
pas des maquettes.

- [ ] La couche de lecture Google existe en fonctions pures, sans directive ni import, et son harnais passe sous Node : taux total ÷ total, diviseur nul → « — », aucun « +∞ % », jour en cours exclu, jour sans ligne = trou, plus de 1 000 lignes lues entières, campagne renommée = une ligne (identité par ID).
- [ ] Notoriété = impressions, CPM ; Trafic = clics (`metrics.clicks`), CTR, CPC ; Conversion = conversions, coût par conversion, taux (conversions ÷ clics, dénominateur écrit). Le mot « moyenne » n'apparaît pas.
- [ ] Une « ⓘ » sur impressions et clics dit que ces totaux mêlent des types de campagnes.
- [ ] Choisir une campagne resserre Sélecteur et Tendance ; la période est comparée à la période d'avant de même durée.
- [ ] Vue, campagne et période vivent dans l'URL ; un lien n'énumère que ce qu'il change.
- [ ] Les composants de l'ancienne page qui ne servent plus à rien sont retirés (aucune référence restante).
- [ ] `rm -rf .next tsconfig.tsbuildinfo`, `npx tsc --noEmit` et `npm run build` verts, **18 routes**.
- [ ] Vérifié dans Chrome sur un compte réel : les trois vues, une campagne choisie, la pilule.

## Answer

Construit sur `google-ads/01-la-page-google-neuve`, fusionné dans `google-ads/construction` (`4988298`), arrivé dans `main` par la PR #14 (`google-ads/comme-meta`). Harnais : `.scratch/google-ads/harnais/01-la-page-google-neuve/`. À la fusion : tous les harnais présents relancés et verts, `tsc` et `build` verts, 18 routes, `py_compile` sur le Python touché.

**Non vérifié ici** : l'écran sur un compte réel et l'appel réel à Google — c'est le contrôle bout à bout du ticket 11.

<details><summary>Journal de livraison (choix par défaut, écarts, reste à voir en vrai)</summary>

# Livré — ticket 01 : la page Google neuve (Bandeau, Sélecteur, Tendance)

Branche `google-ads/01-la-page-google-neuve`, commit `bb7e0ca` (poussé), partie de
`origin/google-ads/construction` = `983d71e` (merge ensuite : déjà à jour).

## Construit
- `saas/web/lib/google/lecture.ts` — pur, sans directive ni import. `LigneGoogle`
  (cout déjà converti, impressions, clics, conversions), `periodeDe`/`raccourcisDe`
  (recopiés de Meta), `campagnesDe` (ID, nom le plus récent, coût de la période),
  `METRIQUES`, `VUES` (notoriete/trafic/conversion), `contenuPage(lignes, c, ctx)` →
  `{vue, periode, hier, dates, datesAvant, campagnes, raccourcis, campagneChoisie, cartes, tendance}`.
- `lib/google/liens.ts` — `lienGoogle(params, patch)`, défaut `vue=notoriete`.
- `lib/google/donnees.ts` — `getDonneesGoogle` : `google_ads_insights` paginé
  (ordre `date_start, id`), `cost_micros / 1e6` une fois, `fetch_progress` canal
  `google` → « Chiffres Google au <jour>, HH:MM UTC » (même phrase que Meta), canal muet.
- `components/google/{bandeau,selecteur-vue,tendance,elements}.tsx`. Le Bandeau reprend
  `ChoixPeriode`, `Menu`, `BoutonMenu`, `useFermeture` et `Icone` de `components/meta/`
  (précédent Instagram) ; le menu de campagne est recopié (sans groupe).
- `app/google/page.tsx` réécrite.
- Retirés après `git grep` (0 importeur) : `components/channel-dash.tsx`, `components/ecart.tsx`,
  `lib/liens.ts`, `lib/fenetre-canal.ts` (devenu mort : seul `channels.ts` l'importait),
  `getGoogleDash` et tout le haut de `lib/channels.ts` (reste GA4 : catalogue + catégories).
  Commentaires périmés corrigés (bandeau-commandes, line-chart, couts, meta/lecture) ;
  `saas/web/CLAUDE.md` ligne `/google` réécrite.

## Harnais
`sh .scratch/google-ads/harnais/01-la-page-google-neuve/lancer.sh` → 20/20.
tsc vert, build vert, 18 routes.

## Reste à vérifier en vrai
- **Chrome sur compte réel non fait** (les trois vues, une campagne choisie, la pilule) :
  aucune donnée ni worker requis — la page lit les colonnes déjà en base, donc
  visible dès le déploiement (pas de migration, pas de passage du worker).

## Écarts / choix par défaut
- Vue par défaut = **Notoriété** (la spec ne tranche pas ; réversible : `VUE_PAR_DEFAUT` + `DEFAUTS` de liens.ts).
- Devise = **CHF en dur** (aucune colonne devise ; comme Meta et l'ancienne page).
- Conversions affichées avec 2 décimales si fractionnaires (attribution data-driven).
- Pas de points de changement sur la Tendance (ticket 06), pas de repère de type au menu (ticket 02).
- Clics nommés « Clics » (colonne Google), pas « Clics (tous) ».

</details>
