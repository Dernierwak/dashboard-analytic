// ── LE MODULE CLUSTERS : LE CLUSTER CHOISI ET LA VUE D'ENSEMBLE ─────────────
//
// Ticket 17 de `.scratch/google-ads/tickets/` : la maquette v15 validée par
// David le 2026-12-06 (ticket 12), sans la carte (ticket 18). Harnais :
// `.scratch/google-ads/harnais/17-le-module-clusters/`.
//
// Tout part d'un LIEN : un terme que Google liste dans un cluster, rattaché au
// mot-clé qui l'a déclenché. Pour chaque cluster de la campagne, chaque terme
// listé (en minuscules) est joint aux lignes de `google_ads_search_terms` de
// la même campagne, sur la fenêtre `window_start`–`window_end` du cluster,
// sans le jour en cours ; on somme par (cluster, terme, mot-clé + type de
// correspondance). C'est la requête de référence `terme_motcle.sql` du
// prototype. Le mot-clé ENTIER (`kw_totaux.sql`) compte, lui, TOUS ses termes
// de la fenêtre, rangés dans un cluster ou non — ce n'est pas la somme des
// liens : un mot-clé mesuré fait 917 impressions en tout, dont 412 seulement
// dans des clusters (ticket 12, maquette v12).
//
// Le mot-clé TEL QUE GOOGLE LE COMPTE (ticket 21) vient d'une autre table,
// `google_ads_keywords` (ticket 14) : tous ses termes compris, ceux que Google
// détaille et ceux qu'il ne détaille pas. Il se lit sur la même fenêtre, sans
// le jour en cours, sommé par texte + type de correspondance — un mot-clé
// présent dans plusieurs groupes d'annonces est un seul mot-clé, comme dans
// le lien terme ↔ mot-clé. La différence avec le mot-clé entier se dit : ce
// sont ses termes que Google ne détaille pas.
//
// Sans directive ni import hors des modules purs voisins, comme `termes.ts` :
// lu par le serveur, par le navigateur (le cluster choisi change sans relire
// la page) et par le harnais sous Node seul (`CLAUDE.md` §8).
//
// Les règles tenues, chacune testée :
//   · le jour en cours n'entre dans aucun chiffre (`CLAUDE.md` §7) ;
//   · une valeur que Google n'a pas rendue rend la somme `null` (« — »),
//     jamais un zéro ; un CPC sans clic, un CTR sans impression : « — » ;
//   · Pulse explique, il ne désigne rien : le constat dit ce que mesure le
//     ciblage, jamais ce qu'il faudrait faire.

import { DEVISE, jourCompte, nombre, TIRET, type Vue } from "./lecture";
import { dernierPassage, type LigneClusterGoogle, type LigneTermeGoogle } from "./termes";

// ── Ce que l'URL porte ───────────────────────────────────────────────────────
//
// Le cluster choisi (`gg`), le mot-clé ouvert (`gk`) et le cluster déplié sous
// lui dans la vue d'ensemble (`gl`) — `PARAMS_NAVIGATEUR` de `termes.ts` : tenus
// par le navigateur, changés sans relire la page — le module a déjà tous les
// liens. La vue est celle de la page (`vue`, le Sélecteur).


// ── Les lignes ───────────────────────────────────────────────────────────────

/** Une somme : `null` dès qu'une ligne sommée ne porte pas la valeur. */
export type Somme = { clics: number | null; impressions: number | null; cout: number | null };

/** Un couple (cluster, terme, mot-clé), sommé sur la fenêtre du cluster. */
export type Lien = Somme & { cluster: string; terme: string; motCle: string };

/** Le mot-clé entier : tous ses termes détaillés de la fenêtre des clusters. */
export type TotalMotCle = Somme & { motCle: string; termes: number };

/** Une ligne de `google_ads_keywords` (ticket 14) : un mot-clé d'un groupe
 *  d'annonces, un jour, compté par Google — tous ses termes compris. Coût déjà
 *  en devise du compte. */
export type LigneMotCleGoogle = Somme & { date: string; campagneId: string; groupeId: string; motCle: string; motCleType: string };

/** Le mot-clé selon le rapport de mots-clés de Google, sur la fenêtre des
 *  clusters, tous groupes d'annonces confondus. */
export type RapportMotCle = Somme & { motCle: string };

export type CouleurCluster = { clair: string; fort: string };

export type ClusterLu = {
  id: string;
  nom: string;
  /** Les chiffres de Google, tous ses termes compris (même ceux qu'il ne
   *  détaille pas). Google ne donne pas le coût d'un cluster. */
  clics: number | null;
  impressions: number | null;
  ctr: number | null;
  couleur: CouleurCluster;
  /** Sa place face aux médianes des clusters (« beaucoup vu, peu cliqué ») ;
   *  `null` quand un de ses deux chiffres manque. */
  place: string | null;
};

export type ModuleClusters =
  | { etat: "sans-campagne"; phrase: string }
  | { etat: "non-lu"; phrase: string }
  | {
      etat: "lu";
      /** Rangés par clics, du plus cliqué au moins cliqué. */
      clusters: ClusterLu[];
      liens: Lien[];
      totaux: TotalMotCle[];
      /** La médiane des CTR des clusters ; `null` sans aucun CTR lisible. */
      ctrMedian: number | null;
      fenetre: { debut: string; fin: string } | null;
      /** Le rapport de mots-clés de Google ; `null` = la table n'a pas pu
       *  être lue. Vide = aucune ligne pour cette campagne sur la fenêtre. */
      rapport: RapportMotCle[] | null;
    };

export type LectureClusters = {
  /** Tous les clusters lus ; `null` = la table n'a pas pu être lue. */
  clusters: LigneClusterGoogle[] | null;
  /** Les termes de la campagne sur la fenêtre ; `null` = pas pu être lus. */
  termes: LigneTermeGoogle[] | null;
  /** L'ID de la campagne Search analysée ; `null` = toutes. */
  campagne: string | null;
  aujourdhui: string;
  /** Le rapport de mots-clés de la campagne sur la fenêtre ; `null` (ou
   *  absent) = pas pu être lu. Il ne bloque pas le module : sans lui, le
   *  groupe « Mot-clé · rapport Google » reste « — » et le dit. */
  motsCles?: LigneMotCleGoogle[] | null;
};

// ── Les sommes et les taux ───────────────────────────────────────────────────

const ajouter = (a: number | null, b: number | null) => (a === null || b === null ? null : a + b);
const retirer = (a: number | null, b: number | null) => (a === null || b === null ? null : a - b);

export function sommer(lignes: Somme[]): Somme {
  const s: Somme = { clics: 0, impressions: 0, cout: 0 };
  for (const l of lignes) {
    s.clics = ajouter(s.clics, l.clics);
    s.impressions = ajouter(s.impressions, l.impressions);
    s.cout = ajouter(s.cout, l.cout);
  }
  return s;
}

/** Un taux sans dénominateur n'existe pas : `null` (« — »), jamais 0. */
const quotient = (n: number | null, d: number | null, facteur = 1) => (n === null || d === null || d === 0 ? null : (n / d) * facteur);
export const ctrDe = (s: Somme) => quotient(s.clics, s.impressions);
/** CPC = coût ÷ clics ; sans clic, il n'existe pas (`CLAUDE.md` §7). */
export const cpcDe = (s: Somme) => quotient(s.cout, s.clics);
export const cpmDe = (s: Somme) => quotient(s.cout, s.impressions, 1000);

// ── Les mots-clés ────────────────────────────────────────────────────────────

/** Les mots du prototype validé (`kwNom` de la maquette v15). */
const CORRESPONDANCE: Record<string, string> = { EXACT: "Exacte", PHRASE: "Expression", BROAD: "Large" };
const SANS_MOT_CLE = "Sans mot-clé déclencheur";

/** La clé d'un mot-clé : son texte et son type de correspondance, comme la
 *  requête de référence (`keyword_text || ' [' || keyword_match_type || ']'`). */
export const cleMotCle = (l: { motCle: string; motCleType: string }) => (l.motCle ? `${l.motCle} [${l.motCleType}]` : "");

export function nomMotCle(cle: string): string {
  if (!cle) return SANS_MOT_CLE;
  const m = /^(.*) \[([A-Z_]*)\]$/.exec(cle);
  return m ? `${m[1]} [${CORRESPONDANCE[m[2]] ?? m[2]}]` : cle;
}

// ── Les couleurs ─────────────────────────────────────────────────────────────
//
// Une couleur par cluster, la même partout (ticket 17) : les 10 plus cliqués
// dans la palette Tableau10, les suivants à l'angle d'or ; « clair » au repos,
// « fort » quand le cluster est en jeu. Les formules sont celles de la
// maquette v15 (d3.hsl), recopiées sans d3.

const TABLEAU10 = ["#4e79a7", "#f28e2c", "#e15759", "#76b7b2", "#59a14f", "#edc949", "#af7aa1", "#ff9da7", "#9c755f", "#bab0ab"];
const ANGLE_D_OR = 137.508;

type Hsl = { h: number; s: number; l: number };

function versHsl(hex: string): Hsl {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l };
  const s = l < 0.5 ? d / (max + min) : d / (2 - max - min);
  const h = max === r ? ((g - b) / d + (g < b ? 6 : 0)) * 60 : max === g ? ((b - r) / d + 2) * 60 : ((r - g) / d + 4) * 60;
  return { h, s, l };
}

function versHex({ h, s, l }: Hsl): string {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return `#${[r, g, b].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, "0")).join("")}`;
}

export function couleurCluster(rang: number): CouleurCluster {
  const base = rang < TABLEAU10.length ? versHsl(TABLEAU10[rang]) : { h: (rang * ANGLE_D_OR + 15) % 360, s: 0.6, l: 0.5 };
  return {
    clair: versHex({ h: base.h, s: Math.min(0.6, base.s), l: 0.78 }),
    fort: versHex({ h: base.h, s: Math.max(0.5, Math.min(0.7, base.s)), l: 0.47 }),
  };
}

/** Le fond d'une case de la matrice : du blanc vers la couleur forte. */
export function teinte(fort: string, part: number): string {
  const t = Math.min(0.85, 0.12 + part * 0.9);
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(fort.slice(i, i + 2), 16));
  return `#${[r, g, b].map((v) => Math.round(255 + (v - 255) * t).toString(16).padStart(2, "0")).join("")}`;
}

// ── La lecture ───────────────────────────────────────────────────────────────

const mediane = (v: number[]): number | null => {
  if (v.length === 0) return null;
  const s = [...v].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

function placeDe(c: { clics: number | null; impressions: number | null }, medI: number | null, medC: number | null): string | null {
  if (c.clics === null || c.impressions === null || medI === null || medC === null) return null;
  const vu = c.impressions >= medI;
  const clique = c.clics >= medC;
  return vu && clique ? "beaucoup vu, beaucoup cliqué" : clique ? "beaucoup cliqué" : vu ? "beaucoup vu, peu cliqué" : "peu vu, peu cliqué";
}

const PHRASE_SANS_CAMPAGNE =
  "Choisis une campagne Search : un cluster se lit dans sa campagne, avec les mots-clés qui y ont amené ses termes. Au niveau du compte, Google mêle Search et Performance Max et ne dit pas quel mot-clé a déclenché quoi.";

export function moduleClusters(lu: LectureClusters): ModuleClusters {
  if (lu.campagne === null) return { etat: "sans-campagne", phrase: PHRASE_SANS_CAMPAGNE };
  if (lu.clusters === null) return { etat: "non-lu", phrase: "Les clusters de Google n'ont pas pu être lus. Les autres chiffres de la page ne sont pas touchés." };
  if (lu.termes === null)
    return { etat: "non-lu", phrase: "Les termes de recherche n'ont pas pu être lus : sans eux, on ne sait pas quel mot-clé a amené les termes d'un cluster." };

  const { lignes, fenetre } = dernierPassage(lu.clusters, lu.campagne);
  // Le fourre-tout de Google (libellé vide) n'est pas un cluster qu'on lit ;
  // un cluster à zéro impression n'a rien à montrer. Une valeur non rendue,
  // elle, n'est pas un zéro : le cluster reste.
  const retenus = lignes.filter((c) => c.libelle !== "" && c.impressions !== 0);
  const medI = mediane(retenus.flatMap((c) => (c.impressions === null ? [] : [c.impressions])));
  const medC = mediane(retenus.flatMap((c) => (c.clics === null ? [] : [c.clics])));
  const rang = [...retenus].sort((a, b) => (b.clics ?? -1) - (a.clics ?? -1) || (b.impressions ?? -1) - (a.impressions ?? -1) || a.libelle.localeCompare(b.libelle, "fr"));
  const clusters: ClusterLu[] = rang.map((c, i) => ({
    id: c.clusterId,
    nom: c.libelle,
    clics: c.clics,
    impressions: c.impressions,
    ctr: quotient(c.clics, c.impressions),
    couleur: couleurCluster(i),
    place: placeDe(c, medI, medC),
  }));

  // Les termes de la campagne, indexés par leur texte en minuscules.
  const termes = lu.termes.filter((t) => t.campagneId === lu.campagne && t.date < lu.aujourdhui);
  const parTexte = new Map<string, LigneTermeGoogle[]>();
  for (const t of termes) {
    const k = t.terme.toLowerCase();
    const l = parTexte.get(k);
    if (l) l.push(t);
    else parTexte.set(k, [t]);
  }

  const liens: Lien[] = [];
  for (const c of rang) {
    // Un terme listé deux fois ne compte qu'une fois : sinon ses lignes se
    // sommeraient deux fois.
    for (const texte of new Set(c.termes.map((t) => t.texte.toLowerCase()))) {
      const parMot = new Map<string, Somme>();
      for (const t of parTexte.get(texte) ?? []) {
        if (!jourCompte(t.date, c, lu.aujourdhui)) continue;
        const k = cleMotCle(t);
        parMot.set(k, sommer([parMot.get(k) ?? { clics: 0, impressions: 0, cout: 0 }, { clics: t.clics, impressions: t.impressions, cout: t.cout }]));
      }
      for (const [motCle, s] of parMot) liens.push({ cluster: c.clusterId, terme: texte, motCle, ...s });
    }
  }

  // Le mot-clé entier, sur la fenêtre des clusters (`kw_totaux.sql`).
  const totaux: TotalMotCle[] = [];
  if (fenetre) {
    const parMot = new Map<string, { s: Somme; textes: Set<string> }>();
    for (const t of termes) {
      if (!jourCompte(t.date, fenetre, lu.aujourdhui)) continue;
      const k = cleMotCle(t);
      const g = parMot.get(k) ?? { s: { clics: 0, impressions: 0, cout: 0 }, textes: new Set<string>() };
      g.s = sommer([g.s, { clics: t.clics, impressions: t.impressions, cout: t.cout }]);
      g.textes.add(t.terme.toLowerCase());
      parMot.set(k, g);
    }
    for (const [motCle, g] of parMot) totaux.push({ motCle, ...g.s, termes: g.textes.size });
  }

  return {
    etat: "lu",
    clusters,
    liens,
    totaux,
    ctrMedian: mediane(clusters.flatMap((c) => (c.ctr === null ? [] : [c.ctr]))),
    fenetre,
    rapport: rapportDe(lu, fenetre),
  };
}

/** Le rapport de mots-clés sommé par texte + type de correspondance, sur la
 *  fenêtre des clusters, sans le jour en cours. Sans fenêtre (aucun cluster
 *  lu pour la campagne), il n'y a rien à comparer : vide. */
function rapportDe(lu: LectureClusters, fenetre: { debut: string; fin: string } | null): RapportMotCle[] | null {
  if (!lu.motsCles) return null;
  if (!fenetre) return [];
  const parMot = new Map<string, Somme>();
  for (const l of lu.motsCles) {
    if (l.campagneId !== lu.campagne || !l.motCle || !jourCompte(l.date, fenetre, lu.aujourdhui)) continue;
    const k = cleMotCle(l);
    parMot.set(k, sommer([parMot.get(k) ?? { clics: 0, impressions: 0, cout: 0 }, l]));
  }
  return [...parMot].map(([motCle, s]) => ({ motCle, ...s }));
}

/** Les clics d'un mot-clé que ses termes détaillés n'expliquent pas : ceux de
 *  termes que Google ne détaille pas. `null` quand un des deux chiffres manque
 *  ou qu'il n'y a pas d'écart — rien n'est estimé (`CLAUDE.md` §7). */
export function ecartMotCle(rapport: Somme | null, detailles: Somme | null): { google: number; detailles: number; caches: number } | null {
  const g = rapport?.clics ?? null;
  const d = detailles?.clics ?? null;
  if (g === null || d === null || g <= d) return null;
  return { google: g, detailles: d, caches: g - d };
}

type Lu = Extract<ModuleClusters, { etat: "lu" }>;

/** Du plus cliqué au moins cliqué ; une valeur absente passe derrière. */
const parValeur = (a: Somme, b: Somme) => (b.clics ?? -1) - (a.clics ?? -1) || (b.impressions ?? -1) - (a.impressions ?? -1);

// ── Le cluster choisi ────────────────────────────────────────────────────────

export type MotCleDuCluster = Somme & {
  motCle: string;
  /** Ses termes dans ce cluster, du plus cliqué au moins cliqué. */
  termes: Lien[];
  /** Le nombre de ses termes dans ce cluster. */
  n: number;
  /** Leur part dans les termes détaillés du cluster. */
  part: number | null;
  /** Ses termes rangés dans des clusters, tous clusters confondus. */
  nRanges: number;
  /** De ses termes rangés dans des clusters, la part qui est ici. */
  ciblage: number;
  /** Ses autres termes de la fenêtre, hors ce cluster ; `null` sans le total
   *  du mot-clé entier. */
  autres: (Somme & { termes: number }) | null;
  /** Le mot-clé selon le rapport de mots-clés de Google ; `null` quand le
   *  rapport n'a pas de ligne pour lui (ou n'a pas pu être lu). */
  rapport: Somme | null;
  /** Ses clics venus de termes que Google ne détaille pas (`ecartMotCle`). */
  ecart: { google: number; detailles: number; caches: number } | null;
};

export type AnalyseCluster = Somme & {
  cluster: ClusterLu;
  /** Les termes détaillés par Google qu'on retrouve dans les termes de la campagne. */
  nTermes: number;
  motsCles: MotCleDuCluster[];
  /** « lu » : le rapport de mots-clés a des lignes pour la campagne ;
   *  « vide » : aucune sur la fenêtre ; « illisible » : pas pu être lu. */
  etatRapport: "lu" | "vide" | "illisible";
};

export function analyseCluster(m: Lu, id: string): AnalyseCluster | null {
  const cluster = m.clusters.find((c) => c.id === id);
  if (!cluster) return null;
  const ici = m.liens.filter((l) => l.cluster === id);
  const nTermes = new Set(ici.map((l) => l.terme)).size;
  const total = new Map(m.totaux.map((t) => [t.motCle, t]));
  const rapport = new Map((m.rapport ?? []).map((r) => [r.motCle, r]));
  const parMot = new Map<string, Lien[]>();
  for (const l of ici) parMot.set(l.motCle, [...(parMot.get(l.motCle) ?? []), l]);
  const motsCles = [...parMot].map(([motCle, ls]): MotCleDuCluster => {
    const s = sommer(ls);
    const nRanges = m.liens.filter((l) => l.motCle === motCle).length;
    const t = total.get(motCle);
    const r = rapport.get(motCle);
    const duRapport: Somme | null = r ? { clics: r.clics, impressions: r.impressions, cout: r.cout } : null;
    return {
      rapport: duRapport,
      // Le mot-clé entier — tous ses termes détaillés de la fenêtre, pas
      // seulement ceux de ce cluster — face au rapport sur la même fenêtre.
      ecart: ecartMotCle(duRapport, t ?? null),
      motCle,
      ...s,
      termes: [...ls].sort(parValeur),
      n: ls.length,
      part: nTermes ? ls.length / nTermes : null,
      nRanges,
      ciblage: ls.length / nRanges,
      autres: t
        ? { termes: Math.max(0, t.termes - ls.length), clics: retirer(t.clics, s.clics), impressions: retirer(t.impressions, s.impressions), cout: retirer(t.cout, s.cout) }
        : null,
    };
  });
  motsCles.sort((a, b) => b.n - a.n || parValeur(a, b) || a.motCle.localeCompare(b.motCle, "fr"));
  const etatRapport = m.rapport === null ? "illisible" : m.rapport.length === 0 ? "vide" : "lu";
  return { cluster, nTermes, motsCles, etatRapport, ...sommer(ici) };
}

/** Les repères du ciblage (ticket 17) : 70 % « vise ce cluster », 30 % « partagé ». */
export const CIBLAGE_VISE = 0.7;
export const CIBLAGE_PARTAGE = 0.3;
export const motCiblage = (v: number) => (v >= CIBLAGE_VISE ? "vise ce cluster" : v >= CIBLAGE_PARTAGE ? "partagé" : "vise surtout ailleurs");

/** Le constat, factuel : quels mots-clés visent ce cluster, ou qu'aucun ne le
 *  vise. Il ne dit jamais quoi en faire. */
export type Constat =
  | { cas: "visent"; motsCles: { nom: string; n: number; nRanges: number }[] }
  | { cas: "aucun"; plusCible: { nom: string; ciblage: number } }
  | { cas: "sans-terme" };

export function constatDe(a: AnalyseCluster): Constat {
  if (a.motsCles.length === 0) return { cas: "sans-terme" };
  const visent = a.motsCles.filter((k) => k.ciblage >= CIBLAGE_VISE);
  if (visent.length) return { cas: "visent", motsCles: visent.map((k) => ({ nom: nomMotCle(k.motCle), n: k.n, nRanges: k.nRanges })) };
  const plus = a.motsCles.reduce((x, k) => (k.ciblage > x.ciblage ? k : x));
  return { cas: "aucun", plusCible: { nom: nomMotCle(plus.motCle), ciblage: plus.ciblage } };
}

/** L'écart entre Google et les termes qu'il détaille ; `null` quand il n'y en
 *  a pas, ou qu'un des deux chiffres manque. Mesure : 37 % des clics cachés
 *  sur une campagne Search à faible volume (ticket 12, maquette v12). */
export function ecartDe(a: AnalyseCluster): { google: number; detailles: number; caches: number } | null {
  const g = a.cluster.clics;
  if (g === null || a.clics === null || g <= a.clics) return null;
  return { google: g, detailles: a.clics, caches: g - a.clics };
}

// ── Les colonnes, selon la vue ───────────────────────────────────────────────

export type Colonne = { nom: string; valeur: (s: Somme) => string };

/** Le format du module : entiers arrondis, CTR à une décimale, francs au
 *  centime. Le Tableau détaillé porte les autres arrondis. */
export const entier = (v: number | null) => (v === null ? TIRET : nombre(Math.round(v)));
export const pourcent = (v: number | null) => (v === null || !Number.isFinite(v) ? TIRET : `${nombre(v * 100, 1).replace(/,0$/, "")} %`);
export const pourcentRond = (v: number | null) => (v === null || !Number.isFinite(v) ? TIRET : `${Math.round(v * 100)} %`);
export const francs = (v: number | null) => (v === null ? TIRET : `${nombre(v, 2)} ${DEVISE}`);

const IMPR: Colonne = { nom: "Impr.", valeur: (s) => entier(s.impressions) };
const CPM: Colonne = { nom: "CPM", valeur: (s) => francs(cpmDe(s)) };
const CLICS: Colonne = { nom: "Clics", valeur: (s) => entier(s.clics) };
const CTR: Colonne = { nom: "CTR", valeur: (s) => pourcent(ctrDe(s)) };
const CPC: Colonne = { nom: "CPC", valeur: (s) => francs(cpcDe(s)) };
const COUT: Colonne = { nom: "Coût", valeur: (s) => francs(s.cout) };
/** La conversion attend le choix de la conversion qu'on regarde (ticket 13). */
const CONV: Colonne = { nom: "Conv.", valeur: () => TIRET };
const COUT_CONV: Colonne = { nom: "Coût / conv.", valeur: () => TIRET };

/** `ici` : le groupe « Dans ce cluster » ; `court` : les groupes « Mot-clé ·
 *  rapport Google » et « Ses autres termes ». La maquette v15. */
export const COLONNES: Record<Vue, { ici: Colonne[]; court: Colonne[] }> = {
  notoriete: { ici: [IMPR, CPM, CLICS, CTR, COUT], court: [IMPR, CPM, CTR] },
  trafic: { ici: [CLICS, CTR, CPC, IMPR, COUT], court: [CLICS, CTR, CPC] },
  conversion: { ici: [CLICS, COUT, CONV, COUT_CONV], court: [CLICS, COUT, CONV] },
};

/** Les 12 premiers termes d'un mot-clé déplié ; un bouton montre le reste. */
export const TERMES_VISIBLES = 12;

// ── La vue d'ensemble : où vivent tes mots-clés ─────────────────────────────

/** La matrice montre les 6 clusters qui reçoivent le plus de termes, plus « autres ». */
export const COLONNES_MATRICE = 6;

export type LigneEnsemble = {
  motCle: string;
  /** Ses termes rangés dans des clusters (liens). */
  n: number;
  /** Tous ses termes détaillés de la fenêtre ; `null` sans total. */
  nTotal: number | null;
  nClusters: number;
  /** Les chiffres de tous ses termes détaillés (le mot-clé entier). */
  chiffres: Somme;
  /** Le nombre de ses termes par cluster. */
  parCluster: Map<string, number>;
};

export type VueEnsemble = {
  colonnes: ClusterLu[];
  lignes: LigneEnsemble[];
};

export function vueEnsemble(m: Lu): VueEnsemble {
  const total = new Map(m.totaux.map((t) => [t.motCle, t]));
  const parMot = new Map<string, Lien[]>();
  for (const l of m.liens) parMot.set(l.motCle, [...(parMot.get(l.motCle) ?? []), l]);
  // Les mots-clés dont aucun terme n'est rangé dans un cluster sont listés aussi.
  const cles = new Set([...total.keys(), ...parMot.keys()]);
  const lignes = [...cles].map((motCle): LigneEnsemble => {
    const ls = parMot.get(motCle) ?? [];
    const t = total.get(motCle);
    const parCluster = new Map<string, number>();
    for (const l of ls) parCluster.set(l.cluster, (parCluster.get(l.cluster) ?? 0) + 1);
    return {
      motCle,
      n: ls.length,
      nTotal: t ? t.termes : null,
      nClusters: parCluster.size,
      chiffres: t ? { clics: t.clics, impressions: t.impressions, cout: t.cout } : sommer(ls),
      parCluster,
    };
  });
  lignes.sort((a, b) => parValeur(a.chiffres, b.chiffres) || b.n - a.n || a.motCle.localeCompare(b.motCle, "fr"));

  const parCluster = new Map<string, number>();
  for (const l of m.liens) parCluster.set(l.cluster, (parCluster.get(l.cluster) ?? 0) + 1);
  const rang = new Map(m.clusters.map((c, i) => [c.id, i]));
  const colonnes = [...parCluster]
    .sort((a, b) => b[1] - a[1] || (rang.get(a[0]) ?? 0) - (rang.get(b[0]) ?? 0))
    .slice(0, COLONNES_MATRICE)
    .flatMap(([id]) => m.clusters.filter((c) => c.id === id));
  return { colonnes, lignes };
}

/** Le reste de la ligne hors des colonnes de la matrice (« autres ») : la
 *  ligne fait 100 %. */
export function autresDe(l: LigneEnsemble, colonnes: ClusterLu[]): number {
  return l.n - colonnes.reduce((s, c) => s + (l.parCluster.get(c.id) ?? 0), 0);
}

export type ClusterDuMotCle = Somme & { cluster: ClusterLu; n: number; part: number; termes: Lien[] };

/** Un mot-clé déplié : une ligne par cluster où il a des termes. */
export function detailMotCle(m: Lu, motCle: string): ClusterDuMotCle[] {
  const ls = m.liens.filter((l) => l.motCle === motCle);
  const parCluster = new Map<string, Lien[]>();
  for (const l of ls) parCluster.set(l.cluster, [...(parCluster.get(l.cluster) ?? []), l]);
  return [...parCluster]
    .flatMap(([id, v]) => {
      const cluster = m.clusters.find((c) => c.id === id);
      return cluster ? [{ cluster, n: v.length, part: v.length / ls.length, termes: [...v].sort(parValeur), ...sommer(v) }] : [];
    })
    .sort((a, b) => parValeur(a, b) || b.n - a.n);
}
