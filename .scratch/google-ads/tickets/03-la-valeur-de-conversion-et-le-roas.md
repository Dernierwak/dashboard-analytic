# 03: La valeur de conversion et le ROAS

**Status:** resolved

**Blocked by:** 02

**What to build:** la vue Conversion gagne la **valeur de conversion** et le
**ROAS**, déclarés par Google. Quand toutes les actions qui ont converti sur la
période et la campagne choisies n'ont qu'une valeur imposée à 0 ou à 1, le
client lit « — » avec la raison (« aucune valeur de conversion déclarée dans
Google Ads ») ; quand le compte mélange, il lit le total de Google avec une
« ⓘ » qui dit qu'une partie n'est qu'un comptage.

Spec : § Les conversions et leur valeur, § Les colonnes et tables nouvelles
(actions de conversion, conversions par action). Décision : ticket 13 de la
carte.

- [ ] Table des actions de conversion (ID, nom, catégorie, statut, `always_use_default_value`, valeur par défaut, devise), relue à chaque passage.
- [ ] Table des conversions par action × campagne × jour (`segments.conversion_action`, métriques de conversion seules — l'API refuse impressions et coût dans la même requête).
- [ ] Harnais récolte : réglages lus tels quels ; la somme par action égale `metrics.conversions` sur un exemple.
- [ ] Harnais page : toutes sans valeur → « — » sur valeur et ROAS ; mélange → `conversions_value` de Google, jamais recomposé, avec drapeau « ⓘ » ; la règle se recalcule au filtre campagne ; ROAS = valeur ÷ coût sur les totaux, coût nul → « — ».
- [ ] La limite « par événement sans montant → défaut 1, invisible dans les réglages » est écrite dans `docs/mesures-impossibles.md`.
- [ ] Aucune jointure GA4.
- [ ] `py_compile`, `tsc`, `build` verts, 18 routes. Visible **après un passage du worker** (lancement à la main `force`, ou cron du Jour de travail) — le dire.

## Answer

Construit sur `google-ads/03-la-valeur-de-conversion-et-le-roas`, fusionné dans `google-ads/construction` (`56f4067`), arrivé dans `main` par la PR #14 (`google-ads/comme-meta`). Harnais : `.scratch/google-ads/harnais/03-la-valeur-de-conversion-et-le-roas/`. À la fusion : tous les harnais présents relancés et verts, `tsc` et `build` verts, 18 routes, `py_compile` sur le Python touché.

**Non vérifié ici** : l'écran sur un compte réel et l'appel réel à Google — c'est le contrôle bout à bout du ticket 11.

<details><summary>Journal de livraison (choix par défaut, écarts, reste à voir en vrai)</summary>

# Livré — ticket 03 : la valeur de conversion et le ROAS

Branche `google-ads/03-la-valeur-de-conversion-et-le-roas`, `8c4dbb4` (poussé), à jour de
`origin/google-ads/construction` (06 et 04 fusionnés ; conflit `donnees.ts` réuni à la main).

## Construit
- Récolte : `fetchers/conversion_actions.py` (`actions_de`, réglages tels quels, absent → None, aucun
  filtre de statut) ; `fetchers/conversions_par_action.py` (`FROM campaign` + `segments.conversion_action`,
  conversions/valeur seules, `lignes_de`, tranches 90 j, trous nommés). Écritures `source_data/google.py`
  (`upsert_google_conversion_actions`, `upsert_google_conversions_par_action` par lots de 1 000).
  `sync.py` : deux étapes après les annonces, reprise propre (`_queries.fetch_google_conversions_par_action_latest_date`,
  ré-exportée par `state.py`), recouvrement 30 j ; mot de fin enrichi.
- Schéma : **section 3quater** (avant la 15, pour la boucle 15.1) — `google_ads_conversion_actions`
  (PK user_id+action), `google_ads_conversions_by_action` (unique jour×campagne×action, `numeric` sans échelle),
  RLS `*_own`, triggers `set_updated_at`, ajoutées à 15.1 et au CONTRÔLE ; contrôle A : 19 → 21 tables.
- Page : `lib/google/valeur.ts` (pur : `sansValeur`, `verdictValeur`, raisons) ; `lecture.ts` : métriques
  `valeur_conversion` (argent) et `roas` (format `ratio`, 2 déc.), `Totaux.valeur` (null dès qu'une ligne
  ne la porte pas), `MetriqueTendance.raison`/`avertissement`, `contenuPage(…, repartition?)` — règle par
  période (courante et d'avant) × campagne ; `donnees.ts` lit `conversions_value` + la répartition
  (échec de lecture → `undefined` → « — » « pas encore lu », la page ne lève pas) ;
  `tendance.tsx` : raison sous le chiffre, ⓘ rouge à côté. Tableau (04) : règle par campagne et Total,
  `LigneTableau.avertissements`, ⓘ dans la cellule, valeur null au niveau groupe/annonce avec raison,
  `DECIMALES`/`UNITE` + `ratio`.
- Une part de `metrics.conversions` non expliquée par la répartition (au-delà de 0,005 × lignes, arrondi
  `numeric(12,2)`) compte comme action « non lue » : jamais de conclusion sur ce qui n'est pas vu.

## Harnais
- `python3.12 -I .scratch/google-ads/harnais/03-la-valeur-de-conversion-et-le-roas/test_recolte.py` → vert (51 vérifs)
- `sh .scratch/google-ads/harnais/03-la-valeur-de-conversion-et-le-roas/lancer.sh` → 20/20
- 01 → 20/20 (attendu des métriques Conversion mis à jour), 02 → 8/8 + Python vert, 04 → 19/19 (idem), 06 → 14/14.
- tsc vert, build vert, 18 routes ; py_compile OK.

## Reste à vérifier en vrai (ordre)
1. **David joue la section 3quater du `000`** avant le passage du worker (sinon PGRST205/204 à l'écriture).
   La page, elle, tient sans (valeur « — », raison « pas encore lu »). Migration non essayée (pas de Postgres local).
2. **`weekly-fetch.yml` à la main, `mode=mise_a_jour`, `force=true`** (ou cron du Jour de travail) : remplit
   les deux tables sur 30 j ; l'historique au-delà attend la reprise du 11 (`mode=complete`).
3. Appel réel non fait (pas de secrets locaux) : `segments.conversion_action` **avec `FROM campaign`** n'a été
   essayé que sur `keyword_view`/`search_term_view` (issue 19) ; présence des champs `valueSettings` à 0/false
   en REST non vue (absents → None → action « non lue »).
4. Chrome : vue Conversion (« — » + raison, ⓘ), Tableau.

## Écarts / limites
- Ligne périmée : un (jour, campagne, action) passé à 0 dans le recouvrement n'est plus rendu par Google et
  reste en base (pas de DELETE sans validation, `CLAUDE.md` §7) — même limite que `google_ads_insights`.
- `sync.py` : docstring de tête (liste des fichiers) non mise à jour.
- `docs/` non recréé (consigne).

## À reporter dans mesures-impossibles
**Une action « par événement » qui reçoit des événements sans montant.** Une action de conversion réglée
« utiliser la valeur de chaque conversion » (`always_use_default_value = false`) dont les événements
arrivent sans valeur retombe sur sa valeur par défaut (souvent 1) : sa « valeur » est alors un comptage.
Ses réglages ne le montrent pas (relevé compte A, carte issue 13 : une action à ratio exactement 1,000),
donc Pulse ne peut pas la reconnaître et l'affiche comme une vraie valeur, sans « ⓘ ».

</details>


Limite « par événement » écrite dans `docs/mesures-impossibles.md` par les corrections de revue (`5413bba` sur `google-ads/construction`).
