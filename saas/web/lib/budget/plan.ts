// LA LECTURE DU PLAN BUDGET — tout ce que la page `/couts` affiche, calculé
// depuis ce que la base contient (`.scratch/budget/tickets/03`).
//
// Module PUR, sans directive ni import : il se compile côté serveur comme côté
// client (`CLAUDE.md` §8, une constante exportée d'un module "use client"
// devient un proxy côté serveur), et le harnais
// `.scratch/budget/harnais/03-la-lecture-du-plan/` l'exécute sans base. La
// lecture de Supabase vit dans `donnees.ts`.
//
// Les règles viennent de la carte (`.scratch/budget/map.md` § Décisions) et
// les mots d'« À régler » du prototype validé (branche `prototype/budget-plan`).
// Ce qui diffère du prototype, exprès : la dépense cumulée se lit jour par jour
// sur la dépense RÉELLE, jamais étalée uniformément ; une Campagne sans relevé
// de budget n'a pas de planifié (le prototype n'avait pas ce cas).

export type Plateforme = "meta" | "google";

/** Une Campagne telle que la plateforme la déclare au dernier relevé de
 *  `platform_budgets` (une ligne par Campagne). */
export type CampagneRelevee = {
  channel: Plateforme;
  campaignId: string;
  nom: string | null;
  /** Début déclaré, ISO. */
  debut: string | null;
  /** Fin déclarée, ISO ; `null` = aucune fin programmée. */
  fin: string | null;
  journalier: number | null;
  total: number | null;
  statut: string | null;
  /** Google seulement : le journalier de chaque relevé de l'année où il a
   *  changé, du plus ancien au plus récent (`des` = jour du relevé). L'API ne
   *  donne aucun historique de budget (`budgets.py`) : ces photos sont tout ce
   *  qu'on sait des changements. */
  paliers?: { des: string; journalier: number }[];
};

export type PosteSaisi = { id: string; nom: string; allocation: number; debut: string; fin: string };
/** `posteId` null : la Campagne est mise de côté (section 31 bis du SQL). */
export type Rangement = { posteId: string | null; channel: Plateforme; campaignId: string };
/** La dépense réelle d'une Campagne un jour donné. */
export type DepenseJour = {
  date: string;
  channel: Plateforme;
  campaignId: string;
  nom: string | null;
  chf: number;
};

export type EntreePlan = {
  annee: number;
  /** ISO. Le jour en cours est exclu de toute dépense (`CLAUDE.md` §7). */
  aujourdhui: string;
  /** « lundi 7 décembre » — le prochain passage du worker, déjà mis en mots. */
  prochainPassage: string;
  /** L'Enveloppe de l'année ; `null` tant qu'elle n'est pas fixée. */
  enveloppe: number | null;
  postes: PosteSaisi[];
  rangements: Rangement[];
  /** `null` : aucun relevé de budget encore — rien n'est planifié CONNU. */
  releve: { releveLe: string; campagnes: CampagneRelevee[] } | null;
  depenses: DepenseJour[];
  /** Les plateformes dont la récolte a échoué au dernier passage : leur
   *  dépense de l'année est incomplète, donc inconnue (ADR 0005). */
  muets: Plateforme[];
};

/** Pourquoi une Campagne n'a pas de planifié. */
export type Pourquoi =
  | "sans-fin"     // journalier sans date de fin : pas de total
  | "relancee"     // lancée une année précédente : son budget couvre aussi cette année-là
  | "deborde"      // budget total qui court sur l'année suivante : aucune part n'est attribuable
  | "sans-budget"; // aucun relevé de budget pour elle

/** Un planifié Google à budget journalier : une ESTIMATION. Google ajuste la
 *  dépense d'un jour à l'autre, ce n'est pas un montant fixé comme chez Meta
 *  (David, 2026-12-09). On garde de quoi l'expliquer dans la bulle. */
export type Estimation = {
  du: string;
  au: string;
  paliers: { du: string; au: string; journalier: number }[];
  /** Jour du premier relevé quand la campagne a couru avant lui : avant ce
   *  jour, le budget n'est pas connu et le premier relevé le remplace. */
  avantReleve: string | null;
};

export type Planifie =
  | { valeur: number; estime?: Estimation }
  | { valeur: null; pourquoi: Pourquoi };

export type LectureCampagne = {
  cle: string;
  channel: Plateforme;
  campaignId: string;
  nom: string;
  debut: string | null;
  fin: string | null;
  planifie: Planifie;
  /** Dépensé cette année, jour en cours exclu ; `null` si la plateforme est muette. */
  depense: number | null;
  posteId: string | null;
  /** Mise de côté : « manuel » par le client, « auto » pour une ancienne
   *  campagne (lancée avant l'année, hors diffusion, rien dépensé cette année). */
  deCote: "manuel" | "auto" | null;
};

export type LecturePoste = {
  id: string;
  nom: string;
  allocation: number;
  /** Dates saisies. */
  debutSaisi: string;
  finSaisie: string;
  /** Dates couvertes : les saisies, étendues par les Campagnes. */
  debut: string;
  fin: string;
  etendu: boolean;
  /** Bornes en deçà desquelles le Poste ne se resserre pas. */
  plancher: { debut: string | null; fin: string | null };
  campagnes: LectureCampagne[];
  /** Somme des planifiés CONNUS. */
  planifie: number;
  /** Au moins un planifié de Campagne est une estimation (Google). */
  estime: boolean;
  /** Campagnes sans planifié : tant qu'il y en a une, le planifié est incomplet. */
  inconnues: number;
  /** planifié / Allocation − 1 ; `null` si incomplet, sans Campagne ou sans Allocation. */
  ecart: number | null;
  horsTolerance: boolean;
  depense: number | null;
};

export type Alerte = {
  id: string;
  ton: "neg" | "warn";
  cible: string;
  probleme: string;
  pourquoi: string;
  correction: string;
  /** La correction se fait chez la plateforme : elle n'est visible qu'au prochain passage. */
  chezPlateforme?: "Meta" | "Google";
  visibleLe?: string;
  posteId?: string;
  campagneCle?: string;
};

export type LecturePlan = {
  annee: number;
  enveloppe: number | null;
  alloue: number;
  /** Enveloppe − alloué ; négatif autorisé ; `null` sans Enveloppe. */
  reste: number | null;
  /** Dépense de l'année, jour en cours exclu ; `null` si une plateforme est muette. */
  depense: number | null;
  postes: LecturePoste[];
  nonRangees: { campagnes: LectureCampagne[]; depense: number | null };
  /** Hors des Postes : ni dans « À régler », ni dans les Non rangées. Leur dépense
   *  compte toujours dans celle de l'année — l'argent est parti. */
  deCote: { campagnes: LectureCampagne[]; depense: number | null };
  alertes: Alerte[];
  releveLe: string | null;
  /** La dépense cumulée par Poste, un point par jour du 1er janvier à la veille. */
  cumul: { jours: string[]; lignes: { id: string; nom: string; valeurs: number[] | null }[] };
};

/** Au-delà de ±10 % entre planifié et Allocation, l'écart se signale (carte § La page). */
export const TOLERANCE = 0.1;
export const ID_NON_RANGEES = "non-rangees";
export const ID_DE_COTE = "de-cote";

const NOM_PLATEFORME: Record<Plateforme, "Meta" | "Google"> = { meta: "Meta", google: "Google" };
// Une Campagne supprimée chez la plateforme reste dans le relevé avec son
// budget d'origine (même liste que `lib/budgets.ts`) : sans dépense dans
// l'année, elle n'a rien à faire dans le plan.
const MORTES = new Set(["REMOVED", "DELETED", "ARCHIVED"]);
// En diffusion chez Meta (ACTIVE) ou Google (ENABLED) : une telle Campagne
// n'est jamais une « ancienne », même sans dépense.
const EN_DIFFUSION = new Set(["ACTIVE", "ENABLED"]);
const MOIS_COURTS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const MOIS_LONGS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

export const cleCampagne = (channel: Plateforme, campaignId: string) => `${channel}-${campaignId}`;

// Les lignes Meta récoltées avant les identifiants de campagne (spec meta-ads,
// « L'identité par ID ») n'ont que leur nom. Leur dépense compte dans l'année —
// sinon Postes + Non rangées ne réconcilieraient plus —, mais un rangement se
// fait par id (ticket 01) : elles restent dans les Non rangées, regroupées par
// nom, sans qu'on devine à quelle campagne elles appartiennent.
const PREFIXE_SANS_ID = "?";
export const campagneSansId = (nom: string) => `${PREFIXE_SANS_ID}${nom}`;
export const rangeable = (c: { campaignId: string }) => !c.campaignId.startsWith(PREFIXE_SANS_ID);

// Les jours se comptent en UTC : un calcul en heure locale perd ou gagne une
// journée au passage à l'heure d'été.
function jourUtc(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d) / 86_400_000;
}
export function joursEntre(debut: string, fin: string): number {
  return jourUtc(fin) - jourUtc(debut) + 1;
}
function isoDe(jour: number): string {
  return new Date(jour * 86_400_000).toISOString().slice(0, 10);
}

/** « 16 nov. 2025 » ; l'année seulement quand elle n'est pas celle du plan. */
export function jourCourt(iso: string, annee: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MOIS_COURTS[m - 1]}${y !== annee ? ` ${y}` : ""}`;
}
/** « 15 mai » */
export function jourLong(iso: string): string {
  const [, m, d] = iso.split("-").map(Number);
  return `${d} ${MOIS_LONGS[m - 1]}`;
}

// Même rendu que `fmtCHF` (`lib/report.ts`), recopié parce que ce module
// n'importe rien : l'espace fine insécable de fr-CH devient insécable.
export function chf(n: number): string {
  return Math.round(n).toLocaleString("fr-CH", { maximumFractionDigits: 0 }).replace(/ /g, " ");
}
export function fmtEcart(e: number): string {
  const p = Math.round(e * 100);
  return `${p > 0 ? "+" : p < 0 ? "−" : ""}${Math.abs(p)} %`;
}

export function planifie(c: CampagneRelevee | null, annee: number): Planifie {
  if (!c) return { valeur: null, pourquoi: "sans-budget" };
  if (c.channel === "google" && !(c.total !== null && c.total > 0)) return planifieGoogle(c, annee);
  if (c.debut && c.debut < `${annee}-01-01`) return { valeur: null, pourquoi: "relancee" };
  const total = c.total !== null && c.total > 0 ? c.total : null;
  if (total !== null) {
    if (c.fin && c.fin > `${annee}-12-31`) return { valeur: null, pourquoi: "deborde" };
    return { valeur: total };
  }
  const jour = c.journalier !== null && c.journalier > 0 ? c.journalier : null;
  if (jour === null || !c.debut) return { valeur: null, pourquoi: "sans-budget" };
  if (c.fin === null) return { valeur: null, pourquoi: "sans-fin" };
  // Un journalier est un montant PAR JOUR : la part de l'année est exacte,
  // contrairement à un total, qui ne se découpe pas.
  const fin = c.fin > `${annee}-12-31` ? `${annee}-12-31` : c.fin;
  return { valeur: jour * Math.max(0, joursEntre(c.debut, fin)) };
}

// GOOGLE, BUDGET JOURNALIER : journalier × jours, palier par palier (David,
// 2026-12-09 : « l'ancien budget jusqu'au changement, puis le nouveau, et on
// additionne »). Seuls les jours de l'année comptent : un journalier se
// découpe au jour près, donc une campagne lancée avant l'année a une part
// exacte — pas de « relancée » ici, contrairement à un budget total.
function planifieGoogle(c: CampagneRelevee, annee: number): Planifie {
  const jour = c.journalier !== null && c.journalier > 0 ? c.journalier : null;
  if (jour === null || !c.debut) return { valeur: null, pourquoi: "sans-budget" };
  if (c.fin === null) return { valeur: null, pourquoi: "sans-fin" };
  const du = c.debut < `${annee}-01-01` ? `${annee}-01-01` : c.debut;
  const au = c.fin > `${annee}-12-31` ? `${annee}-12-31` : c.fin;
  if (au < du) return { valeur: 0 };
  const photos = c.paliers?.length ? c.paliers : [{ des: du, journalier: jour }];
  const paliers: Estimation["paliers"] = [];
  let valeur = 0;
  photos.forEach((p, i) => {
    // Le premier palier part du début : avant la première photo, on ne sait
    // rien de mieux que la première photo (et la bulle le dit).
    const d = i === 0 || p.des < du ? du : p.des;
    const suivante = photos[i + 1];
    const f0 = suivante ? isoDe(jourUtc(suivante.des) - 1) : au;
    const f = f0 > au ? au : f0;
    if (f < d) return;
    valeur += p.journalier * joursEntre(d, f);
    paliers.push({ du: d, au: f, journalier: p.journalier });
  });
  return {
    valeur,
    estime: { du, au, paliers, avantReleve: c.paliers?.length && c.paliers[0].des > du ? c.paliers[0].des : null },
  };
}

function plancherDe(campagnes: LectureCampagne[], annee: number) {
  const debuts = campagnes.map((c) => c.debut).filter((d): d is string => !!d && d >= `${annee}-01-01`);
  // Une Campagne qui finit l'année suivante étend le Poste jusqu'au 31
  // décembre, pas au-delà : un Poste vit dans son année (CHECK de la base).
  const fins = campagnes
    .map((c) => c.fin)
    .filter((f): f is string => !!f && f >= `${annee}-01-01`)
    .map((f) => (f > `${annee}-12-31` ? `${annee}-12-31` : f));
  return {
    debut: debuts.length ? debuts.sort()[0] : null,
    fin: fins.length ? fins.sort()[fins.length - 1] : null,
  };
}

// Une ancienne campagne : lancée avant l'année et plus en diffusion. Elle
// traîne dans le relevé parce qu'elle n'a pas de date de fin ; sans dépense
// cette année, elle se range d'elle-même de côté (David, 2026-12-09 : « des
// très vieilles campagnes, on a envie de les cacher »).
function ancienne(r: CampagneRelevee | null, annee: number): boolean {
  if (!r?.debut || r.debut >= `${annee}-01-01`) return false;
  return !(r.statut && EN_DIFFUSION.has(r.statut.toUpperCase()));
}

const somme = (xs: (number | null)[]): number | null =>
  xs.some((x) => x === null) ? null : xs.reduce<number>((s, x) => s + (x as number), 0);

export function lirePlan(e: EntreePlan): LecturePlan {
  const debutAn = `${e.annee}-01-01`;
  const finAn = `${e.annee}-12-31`;
  const veille = isoDe(jourUtc(e.aujourdhui) - 1);
  const finDepense = veille < finAn ? veille : finAn;
  const muets = new Set(e.muets);

  // ── La dépense de l'année, par Campagne et par jour ─────────────────────
  const depParCampagne = new Map<string, number>();
  const nomVu = new Map<string, string>();
  const depenses = e.depenses.filter((d) => d.date >= debutAn && d.date <= finDepense);
  for (const d of depenses) {
    const k = cleCampagne(d.channel, d.campaignId);
    depParCampagne.set(k, (depParCampagne.get(k) ?? 0) + d.chf);
    if (d.nom) nomVu.set(k, d.nom);
  }

  // ── Les Campagnes de l'année ─────────────────────────────────────────────
  // Une Campagne est du plan si elle a dépensé cette année, si elle est
  // rangée, ou si le relevé la déclare vivante sur des jours de l'année — on
  // range aussi ce qui n'a pas encore commencé.
  const releve = new Map<string, CampagneRelevee>();
  for (const c of e.releve?.campagnes ?? []) releve.set(cleCampagne(c.channel, c.campaignId), c);
  const rangement = new Map<string, string | null>();
  for (const r of e.rangements) rangement.set(cleCampagne(r.channel, r.campaignId), r.posteId);

  const cles: string[] = [];
  const vues = new Set<string>();
  const ajouter = (k: string) => { if (!vues.has(k)) { vues.add(k); cles.push(k); } };
  for (const c of e.releve?.campagnes ?? []) {
    const k = cleCampagne(c.channel, c.campaignId);
    const vivante = !(c.statut && MORTES.has(c.statut.toUpperCase()));
    const dansAnnee = (!c.debut || c.debut <= finAn) && (!c.fin || c.fin >= debutAn);
    if ((vivante && dansAnnee) || depParCampagne.has(k) || rangement.has(k)) ajouter(k);
  }
  for (const k of depParCampagne.keys()) ajouter(k);
  for (const k of rangement.keys()) ajouter(k);

  const campagnes = new Map<string, LectureCampagne>();
  for (const k of cles) {
    const r = releve.get(k) ?? null;
    const [channel, ...reste] = k.split("-");
    const campaignId = reste.join("-");
    const ch = channel as Plateforme;
    campagnes.set(k, {
      cle: k,
      channel: ch,
      campaignId,
      nom: r?.nom || nomVu.get(k) || `Campagne ${campaignId}`,
      debut: r?.debut ?? null,
      fin: r?.fin ?? null,
      planifie: planifie(r, e.annee),
      depense: muets.has(ch) ? null : depParCampagne.get(k) ?? 0,
      posteId: rangement.get(k) ?? null,
      deCote: rangement.has(k)
        ? rangement.get(k) === null ? "manuel" : null
        // « Rien dépensé » se lit sur le montant : la récolte écrit des jours à
        // 0 CHF pour une campagne en pause (vu en base, BW_…_2025, 2026-12-09).
        : ancienne(r, e.annee) && !((depParCampagne.get(k) ?? 0) > 0) && !muets.has(ch) ? "auto" : null,
    });
  }

  // ── Les Postes ───────────────────────────────────────────────────────────
  const postes: LecturePoste[] = e.postes.map((p) => {
    const siennes = [...campagnes.values()].filter((c) => c.posteId === p.id);
    const pl = plancherDe(siennes, e.annee);
    const debut = pl.debut !== null && pl.debut < p.debut ? pl.debut : p.debut;
    const fin = pl.fin !== null && pl.fin > p.fin ? pl.fin : p.fin;
    let connu = 0;
    let inconnues = 0;
    let estime = false;
    for (const c of siennes) {
      if (c.planifie.valeur === null) inconnues++;
      else {
        connu += c.planifie.valeur;
        if (c.planifie.estime) estime = true;
      }
    }
    // Pas d'écart sans Allocation : diviser par zéro fabriquerait un « +∞ % ».
    const ecart = siennes.length && !inconnues && p.allocation > 0 ? connu / p.allocation - 1 : null;
    return {
      id: p.id,
      nom: p.nom,
      allocation: p.allocation,
      debutSaisi: p.debut,
      finSaisie: p.fin,
      debut,
      fin,
      etendu: debut !== p.debut || fin !== p.fin,
      plancher: pl,
      campagnes: siennes,
      planifie: connu,
      estime,
      inconnues,
      ecart,
      // Comparé en centimes, pas sur le ratio : 1 100 / 1 000 − 1 vaut
      // 0,10000000000000009 en flottant, et un écart de 10 % pile sortait de
      // la tolérance (harnais du ticket 03).
      horsTolerance:
        ecart !== null &&
        Math.round(Math.abs(connu - p.allocation) * 100) > Math.round(TOLERANCE * p.allocation * 100),
      depense: somme(siennes.map((c) => c.depense)),
    };
  });
  // Une Campagne rangée dans un Poste que la lecture n'a pas (supprimé entre
  // deux requêtes) retombe dans les Non rangées : sa dépense doit compter quelque part.
  const idsPostes = new Set(postes.map((p) => p.id));
  const nonRangees = [...campagnes.values()].filter((c) => !c.deCote && (!c.posteId || !idsPostes.has(c.posteId)));
  const deCote = [...campagnes.values()].filter((c) => c.deCote);

  const alloue = e.postes.reduce((s, p) => s + p.allocation, 0);
  const enveloppe = e.enveloppe !== null && e.enveloppe > 0 ? e.enveloppe : null;
  const depense = somme([...campagnes.values()].map((c) => c.depense));
  const depenseNonRangees = somme(nonRangees.map((c) => c.depense));

  return {
    annee: e.annee,
    enveloppe,
    alloue,
    reste: enveloppe === null ? null : enveloppe - alloue,
    depense,
    postes,
    nonRangees: { campagnes: nonRangees, depense: depenseNonRangees },
    deCote: { campagnes: deCote, depense: somme(deCote.map((c) => c.depense)) },
    alertes: alertes(e, enveloppe, alloue, postes, nonRangees),
    releveLe: e.releve?.releveLe ?? null,
    cumul: cumul(e, depenses, finDepense, postes, campagnes, idsPostes),
  };
}

// Chaque point d'« À régler » se lit de la même façon, pour qu'on apprenne à
// le lire une fois (David, 2026-12-07 : « toujours un peu les textes
// similaires, comme ça les gens savent et comprennent ») : cible + problème,
// pourquoi (ce que ça empêche Pulse de lire), correction (le geste, et où).
function alertes(
  e: EntreePlan,
  enveloppe: number | null,
  alloue: number,
  postes: LecturePoste[],
  nonRangees: LectureCampagne[]
): Alerte[] {
  const out: Alerte[] = [];
  if (enveloppe !== null && alloue > enveloppe) {
    out.push({
      id: "reste-an",
      ton: "neg",
      cible: `Enveloppe ${e.annee}`,
      probleme: `dépassée de ${chf(alloue - enveloppe)} CHF`,
      pourquoi: `Les Postes allouent ${chf(alloue)} CHF pour une Enveloppe de ${chf(enveloppe)} CHF.`,
      correction: "Baisse une Allocation, ou relève l'Enveloppe.",
    });
  }
  for (const p of postes) {
    for (const c of p.campagnes) {
      if (c.planifie.valeur !== null) continue;
      const pf = NOM_PLATEFORME[c.channel];
      const base = { ton: "warn" as const, cible: c.nom, chezPlateforme: pf, visibleLe: e.prochainPassage, posteId: p.id, campagneCle: c.cle };
      const raison = c.planifie.pourquoi;
      if (raison === "sans-fin") {
        out.push({
          ...base,
          id: `fin-${c.cle}`,
          probleme: "n'a pas de date de fin",
          pourquoi: "Un budget journalier sans fin n'a pas de total : Pulse ne peut pas le compter dans le planifié.",
          correction: `Fixe une date de fin à la campagne chez ${pf}.`,
        });
      } else if (raison === "relancee" && c.debut) {
        out.push({
          ...base,
          id: `relance-${c.cle}`,
          probleme: `a été lancée le ${jourCourt(c.debut, e.annee)}`,
          pourquoi: `Son budget couvre aussi des jours de ${e.annee - 1} : impossible de dire quelle part revient à ${e.annee}.`,
          correction: `Crée une campagne neuve chez ${pf}, qui commence en ${e.annee}.`,
        });
      } else if (raison === "deborde" && c.fin) {
        // Le miroir de la relancée, sur l'année suivante : même phrase, même geste.
        out.push({
          ...base,
          id: `deborde-${c.cle}`,
          probleme: `finit le ${jourCourt(c.fin, e.annee)}`,
          pourquoi: `Son budget total couvre aussi des jours de ${e.annee + 1} : impossible de dire quelle part revient à ${e.annee}.`,
          correction: `Termine la campagne en ${e.annee} chez ${pf}, et crée-en une neuve pour ${e.annee + 1}.`,
        });
      }
      // « sans-budget » ne se règle pas : aucun geste du client ne fait
      // apparaître un relevé avant le prochain passage. Le « ? » l'explique.
    }
    if (p.etendu) {
      const qui = p.campagnes.find(
        (c) => (c.debut !== null && c.debut >= `${e.annee}-01-01` && c.debut < p.debutSaisi) ||
               (c.fin !== null && c.fin > p.finSaisie)
      );
      const avant = p.debut !== p.debutSaisi;
      out.push({
        id: `etendu-${p.id}`,
        ton: "warn",
        cible: p.nom,
        probleme: avant && p.fin === p.finSaisie
          ? `déborde de ses dates, dès le ${jourLong(p.debut)}`
          : `déborde de ses dates, jusqu'au ${jourLong(p.fin)}`,
        pourquoi: `${qui ? qui.nom : "Une campagne"} sort des dates du Poste : le Poste s'étire pour la couvrir.`,
        correction: "Change les dates du Poste, ou celles de la campagne.",
        posteId: p.id,
        campagneCle: qui?.cle,
      });
    }
    if (p.ecart !== null && p.horsTolerance) {
      out.push({
        id: `ecart-${p.id}`,
        ton: p.ecart > 0 ? "neg" : "warn",
        cible: p.nom,
        probleme: `planifié ${fmtEcart(p.ecart)} ${p.ecart > 0 ? "au-dessus de" : "sous"} son Allocation`,
        pourquoi: `Ses campagnes prévoient ${chf(p.planifie)} CHF pour ${chf(p.allocation)} CHF alloués, au-delà de la tolérance de 10 %.`,
        correction: "Ajuste l'Allocation, ou les campagnes du Poste.",
        posteId: p.id,
      });
    }
  }
  for (const c of nonRangees) {
    if (!rangeable(c)) {
      out.push({
        id: `nr-${c.cle}`,
        ton: "warn",
        cible: c.nom,
        probleme: "n'a pas d'identifiant de campagne",
        pourquoi: "Ces jours de dépense Meta ont été récoltés avant les identifiants : ils comptent dans l'année, mais ne se rangent dans aucun Poste.",
        correction: "Rien à faire de ton côté : elle reçoit son identifiant quand la récolte de ces jours est rejouée.",
        campagneCle: c.cle,
      });
      continue;
    }
    out.push({
      id: `nr-${c.cle}`,
      ton: "warn",
      cible: c.nom,
      probleme: "n'est rangée dans aucun Poste",
      pourquoi: c.depense === null
        ? "Sa dépense compte dans celle de l'année, mais dans aucun Poste."
        : `Ses ${chf(c.depense)} CHF comptent dans la dépense de l'année, mais dans aucun Poste.`,
      correction: "Range-la dans un Poste, depuis Non rangées.",
      campagneCle: c.cle,
    });
  }
  return out;
}

function cumul(
  e: EntreePlan,
  depenses: DepenseJour[],
  finDepense: string,
  postes: LecturePoste[],
  campagnes: Map<string, LectureCampagne>,
  idsPostes: Set<string>
): LecturePlan["cumul"] {
  const debutAn = `${e.annee}-01-01`;
  const n = finDepense >= debutAn ? joursEntre(debutAn, finDepense) : 0;
  const jours = Array.from({ length: n }, (_, i) => isoDe(jourUtc(debutAn) + i));
  const ids = [...postes.map((p) => p.id), ID_NON_RANGEES, ID_DE_COTE];
  const parJour = new Map(ids.map((id) => [id, new Array<number>(n).fill(0)]));
  const ligneDe = (c: LectureCampagne | undefined) =>
    c?.deCote ? ID_DE_COTE : c?.posteId && idsPostes.has(c.posteId) ? c.posteId : ID_NON_RANGEES;
  for (const d of depenses) {
    const i = jourUtc(d.date) - jourUtc(debutAn);
    parJour.get(ligneDe(campagnes.get(cleCampagne(d.channel, d.campaignId))))![i] += d.chf;
  }
  const lignes = [
    ...postes.map((p) => ({ id: p.id, nom: p.nom, inconnue: p.depense === null })),
    {
      id: ID_NON_RANGEES,
      nom: "Non rangées",
      inconnue: [...campagnes.values()].some((c) => ligneDe(c) === ID_NON_RANGEES && c.depense === null),
    },
    // Les mises de côté n'ont une courbe que si elles ont dépensé : une ligne
    // plate à zéro n'apprend rien.
    ...([...campagnes.values()].some((c) => c.deCote && c.depense !== 0)
      ? [{
          id: ID_DE_COTE,
          nom: "Mises de côté",
          inconnue: [...campagnes.values()].some((c) => c.deCote && c.depense === null),
        }]
      : []),
  ].map(({ id, nom, inconnue }) => {
    // Une ligne dont une plateforme est muette ne se dessine pas : sa pente
    // s'aplatirait sur les jours manquants et se lirait comme un arrêt.
    if (inconnue) return { id, nom, valeurs: null };
    let s = 0;
    return { id, nom, valeurs: parJour.get(id)!.map((v) => (s += v)) };
  });
  return { jours, lignes };
}
