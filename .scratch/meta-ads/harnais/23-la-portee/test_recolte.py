"""Harnais du ticket 23 — la récolte de la portée par période (`fetchers/reach.py`).

Hors ligne : `pages` est remplacé par un faux qui note chaque appel.
    python3.12 .scratch/meta-ads/harnais/23-la-portee/test_recolte.py
(depuis la racine du dépôt).
"""
import json
import sys
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[4]))
from saas.data.fetch_data.shared.date_ranges import Fenetre  # noqa: E402
from saas.data.fetch_data.sources.meta.ads.fetchers import reach  # noqa: E402
from saas.data.fetch_data.sources.meta.graph_client import AccesMeta  # noqa: E402
from saas.data.supabase.processed_data.weekly_report.blocs.semaine import semaine_du_rapport  # noqa: E402

echecs: list[str] = []


def constat(nom: str, vrai: bool) -> None:
    print(("ok   " if vrai else "ÉCHEC ") + nom)
    if not vrai:
        echecs.append(nom)


FIN = date(2026, 10, 4)
periodes = reach.periodes_fixes(FIN)
constat("cinq raccourcis et leur période d'avant : dix périodes, toutes distinctes",
        len(periodes) == 10 and len(set(periodes)) == 10)
constat("la semaine : 28 sept. → 4 oct.", periodes[0] == (date(2026, 9, 28), FIN))
constat("sa période d'avant finit la veille de son premier jour : 21 → 27 sept.",
        periodes[1] == (date(2026, 9, 21), date(2026, 9, 27)))
constat("12 semaines : 84 jours, bornes comprises",
        (date(2026, 7, 13), FIN) in periodes and (FIN - date(2026, 7, 13)).days == 83)

# La fin des périodes est celle de la semaine mesurée, quel que soit le jour du passage.
constat("un passage le lundi (Jour de travail) finit la veille",
        semaine_du_rapport("Monday", date(2026, 10, 5)).fin == FIN)
constat("un passage le mercredi finit TOUJOURS la veille du lundi — là où la page finit",
        semaine_du_rapport("Monday", date(2026, 10, 7)).fin == FIN)

appels: list[dict] = []


def faux_pages(url, params, *, timeout, **_):
    appels.append({"url": url, **params})
    if params["level"] == "account" and json.loads(params["time_range"]) == {"since": "2026-09-21", "until": "2026-09-27"}:
        return [], "(#80000) limite de débit"
    if params["level"] == "account":
        return [{"reach": "12480", "frequency": "3.213141", "impressions": "40100"}], None
    if params["level"] == "campaign":
        return [{"campaign_id": "c1", "reach": "4000", "frequency": "2.1", "impressions": "8400"},
                {"campaign_id": "c2", "impressions": "120"},
                {"reach": "7"}], None
    return [{"campaign_id": "c1", "adset_id": "g1", "reach": "900", "frequency": "1.5", "impressions": "1350"}], None


reach.pages = faux_pages
brutes, trous = reach.recuperer(AccesMeta(jeton="EAAB-faux", compte="act_22"), Fenetre(FIN, FIN))
constat("trente appels : dix périodes, trois niveaux", len(appels) == 30)
constat("aucun appel ne découpe par jour — c'est ce qui rend la portée juste",
        all("time_increment" not in a for a in appels))
constat("chaque appel porte sa période entière",
        json.loads(appels[0]["time_range"]) == {"since": "2026-09-28", "until": "2026-10-04"})
constat("une période refusée devient un trou nommé, sans jeton", len(trous) == 1 and "EAAB" not in trous[0]
        and "2026-09-21" in trous[0])

lignes, sans_id = reach.lignes_portee("u1", brutes)
par = {(l["level"], l["object_id"], l["date_start"], l["date_end"]): l for l in lignes}
SEMAINE = ("2026-09-28", "2026-10-04")
compte = par[("account", "", *SEMAINE)]
constat("le compte : objet vide, portée entière, fréquence de Meta recopiée",
        compte["reach"] == 12480 and compte["frequency"] == 3.213141 and compte["impressions"] == 40100)
constat("une campagne sans portée rendue : NULL, jamais 0",
        par[("campaign", "c2", *SEMAINE)]["reach"] is None
        and par[("campaign", "c2", *SEMAINE)]["frequency"] is None)
constat("une ligne de campagne sans identifiant est ignorée et comptée", sans_id == 10)
constat("le groupe d'annonces se range sous son propre ID",
        par[("adset", "g1", *SEMAINE)]["reach"] == 900)
constat("la période refusée au niveau compte n'a pas de ligne compte",
        ("account", "", "2026-09-21", "2026-09-27") not in par
        and ("account", "", "2026-09-21", "2026-10-04") in par)
constat("aucune ligne en double sur la clé de la table",
        len(lignes) == len({(l["level"], l["object_id"], l["date_start"], l["date_end"]) for l in lignes}))

print()
print(f"{len(echecs)} échec(s)" if echecs else "tout passe")
sys.exit(1 if echecs else 0)
