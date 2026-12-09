"""La récolte Google Ads d'un compte : l'ordre des appels, et ce qui s'écrit.

Les appels vivent un par fichier dans ce dossier (`budgets`, `statuts`,
`changements`, `insights_campagnes`, `insights_annonces`, `actions_conversion`,
`conversions_par_action`, `groupes_elements`, `contenu_annonces`,
`termes_recherche`, `mots_cles`, `clusters_termes`) ; les écritures dans
`saas/data/supabase/source_data/`.
"""
from __future__ import annotations

from datetime import date, timedelta

from saas.data.supabase.source_data.google import (
    upsert_google_ads, upsert_google_ads_ad_insights, upsert_google_campaign_statuses,
    upsert_google_conversion_actions, upsert_google_conversions_par_action,
    upsert_google_clusters_termes, upsert_google_contenu_annonces, upsert_google_groupes_elements,
    upsert_google_mots_cles, upsert_google_termes_recherche,
)
from saas.data.supabase.source_data.couverture import avancer_couverture
from saas.data.supabase.source_data.platform import journal_changements, photo_budget
from saas.data.fetch_data.sources.google.client import AccesGoogle
from saas.data.fetch_data.sources.google.ads.fetchers import (
    ads as insights_annonces,
    budgets,
    campaigns as insights_campagnes,
    changes as changements,
    clusters_termes,
    contenu_annonces,
    conversion_actions as actions_conversion,
    conversions_par_action,
    groupes_elements,
    mots_cles,
    statuses as statuts,
    termes_recherche,
)
from saas.data.fetch_data.sources.google.auth.oauth import get_access_token_from_refresh
from saas.data.fetch_data.shared.date_ranges import Fenetre, depart_recolte
from saas.data.supabase.processed_data import term_positions
from saas.data.supabase.fetch_state.state import (
    fetch_google_ad_contents_latest_date, fetch_google_ads_ad_insights_latest_date,
    fetch_google_ads_latest_date,
    fetch_google_asset_groups_latest_date, fetch_google_conversions_par_action_latest_date,
    fetch_google_keywords_latest_date, fetch_google_search_terms_latest_date,
)

# LES DEUX RÉGIES N'OUBLIENT PAS À LA MÊME VITESSE, ET UNE SEULE CONSTANTE POUR
# LES DEUX FAISAIT PERDRE À META CE QUE GOOGLE NE PEUT PAS DONNER.
#
# Google — 30 jours, et c'est écrit noir sur blanc. La doc de `change_event`
# pose trois contraintes : « The date range must be within the past 30 days »,
# la liste DOIT être filtrée par date, et la requête DOIT porter un `LIMIT` d'au
# plus 10 000 lignes. Les trois sont tenues dans `changements.fetch_campaign_changes`. Une
# fenêtre plus large ne rogne pas le résultat : elle fait rejeter la requête
# ENTIÈRE — zéro changement au lieu de trente jours. Et ce qui sort par le fond
# ne revient jamais, donc plus une première récolte tarde, plus l'historique est
# définitivement perdu.
# https://developers.google.com/google-ads/api/docs/change-event
#
# Meta — 180 jours : `_CHANGES_JOURS_META`, avec sa source, dans
# `meta/ads/sync.py`.
#
# La fenêtre est redemandée EN ENTIER à chaque passage, jamais depuis le
# dernier connu : c'est ce qui rattrape un worker à l'arrêt. L'écriture est
# idempotente — `platform_changes` est upserté sur `change_id`.
_CHANGES_JOURS_GOOGLE = 30

# ── LE RECOUVREMENT — pourquoi on relit des jours déjà connus : pavé « LE
# RECOUVREMENT » de `socle/date_ranges.py`. Ce qui est propre à Google :
#
# Google — 30 jours, et là aussi le chiffre vient de la doc, pas du doigt
# mouillé. Deux raisons qui s'additionnent :
#  · la fenêtre de conversion. « If you don't customize the click-through
#    conversion window when you create a new conversion, the default window is
#    30 days » — une conversion peut donc arriver trente jours après le clic et
#    se poser sur le jour du CLIC — et `metrics.conversions` est une colonne
#    de google_ads_insights.
#  · la fraîcheur. Clics, impressions et coût sont rafraîchis toutes les heures
#    (« 1-hour data freshness SLO »), mais les conversions non-dernier-clic —
#    c'est-à-dire l'attribution data-driven, devenue le défaut — ne sont
#    rafraîchies qu'UNE FOIS PAR SEMAINE, « 3:00 PM Monday » heure de San
#    Francisco. Avec une récolte hebdomadaire et un recouvrement de deux jours,
#    un jour lu juste avant le rafraîchissement ne verrait jamais sa vraie
#    valeur. Google prévient d'ailleurs que « your reporting metrics may
#    occasionally be updated one or more days after an event occurs ».
# https://support.google.com/google-ads/answer/3123169
# https://support.google.com/google-ads/answer/2544985
_RECOUVREMENT_JOURS_GOOGLE = 30


def _rien(_etape: str) -> None:
    return None


def recolter(sb, uid, refresh, customer_id, note=_rien, depuis: date | None = None) -> str:
    """La récolte Google Ads d'un compte → le mot de fin du canal.

    `depuis` (récolte complète) remplace le point de reprise des INSIGHTS
    seulement. `change_event`, lui, garde sa fenêtre de 30 jours : une fenêtre
    plus large y fait REJETER LA REQUÊTE ENTIÈRE au lieu de la tronquer — un
    départ global fabriquerait la panne que `_CHANGES_JOURS_GOOGLE` raconte.
    """
    note("jeton")
    access = get_access_token_from_refresh(refresh)
    if not access:
        return "google: token invalide"
    acces = AccesGoogle(jeton=access, client=customer_id)
    # Date locale, comme Meta (`sources/meta/ads/sync.py`) et GA4 : la page
    # compte en UTC (`lib/google/donnees.ts`, `toISOString`), mais la récolte
    # tourne sur un runner GitHub Actions `ubuntu-latest`, dont l'horloge est
    # en UTC et que `weekly-fetch.yml` ne change pas — les deux dates sont la
    # même. Seul un lancement à la main sur une machine hors UTC décalerait le
    # « jour en cours » d'un jour autour de minuit.
    today = date.today()
    note("budgets")
    photo_budget(sb, uid, "google",
                 lambda: budgets.recuperer(acces), today)

    # Les statuts remontent AVANT le test de fraîcheur : ils portent les noms de
    # campagnes, et sans eux `change_event` ne rendrait que des noms de
    # ressources — « customers/…/campaigns/456 » n'est pas une phrase.
    note("statuts")
    smap, _ = statuts.fetch_campaign_statuses(access, customer_id)
    noms = {cid: v[0] for cid, v in (smap or {}).items()}
    note("changements")
    fenetre_journal = Fenetre(today - timedelta(days=_CHANGES_JOURS_GOOGLE), today)
    if journal_changements(sb, uid, "google", lambda: changements.recuperer(
            acces, fenetre_journal, noms_campagnes=noms)):
        # Trente jours seulement : un compte resté plus longtemps sans passage
        # a un trou avant, et `etendre` repart alors de ce début-là.
        avancer_couverture(sb, uid, ("google", "journal"), fenetre_journal, [])

    note("insights")
    since = depuis or depart_recolte(fetch_google_ads_latest_date(sb, uid),
                                     today, _RECOUVREMENT_JOURS_GOOGLE)
    # Même disparition que côté Meta : plus de raccourci « à jour ». Les statuts
    # qu'il upsertait au passage sont écrits en fin de fonction de toute façon.
    rows, trous = insights_campagnes.recuperer(acces, Fenetre(since, today))
    if rows:
        upsert_google_ads(sb, uid, rows)
    # Les insights de CAMPAGNE seulement : le détail par annonce (`trous_ad`,
    # plus bas) ne fait pas les totaux de la semaine.
    avancer_couverture(sb, uid, ("google", "insights"), Fenetre(since, today), trous)
    if smap:
        upsert_google_campaign_statuses(sb, uid, smap)

    # Détail par annonce (drill-down campagne → groupe → annonce), table à
    # part : sa fraîcheur se déduit d'elle-même, pas de google_ads_insights —
    # les deux récoltes ne sont pas à la même profondeur tant que l'une des
    # deux n'a jamais tourné (voir fetch_google_ads_ad_insights_latest_date).
    note("détail annonces")
    since_ad = depuis or depart_recolte(fetch_google_ads_ad_insights_latest_date(sb, uid),
                                        today, _RECOUVREMENT_JOURS_GOOGLE)
    ad_rows, trous_ad = insights_annonces.recuperer(acces, Fenetre(since_ad, today))
    if ad_rows:
        upsert_google_ads_ad_insights(sb, uid, ad_rows)

    # La règle « sans valeur » de la page (spec, § « Les conversions et leur
    # valeur ») : les réglages des actions, relus en entier (ce sont des
    # réglages actuels), puis quelles actions ont converti, par campagne et par
    # jour. Même recouvrement que les insights — ce sont les mêmes conversions,
    # datées au clic, qui bougent pendant 30 jours.
    note("actions de conversion")
    actions, err_actions = actions_conversion.recuperer(acces)
    if actions:
        upsert_google_conversion_actions(sb, uid, actions)
    note("conversions par action")
    since_ca = depuis or depart_recolte(fetch_google_conversions_par_action_latest_date(sb, uid),
                                        today, _RECOUVREMENT_JOURS_GOOGLE)
    ca_rows, trous_ca = conversions_par_action.recuperer(acces, Fenetre(since_ca, today))
    if ca_rows:
        upsert_google_conversions_par_action(sb, uid, ca_rows)

    # Les Groupes d'éléments PMax : Google ne rend aucune ligne PMax dans
    # `ad_group_ad` (carte, issue 01), c'est le seul détail d'une campagne
    # Performance Max. Sa propre reprise, même recouvrement : ce sont les mêmes
    # conversions, datées au clic, qui bougent pendant 30 jours.
    note("groupes d'éléments")
    since_ag = depuis or depart_recolte(fetch_google_asset_groups_latest_date(sb, uid),
                                        today, _RECOUVREMENT_JOURS_GOOGLE)
    ag_rows, trous_ag = groupes_elements.recuperer(acces, Fenetre(since_ag, today))
    if ag_rows:
        upsert_google_groupes_elements(sb, uid, ag_rows)

    # Ce que contient chaque annonce (le Panneau latéral, « Lire »). Ce n'est
    # pas une mesure : relu à chaque passage pour les annonces qui ont diffusé
    # depuis la dernière lecture − 30 jours, le même recouvrement que le détail
    # par annonce, si bien qu'une annonce dont les chiffres changent encore a
    # aussi son contenu à jour. Une annonce modifiée puis arrêtée garde le
    # contenu de sa dernière lecture (`recolte_le` le date dans le panneau).
    note("contenu des annonces")
    since_co = depuis or depart_recolte(fetch_google_ad_contents_latest_date(sb, uid),
                                        today, _RECOUVREMENT_JOURS_GOOGLE)
    co_rows, trous_co = contenu_annonces.recuperer(acces, Fenetre(since_co, today))
    if co_rows:
        upsert_google_contenu_annonces(sb, uid, co_rows)
    inconnus = contenu_annonces.montages_inconnus(co_rows)

    # Les termes de recherche Search, sous leur mot-clé déclencheur (module
    # « Groupes de termes »). Sa propre reprise, même recouvrement : ce sont les
    # mêmes conversions, datées au clic, qui bougent pendant 30 jours.
    note("termes de recherche")
    since_st = depuis or depart_recolte(fetch_google_search_terms_latest_date(sb, uid),
                                        today, _RECOUVREMENT_JOURS_GOOGLE)
    st_rows, trous_st = termes_recherche.recuperer(acces, Fenetre(since_st, today))
    if st_rows:
        upsert_google_termes_recherche(sb, uid, st_rows)

    # Les chiffres du mot-clé tels que Google les compte : la somme de ses
    # termes les sous-estime (ticket 14, `mots_cles`). Sa propre reprise, même
    # recouvrement : mêmes conversions, datées au clic, qui bougent 30 jours.
    note("mots-clés")
    since_kw = depuis or depart_recolte(fetch_google_keywords_latest_date(sb, uid),
                                        today, _RECOUVREMENT_JOURS_GOOGLE)
    kw_rows, trous_kw = mots_cles.recuperer(acces, Fenetre(since_kw, today))
    if kw_rows:
        upsert_google_mots_cles(sb, uid, kw_rows)

    # Les Clusters de Google (mode « Clusters » du même module) : pas de série
    # par jour sans une requête par cluster (carte, issue 19), donc toujours les
    # 90 derniers jours pleins, relus en entier — `depuis` n'y change rien.
    note("clusters de Google")
    cl_rows, trous_cl = clusters_termes.recuperer(acces, clusters_termes.fenetre_de(today))
    if cl_rows:
        upsert_google_clusters_termes(sb, uid, cl_rows)
    # Les positions de la carte, tirées des clusters qu'on vient d'écrire
    # (ticket 16) : un calcul, pas une récolte, d'où `processed_data/`.
    mot_carte = term_positions.ecrire(sb, uid, cl_rows)

    mot = (f"google: {len(rows)} lignes, {len(ad_rows)} lignes annonces, "
           f"{len(actions)} actions de conversion, {len(ca_rows)} lignes par action, "
           f"{len(ag_rows)} lignes groupes d'éléments, {len(st_rows)} lignes termes de recherche, "
           f"{len(kw_rows)} lignes mots-clés, "
           f"{len(cl_rows)} clusters de Google, {len(co_rows)} contenus d'annonces")
    if inconnus:
        # Signalé, pas tu : le panneau de ces annonces dit que Pulse ne sait pas
        # les lire, et ce mot dit combien il y en a.
        mot += f" ({inconnus} montage(s) que Pulse ne lit pas)"
    if err_actions:
        print(f"    google: actions de conversion refusées : {err_actions}")
        mot += f" · actions de conversion REFUSÉES : {err_actions}"
    for quoi, liste in (("campagnes", trous), ("annonces", trous_ad), ("par action", trous_ca),
                        ("groupes d'éléments", trous_ag), ("termes de recherche", trous_st),
                        ("mots-clés", trous_kw),
                        ("clusters", trous_cl), ("contenus d'annonces", trous_co)):
        if liste:
            print(f"    google: {len(liste)} tranche(s) {quoi} refusée(s) : "
                  f"{' | '.join(liste)}")
            mot += f" · {len(liste)} tranche(s) {quoi} REFUSÉE(S) : {liste[0]}"
    return f"{mot} · {mot_carte}"
