# 02: Le type de campagne, en API v26

**Status:** resolved

**Blocked by:** 01

**What to build:** la récolte Google passe à l'API v26 et rapporte, pour chaque
campagne et chaque jour, son **Type de campagne** et les colonnes de conversion
qui manquent. Le client voit le repère de type (Search, PMax, Display, Vidéo,
Demand Gen, Autres types) à côté de chaque campagne du menu du Bandeau.

Spec : § Le Type de campagne, § Les colonnes et tables nouvelles
(`google_ads_insights`), § La récolte.

- [ ] Migration additive dans le `000`, rejouable : type de campagne (texte brut de `advertising_channel_type`), `conversions_value`, `all_conversions`, `view_through_conversions`, tous nullables.
- [ ] La récolte demande ces champs dans la même requête que les métriques existantes ; une colonne non lue reste `NULL`, jamais 0 ; un jour omis par Google n'est pas écrit à 0.
- [ ] Toute la récolte Google Ads tourne en v26 (v26 vérifiée au ticket 10 de la carte).
- [ ] Harnais récolte (réponse GAQL écrite à la main → lignes) : type recopié brut, colonne absente → `NULL`, micro converti une seule fois.
- [ ] La lecture traduit le type en six libellés ; « Autres types » regroupe le reste ; une campagne sans type lu n'est jamais rangée dans un type au hasard.
- [ ] Le menu de campagne du Bandeau porte le repère de type.
- [ ] `python3.12 -m py_compile` sur ce qui est touché ; `tsc` et `build` verts, 18 routes.
- [ ] Le ticket dit qu'il faut **un lancement à la main de `weekly-fetch.yml` avec `force`** (réécrire les 30 jours) pour voir les types, puis la reprise de l'historique au 11.

## Answer

Construit sur `google-ads/02-le-type-de-campagne-en-v26`, fusionné dans `google-ads/construction` (`323ec04`), arrivé dans `main` par la PR #14 (`google-ads/comme-meta`). Harnais : `.scratch/google-ads/harnais/02-le-type-de-campagne-en-v26/`. À la fusion : tous les harnais présents relancés et verts, `tsc` et `build` verts, 18 routes, `py_compile` sur le Python touché.

**Non vérifié ici** : l'écran sur un compte réel et l'appel réel à Google — c'est le contrôle bout à bout du ticket 11.

<details><summary>Journal de livraison (choix par défaut, écarts, reste à voir en vrai)</summary>

# Livré — ticket 02 : le type de campagne, en API v26

Branche `google-ads/02-le-type-de-campagne-en-v26`, commit `58cded7` (poussé), partie de
`origin/google-ads/construction` = `4988298` (merge ensuite : déjà à jour).

## Construit
- `_query.py` : `_API_VERSION = "v26"` (toute la récolte Ads). **Seam réutilisable** :
  `resultats_de(reponse) -> (results, err)` (lots `searchStream`, erreur tardive = tout annulé)
  et `mesure(v) -> float|None` (absent → None, `0`/`"0"` → 0.0 ; à utiliser à la place de
  `micros()` pour toute métrique nouvelle). Tickets 03/05/08/09/10 : écrire `lignes_de` à côté
  de leur `tranche`, sur ce patron.
- `campaigns.py` : `tranche` = HTTP + `lignes_de(reponse)` (pur). Requête unique + 4 champs ;
  rows portent `advertising_channel_type` (brut, None si absent), `conversions_value`,
  `all_conversions`, `view_through_conversions` (None si absents). `total_client` réutilise `resultats_de`.
- `source_data/google.py` `upsert_google_ads` : les 4 clés sur chaque ligne, None conservé.
- `000` : **section 25** (`ALTER TABLE google_ads_insights ADD COLUMN IF NOT EXISTS` ×4, `numeric`
  sans échelle, nullables, sans DEFAULT), en-tête, bloc CONTRÔLE (§25). Pas de liste 15.1 (table déjà dedans).
  Section 24 = numéro retiré (thème), d'où 25.
- `lib/google/lecture.ts` : `LigneGoogle.typeCampagne`, `TYPES_CAMPAGNE`, `libelleType`
  (UNSPECIFIED/vide → null ; UNKNOWN et le reste → « Autres types »), `Campagne.type`
  `{libelle, brut} | null` lu sur la ligne la plus récente qui porte un type.
- `lib/google/donnees.ts` lit `advertising_channel_type`. `components/google/bandeau.tsx` :
  `ReperType` à côté du nom dans le menu (titre « Type Google : X » sous Autres types).

## Harnais
- `python3.12 -I .scratch/google-ads/harnais/02-le-type-de-campagne-en-v26/test_recolte.py` → 36/36
- `sh .scratch/google-ads/harnais/02-le-type-de-campagne-en-v26/lancer.sh` → 8/8 ; harnais 01 → 20/20.
- tsc vert, build vert, 18 routes ; py_compile OK.

## Reste à vérifier en vrai (ordre impératif)
1. **David joue la section 25 du `000`** (SQL Editor) AVANT le déploiement : `donnees.ts` lit la
   colonne, sans elle la page `/google` lève ; et AVANT le worker (PGRST204 sinon). Migration non
   essayée sur base jetable (pas de Postgres local).
2. **Lancement à la main de `weekly-fetch.yml`, `mode=mise_a_jour`, `force=true`** pour réécrire les
   30 jours avec le type ; l'historique au-delà reste NULL (pas de repère) jusqu'à la reprise du 11.
3. Appel réel v26 non refait ici (pas de secrets locaux) — la carte l'a fait (issues 10, 19).
4. Chrome : repère au menu non vu.

## Écarts / choix
- `changes.py:117,177` (« vérifié sur /fields/v25 ») **non touchés** : commentaires datés, toujours
  vrais, et fichier du ticket 06 en parallèle. Le code journal passe à v26 via `BASE`.
- Repère seulement dans la liste du menu, pas dans le bouton fermé.

</details>
