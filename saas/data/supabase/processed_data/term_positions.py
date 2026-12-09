"""Les positions de la carte des clusters → google_ads_term_positions.

Chaque terme de recherche que Google liste dans les clusters d'une campagne
reçoit une position 2D, près des termes qui **s'écrivent** comme lui ; l'écran
(ticket 18 de la construction Google Ads) place chaque cluster au milieu de ses
termes. Aucun modèle de langage (`CLAUDE.md` §1) : des n-grammes de lettres et
une projection, rien qui « comprenne » un mot.

Calculé à chaque passage, juste après la récolte des clusters, à partir des
lignes que cette récolte vient d'écrire (`clusters_termes.lignes_de`).
Le calcul de référence est le script de la maquette v15 (ticket 12) ; il est
reproduit ici avec deux écarts, dits à leur place : les termes sont triés, et
la matrice reste creuse.

Seam hors ligne : `lignes_de` ne touche ni Supabase ni le réseau (harnais :
`.scratch/google-ads/harnais/16-les-positions/`).
"""
from __future__ import annotations

from datetime import datetime, timezone

from supabase import Client

# Le seuil du ticket 16 : en dessous, le t-SNE n'a pas de sens (il place des
# points selon leurs voisinages, et quatre termes n'en ont presque pas). La
# campagne n'a pas de carte, et la phrase du journal dit pourquoi.
MIN_TERMES = 5

# Les réglages du script de la maquette v15, validée par David le 2026-12-06 :
# des n-grammes de 3 à 4 lettres (`char_wb` : pris dans les mots, bordés d'une
# espace) rapprochent « location velo » de « velo location » et des fautes de
# frappe, sans rapprocher deux mots qui ne partagent que deux lettres.
NGRAMMES = (3, 4)
# 30 est la valeur par défaut de scikit-learn ; plafonnée à n − 1, la borne
# qu'il impose (perplexité strictement inférieure au nombre de points).
PERPLEXITE_MAX = 30
# La graine du script de la maquette. Fixe pour que la carte ne saute pas d'un
# passage à l'autre quand les termes n'ont pas changé.
GRAINE = 7

_LOT_ECRITURE = 1000
_TABLE = "google_ads_term_positions"


def positions(termes: list[str]) -> list[tuple[float, float]] | None:
    """Une position dans [0, 1]² par terme, dans l'ordre reçu ; None sous
    `MIN_TERMES`. Les termes doivent être distincts."""
    if len(termes) < MIN_TERMES:
        return None
    # Importés ici : `google/ads/sync.py` importe ce module, et un scikit-learn
    # absent ou cassé ne doit faire tomber que la carte (nommée dans le journal
    # par `ecrire`), pas toute la récolte Google.
    import numpy as np
    from sklearn.feature_extraction.text import TfidfVectorizer
    from sklearn.manifold import TSNE

    # Matrice creuse, là où la maquette la densifiait (`toarray()`) : la forme
    # dense coûte 8 octets par terme × n-gramme distinct, et les deux croissent
    # ensemble avec la campagne. `init="random"` accepte le creux ; `"pca"` le
    # refuse (TypeError dans scikit-learn 1.6).
    matrice = TfidfVectorizer(analyzer="char_wb", ngram_range=NGRAMMES).fit_transform(termes)
    brut = TSNE(n_components=2, metric="cosine", init="random",
                perplexity=min(PERPLEXITE_MAX, len(termes) - 1),
                random_state=GRAINE).fit_transform(matrice)
    bas, haut = brut.min(axis=0), brut.max(axis=0)
    etendue = haut - bas
    # Un axe sans étendue (tous les points alignés) diviserait par zéro et
    # écrirait NaN : on le centre à 0,5 au lieu d'inventer un écart.
    normal = np.where(etendue > 0, (brut - bas) / np.where(etendue > 0, etendue, 1), 0.5)
    return [(round(float(x), 4), round(float(y), 4)) for x, y in normal]


def lignes_de(clusters: list[dict], calcule_le: str) -> tuple[list[dict], list[str]]:
    """Lignes de clusters (`clusters_termes.lignes_de`) → (lignes à écrire,
    campagnes sans carte avec leur raison).

    Par campagne seulement : le niveau compte (`campaign_id = ''`) n'a pas de
    module Clusters à l'écran (ticket 17 : `gc=<campagne>`), et il mêle Search
    et PMax. Le fourre-tout (libellé vide) est écarté comme dans la maquette ;
    il ne liste d'ailleurs aucun terme (carte, issue 19). Un cluster sans terme
    détaillé n'a pas de position : il ne s'écrit pas, l'écran le dit « hors
    carte ». Un même terme rangé dans deux clusters a une seule position,
    écrite pour chacun des deux.
    """
    par_campagne: dict[str, list[dict]] = {}
    for c in clusters:
        if c.get("campaign_id") and c.get("category_label"):
            par_campagne.setdefault(c["campaign_id"], []).append(c)

    lignes: dict[tuple[str, str, str], dict] = {}
    sans_carte: list[str] = []
    for campagne, groupe in sorted(par_campagne.items()):
        # La casse ne change pas l'écriture d'un terme (le vectoriseur passe en
        # minuscules), et l'écran joint les termes en minuscules (ticket 17).
        # Trié : le t-SNE dépend de l'ordre des points, et Google ne promet
        # aucun ordre — sans tri, la même liste donnerait une autre carte.
        distincts = sorted({t["term"].lower() for c in groupe for t in c.get("terms") or [] if t.get("term")})
        places = positions(distincts)
        if places is None:
            sans_carte.append(f"{len(distincts)} terme(s) détaillé(s), il en faut {MIN_TERMES}")
            continue
        ou = dict(zip(distincts, places))
        for c in groupe:
            for t in c.get("terms") or []:
                if not t.get("term"):
                    continue
                x, y = ou[t["term"].lower()]
                # Par clé : deux fois la même clé dans un lot, et Postgres
                # refuse l'upsert entier (« cannot affect row a second time »).
                lignes[(campagne, c["cluster_id"], t["term"])] = {
                    "campaign_id": campagne,
                    "cluster_id":  c["cluster_id"],
                    "term":        t["term"],
                    "x":           x,
                    "y":           y,
                    "window_end":  c["window_end"],
                    "computed_at": calcule_le,
                }
    return list(lignes.values()), sans_carte


def ecrire(supabase: Client, user_id: str, clusters: list[dict]) -> str:
    """Calcule et upserte les positions ; rend la phrase du journal.

    Upsert sur (user_id, campaign_id, cluster_id, term), sans DELETE : un terme
    sorti d'un cluster garde son ancienne ligne, et une campagne passée sous
    `MIN_TERMES` garde son ancienne carte — avec leur ancienne `window_end`.
    L'écran ne lit que les positions dont `window_end` est celle des clusters
    qu'il affiche ; le reste ne s'affiche pas.

    Un échec du calcul ne fait pas tomber la récolte Google, déjà écrite : il
    est NOMMÉ dans la phrase, et la carte garde celle du passage d'avant.
    """
    try:
        lignes, sans_carte = lignes_de(clusters, datetime.now(timezone.utc).isoformat())
        records = [{"user_id": user_id, **l} for l in lignes]
        for i in range(0, len(records), _LOT_ECRITURE):
            supabase.table(_TABLE).upsert(
                records[i:i + _LOT_ECRITURE],
                on_conflict="user_id,campaign_id,cluster_id,term",
            ).execute()
    except Exception as e:
        return f"carte des termes ÉCHOUÉE : {type(e).__name__}: {e}"
    campagnes = len({l["campaign_id"] for l in lignes})
    mot = f"carte des termes : {len(lignes)} positions sur {campagnes} campagne(s)"
    if sans_carte:
        mot += f" · {len(sans_carte)} campagne(s) sans carte ({' ; '.join(sans_carte)})"
    return mot
