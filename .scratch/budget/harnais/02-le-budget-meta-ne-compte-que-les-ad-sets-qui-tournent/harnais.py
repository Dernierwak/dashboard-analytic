"""Harnais du ticket 02 — le budget Meta ne compte que les ad sets qui tournent.

Exécute `budgets.recuperer` hors ligne : `pages` est remplacé par un faux qui
rend des campagnes et des ad sets écrits à la main. Aucun jeton, aucun réseau.

    python3.12 .scratch/budget/harnais/02-le-budget-meta-ne-compte-que-les-ad-sets-qui-tournent/harnais.py

Les dates « actives » sont en 2099 et les dates « terminées » en 2020 : le
harnais ne dépend pas du jour où il tourne.
"""
from __future__ import annotations

import sys
from pathlib import Path

RACINE = Path(__file__).resolve().parents[4]
sys.path.insert(0, str(RACINE))

from saas.data.fetch_data.sources.meta.ads.fetchers import budgets  # noqa: E402
from saas.data.fetch_data.sources.meta.graph_client import AccesMeta  # noqa: E402

CAMPAGNES = [
    # CBO actif : budget au niveau campagne, les ad sets ne sont pas lus.
    {"id": "c_cbo", "name": "CBO", "status": "ACTIVE", "lifetime_budget": "300000",
     "start_time": "2099-01-01T00:00:00+0100", "stop_time": "2099-01-31T00:00:00+0100"},
    # Budget sur les ad sets, tous datés : le planifié est un total connu.
    {"id": "c_datee", "name": "Datée", "status": "ACTIVE",
     "start_time": "2098-06-01T00:00:00+0200"},
    # Un ad set journalier sans fin : la campagne devient « sans fin ».
    {"id": "c_sans_fin", "name": "Sans fin", "status": "ACTIVE",
     "start_time": "2099-01-01T00:00:00+0100"},
    # Rien ne tourne : aucun planifié.
    {"id": "c_arretee", "name": "Arrêtée", "status": "PAUSED",
     "start_time": "2099-01-01T00:00:00+0100"},
]

ADSETS = {
    "c_cbo": [{"effective_status": "ACTIVE", "daily_budget": "99999"}],
    "c_datee": [
        # Actif, total : 1 000,00 CHF.
        {"effective_status": "ACTIVE", "lifetime_budget": "100000",
         "start_time": "2099-03-01T00:00:00+0100", "end_time": "2099-03-11T00:00:00+0100"},
        # Programmé (ACTIVE, début futur), journalier avec fin : 20 × 10 jours.
        {"effective_status": "ACTIVE", "daily_budget": "2000",
         "start_time": "2099-04-01T00:00:00+0200", "end_time": "2099-04-10T23:59:00+0200"},
        # En pause : ignoré.
        {"effective_status": "PAUSED", "lifetime_budget": "500000",
         "start_time": "2099-01-01T00:00:00+0100", "end_time": "2099-12-31T00:00:00+0100"},
        # Campagne en pause côté ad set : ignoré.
        {"effective_status": "CAMPAIGN_PAUSED", "daily_budget": "7000",
         "start_time": "2099-01-01T00:00:00+0100", "end_time": "2099-02-01T00:00:00+0100"},
        # Actif mais terminé : ignoré.
        {"effective_status": "ACTIVE", "lifetime_budget": "800000",
         "start_time": "2020-01-01T00:00:00+0100", "end_time": "2020-02-01T00:00:00+0100"},
    ],
    "c_sans_fin": [
        {"effective_status": "ACTIVE", "lifetime_budget": "100000",
         "start_time": "2099-02-01T00:00:00+0100", "end_time": "2099-02-11T00:00:00+0100"},
        {"effective_status": "ACTIVE", "daily_budget": "1500",
         "start_time": "2099-01-15T00:00:00+0100"},
        {"effective_status": "PAUSED", "daily_budget": "9900",
         "start_time": "2099-01-01T00:00:00+0100"},
    ],
    "c_arretee": [
        {"effective_status": "PAUSED", "daily_budget": "5000",
         "start_time": "2099-01-01T00:00:00+0100"},
    ],
}

ATTENDU = {
    "c_cbo": {"campaign_id": "c_cbo", "campaign_name": "CBO", "status": "ACTIVE",
              "start_date": "2099-01-01", "end_date": "2099-01-31",
              "daily_budget": None, "total_budget": 3000.0},
    # 1 000 (total) + 20 × 10 jours ; dates = celles des ad sets retenus.
    "c_datee": {"campaign_id": "c_datee", "campaign_name": "Datée", "status": "ACTIVE",
                "start_date": "2099-03-01", "end_date": "2099-04-10",
                "daily_budget": None, "total_budget": 1200.0},
    # Planifié inconnu : le journalier retenu seul, pas de fin, pas de total.
    "c_sans_fin": {"campaign_id": "c_sans_fin", "campaign_name": "Sans fin", "status": "ACTIVE",
                   "start_date": "2099-01-15", "end_date": None,
                   "daily_budget": 15.0, "total_budget": None},
    "c_arretee": {"campaign_id": "c_arretee", "campaign_name": "Arrêtée", "status": "PAUSED",
                  "start_date": "2099-01-01", "end_date": None,
                  "daily_budget": None, "total_budget": None},
}

appels: list[str] = []


def faux_pages(url: str, params: dict, **_):
    appels.append(url)
    cible = url.rsplit("/", 2)
    if cible[-1] == "campaigns":
        return CAMPAGNES, None
    if cible[-1] == "adsets":
        champs = set(params["fields"].split(","))
        manquants = {"effective_status", "start_time", "end_time"} - champs
        assert not manquants, f"champs d'ad set non demandés : {manquants}"
        return ADSETS[cible[-2]], None
    raise AssertionError(f"appel inattendu : {url}")


def main() -> int:
    budgets.pages = faux_pages
    rows, trous = budgets.recuperer(AccesMeta(jeton="faux", compte="act_0"))
    echecs = []
    if trous:
        echecs.append(f"trous inattendus : {trous}")
    par_id = {r["campaign_id"]: r for r in rows}
    for cid, attendu in ATTENDU.items():
        if par_id.get(cid) != attendu:
            echecs.append(f"{cid}\n   obtenu  {par_id.get(cid)}\n   attendu {attendu}")
    if any(u.endswith("/c_cbo/adsets") for u in appels):
        echecs.append("c_cbo : les ad sets d'une campagne CBO ont été lus")
    for e in echecs:
        print("ÉCHEC", e)
    print("vert" if not echecs else f"rouge — {len(echecs)} échec(s)")
    return 1 if echecs else 0


if __name__ == "__main__":
    sys.exit(main())
