"""Ticket 08 — le contenu des annonces Google, sans réseau.

Lancer depuis la racine du dépôt :

    python3.12 -I .scratch/google-ads/harnais/08-lire-une-annonce/test_recolte.py

Les réponses GAQL sont écrites à la main sur la forme que la doc officielle v26
décrit (`Ad`, `ResponsiveSearchAdInfo`, `AdTextAsset`, `ResponsiveDisplayAdInfo`,
`VideoAdInfo`, `VideoResponsiveAdInfo`, `Asset`), en camelCase comme le JSON
REST (« Identifiers are transformed from snake_case … to lowerCamelCase in
JSON », developers.google.com/google-ads/api/rest/design/json-mappings).
AUCUN APPEL RÉEL n'a fixé cette forme (pas de secrets en local) : c'est le
premier passage du worker qui la confirme. Rien ne part chez Google ni Supabase.
"""
from __future__ import annotations

import sys
from datetime import date, timedelta
from pathlib import Path

RACINE = Path(__file__).resolve().parents[4]
sys.path.insert(0, str(RACINE))

import saas.data.fetch_data.sources.google.ads.fetchers._query as q  # noqa: E402
from saas.data.fetch_data.shared import http_client  # noqa: E402
from saas.data.fetch_data.sources.google.ads.fetchers import contenu_annonces as ca  # noqa: E402
from saas.data.fetch_data.sources.google.client import AccesGoogle  # noqa: E402
from saas.data.fetch_data.shared.date_ranges import Fenetre  # noqa: E402
from saas.data.supabase.source_data.google import upsert_google_contenu_annonces  # noqa: E402
from saas.data.supabase import _queries  # noqa: E402
from saas.data.supabase.fetch_state import state  # noqa: E402

q.secret = lambda k: "faux"  # sinon `entetes()` lit les vrais secrets

ECHECS: list[str] = []


def verifier(nom, obtenu, attendu):
    ok = obtenu == attendu
    print(("✓ " if ok else "✗ ") + nom + ("" if ok else f"\n    obtenu  : {obtenu!r}\n    attendu : {attendu!r}"))
    if not ok:
        ECHECS.append(nom)


def annonce(ad_id, type_, **corps):
    ad = {"resourceName": f"customers/1/ads/{ad_id}", "id": ad_id, "type": type_, **corps}
    return {"adGroupAd": {"ad": ad}, "metrics": {"impressions": "10"}}


def img(n):
    return {"asset": f"customers/1/assets/{n}"}


RSA = annonce(
    "111", "RESPONSIVE_SEARCH_AD",
    finalUrls=["https://maison.ch/soldes"],
    responsiveSearchAd={
        "headlines": [{"text": "Soldes d'hiver", "pinnedField": "HEADLINE_1"},
                      {"text": "Livraison offerte"},
                      {"text": "Depuis 1987", "pinnedField": "UNSPECIFIED"}],
        "descriptions": [{"text": "Tout le magasin à -30 %."},
                         {"text": "Retour gratuit.", "pinnedField": "DESCRIPTION_2"}],
        "path1": "soldes",
        "path2": "hiver",
    },
)
DISPLAY = annonce(
    "222", "RESPONSIVE_DISPLAY_AD",
    finalUrls=["https://maison.ch/", "https://maison.ch/"],
    responsiveDisplayAd={
        "marketingImages": [img(901), img(902)],
        "squareMarketingImages": [img(903)],
        "logoImages": [img(904)],
        "headlines": [{"text": "Maison"}],
        "longHeadline": {"text": "La maison qui vous ressemble"},
        "descriptions": [{"text": "Meubles suisses."}],
        "youtubeVideos": [img(905)],
        "businessName": "Maison SA",
        "callToActionText": "Acheter",
    },
)
VIDEO = annonce("333", "VIDEO_AD", videoAd={"video": img(906), "inStream": {}})
VIDEO_RESP = annonce(
    "444", "VIDEO_RESPONSIVE_AD",
    finalUrls=["https://maison.ch/video"],
    videoResponsiveAd={
        "headlines": [{"text": "Court"}],
        "longHeadlines": [{"text": "Un titre long"}],
        "descriptions": [{"text": "Une description"}],
        "callToActions": [{"text": "Voir"}],
        "videos": [img(907)],
        "businessName": {"text": "Maison SA"},
    },
)
# Un montage que la récolte ne lit pas : la ligne s'écrit quand même, montage
# vide, pour que le panneau dise qu'elle existe.
INCONNU = annonce("555", "DEMAND_GEN_MULTI_ASSET_AD", finalUrls=["https://maison.ch/dg"],
                  demandGenMultiAssetAd={"headlines": [{"text": "x"}]})
# Pas d'adresse finale du tout.
SANS_URL = annonce("666", "RESPONSIVE_SEARCH_AD", responsiveSearchAd={"headlines": [{"text": "Seul"}]})

REPONSE = [{"results": [RSA, DISPLAY, VIDEO]}, {"results": [VIDEO_RESP, INCONNU, SANS_URL, RSA]}]

# ── Le seam « réponse Google → annonces » ────────────────────────────────────
annonces, err = ca.annonces_de(REPONSE)
par_id = {a["ad_id"]: a for a in annonces}
verifier("aucune erreur, une ligne par annonce (le doublon d'un autre groupe compte une fois)",
         (err, sorted(par_id), len(annonces)), (None, ["111", "222", "333", "444", "555", "666"], 6))

rsa = par_id["111"]
verifier("Search : montage, type brut, adresse finale, chemin d'affichage",
         (rsa["montage"], rsa["ad_type"], rsa["final_urls"], rsa["path1"], rsa["path2"]),
         ("search", "RESPONSIVE_SEARCH_AD", ["https://maison.ch/soldes"], "soldes", "hiver"))
verifier("Search : titres et descriptions rangés par rang (à partir de 1), épinglage brut, UNSPECIFIED = non épinglé",
         [(e["champ"], e["rang"], e["texte"], e["epingle"]) for e in rsa["elements"]],
         [("headline", 1, "Soldes d'hiver", "HEADLINE_1"), ("headline", 2, "Livraison offerte", None),
          ("headline", 3, "Depuis 1987", None),
          ("description", 1, "Tout le magasin à -30 %.", None), ("description", 2, "Retour gratuit.", "DESCRIPTION_2")])

dis = par_id["222"]
verifier("Display : nom de l'entreprise, bouton, adresses finales sans doublon",
         (dis["montage"], dis["business_name"], dis["call_to_action_text"], dis["final_urls"]),
         ("display", "Maison SA", "Acheter", ["https://maison.ch/"]))
verifier("Display : images, titres, titre long, descriptions et vidéos rangés, avec la ressource de l'asset",
         [(e["champ"], e["rang"], e.get("texte"), e.get("asset")) for e in dis["elements"]],
         [("marketing_image", 1, None, "customers/1/assets/901"), ("marketing_image", 2, None, "customers/1/assets/902"),
          ("square_marketing_image", 1, None, "customers/1/assets/903"),
          ("logo_image", 1, None, "customers/1/assets/904"),
          ("headline", 1, "Maison", None), ("long_headline", 1, "La maison qui vous ressemble", None),
          ("description", 1, "Meubles suisses.", None),
          ("youtube_video", 1, None, "customers/1/assets/905")])
verifier("Vidéo : la vidéo YouTube, sans adresse finale → liste vide (pas None, pas devinée)",
         (par_id["333"]["montage"], [(e["champ"], e["asset"]) for e in par_id["333"]["elements"]], par_id["333"]["final_urls"]),
         ("video", [("youtube_video", "customers/1/assets/906")], []))
verifier("Vidéo responsive : titres, titres longs, descriptions, boutons, vidéos ; nom d'entreprise lu dans son texte",
         ([(e["champ"], e.get("texte") or e.get("asset")) for e in par_id["444"]["elements"]], par_id["444"]["business_name"]),
         ([("headline", "Court"), ("long_headline", "Un titre long"), ("description", "Une description"),
           ("call_to_action", "Voir"), ("youtube_video", "customers/1/assets/907")], "Maison SA"))
verifier("montage inconnu : écrit, montage None, type brut gardé, aucun élément inventé",
         (par_id["555"]["montage"], par_id["555"]["ad_type"], par_id["555"]["elements"], par_id["555"]["final_urls"]),
         (None, "DEMAND_GEN_MULTI_ASSET_AD", [], ["https://maison.ch/dg"]))
verifier("adresse absente → vide, chemin absent → None",
         (par_id["666"]["final_urls"], par_id["666"]["path1"], par_id["666"]["path2"]), ([], None, None))
verifier("une erreur au milieu du flux annule tout",
         ca.annonces_de([{"results": [RSA]}, {"error": {"message": "QUOTA"}}]), ([], "QUOTA"))

verifier("les ressources d'assets à lire, sans doublon, dans l'ordre",
         ca.ressources_de(annonces),
         [f"customers/1/assets/{n}" for n in (901, 902, 903, 904, 905, 906, 907)])

# ── Le seam « réponse Google → assets » ──────────────────────────────────────
REPONSE_ASSETS = [{"results": [
    {"asset": {"resourceName": "customers/1/assets/901", "type": "IMAGE", "name": "Bannière",
               "imageAsset": {"fullSize": {"url": "https://tpc.googlesyndication.com/simgad/901",
                                           "widthPixels": "1200", "heightPixels": "628"}}}},
    {"asset": {"resourceName": "customers/1/assets/905", "type": "YOUTUBE_VIDEO",
               "youtubeVideoAsset": {"youtubeVideoId": "dQw4w9WgXcQ", "youtubeVideoTitle": "Le film"}}},
    {"asset": {"resourceName": "customers/1/assets/906", "type": "YOUTUBE_VIDEO",
               "youtubeVideoAsset": {"youtubeVideoId": "abcdefghijk"}}},
    # 902 à 904 et 907 : Google ne les rend pas.
]}]
assets, err = ca.assets_de(REPONSE_ASSETS)
verifier("assets : URL de l'image telle que Google la rend, dimensions, id et titre YouTube",
         (err, assets["customers/1/assets/901"], assets["customers/1/assets/905"]),
         (None, {"image_url": "https://tpc.googlesyndication.com/simgad/901", "largeur": 1200, "hauteur": 628,
                 "youtube_video_id": None, "youtube_titre": None},
          {"image_url": None, "largeur": None, "hauteur": None,
           "youtube_video_id": "dQw4w9WgXcQ", "youtube_titre": "Le film"}))

lignes = ca.completer(annonces, assets)
elts = {(a["ad_id"], e["champ"], e["rang"]): e for a in lignes for e in a["elements"]}
verifier("l'image lue est posée sur son élément", elts[("222", "marketing_image", 1)]["image_url"],
         "https://tpc.googlesyndication.com/simgad/901")
verifier("un asset que Google n'a pas rendu reste sans URL (None), jamais deviné",
         (elts[("222", "marketing_image", 2)]["image_url"], elts[("444", "youtube_video", 1)]["youtube_video_id"]),
         (None, None))
verifier("la vidéo d'une annonce Vidéo porte son id YouTube",
         elts[("333", "youtube_video", 1)]["youtube_video_id"], "abcdefghijk")
verifier("un titre YouTube absent reste None", elts[("333", "youtube_video", 1)]["youtube_titre"], None)

# ── La requête et l'orchestration (HTTP remplacé) ────────────────────────────
REQUETES: list[str] = []


class Rep:
    def __init__(self, data):
        self.data = data

    def json(self):
        return self.data


def faux_post(url, headers=None, json=None, timeout=None):
    REQUETES.append(json["query"])
    if "FROM asset" in json["query"]:
        return Rep(REPONSE_ASSETS)
    return Rep(REPONSE)


http_client.post = faux_post
acces = AccesGoogle(jeton="j", client="123")
lignes, trous = ca.recuperer(acces, Fenetre(date(2026, 9, 1), date(2026, 10, 5)))
r_ads = REQUETES[0]
verifier("une requête annonces puis une requête assets", (len(REQUETES), "FROM ad_group_ad" in r_ads, "FROM asset" in REQUETES[1]),
         (2, True, True))
for champ in ("ad_group_ad.ad.id", "ad_group_ad.ad.type", "ad_group_ad.ad.final_urls",
              "ad_group_ad.ad.responsive_search_ad.headlines", "ad_group_ad.ad.responsive_search_ad.descriptions",
              "ad_group_ad.ad.responsive_search_ad.path1", "ad_group_ad.ad.responsive_search_ad.path2",
              "ad_group_ad.ad.responsive_display_ad.marketing_images", "ad_group_ad.ad.responsive_display_ad.long_headline",
              "ad_group_ad.ad.video_ad.video.asset", "ad_group_ad.ad.video_responsive_ad.videos"):
    verifier(f"la requête lit {champ}", champ in r_ads, True)
verifier("seules les annonces qui ont eu des impressions dans la fenêtre (celles de google_ads_ad_insights)",
         ("segments.date BETWEEN '2026-09-01' AND '2026-10-05'" in r_ads, "metrics.impressions > 0" in r_ads), (True, True))
verifier("segments.date n'est pas sélectionné : une ligne par annonce, pas par jour",
         "segments.date," in r_ads.split("FROM")[0], False)
verifier("la requête assets nomme les ressources", "customers/1/assets/901" in REQUETES[1], True)
verifier("recuperer rend les annonces complétées, sans trou", (len(lignes), trous), (6, []))
verifier("recuperer compte les montages inconnus", ca.montages_inconnus(lignes), 1)

# Assets refusés : les annonces qui en dépendent ne s'écrivent PAS (leur ligne
# précédente, avec ses images, reste en base) ; celles faites de textes, si.
REQUETES.clear()


def post_assets_refuses(url, headers=None, json=None, timeout=None):
    REQUETES.append(json["query"])
    if "FROM asset" in json["query"]:
        return Rep({"error": {"message": "PERMISSION"}})
    return Rep(REPONSE)


http_client.post = post_assets_refuses
lignes, trous = ca.recuperer(acces, Fenetre(date(2026, 9, 1), date(2026, 10, 5)))
verifier("assets refusés : seules les annonces sans asset s'écrivent", sorted(a["ad_id"] for a in lignes), ["111", "555", "666"])
verifier("assets refusés : le trou est nommé", len(trous) == 1 and "PERMISSION" in trous[0], True)

http_client.post = lambda *a, **k: Rep({"error": {"message": "QUOTA"}})
verifier("annonces refusées : rien, trou nommé", ca.recuperer(acces, Fenetre(date(2026, 9, 1), date(2026, 10, 5)))[0], [])


def post_beaucoup(url, headers=None, json=None, timeout=None):
    REQUETES.append(json["query"])
    if "FROM asset" in json["query"]:
        return Rep([{"results": []}])
    return Rep([{"results": [annonce(str(i), "VIDEO_AD", videoAd={"video": img(i)}) for i in range(450)]}])


REQUETES.clear()
http_client.post = post_beaucoup
ca.recuperer(acces, Fenetre(date(2026, 9, 1), date(2026, 10, 5)))
verifier("les assets se demandent par lots (une requête GAQL a une longueur bornée)",
         sum("FROM asset" in r for r in REQUETES), 3)

# ── L'écriture ───────────────────────────────────────────────────────────────


class FausseBase:
    def __init__(self):
        self.ecrits = []

    def table(self, nom):
        self.nom = nom
        return self

    def upsert(self, records, on_conflict=None):
        self.ecrits.append((self.nom, records, on_conflict))
        return self

    def execute(self):
        return self


http_client.post = faux_post
base = FausseBase()
completes = ca.completer(*[ca.annonces_de(REPONSE)[0], ca.assets_de(REPONSE_ASSETS)[0]])
upsert_google_contenu_annonces(base, "uid", completes)
nom, recs, conflit = base.ecrits[0]
verifier("écrit dans google_ads_ad_contents, une ligne par annonce, clé (user_id, ad_id)",
         (nom, len(recs), conflit), ("google_ads_ad_contents", 6, "user_id,ad_id"))
r0 = next(r for r in recs if r["ad_id"] == "111")
verifier("la ligne porte type, montage, adresses, chemin, éléments, et l'heure de lecture",
         (r0["user_id"], r0["ad_type"], r0["montage"], r0["final_urls"], r0["path1"], len(r0["elements"]),
          bool(r0["recolte_le"])),
         ("uid", "RESPONSIVE_SEARCH_AD", "search", ["https://maison.ch/soldes"], "soldes", 5, True))
verifier("les éléments s'écrivent en entier (un upsert remplace la liste : aucun rang périmé ne survit)",
         sorted(next(r for r in recs if r["ad_id"] == "222")["elements"][0].keys()),
         sorted(["champ", "rang", "texte", "epingle", "asset", "image_url", "largeur", "hauteur",
                 "youtube_video_id", "youtube_titre"]))
base = FausseBase()
upsert_google_contenu_annonces(base, "uid", [])
verifier("rien à écrire → aucun appel", base.ecrits, [])

# ── La reprise ───────────────────────────────────────────────────────────────


class BaseLue:
    def __init__(self, data):
        self.data_ = data

    def __getattr__(self, nom):
        return lambda *a, **k: self

    def execute(self):
        class R:
            pass
        r = R()
        r.data = self.data_
        return r


verifier("reprise : le jour de la dernière lecture (recolte_le)",
         _queries.fetch_google_ad_contents_latest_date(BaseLue([{"recolte_le": "2026-10-05T07:03:00+00:00"}]), "u"),
         "2026-10-05")
verifier("reprise : rien en base → None", _queries.fetch_google_ad_contents_latest_date(BaseLue([]), "u"), None)
verifier("state.py la ré-exporte", state.fetch_google_ad_contents_latest_date is _queries.fetch_google_ad_contents_latest_date, True)

# ── L'étape dans `sync.recolter` ─────────────────────────────────────────────
from saas.data.fetch_data.sources.google.ads import sync  # noqa: E402

APPELS: dict = {}
AUJOURDHUI = date.today()
sync.get_access_token_from_refresh = lambda r: "jeton"
sync.photo_budget = lambda *a, **k: None
sync.statuts.fetch_campaign_statuses = lambda *a: ({}, None)
sync.journal_changements = lambda *a, **k: False
sync.avancer_couverture = lambda *a, **k: None
sync.insights_campagnes.recuperer = lambda acces, f: ([], [])
sync.insights_annonces.recuperer = lambda acces, f: ([], [])
sync.actions_conversion.recuperer = lambda acces: ([], None)
sync.conversions_par_action.recuperer = lambda acces, f: ([], [])
sync.groupes_elements.recuperer = lambda acces, f: ([], [])
sync.termes_recherche.recuperer = lambda acces, f: ([], [])
sync.mots_cles.recuperer = lambda acces, f: ([], [])  # étape du ticket 14
sync.fetch_google_keywords_latest_date = lambda sb, uid: None  # étape du ticket 14
sync.clusters_termes.recuperer = lambda acces, f: ([], [])
for nom in ("fetch_google_ads_latest_date", "fetch_google_ads_ad_insights_latest_date",
            "fetch_google_conversions_par_action_latest_date", "fetch_google_search_terms_latest_date",
            "fetch_google_asset_groups_latest_date"):
    setattr(sync, nom, lambda sb, uid: None)
sync.fetch_google_ad_contents_latest_date = lambda sb, uid: "2026-10-05"


def faux_recuperer(acces, f):
    APPELS["fenetre"] = (f.debut, f.fin)
    return completes, ["assets : PERMISSION"]


sync.contenu_annonces.recuperer = faux_recuperer
sync.upsert_google_contenu_annonces = lambda sb, uid, rows: APPELS.setdefault("ecrit", rows)

mot = sync.recolter(None, "uid", "refresh", "123")
verifier("reprise depuis la dernière lecture − 30 jours, jusqu'à aujourd'hui",
         APPELS.get("fenetre"), (date(2026, 10, 5) - timedelta(days=30), AUJOURDHUI))
verifier("les annonces lues sont écrites", APPELS.get("ecrit"), completes)
verifier("le mot de fin compte les annonces lues et signale le montage inconnu",
         ("6 contenus d'annonces" in mot, "1 montage(s) que Pulse ne lit pas" in mot), (True, True))
verifier("le mot de fin nomme le trou", "contenus d'annonces REFUSÉE" in mot, True)

APPELS.clear()
sync.recolter(None, "uid", "refresh", "123", depuis=date(2024, 1, 1))
verifier("une récolte complète (`depuis`) part de `depuis`", APPELS.get("fenetre")[0], date(2024, 1, 1))

print("\nTOUT EST VERT" if not ECHECS else f"\n{len(ECHECS)} ÉCHEC(S)")
sys.exit(1 if ECHECS else 0)
