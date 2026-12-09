"""`change_event` — le journal des changements DÉCLARÉS par Google Ads → platform_changes."""
from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date, timedelta

from saas.data.fetch_data.sources.google.client import AccesGoogle
from saas.data.fetch_data.sources.google.ads.fetchers._query import BASE, entetes, micros
from saas.data.fetch_data.shared import http_client as http
from saas.data.fetch_data.shared.date_ranges import Fenetre

# ── Le journal des changements DÉCLARÉS (change_event) ────────────────────────
#
# Quatre contraintes de l'API, qui font rejeter la requête si on les oublie :
#   1. la fenêtre ne peut pas dépasser 30 JOURS — au-delà, l'information
#      n'existe plus, aucun rattrapage n'est possible ;
#   2. le filtre sur change_date_time est OBLIGATOIRE ;
#   3. LIMIT est OBLIGATOIRE, et plafonné à 10 000 ;
#   4. LA FENÊTRE DOIT ÊTRE FINIE — bornée des DEUX côtés. Un simple
#      `>= depuis` (sans borne haute) était pris pour « depuis X jusqu'à
#      maintenant » ; l'API le refuse purement et simplement :
#      `CHANGE_DATE_RANGE_INFINITE` — « missing filters … or filtering with
#      an infinite range ». Confirmé en conditions réelles le 24 août 2026 :
#      la requête a toujours échoué avec ce message, `change_event` n'a donc
#      jamais rendu une seule ligne, quelle que soit la version d'API — c'est
#      la seconde cause, indépendante de la première (v21 sunsettée), de
#      « aucune donnée de changements Google Ads ». La borne haute est
#      `demain` (pas `aujourd'hui`) pour couvrir tout aujourd'hui : une
#      comparaison sur une date seule vaut minuit de ce jour-là.
#
# Doc : https://developers.google.com/google-ads/api/docs/change-event

_CHANGE_FENETRE_MAX = 30

# Ce que Pulse GARDE du journal Google, par catégorie de `platform_changes` :
# exactement ce que `_traduire_google` sait nommer — tout le reste rend None et
# n'est pas écrit (ciblage par âge, audience ou emplacement ; contenu d'une
# annonce modifié ; réglages du compte). La « ⓘ » de la légende de la Tendance
# le reprend MOT POUR MOT (`saas/web/lib/google/changements.ts`, même nom) :
# un client qui ne voit pas de point doit savoir ce que le journal ne couvre
# pas. Le harnais 06 de `.scratch/google-ads/harnais/` compare les deux listes
# et vérifie que chaque catégorie émise ici y figure. Sans guillemet droit
# dans les phrases : le harnais TS les lit par une expression régulière.
CE_QUE_PULSE_GARDE = {
    "budget": "les budgets quotidiens",
    "enchere": "les enchères au clic, les stratégies d'enchères, les coûts par acquisition et retours publicitaires visés",
    "motcle": "les mots-clés ajoutés, supprimés, mis en pause ou réactivés, les mots-clés négatifs ajoutés ou retirés d'une campagne ou d'un groupe d'annonces, et les listes de négatifs créées, modifiées, supprimées, associées à une campagne ou retirées",
    "statut": "les mises en pause, réactivations et suppressions de campagnes et de groupes d'annonces",
    "creatif": "les annonces ajoutées ou retirées, et les éléments (titres, descriptions, images, vidéos, siteliens, accroches…) créés, modifiés, ajoutés ou retirés",
    "autre": "les campagnes créées",
}
# Contrainte 3. L'API ne dit pas qu'elle a coupé : une liste qui arrive à ce
# compte est réputée tronquée (les plus anciens manquent, l'ordre est DESC).
_CHANGE_LIMITE = 10_000


def _chf(v: float) -> str:
    """Un montant écrit à la française — « 1 234,50 ». Les phrases du fil sont
    lues telles quelles, elles ne repassent par aucun formateur."""
    return f"{v:,.2f}".replace(",", " ").replace(".", ",")


def _champs(brut) -> set[str]:
    """Les champs modifiés, normalisés pour être comparables.

    Le FieldMask du JSON REST arrive en lowerCamelCase (`cpcBidMicros`) alors
    que la doc GAQL parle en snake_case (`cpc_bid_micros`) — et selon les
    versions il arrive soit en chaîne « a,b », soit en objet {"paths": [...]}.
    On aplatit tout en minuscules sans séparateur : une seule forme à comparer.
    """
    if not brut:
        return set()
    if isinstance(brut, dict):
        parts = brut.get("paths") or []
    elif isinstance(brut, (list, tuple)):
        parts = list(brut)
    else:
        parts = str(brut).split(",")
    out = set()
    for p in parts:
        p = str(p).strip()
        if not p:
            continue
        plat = p.replace("_", "").lower()
        out.add(plat.replace(".", ""))
        # Le dernier segment aussi : selon les versions, le masque arrive nu
        # (« status ») ou préfixé (« campaign.status »). Sans ça, un simple
        # préfixe ferait rater tous les changements de statut, en silence.
        out.add(plat.rsplit(".", 1)[-1])
    return out


def _dernier_segment(resource_name) -> str | None:
    if not resource_name:
        return None
    return str(resource_name).rstrip("/").split("/")[-1] or None


def _ressource(bloc: dict, cle_camel: str, cle_snake: str) -> dict:
    """`old_resource` / `new_resource` est un oneof : un seul de ses champs est
    rempli, et son nom dépend du type de ressource touchée."""
    if not isinstance(bloc, dict):
        return {}
    return bloc.get(cle_camel) or bloc.get(cle_snake) or {}


_ETATS = {
    "PAUSED":  "a été mise en pause",
    "ENABLED": "a été réactivée",
    "REMOVED": "a été supprimée",
}
_ETATS_M = {   # même chose, accord au masculin
    "PAUSED":  "a été mis en pause",
    "ENABLED": "a été réactivé",
    "REMOVED": "a été supprimé",
}

_AJOUT = {"m": "a été ajouté", "f": "a été ajoutée"}
_CREE  = {"m": "a été créé",   "f": "a été créée"}
_MODIF = {"m": "a été modifié", "f": "a été modifiée"}
_SUPPR = {"m": "a été supprimé", "f": "a été supprimée"}

# `change_event.change_resource_type` pour un LIEN entre un asset déjà
# existant et une campagne, un groupe d'annonces ou le compte — par
# opposition à `ASSET`, qui décrit l'objet asset lui-même (son contenu
# créatif). Clé du oneof `old_resource`/`new_resource` : (camelCase, snake_case).
_CLES_ASSET_LIEN = {
    "CAMPAIGN_ASSET": ("campaignAsset", "campaign_asset"),
    "AD_GROUP_ASSET": ("adGroupAsset", "ad_group_asset"),
    "CUSTOMER_ASSET": ("customerAsset", "customer_asset"),
}

# Le type d'asset (`asset.type` sur l'objet lui-même, `field_type` sur son
# lien à une campagne/groupe d'annonces/compte — deux enums Google Ads
# distincts mais qui partagent le même vocabulaire) → (article + nom, genre).
# Vérifié le 24 août 2026 sur les pages de champs `/fields/v25/asset` et
# `/fields/v25/campaign_asset` : listes complètes des deux enums à cette date.
# Les valeurs absentes d'ici (types de flux dynamiques rares, aperçus internes…)
# retombent sur le générique « un asset » plutôt que d'être jetées en silence.
_TYPES_ASSET: dict[str, tuple[str, str]] = {
    "SITELINK":                      ("un sitelien",                        "m"),
    "CALLOUT":                       ("une accroche",                       "f"),
    "STRUCTURED_SNIPPET":            ("un extrait de site structuré",       "m"),
    "CALL":                          ("une extension d'appel",              "f"),
    "PRICE":                         ("une extension de prix",              "f"),
    "PROMOTION":                     ("une promotion",                      "f"),
    "LEAD_FORM":                     ("un formulaire pour prospects",       "m"),
    "MOBILE_APP":                    ("une extension d'application mobile", "f"),
    "HOTEL_CALLOUT":                 ("une accroche d'hôtel",               "f"),
    "HOTEL_PROPERTY":                ("un établissement hôtelier",          "m"),
    "CALL_TO_ACTION":                ("un appel à l'action",                "m"),
    "CALL_TO_ACTION_SELECTION":      ("un appel à l'action",                "m"),
    "BOOK_ON_GOOGLE":                ("une réservation via Google",         "f"),
    "BUSINESS_MESSAGE":              ("une messagerie professionnelle",     "f"),
    "APP_DEEP_LINK":                 ("un lien profond vers l'application", "m"),
    "IMAGE":                         ("une image",                          "f"),
    "AD_IMAGE":                      ("une image",                          "f"),
    "CLASSIC_DISPLAY_IMAGE":         ("une image display",                  "f"),
    "MARKETING_IMAGE":               ("une image marketing",                "f"),
    "SQUARE_MARKETING_IMAGE":        ("une image marketing carrée",         "f"),
    "PORTRAIT_MARKETING_IMAGE":      ("une image marketing portrait",       "f"),
    "TALL_PORTRAIT_MARKETING_IMAGE": ("une image marketing portrait",       "f"),
    "LANDSCAPE_LOGO":                ("un logo paysage",                    "m"),
    "LOGO":                          ("un logo",                            "m"),
    "BUSINESS_LOGO":                 ("un logo",                            "m"),
    "MEDIA_BUNDLE":                  ("un fichier HTML5",                   "m"),
    "VIDEO":                         ("une vidéo",                          "f"),
    "YOUTUBE_VIDEO":                 ("une vidéo YouTube",                  "f"),
    "YOUTUBE_VIDEO_LIST":            ("une liste de vidéos YouTube",        "f"),
    "RELATED_YOUTUBE_VIDEOS":        ("des vidéos YouTube associées",       "f"),
    "TEXT":                          ("un texte publicitaire",              "m"),
    "HEADLINE":                      ("un titre",                           "m"),
    "LONG_HEADLINE":                 ("un titre long",                      "m"),
    "DESCRIPTION":                   ("une description",                    "f"),
    "LONG_DESCRIPTION":              ("une description longue",             "f"),
    "MANDATORY_AD_TEXT":             ("un texte obligatoire",               "m"),
    "BUSINESS_NAME":                 ("le nom de l'entreprise",             "m"),
    "LANDING_PAGE_PREVIEW":          ("un aperçu de page de destination",   "m"),
    "DEMAND_GEN_CAROUSEL_CARD":      ("une carte de carrousel",             "f"),
    "LOCATION":                      ("une extension de lieu",              "f"),
    "PAGE_FEED":                     ("un flux de pages",                   "m"),
    "DYNAMIC_CUSTOM":                ("un flux personnalisé",               "m"),
    "DYNAMIC_EDUCATION":             ("un flux éducation",                  "m"),
    "DYNAMIC_FLIGHTS":               ("un flux vols",                       "m"),
    "DYNAMIC_HOTELS_AND_RENTALS":    ("un flux hôtels et locations",        "m"),
    "DYNAMIC_JOBS":                  ("un flux offres d'emploi",            "m"),
    "DYNAMIC_LOCAL":                 ("un flux local",                      "m"),
    "DYNAMIC_REAL_ESTATE":           ("un flux immobilier",                 "m"),
    "DYNAMIC_TRAVEL":                ("un flux voyage",                     "m"),
}

# `asset.type` manque parfois dans le payload de `change_event` (confirmé en
# conditions réelles le 24 août 2026 sur un extrait de site structuré créé :
# `type` absent, mais `structured_snippet_asset` rempli). Le sous-message
# rempli — un oneof — trahit le type tout aussi sûrement ; on s'en sert en
# repli. Vérifié le même jour sur `/fields/v25/asset` : liste des sous-champs
# `*_asset` de la ressource.
_ONEOF_ASSET_A_TYPE = {
    "textAsset": "TEXT", "text_asset": "TEXT",
    "sitelinkAsset": "SITELINK", "sitelink_asset": "SITELINK",
    "calloutAsset": "CALLOUT", "callout_asset": "CALLOUT",
    "structuredSnippetAsset": "STRUCTURED_SNIPPET", "structured_snippet_asset": "STRUCTURED_SNIPPET",
    "callAsset": "CALL", "call_asset": "CALL",
    "imageAsset": "IMAGE", "image_asset": "IMAGE",
    "priceAsset": "PRICE", "price_asset": "PRICE",
    "promotionAsset": "PROMOTION", "promotion_asset": "PROMOTION",
    "leadFormAsset": "LEAD_FORM", "lead_form_asset": "LEAD_FORM",
    "mobileAppAsset": "MOBILE_APP", "mobile_app_asset": "MOBILE_APP",
    "callToActionAsset": "CALL_TO_ACTION", "call_to_action_asset": "CALL_TO_ACTION",
    "bookOnGoogleAsset": "BOOK_ON_GOOGLE", "book_on_google_asset": "BOOK_ON_GOOGLE",
    "businessMessageAsset": "BUSINESS_MESSAGE", "business_message_asset": "BUSINESS_MESSAGE",
    "appDeepLinkAsset": "APP_DEEP_LINK", "app_deep_link_asset": "APP_DEEP_LINK",
    "hotelCalloutAsset": "HOTEL_CALLOUT", "hotel_callout_asset": "HOTEL_CALLOUT",
    "hotelPropertyAsset": "HOTEL_PROPERTY", "hotel_property_asset": "HOTEL_PROPERTY",
    "locationAsset": "LOCATION", "location_asset": "LOCATION",
    "pageFeedAsset": "PAGE_FEED", "page_feed_asset": "PAGE_FEED",
    "youtubeVideoAsset": "YOUTUBE_VIDEO", "youtube_video_asset": "YOUTUBE_VIDEO",
    "youtubeVideoListAsset": "YOUTUBE_VIDEO_LIST", "youtube_video_list_asset": "YOUTUBE_VIDEO_LIST",
    "demandGenCarouselCardAsset": "DEMAND_GEN_CAROUSEL_CARD",
    "demand_gen_carousel_card_asset": "DEMAND_GEN_CAROUSEL_CARD",
    "dynamicCustomAsset": "DYNAMIC_CUSTOM", "dynamic_custom_asset": "DYNAMIC_CUSTOM",
    "dynamicEducationAsset": "DYNAMIC_EDUCATION", "dynamic_education_asset": "DYNAMIC_EDUCATION",
    "dynamicFlightsAsset": "DYNAMIC_FLIGHTS", "dynamic_flights_asset": "DYNAMIC_FLIGHTS",
    "dynamicHotelsAndRentalsAsset": "DYNAMIC_HOTELS_AND_RENTALS",
    "dynamic_hotels_and_rentals_asset": "DYNAMIC_HOTELS_AND_RENTALS",
    "dynamicJobsAsset": "DYNAMIC_JOBS", "dynamic_jobs_asset": "DYNAMIC_JOBS",
    "dynamicLocalAsset": "DYNAMIC_LOCAL", "dynamic_local_asset": "DYNAMIC_LOCAL",
    "dynamicRealEstateAsset": "DYNAMIC_REAL_ESTATE", "dynamic_real_estate_asset": "DYNAMIC_REAL_ESTATE",
    "dynamicTravelAsset": "DYNAMIC_TRAVEL", "dynamic_travel_asset": "DYNAMIC_TRAVEL",
    "marketingImageAsset": "MARKETING_IMAGE", "marketing_image_asset": "MARKETING_IMAGE",
    "squareMarketingImageAsset": "SQUARE_MARKETING_IMAGE",
    "square_marketing_image_asset": "SQUARE_MARKETING_IMAGE",
    "portraitMarketingImageAsset": "PORTRAIT_MARKETING_IMAGE",
    "portrait_marketing_image_asset": "PORTRAIT_MARKETING_IMAGE",
}


def _type_asset_objet(bloc: dict) -> str:
    """Le type d'un asset (SITELINK, CALLOUT…), avec repli sur le sous-message
    rempli quand `asset.type` manque — voir `_ONEOF_ASSET_A_TYPE`."""
    if not isinstance(bloc, dict):
        return ""
    t = str(bloc.get("type") or "").upper()
    if t:
        return t
    for cle, valeur in _ONEOF_ASSET_A_TYPE.items():
        if bloc.get(cle):
            return valeur
    return ""


# Les critères qui ne sont PAS des mots-clés. Quand l'un de ces champs est
# présent, on sait qu'on n'a pas affaire à un mot-clé et on se tait plutôt que
# d'écrire « un mot-clé a été mis en pause » à propos d'une tranche d'âge.
_CRITERES_NON_MOTCLE = (
    "ageRange", "age_range", "gender", "userList", "user_list", "placement",
    "topic", "listingGroup", "listing_group", "webpage", "incomeRange",
    "income_range", "parentalStatus", "parental_status", "device",
    "youtubeVideo", "youtube_video", "youtubeChannel", "youtube_channel",
    "mobileApplication", "mobile_application", "location", "audience",
)


def _critere(bloc: dict) -> dict:
    """Le critère porté par `old_resource` / `new_resource`, qu'il soit posé sur
    un groupe d'annonces ou sur une campagne : les deux ont la même forme
    (`keyword`, `negative`, `status`…)."""
    return (_ressource(bloc, "adGroupCriterion", "ad_group_criterion")
            or _ressource(bloc, "campaignCriterion", "campaign_criterion"))


def _nom_ressource(ev: dict, *blocs: dict) -> str | None:
    """Le nom de ressource qui a changé.

    `change_event.change_resource_name` le donne directement ; on retombe sur
    celui porté par l'ancienne/nouvelle valeur quand il manque.
    """
    rn = ev.get("changeResourceName") or ev.get("change_resource_name")
    if rn:
        return str(rn)
    for b in blocs:
        crit = _critere(b)
        rn = crit.get("resourceName") or crit.get("resource_name")
        if rn:
            return str(rn)
    return None


def _est_non_motcle(bloc: dict) -> bool:
    return any(k in _critere(bloc) for k in _CRITERES_NON_MOTCLE)


def _mot_cle(bloc: dict) -> str | None:
    kw = _critere(bloc).get("keyword") or {}
    return (kw.get("text") or "").strip() or None


def _correspondance(bloc: dict) -> str | None:
    kw = _critere(bloc).get("keyword") or {}
    return str(kw.get("matchType") or kw.get("match_type") or "").upper() or None


def _est_negatif(bloc: dict) -> bool:
    # Le JSON REST écrit `negative` en vrai booléen, et l'écrit aussi quand il
    # est faux (relevé en conditions réelles le 2026-12-08, v26).
    return str(_critere(bloc).get("negative")).lower() == "true"


# Les mots de l'interface Google Ads en français, les mêmes que la page
# (`CORRESPONDANCES` dans `saas/web/lib/google/termes.ts`). Une valeur
# inconnue s'écrit brute, jamais devinée.
_CORRESPONDANCES = {"EXACT": "Mot clé exact", "PHRASE": "Expression exacte", "BROAD": "Requête large"}

# Le geste fait sur un mot-clé, selon l'opération ou le nouveau statut.
_GESTES_STATUT = {"PAUSED": "pause", "ENABLED": "reactivation", "REMOVED": "suppression"}
_PHRASES_GESTE = {"ajout": "a été ajouté", "suppression": "a été supprimé",
                  "pause": "a été mis en pause", "reactivation": "a été réactivé"}
_VERBES_NEGATIF = {"ajout": "ajouté", "suppression": "retiré",
                   "pause": "mis en pause", "reactivation": "réactivé"}


@dataclass(frozen=True)
class Resolus:
    """Ce que `change_event` ne porte pas, lu à part avant la rédaction.

    `change_event` ne renvoie que les valeurs MODIFIÉES : un changement de
    statut arrive sans le texte du mot-clé, et une partie des créations sans
    son type de correspondance (relevé en conditions réelles le 2026-12-08,
    v26). `textes` et `correspondances` sont rangés par nom de ressource du
    critère ; `groupes` donne le nom d'un groupe d'annonces par son nom de
    ressource, que l'événement ne porte jamais.
    """
    textes: dict[str, str] = field(default_factory=dict)
    correspondances: dict[str, str] = field(default_factory=dict)
    groupes: dict[str, str] = field(default_factory=dict)


def _geste_motcle(ev: dict, resolus: Resolus | None = None) -> dict | None:
    """Ce qui est arrivé à un mot-clé, positif ou négatif — ou None.

    `{"geste", "negatif", "niveau", "texte", "correspondance"}` : `geste` vaut
    ajout, suppression, pause ou reactivation ; `niveau` vaut campagne ou
    groupe ; `texte` et `correspondance` valent None quand Google ne les donne
    pas, jamais une valeur devinée. Écrit tel quel dans `extra_data.motcle` :
    l'avant / après (ticket 12) lit ce qui a changé ici, pas dans la phrase.
    """
    typ = str(ev.get("changeResourceType") or ev.get("change_resource_type") or "").upper()
    if typ not in ("AD_GROUP_CRITERION", "CAMPAIGN_CRITERION"):
        return None
    old = ev.get("oldResource") or ev.get("old_resource") or {}
    new = ev.get("newResource") or ev.get("new_resource") or {}
    # Un critère qui se DÉCLARE autre chose (tranche d'âge, audience,
    # emplacement…) n'est pas un mot-clé : on se tait, plutôt que d'écrire
    # « un mot-clé a été mis en pause » à propos d'un ciblage par âge.
    if _est_non_motcle(new) or _est_non_motcle(old):
        return None
    r = resolus or Resolus()
    rn = _nom_ressource(ev, new, old) or ""
    texte = _mot_cle(new) or _mot_cle(old) or r.textes.get(rn)
    negatif = _est_negatif(new) or _est_negatif(old)
    # Sur une campagne, un critère sans `keyword` est un ciblage (lieu,
    # langue…) que `change_event` décrit par son seul identifiant ; et les
    # seuls mots-clés qu'on y pose sont des négatifs (relevé le 2026-12-08 :
    # chaque critère de campagne porteur d'un `keyword` était négatif).
    if typ == "CAMPAIGN_CRITERION" and not (negatif and texte):
        return None
    op = str(ev.get("resourceChangeOperation") or ev.get("resource_change_operation") or "").upper()
    if op == "CREATE":
        geste = "ajout"
    elif op == "REMOVE":
        geste = "suppression"
    elif "status" in _champs(ev.get("changedFields") or ev.get("changed_fields")):
        geste = _GESTES_STATUT.get(str(_critere(new).get("status") or "").upper())
    else:
        geste = None
    if not geste:
        return None
    return {
        "geste": geste,
        "negatif": negatif,
        "niveau": "campagne" if typ == "CAMPAIGN_CRITERION" else "groupe",
        "texte": texte,
        "correspondance": _correspondance(new) or _correspondance(old) or r.correspondances.get(rn),
    }


def _phrase_motcle(geste: dict, nom_campagne: str | None) -> str:
    """La phrase d'un mot-clé positif. Sans texte, on écrit la phrase SANS
    lui : jeter la ligne ferait disparaître toute la catégorie « mot-clé »
    sans le moindre signe. Une phrase un peu vague vaut mieux."""
    mot = geste["texte"]
    sujet = f'le mot-clé "{mot}"' if mot else "un mot-clé"
    verbe = _PHRASES_GESTE[geste["geste"]]
    if mot or not nom_campagne:
        return f"{sujet} {verbe}"
    if geste["geste"] == "ajout":
        return f'{sujet} {verbe} à la campagne "{nom_campagne}"'
    if geste["geste"] == "suppression":
        return f'{sujet} {verbe} de la campagne "{nom_campagne}"'
    return f'{sujet} de la campagne "{nom_campagne}" {verbe}'


def _phrase_negatif(geste: dict, nom_campagne: str | None, nom_groupe: str | None) -> str:
    """« négatif ajouté à la campagne "C" : "x" (Requête large) » — le geste
    d'abord, puis le niveau, puis le texte et son type de correspondance."""
    ajout = geste["geste"] == "ajout"
    if geste["niveau"] == "campagne":
        if nom_campagne:
            lieu = f'{"à" if ajout else "de"} la campagne "{nom_campagne}"'
        else:
            lieu = "au niveau de la campagne"
    else:
        if nom_groupe:
            lieu = f'{"au" if ajout else "du"} groupe d\'annonces "{nom_groupe}"'
        else:
            lieu = "à un groupe d'annonces" if ajout else "d'un groupe d'annonces"
        if nom_campagne:
            lieu += f' de la campagne "{nom_campagne}"'
    quoi = ""
    if geste["texte"]:
        quoi = f' : "{geste["texte"]}"'
        if geste["correspondance"]:
            quoi += f" ({_CORRESPONDANCES.get(geste['correspondance'], geste['correspondance'])})"
    return f"négatif {_VERBES_NEGATIF[geste['geste']]} {lieu}{quoi}"


def _texte_asset(bloc: dict) -> str | None:
    """Le texte visible d'un asset, quand son type en porte un.

    `asset` est un oneof côté API : un seul sous-message est rempli selon le
    type (`text_asset`, `sitelink_asset`, `callout_asset`…). Sans texte
    exploitable (une image, une vidéo…), on retombe sur `asset.name` — le nom
    donné à l'asset dans la bibliothèque, quand il existe.
    """
    if not isinstance(bloc, dict):
        return None
    txt = (bloc.get("textAsset") or bloc.get("text_asset") or {}).get("text")
    if txt:
        return str(txt).strip() or None
    sl = bloc.get("sitelinkAsset") or bloc.get("sitelink_asset") or {}
    lien = sl.get("linkText") or sl.get("link_text")
    if lien:
        return str(lien).strip() or None
    ca = bloc.get("calloutAsset") or bloc.get("callout_asset") or {}
    accroche = ca.get("calloutText") or ca.get("callout_text")
    if accroche:
        return str(accroche).strip() or None
    ss = bloc.get("structuredSnippetAsset") or bloc.get("structured_snippet_asset") or {}
    entete = ss.get("header")
    valeurs = ss.get("values") or []
    if entete and valeurs:
        return f"{entete} : " + ", ".join(str(v) for v in valeurs)
    if entete:
        return str(entete).strip() or None
    call = bloc.get("callAsset") or bloc.get("call_asset") or {}
    tel = call.get("phoneNumber") or call.get("phone_number")
    if tel:
        return str(tel).strip() or None
    nom = bloc.get("name")
    if nom:
        return str(nom).strip() or None
    return None


def _type_champ_asset(rn: str | None, bloc_new: dict, bloc_old: dict) -> str:
    """Le type de champ d'un lien asset — SITELINK, CALLOUT, AD_IMAGE…

    `campaign_asset` / `ad_group_asset` / `customer_asset` ne renvoie quasiment
    jamais `field_type` dans `old_resource`/`new_resource` — confirmé en
    conditions réelles le 24 août 2026 : sur un compte de test, la quasi-
    totalité des `CAMPAIGN_ASSET`/`AD_GROUP_ASSET` en CREATE arrivent réduits à
    `{"status": "ENABLED"}`, sans `field_type`. Il est cependant TOUJOURS
    encodé dans le nom de ressource lui-même :
    `customers/X/campaignAssets/{campaign_id}~{asset_id}~{FIELD_TYPE}` — le
    dernier segment après le dernier `~`. On le lit là en priorité.
    """
    ft = str(bloc_new.get("fieldType") or bloc_new.get("field_type")
             or bloc_old.get("fieldType") or bloc_old.get("field_type") or "").upper()
    if ft:
        return ft
    if rn:
        return str(rn).rstrip("/").split("~")[-1].upper()
    return ""


def _traduire_google(
    ev: dict,
    nom_campagne: str | None,
    resolus: Resolus | None = None,
) -> tuple[str, str] | None:
    """(categorie, resume) — ou None quand on ne sait pas nommer le fait.

    La règle vaut plus que la couverture : on n'écrit RIEN qu'on ne sache dire
    en français. Un fil rempli de « AD_GROUP_AD updated » chasse les lignes
    utiles et fait perdre confiance dans celles qui restent.

    Exception assumée pour les types ASSET / CAMPAIGN_ASSET / AD_GROUP_ASSET /
    CUSTOMER_ASSET (Performance Max, sitelinks, accroches…) : quand le type
    précis d'asset ou son texte manque, on écrit quand même une phrase
    générique (« un asset a été modifié… ») plutôt que de jeter la ligne — ces
    changements étaient auparavant TOUS silencieusement perdus, et une phrase
    peu précise vaut mieux qu'une catégorie entière invisible.

    `resolus` : ce que l'événement ne porte pas (texte et type de
    correspondance d'un mot-clé, nom d'un groupe d'annonces), lu par des
    requêtes séparées — voir `Resolus`.
    """
    typ = str(ev.get("changeResourceType") or ev.get("change_resource_type") or "").upper()
    op = str(ev.get("resourceChangeOperation") or ev.get("resource_change_operation") or "").upper()
    champs = _champs(ev.get("changedFields") or ev.get("changed_fields"))
    old = ev.get("oldResource") or ev.get("old_resource") or {}
    new = ev.get("newResource") or ev.get("new_resource") or {}
    de_la_campagne = f' de la campagne "{nom_campagne}"' if nom_campagne else ""
    rn = _nom_ressource(ev, new, old)

    def _texte_motcle() -> str | None:
        return _mot_cle(new) or _mot_cle(old) or (resolus or Resolus()).textes.get(rn or "")

    # ── L'enchère, quel que soit le niveau où elle a bougé ────────────────────
    if any(c.startswith("biddingstrategy") for c in champs):
        return ("enchere", f"la stratégie d'enchères{de_la_campagne} a été changée")
    if "cpcbidmicros" in champs:
        a = micros(_ressource(old, "adGroupCriterion", "ad_group_criterion").get("cpcBidMicros"))
        b = micros(_ressource(new, "adGroupCriterion", "ad_group_criterion").get("cpcBidMicros"))
        mot = _texte_motcle()
        quoi = f'l\'enchère au clic du mot-clé "{mot}"' if mot else f"l'enchère au clic{de_la_campagne}"
        if a is not None and b is not None:
            return ("enchere", f"{quoi} est passée de {_chf(a)} à {_chf(b)} CHF")
        return ("enchere", f"{quoi} a été changée")
    if "targetcpa" in champs or "targetcpamicros" in champs:
        a = micros((_ressource(old, "campaign", "campaign").get("targetCpa") or {}).get("targetCpaMicros"))
        b = micros((_ressource(new, "campaign", "campaign").get("targetCpa") or {}).get("targetCpaMicros"))
        if a is not None and b is not None:
            return ("enchere", f"le coût par acquisition visé{de_la_campagne} est passé de {_chf(a)} à {_chf(b)} CHF")
        return ("enchere", f"le coût par acquisition visé{de_la_campagne} a été changé")
    if "targetroas" in champs:
        a = (_ressource(old, "campaign", "campaign").get("targetRoas") or {}).get("targetRoas")
        b = (_ressource(new, "campaign", "campaign").get("targetRoas") or {}).get("targetRoas")
        try:
            if a is not None and b is not None:
                return ("enchere", f"le retour publicitaire visé{de_la_campagne} est passé de "
                                   f"{_chf(float(a))} à {_chf(float(b))}")
        except (TypeError, ValueError):
            pass
        return ("enchere", f"le retour publicitaire visé{de_la_campagne} a été changé")

    # ── Le budget ────────────────────────────────────────────────────────────
    if typ == "CAMPAIGN_BUDGET":
        a = micros(_ressource(old, "campaignBudget", "campaign_budget").get("amountMicros"))
        b = micros(_ressource(new, "campaignBudget", "campaign_budget").get("amountMicros"))
        sujet = f"le budget quotidien{de_la_campagne}" if de_la_campagne else "le budget quotidien"
        if a is not None and b is not None and a != b:
            return ("budget", f"{sujet} est passé de {_chf(a)} à {_chf(b)} CHF")
        if b is not None:
            return ("budget", f"{sujet} a été réglé à {_chf(b)} CHF")
        return ("budget", f"{sujet} a été modifié")

    # ── Le mot-clé, positif ou négatif ───────────────────────────────────────
    if typ in ("AD_GROUP_CRITERION", "CAMPAIGN_CRITERION"):
        geste = _geste_motcle(ev, resolus)
        if not geste:
            return None
        if geste["negatif"]:
            groupe = (resolus or Resolus()).groupes.get(str(ev.get("adGroup") or ev.get("ad_group") or ""))
            return ("motcle", _phrase_negatif(geste, nom_campagne, groupe))
        return ("motcle", _phrase_motcle(geste, nom_campagne))

    # ── Le statut d'une campagne ou d'un groupe d'annonces ────────────────────
    if typ == "CAMPAIGN" and "status" in champs:
        etat = str(_ressource(new, "campaign", "campaign").get("status") or "").upper()
        nom = nom_campagne or (_ressource(new, "campaign", "campaign").get("name")
                               or _ressource(old, "campaign", "campaign").get("name"))
        if etat in _ETATS and nom:
            return ("statut", f'la campagne "{nom}" {_ETATS[etat]}')
        return None
    if typ == "AD_GROUP" and "status" in champs:
        etat = str(_ressource(new, "adGroup", "ad_group").get("status") or "").upper()
        nom = (_ressource(new, "adGroup", "ad_group").get("name")
               or _ressource(old, "adGroup", "ad_group").get("name"))
        if etat not in _ETATS_M:
            return None
        if nom:
            return ("statut", f'le groupe d\'annonces "{nom}" {_ETATS_M[etat]}')
        if nom_campagne:
            return ("statut", f"un groupe d'annonces{de_la_campagne} {_ETATS_M[etat]}")
        return None

    # ── L'asset (Performance Max, sitelinks, accroches…) ──────────────────────
    # `ASSET` décrit l'objet asset lui-même — son contenu créatif (texte,
    # sitelien, accroche…). `CAMPAIGN_ASSET` / `AD_GROUP_ASSET` / `CUSTOMER_ASSET`
    # décrivent le LIEN entre un asset déjà existant et une campagne, un
    # groupe d'annonces ou le compte entier (ajout, retrait, pause). Un même
    # geste dans l'interface (« ajouter ce sitelien à cette campagne ») produit
    # souvent DEUX `change_event` distincts — l'un pour l'objet, l'autre pour
    # le lien — traduits ici séparément, comme le reste de la fonction.
    if typ == "ASSET":
        atype = (_type_asset_objet(_ressource(new, "asset", "asset"))
                 or _type_asset_objet(_ressource(old, "asset", "asset")))
        label, genre = _TYPES_ASSET.get(atype, ("un asset", "m"))
        texte = _texte_asset(_ressource(new, "asset", "asset")) or _texte_asset(_ressource(old, "asset", "asset"))
        sujet = f'{label} "{texte}"' if texte else label
        if op == "CREATE":
            return ("creatif", f"{sujet} {_CREE[genre]}")
        if op == "REMOVE":
            return ("creatif", f"{sujet} {_SUPPR[genre]}")
        return ("creatif", f"{sujet} {_MODIF[genre]}")

    if typ in _CLES_ASSET_LIEN:
        camel, snake = _CLES_ASSET_LIEN[typ]
        bloc_new = _ressource(new, camel, snake)
        bloc_old = _ressource(old, camel, snake)
        ft = _type_champ_asset(rn, bloc_new, bloc_old)
        label, genre = _TYPES_ASSET.get(ft, ("un asset", "m"))
        # Un CUSTOMER_ASSET est un lien au compte entier — aucune campagne ne
        # le porte, donc pas de `de_la_campagne` à lui accoler.
        suffixe = " au niveau du compte" if typ == "CUSTOMER_ASSET" else de_la_campagne
        sujet = f"{label}{suffixe}"
        if op == "CREATE":
            return ("creatif", f"{sujet} {_AJOUT[genre]}")
        if op == "REMOVE":
            return ("creatif", f"{sujet} {_SUPPR[genre]}")
        if "status" in champs:
            etat = str(bloc_new.get("status") or "").upper()
            etats = _ETATS if genre == "f" else _ETATS_M
            if etat in etats:
                return ("creatif", f"{sujet} {etats[etat]}")
        return None

    # ── Le reste : uniquement ce qu'on sait nommer ───────────────────────────
    if typ == "CAMPAIGN" and op == "CREATE":
        nom = nom_campagne or _ressource(new, "campaign", "campaign").get("name")
        return ("autre", f'la campagne "{nom}" a été créée') if nom else None
    if typ == "AD_GROUP_AD" and nom_campagne:
        if op == "CREATE":
            return ("creatif", f'une nouvelle annonce a été ajoutée à la campagne "{nom_campagne}"')
        if op == "REMOVE":
            return ("creatif", f'une annonce a été retirée de la campagne "{nom_campagne}"')
    return None


def _cle_changement(canal: str, quand: str, *parts) -> str:
    """Hachage stable de (canal, horodatage, ressource, champ).

    Stable veut dire : recalculable à l'identique à chaque récolte, pour qu'un
    second passage sur la même semaine ne duplique rien. Le nom de la ressource
    entre dans le hachage — sans lui, deux mots-clés modifiés dans la même
    seconde s'écraseraient l'un l'autre.

    La PHRASE, elle, n'y entre jamais : elle peut changer d'une récolte à
    l'autre (un texte de mot-clé résolu la fois suivante, une reformulation) et
    la ligne serait alors réinsérée en double au lieu d'être mise à jour.
    """
    import hashlib
    brut = "|".join([canal, str(quand)] + [str(p or "") for p in parts])
    return hashlib.sha1(brut.encode("utf-8")).hexdigest()[:24]


def _rechercher(acces: AccesGoogle, query: str) -> tuple[list[dict], str | None]:
    """(lignes, erreur|None) d'une requête GAQL — une erreur se rend, elle ne
    lève pas."""
    url = f"{BASE}/customers/{acces.client}/googleAds:searchStream"
    try:
        r = http.post(url, headers=entetes(acces.jeton, acces.login), json={"query": query}, timeout=60)
        data = r.json()
    except Exception as e:
        return [], f"Erreur API: {e}"
    if isinstance(data, dict) and "error" in data:
        return [], data["error"].get("message", str(data["error"]))
    lignes: list[dict] = []
    for batch in (data if isinstance(data, list) else [data]):
        if not isinstance(batch, dict):
            continue
        if "error" in batch:
            return [], batch["error"].get("message", str(batch["error"]))
        lignes.extend(batch.get("results", []))
    return lignes, None


def _par_lots(acces: AccesGoogle, noms: list[str], gabarit: str) -> list[dict]:
    """Les lignes de `gabarit.format(liste=…)` pour ces noms de ressource — au
    mieux, jamais bloquant : un lot refusé n'efface que ses propres lignes.

    Par paquets de 400 : une clause IN de plusieurs milliers d'entrées fait
    rejeter la requête, et on perdrait alors TOUT d'un coup."""
    uniques = [n for n in dict.fromkeys(noms) if n]
    lignes: list[dict] = []
    for i in range(0, len(uniques), 400):
        liste = ", ".join("'" + n.replace("'", "") + "'" for n in uniques[i:i + 400])
        lot, _ = _rechercher(acces, gabarit.format(liste=liste))
        lignes.extend(lot)
    return lignes


def _resoudre(acces: AccesGoogle, criteres: list[str], groupes: list[str]) -> Resolus:
    """Le texte et le type de correspondance des critères, le nom des groupes
    d'annonces.

    Les critères SUPPRIMÉS ne reviennent pas de cette requête, et c'est
    attendu : ils n'existent plus. Mais leur `old_resource` porte le texte et
    le type (relevé le 2026-12-08), et le groupe d'annonces, lui, existe
    encore le plus souvent.
    """
    textes: dict[str, str] = {}
    correspondances: dict[str, str] = {}
    for row in _par_lots(acces, criteres, """
            SELECT ad_group_criterion.resource_name, ad_group_criterion.keyword.text,
                   ad_group_criterion.keyword.match_type
            FROM ad_group_criterion
            WHERE ad_group_criterion.resource_name IN ({liste})"""):
        crit = row.get("adGroupCriterion", row.get("ad_group_criterion", {})) or {}
        rn = crit.get("resourceName") or crit.get("resource_name")
        kw = crit.get("keyword") or {}
        if not rn:
            continue
        if (kw.get("text") or "").strip():
            textes[str(rn)] = kw["text"].strip()
        if kw.get("matchType") or kw.get("match_type"):
            correspondances[str(rn)] = str(kw.get("matchType") or kw.get("match_type")).upper()
    noms_groupes: dict[str, str] = {}
    for row in _par_lots(acces, groupes, """
            SELECT ad_group.resource_name, ad_group.name
            FROM ad_group
            WHERE ad_group.resource_name IN ({liste})"""):
        g = row.get("adGroup", row.get("ad_group", {})) or {}
        rn = g.get("resourceName") or g.get("resource_name")
        if rn and g.get("name"):
            noms_groupes[str(rn)] = str(g["name"])
    return Resolus(textes=textes, correspondances=correspondances, groupes=noms_groupes)


# ── Les listes de négatifs partagées (change_status) ──────────────────────────
#
# `change_event` ne connaît pas les listes partagées : en v26, `SHARED_SET`,
# `SHARED_CRITERION` et `CAMPAIGN_SHARED_SET` sont refusés comme valeurs de
# `change_resource_type` (`BAD_ENUM_CONSTANT`, essayé le 2026-12-08).
# `change_status` connaît `SHARED_SET` (la liste) et `CAMPAIGN_SHARED_SET`
# (son lien à une campagne), mais pas `SHARED_CRITERION` (refusé de même) : il
# dit QU'une liste a été créée, modifiée ou supprimée, et qu'elle a été liée
# ou déliée d'une campagne — jamais QUELS négatifs y sont entrés ou sortis, et
# seulement le dernier changement de chaque ressource. La phrase le dit.
# Doc : https://developers.google.com/google-ads/api/docs/change-status
_TYPES_LISTE_NEGATIFS = ("NEGATIVE_KEYWORDS", "ACCOUNT_LEVEL_NEGATIVE_KEYWORDS")
_GESTES_LISTE = {
    ("SHARED_SET", "ADDED"): "creation",
    ("SHARED_SET", "CHANGED"): "modification",
    ("SHARED_SET", "REMOVED"): "suppression",
    ("CAMPAIGN_SHARED_SET", "ADDED"): "association",
    ("CAMPAIGN_SHARED_SET", "REMOVED"): "dissociation",
}


def _phrase_liste(geste: str, nom_liste: str, nom_campagne: str | None) -> str:
    sujet = f'liste de négatifs "{nom_liste}"'
    campagne = f'la campagne "{nom_campagne}"' if nom_campagne else "une campagne"
    return {
        "creation": f"{sujet} créée",
        "modification": f"{sujet} modifiée (Google ne dit pas quels négatifs)",
        "suppression": f"{sujet} supprimée",
        "association": f"{sujet} associée à {campagne}",
        "dissociation": f"{sujet} retirée de {campagne}",
    }[geste]


def _changements_de_listes(
    acces: AccesGoogle,
    depuis: date,
    jusqua: date,
    noms_campagnes: dict[str, str],
) -> tuple[list[dict], str | None]:
    """Les lignes `platform_changes` des listes de négatifs, depuis
    `change_status` — même fenêtre et mêmes bornes que `change_event`.

    Une liste qui n'est pas une liste de mots-clés négatifs (emplacements
    exclus…), ou que `shared_set` ne rend pas, est tue : en conditions réelles
    le 2026-12-08, des listes créées avec une campagne n'étaient lisibles
    dans aucune liste du compte, et on ne sait pas les nommer.
    """
    lignes, err = _rechercher(acces, f"""
        SELECT change_status.resource_type, change_status.resource_status,
               change_status.shared_set, change_status.campaign,
               change_status.last_change_date_time
        FROM change_status
        WHERE change_status.last_change_date_time >= '{depuis.isoformat()}'
          AND change_status.last_change_date_time <= '{jusqua.isoformat()}'
          AND change_status.resource_type IN ('SHARED_SET', 'CAMPAIGN_SHARED_SET')
        ORDER BY change_status.last_change_date_time DESC
        LIMIT {_CHANGE_LIMITE}
    """)
    if err:
        return [], f"listes de négatifs illisibles : {err}"
    statuts = [row.get("changeStatus") or row.get("change_status") for row in lignes]
    statuts = [s for s in statuts if isinstance(s, dict)]
    listes: dict[str, str] = {}
    for row in _par_lots(acces, [str(s.get("sharedSet") or s.get("shared_set") or "") for s in statuts], """
            SELECT shared_set.resource_name, shared_set.name, shared_set.type
            FROM shared_set
            WHERE shared_set.resource_name IN ({liste})"""):
        ss = row.get("sharedSet", row.get("shared_set", {})) or {}
        if str(ss.get("type") or "").upper() in _TYPES_LISTE_NEGATIFS and ss.get("name"):
            listes[str(ss.get("resourceName") or ss.get("resource_name"))] = str(ss["name"])
    rows: list[dict] = []
    for s in statuts:
        typ = str(s.get("resourceType") or s.get("resource_type") or "").upper()
        statut = str(s.get("resourceStatus") or s.get("resource_status") or "").upper()
        liste = str(s.get("sharedSet") or s.get("shared_set") or "")
        quand = s.get("lastChangeDateTime") or s.get("last_change_date_time")
        geste = _GESTES_LISTE.get((typ, statut))
        if not (geste and quand and liste in listes):
            continue
        cid = _dernier_segment(s.get("campaign")) if typ == "CAMPAIGN_SHARED_SET" else None
        nom = noms_campagnes.get(str(cid)) if cid else None
        rows.append({
            "change_id": _cle_changement("google", quand, typ, statut, cid, liste),
            "occurred_at": str(quand),
            "categorie": "motcle",
            "campaign_id": str(cid) if cid else None,
            "campaign_name": nom,
            "resume": _phrase_liste(geste, listes[liste], nom),
            "extra_data": {"motcle": {"geste": geste, "negatif": True, "niveau": "liste",
                                      "liste": listes[liste]}},
        })
    return rows, None


def fetch_campaign_changes(
    access_token: str,
    customer_id: str,
    since: "date",
    login_customer_id: str | None = None,
    noms_campagnes: dict[str, str] | None = None,
) -> tuple[list[dict], str | None]:
    """Les changements DÉCLARÉS par Google Ads depuis `since`.

    `since` est ramené à 30 jours en arrière quoi qu'on demande : c'est la
    limite dure de `change_event`, et une fenêtre plus large fait rejeter la
    requête entière — donc zéro changement au lieu de trente jours.

    `noms_campagnes` : {campaign_id: nom}, tel que le rend
    `fetch_campaign_statuses`. Sans lui, `change_event` ne donne que le nom de
    ressource de la campagne, et les phrases perdent le seul mot qui les rend
    lisibles.

    Returns: (rows, error|None) — chaque row : change_id, occurred_at,
    categorie, campaign_id, campaign_name, resume, et `extra_data` sur un
    changement de statut de campagne ou de mot-clé. Une liste au plafond rend
    ses lignes ET une erreur : elle est tronquée. Des listes de négatifs
    illisibles aussi : il manque un morceau du journal.
    """
    plancher = date.today() - timedelta(days=_CHANGE_FENETRE_MAX - 1)
    depuis = max(since, plancher)
    jusqua = date.today() + timedelta(days=1)  # borne haute — voir la note plus haut
    noms = noms_campagnes or {}
    acces = AccesGoogle(jeton=access_token, client=customer_id, login=login_customer_id)

    resultats, err = _rechercher(acces, f"""
        SELECT change_event.change_date_time, change_event.change_resource_type,
               change_event.change_resource_name,
               change_event.changed_fields, change_event.resource_change_operation,
               change_event.old_resource, change_event.new_resource,
               change_event.campaign, change_event.ad_group, change_event.client_type
        FROM change_event
        WHERE change_event.change_date_time >= '{depuis.isoformat()}'
          AND change_event.change_date_time <= '{jusqua.isoformat()}'
        ORDER BY change_event.change_date_time DESC
        LIMIT {_CHANGE_LIMITE}
    """)
    if err:
        return [], err

    # ── Premier passage : on collecte, sans encore rédiger ────────────────────
    # `change_event` ne rend que les valeurs modifiées ; le texte et le type de
    # correspondance d'un mot-clé peuvent donc manquer, et le nom du groupe
    # d'annonces manque toujours. On rassemble ce qu'il faut résoudre pour le
    # lire en une requête par sorte, avant de rédiger quoi que ce soit.
    evenements: list[tuple[dict, str, str | None, str | None]] = []
    criteres: list[str] = []
    groupes: list[str] = []
    # Ce qu'un AUTRE événement du même critère a déjà dit. Le type de
    # correspondance d'un mot-clé ne change jamais (un changement de type est
    # une suppression suivie d'un ajout, ticket 12) : un négatif créé sans son
    # type puis retiré le donne à son retrait — relevé le 2026-12-08, sur des
    # critères qu'aucune requête ne rend plus puisqu'ils sont supprimés.
    textes_vus: dict[str, str] = {}
    types_vus: dict[str, str] = {}
    for row in resultats:
        ev = row.get("changeEvent", row.get("change_event", {})) or {}
        quand = ev.get("changeDateTime") or ev.get("change_date_time")
        if not quand:
            continue
        cid = _dernier_segment(ev.get("campaign"))
        _neuf = ev.get("newResource") or ev.get("new_resource") or {}
        _vieux = ev.get("oldResource") or ev.get("old_resource") or {}
        rn = _nom_ressource(ev, _neuf, _vieux)
        typ = str(ev.get("changeResourceType") or ev.get("change_resource_type") or "").upper()
        # Un critère qui se déclare autre chose qu'un mot-clé n'a rien à
        # résoudre — on n'encombre pas la requête.
        if typ == "AD_GROUP_CRITERION" and rn and not (_est_non_motcle(_neuf) or _est_non_motcle(_vieux)):
            texte = _mot_cle(_neuf) or _mot_cle(_vieux)
            correspondance = _correspondance(_neuf) or _correspondance(_vieux)
            if texte:
                textes_vus[rn] = texte
            if correspondance:
                types_vus[rn] = correspondance
            criteres.append(rn)
            if _est_negatif(_neuf) or _est_negatif(_vieux):
                groupes.append(str(ev.get("adGroup") or ev.get("ad_group") or ""))
        evenements.append((ev, str(quand), cid, rn))

    lus = _resoudre(acces, [rn for rn in criteres if rn not in textes_vus or rn not in types_vus], groupes)
    resolus = Resolus(textes={**lus.textes, **textes_vus},
                      correspondances={**lus.correspondances, **types_vus},
                      groupes=lus.groupes)

    # ── Second passage : la rédaction ────────────────────────────────────────
    rows: list[dict] = []
    vus: set[str] = set()
    for ev, quand, cid, rn in evenements:
        nom = noms.get(str(cid)) if cid else None
        traduit = _traduire_google(ev, nom, resolus)
        if not traduit:
            continue
        categorie, resume = traduit
        cle = _cle_changement(
            "google", quand,
            ev.get("changeResourceType") or ev.get("change_resource_type"),
            sorted(_champs(ev.get("changedFields") or ev.get("changed_fields"))),
            cid,
            # Le nom de ressource identifie la ligne ; à défaut seulement, la
            # phrase — moins stable, mais mieux que deux gestes confondus.
            rn or resume,
        )
        if cle not in vus:
            vus.add(cle)
            rows.append({
                "change_id":     cle,
                # Google écrit « 2026-08-11 14:03:22.114550 » (heure du fuseau
                # du compte, sans décalage). Postgres le lit tel quel ; on ne
                # bricole pas de fuseau qu'on ne connaît pas.
                "occurred_at":   str(quand),
                "categorie":     categorie,
                "campaign_id":   str(cid) if cid else None,
                "campaign_name": nom,
                "resume":        resume,
            })
            statut = _statut_campagne(ev)
            geste = _geste_motcle(ev, resolus) if categorie == "motcle" else None
            # Clé absente sinon : un `None` envoyé effacerait une valeur déjà
            # écrite (`upsert_platform_changes`).
            if statut is not None:
                rows[-1]["extra_data"] = statut
            elif geste is not None:
                rows[-1]["extra_data"] = {"motcle": geste}

    trous: list[str] = []
    if len(resultats) >= _CHANGE_LIMITE:
        # Ce qui a été lu est bon et s'écrit, mais `journal_changements` doit
        # rendre False : sinon la couverture du journal avancerait sur une
        # liste coupée, et la page lirait « aucun changement » dans le trou.
        trous.append(f"liste tronquée au plafond de {_CHANGE_LIMITE} changements : "
                     "les plus anciens de la fenêtre manquent")
    lignes_listes, err_listes = _changements_de_listes(acces, depuis, jusqua, noms)
    rows.extend(lignes_listes)
    if err_listes:
        trous.append(err_listes)
    return rows, (" ; ".join(trous) or None)


def _statut_campagne(ev: dict) -> dict | None:
    """`{"statut": {"avant": "ENABLED", "apres": "REMOVED"}}` pour un
    changement de statut de campagne — majuscules Google. La frise lit la
    date d'une suppression ICI (ticket 09), jamais dans la phrase `resume`."""
    typ = str(ev.get("changeResourceType") or ev.get("change_resource_type") or "").upper()
    if typ != "CAMPAIGN" or "status" not in _champs(ev.get("changedFields") or ev.get("changed_fields")):
        return None
    old = ev.get("oldResource") or ev.get("old_resource") or {}
    new = ev.get("newResource") or ev.get("new_resource") or {}

    def etat(bloc):
        valeur = _ressource(bloc, "campaign", "campaign").get("status")
        return str(valeur).upper() if valeur else None

    return {"statut": {"avant": etat(old), "apres": etat(new)}}


def recuperer(acces: AccesGoogle, fenetre: Fenetre, limite: int | None = None,
              noms_campagnes: dict[str, str] | None = None) -> tuple[list[dict], list[str]]:
    """(lignes traduites, trous) depuis `fenetre.debut`, ramené à 30 jours.

    `fenetre.fin` est ignorée : la borne haute est toujours demain (voir la
    note en tête). `noms_campagnes` : `statuts.fetch_campaign_statuses`.
    """
    lignes, err = fetch_campaign_changes(acces.jeton, acces.client, fenetre.debut,
                                         acces.login, noms_campagnes)
    return (lignes[:limite] if limite is not None else lignes), ([err] if err else [])
