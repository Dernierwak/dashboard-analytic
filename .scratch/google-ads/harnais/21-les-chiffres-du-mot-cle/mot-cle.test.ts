// Harnais du ticket 21 de la construction Google Ads — les chiffres du
// mot-clé selon le rapport de mots-clés de Google, dans le tableau du cluster
// (`lib/google/clusters.ts`, `lib/google/mots-cles.ts`).
// Lancer : sh .scratch/google-ads/harnais/21-les-chiffres-du-mot-cle/lancer.sh
//
// Lignes inventées, jamais des données client. Valeurs attendues calculées à
// la main. Contexte figé : la récolte du lundi 2026-10-05 a lu les clusters
// sur 90 jours pleins, 7 juil. → 4 oct. ; le 5 est le jour en cours.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  analyseCluster,
  COLONNES,
  ecartMotCle,
  moduleClusters,
  type LigneMotCleGoogle,
  type ModuleClusters,
} from "@/lib/google/clusters";
import { lireMotsClesFenetre, type SourceMotsCles } from "@/lib/google/mots-cles";
import type { LigneClusterGoogle, LigneTermeGoogle } from "@/lib/google/termes";

const AUJOURDHUI = "2026-10-05";
const DEBUT = "2026-07-07";
const FIN = "2026-10-04";
const FENETRE = { debut: DEBUT, fin: FIN };

function cluster(clusterId: string, libelle: string, clics: number, impressions: number, termes: string[]): LigneClusterGoogle {
  return {
    campagneId: "222",
    clusterId,
    libelle,
    clics,
    impressions,
    conversions: 0,
    termes: termes.map((texte) => ({ texte, clics: null, impressions: null, conversions: null })),
    debut: DEBUT,
    fin: FIN,
  };
}

function terme(date: string, texte: string, motCle: string, type: string, clics: number | null, impressions: number | null, cout: number | null): LigneTermeGoogle {
  return { date, campagneId: "222", groupeId: "g1", terme: texte, motCle, motCleType: type, appariement: type, impressions, clics, cout, conversions: 0 };
}

function motCle(date: string, groupeId: string, texte: string, type: string, clics: number | null, impressions: number | null, cout: number | null, campagneId = "222"): LigneMotCleGoogle {
  return { date, campagneId, groupeId, motCle: texte, motCleType: type, clics, impressions, cout };
}

const CLUSTERS = [cluster("11", "location vélo", 18, 300, ["location vélo", "vélo lausanne"])];

const TERMES: LigneTermeGoogle[] = [
  // « location velo » [EXACT] : 4 clics détaillés dans la fenêtre, dont 3 ici.
  terme("2026-09-01", "location vélo", "location velo", "EXACT", 3, 40, 6),
  terme("2026-09-03", "location pas chère", "location velo", "EXACT", 1, 10, 2),
  terme("2026-09-01", "vélo lausanne", "location velo", "PHRASE", 0, 5, 0),
  terme("2026-09-01", "vélo lausanne", "velo", "BROAD", 2, 50, 3),
];

const MOTS_CLES: LigneMotCleGoogle[] = [
  // Le même mot-clé dans deux groupes d'annonces : un seul mot-clé, sommé.
  motCle("2026-09-01", "g1", "location velo", "EXACT", 5, 60, 10),
  motCle("2026-09-02", "g2", "location velo", "EXACT", 3, 40, 6),
  // Même texte, autre correspondance : un autre mot-clé.
  motCle("2026-09-01", "g1", "location velo", "PHRASE", 0, 5, 0),
  // Autant de clics que ses termes détaillés : pas d'écart.
  motCle("2026-09-01", "g1", "velo", "BROAD", 2, 50, 3),
  // Le jour en cours, avant la fenêtre, une autre campagne : exclus.
  motCle(AUJOURDHUI, "g1", "location velo", "EXACT", 100, 100, 100),
  motCle("2026-07-01", "g1", "location velo", "EXACT", 50, 500, 50),
  motCle("2026-09-01", "g1", "location velo", "EXACT", 70, 700, 70, "333"),
];

const EXACT = "location velo [EXACT]";
const PHRASE = "location velo [PHRASE]";
const BROAD = "velo [BROAD]";

function lire(motsCles: LigneMotCleGoogle[] | null = MOTS_CLES) {
  const m: ModuleClusters = moduleClusters({ clusters: CLUSTERS, termes: TERMES, motsCles, campagne: "222", aujourdhui: AUJOURDHUI });
  assert.equal(m.etat, "lu");
  return m as Extract<ModuleClusters, { etat: "lu" }>;
}
function ligne(cle: string, motsCles?: LigneMotCleGoogle[] | null) {
  return analyseCluster(lire(motsCles), "11")!.motsCles.find((k) => k.motCle === cle)!;
}

// ── La somme ─────────────────────────────────────────────────────────────────

test("un mot-clé de plusieurs groupes d'annonces se somme par texte + type, sur la fenêtre, sans le jour en cours", () => {
  const r = new Map(lire().rapport!.map((x) => [x.motCle, x]));
  assert.deepEqual(r.get(EXACT), { motCle: EXACT, clics: 8, impressions: 100, cout: 16 });
  assert.deepEqual(r.get(PHRASE), { motCle: PHRASE, clics: 0, impressions: 5, cout: 0 });
  assert.equal(r.size, 3);
});

test("la ligne du tableau porte le rapport, avec les colonnes de la vue", () => {
  const k = ligne(EXACT);
  assert.deepEqual(k.rapport, { clics: 8, impressions: 100, cout: 16 });
  assert.deepEqual(
    COLONNES.trafic.court.map((c) => c.valeur(k.rapport!)),
    ["8", "8 %", "2,00 CHF"]
  );
  assert.deepEqual(
    COLONNES.notoriete.court.map((c) => c.nom),
    ["Impr.", "CPM", "CTR"]
  );
});

// ── L'écart avec les termes détaillés ────────────────────────────────────────

test("l'écart : les clics du mot-clé que ses termes détaillés (tous clusters confondus) n'expliquent pas", () => {
  // 8 clics au rapport ; ses termes détaillés de la fenêtre en font 4.
  assert.deepEqual(ligne(EXACT).ecart, { google: 8, detailles: 4, caches: 4 });
  // Autant de clics que ses termes : rien à dire.
  assert.equal(ligne(BROAD).ecart, null);
});

test("un chiffre absent ne fabrique pas d'écart, et ne se lit pas comme un zéro", () => {
  assert.equal(ecartMotCle({ clics: null, impressions: 1, cout: 1 }, { clics: 2, impressions: 1, cout: 1 }), null);
  assert.equal(ecartMotCle({ clics: 5, impressions: 1, cout: 1 }, null), null);
  assert.equal(ecartMotCle(null, { clics: 2, impressions: 1, cout: 1 }), null);
  const k = ligne(EXACT, [...MOTS_CLES, motCle("2026-09-03", "g1", "location velo", "EXACT", null, 10, 1)]);
  assert.equal(k.rapport!.clics, null);
  assert.equal(k.rapport!.impressions, 110);
  assert.equal(COLONNES.trafic.court[0].valeur(k.rapport!), "—");
  assert.equal(k.ecart, null);
});

// ── Les « — » ────────────────────────────────────────────────────────────────

test("un CPC sans clic s'affiche « — », jamais 0", () => {
  const k = ligne(PHRASE);
  assert.equal(k.rapport!.clics, 0);
  assert.equal(COLONNES.trafic.court.find((c) => c.nom === "CPC")!.valeur(k.rapport!), "—");
  assert.equal(COLONNES.trafic.court.find((c) => c.nom === "CTR")!.valeur(k.rapport!), "0 %");
});

test("un mot-clé sans ligne au rapport reste « — »", () => {
  const k = ligne(BROAD, MOTS_CLES.filter((l) => l.motCle !== "velo"));
  assert.equal(k.rapport, null);
  assert.equal(k.ecart, null);
  assert.equal(analyseCluster(lire(MOTS_CLES.filter((l) => l.motCle !== "velo")), "11")!.etatRapport, "lu");
});

test("table vide pour la campagne : « vide » ; illisible (ou non passée) : « illisible » — le reste du module se lit", () => {
  const vide = analyseCluster(lire(MOTS_CLES.filter((l) => l.campagneId !== "222")), "11")!;
  assert.equal(vide.etatRapport, "vide");
  assert.ok(vide.motsCles.every((k) => k.rapport === null && k.ecart === null));
  assert.equal(analyseCluster(lire(null), "11")!.etatRapport, "illisible");
  const sansChamp = moduleClusters({ clusters: CLUSTERS, termes: TERMES, campagne: "222", aujourdhui: AUJOURDHUI });
  assert.equal(analyseCluster(sansChamp as Extract<ModuleClusters, { etat: "lu" }>, "11")!.etatRapport, "illisible");
  assert.equal(analyseCluster(lire(null), "11")!.clics, 5, "les termes du cluster restent lus");
});

// ── La lecture en base ───────────────────────────────────────────────────────

/** Une source à la forme du client PostgREST : elle APPLIQUE les filtres
 *  reçus à une table en mémoire et plafonne chaque réponse à 1 000 lignes. */
function sourceInventee(table: Record<string, unknown>[], journal: { ranges: [number, number][]; filtres: string[]; table?: string }, erreur?: unknown): SourceMotsCles {
  return {
    from(t) {
      journal.table = t;
      return {
        select() {
          const filtres: ((r: Record<string, unknown>) => boolean)[] = [];
          const requete = {
            eq(c: string, v: string) {
              journal.filtres.push(`eq ${c}`);
              filtres.push((r) => r[c] === v);
              return requete;
            },
            gte(c: string, v: string) {
              journal.filtres.push(`gte ${c}`);
              filtres.push((r) => String(r[c]) >= v);
              return requete;
            },
            lte(c: string, v: string) {
              journal.filtres.push(`lte ${c}`);
              filtres.push((r) => String(r[c]) <= v);
              return requete;
            },
            lt(c: string, v: string) {
              journal.filtres.push(`lt ${c}`);
              filtres.push((r) => String(r[c]) < v);
              return requete;
            },
            order(c: string) {
              journal.filtres.push(`order ${c}`);
              return requete;
            },
            range(de: number, a: number) {
              journal.ranges.push([de, a]);
              const lignes = table.filter((r) => filtres.every((f) => f(r)));
              return Promise.resolve(erreur ? { data: null, error: erreur } : { data: lignes.slice(de, Math.min(a + 1, de + 1000)), error: null });
            },
          };
          return requete;
        },
      };
    },
  };
}

function base(i: number, date: string, campagne = "222", user = "u1") {
  return {
    id: i,
    user_id: user,
    date_start: date,
    campaign_id: campagne,
    ad_group_id: `g${i % 7}`,
    keyword_text: "location velo",
    keyword_match_type: "EXACT",
    impressions: "10",
    clicks: 1,
    cost_micros: 1_500_000,
  };
}

test("la lecture pagine au-delà de 1 000 lignes, filtre campagne, compte et fenêtre, sans le jour en cours", async () => {
  const table = [
    ...Array.from({ length: 2345 }, (_, i) => base(i, "2026-09-01")),
    base(9001, AUJOURDHUI),
    base(9002, "2026-07-01"),
    base(9003, "2026-09-01", "333"),
    base(9004, "2026-09-01", "222", "u2"),
  ];
  const journal = { ranges: [] as [number, number][], filtres: [] as string[] };
  const lignes = await lireMotsClesFenetre(sourceInventee(table, journal), "u1", "222", FENETRE, AUJOURDHUI);
  assert.equal(journal.table, "google_ads_keywords");
  assert.equal(lignes!.length, 2345);
  assert.deepEqual(journal.ranges, [
    [0, 999],
    [1000, 1999],
    [2000, 2999],
  ]);
  assert.ok(journal.filtres.includes("lt date_start"), "le jour en cours est exclu dès la requête");
  assert.ok(journal.filtres.includes("order id"), "un ordre total, sinon deux pages se recouvrent");
  // Coût converti des millionièmes, nombres lus tels quels.
  assert.deepEqual(lignes![0], { date: "2026-09-01", campagneId: "222", groupeId: "g0", motCle: "location velo", motCleType: "EXACT", impressions: 10, clics: 1, cout: 1.5 });
  // Et la somme du module porte bien les 2 345 lignes, des 7 groupes d'annonces.
  const r = lire(lignes).rapport!;
  assert.equal(r.length, 1);
  assert.equal(r[0].clics, 2345);
  assert.equal(r[0].impressions, 23450);
});

test("une valeur NULL en base reste `null`", async () => {
  const journal = { ranges: [] as [number, number][], filtres: [] as string[] };
  const l = { ...base(1, "2026-09-01"), clicks: null, cost_micros: null };
  const [x] = (await lireMotsClesFenetre(sourceInventee([l], journal), "u1", "222", FENETRE, AUJOURDHUI))!;
  assert.equal(x.clics, null);
  assert.equal(x.cout, null);
});

test("une table illisible rend `null`, jamais une liste vide", async () => {
  const journal = { ranges: [] as [number, number][], filtres: [] as string[] };
  assert.equal(await lireMotsClesFenetre(sourceInventee([], journal, { message: "relation absente" }), "u1", "222", FENETRE, AUJOURDHUI), null);
});

// ── L'écran ──────────────────────────────────────────────────────────────────

test("la mention « à récolter (ticket 14) » a quitté le tableau du cluster", () => {
  const ecran = readFileSync(`${process.env.WEB}/components/google/module-clusters.tsx`, "utf8");
  assert.ok(!ecran.includes("à récolter (ticket 14)"));
  assert.ok(ecran.includes("viennent de termes que Google ne détaille pas"));
});
