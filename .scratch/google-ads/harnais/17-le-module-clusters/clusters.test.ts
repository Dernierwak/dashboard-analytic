// Harnais du ticket 17 de la construction Google Ads — le module Clusters :
// le cluster choisi et la vue d'ensemble (`lib/google/clusters.ts`).
// Lancer : sh .scratch/google-ads/harnais/17-le-module-clusters/lancer.sh
//
// Lignes inventées, jamais des données client. Valeurs attendues calculées à
// la main. Contexte figé : la récolte du lundi 2026-10-05 a lu les clusters
// sur 90 jours pleins, 7 juil. → 4 oct. ; le 5 est le jour en cours.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  analyseCluster,
  autresDe,
  COLONNES,
  constatDe,
  couleurCluster,
  cpcDe,
  ctrDe,
  detailMotCle,
  ecartDe,
  francs,
  moduleClusters,
  motCiblage,
  nomMotCle,
  pourcent,
  vueEnsemble,
  type ModuleClusters,
} from "@/lib/google/clusters";
import { sansEtatNavigateur } from "@/lib/google/liens";
import { gardeEtatNavigateur, type LigneClusterGoogle, type LigneTermeGoogle } from "@/lib/google/termes";

const AUJOURDHUI = "2026-10-05";
const DEBUT = "2026-07-07";
const FIN = "2026-10-04";

function cluster(campagneId: string, clusterId: string, libelle: string, clics: number | null, impressions: number | null, termes: string[], fenetre = [DEBUT, FIN]): LigneClusterGoogle {
  return {
    campagneId,
    clusterId,
    libelle,
    clics,
    impressions,
    conversions: 0,
    termes: termes.map((texte) => ({ texte, clics: null, impressions: null, conversions: null })),
    debut: fenetre[0],
    fin: fenetre[1],
  };
}

function terme(date: string, texte: string, motCle: string, type: string, clics: number | null, impressions: number | null, cout: number | null, campagneId = "222"): LigneTermeGoogle {
  return { date, campagneId, groupeId: "g1", terme: texte, motCle, motCleType: type, appariement: type, impressions, clics, cout, conversions: 0 };
}

const CLUSTERS: LigneClusterGoogle[] = [
  // Google liste « Location Vélo » avec des majuscules : le lien se fait en minuscules.
  cluster("222", "11", "location vélo", 18, 300, ["Location Vélo", "vélo lausanne"]),
  // « vélo lausanne » est listé dans deux clusters.
  cluster("222", "12", "vélo gratuit", 4, 100, ["vélo gratuit", "vélo lausanne", "vélo gratuit"]),
  // Le fourre-tout et un cluster sans impression : hors du module.
  cluster("222", "99", "", 40, 300, []),
  cluster("222", "13", "vide", 0, 0, ["location vélo"]),
  // Un passage précédent et une autre campagne : hors de la lecture.
  cluster("222", "15", "ancien", 500, 5000, ["location vélo"], ["2026-06-30", "2026-09-27"]),
  cluster("333", "21", "autre campagne", 90, 900, ["location vélo"]),
];

const TERMES: LigneTermeGoogle[] = [
  terme("2026-09-01", "location vélo", "location velo", "EXACT", 3, 40, 6),
  terme("2026-09-02", "location vélo", "location velo", "EXACT", 1, 10, 2),
  terme("2026-09-01", "vélo lausanne", "velo", "BROAD", 1, 50, 1.5),
  terme("2026-09-01", "vélo lausanne", "location velo", "PHRASE", 0, 5, 0),
  terme("2026-09-03", "vélo gratuit", "velo", "BROAD", 0, 20, 0),
  // Un terme qu'aucun cluster ne liste : il compte dans le mot-clé entier.
  terme("2026-09-05", "velo electrique", "velo", "BROAD", 2, 30, 4),
  // Un mot-clé dont aucun terme n'est rangé dans un cluster.
  terme("2026-09-06", "trottinette", "trottinette", "EXACT", 1, 10, 1),
  // Le jour en cours, avant la fenêtre, une autre campagne : exclus partout.
  terme(AUJOURDHUI, "location vélo", "location velo", "EXACT", 100, 100, 100),
  terme("2026-07-01", "location vélo", "location velo", "EXACT", 50, 500, 50),
  terme("2026-09-01", "location vélo", "location velo", "EXACT", 70, 700, 70, "333"),
];

function lire(sur: Partial<Parameters<typeof moduleClusters>[0]> = {}) {
  return moduleClusters({ clusters: CLUSTERS, termes: TERMES, campagne: "222", aujourdhui: AUJOURDHUI, ...sur });
}
function lu(m: ModuleClusters = lire()) {
  assert.equal(m.etat, "lu");
  return m as Extract<ModuleClusters, { etat: "lu" }>;
}
const EXACT = "location velo [EXACT]";
const PHRASE = "location velo [PHRASE]";
const BROAD = "velo [BROAD]";

// ── Les clusters retenus ─────────────────────────────────────────────────────

test("seuls les clusters nommés de la campagne, au dernier passage, avec des impressions — rangés par clics", () => {
  const m = lu();
  assert.deepEqual(
    m.clusters.map((c) => c.id),
    ["11", "12"]
  );
  assert.deepEqual(m.fenetre, { debut: DEBUT, fin: FIN });
});

test("la médiane des CTR des clusters : (6 % + 4 %) / 2", () => {
  assert.ok(Math.abs(lu().ctrMedian! - 0.05) < 1e-12);
});

test("sans campagne choisie, le module le dit au lieu de mêler les campagnes", () => {
  assert.equal(lire({ campagne: null }).etat, "sans-campagne");
});

test("une table illisible se dit, jamais un module vide", () => {
  assert.equal(lire({ clusters: null }).etat, "non-lu");
  assert.equal(lire({ termes: null }).etat, "non-lu");
});

// ── Le lien terme ↔ mot-clé ──────────────────────────────────────────────────

test("le lien terme ↔ mot-clé : même campagne, fenêtre du cluster, sans le jour en cours, en minuscules", () => {
  const m = lu();
  const de = (c: string) =>
    m.liens
      .filter((l) => l.cluster === c)
      .map((l) => [l.terme, l.motCle, l.clics, l.impressions, l.cout])
      .sort((a, b) => String(a[0] + a[1]).localeCompare(String(b[0] + b[1])));
  assert.deepEqual(de("11"), [
    ["location vélo", EXACT, 4, 50, 8],
    ["vélo lausanne", PHRASE, 0, 5, 0],
    ["vélo lausanne", BROAD, 1, 50, 1.5],
  ]);
  // « vélo gratuit » listé deux fois ne compte qu'une fois.
  assert.deepEqual(de("12"), [
    ["vélo gratuit", BROAD, 0, 20, 0],
    ["vélo lausanne", PHRASE, 0, 5, 0],
    ["vélo lausanne", BROAD, 1, 50, 1.5],
  ]);
});

test("le mot-clé entier compte TOUS ses termes de la fenêtre, rangés dans un cluster ou non", () => {
  const t = new Map(lu().totaux.map((x) => [x.motCle, x]));
  assert.deepEqual(t.get(BROAD), { motCle: BROAD, clics: 3, impressions: 100, cout: 5.5, termes: 3 });
  assert.deepEqual(t.get(EXACT), { motCle: EXACT, clics: 4, impressions: 50, cout: 8, termes: 1 });
  assert.equal(t.get("trottinette [EXACT]")?.termes, 1);
});

test("une valeur non rendue rend la somme « — », jamais un zéro", () => {
  const m = lu(lire({ termes: [...TERMES, terme("2026-09-04", "location vélo", "location velo", "EXACT", null, 5, 1)] }));
  const l = m.liens.find((x) => x.cluster === "11" && x.motCle === EXACT)!;
  assert.equal(l.clics, null);
  assert.equal(l.impressions, 55);
  assert.equal(pourcent(ctrDe(l)), "—");
  assert.equal(francs(cpcDe(l)), "—");
});

// ── Le cluster choisi ────────────────────────────────────────────────────────

test("l'en-tête : les chiffres de Google, et les termes détaillés retrouvés", () => {
  const a = analyseCluster(lu(), "11")!;
  assert.equal(a.cluster.clics, 18);
  assert.equal(a.nTermes, 2);
  assert.deepEqual([a.clics, a.impressions, a.cout], [5, 105, 9.5]);
  assert.equal(analyseCluster(lu(), "inconnu"), null);
});

test("une ligne par mot-clé, du plus de termes au moins, puis par clics", () => {
  const a = analyseCluster(lu(), "11")!;
  assert.deepEqual(
    a.motsCles.map((k) => [k.motCle, k.n, k.part]),
    [
      [EXACT, 1, 0.5],
      [BROAD, 1, 0.5],
      [PHRASE, 1, 0.5],
    ]
  );
});

test("le ciblage : de ses termes rangés dans des clusters, la part qui est ici", () => {
  const k = new Map(analyseCluster(lu(), "11")!.motsCles.map((x) => [x.motCle, x]));
  assert.equal(k.get(EXACT)!.ciblage, 1);
  // « velo » : 1 terme ici sur 3 rangés (lausanne ici, gratuit et lausanne dans 12).
  assert.equal(k.get(BROAD)!.nRanges, 3);
  assert.ok(Math.abs(k.get(BROAD)!.ciblage - 1 / 3) < 1e-12);
  assert.equal(motCiblage(1), "vise ce cluster");
  assert.equal(motCiblage(0.7), "vise ce cluster");
  assert.equal(motCiblage(0.5), "partagé");
  assert.equal(motCiblage(0.29), "vise surtout ailleurs");
});

test("« ses autres termes » : le mot-clé entier moins ses termes de ce cluster", () => {
  const k = new Map(analyseCluster(lu(), "11")!.motsCles.map((x) => [x.motCle, x]));
  assert.deepEqual(k.get(BROAD)!.autres, { termes: 2, clics: 2, impressions: 50, cout: 4 });
  assert.deepEqual(k.get(EXACT)!.autres, { termes: 0, clics: 0, impressions: 0, cout: 0 });
});

test("un CPC sans clic s'affiche « — », jamais 0", () => {
  const p = analyseCluster(lu(), "11")!.motsCles.find((x) => x.motCle === PHRASE)!;
  assert.equal(p.clics, 0);
  assert.equal(francs(cpcDe(p)), "—");
  assert.equal(COLONNES.trafic.ici.find((c) => c.nom === "CPC")!.valeur(p), "—");
  // Le CTR, lui, existe : 0 clic sur 5 impressions.
  assert.equal(pourcent(ctrDe(p)), "0 %");
});

test("le constat : les mots-clés à 70 % ou plus, avec « n sur N termes »", () => {
  assert.deepEqual(constatDe(analyseCluster(lu(), "11")!), { cas: "visent", motsCles: [{ nom: "location velo [Exacte]", n: 1, nRanges: 1 }] });
});

test("le constat : aucun mot-clé ne vise ce cluster, le plus ciblé n'y envoie que N %", () => {
  const c = constatDe(analyseCluster(lu(), "12")!);
  assert.equal(c.cas, "aucun");
  if (c.cas !== "aucun") return;
  assert.equal(c.plusCible.nom, "velo [Large]");
  assert.ok(Math.abs(c.plusCible.ciblage - 2 / 3) < 1e-12);
});

test("l'écart : Google compte 18 clics au cluster, les termes qu'il détaille en font 5", () => {
  assert.deepEqual(ecartDe(analyseCluster(lu(), "11")!), { google: 18, detailles: 5, caches: 13 });
  // Un cluster dont les termes détaillés couvrent tout : pas de phrase.
  const m = lu(lire({ clusters: [cluster("222", "11", "location vélo", 4, 50, ["location vélo"])] }));
  assert.equal(ecartDe(analyseCluster(m, "11")!), null);
});

test("les colonnes suivent la vue ; la conversion attend le ticket 13", () => {
  assert.deepEqual(
    COLONNES.notoriete.ici.map((c) => c.nom),
    ["Impr.", "CPM", "Clics", "CTR", "Coût"]
  );
  assert.deepEqual(
    COLONNES.trafic.ici.map((c) => c.nom),
    ["Clics", "CTR", "CPC", "Impr.", "Coût"]
  );
  assert.equal(COLONNES.conversion.ici.find((c) => c.nom === "Conv.")!.valeur({ clics: 1, impressions: 1, cout: 1 }), "—");
});

// ── La vue d'ensemble ────────────────────────────────────────────────────────

test("une ligne par mot-clé, ceux sans terme rangé compris, par clics du mot-clé entier", () => {
  const v = vueEnsemble(lu());
  assert.deepEqual(
    v.lignes.map((l) => [l.motCle, l.n, l.nTotal, l.nClusters, l.chiffres.clics]),
    [
      [EXACT, 1, 1, 1, 4],
      [BROAD, 3, 3, 2, 3],
      ["trottinette [EXACT]", 0, 1, 0, 1],
      [PHRASE, 2, 1, 2, 0],
    ]
  );
});

test("la matrice : les clusters qui reçoivent le plus de termes, et la ligne fait 100 %", () => {
  const v = vueEnsemble(lu());
  assert.deepEqual(
    v.colonnes.map((c) => c.id),
    ["11", "12"]
  );
  const velo = v.lignes.find((l) => l.motCle === BROAD)!;
  assert.deepEqual([velo.parCluster.get("11"), velo.parCluster.get("12"), autresDe(velo, v.colonnes)], [1, 2, 0]);
  assert.equal(autresDe(velo, v.colonnes.slice(0, 1)), 2);
});

test("un mot-clé déplié : une ligne par cluster, termes, part et chiffres", () => {
  const d = detailMotCle(lu(), BROAD);
  assert.deepEqual(
    d.map((x) => [x.cluster.id, x.n, x.part, x.clics, x.impressions, x.cout]),
    [
      ["12", 2, 2 / 3, 1, 70, 1.5],
      ["11", 1, 1 / 3, 1, 50, 1.5],
    ]
  );
  assert.deepEqual(
    d[0].termes.map((t) => t.terme),
    ["vélo lausanne", "vélo gratuit"]
  );
});

// ── L'état dans l'URL ────────────────────────────────────────────────────────

test("le serveur ne voit ni le cluster choisi, ni le mot-clé ouvert, ni le cluster déplié", () => {
  assert.deepEqual(sansEtatNavigateur({ vue: "trafic", gm: "clusters", gg: "11", gk: BROAD, gl: "12", jour: "2026-09-01" }), { vue: "trafic", gm: "clusters" });
});

test("un lien écrit par le serveur garde l'état du navigateur, et seulement lui", () => {
  const url = new URLSearchParams({ gg: "11", gk: BROAD, autre: "x" });
  const href = gardeEtatNavigateur("/google?vue=trafic#groupes", url);
  const q = new URLSearchParams(href.split("?")[1].split("#")[0]);
  assert.deepEqual([q.get("vue"), q.get("gg"), q.get("gk"), q.get("gl"), q.get("autre")], ["trafic", "11", BROAD, null, null]);
  assert.ok(href.endsWith("#groupes"));
});

// ── Les noms et les couleurs ─────────────────────────────────────────────────

test("le type de correspondance en mots de Pulse ; sans mot-clé, on le dit", () => {
  assert.equal(nomMotCle(BROAD), "velo [Large]");
  assert.equal(nomMotCle(PHRASE), "location velo [Expression]");
  assert.equal(nomMotCle(""), "Sans mot-clé déclencheur");
});

test("une couleur par cluster : Tableau10 pour les 10 premiers, l'angle d'or ensuite, claire et forte", () => {
  const c = Array.from({ length: 14 }, (_, i) => couleurCluster(i));
  for (const x of c) {
    assert.match(x.clair, /^#[0-9a-f]{6}$/);
    assert.match(x.fort, /^#[0-9a-f]{6}$/);
    assert.notEqual(x.clair, x.fort);
  }
  assert.equal(new Set(c.map((x) => x.fort)).size, c.length);
  // Le premier cluster prend la teinte du bleu Tableau10 (#4e79a7, h ≈ 210°).
  assert.equal(lu().clusters[0].couleur.fort, couleurCluster(0).fort);
});
