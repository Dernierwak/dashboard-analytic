"""Le budget PLANIFIÉ de chaque campagne Meta (`/campaigns`, puis `/adsets` au besoin)."""
from __future__ import annotations

import math
from datetime import datetime, timezone

from saas.data.fetch_data.sources.meta.graph_client import GRAPH, AccesMeta, pages
from saas.data.fetch_data.shared.date_ranges import Fenetre

# Les ad sets qui tournent ou vont tourner. Source : référence Meta Marketing
# API, objet Ad Set (developers.facebook.com/docs/marketing-api/reference/ad-campaign/,
# lue le 2026-12-07) — `effective_status` vaut ACTIVE, PAUSED, DELETED,
# CAMPAIGN_PAUSED, ARCHIVED, IN_PROCESS ou WITH_ISSUES, « effective either
# because of its own status, or the status of its parent campaign ».
# Aucune valeur ne dit « programmé » ni « terminé » : un ad set programmé est
# ACTIVE avec un `start_time` futur, un ad set terminé est ACTIVE avec un
# `end_time` passé — d'où le test de `end_time` dans `_tourne`.
# Hypothèse (la doc ne les décrit pas) : IN_PROCESS (modification en cours de
# traitement) et WITH_ISSUES (diffusion gênée) restent des ad sets que le client
# a laissés allumés ; leur budget est toujours promis.
_STATUTS_QUI_TOURNENT = frozenset({"ACTIVE", "IN_PROCESS", "WITH_ISSUES"})

_SECONDES_PAR_JOUR = 86_400


def centimes(v) -> float | None:
    """Meta renvoie ses montants en CENTIMES, et sous forme de CHAÎNE.

    « 5000 » vaut 50,00 CHF. Sans cette division on affiche cent fois le budget
    réel — l'erreur est silencieuse et passe pour un compte très dépensier.
    On rend None quand le champ est absent : « pas de budget ici » et « budget
    à zéro » ne veulent pas dire la même chose (voir `_planifie_adset`).

    Hypothèse : la devise du compte a deux décimales. Les devises sans sous-unité
    (JPY, KRW) seraient divisées à tort — aucun compte Pulse n'en utilise
    aujourd'hui, et Meta n'expose pas le facteur dans cette réponse.
    """
    if v in (None, "", 0, "0"):
        return None
    try:
        return float(v) / 100.0
    except (TypeError, ValueError):
        return None


def _jour(v) -> str | None:
    """`start_time` de Meta est un horodatage ISO avec fuseau ; on ne garde que
    le jour, seule granularité que la frise et le prorata savent lire."""
    return str(v)[:10] if v else None


def _horodatage(v) -> datetime | None:
    """`start_time` / `end_time` de Meta (« 2026-03-01T00:00:00+0100 »)."""
    if not v:
        return None
    try:
        return datetime.fromisoformat(str(v))
    except ValueError:
        return None


def _tourne(adset: dict, maintenant: datetime) -> bool:
    """Un ad set en pause, archivé ou déjà terminé ne promet plus rien."""
    if adset.get("effective_status") not in _STATUTS_QUI_TOURNENT:
        return False
    fin = _horodatage(adset.get("end_time"))
    return fin is None or fin >= maintenant


def _planifie_adset(adset: dict) -> float | None:
    """Le budget posé chez Meta pour toute la vie de l'ad set, ou None.

    Total → le total. Journalier → journalier × ses jours, comptés sur SES
    horodatages : du 1er 00:00 au 10 23:59 font 10 jours, et du 1er 00:00 au
    11 00:00 aussi — compter des dates calendaires donnerait 11 au second.
    Journalier sans fin, ou ad set sans budget lisible → None : son planifié
    n'existe pas, et on ne l'estime pas (CLAUDE.md §7).
    """
    total = centimes(adset.get("lifetime_budget"))
    if total is not None:
        return total
    jour = centimes(adset.get("daily_budget"))
    debut = _horodatage(adset.get("start_time"))
    fin = _horodatage(adset.get("end_time"))
    if jour is None or debut is None or fin is None or fin <= debut:
        return None
    return jour * math.ceil((fin - debut).total_seconds() / _SECONDES_PAR_JOUR)


def _budget_des_adsets(token: str, campaign_id: str) -> dict | None:
    """Le planifié d'une campagne dont le budget vit sur ses ad sets.

    POURQUOI C'EST OBLIGATOIRE : quand le CBO (budget au niveau campagne) est
    désactivé — c'est le réglage par DÉFAUT sur beaucoup de comptes — la
    campagne ne porte aucun budget, il vit sur chaque ad set. Sans cette
    remontée, un compte entier affiche « 0 CHF planifié » alors qu'il dépense
    tous les jours.

    Seuls les ad sets qui tournent ou vont tourner comptent, chacun sur ses
    propres dates : additionner les pauses gonflait le planifié de budgets que
    personne ne dépensera (`.scratch/budget/map.md`, « Meta, budget sur les ad
    sets »). Les dates rendues sont celles des ad sets retenus : c'est sur
    elles que le total est promis, et `lib/budgets.ts` le proratise dessus.

    Returns: start_date, end_date, daily_budget, total_budget — ou None quand
    aucun ad set ne tourne (la campagne garde alors ses propres dates). Un ad
    set retenu sans planifié (journalier sans fin) rend la campagne « sans
    fin » : end_date et total_budget à None, daily_budget = la somme des
    journaliers retenus.
    """
    rows, err = pages(
        f"{GRAPH}/{campaign_id}/adsets",
        {"access_token": token,
         "fields": "effective_status,daily_budget,lifetime_budget,start_time,end_time",
         "limit": 200},
        timeout=30,
    )
    if err:
        # Une liste d'ad sets incomplète donne une somme trop basse : elle
        # s'écrit quand même (c'était le cas avant, en silence), mais se dit.
        print(f"    budgets meta : ad sets de la campagne {campaign_id} incomplets — {err}")
    maintenant = datetime.now(timezone.utc)
    retenus = [a for a in rows if _tourne(a, maintenant)]
    if not retenus:
        return None
    debut = min((d for d in (_jour(a.get("start_time")) for a in retenus) if d), default=None)
    planifies = [_planifie_adset(a) for a in retenus]
    if None in planifies:
        journaliers = sum(centimes(a.get("daily_budget")) or 0.0 for a in retenus)
        return {"start_date": debut, "end_date": None,
                "daily_budget": journaliers or None, "total_budget": None}
    fin = max((f for f in (_jour(a.get("end_time")) for a in retenus) if f), default=None)
    return {"start_date": debut, "end_date": fin,
            "daily_budget": None, "total_budget": sum(planifies) or None}


def _budget_de_la_campagne(campagne: dict) -> dict:
    """CBO : le budget et les dates sont ceux que la campagne déclare."""
    jour = centimes(campagne.get("daily_budget"))
    total = centimes(campagne.get("lifetime_budget"))
    return {
        "start_date":   _jour(campagne.get("start_time")),
        # stop_time absent = campagne sans fin programmée, pas « fin inconnue ».
        "end_date":     _jour(campagne.get("stop_time")),
        # Exclusifs : un lifetime_budget prime, sinon le prorata compterait
        # la même promesse deux fois.
        "daily_budget": None if total else jour,
        "total_budget": total,
    }


def recuperer(acces: AccesMeta, fenetre: Fenetre | None = None,
              limite: int | None = None) -> tuple[list[dict], list[str]]:
    """Le budget PLANIFIÉ de chaque campagne Meta, à l'instant du relevé.

    Retour : (rows, trous) — chaque row : campaign_id, campaign_name,
    status, start_date, end_date, daily_budget, total_budget.
    `end_date` None = campagne sans fin (pas de `stop_time`, ou un ad set
    journalier retenu sans `end_time`).
    """
    if not (acces.jeton and acces.compte):
        return [], ["token ou ad_account_id manquant"]
    camps, err = pages(
        f"{GRAPH}/{acces.compte}/campaigns",
        {
            "access_token": acces.jeton,
            "fields": "id,name,status,objective,daily_budget,lifetime_budget,"
                      "budget_remaining,start_time,stop_time",
            "limit": 200,
        },
        timeout=30, limite=limite,
    )
    if err and not camps:
        return [], [err]
    # Une liste de campagnes tronquée en cours de pagination s'écrit : les
    # campagnes lues ont leur budget juste. Elle se dit dans le trou rendu.
    trous = [err] if err else []

    rows: list[dict] = []
    for c in camps:
        cid = str(c.get("id") or "")
        if not cid:
            continue
        budget = _budget_de_la_campagne(c)
        if budget["daily_budget"] is None and budget["total_budget"] is None:
            # Budget par ad set (CBO désactivé) — un appel de plus par campagne,
            # et c'est le seul moyen de connaître la promesse.
            budget = _budget_des_adsets(acces.jeton, cid) or budget
        rows.append({
            "campaign_id":   cid,
            "campaign_name": c.get("name", ""),
            "status":        c.get("status") or c.get("effective_status") or "",
            **budget,
        })
    return rows, trous
