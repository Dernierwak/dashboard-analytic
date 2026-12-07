# 08: Lire une annonce

**Status:** resolved

**Blocked by:** 06, 07

**What to build:** « Lire » sur une annonce de la Comparaison ouvre le Panneau
latéral avec tout ce qu'elle contient, tel que Google l'a reçu : les titres
(jusqu'à 15) et descriptions (jusqu'à 4) d'une annonce Search, numérotés, avec
l'épinglage et le chemin d'affichage ; les images, titres et textes d'une
annonce Display ; la vidéo YouTube d'une annonce Vidéo, lisible dans le panneau.
Le lien « l'annonce envoie vers… » vient de ses adresses finales.

Spec : § Les colonnes et tables nouvelles (contenu des annonces), § Panneau
latéral (l'annonce). Décision : ticket 12 de la carte.

- [ ] **D'abord un appel réel** (lecture seule, aucun secret en sortie) pour fixer la forme des champs : `responsive_search_ad`, `responsive_display_ad`, `video_ad` / `video_responsive_ad`, `final_urls`, ressource `asset`. Ce qui en sort est noté dans le ticket.
- [ ] Table additive du contenu des annonces, éléments rangés avec leur rang ; harnais récolte sur les trois montages ; adresse absente → vide ; montage inconnu → signalé.
- [ ] Jamais une annonce recomposée ; aucun chiffre à côté d'un élément, une phrase dit pourquoi ; un montage inconnu le dit.
- [ ] Images lisibles dans six mois : vérifier si l'URL d'un asset Google expire ; si oui, téléversement dans Supabase Storage sur le patron Meta, **bucket public ou privé selon la réponse de David** (à obtenir avant cette partie).
- [ ] Annonce dans l'URL ; ouvrir une annonce retire le jour ; une annonce inconnue ne s'ouvre pas ; un groupe n'ouvre rien.
- [ ] `py_compile`, `tsc`, `build` verts, 18 routes. Visible après un passage du worker (`force`) — le dire ; vérifié dans Chrome sur une annonce Search.

## Answer

Construit sur `google-ads/08-lire-une-annonce` (`5676717`), fusionné dans `google-ads/construction` (`f0616d0`), puis corrections de revue (`5413bba`). Harnais : `.scratch/google-ads/harnais/08-lire-une-annonce/` (récolte Python verte, page 12/12). `tsc` et `build` verts, 18 routes.

**Livré sans la partie images stockées** : aucun téléversement Supabase Storage ; on garde l'adresse rendue par Google, et une phrase remplace l'image si elle ne répond plus. Reste à faire quand David aura tranché le bucket (public ou privé) — détail dans le journal ci-dessous.

**Non vérifié ici** : l'appel réel (forme des champs fixée par la doc v26), la migration 3octies, l'écran — contrôle du ticket 11.

<details><summary>Journal de livraison</summary>

# Livré — ticket 08 : lire une annonce

Branche `google-ads/08-lire-une-annonce`, `5676717` (poussé), part de `origin/google-ads/construction` = `9a601ed` (à jour au push).

## Construit
- Récolte : `fetchers/contenu_annonces.py` — `FROM ad_group_ad` (sans `segments.date`, `metrics.impressions > 0` sur la fenêtre = les annonces de `google_ads_ad_insights`) puis `FROM asset WHERE resource_name IN (…)` par lots de 200. Seams purs : `annonces_de`, `ressources_de`, `assets_de`, `completer`, `montages_inconnus`. Montages lus : RSA, Display responsive, Vidéo, Vidéo responsive ; tout autre → ligne écrite `montage = NULL`, type brut gardé. Lot d'assets refusé → les annonces qui en dépendent ne s'écrivent pas (l'ancienne ligne reste). `sync.py` : étape « contenu des annonces » après les groupes d'éléments, reprise = dernière `recolte_le` − 30 j (`_queries.fetch_google_ad_contents_latest_date`, ré-exportée par `state.py`) ; mot de fin : « N contenus d'annonces (k montage(s) que Pulse ne lit pas) » + trou nommé.
- Écriture `source_data/google.py` `upsert_google_contenu_annonces` ; schéma **section 3octies** `google_ads_ad_contents` (PK user_id+ad_id, `final_urls` et `elements` en jsonb réécrits en entier → aucun rang périmé, aucun DELETE), RLS `gads_ad_contents_*_own`, 15.1, CONTRÔLE ; contrôle A 24 → 25 (compté). SQL : `notes/sql-08.sql`.
- Page : `lib/google/annonce.ts` (pur : `annonceDe`, `annonceOuverteDe`) ; `donnees.ts` `lireAnnonce` (`absente`/`illisible`), 3e paramètre `{annonce}` ; `components/google/lecture-annonce.tsx` (serveur) + `image-annonce.tsx` (client, `onError` → « Google ne fournit plus cette image ») ; « Lire » dans `comparaison.tsx` sur les lignes `niveau === "annonce"` ; `page.tsx` : le jour l'emporte sur l'annonce. YouTube en `youtube-nocookie.com/embed/<id>`, id refusé s'il n'a pas 11 caractères `[A-Za-z0-9_-]`.

## Harnais
- `python3.12 -I .scratch/google-ads/harnais/08-lire-une-annonce/test_recolte.py` → vert. Harnais 05, 09, 10 : étape 08 neutralisée (2 lignes chacun), verts.
- `sh .scratch/google-ads/harnais/08-lire-une-annonce/lancer.sh` → 12/12 ; 01–07, 09, 10 verts. tsc, build verts, 18 routes ; py_compile OK.

## Reste à vérifier en vrai (ordre)
1. **David joue la section 3octies** avant le worker (sinon PGRST205 à l'écriture). La page tient sans : le panneau dit « n'a pas pu être lu ». Pas essayée sur base jetable (pas de Postgres local).
2. **Appel réel non fait** (pas de secrets locaux). La forme vient de la doc v26 (Ad, ResponsiveSearchAdInfo, AdTextAsset, ResponsiveDisplayAdInfo, VideoAdInfo, VideoResponsiveAdInfo, AdImageAsset/AdVideoAsset, Asset/ImageDimension/YoutubeVideoAsset, json-mappings). À confirmer au 1er passage : les champs répétés acceptés dans le SELECT avec `metrics.impressions`, le camelCase, `pinnedField`, `businessName` objet en vidéo responsive.
3. **Worker** : `weekly-fetch.yml` à la main `mode=mise_a_jour` + `force=true` (ou cron 07:00 UTC). 1er passage = annonces diffusées depuis le 1er janvier ; plus ancien → `mode=complete` + `depuis`.
4. **Chrome non fait** (pas de session) : « Lire » sur une annonce Search, panneau, vidéo, image.

## Images — ce qui reste une fois le bucket tranché
- Doc Google : `ImageDimension.url` = « A URL that returns the image with this height and width » (…/reference/rpc/v26/ImageDimension) ; **ni la doc des assets ni la référence ne disent si elle expire** (…/docs/assets/overview, …/working-with-assets lus). Non mesuré : relire une URL stockée dans quelques semaines.
- À faire ensuite : téléverser les images au passage (clé = `asset` resource name, stable), écrire l'URL Storage dans `elements[].image_url` ou une clé à côté, ajouter le bucket au 000 (public `ad-creatives` réutilisable, ou privé + signature à la lecture dans `lireAnnonce`), et `annonceDe` n'accepte plus que l'URL Storage (patron `depuisStorage` de Meta).

## Écarts / choix
- Pas d'aperçu dessiné (Meta en a un) : ce serait une annonce recomposée (spec, user story 62).
- Vidéo (`video_ad`) : la vidéo seule ; les titres des formats in-stream/in-feed ne sont pas lus (sous-champs non vérifiés).
- Titres/descriptions au pluriel même seuls ; « Titre long »/« Bouton » au singulier quand il n'y en a qu'un.
- Le libellé est « Lire » (Meta dit « Aperçu »), selon la spec.

</details>
