# 09: Les Groupes de termes, mode Mots-clés

**Status:** resolved

**Blocked by:** 02

**What to build:** en bas de la page, le client voit ce que les gens ont tapé
avant de voir ses annonces Search : les termes de recherche en **graphe en
grappes**, rangés sous leur Mot-clé déclencheur, avec clics, impressions,
conversions et coût. Il filtre par campagne Search, ouvre la fiche d'une grappe
terme par terme et voit la part des clics masquée par Google.

Spec : § Les colonnes et tables nouvelles (termes de recherche), § Groupes de
termes. Décision : ticket 21 de la carte (prototype sur la branche jetable
`prototype/groupes-de-termes`, `87a4b5c`, référence visuelle seulement).

- [ ] Table additive Terme de recherche × jour (campagne, groupe d'annonces, terme, mot-clé déclencheur et son type de correspondance, type d'appariement, impressions, clics, coût, conversions), lue dans `search_term_view`, pagination au-delà de 10 000 ; aucune normalisation maison des termes.
- [ ] Le mode suit la période du Bandeau ; une campagne Search choisie au Bandeau préremplit le filtre ; « Toutes les campagnes » compris.
- [ ] Graphe : un rond par mot-clé, ses termes reliés autour ; 8 couleurs aux plus gros, le reste gris ; taille au choix, clics par défaut.
- [ ] Toujours plusieurs métriques : ligne de totaux, fiche de la grappe avec « Masqués par Google », classement clics · conversions · coût.
- [ ] Part masquée = total de la campagne (`google_ads_insights`) − somme des termes ; harnais page.
- [ ] Aucun « mauvais », aucun « à supprimer ». Sans campagne Search, une phrase remplace le module.
- [ ] Mode, campagne et taille dans l'URL.
- [ ] `py_compile`, `tsc`, `build` verts, 18 routes. Visible après un passage du worker (`force`) — le dire.

## Answer

Construit sur `google-ads/09-les-groupes-de-termes-mots-cles`, fusionné dans `google-ads/construction` (`2ab6980`), arrivé dans `main` par la PR #14 (`google-ads/comme-meta`). Harnais : `.scratch/google-ads/harnais/09-les-groupes-de-termes-mots-cles/`. À la fusion : tous les harnais présents relancés et verts, `tsc` et `build` verts, 18 routes, `py_compile` sur le Python touché.

**Non vérifié ici** : l'écran sur un compte réel et l'appel réel à Google — c'est le contrôle bout à bout du ticket 11.

<details><summary>Journal de livraison (choix par défaut, écarts, reste à voir en vrai)</summary>

# Livré — ticket 09 : les Groupes de termes, mode Mots-clés

Branche `google-ads/09-les-groupes-de-termes-mots-cles`, `290b1c2` (poussé), partie de
`origin/google-ads/construction` = `c0e8765` (toujours à jour au push).

## Construit
- Récolte : `fetchers/termes_recherche.py` (`FROM search_term_view` × `segments.date` : campagne, groupe
  d'annonces, terme, `segments.keyword.{ad_group_criterion,info.text,info.match_type}`,
  `segments.search_term_match_type`, impr./clics/coût micros/conversions ; `lignes_de` pur ; > 10 000 = plusieurs
  lots du flux, tous lus ; sans mot-clé → clés `""` ; absence → None). `source_data/google.py`
  `upsert_google_termes_recherche` (lots de 1 000) ; `_queries.fetch_google_search_terms_latest_date` (ré-exportée
  par `state.py`) ; `sync.py` : étape après les groupes d'éléments, reprise propre + 30 j, `depuis`, mot de fin.
- Schéma : **section 3sexies** `google_ads_search_terms` (avant la 15), unique (user, jour, groupe, terme, critère,
  appariement), clés texte `NOT NULL DEFAULT ''`, RLS `gads_search_terms_*_own`, 15.1, CONTRÔLE ; contrôle A 22 → 23
  (compté). SQL exact : `notes/sql-09.sql`.
- Page : `lib/google/termes.ts` (pur) — `groupesDeTermes(lu, commandes)` → `Grappe[]` ; `MODES`, `TAILLES`,
  `TOUTES`, `chiffre`. `donnees.ts` : `lireTermes` (paginé, + plus ancien jour ; échec → `null`, la page ne lève pas),
  `getDonneesGoogle(c, { gm, gc, gt })` → `groupes`. `components/google/groupes-de-termes.tsx` (serveur : liens,
  totaux, part masquée) + `groupes-graphe.tsx` (client : graphe, fiche, classement). `page.tsx` : module en bas.

## Pour le 10 (Clusters)
Ajouter `"clusters"` à `ModeGroupes`/`MODES` (le sélecteur s'affiche dès 2 modes, lien `gm` qui remet `gt`),
produire les mêmes `Grappe` : `chiffres.cout = null`, `masques` par grappe, `special: { raison }` pour fourre-tout
et petits clusters (hachurés, rangés en dernier par `rangees`). Taille Coût barrée : à faire dans le composant
(`groupes-de-termes.tsx`, nav « Taille des ronds »).

## Harnais
- `python3.12 -I .scratch/google-ads/harnais/09-les-groupes-de-termes-mots-cles/test_recolte.py` → vert
- `sh .scratch/google-ads/harnais/09-les-groupes-de-termes-mots-cles/lancer.sh` → 20/20
- 05 Python mis à jour (l'étape 09 neutralisée dans son essai de sync) ; 01–06 TS et Python verts.
- tsc vert, build vert, 18 routes ; py_compile OK.

## Reste à vérifier en vrai (ordre)
1. **David joue la section 3sexies du `000`** avant le worker (sinon PGRST205). La page tient sans (« n'ont pas pu
   être lus »). Migration non essayée (pas de Postgres local).
2. **`weekly-fetch.yml` à la main, `mode=mise_a_jour`, `force=true`** (ou cron 07:00 UTC) : 1re récolte depuis le
   1er janvier ; avant, la part masquée dit « lus depuis le … ». Historique plus ancien : reprise du 11.
3. Appel réel non fait (pas de secrets locaux) : `campaign.id`/`ad_group.id` + `segments.keyword.*` +
   `segments.search_term_match_type` ensemble sur `search_term_view` vus par la carte (issues 17, 19), requête non
   recopiée — à confirmer au 1er passage.
4. Chrome : graphe, fiche, filtre, taille, lien partagé.

## Écarts / choix
- Part masquée par mot-clé : « — » avec raison (pas de total par mot-clé sans `keyword_view`, hors périmètre) ;
  la part masquée se lit au niveau campagne (ligne de totaux).
- Grappe = texte + correspondance du mot-clé, tous groupes d'annonces confondus. Graphe plafonné à 40 grappes ×
  8 termes (dit à l'écran) ; fiche et classement complets. Palette = celle validée des campagnes.
- Seules les campagnes `SEARCH` (type lu) entrent ; un type non lu (NULL) n'entre pas.

</details>
