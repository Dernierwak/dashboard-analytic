// Harnais du ticket 18 de la construction Google Ads — la carte de proximité
// et la mini-carte au-dessus du module Clusters (`lib/google/carte.ts`).
// Lancer : sh .scratch/google-ads/harnais/18-la-carte/lancer.sh
//
// Positions, clusters et termes inventés, jamais des données client. Valeurs
// attendues calculées à la main. Contexte figé : la récolte du lundi
// 2026-10-05 a lu les clusters sur 90 jours pleins, 7 juil. → 4 oct. ; un
// passage plus ancien avait fini le 2026-09-27.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  carteDe,
  etatTerme,
  foyerDe,
  graduationsLog,
  lirePositions,
  miniCarte,
  nommes,
  PHRASE_PAS_CALCULEE,
  placerDisques,
  quantile,
  rayonDisque,
  type Carte,
  type LignePosition,
  type SourcePositions,
} from "@/lib/google/carte";
import { moduleClusters, type ClusterLu, type ModuleClusters } from "@/lib/google/clusters";
import type { LigneClusterGoogle, LigneTermeGoogle } from "@/lib/google/termes";

const AUJOURDHUI = "2026-10-05";
const DEBUT = "2026-07-07";
const FIN = "2026-10-04";
const ANCIENNE_FIN = "2026-09-27";

function cluster(clusterId: string, libelle: string, clics: number | null, impressions: number | null, termes: [string, number | null, number | null][], fin = FIN): LigneClusterGoogle {
  return {
    campagneId: "222",
    clusterId,
    libelle,
    clics,
    impressions,
    conversions: 0,
    termes: termes.map(([texte, c, i]) => ({ texte, clics: c, impressions: i, conversions: null })),
    debut: fin === FIN ? DEBUT : "2026-06-30",
    fin,
  };
}

function terme(texte: string, motCle: string, clics: number, impressions: number): LigneTermeGoogle {
  return { date: "2026-09-01", campagneId: "222", groupeId: "g1", terme: texte, motCle, motCleType: "BROAD", appariement: "BROAD", impressions, clics, cout: clics };
}

const CLUSTERS: LigneClusterGoogle[] = [
  cluster("11", "location vélo", 30, 1000, [["Location Vélo", 20, 600], ["vélo lausanne", 10, 400]]),
  cluster("12", "vélo gratuit", 5, 100, [["vélo gratuit", 5, 100], ["vélo occasion", null, null]]),
  // Sans aucune position : « hors carte ».
  cluster("13", "réparation", 1, 10, [["réparer vélo", 1, 10]]),
  // Un passage plus ancien du même cluster : pas affiché.
  cluster("11", "location vélo", 99, 9999, [["location ancienne", 1, 1]], ANCIENNE_FIN),
];

const TERMES: LigneTermeGoogle[] = [
  terme("location vélo", "velo", 20, 600),
  terme("vélo lausanne", "velo", 10, 400),
  terme("vélo gratuit", "velo", 5, 100),
  terme("vélo gratuit", "gratuit", 1, 10),
];

function lire(): Extract<ModuleClusters, { etat: "lu" }> {
  const m = moduleClusters({ clusters: CLUSTERS, termes: TERMES, campagne: "222", aujourdhui: AUJOURDHUI });
  assert.equal(m.etat, "lu");
  return m as Extract<ModuleClusters, { etat: "lu" }>;
}

const pos = (clusterId: string, terme: string, x: number, y: number, fin = FIN, campagneId = "222"): LignePosition => ({ campagneId, clusterId, terme, x, y, fin });

const POSITIONS: LignePosition[] = [
  pos("11", "Location Vélo", 0.1, 0.2),
  pos("11", "vélo lausanne", 0.3, 0.4),
  // La même ligne en d'autres casses : un seul point.
  pos("11", "location vélo", 0.9, 0.9),
  pos("12", "vélo gratuit", 0.8, 0.8),
  pos("12", "vélo occasion", 1, 0.6),
  // Une position d'un passage plus ancien : un terme sorti du cluster.
  pos("12", "vélo ancien", 0, 0, ANCIENNE_FIN),
  // Une autre campagne, un cluster qui n'est pas affiché.
  pos("12", "vélo ailleurs", 0.5, 0.5, FIN, "333"),
  pos("99", "fourre-tout", 0.5, 0.5),
];

function carteLue(positions = POSITIONS): Extract<Carte, { etat: "lue" }> {
  const c = carteDe({ module: lire(), clusters: CLUSTERS, positions, campagne: "222" });
  assert.equal(c.etat, "lue");
  return c as Extract<Carte, { etat: "lue" }>;
}

// ── La lecture de la table ───────────────────────────────────────────────────

type Appel = { table: string; colonnes: string; filtres: string[]; ordres: string[]; pages: [number, number][] };

/** Une source à la forme du client PostgREST, qui sert `lignes` par pages et
 *  note ce qu'on lui a demandé. */
function source(lignes: unknown[], erreur: unknown = null): { s: SourcePositions; appel: Appel } {
  const appel: Appel = { table: "", colonnes: "", filtres: [], ordres: [], pages: [] };
  const requete = {
    eq(c: string, v: string) {
      appel.filtres.push(`${c}=${v}`);
      return requete;
    },
    order(c: string, o: { ascending: boolean }) {
      appel.ordres.push(`${c}:${o.ascending ? "asc" : "desc"}`);
      return requete;
    },
    range(de: number, a: number) {
      appel.pages.push([de, a]);
      return Promise.resolve(erreur ? { data: null, error: erreur } : { data: lignes.slice(de, a + 1), error: null });
    },
  };
  return {
    s: {
      from(table: string) {
        appel.table = table;
        return {
          select(colonnes: string) {
            appel.colonnes = colonnes;
            return requete;
          },
        };
      },
    },
    appel,
  };
}

const brute = (i: number) => ({ campaign_id: "222", cluster_id: "11", term: `terme ${i}`, x: String(i / 2500), y: 0.5, window_end: FIN });

test("lecture : la table, la campagne, la fenêtre des clusters affichés, un ordre total", async () => {
  const { s, appel } = source([brute(1)]);
  const lu = await lirePositions(s, "u1", "222", FIN);
  assert.equal(appel.table, "google_ads_term_positions");
  assert.deepEqual(appel.filtres.sort(), ["campaign_id=222", "user_id=u1", `window_end=${FIN}`]);
  assert.deepEqual(appel.ordres, ["id:asc"]);
  assert.deepEqual(lu, [{ campagneId: "222", clusterId: "11", terme: "terme 1", x: 1 / 2500, y: 0.5, fin: FIN }]);
});

test("lecture : paginée par 1 000 — 2 500 positions, trois pages, rien de perdu", async () => {
  const { s, appel } = source(Array.from({ length: 2500 }, (_, i) => brute(i)));
  const lu = await lirePositions(s, "u1", "222", FIN);
  assert.equal(lu?.length, 2500);
  assert.deepEqual(appel.pages, [
    [0, 999],
    [1000, 1999],
    [2000, 2999],
  ]);
  assert.equal(lu?.[2499].terme, "terme 2499");
});

test("lecture : table absente ou en erreur → null, jamais une liste vide", async () => {
  const { s } = source([], { code: "42P01", message: "relation does not exist" });
  assert.equal(await lirePositions(s, "u1", "222", FIN), null);
  const leve: SourcePositions = {
    from() {
      throw new Error("réseau");
    },
  };
  assert.equal(await lirePositions(leve, "u1", "222", FIN), null);
});

test("lecture : une ligne sans terme ou sans coordonnée lisible n'est pas placée en (0, 0)", async () => {
  const { s } = source([brute(1), { ...brute(2), x: null }, { ...brute(3), term: "" }, { ...brute(4), y: "abc" }]);
  const lu = await lirePositions(s, "u1", "222", FIN);
  assert.deepEqual(lu?.map((l) => l.terme), ["terme 1"]);
});

// ── La carte, en données ─────────────────────────────────────────────────────

test("filtre : seules les positions de la window_end des clusters affichés, de la campagne, des clusters affichés", () => {
  const c = carteLue();
  assert.deepEqual(
    c.termes.map((t) => t.cle),
    ["11|location vélo", "11|vélo lausanne", "12|vélo gratuit", "12|vélo occasion"]
  );
});

test("filtre : un terme listé en deux casses est un seul point, le premier lu", () => {
  const t = carteLue().termes.find((x) => x.cle === "11|location vélo");
  assert.deepEqual([t?.x, t?.y], [0.1, 0.2]);
});

test("les chiffres d'un terme sont ceux que Google lui donne dans le cluster ; non rendus → null, jamais 0", () => {
  const c = carteLue();
  const lv = c.termes.find((t) => t.cle === "11|location vélo");
  assert.deepEqual([lv?.clics, lv?.impressions], [20, 600]);
  const occ = c.termes.find((t) => t.cle === "12|vélo occasion");
  assert.deepEqual([occ?.clics, occ?.impressions], [null, null]);
});

test("le centre d'un cluster est le milieu de ses termes", () => {
  const c = carteLue();
  const c11 = c.centres.find((p) => p.id === "11");
  assert.ok(c11);
  assert.ok(Math.abs(c11.x - 0.2) < 1e-12 && Math.abs(c11.y - 0.3) < 1e-12);
  assert.equal(c11.termes, 2);
  const c12 = c.centres.find((p) => p.id === "12");
  assert.ok(c12 && Math.abs(c12.x - 0.9) < 1e-12 && Math.abs(c12.y - 0.7) < 1e-12);
});

test("hors carte : le cluster sans aucune position est nommé, jamais placé", () => {
  const c = carteLue();
  assert.deepEqual(
    c.horsCarte.map((x) => x.id),
    ["13"]
  );
  assert.ok(!c.centres.some((p) => p.id === "13"));
});

test("pas encore calculée : table vide, positions toutes d'un autre passage ou illisibles → pas de carte, une phrase", () => {
  const m = lire();
  const avant = JSON.stringify(m);
  const vide = carteDe({ module: m, clusters: CLUSTERS, positions: [], campagne: "222" });
  assert.deepEqual(vide, { etat: "absente", phrase: PHRASE_PAS_CALCULEE });
  const perimee = carteDe({ module: m, clusters: CLUSTERS, positions: [pos("11", "location vélo", 0.1, 0.1, ANCIENNE_FIN)], campagne: "222" });
  assert.equal(perimee.etat, "absente");
  const illisible = carteDe({ module: m, clusters: CLUSTERS, positions: null, campagne: "222" });
  assert.equal(illisible.etat, "absente");
  assert.match((illisible as { phrase: string }).phrase, /pas encore calculée pour cette campagne/);
  // Le module n'est pas touché : il se lit comme avant.
  assert.equal(JSON.stringify(m), avant);
  assert.equal(m.clusters.length, 3);
});

test("le module Clusters affiche la phrase à la place de la carte, et tout le reste comme avant", () => {
  const src = readFileSync(new URL("../../../../saas/web/components/google/module-clusters.tsx", import.meta.url), "utf8");
  assert.match(src, /carte\?\.etat === "lue" \? \(\s*<CarteClusters/);
  assert.match(src, /carte && <p className="[^"]*">\{carte\.phrase\}<\/p>/);
  // Le choix des clusters et le tableau ne dépendent pas de la carte.
  assert.match(src, /\)\}\s*<ChoixCluster clusters=\{module\.clusters\}/);
});

test("le calcul vit dans un module sans directive (`CLAUDE.md` §8)", () => {
  const src = readFileSync(new URL("../../../../saas/web/lib/google/carte.ts", import.meta.url), "utf8");
  assert.ok(!/^\s*["']use (client|server)["']/m.test(src));
});

// ── Le placement des disques ─────────────────────────────────────────────────

test("disque : rayon en racine des impressions, de 5 au plafond (60 px, ou 1/16 de la largeur)", () => {
  assert.equal(rayonDisque(1000, 1000, 1000), 60);
  assert.equal(rayonDisque(250, 1000, 1000), 5 + 55 * 0.5);
  assert.equal(rayonDisque(1000, 1000, 640), 40);
  assert.equal(rayonDisque(null, 1000, 1000), 5);
});

test("simulation déterministe : deux appels, le même résultat, au dixième près", () => {
  const c = carteLue();
  const m = lire();
  const a = placerDisques(c, m.clusters, 1000, 540);
  const b = placerDisques(c, m.clusters, 1000, 540);
  assert.deepEqual(a, b);
});

test("un disque seul reste au milieu de ses termes (aucune collision)", () => {
  const m = lire();
  const c = carteLue([pos("11", "Location Vélo", 0.25, 0.5), pos("11", "vélo lausanne", 0.75, 0.5)]);
  const [d] = placerDisques(c, m.clusters, 1000, 540);
  // Repère : marge 26 → x = 26 + 0,5 × 948 = 500 ; y = 540 − 26 − 0,5 × 488 = 270.
  assert.deepEqual([d.x0, d.y0, d.x, d.y], [500, 270, 500, 270]);
});

/** Des clusters inventés, tous au même endroit ou presque : la simulation
 *  doit les écarter sans hasard. */
function serres(n: number) {
  const clusters: ClusterLu[] = Array.from({ length: n }, (_, i) => ({
    id: `c${i}`,
    nom: `cluster ${i}`,
    clics: n - i,
    impressions: 100 * (n - i),
    ctr: 0.01,
    couleur: { clair: "#ccc", fort: "#333" },
    place: null,
  }));
  const carte: Extract<Carte, { etat: "lue" }> = {
    etat: "lue",
    termes: [],
    // Les deux premiers exactement superposés : la « secousse » de d3 était au hasard.
    centres: clusters.map((c, i) => ({ id: c.id, x: i < 2 ? 0.5 : 0.5 + (i % 3) * 0.01, y: 0.5 + (i % 2) * 0.01, isolement: 0, termes: 1 })),
    seuilIsolement: 1,
    horsCarte: [],
  };
  return { clusters, carte };
}

test("les collisions écartent les disques, même superposés, sans hasard, dans le cadre", () => {
  const { clusters, carte } = serres(12);
  const a = placerDisques(carte, clusters, 1000, 540);
  assert.deepEqual(a, placerDisques(carte, clusters, 1000, 540));
  let pire = Infinity;
  for (let i = 0; i < a.length; i++)
    for (let j = i + 1; j < a.length; j++) {
      const d = Math.sqrt((a[i].x - a[j].x) ** 2 + (a[i].y - a[j].y) ** 2);
      pire = Math.min(pire, d / (a[i].r + a[j].r));
    }
  // 200 pas ne garantissent pas zéro chevauchement : pas plus de 10 % des rayons.
  assert.ok(pire > 0.9, `chevauchement : ${pire}`);
  for (const d of a) assert.ok(d.x >= d.r && d.x <= 1000 - d.r && d.y >= d.r && d.y <= 540 - d.r);
});

test("étiquettes : les 8 premiers par clics et ceux à l'écart ; un cluster choisi est seul nommé", () => {
  const { clusters, carte } = serres(12);
  // Isolements 0 ; 0,01 ; … ; 0,10 puis 5 : le 80e centile vaut 0,088, donc
  // c9, c10 et c11 sont « à l'écart ». c8 n'est ni dans les 8 ni à l'écart.
  carte.centres.forEach((c, i) => (c.isolement = i === 11 ? 5 : i * 0.01));
  carte.seuilIsolement = quantile(carte.centres.map((c) => c.isolement).sort((a, b) => a - b), 0.8);
  assert.ok(Math.abs(carte.seuilIsolement - 0.088) < 1e-12);
  const n = nommes(
    carte,
    clusters.map((c) => c.id),
    null
  );
  assert.deepEqual([...n].sort(), ["c0", "c1", "c2", "c3", "c4", "c5", "c6", "c7", "c9", "c10", "c11"].sort());
  assert.deepEqual([...nommes(carte, clusters.map((c) => c.id), "c9")], ["c9"]);
  // Un mot-clé suivi nomme en plus les clusters où il a 10 termes ou plus.
  assert.ok(nommes(carte, clusters.map((c) => c.id), null, new Map([["c8", 10]])).has("c8"));
  assert.ok(!nommes(carte, clusters.map((c) => c.id), null, new Map([["c8", 9]])).has("c8"));
});

test("le quantile est celui de d3 (interpolation linéaire)", () => {
  assert.equal(quantile([1, 2, 3, 4, 5], 0.8), 4.2);
  assert.equal(quantile([7], 0.8), 7);
});

// ── Ce que la carte allume ───────────────────────────────────────────────────

test("foyer : cluster choisi → ses termes forts, pâles hors du mot-clé regardé, les autres effacés", () => {
  const m = lire();
  const c = carteLue();
  const t = (cle: string) => c.termes.find((x) => x.cle === cle)!;
  const f0 = foyerDe(m, "11", null, null);
  assert.equal(etatTerme(t("11|location vélo"), f0, "11"), "fort");
  assert.equal(etatTerme(t("12|vélo gratuit"), f0, "11"), "efface");
  const f1 = foyerDe(m, "12", "gratuit [BROAD]", null);
  assert.equal(etatTerme(t("12|vélo gratuit"), f1, "12"), "fort");
  assert.equal(etatTerme(t("12|vélo occasion"), f1, "12"), "pale");
  assert.equal(etatTerme(t("11|location vélo"), null, null), "repos");
});

test("foyer : un mot-clé survolé prévisualise, le fixé (gk) suit ; ses termes par cluster", () => {
  const m = lire();
  const f = foyerDe(m, null, "velo [BROAD]", "gratuit [BROAD]");
  assert.ok(f && f.mode === "mot-clé");
  assert.equal(f.apercu, true);
  assert.equal(f.n, 3);
  assert.deepEqual([...f.parCluster], [["11", 2], ["12", 1]]);
  const fixe = foyerDe(m, null, null, "gratuit [BROAD]");
  assert.ok(fixe && fixe.mode === "mot-clé" && !fixe.apercu && fixe.n === 1);
  assert.equal(foyerDe(m, null, null, null), null);
});

// ── La mini-carte ────────────────────────────────────────────────────────────

const LU = lire();

test("mini-carte : impressions en log, de la moitié du plus petit à 110 % du plus grand", () => {
  const mc = miniCarte(LU.clusters, 250, 170)!;
  assert.deepEqual(mc.domaineX, [5, 1100]);
  // Marges : gauche 30, droite 8 + 12 → de 30 à 230.
  assert.equal(mc.x(5), 30);
  assert.ok(Math.abs(mc.x(1100) - 230) < 1e-9);
  // Le milieu géométrique tombe au milieu : c'est du log.
  assert.ok(Math.abs(mc.x(Math.sqrt(5 * 1100)) - 130) < 1e-9);
  // Hors du domaine : borné.
  assert.equal(mc.x(1), 30);
});

test("mini-carte : clics en symlog — zéro en bas, le maximum en haut, 1 clic plus haut qu'en linéaire", () => {
  const mc = miniCarte(LU.clusters, 250, 170)!;
  assert.deepEqual(mc.domaineY, [0, 33]);
  // Bas : 170 − 18 = 152 ; haut : 8 + 12 = 20.
  assert.equal(mc.y(0), 152);
  assert.ok(Math.abs(mc.y(33) - 20) < 1e-9);
  const t = (152 - mc.y(1)) / 132;
  assert.ok(Math.abs(t - Math.log(2) / Math.log(34)) < 1e-12);
  assert.ok(t > 1 / 33);
  assert.deepEqual(mc.graduationsY, [0, 10]);
});

test("mini-carte : deux lignes de CTR constant, 5 % et 20 %, sur clics = impressions × CTR", () => {
  const mc = miniCarte(LU.clusters, 250, 170)!;
  assert.deepEqual(
    mc.lignesCtr.map((l) => l.ctr),
    [0.05, 0.2]
  );
  for (const l of mc.lignesCtr) {
    const pts = [...l.chemin.matchAll(/[ML](-?[\d.]+),(-?[\d.]+)/g)].map((p) => [Number(p[1]), Number(p[2])]);
    assert.equal(pts.length, 41);
    // Le premier point : impressions = 5, clics = 5 × CTR.
    assert.ok(Math.abs(pts[0][0] - 30) < 0.06);
    assert.ok(Math.abs(pts[0][1] - mc.y(5 * l.ctr)) < 0.06);
    // Au-delà du maximum des clics, la ligne reste au plafond.
    assert.ok(pts.every((p) => p[1] >= 20 - 0.06));
  }
});

test("mini-carte : graduations log en puissances de 10, ou en 1-2-5 sur un domaine étroit", () => {
  assert.deepEqual(graduationsLog([5, 1100]), [10, 100, 1000]);
  assert.deepEqual(graduationsLog([60, 330]), [100, 200]);
});

test("mini-carte : un cluster sans impressions ou sans clics rendus n'y a pas de place ; aucun clic → domaine 0 à 1", () => {
  const sans = LU.clusters.map((c) => ({ ...c, clics: null }));
  assert.equal(miniCarte(sans, 250, 170), null);
  const zero = LU.clusters.map((c) => ({ ...c, clics: 0 }));
  const mc = miniCarte(zero, 250, 170)!;
  assert.deepEqual(mc.domaineY, [0, 1]);
  assert.ok(Number.isFinite(mc.y(0)));
});
