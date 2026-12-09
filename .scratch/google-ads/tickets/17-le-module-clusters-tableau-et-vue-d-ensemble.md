# 17: Le module Clusters — le tableau du cluster, la vue d'ensemble, le module d'information

**Status:** fusionné sur main le 2026-12-09 (PR #23, `66a640e`). Passe à `resolved` après un coup d’œil à l’écran.
Contrôles verts le 2026-12-08 (fusion d'essai avec #22 et #24 sans conflit, 13
harnais TypeScript, `tsc`, build à 18 routes). Pas encore `resolved` : le rendu
n'a pas été regardé dans un navigateur. Il se regarde après fusion, sur
`/google?gm=clusters&gc=<campagne>`.
**Bloqué par:** —
**Couches:** lecture, page

La maquette v15 (ticket 12, validée par David le 2026-12-06), **sans la carte**.
La carte arrive au ticket 18. Tout se lit sur des tables déjà en base :
`google_ads_search_term_clusters` (clusters et termes listés par Google) et
`google_ads_search_terms` (chaque terme avec son mot-clé, ses clics, ses
impressions et `cost_micros`, par jour).

**Le lien terme ↔ mot-clé** : pour chaque cluster, chaque terme listé par Google
(minuscules) est joint aux lignes de `google_ads_search_terms` de la même
campagne, sur la fenêtre `window_start`–`window_end` du cluster, sans le jour
en cours. On somme par (cluster, terme, mot-clé + type de correspondance).
**PostgREST plafonne à 1 000 lignes : paginer** (`CLAUDE.md` §8).

**Cluster choisi : il n'affiche que lui.**
- En-tête : « Le cluster selon Google, tous ses termes compris » (clics,
  impressions, CTR, avec la médiane des CTR des clusters), le nombre de termes
  détaillés et le coût des termes détaillés. Google ne donne pas le coût d'un
  cluster.
- Constat factuel : « Aucun mot-clé ne vise ce cluster : le plus ciblé, « X »,
  n'y envoie que N % de ses termes » ; ou la liste des mots-clés à 70 % ou
  plus, **avec « n sur N termes »**.
- Tableau, une ligne par mot-clé, en **trois groupes de colonnes nommés** :
  - **« Mot-clé · rapport Google »** : « — » jusqu'au ticket 14 ;
  - **« Dans ce cluster »** : termes (et part du cluster), puis les colonnes de
    la vue ;
  - **« Ses autres termes »** : tous ses termes détaillés de la fenêtre, hors ce
    cluster ;
  - plus la colonne **Ciblage** : de ses termes rangés dans des clusters, la
    part qui est ici ; repères 70 % « vise ce cluster » et 30 % « partagé ».
- Les colonnes suivent la vue (Notoriété : impr., CPM, clics, CTR, coût ;
  Trafic : clics, CTR, CPC, impr., coût ; Conversion : clics, coût, puis « — »
  jusqu'au ticket 13).
- Ligne dépliée : les termes de **ce cluster seulement**, dans les colonnes du
  groupe « Dans ce cluster ». Les 12 premiers sont visibles, un bouton affiche
  le reste.
- Pied : « Total des termes de ce cluster (ceux que Google détaille) », puis
  la phrase d'écart (« Google compte 18 clics à ce cluster ; les termes qu'il
  détaille en font 5 »). Mesure : 37 % des clics cachés sur la campagne B.
- Un CPC sans clic s'affiche « — », jamais 0 (`CLAUDE.md` §7).

**Sans sélection : la vue d'ensemble « où vivent tes mots-clés ».**
- Une ligne par mot-clé : termes (dans des clusters / en tout), clics, CTR, CPC
  (sur tous ses termes détaillés), nombre de clusters touchés ; puis une
  matrice avec les 6 clusters qui reçoivent le plus de termes, plus « autres »
  (la ligne fait 100 %).
- Les mots-clés dont aucun terme n'est dans un cluster sont listés aussi.
- Un clic sur un mot-clé déplie une ligne par cluster (termes, part,
  impressions, clics, CTR, CPC, coût) ; un clic sur un cluster déplie ses
  termes ; un clic sur une case va droit à ce mot-clé dans ce cluster ;
  « ouvrir ↗ » choisit le cluster.

**Le module d'information** « Comment lire ce module, et ce qu'on peut en
faire » : texte de la maquette v15, en quatre blocs (lire le graphe ; trois
marches sur les clusters ; les mots-clés ; les rôles). Pulse explique, il ne
désigne jamais un cluster ni une action.

**Couleurs** : une couleur par cluster (les 10 premiers par clics dans la
palette Tableau10, les suivants à l'angle d'or), claire au repos et forte quand
le cluster est en jeu. La même couleur sert partout.

**L'état vit dans l'URL** (cluster choisi `gg`, déjà là ; mot-clé ouvert ; vue).
**Un lien énumère ce qu'il change** (`CLAUDE.md` §8).

**Ce qui part** : le graphe « comme un Obsidian » (`groupes-graphe.tsx`), avec
ses traits terme ↔ cluster, est remplacé. Ne pas le garder en double.

**Référence visuelle** : `maquette15-campagne-b.html` et `maquette15-campagne-a.html`,
dans le dossier de travail de la session. Elles contiennent des données client :
**ne pas les copier dans le dépôt**.

**Vérification** : harnais de lecture (`.scratch/google-ads/harnais/17-…/`) qui
exécute la lecture sur des lignes fixes : lien terme ↔ mot-clé, ciblage, « ses
autres termes », écart Google et termes détaillés, CPC « — » sans clic.
`rm -rf .next tsconfig.tsbuildinfo`, `npx tsc --noEmit`, `npm run build` verts,
**18 routes**.

## Comments

**2026-12-06, construction (agent) et contrôle (coordinateur).**
- Livré dans la PR #23 : `lib/google/clusters.ts` (la lecture, sans directive),
  `module-clusters.tsx`, `guide-clusters.tsx`, `groupes-liste.tsx`,
  `lien-garde-etat.tsx`. Le graphe Obsidian (`groupes-graphe.tsx`) est retiré,
  sans reste dans le code.
- **Contrôlé par le coordinateur** : le harnais 17 (23 tests) est vert, tout
  comme les harnais 04, 06, 07, 09 et 10 ; `tsc --noEmit` est vert ; `npm run
  build` est vert avec 18 routes. La lecture des termes est paginée
  (`.range`) et exclut le jour en cours (`.lt("date_start", aujourdhui)`).
  Aucun fichier parasite dans le commit.
- **Écarts assumés par l'agent** :
  - le mode Mots-clés garde sa liste (seul le graphe part) ;
  - sans la carte, on choisit un cluster dans une rangée de pastilles rangées
    par clics, par « ouvrir ↗ » ou par les en-têtes de la matrice ;
  - le module exige une campagne choisie (le lien terme ↔ mot-clé se fait
    campagne par campagne) ;
  - nouveaux paramètres d'URL `gk` (mot-clé ouvert) et `gl` (cluster déplié) ;
    `LienGardeEtat` les garde, ce qui corrige aussi la perte de `gg` au
    changement de vue ;
  - le module d'information décrit déjà la carte (ticket 18) et les rôles
    (ticket 15).
- **Reste à vérifier** : le rendu dans un navigateur (en-têtes verticaux de la
  matrice, tableau large sur mobile) sur `/google?gm=clusters&gc=<campagne>`,
  après déploiement d'aperçu ou fusion.
