# CLAUDE.md — saas/web/

Ce dossier est **Pulse**, le produit que le client voit : Next.js 14 (App
Router), TypeScript, Tailwind, déployé sur Vercel depuis `main`. Il ne
calcule ni ne récolte rien lui-même — il **lit** ce que `saas/data/fetch_data/` et
`saas/data/supabase/processed_data/weekly_report/builder.py` ont déjà écrit dans Supabase
(`weekly_reports.payload` pour le rapport, les tables par canal pour les
dashboards). Voir `CLAUDE.md` § 7 pour pourquoi la
fabrication du rapport n'est PAS ici (temps d'exécution serverless, secrets,
déclenchement cron).

Le projet est **Pulse**, un SaaS d'analyse marketing (voir `CLAUDE.md` à la
racine du dépôt pour le produit dans son ensemble).

## Lancer en local

```bash
cd saas/web
npm install
# .env.local avec NEXT_PUBLIC_SUPABASE_URL + NEXT_PUBLIC_SUPABASE_ANON_KEY
npm run dev
```

Vérifier avant de dire que c'est fait (règle de la racine, rappelée ici parce
qu'elle s'applique à CHAQUE changement dans ce dossier) :
`rm -rf .next tsconfig.tsbuildinfo`, puis `npx tsc --noEmit` et `npm run build`
verts, **18 routes** — un écart signale une page de contrôle oubliée.

## Les pages (`app/`)

| Route | Ce qu'elle montre |
|---|---|
| `/` (`page.tsx`) | Le rapport hebdo, dans cet ordre (`components/hebdo/`, un composant par bloc) : **le titre de la semaine** mesurée (publié le, prochain rapport) ; **le bandeau des totaux** — dépense et impressions de la semaine, un grand chiffre et la valeur de chaque canal branché, « — » pour une source en panne ou au jeton mort, jamais 0 ; **le rail des canaux** — une carte par canal, volumes, CTR / CPC / CPM sur leur moustache face aux 12 semaines précédentes, et les changements de la semaine ; **« Ce qui a été fait »** — la frise de l'année (campagnes, posts) et le panneau de la semaine choisie, onglets Campagnes et Organique. Une source pas branchée n'apparaît nulle part. Lit `weekly_reports`, publié par `saas/data/supabase/processed_data/weekly_report/builder.py` ; la forme du payload est dans son `CLAUDE.md`. La dépense par canal au bandeau remplace la règle « pas de dépense par canal » du ticket 51 : décidé par `.scratch/hebdo/issues/16-ce-que-montre-la-case-instagram-du-bandeau.md` (deux colonnes, dépense et impressions, les seules qui s'additionnent entre plateformes). **Il ne conseille rien** : les conseils, le module « À faire », le rail des actions, le Carnet et le résumé IA sont partis le 2026-09-21 ; le verdict et la boussole ont suivi avec le chantier hebdo. |
| `/meta` | Dashboard Meta Ads, refondu par la carte `meta-ads` (spec `.scratch/meta-ads/spec.md`) — Bandeau de commandes, Sélecteur de vue, Tendance, Comparaison, Tableau détaillé ; les autres modules viennent par tickets. Le calcul vit dans `lib/meta/lecture.ts` (pur, harnais `.scratch/meta-ads/harnais/06-la-page-meta-neuve/`, `07-le-bandeau/`, `08-la-comparaison/` et `10-la-vue-conversion/`), le Tableau dans `lib/meta/tableau.ts` (harnais `09-le-tableau/`), les changements posés sur la Tendance et le jour ouvert dans le Panneau latéral (`components/meta/panneau.tsx`, `?jour=`) dans `lib/meta/changements.ts` (harnais `11-les-changements/`), l'annonce lue dans ce même panneau (`?annonce=`, cible « Lire » de la Comparaison) dans `lib/meta/annonce.ts` (harnais `12-lire-une-annonce/`), la lecture de la base dans `lib/meta/donnees.ts`. |
| `/google` | Dashboard Google Ads, construit par `.scratch/google-ads/` (spec `.scratch/google-ads/spec.md`, ADR 0011 : la page Meta avec les chiffres de Google, chaque module son propre code) — Bandeau de commandes (campagne, période, « Chiffres Google au … », pilule), Sélecteur de vue Notoriété / Trafic / Conversion, Tendance avec ses points de changement et le Panneau du jour (`lib/google/changements.ts` lit `platform_changes` channel `google`, harnais `06-…`), Comparaison variante A (`lib/google/comparaison.ts` : Type de campagne, Niveau Campagnes › Groupes › Annonces, deux métriques de la vue ; la mise en page de Meta : nuage à gauche, liste à droite, deux courbes dessous ; autant de cases qu'on veut et « Tout cocher » = `comparer=*`, harnais `07-…`), « Lire » sur une annonce de la Comparaison qui ouvre le Panneau latéral sur son contenu (`annonce` dans l'URL, `lib/google/annonce.ts` lit `google_ads_ad_contents`, aucune annonce recomposée, images à l'adresse que Google rend — pas encore copiées dans Storage, harnais `08-…`). Ordre de la page (retour de David du 2026-12-01, harnais `11-la-mise-en-page/`) : Bandeau → Sélecteur → Tendance → Comparaison → Groupes de termes (sélecteur de mode explicite ; mode Mots-clés : liste des grappes en haut, termes filtrés dessous, `groupes-liste.tsx` ; mode Clusters Google : le module du ticket 17, `module-clusters.tsx` — cluster choisi avec en-tête, constat et tableau en trois groupes de colonnes qui suivent la vue, sinon la vue d'ensemble « où vivent tes mots-clés », puis le module d'information `guide-clusters.tsx` ; calcul pur dans `lib/google/clusters.ts`, harnais `17-le-module-clusters/` ; le graphe « Obsidian » est parti ; au-dessus, la carte de proximité du ticket 18 (`carte-clusters.tsx`, calcul pur et lecture paginée de `google_ads_term_positions` dans `lib/google/carte.ts`, seulement les positions dont `window_end` est celle des clusters affichés ; table absente, vide ou illisible → une phrase à la place, le module inchangé ; harnais `18-la-carte/`) ; `gg` (cluster choisi), `gk` (mot-clé ouvert), `gl` (cluster déplié) tenus par le navigateur comme le jour, retirés des liens serveur par `sansEtatNavigateur` et regardés par `LienGardeEtat`) → « Campagnes et annonces » (le Tableau détaillé, rangé par type et par coût, `sectionsParType`) tout en bas. Le calcul vit dans `lib/google/lecture.ts` (pur, sans directive ni import, harnais `.scratch/google-ads/harnais/01-la-page-google-neuve/lancer.sh`), les liens dans `lib/google/liens.ts` (`lienGoogle`, énumère ce qu'il change), la base dans `lib/google/donnees.ts` (`google_ads_insights`, coût converti des micros une fois, `fetch_progress` canal `google`). Le calendrier et les menus du Bandeau sont ceux de `components/meta/bandeau.tsx`, repris comme le fait Instagram. Sous le Bandeau, les **vues enregistrées** (`components/google/vues-enregistrees.tsx`) : les filtres de la page gardés sous un nom, table `vues_enregistrees` du compte regardé (lecture invité, écriture « Peut agir ») ; le calcul pur dans `lib/google/vues.ts` (un raccourci de période s'enregistre glissant, le panneau ouvert jamais, harnais `.scratch/google-ads/harnais/vues-enregistrees/`), la lecture dans `lib/google/vues-donnees.ts`, les gestes dans `app/google/actions-vues.ts` ; `/google` nu applique la vue par défaut, `?filtres=aucun` y échappe. L'**Objectif de campagne** et le **Rôle du mot-clé** (ticket 15, tables `google_campaign_objectives` et `google_keyword_roles`, section 33 du SQL, lecture membre, écriture « Peut agir ») : l'objectif posé règle la vue au choix de la campagne au Bandeau (`choixCampagne`) et nulle part ailleurs, le bandeau d'objectif au-dessus du Sélecteur le dit ou le rappelle (`components/google/objectif-campagne.tsx`) ; le rôle se choisit dans un menu sur la ligne du mot-clé du module Clusters (`role-mot-cle.tsx`), sans déplier la ligne ; calcul pur dans `lib/google/choix.ts` (la légende des rôles aussi, lue par `guide-clusters.tsx`), lecture dans `lib/google/choix-donnees.ts`, gestes vérifiés dans `app/google/actions-choix.ts`, harnais `15-objectif-et-roles/`. |
| `/instagram` | Dashboard Instagram organique, construit par la carte `.scratch/instagram-construction/` (spec `.scratch/instagram/spec.md`) ; tout lit `lib/instagram/` (sans directive, harnais `.scratch/instagram-construction/harnais/<NN>-*/lancer.sh`, 09 à 15). Ordre : Bandeau (période `periodeDe` de Meta, bouton « Règles de lecture ») → Tendance « Ta page » (`tendance.ts`, `donnees-tendance.ts`, `components/instagram/tendance*.tsx`) → Sélecteur d'Objectif → « Tes posts face à ton année » et la liste des 5 meilleurs (`annee.ts`, `meilleurs.ts`) → « Tous tes posts » et son export (`tableau.ts`) → Panneau `?post=` (`panneau.ts`). Le calcul unique de la foule (format, métriques, quartiles exclusifs, place, minimum de 6, âge égal sur les relevés) vit dans `lecture.ts` ; les Règles de lecture (`?sansBoostes=1`, `?sansHorsNorme=1`, jamais mémorisées) dans `regles.ts` ; les liens dans `liens.ts` (`lienInstagram`, énumère ce qu'il change) ; la base dans `donnees.ts`, qui ne lit **jamais** `connected_accounts`. Trois états (`etat.ts`) : compte neuf → un seul encart ; jeton mort → lu dans `fetch_progress` (canal `instagram`, `saute`, « jeton Meta à reconnecter »), lisible par l'invité, grand encart « figé au … » au jour du dernier `releve_a`, page grisée ; compte gratuit → aucun état à part, aucun appel à l'achat. L'ancienne lecture (`getInstaDash`, « Tes moyennes », `CourbeAbonnes`, `FORMAT_LABEL`) est partie au ticket 15. |
| `/conversions` | Sélection et catégorisation des conversions GA4. |
| `/couts` | Le plan Budget de l'année (carte `.scratch/budget/map.md`) : l'Enveloppe et sa pastille « N à régler » qui ouvre le tiroir, la dépense cumulée par Poste, puis la frise — Postes repliables qu'on déplace et étire, Campagnes Meta/Google rangées dessous (barres fixes), Allocation modifiable, planifié coloré selon l'écart (tolérance 10 %), dépensé (Google à journalier : estimé par paliers, « ≈ ») — puis les Non rangées et les Mises de côté (`poste_id` NULL, section 31 bis), repliables. Calcul pur dans `lib/budget/plan.ts` (harnais `.scratch/budget/harnais/03-la-lecture-du-plan/`), base dans `lib/budget/donnees.ts`, écritures dans `app/actions-budget.ts` (tables `budget_postes` / `budget_rangements`, section 31 du SQL). Un invité lit, ne modifie rien. |
| `/comptes` | Brancher Meta/Google sur Pulse. Une autorisation OAuth accordée n'est pas une source de données branchée — voir le compte publicitaire ET la propriété Analytics, chacun sa propre étape. |
| `/equipe` | Inviter un membre. Les données ne sont jamais dupliquées (on élargit la règle de lecture) ; les jetons Meta/Google, eux, ne sont jamais partagés — voir `CLAUDE.md` § 7. |
| `/login` | Auth Supabase. |
| `/privacy`, `/terms`, `/suppression` | **Les trois pages publiques.** Elles rendent les `.md` de `legal/` — Google exige la politique et les CGU à une URL HTTPS, Meta exige en plus les instructions de suppression. Servies sans session (`middleware.ts`, `CHEMINS_PUBLICS`). |

## Auth et protection des routes

`middleware.ts` rafraîchit la session Supabase à chaque requête et protège
les routes : pas connecté → `/login` ; connecté sur `/login` → rapport. Toute
nouvelle route sous `app/` passe par ce middleware sans configuration
supplémentaire.

**La seule exception est `CHEMINS_PUBLICS`** — `/privacy`, `/terms`,
`/suppression`. Ces trois-là doivent répondre sans session : ce sont les URL que
les dossiers Google et Meta déposent, et un reviewer redirigé sur l'écran de
connexion en conclut que la politique n'est pas publiée. Rien d'autre n'entre
dans cette liste.

`app/api/oauth/{meta,google}/{start,callback}/route.ts` portent le parcours
OAuth des deux plateformes — permissions minimales demandées, voir les
commentaires en tête de chaque `start/route.ts` pour pourquoi elles ne
changent pas à la légère (un changement de scope oblige tous les comptes
déjà connectés à re-consentir).

## Conventions à connaître avant de toucher un module

- **La grammaire d'un module : neuf rangs, et le rang 3 est LE chiffre** —
  aucune forme graphique avant lui. Un module qu'on lit porte un titre
  (rang 1), une sortie/action (rang 2), le chiffre qui compte (rang 3), son
  contexte (rang 5), son pilotage (rang 8). **La référence unique est
  `saas/web/components/jour-recolte.tsx`**, dont la tête de fichier commente
  l'écran rang par rang. Le document qui portait cette grammaire a été
  supprimé et ne revient pas (`.scratch/refonte/issues/05-carte-du-savoir.md`) :
  la structure d'un écran se réécrit à la sortie de la refonte, à partir de ce
  qu'elle aura décidé — pas de mémoire.
- **En grille et en flex, `min-width`/`min-height` valent `auto` par défaut**
  — un élément refuse de rétrécir sans `min-w-0`/`min-h-0`. Jamais une police
  plus petite pour compenser.
- **Une constante exportée depuis un module `"use client"` devient une
  référence client côté serveur** — aucune erreur, TS passe, la valeur lue
  est un proxy. Les valeurs partagées vivent dans un module sans directive.
- **Un lien énumère ce qu'il CHANGE, jamais ce qu'il garde** — sinon il perd
  par construction tout paramètre ajouté après lui.
- **Un refus RLS sur un `update` ne renvoie aucune erreur** — il touche zéro
  ligne. Vérifier l'écriture, pas seulement la réponse « enregistré ».

## Structure

- `app/` — les pages (App Router) + `app/api/` (routes OAuth) + `actions.ts` /
  `actions-compte.ts` / `actions-budget.ts` (server actions).
- `components/` — un par module d'écran en général.
- `lib/` — logique partagée : `channels.ts` (dashboard Google, catalogue et catégories GA4),
  `report.ts` (payload `weekly_reports` — il ne porte plus ni conseil ni
  action), `budget/` (le plan Budget),
  `changements-api.ts`, `oauth.ts`/`oauth-api.ts`, `account.ts`,
  `connexions.ts`, `palette.ts`, `liens.ts`, `nav-cookie.ts`, `nav-largeur.ts`,
  `jour-de-travail.ts`/`jour-compte.ts` (le jour servi et les dates qu'il
  donne à lire), `github-workflow.ts` (le seul chemin vers GitHub Actions).
- `legal/` — la **source unique** des trois documents publiés
  (`PRIVACY_POLICY.md`, `TERMS_OF_SERVICE.md`, `DATA_DELETION.md`) plus les deux
  dossiers de vérification et le script vidéo. Les pages `/privacy`, `/terms` et
  `/suppression` les **lisent** (`lib/legal.ts`) : on n'en tient jamais deux
  exemplaires, c'est toujours celui qu'on n'a pas relu qui serait publié.
  **Un document dont un `<PLACEHOLDER>` reste, ou qui porte un commentaire
  « À VÉRIFIER AVANT PUBLICATION », n'est PAS servi** — la page dit qu'il n'est
  pas encore publié et la raison part dans les journaux du serveur. Tant que les
  placeholders d'entreprise ne sont pas remplis, les trois URL existent et ne
  publient rien : c'est voulu (`CLAUDE.md` §7).

## Déployer

Voir `saas/web/README.md` pour la procédure Vercel complète (Root Directory
`saas/web`, variables d'environnement, branche de prod).
