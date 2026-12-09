// Harnais du ticket 03 du chantier Budget — la lecture du plan, `lib/budget/plan.ts`.
// Lancer : sh .scratch/budget/harnais/03-la-lecture-du-plan/lancer.sh
//
// Le premier test rejoue le plan FICTIF du prototype validé (branche
// `prototype/budget-plan`, `components/prototype-budget/donnees.ts`,
// `PLAN_INITIAL`) : mêmes Postes, mêmes écarts, mêmes alertes. Les valeurs
// attendues sont calculées à la main depuis les règles de la carte
// (`.scratch/budget/map.md` § Décisions), pas recopiées du code :
//   · Lancement : 7 000 + 60 × 76 jours (1er mars → 15 mai) = 11 560 ;
//     11 560 / 12 000 − 1 = −3,7 % → dans la tolérance ; c4 finit le 15 mai,
//     après le 30 avril du Poste → il s'étend ;
//   · Salon : 5 000 / 6 000 − 1 = −16,7 % → hors tolérance ;
//   · Winter : 8 000 + 80 × 61 jours (1er nov. → 31 déc.) = 12 880 connus,
//     c8 lancée le 16 nov. 2025 → exclue, planifié incomplet, pas d'écart ;
//   · alloué 55 000 sur 60 000 → reste 5 000 ; dépense 44 710.
import { test } from "node:test";
import assert from "node:assert/strict";
import { lirePlan, rangeable, campagneSansId, type EntreePlan, type CampagneRelevee, type DepenseJour } from "@/lib/budget/plan";

const AUJOURDHUI = "2026-12-06";

function camp(id: string, nom: string, channel: "meta" | "google", debut: string, fin: string | null,
  budget: { journalier?: number; total?: number }): CampagneRelevee {
  return {
    channel, campaignId: id, nom, debut, fin,
    journalier: budget.journalier ?? null, total: budget.total ?? null, statut: "ACTIVE",
  };
}
// Une ligne de dépense par Campagne suffit aux totaux ; la date compte pour le
// cumul et pour l'exclusion du jour en cours.
const dep = (id: string, channel: "meta" | "google", chf: number, date = "2026-06-01"): DepenseJour =>
  ({ date, channel, campaignId: id, nom: null, chf });

function planPrototype(): EntreePlan {
  return {
    annee: 2026,
    aujourdhui: AUJOURDHUI,
    prochainPassage: "lundi 7 décembre",
    enveloppe: 60_000,
    muets: [],
    postes: [
      { id: "p1", nom: "Notoriété", allocation: 18_000, debut: "2026-01-01", fin: "2026-12-31" },
      { id: "p2", nom: "Lancement printemps", allocation: 12_000, debut: "2026-03-01", fin: "2026-04-30" },
      { id: "p3", nom: "Salon de septembre", allocation: 6_000, debut: "2026-08-20", fin: "2026-09-20" },
      { id: "p4", nom: "Winter", allocation: 15_000, debut: "2026-11-01", fin: "2026-12-31" },
      { id: "p5", nom: "Black Friday", allocation: 4_000, debut: "2026-11-20", fin: "2026-11-30" },
    ],
    rangements: [
      { posteId: "p1", channel: "meta", campaignId: "c1" },
      { posteId: "p1", channel: "google", campaignId: "c2" },
      { posteId: "p2", channel: "meta", campaignId: "c3" },
      { posteId: "p2", channel: "google", campaignId: "c4" },
      { posteId: "p3", channel: "meta", campaignId: "c5" },
      { posteId: "p4", channel: "meta", campaignId: "c6" },
      { posteId: "p4", channel: "google", campaignId: "c7" },
      { posteId: "p4", channel: "meta", campaignId: "c8" },
    ],
    releve: {
      releveLe: "2026-12-01",
      campagnes: [
        camp("c1", "Notoriété — Vidéo marque", "meta", "2026-01-05", null, { journalier: 40 }),
        camp("c2", "Display marque", "google", "2026-01-15", "2026-06-30", { total: 4_000 }),
        camp("c3", "Lancement — Conversions", "meta", "2026-03-03", "2026-04-28", { total: 7_000 }),
        camp("c4", "Search lancement", "google", "2026-03-01", "2026-05-15", { journalier: 60 }),
        camp("c5", "Salon — Trafic", "meta", "2026-08-25", "2026-09-15", { total: 5_000 }),
        camp("c6", "Winter — Noël", "meta", "2026-11-10", "2026-12-24", { total: 8_000 }),
        camp("c7", "Shopping Noël", "google", "2026-11-01", "2026-12-31", { journalier: 80 }),
        camp("c8", "Winter — Relance carrousel", "meta", "2025-11-16", "2026-12-31", { journalier: 30 }),
        camp("c9", "Test Performance Max", "google", "2026-07-01", "2026-07-31", { total: 1_200 }),
        camp("c10", "Promo fête des mères", "meta", "2026-05-01", "2026-05-10", { total: 500 }),
        camp("c11", "Black Friday — Catalogue", "meta", "2026-11-24", "2026-11-30", { total: 2_500 }),
      ],
    },
    depenses: [
      dep("c1", "meta", 13_400), dep("c2", "google", 3_950), dep("c3", "meta", 6_980),
      dep("c4", "google", 4_300), dep("c5", "meta", 4_870), dep("c6", "meta", 3_600),
      dep("c7", "google", 2_900), dep("c8", "meta", 600, "2026-11-20"), dep("c9", "google", 1_180),
      dep("c10", "meta", 450), dep("c11", "meta", 2_480),
    ],
  };
}

// fr-CH groupe les milliers par une espace insécable : on la lit comme une espace.
const sp = (s: string) => s.replace(/\u00a0/g, " ");
const poste = (l: ReturnType<typeof lirePlan>, id: string) => l.postes.find((p) => p.id === id)!;

test("le plan du prototype : Postes, planifiés, écarts et dates couvertes", () => {
  const l = lirePlan(planPrototype());
  const p1 = poste(l, "p1");
  assert.equal(p1.planifie, 4_000);
  assert.equal(p1.inconnues, 1, "c1 n'a pas de fin");
  assert.equal(p1.ecart, null, "pas d'écart sur un planifié incomplet");
  assert.equal(p1.depense, 17_350);

  const p2 = poste(l, "p2");
  assert.equal(p2.planifie, 11_560);
  assert.equal(p2.inconnues, 0);
  assert.equal(Math.round(p2.ecart! * 1000), -37);
  assert.equal(p2.horsTolerance, false);
  assert.deepEqual([p2.debut, p2.fin, p2.etendu], ["2026-03-01", "2026-05-15", true]);

  const p3 = poste(l, "p3");
  assert.equal(Math.round(p3.ecart! * 1000), -167);
  assert.equal(p3.horsTolerance, true);
  assert.equal(p3.etendu, false);

  const p4 = poste(l, "p4");
  assert.equal(p4.planifie, 12_880);
  assert.equal(p4.inconnues, 1, "c8 lancée en 2025");
  assert.equal(p4.ecart, null);
  assert.deepEqual([p4.debut, p4.fin, p4.etendu], ["2026-11-01", "2026-12-31", false],
    "une Campagne lancée avant l'année n'étend pas le début");
  assert.equal(p4.depense, 7_100);

  const p5 = poste(l, "p5");
  assert.equal(p5.campagnes.length, 0);
  assert.equal(p5.ecart, null, "un Poste vide n'a pas d'écart");
  assert.equal(p5.depense, 0);
});

test("le plan du prototype : l'année réconcilie au franc près", () => {
  const l = lirePlan(planPrototype());
  assert.equal(l.alloue, 55_000);
  assert.equal(l.reste, 5_000);
  assert.equal(l.depense, 44_710);
  assert.deepEqual(l.nonRangees.campagnes.map((c) => c.campaignId), ["c9", "c10", "c11"]);
  assert.equal(l.nonRangees.depense, 4_110);
  const somme = l.postes.reduce((s, p) => s + (p.depense ?? 0), 0) + (l.nonRangees.depense ?? 0);
  assert.equal(somme, l.depense);
});

test("le plan du prototype : « À régler » dans l'ordre, avec les mots du prototype", () => {
  const l = lirePlan(planPrototype());
  assert.deepEqual(l.alertes.map((a) => a.id), [
    "fin-meta-c1", "etendu-p2", "ecart-p3", "relance-meta-c8", "nr-google-c9", "nr-meta-c10", "nr-meta-c11",
  ]);
  const fin = l.alertes[0];
  assert.equal(fin.cible, "Notoriété — Vidéo marque");
  assert.equal(fin.probleme, "n'a pas de date de fin");
  assert.equal(fin.correction, "Fixe une date de fin à la campagne chez Meta.");
  assert.equal(fin.chezPlateforme, "Meta");
  assert.equal(fin.visibleLe, "lundi 7 décembre");
  assert.equal(fin.posteId, "p1");

  const etendu = l.alertes[1];
  assert.equal(etendu.probleme, "déborde de ses dates, jusqu'au 15 mai");
  assert.equal(etendu.pourquoi, "Search lancement sort des dates du Poste : le Poste s'étire pour la couvrir.");
  assert.equal(etendu.chezPlateforme, undefined, "se corrige aussi dans Pulse : pas de date de passage");

  const ecart = l.alertes[2];
  assert.equal(ecart.ton, "warn");
  assert.equal(ecart.probleme, "planifié −17 % sous son Allocation");
  assert.equal(sp(ecart.pourquoi),
    "Ses campagnes prévoient 5 000 CHF pour 6 000 CHF alloués, au-delà de la tolérance de 10 %.");

  const relance = l.alertes[3];
  assert.equal(relance.probleme, "a été lancée le 16 nov. 2025");
  assert.equal(relance.pourquoi,
    "Son budget couvre aussi des jours de 2025 : impossible de dire quelle part revient à 2026.");
  assert.equal(relance.correction, "Crée une campagne neuve chez Meta, qui commence en 2026.");

  const nr = l.alertes[4];
  assert.equal(nr.probleme, "n'est rangée dans aucun Poste");
  assert.equal(sp(nr.pourquoi), "Ses 1 180 CHF comptent dans la dépense de l'année, mais dans aucun Poste.");
  assert.equal(nr.correction, "Range-la dans un Poste, depuis Non rangées.");
});

// ── Les cas limites ─────────────────────────────────────────────────────────

/** Un plan minimal : un Poste, une Campagne Meta totale de 1 000 CHF rangée dedans. */
function petitPlan(sur: Partial<EntreePlan> = {}): EntreePlan {
  return {
    annee: 2026,
    aujourdhui: "2026-03-10",
    prochainPassage: "lundi 16 mars",
    enveloppe: 10_000,
    muets: [],
    postes: [{ id: "p", nom: "Printemps", allocation: 1_000, debut: "2026-03-01", fin: "2026-03-31" }],
    rangements: [{ posteId: "p", channel: "meta", campaignId: "m1" }],
    releve: {
      releveLe: "2026-03-09",
      campagnes: [camp("m1", "Printemps Meta", "meta", "2026-03-01", "2026-03-31", { total: 1_000 })],
    },
    depenses: [dep("m1", "meta", 100, "2026-03-01"), dep("m1", "meta", 50, "2026-03-03")],
    ...sur,
  };
}
const seule = (c: CampagneRelevee) => ({ releveLe: "2026-03-09", campagnes: [c] });

test("le jour en cours n'entre dans aucune dépense", () => {
  const l = lirePlan(petitPlan({
    depenses: [dep("m1", "meta", 100, "2026-03-09"), dep("m1", "meta", 999, "2026-03-10")],
  }));
  assert.equal(l.depense, 100);
  assert.equal(poste(l, "p").depense, 100);
  assert.equal(l.cumul.jours.at(-1), "2026-03-09", "la courbe s'arrête à la veille");
});

test("la dépense cumulée se lit jour par jour, sans étalement", () => {
  const l = lirePlan(petitPlan());
  assert.equal(l.cumul.jours.length, 68, "1er janvier → 9 mars");
  const ligne = l.cumul.lignes.find((x) => x.id === "p")!.valeurs!;
  const i = (iso: string) => l.cumul.jours.indexOf(iso);
  assert.equal(ligne[i("2026-02-28")], 0);
  assert.equal(ligne[i("2026-03-01")], 100);
  assert.equal(ligne[i("2026-03-02")], 100, "un jour sans dépense ne monte pas");
  assert.equal(ligne[i("2026-03-09")], 150);
  assert.deepEqual(l.cumul.lignes.map((x) => x.id), ["p", "non-rangees"]);
});

test("Enveloppe à 0 ou absente : pas fixée — aucun reste, aucune alerte de dépassement", () => {
  for (const enveloppe of [0, null]) {
    const l = lirePlan(petitPlan({ enveloppe }));
    assert.equal(l.enveloppe, null);
    assert.equal(l.reste, null);
    assert.equal(l.alertes.some((a) => a.id === "reste-an"), false);
  }
});

test("Enveloppe dépassée : reste négatif montré, alerte en rouge", () => {
  const l = lirePlan(petitPlan({ enveloppe: 800 }));
  assert.equal(l.reste, -200);
  const a = l.alertes.find((x) => x.id === "reste-an")!;
  assert.equal(a.ton, "neg");
  assert.equal(a.cible, "Enveloppe 2026");
  assert.equal(sp(a.probleme), "dépassée de 200 CHF");
  assert.equal(sp(a.pourquoi), "Les Postes allouent 1 000 CHF pour une Enveloppe de 800 CHF.");
  assert.equal(a.chezPlateforme, undefined, "l'Enveloppe se corrige dans Pulse, tout de suite");
});

test("aucun relevé encore : aucun planifié n'est inventé", () => {
  const l = lirePlan(petitPlan({ releve: null }));
  const p = poste(l, "p");
  assert.equal(l.releveLe, null);
  assert.deepEqual(p.campagnes[0].planifie, { valeur: null, pourquoi: "sans-budget" });
  assert.equal(p.inconnues, 1);
  assert.equal(p.ecart, null);
  assert.equal(p.depense, 150, "la dépense, elle, est connue");
  assert.equal(p.campagnes[0].nom, "Campagne m1", "sans relevé ni nom de dépense, l'id");
  assert.deepEqual(l.alertes.map((a) => a.id), [], "rien que le client puisse régler");
});

test("une Campagne relancée : sa dépense de l'année seulement, toute dans son Poste", () => {
  const l = lirePlan(petitPlan({
    releve: seule(camp("m1", "Relance", "meta", "2025-10-01", "2026-03-31", { journalier: 10 })),
    depenses: [dep("m1", "meta", 500, "2025-12-30"), dep("m1", "meta", 40, "2026-01-05"), dep("m1", "meta", 60, "2026-03-05")],
  }));
  const p = poste(l, "p");
  assert.equal(p.depense, 100, "les 500 de 2025 ne comptent pas");
  assert.deepEqual(p.campagnes[0].planifie, { valeur: null, pourquoi: "relancee" });
  assert.equal(p.ecart, null);
  assert.equal(p.debut, "2026-03-01", "un début en 2025 n'étend pas le Poste");
  assert.ok(l.alertes.some((a) => a.id === "relance-meta-m1"));
});

test("une Campagne qui commence avant le Poste l'étend vers l'avant, et le dit", () => {
  const l = lirePlan(petitPlan({ releve: seule(camp("m1", "Tôt", "meta", "2026-02-20", "2026-03-31", { total: 1_000 })) }));
  const p = poste(l, "p");
  assert.deepEqual([p.debut, p.fin, p.etendu], ["2026-02-20", "2026-03-31", true]);
  assert.deepEqual(p.plancher, { debut: "2026-02-20", fin: "2026-03-31" });
  const a = l.alertes.find((x) => x.id === "etendu-p")!;
  assert.equal(a.probleme, "déborde de ses dates, dès le 20 février");
  assert.equal(a.campagneCle, "meta-m1");
});

test("une Campagne sans fin n'étend pas la fin du Poste", () => {
  const l = lirePlan(petitPlan({ releve: seule(camp("m1", "Sans fin", "meta", "2026-03-05", null, { journalier: 20 })) }));
  const p = poste(l, "p");
  assert.deepEqual([p.debut, p.fin, p.etendu], ["2026-03-01", "2026-03-31", false]);
});

test("planifié au-dessus de l'Allocation : écart positif, en rouge", () => {
  const l = lirePlan(petitPlan({ releve: seule(camp("m1", "Gros", "meta", "2026-03-01", "2026-03-31", { total: 1_250 })) }));
  const a = l.alertes.find((x) => x.id === "ecart-p")!;
  assert.equal(a.ton, "neg");
  assert.equal(a.probleme, "planifié +25 % au-dessus de son Allocation");
});

test("à +10 % pile, l'écart reste dans la tolérance", () => {
  const l = lirePlan(petitPlan({ releve: seule(camp("m1", "Pile", "meta", "2026-03-01", "2026-03-31", { total: 1_100 })) }));
  assert.equal(poste(l, "p").horsTolerance, false);
});

test("Allocation à 0 : pas d'écart — un « +∞ % » n'existe pas", () => {
  const l = lirePlan(petitPlan({
    postes: [{ id: "p", nom: "Printemps", allocation: 0, debut: "2026-03-01", fin: "2026-03-31" }],
  }));
  assert.equal(poste(l, "p").ecart, null);
});

test("journalier avec fin : journalier × ses jours", () => {
  const l = lirePlan(petitPlan({ releve: seule(camp("m1", "Jour", "meta", "2026-03-01", "2026-03-10", { journalier: 25 })) }));
  assert.equal(poste(l, "p").planifie, 250);
});

test("une plateforme muette : sa dépense est inconnue, jamais un zéro", () => {
  const l = lirePlan(petitPlan({
    muets: ["meta"],
    rangements: [],
    depenses: [dep("m1", "meta", 100, "2026-03-01"), dep("g1", "google", 30, "2026-03-02")],
  }));
  assert.equal(l.depense, null);
  assert.equal(l.nonRangees.depense, null);
  const g = l.nonRangees.campagnes.find((c) => c.campaignId === "g1")!;
  assert.equal(g.depense, 30, "Google, lui, a répondu");
  assert.equal(l.cumul.lignes.find((x) => x.id === "non-rangees")!.valeurs, null);
  assert.equal(poste(l, "p").depense, 0, "un Poste vide ne dépend d'aucune plateforme");
});

test("une Campagne rangée hors relevé et sans dépense reste dans son Poste", () => {
  const l = lirePlan(petitPlan({ releve: { releveLe: "2026-03-09", campagnes: [] }, depenses: [] }));
  assert.equal(poste(l, "p").campagnes.length, 1);
  assert.equal(poste(l, "p").inconnues, 1);
});

test("une Campagne supprimée chez la plateforme, sans dépense, n'est pas du plan", () => {
  const morte = { ...camp("m9", "Morte", "meta", "2026-01-01", "2026-12-31", { total: 900 }), statut: "DELETED" };
  const l = lirePlan(petitPlan({
    releve: { releveLe: "2026-03-09", campagnes: [camp("m1", "Printemps Meta", "meta", "2026-03-01", "2026-03-31", { total: 1_000 }), morte] },
  }));
  assert.equal(l.nonRangees.campagnes.length, 0);
});

test("un budget total qui court sur l'année suivante n'a pas de planifié, et se signale", () => {
  const l = lirePlan(petitPlan({ releve: seule(camp("m1", "Long", "meta", "2026-03-01", "2027-02-28", { total: 6_000 })) }));
  const p = poste(l, "p");
  assert.deepEqual(p.campagnes[0].planifie, { valeur: null, pourquoi: "deborde" });
  assert.equal(p.fin, "2026-12-31", "le Poste s'étend jusqu'au 31 décembre, pas au-delà");
  const a = l.alertes.find((x) => x.id === "deborde-meta-m1")!;
  assert.equal(a.probleme, "finit le 28 févr. 2027");
  assert.equal(a.visibleLe, "lundi 16 mars");
});

test("une dépense Meta d'avant les identifiants compte, mais ne se range pas", () => {
  const l = lirePlan(petitPlan({
    depenses: [dep("m1", "meta", 100, "2026-03-01"), { ...dep(campagneSansId("Vieille"), "meta", 70, "2026-01-10"), nom: "Vieille" }],
  }));
  assert.equal(l.depense, 170, "elle réconcilie avec la dépense de l'année");
  const c = l.nonRangees.campagnes[0];
  assert.equal(rangeable(c), false);
  const a = l.alertes.find((x) => x.campagneCle === c.cle)!;
  assert.equal(a.probleme, "n'a pas d'identifiant de campagne");
  assert.equal(a.correction, "Rien à faire de ton côté : elle reçoit son identifiant quand la récolte de ces jours est rejouée.");
});

test("Postes + Non rangées = dépense de l'année, au centime près", () => {
  const l = lirePlan(petitPlan({
    depenses: [dep("m1", "meta", 10.25, "2026-03-01"), dep("x", "google", 0.5, "2026-02-01"), dep("y", "meta", 3.1, "2026-01-15")],
  }));
  const s = l.postes.reduce((t, p) => t + p.depense!, 0) + l.nonRangees.depense!;
  assert.equal(Math.round(s * 100), Math.round(l.depense! * 100));
  assert.equal(Math.round(l.depense! * 100), 1385);
});
