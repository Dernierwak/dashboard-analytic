"""`/act_…/insights` SANS découpage par jour → la portée d'une PÉRIODE → meta_reach_periods."""
from __future__ import annotations

import json
from datetime import date, timedelta

from saas.data.fetch_data.sources.meta.graph_client import GRAPH, AccesMeta, pages
from saas.data.fetch_data.shared.date_ranges import Fenetre

# ── POURQUOI LA PORTÉE A SON PROPRE FICHIER, ET SA PROPRE TABLE ──────────────
#
# La portée compte des personnes UNIQUES, dédupliquées par Meta sur la période
# demandée (« saw your ads at least once », « This metric is estimated »,
# référence Insights — `BACKLOG.md`, « La portée et la fréquence du dashboard
# Meta »). La somme des portées journalières de `meta_ads_insights` est donc
# fausse dès qu'une personne revient, et la fréquence qu'on en tirerait aussi.
# Il n'y a qu'une façon de l'avoir juste : demander à Meta la période ENTIÈRE,
# sans `time_increment`. C'est ce que fait ce fichier.
#
# Le client ne déclenche rien (`CLAUDE.md` §9) : la page ne peut pas appeler
# Meta pour une période qu'on vient de choisir. On lit donc d'avance les
# périodes que le Bandeau propose, et une période sur mesure n'a pas de portée
# — l'écran le dit (`saas/web/lib/meta/portee.ts`).

# Les raccourcis du Bandeau, EN JOURS — la même liste que `RACCOURCIS` dans
# `saas/web/lib/meta/lecture.ts`. Les deux se changent ensemble : une durée
# ajoutée d'un seul côté donnerait un raccourci sans portée.
JOURS_DES_PERIODES = (7, 14, 28, 56, 84)

# Le compte, la campagne et le groupe d'annonces : les trois choses que le
# Bandeau sait filtrer. Pas l'annonce — la page ne filtre pas sur elle.
NIVEAUX = ("account", "campaign", "adset")

_CHAMPS = "reach,frequency,impressions,campaign_id,adset_id"
_CLE_OBJET = {"account": None, "campaign": "campaign_id", "adset": "adset_id"}


def periodes_fixes(fin: date) -> list[tuple[date, date]]:
    """Chaque raccourci finissant à `fin`, et la période d'avant de même durée.

    La période d'avant est celle de `periodeAvant` côté page : elle finit la
    veille du premier jour. Sans elle, la portée n'aurait pas d'écart à montrer.
    """
    vues: list[tuple[date, date]] = []
    for jours in JOURS_DES_PERIODES:
        debut = fin - timedelta(days=jours - 1)
        avant_fin = debut - timedelta(days=1)
        for periode in ((debut, fin), (avant_fin - timedelta(days=jours - 1), avant_fin)):
            if periode not in vues:
                vues.append(periode)
    return vues


def recuperer(acces: AccesMeta, fenetre: Fenetre,
              limite: int | None = None) -> tuple[list[dict], list[str]]:
    """La portée de chaque période fixe finissant à `fenetre.fin`, aux trois niveaux.

    Rend (lignes, trous). Chaque ligne est celle de Meta, avec `niveau`,
    `debut` et `fin` ajoutés. Une période refusée devient un trou nommé : les
    autres s'écrivent quand même, et celle-là reste « — » à l'écran.

    Trente appels par passage (dix périodes, trois niveaux), une fois par
    semaine. Le niveau `campaign` rend toutes les campagnes en un appel.
    """
    lignes: list[dict] = []
    trous: list[str] = []
    for debut, fin in periodes_fixes(fenetre.fin):
        for niveau in NIVEAUX:
            if limite is not None and len(lignes) >= limite:
                return lignes[:limite], trous
            params = {
                "access_token": acces.jeton, "level": niveau, "fields": _CHAMPS,
                "time_range": json.dumps({"since": debut.isoformat(), "until": fin.isoformat()}),
                "limit": 500,
            }
            lot, err = pages(f"{GRAPH}/{acces.compte}/insights", params, timeout=60)
            if err:
                trous.append(f"{niveau} {debut.isoformat()}→{fin.isoformat()} : {err}")
            lignes += [{**r, "niveau": niveau, "debut": debut.isoformat(), "fin": fin.isoformat()}
                       for r in lot]
    return lignes, trous


def _entier(v) -> int | None:
    try:
        return int(float(v)) if v not in (None, "") else None
    except (TypeError, ValueError):
        return None


def _decimal(v) -> float | None:
    try:
        return float(v) if v not in (None, "") else None
    except (TypeError, ValueError):
        return None


def lignes_portee(user_id: str, brutes: list[dict]) -> tuple[list[dict], int]:
    """Les lignes de `recuperer` → les lignes de meta_reach_periods.

    Pure, sans réseau. Rend (lignes, nombre de lignes sans identifiant).

    UN CHIFFRE ABSENT RESTE ABSENT : `reach` ou `frequency` que Meta ne rend
    pas s'écrit NULL, jamais 0 (`CLAUDE.md` §7). Une période sans diffusion,
    elle, n'a simplement pas de ligne — Meta n'en écrit pas à zéro.

    La fréquence est celle de Meta, recopiée : la recalculer (impressions ÷
    portée) donnerait un second chiffre qui divergerait du sien à l'arrondi.
    """
    sorties: list[dict] = []
    vues: set[tuple] = set()
    sans_id = 0
    for r in brutes:
        niveau = r.get("niveau")
        if niveau not in _CLE_OBJET:
            continue
        cle = _CLE_OBJET[niveau]
        objet = "" if cle is None else str(r.get(cle) or "")
        if cle is not None and not objet:
            sans_id += 1
            continue
        identite = (niveau, objet, r.get("debut"), r.get("fin"))
        if identite in vues:
            continue
        vues.add(identite)
        sorties.append({
            "user_id": user_id, "level": niveau, "object_id": objet,
            "date_start": r.get("debut"), "date_end": r.get("fin"),
            "reach": _entier(r.get("reach")),
            "frequency": _decimal(r.get("frequency")),
            "impressions": _entier(r.get("impressions")),
        })
    return sorties, sans_id
