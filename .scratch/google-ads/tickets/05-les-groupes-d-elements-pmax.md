# 05: Les Groupes d'éléments PMax

**Status:** resolved

**Blocked by:** 04

**What to build:** une campagne Performance Max se déplie dans le Tableau en ses
**Groupes d'éléments**, avec leurs chiffres jour par jour, et rien en dessous.
Le client voit enfin comment son PMax est organisé, sans fausses annonces.

Spec : § Les colonnes et tables nouvelles (Groupes d'éléments), § Tableau
détaillé. Google ne rend aucune ligne PMax dans `ad_group_ad`, sans erreur
(tickets 01, 10 de la carte).

- [ ] Table additive Groupe d'éléments × jour (campagne, ID et nom du groupe, impressions, clics, coût, conversions, valeur), RLS `*_own`, recouvrement de 30 jours comme les autres tables par jour.
- [ ] Harnais récolte : chaque groupe rattaché à sa campagne par l'ID ; un jour omis n'est pas écrit à 0.
- [ ] Le Tableau déplie PMax en Groupes d'éléments, sans niveau en dessous ; harnais page mis à jour.
- [ ] Le vocabulaire « Groupe d'éléments » (`CONTEXT.md`) est celui de l'écran.
- [ ] `py_compile`, `tsc`, `build` verts, 18 routes. Visible après un passage du worker (`force`) — le dire.

## Answer

Construit sur `google-ads/05-les-groupes-d-elements-pmax`, fusionné dans `google-ads/construction` (`c0e8765`), arrivé dans `main` par la PR #14 (`google-ads/comme-meta`). Harnais : `.scratch/google-ads/harnais/05-les-groupes-d-elements-pmax/`. À la fusion : tous les harnais présents relancés et verts, `tsc` et `build` verts, 18 routes, `py_compile` sur le Python touché.

**Non vérifié ici** : l'écran sur un compte réel et l'appel réel à Google — c'est le contrôle bout à bout du ticket 11.

<details><summary>Journal de livraison (choix par défaut, écarts, reste à voir en vrai)</summary>

# Livré — ticket 05 : les Groupes d'éléments PMax

Branche `google-ads/05-les-groupes-d-elements-pmax`, commit `5556f92` (poussé), partie de
`origin/google-ads/construction` = `56f4067` (toujours à jour au moment du push).

## Construit
- Récolte : `fetchers/groupes_elements.py` (`FROM asset_group` × `segments.date` : id, nom, `asset_group.campaign`,
  impressions, clics, coût micros, conversions, valeur ; `lignes_de` pur ; campagne = ID tiré du nom de ressource,
  ligne sans campagne lisible non écrite ; absence → None, compteurs compris ; tranches 90 j, trous nommés).
  `source_data/google.py` `upsert_google_groupes_elements` (clé jour × asset_group_id, lots de 1 000).
  `_queries.fetch_google_asset_groups_latest_date` (ré-exportée par `state.py`). `sync.py` : étape après les
  conversions par action, reprise propre + 30 j de recouvrement, `depuis` respecté, mot de fin enrichi.
- Schéma : **section 3quinquies** `google_ads_asset_group_insights` (avant la 15), mesures nullables sans DEFAULT,
  unique (user_id, date_start, asset_group_id), index, trigger, RLS `gads_asset_group_*_own`, ajoutée à 15.1 et au
  CONTRÔLE ; contrôle A 21 → 22 (compté, pas mesuré). SQL exact : `notes/sql-05.sql`.
- Page : `lib/google/tableau.ts` — 6e paramètre `groupesElements` (`null` = non lu), niveau `groupe_elements`
  (aucun enfant), rattaché par ID ; les lignes d'annonces restent ignorées pour PMax ; un compteur NULL sur un groupe
  → la campagne ne montre aucun groupe et le dit (jamais un manque compté zéro) ; valeur/ROAS : le groupe prend le
  verdict « sans valeur » de SA campagne (la répartition par action n'existe que par campagne). Raisons PMax sans
  groupe : non lus / aucun lu sur la période / chiffres incomplets. CSV : colonne « Groupe d'éléments » + niveau.
  `donnees.ts` lit la table paginée (échec → `null`, la page ne lève pas). `tableau.tsx` : libellé « Groupe
  d'éléments » à côté du nom, sous-titre et note de bas, « Tout déplier » ne compte que les lignes à enfants.

## Harnais
- `python3.12 -I .scratch/google-ads/harnais/05-les-groupes-d-elements-pmax/test_recolte.py` → vert (seam, requête,
  tranches, écriture, reprise, étape sync).
- `sh .scratch/google-ads/harnais/05-les-groupes-d-elements-pmax/lancer.sh` → 17/17.
- 04 → 19/19 (indices CSV mis à jour, + colonne « Groupe d'éléments »), 03 → 20/20 + Python vert, 01 → 20/20,
  02 → 8/8 + Python vert, 06 → 14/14 + Python vert. tsc vert, build vert, 18 routes ; py_compile OK.

## Reste à vérifier en vrai (ordre)
1. **David joue la section 3quinquies du `000`** avant le worker (sinon PGRST205 à l'écriture). La page tient sans
   (PMax : « Les groupes d'éléments … n'ont pas pu être lus »). Migration non essayée (pas de Postgres local).
2. **`weekly-fetch.yml` à la main, `mode=mise_a_jour`, `force=true`** (ou cron 07:00 UTC du Jour de travail) :
   1re récolte = depuis le 1er janvier (`depart_recolte` sans repère) ; l'historique plus ancien attend le 11.
3. Appel réel non fait (pas de secrets locaux) : `FROM asset_group` + `segments.date` + ces 5 métriques n'a pas été
   appelé tel quel (la carte a compté 600 lignes, issue 10, requête non recopiée). Choix `asset_group.campaign`
   plutôt que `campaign.id` pour ne dépendre que d'un champ propre de la ressource.
4. Chrome : un PMax déplié, l'export.

## Écarts / choix
- `tableauDe` a désormais 6 paramètres positionnels (le 07 pourra les regrouper en objet).
- Ligne périmée (groupe passé à 0 dans le recouvrement) : reste en base, même limite que les autres tables (§7).
- Rien à reporter dans CONTEXT.md : « Groupe d'éléments » y est déjà défini (carte) et c'est le mot de l'écran.

</details>
