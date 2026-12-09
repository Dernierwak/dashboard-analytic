"""Ticket 16 — les positions de la carte des clusters, sans réseau.

Lancer depuis la racine du dépôt :

    python3.12 .scratch/google-ads/harnais/16-les-positions/test_positions.py

Termes inventés, sur la forme des lignes que `clusters_termes.lignes_de`
écrit. Rien ne part chez Google ni Supabase. Les colonnes et la clé sont lues
dans `000_run_me_all.sql` : un écart entre l'écriture et le schéma fait échouer.
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

RACINE = Path(__file__).resolve().parents[4]
sys.path.insert(0, str(RACINE))

from saas.data.supabase.processed_data import term_positions as tp  # noqa: E402

ECHECS: list[str] = []


def verifier(nom, obtenu, attendu):
    ok = obtenu == attendu
    print(("✓ " if ok else "✗ ") + nom + ("" if ok else f"\n    obtenu  : {obtenu!r}\n    attendu : {attendu!r}"))
    if not ok:
        ECHECS.append(nom)


def cluster(campagne, cid, libelle, termes, fin="2026-12-06"):
    return {"campaign_id": campagne, "cluster_id": cid, "category_label": libelle,
            "impressions": 10, "clicks": 1, "conversions": None,
            "terms": [{"term": t, "impressions": 1, "clicks": 0, "conversions": None} for t in termes],
            "window_start": "2026-09-08", "window_end": fin}


CLUSTERS = [
    cluster("111", "1", "location vélo", ["location velo", "Location Velo", "velo location", "louer un velo",
                                          "location velo electrique", "location vtt"]),
    cluster("111", "2", "vélo gratuit", ["velo gratuit", "velo pas cher", "velo occasion", "location velo"]),
    # Un cluster sans terme détaillé : pas de position, « hors carte » à l'écran.
    cluster("111", "3", "réparation", []),
    # Le fourre-tout de Google : libellé vide, écarté comme dans la maquette.
    cluster("111", "99", "", ["terme du fourre tout"]),
    # Une campagne à 4 termes : pas de carte.
    cluster("222", "7", "atelier", ["atelier velo", "reparer velo", "pneu velo", "chambre a air"]),
    # Le niveau compte : pas de carte.
    cluster("", "1", "location vélo", ["location velo", "velo location", "louer un velo", "location vtt",
                                       "velo gratuit", "velo occasion"]),
]

# ── Le calcul ────────────────────────────────────────────────────────────────
lignes, sans_carte = tp.lignes_de(CLUSTERS, "2026-12-07T07:00:00+00:00")
verifier("les positions sont dans [0, 1]",
         all(0 <= l["x"] <= 1 and 0 <= l["y"] <= 1 for l in lignes), True)
verifier("les deux axes vont de 0 à 1 (ramenés à [0, 1], pas seulement bornés)",
         (min(l["x"] for l in lignes), max(l["x"] for l in lignes),
          min(l["y"] for l in lignes), max(l["y"] for l in lignes)), (0.0, 1.0, 0.0, 1.0))
verifier("identiques d'un appel à l'autre (graine fixe)",
         tp.lignes_de(CLUSTERS, "2026-12-07T07:00:00+00:00")[0], lignes)


def places(clusters):
    return {(l["cluster_id"], l["term"]): (l["x"], l["y"]) for l in tp.lignes_de(clusters, "t")[0]}


melange = [{**c, "terms": list(reversed(c["terms"]))} for c in reversed(CLUSTERS)]
verifier("l'ordre dans lequel Google liste les termes ne change pas la carte", places(melange), places(CLUSTERS))
verifier("seule la campagne 111 a une carte (222 : 4 termes ; le compte : écarté)",
         sorted({l["campaign_id"] for l in lignes}), ["111"])
verifier("pas de carte sous 5 termes, et la raison est dite",
         sans_carte, ["4 terme(s) détaillé(s), il en faut 5"])
verifier("positions() rend None sous 5 termes",
         tp.positions(["a velo", "b velo", "c velo", "d velo"]), None)
verifier("un cluster sans terme détaillé n'a pas de ligne",
         [l for l in lignes if l["cluster_id"] == "3"], [])
verifier("le fourre-tout n'a pas de ligne", [l for l in lignes if l["cluster_id"] == "99"], [])
verifier("une ligne par terme listé (6 + 4 termes dans les clusters 1 et 2)", len(lignes), 10)
ou = places(CLUSTERS)
verifier("un terme rangé dans deux clusters a la même position sur les deux",
         ou[("1", "location velo")], ou[("2", "location velo")])
verifier("la casse ne change pas la position (l'écran joint en minuscules)",
         ou[("1", "Location Velo")], ou[("1", "location velo")])
verifier("le texte de Google est gardé tel quel", ("1", "Location Velo") in ou, True)
verifier("window_end est celle du cluster, computed_at celui du passage",
         {(l["window_end"], l["computed_at"]) for l in lignes}, {("2026-12-06", "2026-12-07T07:00:00+00:00")})
doublon = [cluster("111", "1", "x", ["velo un", "velo deux", "velo trois", "velo quatre", "velo cinq", "velo un"])]
verifier("un terme listé deux fois dans un cluster ne s'écrit qu'une fois (sinon Postgres refuse le lot)",
         len(tp.lignes_de(doublon, "t")[0]), 5)

# ── Le schéma, lu dans 000_run_me_all.sql ────────────────────────────────────
SQL = (RACINE / "saas/data/supabase/migrations/000_run_me_all.sql").read_text()
bloc = re.search(r"CREATE TABLE IF NOT EXISTS public\.google_ads_term_positions \((.*?)\n\);", SQL, re.S)
verifier("la table google_ads_term_positions est créée dans 000_run_me_all.sql", bloc is not None, True)
corps = bloc.group(1) if bloc else ""
COLONNES_SQL = {m.group(1) for m in re.finditer(
    r"^\s{4}([a-z_]+)\s+(?:uuid|date|text|double precision|timestamptz)\b", corps, re.M)}
unique = re.search(r"UNIQUE \(([^)]*)\)", corps)
CLE_SQL = unique.group(1).replace(" ", "") if unique else ""
verifier("la clé d'unicité : un terme par cluster et par campagne", CLE_SQL, "user_id,campaign_id,cluster_id,term")
verifier("x et y bornés à [0, 1] par le schéma",
         all(f"{a}            double precision NOT NULL CHECK ({a} >= 0 AND {a} <= 1)" in corps for a in "xy"), True)
verifier("la table est rejouable (CREATE … IF NOT EXISTS, politiques DROP IF EXISTS d'abord)",
         all(f'DROP POLICY IF EXISTS "gads_term_positions_{c}_own"' in SQL
             for c in ("select", "insert", "update", "delete")), True)
verifier("la RLS est activée", "ALTER TABLE public.google_ads_term_positions ENABLE ROW LEVEL SECURITY;" in SQL, True)
liste_partage = re.search(r"tables text\[\] := ARRAY\[(.*?)\];", SQL, re.S)
verifier("l'invité voit la table (liste de la section 15.1)",
         "'google_ads_term_positions'" in (liste_partage.group(1) if liste_partage else ""), True)
verifier("le contrôle final vérifie sa présence", "('t', 'google_ads_term_positions'," in SQL, True)
verifier("la section 32 vient avant la section 15 (boucle de partage)",
         SQL.find("CREATE TABLE IF NOT EXISTS public.google_ads_term_positions") < SQL.find("-- ── 15.1"), True)
verifier("aucune instruction destructrice sur la table",
         re.search(r"(DROP TABLE|TRUNCATE|DELETE FROM)[^;]*google_ads_term_positions", SQL), None)


# ── L'écriture ───────────────────────────────────────────────────────────────
class FausseBase:
    """Refuse une colonne absente du schéma (PGRST204), des clés variables dans
    un lot (PGRST102) et un lot au-delà du plafond de PostgREST."""

    def __init__(self, panne=None):
        self.ecrit, self.panne = [], panne

    def table(self, nom):
        self.nom = nom
        return self

    def upsert(self, lot, on_conflict=None):
        if self.panne:
            raise Exception(self.panne)
        if len({frozenset(l) for l in lot}) > 1:
            raise Exception("PGRST102 All object keys must match")
        for l in lot:
            for k in l:
                if k not in COLONNES_SQL:
                    raise Exception(f"PGRST204 Could not find the '{k}' column")
        if len(lot) > 1000:
            raise Exception("lot au-delà de 1 000 lignes")
        self.ecrit.append((self.nom, lot, on_conflict))
        return self

    def execute(self):
        return self


sb = FausseBase()
mot = tp.ecrire(sb, "u-1", CLUSTERS)
verifier("l'écriture passe le schéma (colonnes lues dans le SQL)", "ÉCHOUÉE" in mot, False)
verifier("elle vise google_ads_term_positions, sur la clé du schéma",
         {(nom, oc) for nom, _, oc in sb.ecrit}, {("google_ads_term_positions", CLE_SQL)})
verifier("chaque ligne porte le user_id", {l["user_id"] for _, lot, _ in sb.ecrit for l in lot}, {"u-1"})
verifier("le journal dit combien, et pourquoi une campagne n'a pas de carte", mot,
         "carte des termes : 10 positions sur 1 campagne(s) · 1 campagne(s) sans carte "
         "(4 terme(s) détaillé(s), il en faut 5)")
grande = [cluster("333", str(i), f"c{i}", [f"velo {i} {j}" for j in range(30)]) for i in range(40)]
sb = FausseBase()
tp.ecrire(sb, "u-1", grande)
verifier("1 200 lignes partent en lots de 1 000 au plus", [len(lot) for _, lot, _ in sb.ecrit], [1000, 200])
verifier("une panne d'écriture est nommée, elle ne fait pas tomber la récolte",
         tp.ecrire(FausseBase(panne="réseau coupé"), "u-1", CLUSTERS),
         "carte des termes ÉCHOUÉE : Exception: réseau coupé")
verifier("sans cluster, rien ne s'écrit", (tp.ecrire(sb := FausseBase(), "u-1", []), sb.ecrit),
         ("carte des termes : 0 positions sur 0 campagne(s)", []))

print()
print(f"{len(ECHECS)} échec(s)" if ECHECS else "TOUT EST VERT")
sys.exit(1 if ECHECS else 0)
