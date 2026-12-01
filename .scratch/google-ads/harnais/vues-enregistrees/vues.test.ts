// Harnais des vues enregistrées de la page Google (`lib/google/vues.ts`).
// Lancer : sh .scratch/google-ads/harnais/vues-enregistrees/lancer.sh
//
// Contexte figé : lundi 2026-10-05 est le dernier Jour de travail → semaine
// mesurée 28 sept.–4 oct. ; les raccourcis finissent le 4 oct. (28 jours :
// 7 sept.–4 oct.). Valeurs attendues écrites à la main.
import { test } from "node:test";
import assert from "node:assert/strict";
import { periodeDe, raccourcisDe } from "@/lib/google/lecture";
import {
  lienDeLaVue,
  nomDeVue,
  NOM_MAX,
  paramsDeLaVue,
  redirectionParDefaut,
  SANS_FILTRE_VALEUR,
  vueActive,
  type VueEnregistree,
} from "@/lib/google/vues";

const CTX = { aujourdhui: "2026-10-05", dernierJourDeTravail: "2026-10-05" };
const RACCOURCIS = raccourcisDe(periodeDe({}, CTX), CTX);

test("une vue garde les filtres de la page, jamais le panneau ouvert ni la vue par défaut", () => {
  assert.deepEqual(
    paramsDeLaVue({ vue: "notoriete", campagne: "222", jour: "2026-09-30", annonce: "9", gm: "clusters", comparer: ["a", "b"] }, RACCOURCIS),
    { campagne: "222", gm: "clusters", comparer: ["a", "b"] }
  );
});

test("une période choisie par raccourci s'enregistre glissante : la vue suit les semaines", () => {
  assert.deepEqual(paramsDeLaVue({ from: "2026-09-07", to: "2026-10-04", vue: "trafic" }, RACCOURCIS), { vue: "trafic", glissant: "28" });
});

test("les 7 derniers jours sont la semaine mesurée, la période par défaut : rien ne s'enregistre", () => {
  assert.deepEqual(paramsDeLaVue({ from: "2026-09-28", to: "2026-10-04" }, RACCOURCIS), {});
});

test("des dates choisies au calendrier restent ces dates-là", () => {
  assert.deepEqual(paramsDeLaVue({ from: "2026-08-01", to: "2026-08-31" }, RACCOURCIS), { from: "2026-08-01", to: "2026-08-31" });
});

test("appliquer une vue remet toute la page dans son état : le glissant redevient les dates du jour", () => {
  assert.equal(
    lienDeLaVue({ vue: "trafic", glissant: "28", comparer: ["a", "b"] }, RACCOURCIS),
    "/google?vue=trafic&comparer=a&comparer=b&from=2026-09-07&to=2026-10-04"
  );
});

test("un glissant qui ne correspond plus à aucun raccourci retombe sur la semaine mesurée", () => {
  assert.equal(lienDeLaVue({ glissant: "30", campagne: "222" }, RACCOURCIS), "/google?campagne=222");
});

const VUES: VueEnregistree[] = [
  { id: "v1", nom: "Search, 4 semaines", params: { campagne: "222", glissant: "28" }, parDefaut: false },
  { id: "v2", nom: "Trafic", params: { vue: "trafic" }, parDefaut: true },
];

test("la vue active est celle dont les filtres sont ceux de la page, panneau ouvert compris", () => {
  assert.equal(vueActive(VUES, { campagne: "222", from: "2026-09-07", to: "2026-10-04", jour: "2026-09-30" }, RACCOURCIS), "v1");
});

test("un filtre de plus, et plus aucune vue n'est active", () => {
  assert.equal(vueActive(VUES, { vue: "trafic", gm: "clusters" }, RACCOURCIS), null);
});

test("l'ordre des cases cochées ne change pas la vue", () => {
  const vues: VueEnregistree[] = [{ id: "v3", nom: "Duo", params: { comparer: ["a", "b"] }, parDefaut: false }];
  assert.equal(vueActive(vues, { comparer: ["b", "a"] }, RACCOURCIS), "v3");
});

test("ouvrir /google sans rien applique la vue par défaut", () => {
  assert.equal(redirectionParDefaut({}, VUES, RACCOURCIS), "/google?vue=trafic");
});

test("le moindre paramètre dit que la personne a choisi : la vue par défaut ne s'impose pas", () => {
  assert.equal(redirectionParDefaut({ filtres: SANS_FILTRE_VALEUR }, VUES, RACCOURCIS), null);
});

test("sans vue par défaut, rien ne bouge", () => {
  assert.equal(redirectionParDefaut({}, [VUES[0]], RACCOURCIS), null);
});

test("une vue par défaut sans aucun filtre ne redirige pas sur elle-même", () => {
  assert.equal(redirectionParDefaut({}, [{ id: "v4", nom: "Brut", params: {}, parDefaut: true }], RACCOURCIS), null);
});

test("un nom de vue se rogne, et vide il n'existe pas", () => {
  assert.equal(nomDeVue("  Search  "), "Search");
  assert.equal(nomDeVue("   "), null);
  assert.equal(nomDeVue("x".repeat(NOM_MAX + 1)), null);
});
