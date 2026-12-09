// Harnais du ticket 05 — planifié Google par paliers, campagnes mises de côté.
// Les attendus sont calculés à la main depuis la demande de David (2026-12-09),
// pas recopiés du code.
import { test } from "node:test";
import assert from "node:assert/strict";
import { lirePlan, ID_DE_COTE, type EntreePlan, type CampagneRelevee, type DepenseJour } from "@/lib/budget/plan";

const base = (campagnes: CampagneRelevee[], extra: Partial<EntreePlan> = {}): EntreePlan => ({
  annee: 2026,
  aujourdhui: "2026-12-09",
  prochainPassage: "jeudi 10 décembre",
  enveloppe: 50_000,
  muets: [],
  postes: [{ id: "p1", nom: "Search", allocation: 3_000, debut: "2026-01-01", fin: "2026-12-31" }],
  rangements: [{ posteId: "p1", channel: "google", campaignId: "g1" }],
  releve: { releveLe: "2026-12-08", campagnes },
  depenses: [],
  ...extra,
});
const g = (o: Partial<CampagneRelevee>): CampagneRelevee => ({
  channel: "google", campaignId: "g1", nom: "Search CH", debut: "2026-01-01", fin: "2026-12-31",
  journalier: 8, total: null, statut: "ENABLED", ...o,
});

test("Google : l'exemple de David — 10 CHF/j jusqu'au 29 août, puis 8 CHF/j jusqu'au 31 déc.", () => {
  // 1er janv. → 29 août = 241 jours × 10 = 2 410 ; 30 août → 31 déc. = 124 jours × 8 = 992.
  const l = lirePlan(base([g({ paliers: [{ des: "2026-01-01", journalier: 10 }, { des: "2026-08-30", journalier: 8 }] })]));
  const c = l.postes[0].campagnes[0];
  assert.equal(c.planifie.valeur, 3_402);
  assert.ok(c.planifie.valeur !== null && c.planifie.estime);
  if (c.planifie.valeur !== null && c.planifie.estime) {
    assert.deepEqual(c.planifie.estime.paliers, [
      { du: "2026-01-01", au: "2026-08-29", journalier: 10 },
      { du: "2026-08-30", au: "2026-12-31", journalier: 8 },
    ]);
    assert.equal(c.planifie.estime.avantReleve, null);
  }
  assert.equal(l.postes[0].estime, true);
  assert.equal(l.postes[0].planifie, 3_402);
});

test("Google : trois paliers s'additionnent", () => {
  // janv.–mars (90 j) × 5 = 450 ; avr.–juin (91 j) × 10 = 910 ; juil.–déc. (184 j) × 2 = 368.
  const l = lirePlan(base([g({ paliers: [
    { des: "2026-01-01", journalier: 5 }, { des: "2026-04-01", journalier: 10 }, { des: "2026-07-01", journalier: 2 },
  ] })]));
  assert.equal(l.postes[0].campagnes[0].planifie.valeur, 1_728);
});

test("Google : avant le premier relevé, le premier relevé remplace — et on le dit", () => {
  // Lancée le 1er janv., premier relevé le 9 déc. : 365 × 8 = 2 920.
  const l = lirePlan(base([g({ paliers: [{ des: "2026-12-09", journalier: 8 }] })]));
  const p = l.postes[0].campagnes[0].planifie;
  assert.equal(p.valeur, 2_920);
  if (p.valeur !== null) assert.equal(p.estime?.avantReleve, "2026-12-09");
});

test("Google lancée une année précédente : seuls les jours de l'année comptent, pas de « relancée »", () => {
  // Lancée en 2024, finit le 31 mars 2026 : 90 jours × 8 = 720.
  const l = lirePlan(base([g({ debut: "2024-08-29", fin: "2026-03-31" })]));
  assert.equal(l.postes[0].campagnes[0].planifie.valeur, 720);
  assert.equal(l.alertes.filter((a) => a.id.startsWith("relance-")).length, 0);
});

test("Google sans date de fin : toujours aucun chiffre, et l'alerte le dit", () => {
  const l = lirePlan(base([g({ fin: null })]));
  const p = l.postes[0].campagnes[0].planifie;
  assert.equal(p.valeur, null);
  if (p.valeur === null) assert.equal(p.pourquoi, "sans-fin");
  assert.ok(l.alertes.some((a) => a.id === "fin-google-g1"));
});

test("Meta à journalier : inchangé, pas d'estimation", () => {
  const l = lirePlan(base(
    [{ channel: "meta", campaignId: "m1", nom: "Meta", debut: "2026-03-01", fin: "2026-03-31", journalier: 10, total: null, statut: "ACTIVE" }],
    { rangements: [{ posteId: "p1", channel: "meta", campaignId: "m1" }] }
  ));
  const p = l.postes[0].campagnes[0].planifie;
  assert.equal(p.valeur, 310);
  if (p.valeur !== null) assert.equal(p.estime, undefined);
});

const ancienne = (id: string, o: Partial<CampagneRelevee> = {}): CampagneRelevee => ({
  channel: "meta", campaignId: id, nom: `Vieille ${id}`, debut: "2025-03-01", fin: null,
  journalier: 20, total: null, statut: "PAUSED", ...o,
});
const dep = (id: string, chf: number): DepenseJour => ({ date: "2026-05-01", channel: "meta", campaignId: id, chf, nom: null });

test("une ancienne campagne (2025, sans fin, en pause, rien dépensé) se met de côté d'elle-même", () => {
  const l = lirePlan(base([ancienne("a1")], { rangements: [] }));
  assert.equal(l.nonRangees.campagnes.length, 0);
  assert.deepEqual(l.deCote.campagnes.map((c) => [c.campaignId, c.deCote]), [["a1", "auto"]]);
  assert.equal(l.alertes.filter((a) => a.id.startsWith("nr-")).length, 0);
});

test("pas « ancienne » : en diffusion, ou a dépensé cette année, ou lancée cette année", () => {
  const l = lirePlan(base(
    [ancienne("a1", { statut: "ACTIVE" }), ancienne("a2"), ancienne("a3", { debut: "2026-02-01" })],
    { rangements: [], depenses: [dep("a2", 50)] }
  ));
  assert.deepEqual(l.nonRangees.campagnes.map((c) => c.campaignId).sort(), ["a1", "a2", "a3"]);
  assert.equal(l.deCote.campagnes.length, 0);
});

test("des jours à 0 CHF ne font pas une dépense : l'ancienne se met quand même de côté", () => {
  const l = lirePlan(base([ancienne("a1")], { rangements: [], depenses: [dep("a1", 0)] }));
  assert.deepEqual(l.deCote.campagnes.map((c) => c.deCote), ["auto"]);
});

test("une plateforme muette : sa dépense est inconnue, la campagne n'est pas déclarée ancienne", () => {
  const l = lirePlan(base([ancienne("a1")], { rangements: [], muets: ["meta"] }));
  assert.equal(l.deCote.campagnes.length, 0);
});

test("mise de côté à la main : hors Non rangées et hors « À régler », sa dépense compte dans l'année", () => {
  const l = lirePlan(base(
    [ancienne("a1", { statut: "ACTIVE" })],
    { rangements: [{ posteId: null, channel: "meta", campaignId: "a1" }], depenses: [dep("a1", 120)] }
  ));
  assert.deepEqual(l.deCote.campagnes.map((c) => c.deCote), ["manuel"]);
  assert.equal(l.deCote.depense, 120);
  assert.equal(l.nonRangees.campagnes.length, 0);
  assert.equal(l.alertes.length, 0);
  assert.equal(l.depense, 120);
  // Elle a une courbe à elle, pour que les courbes réconcilient avec l'année.
  const ligne = l.cumul.lignes.find((x) => x.id === ID_DE_COTE);
  assert.equal(ligne?.valeurs?.at(-1), 120);
});

test("une ancienne rangée dans un Poste quitte les mises de côté", () => {
  const l = lirePlan(base([ancienne("a1")], { rangements: [{ posteId: "p1", channel: "meta", campaignId: "a1" }] }));
  assert.equal(l.deCote.campagnes.length, 0);
  assert.equal(l.postes[0].campagnes[0].campaignId, "a1");
});
