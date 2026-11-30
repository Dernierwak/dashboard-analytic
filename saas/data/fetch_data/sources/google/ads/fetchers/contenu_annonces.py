"""`FROM ad_group_ad` puis `FROM asset` — ce que contient une annonce, tel que
Google l'a reçu → google_ads_ad_contents.

Spec google-ads, § « Les colonnes et tables nouvelles » (contenu des annonces)
et § « Panneau latéral » ; décision : ticket 12 de la carte. Le panneau montre
tout ce que l'annonce contient — titres, descriptions, épinglage, chemin
d'affichage, images, vidéo YouTube, adresses finales — et JAMAIS une annonce
recomposée : c'est Google qui assemble les combinaisons à la diffusion.

LA FORME DES CHAMPS VIENT DE LA DOC OFFICIELLE v26, PAS D'UN APPEL RÉEL (pas
de secrets en local au ticket 08 de la construction) :
  · https://developers.google.com/google-ads/api/reference/rpc/v26/Ad —
    `type`, `final_urls`, et le `ad_data` dont « exactly one value must be set » ;
  · …/v26/ResponsiveSearchAdInfo (`headlines`, `descriptions`, `path1`, `path2`),
    …/v26/AdTextAsset (`text`, `pinned_field`) ;
  · …/v26/ResponsiveDisplayAdInfo (`marketing_images`, `square_marketing_images`,
    `logo_images`, `square_logo_images`, `headlines`, `long_headline`,
    `descriptions`, `youtube_videos`, `business_name`, `call_to_action_text`) ;
  · …/v26/VideoAdInfo (`video`), …/v26/VideoResponsiveAdInfo (`headlines`,
    `long_headlines`, `descriptions`, `call_to_actions`, `videos`,
    `business_name` — un AdTextAsset, pas une chaîne) ;
  · …/v26/AdImageAsset, …/v26/AdVideoAsset : `asset` = le NOM DE RESSOURCE de
    l'asset, pas son contenu — d'où la seconde requête `FROM asset` ;
  · …/v26/ImageDimension (`url` : « A URL that returns the image with this
    height and width »), …/v26/YoutubeVideoAsset (`youtube_video_id`,
    `youtube_video_title`).
Le JSON REST est en lowerCamelCase (…/rest/design/json-mappings). Le premier
passage du worker confirme ; un champ que Google ne rend pas reste absent.
"""
from __future__ import annotations

from saas.data.fetch_data.sources.google.client import AccesGoogle
from saas.data.fetch_data.sources.google.ads.fetchers._query import BASE, entetes, resultats_de
from saas.data.fetch_data.shared import http_client as http
from saas.data.fetch_data.shared.date_ranges import Fenetre

# Pas de `segments.date` dans le SELECT : une ligne par annonce sur la fenêtre,
# pas une par jour. Le filtre `metrics.impressions > 0` sur la MÊME fenêtre que
# le détail par annonce (`ads.py`) : ce sont exactement les annonces que
# `google_ads_ad_insights` contient, donc celles que la Comparaison peut ouvrir
# — ni les milliers d'annonces retirées d'un vieux compte, ni une de moins.
_CHAMPS = """
      ad_group_ad.ad.id,
      ad_group_ad.ad.type,
      ad_group_ad.ad.final_urls,
      ad_group_ad.ad.responsive_search_ad.headlines,
      ad_group_ad.ad.responsive_search_ad.descriptions,
      ad_group_ad.ad.responsive_search_ad.path1,
      ad_group_ad.ad.responsive_search_ad.path2,
      ad_group_ad.ad.responsive_display_ad.marketing_images,
      ad_group_ad.ad.responsive_display_ad.square_marketing_images,
      ad_group_ad.ad.responsive_display_ad.logo_images,
      ad_group_ad.ad.responsive_display_ad.square_logo_images,
      ad_group_ad.ad.responsive_display_ad.headlines,
      ad_group_ad.ad.responsive_display_ad.long_headline,
      ad_group_ad.ad.responsive_display_ad.descriptions,
      ad_group_ad.ad.responsive_display_ad.youtube_videos,
      ad_group_ad.ad.responsive_display_ad.business_name,
      ad_group_ad.ad.responsive_display_ad.call_to_action_text,
      ad_group_ad.ad.video_ad.video.asset,
      ad_group_ad.ad.video_responsive_ad.headlines,
      ad_group_ad.ad.video_responsive_ad.long_headlines,
      ad_group_ad.ad.video_responsive_ad.descriptions,
      ad_group_ad.ad.video_responsive_ad.call_to_actions,
      ad_group_ad.ad.video_responsive_ad.videos,
      ad_group_ad.ad.video_responsive_ad.business_name,
      metrics.impressions"""

# Le montage lu, et l'ordre de ses champs : celui de la page de référence de
# chaque `*AdInfo`. Pour chaque champ : (clé JSON, champ stocké, nature) —
# `texte` = AdTextAsset, `asset` = AdImageAsset/AdVideoAsset ; une liste ou un
# seul objet (`long_headline`).
_MONTAGES = {
    "responsiveSearchAd": ("search", [
        ("headlines", "headline", "texte"),
        ("descriptions", "description", "texte"),
    ]),
    "responsiveDisplayAd": ("display", [
        ("marketingImages", "marketing_image", "asset"),
        ("squareMarketingImages", "square_marketing_image", "asset"),
        ("logoImages", "logo_image", "asset"),
        ("squareLogoImages", "square_logo_image", "asset"),
        ("headlines", "headline", "texte"),
        ("longHeadline", "long_headline", "texte"),
        ("descriptions", "description", "texte"),
        ("youtubeVideos", "youtube_video", "asset"),
    ]),
    "videoAd": ("video", [
        ("video", "youtube_video", "asset"),
    ]),
    "videoResponsiveAd": ("video_responsive", [
        ("headlines", "headline", "texte"),
        ("longHeadlines", "long_headline", "texte"),
        ("descriptions", "description", "texte"),
        ("callToActions", "call_to_action", "texte"),
        ("videos", "youtube_video", "asset"),
    ]),
}

# `UNSPECIFIED` est la valeur par défaut d'un enum proto3 : « non épinglé ».
_NON_EPINGLE = {None, "", "UNSPECIFIED", "UNKNOWN"}

# Une clause `IN (…)` de quelques centaines de noms de ressources tient
# largement sous la longueur de requête GAQL ; 200 = la taille des lots `.in()`
# que la page utilise déjà pour la même raison (longueur d'URL).
_LOT_ASSETS = 200


def _propre(x) -> str | None:
    return x.strip() if isinstance(x, str) and x.strip() else None


def _liste(v) -> list:
    if v is None:
        return []
    return v if isinstance(v, list) else [v]


def _elements(info: dict, champs) -> list[dict]:
    elements = []
    for cle, champ, nature in champs:
        # Le rang est celui que le panneau affiche : 1, 2, 3… dans l'ordre que
        # Google rend — le seul identifiant qu'un AdTextAsset ait.
        for rang, x in enumerate(_liste(info.get(cle)), start=1):
            x = x if isinstance(x, dict) else {}
            if nature == "texte":
                epingle = x.get("pinnedField")
                elements.append({"champ": champ, "rang": rang, "texte": _propre(x.get("text")),
                                 "epingle": None if epingle in _NON_EPINGLE else epingle, "asset": None})
            else:
                elements.append({"champ": champ, "rang": rang, "texte": None, "epingle": None,
                                 "asset": _propre(x.get("asset"))})
    return elements


def annonces_de(reponse) -> tuple[list[dict], str | None]:
    """Le seam « réponse Google → annonces », sans réseau (harnais :
    `.scratch/google-ads/harnais/08-lire-une-annonce/`).

    Un montage que la récolte ne sait pas lire s'écrit quand même, `montage`
    à None et le type brut gardé : le panneau dit qu'il existe au lieu de
    rester vide (user story 64). Rien n'est deviné : un champ absent reste
    None, une adresse absente laisse la liste vide.
    """
    resultats, err = resultats_de(reponse)
    if err:
        return [], err
    par_id: dict[str, dict] = {}
    for row in resultats:
        ad = (row.get("adGroupAd") or {}).get("ad") or {}
        ad_id = str(ad.get("id", "") or "")
        # Une même annonce peut vivre dans deux groupes : son contenu est celui
        # de l'annonce, une seule ligne.
        if not ad_id or ad_id in par_id:
            continue
        cle = next((k for k in _MONTAGES if isinstance(ad.get(k), dict)), None)
        info = ad[cle] if cle else {}
        nom_entreprise = info.get("businessName")
        if isinstance(nom_entreprise, dict):
            nom_entreprise = nom_entreprise.get("text")
        par_id[ad_id] = {
            "ad_id": ad_id,
            "ad_type": _propre(ad.get("type")),
            "montage": _MONTAGES[cle][0] if cle else None,
            "final_urls": list(dict.fromkeys(u for u in (_propre(x) for x in _liste(ad.get("finalUrls"))) if u)),
            "path1": _propre(info.get("path1")),
            "path2": _propre(info.get("path2")),
            "business_name": _propre(nom_entreprise),
            "call_to_action_text": _propre(info.get("callToActionText")),
            "elements": _elements(info, _MONTAGES[cle][1]) if cle else [],
        }
    return list(par_id.values()), None


def ressources_de(annonces: list[dict]) -> list[str]:
    """Les noms de ressource des assets à lire, sans doublon, dans l'ordre."""
    return list(dict.fromkeys(e["asset"] for a in annonces for e in a["elements"] if e.get("asset")))


def _entier(v) -> int | None:
    try:
        return int(v) if v not in (None, "") else None
    except (TypeError, ValueError):
        return None


def assets_de(reponse) -> tuple[dict[str, dict], str | None]:
    """Le seam « réponse Google → assets » : nom de ressource → image ou vidéo.

    L'URL de l'image est GARDÉE TELLE QUE GOOGLE LA REND : aucune copie dans
    Supabase Storage tant que David n'a pas tranché bucket public ou privé
    (ticket 08). Si elle cesse un jour de répondre, le panneau le dit.
    """
    resultats, err = resultats_de(reponse)
    if err:
        return {}, err
    sortie = {}
    for row in resultats:
        a = row.get("asset") or {}
        nom = a.get("resourceName")
        if not nom:
            continue
        taille = (a.get("imageAsset") or {}).get("fullSize") or {}
        video = a.get("youtubeVideoAsset") or {}
        sortie[nom] = {
            "image_url": _propre(taille.get("url")),
            "largeur": _entier(taille.get("widthPixels")),
            "hauteur": _entier(taille.get("heightPixels")),
            "youtube_video_id": _propre(video.get("youtubeVideoId")),
            "youtube_titre": _propre(video.get("youtubeVideoTitle")),
        }
    return sortie, None


_VIDE = {"image_url": None, "largeur": None, "hauteur": None, "youtube_video_id": None, "youtube_titre": None}


def completer(annonces: list[dict], assets: dict[str, dict]) -> list[dict]:
    """Chaque élément reçoit ce que Google a rendu de son asset ; un asset non
    rendu reste vide, et le panneau dit qu'il n'est pas disponible."""
    return [{**a, "elements": [{**e, **assets.get(e.get("asset") or "", _VIDE)} for e in a["elements"]]}
            for a in annonces]


def montages_inconnus(annonces: list[dict]) -> int:
    return sum(1 for a in annonces if a.get("montage") is None)


def _demander(acces: AccesGoogle, requete: str):
    url = f"{BASE}/customers/{acces.client}/googleAds:searchStream"
    return http.post(url, headers=entetes(acces.jeton, acces.login), json={"query": requete}, timeout=60).json()


def recuperer(acces: AccesGoogle, fenetre: Fenetre) -> tuple[list[dict], list[str]]:
    """Les annonces qui ont diffusé dans la fenêtre, complétées de leurs assets
    → (lignes, trous).

    Un lot d'assets refusé : les annonces qui en ont besoin NE S'ÉCRIVENT PAS,
    pour que leur ligne précédente — images comprises — reste en base au lieu
    d'être écrasée par une ligne sans image. Celles faites de textes seuls
    s'écrivent.
    """
    requete = (f"SELECT{_CHAMPS}\n    FROM ad_group_ad\n"
               f"    WHERE segments.date BETWEEN '{fenetre.debut.isoformat()}' AND '{fenetre.fin.isoformat()}'\n"
               f"      AND metrics.impressions > 0")
    try:
        annonces, err = annonces_de(_demander(acces, requete))
    except Exception as e:
        annonces, err = [], f"Erreur API: {e}"
    if err:
        return [], [f"annonces {fenetre.debut.isoformat()}→{fenetre.fin.isoformat()} : {err}"]

    ressources = ressources_de(annonces)
    assets: dict[str, dict] = {}
    refusees: set[str] = set()
    trous: list[str] = []
    for i in range(0, len(ressources), _LOT_ASSETS):
        lot = ressources[i:i + _LOT_ASSETS]
        noms = ", ".join(f"'{r}'" for r in lot)
        requete_assets = (
            "SELECT asset.resource_name, asset.type, asset.image_asset.full_size.url,"
            " asset.image_asset.full_size.width_pixels, asset.image_asset.full_size.height_pixels,"
            " asset.youtube_video_asset.youtube_video_id, asset.youtube_video_asset.youtube_video_title"
            f" FROM asset WHERE asset.resource_name IN ({noms})")
        try:
            lus, err_a = assets_de(_demander(acces, requete_assets))
        except Exception as e:
            lus, err_a = {}, f"Erreur API: {e}"
        if err_a:
            refusees.update(lot)
            trous.append(f"assets ({len(lot)}) : {err_a}")
        else:
            assets.update(lus)
    gardees = [a for a in annonces if not any(e.get("asset") in refusees for e in a["elements"])]
    return completer(gardees, assets), trous
