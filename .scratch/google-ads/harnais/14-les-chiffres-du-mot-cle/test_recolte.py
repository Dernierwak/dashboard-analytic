"""Ticket 14 — les mots-clés × jour (`keyword_view`), sans réseau.

Lancer depuis la racine du dépôt :

    python3.12 -I .scratch/google-ads/harnais/14-les-chiffres-du-mot-cle/test_recolte.py

Réponses GAQL écrites à la main sur la forme REST de `searchStream` (liste de
lots, camelCase, int64 en chaînes). Rien ne part chez Google ni Supabase. Les
colonnes et la clé d'unicité de la fausse base sont LUES dans
`000_run_me_all.sql` : un écart entre l'écriture et le schéma fait échouer.
"""
from __future__ import annotations

import re
import sys
from datetime import date, timedelta
from pathlib import Path

RACINE = Path(__file__).resolve().parents[4]
sys.path.insert(0, str(RACINE))

import saas.data.fetch_data.sources.google.ads.fetchers._query as q  # noqa: E402
from saas.data.fetch_data.shared import http_client  # noqa: E402
from saas.data.fetch_data.sources.google.ads.fetchers import mots_cles  # noqa: E402
from saas.data.fetch_data.sources.google.client import AccesGoogle  # noqa: E402
from saas.data.supabase.source_data.google import upsert_google_mots_cles  # noqa: E402
from saas.data.supabase import _queries  # noqa: E402
from saas.data.supabase.fetch_state import state  # noqa: E402

q.secret = lambda k: "faux"  # sinon `entetes()` lit les vrais secrets

ECHECS: list[str] = []


def verifier(nom, obtenu, attendu):
    ok = obtenu == attendu
    print(("✓ " if ok else "✗ ") + nom + ("" if ok else f"\n    obtenu  : {obtenu!r}\n    attendu : {attendu!r}"))
    if not ok:
        ECHECS.append(nom)


# ── Le seam « réponse Google → lignes » ──────────────────────────────────────

def mot_cle(cid, gid, crit, texte, type_mot, jour, **metriques):
    return {"campaign": {"resourceName": f"customers/1/campaigns/{cid}", "id": cid},
            "adGroup": {"resourceName": f"customers/1/adGroups/{gid}", "id": gid},
            "adGroupCriterion": {"resourceName": f"customers/1/adGroupCriteria/{gid}~{crit}",
                                 "criterionId": crit,
                                 "keyword": {"text": texte, "matchType": type_mot}},
            "keywordView": {"resourceName": f"customers/1/keywordViews/{gid}~{crit}"},
            "segments": {"date": jour},
            "metrics": metriques}


REPONSE = [{"results": [
    mot_cle("222", "50", "77", "location vélo", "PHRASE", "2026-10-05",
            impressions="400", clicks="21", costMicros="15500000", conversions=1.5),
    # Même texte, autre type de correspondance : un autre critère, une autre ligne.
    mot_cle("222", "50", "78", "location vélo", "EXACT", "2026-10-05",
            impressions="30", clicks="2", costMicros="900000", conversions=0),
]}, {"results": [
    mot_cle("222", "50", "77", "location vélo", "PHRASE", "2026-10-06",
            impressions="80", clicks="0", costMicros="0", conversions=0),
    # Une métrique absente de la réponse.
    mot_cle("333", "60", "91", "Bike Rental", "BROAD", "2026-10-06",
            impressions="12", clicks="1", costMicros="500000"),
]}]

lignes, err = mots_cles.lignes_de(REPONSE)
verifier("aucune erreur, lots lus en entier", (err, len(lignes)), (None, 4))
l0 = lignes[0]
verifier("les clés : campagne, groupe d'annonces, critère, jour",
         (l0["campaign_id"], l0["ad_group_id"], l0["criterion_id"], l0["date_start"]),
         ("222", "50", "77", "2026-10-05"))
verifier("le texte et le type de correspondance du mot-clé, bruts",
         (l0["keyword_text"], l0["keyword_match_type"]), ("location vélo", "PHRASE"))
verifier("impressions, clics, coût (micros, jamais convertis ici), conversions",
         (l0["impressions"], l0["clicks"], l0["cost_micros"], l0["conversions"]), (400, 21, 15500000, 1.5))
verifier("même texte, deux types de correspondance : deux lignes",
         [(l["criterion_id"], l["keyword_match_type"]) for l in lignes[:2]], [("77", "PHRASE"), ("78", "EXACT")])
verifier("le texte est recopié tel que Google l'a rendu (aucune normalisation)",
         lignes[3]["keyword_text"], "Bike Rental")
verifier("un 0 rendu par Google reste 0",
         (lignes[2]["clicks"], lignes[2]["cost_micros"], lignes[2]["conversions"]), (0, 0, 0.0))
verifier("une métrique absente reste None, jamais 0", lignes[3]["conversions"], None)
verifier("une ligne sans critère lisible n'est pas écrite (clé devinée = autre mot-clé écrasé)",
         mots_cles.lignes_de([{"results": [
             {"campaign": {"id": "222"}, "adGroup": {"id": "50"}, "segments": {"date": "2026-10-05"},
              "metrics": {"clicks": "3"}}]}]),
         ([], None))
verifier("une ligne sans jour n'est pas écrite",
         mots_cles.lignes_de([{"results": [
             {"campaign": {"id": "222"}, "adGroup": {"id": "50"},
              "adGroupCriterion": {"criterionId": "77"}, "metrics": {"clicks": "3"}}]}]),
         ([], None))
verifier("une erreur au milieu du flux annule tout",
         mots_cles.lignes_de([REPONSE[0], {"error": {"message": "INTERNAL"}}]), ([], "INTERNAL"))
verifier("une erreur seule est rendue", mots_cles.lignes_de({"error": {"message": "PERMISSION_DENIED"}}),
         ([], "PERMISSION_DENIED"))

GROS = [{"results": [mot_cle("222", "50", str(i), f"mot {i}", "EXACT", "2026-10-05", clicks="1")
                     for i in range(10_000)]},
        {"results": [mot_cle("222", "50", str(i), f"mot {i}", "EXACT", "2026-10-06", clicks="1")
                     for i in range(106)]}]
verifier("au-delà d'un lot de 10 000 : toutes les lignes", len(mots_cles.lignes_de(GROS)[0]), 10_106)


# ── La requête et les tranches ───────────────────────────────────────────────
class _Reponse:
    def __init__(self, corps):
        self._corps = corps

    def json(self):
        return self._corps


ENVOYE: list = []
REFUSER: set = set()


def faux_post(url, headers=None, json=None, timeout=None):
    ENVOYE.append((url, json["query"]))
    if any(f"'{d}'" in json["query"] for d in REFUSER):
        return _Reponse({"error": {"message": "QUOTA"}})
    return _Reponse(REPONSE)


http_client.post = faux_post

lignes_http, err_http = mots_cles.tranche("jeton", "123", date(2026, 10, 1), date(2026, 10, 7))
verifier("tranche() rend les lignes du seam pur", (lignes_http, err_http), (lignes, None))
url, requete = ENVOYE[-1]
verifier("l'appel part en v26", url, "https://googleads.googleapis.com/v26/customers/123/googleAds:searchStream")
for champ in ("FROM keyword_view", "campaign.id", "ad_group.id", "ad_group_criterion.criterion_id",
              "ad_group_criterion.keyword.text", "ad_group_criterion.keyword.match_type", "segments.date",
              "metrics.impressions", "metrics.clicks", "metrics.cost_micros", "metrics.conversions",
              "'2026-10-01'", "'2026-10-07'"):
    verifier(f"la requête porte {champ}", champ in requete, True)

acces = AccesGoogle(jeton="jeton", client="123")
ENVOYE.clear()
fenetre = mots_cles.Fenetre(date(2026, 1, 1), date(2026, 6, 30))  # 181 jours → 3 tranches
REFUSER.add("2026-04-01")
toutes, trous = mots_cles.recuperer(acces, fenetre)
verifier("une requête par tranche de 90 jours", len(ENVOYE), 3)
verifier("une tranche refusée est NOMMÉE, pas jetée en silence", len(trous), 1)
verifier("le trou dit ses dates et la raison", ("2026-04-01" in trous[0], "QUOTA" in trous[0]), (True, True))
verifier("les tranches lues sont gardées", len(toutes), 2 * len(lignes))
REFUSER.clear()


# ── Le schéma, lu dans 000_run_me_all.sql ────────────────────────────────────
SQL = (RACINE / "saas/data/supabase/migrations/000_run_me_all.sql").read_text()
bloc = re.search(r"CREATE TABLE IF NOT EXISTS public\.google_ads_keywords \((.*?)\n\);", SQL, re.S)
verifier("la table google_ads_keywords est créée dans 000_run_me_all.sql", bloc is not None, True)
corps = bloc.group(1) if bloc else ""
COLONNES_SQL = {m.group(1) for m in re.finditer(r"^\s{4}([a-z_]+)\s+(?:uuid|date|text|bigint|numeric|timestamptz)\b",
                                                corps, re.M)}
unique = re.search(r"UNIQUE \(([^)]*)\)", corps)
CLE_SQL = unique.group(1).replace(" ", "") if unique else ""
verifier("la clé d'unicité du ticket", CLE_SQL, "user_id,campaign_id,ad_group_id,criterion_id,date_start")
verifier("les mesures sont nullables et sans DEFAULT (NULL = non rendu, jamais 0)",
         [ligne.strip() for ligne in corps.splitlines()
          if ligne.strip().split(" ")[0] in ("impressions", "clicks", "cost_micros", "conversions")],
         ["impressions        bigint,", "clicks             bigint,",
          "cost_micros        bigint,", "conversions        numeric,"])
verifier("la table est rejouable (CREATE … IF NOT EXISTS, politiques DROP IF EXISTS d'abord)",
         all(f'DROP POLICY IF EXISTS "gads_keywords_{c}_own"' in SQL for c in ("select", "insert", "update", "delete")),
         True)
verifier("la RLS est activée", "ALTER TABLE public.google_ads_keywords ENABLE ROW LEVEL SECURITY;" in SQL, True)
liste_partage = re.search(r"tables text\[\] := ARRAY\[(.*?)\];", SQL, re.S)
verifier("l'invité voit la table (liste de la section 15.1)",
         "'google_ads_keywords'" in (liste_partage.group(1) if liste_partage else ""), True)
verifier("le contrôle final vérifie sa présence",
         "('t', 'google_ads_keywords',              NULL)" in SQL, True)
verifier("aucune instruction destructrice nouvelle sur la table",
         re.search(r"(DROP TABLE|TRUNCATE|DELETE FROM)[^;]*google_ads_keywords", SQL), None)


# ── Les écritures ────────────────────────────────────────────────────────────
class FausseBase:
    """Refuse une colonne absente du schéma (PGRST204) et des clés variables
    dans un lot (PGRST102)."""

    def __init__(self):
        self.ecrit = []

    def table(self, nom):
        self.nom = nom
        return self

    def upsert(self, lot, on_conflict=None):
        if len({frozenset(l) for l in lot}) > 1:
            raise Exception("PGRST102 All object keys must match")
        for l in lot:
            for k in l:
                if k not in COLONNES_SQL:
                    raise Exception(f"PGRST204 Could not find the '{k}' column")
        self.ecrit.append((self.nom, lot, on_conflict))
        return self

    def execute(self):
        return self


base = FausseBase()
upsert_google_mots_cles(base, "uid", lignes + lignes[:1])
table, ecrites, conflit = base.ecrit[0]
verifier("écrites dans google_ads_keywords", table, "google_ads_keywords")
verifier("on_conflict = la contrainte d'unicité du schéma", conflit, CLE_SQL)
verifier("un doublon de clé dans le lot n'est écrit qu'une fois", len(ecrites), 4)
verifier("chaque ligne porte le compte", {e["user_id"] for e in ecrites}, {"uid"})
verifier("les deux critères d'un même texte restent deux lignes",
         [e["criterion_id"] for e in ecrites[:2]], ["77", "78"])
verifier("une métrique absente s'écrit NULL, jamais 0", ecrites[3]["conversions"], None)
verifier("un 0 s'écrit 0", ecrites[2]["clicks"], 0)

base = FausseBase()
upsert_google_mots_cles(base, "uid", mots_cles.lignes_de(GROS)[0])
verifier("un gros lot part en morceaux de 1 000 au plus", [len(e[1]) for e in base.ecrit][-2:], [1000, 106])

base = FausseBase()
upsert_google_mots_cles(base, "uid", [])
verifier("rien à écrire : aucun appel", base.ecrit, [])


# ── La reprise : sa propre date, 30 jours de recouvrement ────────────────────
class BaseDeLecture:
    def __init__(self, dates):
        self.dates = dates
        self.lue = None

    def table(self, nom):
        self.lue = nom
        return self

    def select(self, *_):
        return self

    def eq(self, *_):
        return self

    def order(self, *_a, **_k):
        return self

    def limit(self, *_):
        return self

    def execute(self):
        class R:
            pass
        r = R()
        r.data = [{"date_start": d} for d in sorted(self.dates, reverse=True)[:1]]
        return r


b = BaseDeLecture(["2026-10-01", "2026-10-07"])
verifier("le point de reprise se lit dans la table des mots-clés",
         (_queries.fetch_google_keywords_latest_date(b, "uid"), b.lue),
         ("2026-10-07", "google_ads_keywords"))
verifier("table vide : pas de point de reprise", _queries.fetch_google_keywords_latest_date(BaseDeLecture([]), "uid"), None)
verifier("ré-exporté par fetch_state.state",
         state.fetch_google_keywords_latest_date is _queries.fetch_google_keywords_latest_date, True)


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
sync.contenu_annonces.recuperer = lambda acces, f: ([], [])
sync.termes_recherche.recuperer = lambda acces, f: ([], [])
sync.clusters_termes.recuperer = lambda acces, f: ([], [])
for nom in ("fetch_google_ads_latest_date", "fetch_google_ads_ad_insights_latest_date",
            "fetch_google_conversions_par_action_latest_date", "fetch_google_asset_groups_latest_date",
            "fetch_google_ad_contents_latest_date", "fetch_google_search_terms_latest_date"):
    setattr(sync, nom, lambda sb, uid: None)
sync.fetch_google_keywords_latest_date = lambda sb, uid: "2026-10-07"


def faux_recuperer(acces, f):
    APPELS["fenetre"] = (f.debut, f.fin)
    return lignes, ["2026-01-01→2026-03-31 : QUOTA"]


sync.mots_cles.recuperer = faux_recuperer
sync.upsert_google_mots_cles = lambda sb, uid, rows: APPELS.setdefault("ecrit", rows)

mot = sync.recolter(None, "uid", "refresh", "123")
verifier("reprise depuis SA date − 30 jours, jusqu'à aujourd'hui",
         APPELS.get("fenetre"), (date(2026, 10, 7) - timedelta(days=30), AUJOURDHUI))
verifier("les lignes lues sont écrites", APPELS.get("ecrit"), lignes)
verifier("le mot de fin compte les lignes de mots-clés", "4 lignes mots-clés" in mot, True)
verifier("le mot de fin nomme la tranche refusée", "tranche(s) mots-clés REFUSÉE(S)" in mot, True)

APPELS.clear()
sync.recolter(None, "uid", "refresh", "123", depuis=date(2024, 1, 1))
verifier("une récolte complète (`depuis`) part de `depuis`", APPELS.get("fenetre")[0], date(2024, 1, 1))

APPELS.clear()
sync.fetch_google_keywords_latest_date = lambda sb, uid: None
sync.mots_cles.recuperer = lambda acces, f: ([], [])
sync.recolter(None, "uid", "refresh", "123")
verifier("rien de lu : aucune écriture", "ecrit" in APPELS, False)

print("\nTOUT EST VERT" if not ECHECS else f"\n{len(ECHECS)} ÉCHEC(S)")
sys.exit(1 if ECHECS else 0)
