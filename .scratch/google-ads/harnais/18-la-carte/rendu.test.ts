// Harnais du ticket 18 — le rendu serveur de la carte (`carte-clusters.tsx`),
// sur des clusters et des positions inventés. Ce n'est pas un contrôle
// visuel : il vérifie que le composant se rend sans lever, que deux rendus
// sont identiques (le serveur et le navigateur doivent écrire la même carte,
// sinon l'hydratation casse) et ce que chaque état écrit.
// Lancer : sh .scratch/google-ads/harnais/18-la-carte/lancer.sh
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { CarteClusters } from "@/components/google/carte-clusters";
import { carteDe, type Carte, type LignePosition } from "@/lib/google/carte";
import { analyseCluster, moduleClusters, type ModuleClusters } from "@/lib/google/clusters";
import type { LigneClusterGoogle, LigneTermeGoogle } from "@/lib/google/termes";

// React et son rendu serveur, pris dans `saas/web` : le même exemplaire que
// celui du composant.
const exiger = createRequire(pathToFileURL(`${process.env.WEB}/package.json`).href);
const { createElement } = exiger("react") as typeof import("react");
const { renderToStaticMarkup } = exiger("react-dom/server") as typeof import("react-dom/server");

const FIN = "2026-10-04";

function cluster(clusterId: string, libelle: string, clics: number, impressions: number, termes: string[]): LigneClusterGoogle {
  return {
    campagneId: "222",
    clusterId,
    libelle,
    clics,
    impressions,
    conversions: 0,
    termes: termes.map((texte) => ({ texte, clics: 1, impressions: 10, conversions: null })),
    debut: "2026-07-07",
    fin: FIN,
  };
}

const NOMS = ["location vélo", "vélo gratuit", "réparation", "vélo électrique", "pièces", "casque", "antivol", "pneu", "selle", "cadre", "chaîne", "frein"];
const CLUSTERS = NOMS.map((n, i) => cluster(String(10 + i), n, 100 - i * 8, 2000 - i * 150, [`${n} a`, `${n} b`, `${n} c`]));
// Le dernier cluster n'a aucune position : « hors carte ».
const POSITIONS: LignePosition[] = CLUSTERS.slice(0, -1).flatMap((c, i) =>
  c.termes.map((t, j) => ({ campagneId: "222", clusterId: c.clusterId, terme: t.texte, x: ((i * 37 + j * 11) % 100) / 100, y: ((i * 53 + j * 7) % 100) / 100, fin: FIN }))
);
const TERMES: LigneTermeGoogle[] = CLUSTERS.flatMap((c) =>
  c.termes.map((t) => ({ date: "2026-09-01", campagneId: "222", groupeId: "g1", terme: t.texte, motCle: "velo", motCleType: "BROAD", appariement: "BROAD", impressions: 10, clics: 1, cout: 1 }))
);

const m = moduleClusters({ clusters: CLUSTERS, termes: TERMES, campagne: "222", aujourdhui: "2026-10-05" }) as Extract<ModuleClusters, { etat: "lu" }>;
const carte = carteDe({ module: m, clusters: CLUSTERS, positions: POSITIONS, campagne: "222" }) as Extract<Carte, { etat: "lue" }>;

function rendre(choisi: string | null, fixe: string | null = null) {
  return renderToStaticMarkup(
    createElement(CarteClusters, {
      carte,
      module: m,
      analyse: choisi ? analyseCluster(m, choisi) : null,
      choisi,
      survole: null,
      fixe,
      choisir: () => {},
      survolerMotCle: () => {},
    })
  );
}

test("la carte se rend, deux fois à l'identique", () => {
  assert.equal(carte.etat, "lue");
  const a = rendre(null);
  assert.equal(a, rendre(null));
  assert.match(a, /Agrandir la carte/);
  assert.match(a, /Performance des clusters · ● cluster · ◆ mot-clé/);
  assert.match(a, /CTR 5 %/);
  assert.match(a, /CTR 20 %/);
  // 33 termes placés, 11 disques, 12 points sur la mini-carte.
  assert.equal((a.match(/<circle/g) ?? []).length, 33 + 11 + 12);
});

test("hors carte : le cluster sans position est nommé sous la carte", () => {
  assert.match(rendre(null), /Hors carte<\/b> \(aucun terme placé\)[^]*frein/);
});

test("rien de choisi : les 8 premiers et ceux à l'écart sont nommés ; un cluster choisi : lui seul", () => {
  const nomsEcrits = (html: string) => NOMS.filter((n) => html.includes(`>${n}</text>`));
  const repos = nomsEcrits(rendre(null));
  for (const n of NOMS.slice(0, 8)) assert.ok(repos.includes(n), n);
  assert.deepEqual(nomsEcrits(rendre("12")), ["réparation"]);
});

test("un mot-clé fixé dans la vue d'ensemble : son losange sur la mini-carte, la phrase « Suivi »", () => {
  const html = rendre(null, "velo [BROAD]");
  assert.match(html, /Suivi : « <b[^>]*>velo \[Large\]<\/b> », 36 termes dans 12 clusters/);
  assert.match(html, /<path d="M0,-/);
});
