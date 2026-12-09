"""Harnais du ticket 19 : la récolte des mots-clés, négatifs compris.

Exécute `fetch_campaign_changes` — la transformation « réponses de Google →
lignes de `platform_changes` » — sur des réponses figées, une par déclencheur
validé au ticket 12 : mot-clé ajouté, supprimé, mis en pause, réactivé ;
négatif ajouté ou retiré, au niveau du groupe d'annonces, de la campagne, et
de la liste partagée.

Les réponses ont la forme REST relevée en conditions réelles le 2026-12-08
(v26) : `negative` écrit même quand il est faux, `keyword.matchType` absent
d'une partie des créations, un négatif de campagne en `CAMPAIGN_CRITERION`,
les listes partagées dans `change_status` seulement. Les noms, mots-clés et
identifiants sont INVENTÉS. Aucun réseau, aucun secret lu.

Lancer depuis la racine du dépôt :
    python3.12 -I .scratch/google-ads/harnais/19-les-negatifs/test_negatifs.py
"""
import sys
from datetime import date
from pathlib import Path

RACINE = Path(__file__).resolve().parents[4]
sys.path.insert(0, str(RACINE))

from saas.data.fetch_data.sources.google.ads.fetchers import changes  # noqa: E402

ECHECS = []


def verifier(nom, obtenu, attendu):
    ok = obtenu == attendu
    print(("✓ " if ok else "✗ ") + nom + ("" if ok else f"\n    obtenu  : {obtenu!r}\n    attendu : {attendu!r}"))
    if not ok:
        ECHECS.append(nom)


C = "customers/111"
CAMPAGNE = f"{C}/campaigns/501"
GROUPE = f"{C}/adGroups/701"


def critere_groupe(quand, op, n, *, texte=None, match=None, negatif=False, statut=None, champs=None):
    bloc = {"adGroup": GROUPE, "criterionId": str(n), "negative": negatif,
            "resourceName": f"{C}/adGroupCriteria/701~{n}"}
    if texte:
        bloc["keyword"] = {"text": texte, **({"matchType": match} if match else {})}
    if statut:
        bloc["status"] = statut
    vide = {"adGroupCriterion": {}}
    plein = {"adGroupCriterion": bloc}
    return {"changeEvent": {
        "changeDateTime": quand, "changeResourceType": "AD_GROUP_CRITERION",
        "changeResourceName": f"{C}/adGroupCriteria/701~{n}",
        "changedFields": champs or "adGroup,criterionId,keyword.text,negative,resourceName,status",
        "resourceChangeOperation": op,
        "oldResource": plein if op == "REMOVE" else vide,
        "newResource": vide if op == "REMOVE" else plein,
        "campaign": CAMPAGNE, "adGroup": GROUPE, "clientType": "GOOGLE_ADS_WEB_CLIENT",
    }}


def critere_campagne(quand, op, n, *, texte=None, match=None, negatif=True):
    bloc = {"campaign": CAMPAGNE, "criterionId": str(n), "negative": negatif,
            "resourceName": f"{C}/campaignCriteria/501~{n}"}
    if texte:
        bloc["keyword"] = {"text": texte, "matchType": match}
    vide = {"campaignCriterion": {}}
    plein = {"campaignCriterion": bloc}
    return {"changeEvent": {
        "changeDateTime": quand, "changeResourceType": "CAMPAIGN_CRITERION",
        "changeResourceName": f"{C}/campaignCriteria/501~{n}",
        "changedFields": "campaign,criterionId,keyword.matchType,keyword.text,negative,resourceName",
        "resourceChangeOperation": op,
        "oldResource": plein if op == "REMOVE" else vide,
        "newResource": vide if op == "REMOVE" else plein,
        "campaign": CAMPAGNE, "clientType": "GOOGLE_ADS_WEB_CLIENT",
    }}


def statut_liste(quand, typ, statut, liste, campagne=None):
    s = {"resourceType": typ, "resourceStatus": statut, "lastChangeDateTime": quand,
         "sharedSet": f"{C}/sharedSets/{liste}"}
    if campagne:
        s["campaign"] = campagne
    return {"changeStatus": s}


CHANGE_EVENT = [
    critere_groupe("2026-11-20 10:00:00.1", "CREATE", 1, texte="location velo", match="PHRASE"),
    critere_groupe("2026-11-20 10:00:01.1", "REMOVE", 2, texte="velo electrique", match="BROAD"),
    # Changement de statut : Google ne renvoie que le statut, le texte est résolu.
    critere_groupe("2026-11-20 10:00:02.1", "UPDATE", 3, statut="PAUSED", champs="status"),
    critere_groupe("2026-11-20 10:00:03.1", "UPDATE", 4, statut="ENABLED", champs="status"),
    # Négatif de groupe, créé sans type de correspondance (relevé réel) : résolu.
    critere_groupe("2026-11-21 09:00:00.1", "CREATE", 5, texte="gratuit", negatif=True),
    critere_groupe("2026-11-21 09:00:01.1", "REMOVE", 6, texte="occasion", match="BROAD", negatif=True),
    # Créé sans type puis retiré : son retrait donne le type, et le critère
    # supprimé ne serait de toute façon plus rendu par Google.
    critere_groupe("2026-11-21 09:00:02.1", "CREATE", 11, texte="pas cher", negatif=True),
    critere_groupe("2026-11-21 09:00:03.1", "REMOVE", 11, texte="pas cher", match="BROAD", negatif=True),
    critere_campagne("2026-11-22 08:00:00.1", "CREATE", 7, texte="reparation", match="BROAD"),
    critere_campagne("2026-11-22 08:00:01.1", "REMOVE", 8, texte="emploi", match="EXACT"),
    # Ciblage de campagne (lieu, langue…) : ni `keyword`, ni négatif.
    critere_campagne("2026-11-22 08:00:02.1", "CREATE", 9, negatif=False),
    # Un négatif de campagne sans `keyword` : on ne sait pas que c'est un mot-clé.
    critere_campagne("2026-11-22 08:00:03.1", "CREATE", 10, negatif=True),
]

CHANGE_STATUS = [
    statut_liste("2026-11-23 07:00:00.1", "SHARED_SET", "ADDED", 901),
    statut_liste("2026-11-23 07:00:01.1", "SHARED_SET", "CHANGED", 902),
    statut_liste("2026-11-23 07:00:02.1", "SHARED_SET", "REMOVED", 903),
    statut_liste("2026-11-23 07:00:03.1", "CAMPAIGN_SHARED_SET", "ADDED", 901, CAMPAGNE),
    statut_liste("2026-11-23 07:00:04.1", "CAMPAIGN_SHARED_SET", "REMOVED", 902, CAMPAGNE),
    # Une liste d'emplacements exclus : pas un mot-clé.
    statut_liste("2026-11-23 07:00:05.1", "SHARED_SET", "CHANGED", 904),
    # Une liste que `shared_set` ne rend pas (relevé réel) : tue.
    statut_liste("2026-11-23 07:00:06.1", "SHARED_SET", "ADDED", 905),
]

CRITERES_LUS = [
    {"adGroupCriterion": {"resourceName": f"{C}/adGroupCriteria/701~3",
                          "keyword": {"text": "velo cargo", "matchType": "EXACT"}}},
    {"adGroupCriterion": {"resourceName": f"{C}/adGroupCriteria/701~4",
                          "keyword": {"text": "velo enfant", "matchType": "BROAD"}}},
    {"adGroupCriterion": {"resourceName": f"{C}/adGroupCriteria/701~5",
                          "keyword": {"text": "gratuit", "matchType": "PHRASE"}}},
]
GROUPES_LUS = [{"adGroup": {"resourceName": GROUPE, "name": "Vélos de ville"}}]
LISTES_LUES = [
    {"sharedSet": {"resourceName": f"{C}/sharedSets/901", "name": "Exclusions générales", "type": "NEGATIVE_KEYWORDS"}},
    {"sharedSet": {"resourceName": f"{C}/sharedSets/902", "name": "Concurrents", "type": "NEGATIVE_KEYWORDS"}},
    {"sharedSet": {"resourceName": f"{C}/sharedSets/903", "name": "Ancienne liste", "type": "NEGATIVE_KEYWORDS"}},
    {"sharedSet": {"resourceName": f"{C}/sharedSets/904", "name": "Sites exclus", "type": "NEGATIVE_PLACEMENTS"}},
]


class Reponse:
    def __init__(self, data): self._data = data
    def json(self): return self._data


REQUETES = []


def google(erreur_change_status=False):
    """Un faux Google qui répond selon la ressource interrogée."""
    def post(url, headers=None, json=None, timeout=None):
        q = json["query"]
        REQUETES.append(q)
        if "FROM change_event" in q:
            return Reponse([{"results": CHANGE_EVENT}])
        if "FROM change_status" in q:
            if erreur_change_status:
                return Reponse({"error": {"message": "refus inventé"}})
            return Reponse([{"results": CHANGE_STATUS}])
        if "FROM ad_group_criterion" in q:
            return Reponse([{"results": [r for r in CRITERES_LUS if r["adGroupCriterion"]["resourceName"] in q]}])
        if "FROM ad_group" in q:
            return Reponse([{"results": GROUPES_LUS}])
        if "FROM shared_set" in q:
            return Reponse([{"results": LISTES_LUES}])
        raise AssertionError(f"requête inattendue : {q[:80]}")
    return post


def recolter(**k):
    REQUETES.clear()
    changes.http.post = google(**k)
    return changes.fetch_campaign_changes("jeton", "111", date.today(), noms_campagnes={"501": "Vélos"})


# Les en-têtes passent par `_query.secret` : on l'éteint là où il est lu.
from saas.data.fetch_data.sources.google.ads.fetchers import _query  # noqa: E402
_query.secret = lambda *_: None

rows, err = recolter()
par_phrase = {r["resume"]: r for r in rows}
phrases = [r["resume"] for r in rows]

# ── Les mots-clés positifs ───────────────────────────────────────────────────
ATTENDUES = {
    "mot-clé ajouté": 'le mot-clé "location velo" a été ajouté',
    "mot-clé supprimé": 'le mot-clé "velo electrique" a été supprimé',
    "mot-clé mis en pause (texte résolu)": 'le mot-clé "velo cargo" a été mis en pause',
    "mot-clé réactivé (texte résolu)": 'le mot-clé "velo enfant" a été réactivé',
    # ── Les négatifs, à chaque niveau ────────────────────────────────────────
    "négatif ajouté au groupe (type résolu)":
        'négatif ajouté au groupe d\'annonces "Vélos de ville" de la campagne "Vélos" : "gratuit" (Expression exacte)',
    "négatif retiré du groupe":
        'négatif retiré du groupe d\'annonces "Vélos de ville" de la campagne "Vélos" : "occasion" (Requête large)',
    "négatif ajouté puis retiré (type pris au retrait) : l'ajout":
        'négatif ajouté au groupe d\'annonces "Vélos de ville" de la campagne "Vélos" : "pas cher" (Requête large)',
    "négatif ajouté puis retiré (type pris au retrait) : le retrait":
        'négatif retiré du groupe d\'annonces "Vélos de ville" de la campagne "Vélos" : "pas cher" (Requête large)',
    "négatif ajouté à la campagne": 'négatif ajouté à la campagne "Vélos" : "reparation" (Requête large)',
    "négatif retiré de la campagne": 'négatif retiré de la campagne "Vélos" : "emploi" (Mot clé exact)',
    "liste de négatifs créée": 'liste de négatifs "Exclusions générales" créée',
    "liste de négatifs modifiée": 'liste de négatifs "Concurrents" modifiée (Google ne dit pas quels négatifs)',
    "liste de négatifs supprimée": 'liste de négatifs "Ancienne liste" supprimée',
    "liste associée à la campagne": 'liste de négatifs "Exclusions générales" associée à la campagne "Vélos"',
    "liste retirée de la campagne": 'liste de négatifs "Concurrents" retirée de la campagne "Vélos"',
}
for nom, phrase in ATTENDUES.items():
    verifier(f"{nom} : écrit", phrase in par_phrase, True)
    if phrase in par_phrase:
        verifier(f"{nom} : rangé sous les mots-clés", par_phrase[phrase]["categorie"], "motcle")

verifier("rien d'autre n'est écrit (ciblage de campagne, négatif sans mot-clé, liste d'emplacements, liste illisible)",
         sorted(phrases), sorted(ATTENDUES.values()))
verifier("aucun négatif ne s'écrit comme un mot-clé ajouté (l'ancien défaut)",
         [p for p in phrases if p.startswith("le mot-clé") and any(m in p for m in ("gratuit", "occasion", "reparation", "emploi"))], [])
verifier("aucun trou quand tout a été lu", err, None)

# ── Ce que l'avant / après lira (extra_data) ─────────────────────────────────
verifier("négatif de groupe : extra_data structuré",
         par_phrase[ATTENDUES["négatif ajouté au groupe (type résolu)"]]["extra_data"],
         {"motcle": {"geste": "ajout", "negatif": True, "niveau": "groupe", "texte": "gratuit",
                     "correspondance": "PHRASE"}})
verifier("négatif de campagne : extra_data structuré",
         par_phrase[ATTENDUES["négatif retiré de la campagne"]]["extra_data"],
         {"motcle": {"geste": "suppression", "negatif": True, "niveau": "campagne", "texte": "emploi",
                     "correspondance": "EXACT"}})
verifier("mot-clé positif mis en pause : extra_data structuré",
         par_phrase[ATTENDUES["mot-clé mis en pause (texte résolu)"]]["extra_data"],
         {"motcle": {"geste": "pause", "negatif": False, "niveau": "groupe", "texte": "velo cargo",
                     "correspondance": "EXACT"}})
verifier("liste associée : extra_data structuré",
         par_phrase[ATTENDUES["liste associée à la campagne"]]["extra_data"],
         {"motcle": {"geste": "association", "negatif": True, "niveau": "liste", "liste": "Exclusions générales"}})

# ── La campagne portée par chaque ligne ──────────────────────────────────────
verifier("un négatif de campagne porte sa campagne",
         par_phrase[ATTENDUES["négatif ajouté à la campagne"]]["campaign_id"], "501")
verifier("une liste associée porte sa campagne",
         par_phrase[ATTENDUES["liste associée à la campagne"]]["campaign_id"], "501")
verifier("une liste modifiée ne porte aucune campagne (elle peut en servir plusieurs)",
         par_phrase[ATTENDUES["liste de négatifs modifiée"]]["campaign_id"], None)

# ── Idempotence : deux récoltes, les mêmes clés ──────────────────────────────
cles = [r["change_id"] for r in rows]
verifier("une clé par ligne", len(set(cles)), len(cles))
rows2, _ = recolter()
verifier("une seconde récolte rend les mêmes clés", sorted(r["change_id"] for r in rows2), sorted(cles))

# ── Le texte déjà dans l'événement n'est pas redemandé ───────────────────────
lu = next(q for q in REQUETES if "FROM ad_group_criterion" in q)
verifier("seuls les critères sans texte ou sans type sont résolus",
         sorted(n for n in range(1, 12) if f"701~{n}'" in lu), [3, 4, 5])

# ── change_status refusé : les mots-clés restent, le trou se dit ─────────────
rows3, err3 = recolter(erreur_change_status=True)
verifier("change_status refusé : les lignes de change_event s'écrivent quand même",
         sorted(r["resume"] for r in rows3),
         sorted(p for p in ATTENDUES.values() if not p.startswith("liste")))
verifier("change_status refusé : c'est un trou", bool(err3) and "listes de négatifs" in err3, True)

# ── Sans nom de campagne ni de groupe, la phrase reste vraie ─────────────────
geste = {"geste": "ajout", "negatif": True, "niveau": "groupe", "texte": "gratuit", "correspondance": None}
verifier("négatif de groupe sans noms ni type",
         changes._phrase_negatif(geste, None, None), 'négatif ajouté à un groupe d\'annonces : "gratuit"')
verifier("négatif de campagne sans nom",
         changes._phrase_negatif({**geste, "niveau": "campagne", "correspondance": "NEAR_EXACT"}, None, None),
         'négatif ajouté au niveau de la campagne : "gratuit" (NEAR_EXACT)')

# ── La catégorie est annoncée par la ⓘ, et acceptée par la base ──────────────
verifier("la ⓘ annonce les négatifs", "négatifs" in changes.CE_QUE_PULSE_GARDE["motcle"], True)
schema = (RACINE / "saas/data/supabase/migrations/000_run_me_all.sql").read_text(encoding="utf8")
verifier("motcle : acceptée par le CHECK de platform_changes", "'motcle'" in schema, True)

print("TOUT EST VERT" if not ECHECS else f"{len(ECHECS)} ÉCHEC(S)")
sys.exit(1 if ECHECS else 0)
