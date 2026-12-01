// Harnais de la mise en page Google Ads (retour de David du 2026-12-01) :
// le module « Campagnes et annonces » rangé par type, et la grappe choisie des
// Groupes de termes (`lib/google/tableau.ts`, `lib/google/termes.ts`).
// Lancer : sh .scratch/google-ads/harnais/11-la-mise-en-page/lancer.sh
//
// Valeurs attendues calculées à la main. Contexte figé : lundi 2026-10-05 est
// le dernier Jour de travail → semaine mesurée 28 sept.–4 oct.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { LigneGoogle } from "@/lib/google/lecture";
import { sansEtatNavigateur } from "@/lib/google/liens";
import { sectionsParType, tableauDe } from "@/lib/google/tableau";
import { avecGrappe, basculerGrappe, denominateurPart, grappeChoisie, partDeGrappe, tousLesTermes, type Grappe } from "@/lib/google/termes";

const CTX = { aujourdhui: "2026-10-05", dernierJourDeTravail: "2026-10-05" };

function campagne(id: string, nom: string, type: string | null, cout: number): LigneGoogle {
  return { date: "2026-09-28", campagneId: id, campagneNom: nom, typeCampagne: type, cout, impressions: 100, clics: 10, conversions: 1 };
}

// ── Campagnes et annonces : rangées par type, de la plus coûteuse ────────────

const LIGNES = [
  campagne("1", "Search marque", "SEARCH", 40),
  campagne("2", "Search concurrents", "SEARCH", 90),
  campagne("3", "PMax boutique", "PERFORMANCE_MAX", 300),
  campagne("4", "Display remarketing", "DISPLAY", 5),
  campagne("5", "Shopping", "SHOPPING", 20),
  campagne("6", "Vieille campagne", null, 60),
];

test("une section par type, la plus coûteuse en tête", () => {
  const s = sectionsParType(tableauDe(LIGNES, [], { vue: "trafic" }, CTX));
  assert.deepEqual(
    s.map((x) => [x.libelle, x.cout]),
    [
      ["PMax", 300],
      ["Search", 130],
      ["Type non lu", 60],
      ["Autres types", 20],
      ["Display", 5],
    ]
  );
});

test("dans une section, les campagnes vont de la plus coûteuse à la moins coûteuse, quelle que soit la vue", () => {
  // Vue Trafic : le Tableau classe par clics (égaux ici) — la section, elle, par coût.
  const search = sectionsParType(tableauDe(LIGNES, [], { vue: "trafic" }, CTX)).find((x) => x.libelle === "Search")!;
  assert.deepEqual(
    search.campagnes.map((c) => c.nom),
    ["Search concurrents", "Search marque"]
  );
});

test("une campagne porte son coût de la période, lu dans google_ads_insights", () => {
  const t = tableauDe(LIGNES, [], { vue: "notoriete" }, CTX);
  assert.equal(t.lignes.find((l) => l.nom === "PMax boutique")!.cout, 300);
});

test("aucune campagne → aucune section", () => {
  assert.deepEqual(sectionsParType(tableauDe([], [], {}, CTX)), []);
});

// ── La grappe choisie ────────────────────────────────────────────────────────

function grappe(id: string, clics: number | null, cout: number | null = 1, termes: [string, number | null][] = []): Grappe {
  return {
    id,
    libelle: id,
    correspondance: null,
    chiffres: { clics, impressions: 100, conversions: 1, cout },
    termes: termes.map(([texte, c]) => ({ texte, chiffres: { clics: c, impressions: 10, conversions: 0, cout: 1 }, appariement: null })),
    masques: null,
    raisonMasques: null,
    special: null,
    couleur: "#2a78d6",
  };
}
const GRAPPES = [grappe("a", 54), grappe("b", 36), grappe("c", 10)];

test("la grappe de l'URL est retrouvée par son id", () => {
  assert.equal(grappeChoisie(GRAPPES, "b"), 1);
});

test("une grappe absente des grappes lues ne sélectionne rien (lien d'une autre période)", () => {
  assert.equal(grappeChoisie(GRAPPES, "zz"), null);
});

test("sans paramètre, rien n'est choisi", () => {
  assert.equal(grappeChoisie(GRAPPES, null), null);
});

test("cliquer une autre grappe la choisit", () => {
  assert.equal(basculerGrappe("a", "b"), "b");
});

test("recliquer la grappe choisie la désélectionne", () => {
  assert.equal(basculerGrappe("a", "a"), null);
});

test("le lien de la grappe ne change que gg, et garde le reste de l'URL et l'ancre", () => {
  assert.equal(avecGrappe("/google?vue=trafic&gm=clusters&jour=2026-09-30#groupes", "b"), "/google?vue=trafic&gm=clusters&jour=2026-09-30&gg=b#groupes");
});

test("désélectionner retire gg", () => {
  assert.equal(avecGrappe("/google?gg=b&gt=impressions#groupes", null), "/google?gt=impressions#groupes");
});

test("désélectionner la seule clé rend le chemin nu", () => {
  assert.equal(avecGrappe("/google?gg=b", null), "/google");
});

// ── La part d'une bulle et son dénominateur ──────────────────────────────────

test("la part d'une grappe est sa mesure sur la somme de toutes les grappes", () => {
  assert.equal(partDeGrappe(GRAPPES, 0, "clics"), 0.54);
});

test("une grappe sans la mesure n'a pas de part (pas un zéro)", () => {
  assert.equal(partDeGrappe([grappe("a", null), grappe("b", 10)], 0, "clics"), null);
});

test("une grappe sans la mesure rend toutes les parts incalculables : le dénominateur serait faux", () => {
  assert.equal(partDeGrappe([grappe("a", null), grappe("b", 10)], 1, "clics"), null);
});

test("une somme nulle ne donne pas de part", () => {
  assert.equal(partDeGrappe([grappe("a", 0), grappe("b", 0)], 0, "clics"), null);
});

test("dénominateur Mots-clés, toutes les campagnes", () => {
  assert.equal(denominateurPart("mots-cles", "clics", null), "des clics des termes de recherche listés de tes campagnes Search sur la période");
});

test("dénominateur Mots-clés, une campagne", () => {
  assert.equal(denominateurPart("mots-cles", "cout", "Search marque"), "du coût des termes de recherche listés de « Search marque » sur la période");
});

test("dénominateur Clusters, niveau compte", () => {
  assert.equal(denominateurPart("clusters", "impressions", null), "des impressions de tous les clusters du compte sur leur fenêtre de 90 jours");
});

test("dénominateur Clusters, une campagne", () => {
  assert.equal(denominateurPart("clusters", "conversions", "Search Vélo"), "des conversions des clusters de « Search Vélo » sur leur fenêtre de 90 jours");
});

// ── Tous les termes, quand aucune grappe n'est choisie ───────────────────────

test("tous les termes, chacun avec sa grappe, du plus gros au plus petit, « — » en dernier", () => {
  const g = [grappe("a", 10, 1, [["x", 3], ["y", null]]), grappe("b", 10, 1, [["z", 7]])];
  assert.deepEqual(
    tousLesTermes(g, "clics").map((t) => [t.texte, t.grappe]),
    [
      ["z", 1],
      ["x", 0],
      ["y", 0],
    ]
  );
});

// ── Ce que la page donne à ses liens ─────────────────────────────────────────

test("les liens de la page ne portent ni le jour ni la grappe : le navigateur les tient", () => {
  assert.deepEqual(sansEtatNavigateur({ vue: "trafic", jour: "2026-09-29", gg: "b", gm: "clusters" }), { vue: "trafic", gm: "clusters" });
});
