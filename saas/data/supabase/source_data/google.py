"""Les données sources Google : Google Ads et GA4.

Les fichiers d'API Google (`fetch_data/sources/google/`) LISENT et ne touchent jamais
Supabase ; tout ce qui écrit vit ici.
"""
from __future__ import annotations

from datetime import datetime, timezone

from supabase import Client


# ── Google Ads ────────────────────────────────────────────────────────────────

def upsert_google_ads(supabase: Client, user_id: str, rows: list[dict]) -> None:
    """Upsert google_ads_insights.
    Chaque row attend : campaign_id, campaign_name, date_start (YYYY-MM-DD),
    impressions, clicks, cost_micros, conversions, ctr, avg_cpc_micros, et
    advertising_channel_type, conversions_value, all_conversions,
    view_through_conversions (`campaigns.lignes_de`).
    Conflict sur (user_id, date_start, campaign_id) : 1 ligne par campagne × jour.

    Les quatre dernières passent telles quelles, `None` compris : une colonne
    que Google n'a pas rendue s'écrit NULL, jamais 0 (`CLAUDE.md` §7). Les
    clés sont posées sur CHAQUE ligne, même vides — PostgREST refuse un lot
    dont les lignes n'ont pas les mêmes clés (PGRST102).
    """
    if not rows:
        return
    seen = set()
    records = []
    for r in rows:
        key = (r.get("date_start"), str(r.get("campaign_id", "")))
        if key in seen:
            continue
        seen.add(key)
        records.append({
            "user_id":        user_id,
            "date_start":     r.get("date_start"),
            "campaign_id":    str(r.get("campaign_id", "")),
            "campaign_name":  r.get("campaign_name", ""),
            "impressions":    int(r.get("impressions") or 0),
            "clicks":         int(r.get("clicks") or 0),
            "conversions":    float(r.get("conversions") or 0),
            "cost_micros":    int(r.get("cost_micros") or 0),
            "ctr":            float(r.get("ctr") or 0),
            "avg_cpc_micros": int(r.get("avg_cpc_micros") or 0),
            "advertising_channel_type": r.get("advertising_channel_type"),
            "conversions_value":        r.get("conversions_value"),
            "all_conversions":          r.get("all_conversions"),
            "view_through_conversions": r.get("view_through_conversions"),
        })
    supabase.table("google_ads_insights").upsert(
        records, on_conflict="user_id,date_start,campaign_id"
    ).execute()


def upsert_google_ads_ad_insights(supabase: Client, user_id: str, rows: list[dict]) -> None:
    """Upsert google_ads_ad_insights (détail annonce × jour, pour le drill-down).
    Conflict sur (user_id, date_start, ad_id) : 1 ligne par annonce × jour.
    """
    if not rows:
        return
    seen = set()
    records = []
    for r in rows:
        key = (r.get("date_start"), str(r.get("ad_id", "")))
        if key in seen:
            continue
        seen.add(key)
        records.append({
            "user_id":       user_id,
            "date_start":    r.get("date_start"),
            "campaign_id":   str(r.get("campaign_id", "")),
            "campaign_name": r.get("campaign_name", ""),
            "ad_group_id":   str(r.get("ad_group_id", "")),
            "ad_group_name": r.get("ad_group_name", ""),
            "ad_id":         str(r.get("ad_id", "")),
            "ad_name":       r.get("ad_name", ""),
            "impressions":   int(r.get("impressions") or 0),
            "clicks":        int(r.get("clicks") or 0),
            "cost_micros":   int(r.get("cost_micros") or 0),
            "conversions":   float(r.get("conversions") or 0),
        })
    supabase.table("google_ads_ad_insights").upsert(
        records, on_conflict="user_id,date_start,ad_id"
    ).execute()


def upsert_google_conversion_actions(supabase: Client, user_id: str, rows: list[dict]) -> None:
    """Upsert google_ads_conversion_actions (`conversion_actions.actions_de`).
    Conflict sur (user_id, conversion_action_id) : les réglages ACTUELS de
    chaque action, réécrits à chaque passage. `None` reste NULL : un réglage
    non lu ne se devine pas.
    """
    if not rows:
        return
    par_id = {}
    for r in rows:
        aid = str(r.get("conversion_action_id", ""))
        par_id[aid] = {
            "user_id":                  user_id,
            "conversion_action_id":     aid,
            "name":                     r.get("name", ""),
            "category":                 r.get("category"),
            "status":                   r.get("status"),
            "always_use_default_value": r.get("always_use_default_value"),
            "default_value":            r.get("default_value"),
            "currency_code":            r.get("currency_code"),
        }
    supabase.table("google_ads_conversion_actions").upsert(
        list(par_id.values()), on_conflict="user_id,conversion_action_id"
    ).execute()


# Une récolte complète (37 mois × campagnes × actions) peut porter des dizaines
# de milliers de lignes : un seul POST de cette taille risque le délai de
# PostgREST. 1 000 = la taille de page que PostgREST rend déjà.
_LOT_ECRITURE = 1000


def upsert_google_conversions_par_action(supabase: Client, user_id: str, rows: list[dict]) -> None:
    """Upsert google_ads_conversions_by_action (`conversions_par_action.lignes_de`).
    Conflict sur (user_id, date_start, campaign_id, conversion_action_id).
    Conversions et valeur passent telles quelles, `None` compris (`CLAUDE.md` §7).
    """
    if not rows:
        return
    seen = set()
    records = []
    for r in rows:
        key = (r.get("date_start"), str(r.get("campaign_id", "")), str(r.get("conversion_action_id", "")))
        if key in seen:
            continue
        seen.add(key)
        records.append({
            "user_id":              user_id,
            "date_start":           key[0],
            "campaign_id":          key[1],
            "conversion_action_id": key[2],
            "conversions":          r.get("conversions"),
            "conversions_value":    r.get("conversions_value"),
        })
    for i in range(0, len(records), _LOT_ECRITURE):
        supabase.table("google_ads_conversions_by_action").upsert(
            records[i:i + _LOT_ECRITURE],
            on_conflict="user_id,date_start,campaign_id,conversion_action_id",
        ).execute()


def upsert_google_groupes_elements(supabase: Client, user_id: str, rows: list[dict]) -> None:
    """Upsert google_ads_asset_group_insights (`groupes_elements.lignes_de`).
    Conflict sur (user_id, date_start, asset_group_id) : 1 ligne par Groupe
    d'éléments × jour. Les mesures passent telles quelles, `None` compris :
    une métrique que Google n'a pas rendue s'écrit NULL, jamais 0 (`CLAUDE.md` §7).
    """
    if not rows:
        return
    seen = set()
    records = []
    for r in rows:
        key = (r.get("date_start"), str(r.get("asset_group_id", "")))
        if key in seen:
            continue
        seen.add(key)
        records.append({
            "user_id":           user_id,
            "date_start":        key[0],
            "campaign_id":       str(r.get("campaign_id", "")),
            "asset_group_id":    key[1],
            "asset_group_name":  r.get("asset_group_name", ""),
            "impressions":       r.get("impressions"),
            "clicks":            r.get("clicks"),
            "cost_micros":       r.get("cost_micros"),
            "conversions":       r.get("conversions"),
            "conversions_value": r.get("conversions_value"),
        })
    for i in range(0, len(records), _LOT_ECRITURE):
        supabase.table("google_ads_asset_group_insights").upsert(
            records[i:i + _LOT_ECRITURE],
            on_conflict="user_id,date_start,asset_group_id",
        ).execute()


def upsert_google_termes_recherche(supabase: Client, user_id: str, rows: list[dict]) -> None:
    """Upsert google_ads_search_terms (`termes_recherche.lignes_de`).
    Conflict sur (user_id, date_start, ad_group_id, search_term,
    keyword_criterion_id, search_term_match_type) : un terme apparié par deux
    mots-clés reste deux lignes. Les mesures passent telles quelles, `None`
    compris (`CLAUDE.md` §7).
    """
    if not rows:
        return
    seen = set()
    records = []
    for r in rows:
        key = (r.get("date_start"), str(r.get("ad_group_id", "")), r.get("search_term", ""),
               r.get("keyword_criterion_id", ""), r.get("search_term_match_type", ""))
        if key in seen:
            continue
        seen.add(key)
        records.append({
            "user_id":                user_id,
            "date_start":             key[0],
            "campaign_id":            str(r.get("campaign_id", "")),
            "ad_group_id":            key[1],
            "ad_group_name":          r.get("ad_group_name", ""),
            "search_term":            key[2],
            "keyword_criterion_id":   key[3],
            "keyword_text":           r.get("keyword_text", ""),
            "keyword_match_type":     r.get("keyword_match_type", ""),
            "search_term_match_type": key[4],
            "impressions":            r.get("impressions"),
            "clicks":                 r.get("clicks"),
            "cost_micros":            r.get("cost_micros"),
            "conversions":            r.get("conversions"),
        })
    for i in range(0, len(records), _LOT_ECRITURE):
        supabase.table("google_ads_search_terms").upsert(
            records[i:i + _LOT_ECRITURE],
            on_conflict="user_id,date_start,ad_group_id,search_term,keyword_criterion_id,search_term_match_type",
        ).execute()


def upsert_google_mots_cles(supabase: Client, user_id: str, rows: list[dict]) -> None:
    """Upsert google_ads_keywords (`mots_cles.lignes_de`).
    Conflict sur (user_id, campaign_id, ad_group_id, criterion_id, date_start) :
    une ligne par mot-clé × jour. Le recouvrement de 30 jours la réécrit donc au
    lieu de l'additionner. Les mesures passent telles quelles, `None` compris
    (`CLAUDE.md` §7).
    """
    if not rows:
        return
    seen = set()
    records = []
    for r in rows:
        key = (str(r.get("campaign_id", "")), str(r.get("ad_group_id", "")),
               str(r.get("criterion_id", "")), r.get("date_start"))
        if key in seen:
            continue
        seen.add(key)
        records.append({
            "user_id":            user_id,
            "campaign_id":        key[0],
            "ad_group_id":        key[1],
            "criterion_id":       key[2],
            "date_start":         key[3],
            "keyword_text":       r.get("keyword_text", ""),
            "keyword_match_type": r.get("keyword_match_type", ""),
            "impressions":        r.get("impressions"),
            "clicks":             r.get("clicks"),
            "cost_micros":        r.get("cost_micros"),
            "conversions":        r.get("conversions"),
        })
    for i in range(0, len(records), _LOT_ECRITURE):
        supabase.table("google_ads_keywords").upsert(
            records[i:i + _LOT_ECRITURE],
            on_conflict="user_id,campaign_id,ad_group_id,criterion_id,date_start",
        ).execute()


def upsert_google_clusters_termes(supabase: Client, user_id: str, rows: list[dict]) -> None:
    """Upsert google_ads_search_term_clusters (`clusters_termes.lignes_de`).
    Conflict sur (user_id, campaign_id, cluster_id) : une ligne par niveau
    (campagne, ou `""` pour le compte) × cluster, réécrite à chaque passage avec
    sa fenêtre de 90 jours. Un cluster absent du dernier passage garde sa ligne
    et son ancienne fenêtre : la page ne lit que la fenêtre la plus récente de
    chaque niveau, rien n'est effacé. Aucune colonne de coût (Google le refuse,
    carte issue 19). Les mesures passent telles quelles, `None` compris
    (`CLAUDE.md` §7).
    """
    if not rows:
        return
    par_cle = {}
    for r in rows:
        key = (str(r.get("campaign_id", "")), str(r.get("cluster_id", "")))
        par_cle[key] = {
            "user_id":        user_id,
            "campaign_id":    key[0],
            "cluster_id":     key[1],
            "category_label": r.get("category_label", ""),
            "impressions":    r.get("impressions"),
            "clicks":         r.get("clicks"),
            "conversions":    r.get("conversions"),
            "terms":          r.get("terms") or [],
            "window_start":   r.get("window_start"),
            "window_end":     r.get("window_end"),
        }
    records = list(par_cle.values())
    for i in range(0, len(records), _LOT_ECRITURE):
        supabase.table("google_ads_search_term_clusters").upsert(
            records[i:i + _LOT_ECRITURE],
            on_conflict="user_id,campaign_id,cluster_id",
        ).execute()



def upsert_google_contenu_annonces(supabase: Client, user_id: str, rows: list[dict]) -> None:
    """Upsert google_ads_ad_contents (`contenu_annonces.recuperer`).
    Conflict sur (user_id, ad_id) : une ligne par annonce, son contenu tel que
    Google l'a rendu au dernier passage. Les éléments sont UNE colonne jsonb
    réécrite en entier : une annonce passée de 15 titres à 10 ne garde aucun
    rang périmé, sans DELETE (`CLAUDE.md` §7). `recolte_le` est écrit à chaque
    passage — le DEFAULT ne jouerait qu'à la première insertion.
    """
    if not rows:
        return
    lu_le = datetime.now(timezone.utc).isoformat()
    par_id = {}
    for r in rows:
        aid = str(r.get("ad_id", ""))
        par_id[aid] = {
            "user_id":             user_id,
            "ad_id":               aid,
            "ad_type":             r.get("ad_type"),
            "montage":             r.get("montage"),
            "final_urls":          r.get("final_urls") or [],
            "path1":               r.get("path1"),
            "path2":               r.get("path2"),
            "business_name":       r.get("business_name"),
            "call_to_action_text": r.get("call_to_action_text"),
            "elements":            r.get("elements") or [],
            "recolte_le":          lu_le,
        }
    records = list(par_id.values())
    for i in range(0, len(records), _LOT_ECRITURE):
        supabase.table("google_ads_ad_contents").upsert(
            records[i:i + _LOT_ECRITURE], on_conflict="user_id,ad_id"
        ).execute()

def upsert_google_campaign_statuses(supabase: Client, user_id: str, status_map: dict) -> None:
    """status_map : {campaign_id: (campaign_name, effective_status, start, end)}

    `end` à None veut dire « déclarée sans date de fin » : la sentinelle 2037
    de Google est déjà normalisée à la récolte.
    """
    if not status_map:
        return
    records = []
    for cid, v in status_map.items():
        cname, status = v[0], v[1]
        debut = v[2] if len(v) > 2 else None
        fin = v[3] if len(v) > 3 else None
        records.append({
            "user_id": user_id,
            "campaign_id": str(cid),
            "campaign_name": cname,
            "effective_status": status or None,
            "start_date": debut,
            "end_date": fin,
        })
    if records:
        supabase.table("google_campaign_config").upsert(
            records, on_conflict="user_id,campaign_id"
        ).execute()



# ── Google Analytics 4 ────────────────────────────────────────────────────────

def upsert_ga4_insights(supabase: Client, user_id: str, rows: list[dict]) -> None:
    """Upsert ga4_insights.
    Chaque row : date (YYYY-MM-DD), source, medium, campaign (utm), sessions,
    conversions, revenue. Conflict (user_id, date, source, medium, campaign).
    Fallback ancien schéma (sans campaign) si la migration ga4_events.sql
    n'est pas encore passée.
    """
    if not rows:
        return
    seen = set()
    records = []
    for r in rows:
        key = (r.get("date"), r.get("source", ""), r.get("medium", ""), r.get("campaign", ""))
        if key in seen:
            continue
        seen.add(key)
        records.append({
            "user_id":     user_id,
            "date":        r.get("date"),
            "source":      r.get("source", "") or "",
            "medium":      r.get("medium", "") or "",
            "campaign":    r.get("campaign", "") or "",
            "sessions":    int(r.get("sessions") or 0),
            "conversions": float(r.get("conversions") or 0),
            "revenue":     float(r.get("revenue") or 0),
        })
    try:
        supabase.table("ga4_insights").upsert(
            records, on_conflict="user_id,date,source,medium,campaign"
        ).execute()
    except Exception:
        # Ancien schéma : pas de colonne campaign → on agrège par (source, medium)
        legacy: dict = {}
        for rec in records:
            k = (rec["date"], rec["source"], rec["medium"])
            cur = legacy.setdefault(k, {**rec})
            if cur is not rec:
                cur["sessions"] += rec["sessions"]
                cur["conversions"] += rec["conversions"]
                cur["revenue"] += rec["revenue"]
        for rec in legacy.values():
            rec.pop("campaign", None)
        supabase.table("ga4_insights").upsert(
            list(legacy.values()), on_conflict="user_id,date,source,medium"
        ).execute()


def upsert_ga4_events(supabase: Client, user_id: str, rows: list[dict]) -> None:
    """Upsert ga4_events (funnel par événement × jour × source/medium/campagne).
    Conflict (user_id, date, source, medium, campaign, event_name).
    Silencieux si la table n'existe pas encore (migration non passée).
    """
    if not rows:
        return
    seen = set()
    records = []
    for r in rows:
        key = (r.get("date"), r.get("source", ""), r.get("medium", ""),
               r.get("campaign", ""), r.get("event_name", ""))
        if key in seen:
            continue
        seen.add(key)
        records.append({
            "user_id":     user_id,
            "date":        r.get("date"),
            "source":      r.get("source", "") or "",
            "medium":      r.get("medium", "") or "",
            "campaign":    r.get("campaign", "") or "",
            "event_name":  r.get("event_name", "") or "",
            "event_count": int(r.get("event_count") or 0),
            "event_value": float(r.get("event_value") or 0),
        })
    supabase.table("ga4_events").upsert(
        records, on_conflict="user_id,date,source,medium,campaign,event_name"
    ).execute()


# Ce que PostgREST répond quand la colonne visée n'existe pas. Deux codes, et
# ils ne veulent pas dire la même chose :
#  · PGRST204 — « Could not find the '<col>' column of '<table>' in the schema
#    cache ». C'est PostgREST qui refuse AVANT d'envoyer quoi que ce soit à
#    Postgres, sur la foi de son cache de schéma. C'est le code qu'on voit quand
#    la migration n'a jamais été jouée.
#  · 42703 — `undefined_column`, le code SQLSTATE de Postgres lui-même
#    (postgresql.org/docs/current/errcodes-appendix.html). C'est celui qui sort
#    quand le cache de PostgREST est en avance sur la base réelle.
# Les deux se traduisent par la même phrase pour David : la migration n'est pas
# passée. Mais il faut les distinguer de TOUT LE RESTE — un réseau coupé, une
# clé expirée, un jsonb trop gros — qui n'a rien à voir et qui se réparait
# jusqu'ici en silence, c'est-à-dire jamais.
_COLONNE_ABSENTE = ("PGRST204", "42703")


def upsert_ga4_event_catalog(supabase: Client, user_id: str, evenements: list[dict],
                             maj: str) -> str | None:
    """Remplace le catalogue des événements GA4 de la propriété.

    ON REMPLACE, ON NE FUSIONNE PAS : le catalogue dit ce que la propriété émet
    AUJOURD'HUI. Fusionner ferait survivre à l'écran un événement retiré du site
    il y a six mois, que le client pourrait encore cocher — et qui ne
    remonterait jamais aucune ligne.

    NE LÈVE JAMAIS, MAIS NE SE TAIT PLUS. La récolte ne doit pas échouer pour un
    cache — c'était déjà la règle, et elle ne change pas. Ce qui change, c'est
    qu'un `except: pass` rendait l'échec INVISIBLE : une colonne absente, et la
    récolte annonçait « terminé » sans avoir rien écrit. Le retour porte
    désormais la raison, en clair, pour que l'appelant la journalise.

    Returns: None si le catalogue a bien été écrit, sinon la phrase à afficher.
    """
    try:
        res = (
            supabase.table("profiles")
            .update({"ga4_event_catalog": {"maj": maj, "evenements": evenements or []}})
            .eq("id", user_id)
            .execute()
        )
    except Exception as e:
        code = str(getattr(e, "code", "") or "")
        # supabase-py n'expose pas `code` sur toutes les versions : le message
        # porte alors le code en clair. On regarde les deux plutôt que de faire
        # confiance à l'attribut.
        texte = str(e)
        if code in _COLONNE_ABSENTE or any(c in texte for c in _COLONNE_ABSENTE):
            return ("catalogue NON écrit : la colonne profiles.ga4_event_catalog "
                    "n'existe pas — la migration saas/data/supabase/migrations/"
                    "000_run_me_all.sql n'a pas été jouée sur cette base")
        return f"catalogue NON écrit : {texte}"

    # UN UPDATE QUI NE TOUCHE AUCUNE LIGNE NE LÈVE PAS. C'est le piège RLS
    # documenté dans CLAUDE.md : une politique qui refuse l'écriture ne renvoie
    # pas d'erreur, elle renvoie zéro ligne. Le worker passe par la clé service
    # et ne devrait jamais tomber ici ; l'ancien chemin Streamlit, lui, écrivait
    # sous la session de l'utilisateur — et un refus y était parfaitement muet.
    if not (getattr(res, "data", None) or []):
        return ("catalogue NON écrit : aucune ligne profiles touchée pour cet "
                "utilisateur (ligne absente, ou écriture refusée par RLS)")
    return None
