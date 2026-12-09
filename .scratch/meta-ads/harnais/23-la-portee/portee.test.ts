// Harnais du ticket 23 — la portée et la fréquence d'une période entière
// (`lib/meta/portee.ts`). Lancer : sh .scratch/meta-ads/harnais/23-la-portee/lancer.sh
//
// Contexte figé : lundi 2026-10-05 est le dernier Jour de travail → semaine
// mesurée 28 sept.–4 oct., période d'avant 21–27 sept.
import { test } from "node:test";
import assert from "node:assert/strict";
import { periodeDe } from "@/lib/meta/lecture";
import {
  cibleDe, porteeDe, rondsDe, RAISON_NON_LUE, RAISON_NON_RENDUE, RAISON_PERIODE, RAISON_SANS_DIFFUSION, RAISON_SANS_ID,
  type LignePortee,
} from "@/lib/meta/portee";

const CTX = { aujourdhui: "2026-10-05", dernierJourDeTravail: "2026-10-05" };
const P = periodeDe({}, CTX);

function ligne(sur: Partial<LignePortee> = {}): LignePortee {
  return { niveau: "account", objet: "", debut: P.debut, fin: P.fin, portee: 12480, frequence: 3.21, impressions: 40100, ...sur };
}
const AVANT = { debut: P.avantDebut, fin: P.avantFin };

test("la semaine mesurée est bien celle du contexte", () => {
  assert.deepEqual([P.debut, P.fin, P.avantDebut, P.avantFin], ["2026-09-28", "2026-10-04", "2026-09-21", "2026-09-27"]);
});

test("le compte entier se lit au niveau compte, avec l'écart contre la période d'avant", () => {
  const r = porteeDe([ligne(), ligne({ ...AVANT, portee: 10000, frequence: 3.0 })], P, {});
  assert.equal(r.lue, true);
  if (!r.lue) return;
  assert.equal(r.portee, 12480);
  assert.equal(r.frequence, 3.21);
  assert.equal(Math.round(r.ecartPortee! * 10) / 10, 24.8);
  assert.equal(Math.round(r.ecartFrequence! * 10) / 10, 7);
});

test("une campagne choisie lit SA ligne, jamais celle du compte", () => {
  const lignes = [ligne(), ligne({ niveau: "campaign", objet: "c1", portee: 4000, frequence: 2.1 })];
  const r = porteeDe(lignes, P, { campagne: "c1" });
  assert.equal(r.lue && r.portee, 4000);
});

test("un groupe d'annonces passe avant sa campagne", () => {
  assert.deepEqual(cibleDe({ campagne: "c1", groupe: "g1" }), { niveau: "adset", objet: "g1" });
  const lignes = [ligne(), ligne({ niveau: "campaign", objet: "c1", portee: 4000 }), ligne({ niveau: "adset", objet: "g1", portee: 900 })];
  const r = porteeDe(lignes, P, { campagne: "c1", groupe: "g1" });
  assert.equal(r.lue && r.portee, 900);
});

test("la table illisible dit que la portée n'est pas encore lue", () => {
  assert.deepEqual(porteeDe(null, P, {}), { lue: false, raison: RAISON_NON_LUE });
});

test("une période sans aucune ligne n'a pas de portée — jamais une somme de jours", () => {
  const surMesure = periodeDe({ from: "2026-09-30", to: "2026-10-02" }, CTX);
  assert.deepEqual(porteeDe([ligne()], surMesure, {}), { lue: false, raison: RAISON_PERIODE });
  assert.deepEqual(porteeDe([], P, {}), { lue: false, raison: RAISON_PERIODE });
});

test("une sélection sans ligne, sur une période lue pour le compte, n'a pas diffusé", () => {
  assert.deepEqual(porteeDe([ligne()], P, { campagne: "c9" }), { lue: false, raison: RAISON_SANS_DIFFUSION });
});

test("une sélection sans ID Meta ne se demande pas", () => {
  assert.equal(cibleDe({ campagne: "sans-id:Vieille campagne" }), null);
  assert.deepEqual(porteeDe([ligne()], P, { campagne: "sans-id:Vieille campagne" }), { lue: false, raison: RAISON_SANS_ID });
});

test("une portée que Meta n'a pas rendue reste absente, pas zéro", () => {
  assert.deepEqual(porteeDe([ligne({ portee: null })], P, {}), { lue: false, raison: RAISON_NON_RENDUE });
});

test("sans période d'avant lue, pas d'écart ; sans fréquence, la portée reste", () => {
  const r = porteeDe([ligne({ frequence: null })], P, {});
  assert.equal(r.lue, true);
  if (!r.lue) return;
  assert.equal(r.ecartPortee, null);
  assert.equal(r.frequence, null);
  assert.equal(r.ecartFrequence, null);
});

test("les ronds : entiers pleins, le reste en part, un plafond qui se dit", () => {
  assert.deepEqual(rondsDe(3.21), { pleins: 3, part: 0.2, deborde: false });
  assert.deepEqual(rondsDe(1), { pleins: 1, part: 0, deborde: false });
  assert.deepEqual(rondsDe(3.04), { pleins: 3, part: 0, deborde: false });
  assert.deepEqual(rondsDe(12.4), { pleins: 8, part: 0, deborde: true });
});
