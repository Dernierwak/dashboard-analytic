"""`FROM keyword_view` — les mots-clés × jour → google_ads_keywords.

Les chiffres du mot-clé TELS QUE GOOGLE LES COMPTE, et pas la somme de ses
termes de recherche (`termes_recherche`). Les deux ne se valent pas : le rapport
des termes ne détaille pas les termes à faible volume, si bien que leur somme
sous-estime le mot-clé. Mesuré sur la fenêtre des clusters, sans le jour en
cours (ticket 14 de la construction Google Ads) : la campagne
fr_search_ebike_erlebnis_fr fait 276 clics dans `google_ads_insights`, ses
termes détaillés n'en font que 142 (51 %) ; la campagne des marchés de Noël,
10 175 contre 9 434 (93 %).

La clé est le critère (`ad_group_criterion.criterion_id`), unique dans son
groupe d'annonces : deux mots-clés de même texte et de types de correspondance
différents restent deux lignes. C'est le même identifiant que
`keyword_criterion_id` de google_ads_search_terms, ce qui permet de poser les
termes sous leur mot-clé.
"""
from __future__ import annotations

from datetime import date

from saas.data.fetch_data.sources.google.client import AccesGoogle
from saas.data.fetch_data.sources.google.ads.fetchers._query import BASE, entetes, mesure, par_tranches, resultats_de
from saas.data.fetch_data.shared import http_client as http
from saas.data.fetch_data.shared.date_ranges import Fenetre


def tranche(
    access_token: str,
    customer_id: str,
    since: date,
    until: date,
    login_customer_id: str | None = None,
) -> tuple[list[dict], str | None]:
    """Les mots-clés × jour, demandés à Google → `lignes_de`.

    Aucun filtre sur le type de campagne, comme `termes_recherche` : la récolte
    recopie ce que Google rend, c'est la page qui choisit.
    """
    query = f"""
        SELECT
          campaign.id,
          ad_group.id,
          ad_group_criterion.criterion_id,
          ad_group_criterion.keyword.text,
          ad_group_criterion.keyword.match_type,
          segments.date,
          metrics.impressions,
          metrics.clicks,
          metrics.cost_micros,
          metrics.conversions
        FROM keyword_view
        WHERE segments.date BETWEEN '{since.isoformat()}' AND '{until.isoformat()}'
    """
    url = f"{BASE}/customers/{customer_id}/googleAds:searchStream"
    try:
        data = http.post(url, headers=entetes(access_token, login_customer_id),
                         # Le même délai que `termes_recherche` : les mots-clés
                         # sont moins nombreux que leurs termes, ce délai suffit
                         # donc a fortiori.
                         json={"query": query}, timeout=120).json()
    except Exception as e:
        return [], f"Erreur API: {e}"
    return lignes_de(data)


def _entier(v) -> int | None:
    m = mesure(v)
    return None if m is None else int(m)


def lignes_de(reponse) -> tuple[list[dict], str | None]:
    """Le seam « réponse Google → lignes à écrire », sans réseau (harnais :
    `.scratch/google-ads/harnais/14-les-chiffres-du-mot-cle/`).

    Une ligne par résultat rendu, aucune pour un jour que Google a omis (issue
    10 : avec `segments.date`, un jour tout à 0 n'est pas rendu).
    Une ligne sans campagne, groupe, critère ou jour lisible n'est pas écrite :
    ce sont les clés de l'upsert, et une clé devinée écraserait un autre
    mot-clé.
    Absence de métrique → `None`, jamais 0 (`CLAUDE.md` §7). Le coût reste en
    micros : la page le convertit, une seule fois.
    """
    resultats, err = resultats_de(reponse)
    if err:
        return [], err
    lignes = []
    for row in resultats:
        campagne = str(row.get("campaign", {}).get("id") or "")
        groupe = str(row.get("adGroup", {}).get("id") or "")
        critere_brut = row.get("adGroupCriterion", {})
        critere = str(critere_brut.get("criterionId") or "")
        jour = row.get("segments", {}).get("date") or ""
        if not (campagne and groupe and critere and jour):
            continue
        mot = critere_brut.get("keyword", {})
        m = row.get("metrics", {})
        lignes.append({
            "date_start":         jour,
            "campaign_id":        campagne,
            "ad_group_id":        groupe,
            "criterion_id":       critere,
            "keyword_text":       mot.get("text") or "",
            "keyword_match_type": mot.get("matchType") or "",
            "impressions":        _entier(m.get("impressions")),
            "clicks":             _entier(m.get("clicks")),
            "cost_micros":        _entier(m.get("costMicros")),
            "conversions":        mesure(m.get("conversions")),
        })
    return lignes, None


def recuperer(acces: AccesGoogle, fenetre: Fenetre) -> tuple[list[dict], list[str]]:
    return par_tranches(tranche, acces, fenetre)
