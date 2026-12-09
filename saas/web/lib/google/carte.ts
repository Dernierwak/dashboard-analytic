// ── LA CARTE DE PROXIMITÉ ET LA MINI-CARTE DU MODULE CLUSTERS ───────────────
//
// Ticket 18 de `.scratch/google-ads/tickets/` : la carte de la maquette v15
// validée par David (ticket 12, maquettes v10 à v15), au-dessus du module du
// ticket 17. Harnais : `.scratch/google-ads/harnais/18-la-carte/`.
//
// Chaque terme est un point à la position que le ticket 16 a calculée
// (`google_ads_term_positions`, PR #26 : t-SNE sur l'écriture des termes, x et
// y dans [0, 1]). Chaque cluster est un disque au milieu de ses termes, sa
// taille selon ses impressions ; une simulation de collisions les écarte.
//
// Sans directive ni import hors des modules purs voisins (`CLAUDE.md` §8) :
// lu par le serveur, par le navigateur et par le harnais sous Node seul. La
// lecture de la base ne dépend que d'une source à la forme du client
// PostgREST, comme `mots-cles.ts` : le harnais l'exécute avec une source
// inventée, pagination comprise.
//
// Les règles tenues, chacune testée :
//   · seules comptent les positions dont `window_end` est celle des clusters
//     affichés : l'écriture du ticket 16 est un upsert sans effacement, un
//     terme sorti d'un cluster y garde son ancienne ligne ;
//   · un cluster sans position n'est jamais placé au hasard : il est nommé
//     « hors carte » ;
//   · la simulation est déterministe — aucun hasard, même rendu au serveur et
//     au navigateur (sinon l'hydratation de React casse) ;
//   · table absente, vide ou illisible : pas de carte, une phrase qui le dit,
//     le reste du module n'est pas touché.

import { lireToutesLesPages, nombre } from "./lecture";
import type { ClusterLu, ModuleClusters } from "./clusters";
import { dernierPassage, type LigneClusterGoogle } from "./termes";

type Lu = Extract<ModuleClusters, { etat: "lu" }>;

// ── La lecture de `google_ads_term_positions` ────────────────────────────────

/** Une ligne de `google_ads_term_positions` (section 32 du SQL, PR #26). */
export type LignePosition = { campagneId: string; clusterId: string; terme: string; x: number; y: number; fin: string };

type LigneBasePosition = {
  campaign_id: string;
  cluster_id: string;
  term: string | null;
  x: number | string | null;
  y: number | string | null;
  window_end: string;
};

/** Ce dont la lecture a besoin du client PostgREST — rien d'autre. */
type Requete = {
  eq(colonne: string, valeur: string): Requete;
  order(colonne: string, options: { ascending: boolean }): Requete;
  range(de: number, a: number): PromiseLike<{ data: unknown[] | null; error: unknown }>;
};
export type SourcePositions = { from(table: string): { select(colonnes: string): Requete } };

const COLONNES_POSITIONS = "campaign_id, cluster_id, term, x, y, window_end";

/** Les positions d'UNE campagne pour la fenêtre de ses clusters affichés.
 *  ≈ 260 termes par campagne mesurés sur la maquette v11, mais rien ne borne
 *  leur nombre : paginé (`CLAUDE.md` §8). En cas d'échec — la section 32 pas
 *  encore jouée, par exemple — `null` : le module le dit, la page ne lève pas. */
export async function lirePositions(source: SourcePositions, uid: string, campagne: string, fin: string): Promise<LignePosition[] | null> {
  try {
    const lignes = await lireToutesLesPages<LigneBasePosition>(
      (de, a) =>
        source
          .from("google_ads_term_positions")
          .select(COLONNES_POSITIONS)
          .eq("user_id", uid)
          .eq("campaign_id", campagne)
          .eq("window_end", fin)
          // Un ordre TOTAL, sinon deux pages se recouvrent.
          .order("id", { ascending: true })
          .range(de, a) as PromiseLike<{ data: LigneBasePosition[] | null; error: unknown }>
    );
    return lignes.flatMap((r) => {
      const x = Number(r.x);
      const y = Number(r.y);
      // Une ligne illisible n'est pas placée en (0, 0) : elle n'est pas placée.
      if (!r.term || r.x === null || r.y === null || !Number.isFinite(x) || !Number.isFinite(y)) return [];
      return [{ campagneId: r.campaign_id, clusterId: r.cluster_id, terme: r.term, x, y, fin: String(r.window_end).slice(0, 10) }];
    });
  } catch {
    return null;
  }
}

// ── La carte, en données ─────────────────────────────────────────────────────

/** Un terme placé. `cle` = « cluster|terme en minuscules », la clé des liens
 *  de `clusters.ts`. Ses chiffres sont ceux que Google donne au terme dans ce
 *  cluster ; `null` quand il ne les a pas rendus. */
export type PointTerme = { cle: string; cluster: string; terme: string; x: number; y: number; clics: number | null; impressions: number | null };

/** Un cluster placé : le milieu de ses termes, dans [0, 1], et sa distance au
 *  centre le plus proche (« à l'écart » au-delà du seuil). */
export type CentreCluster = { id: string; x: number; y: number; isolement: number; termes: number };

export type Carte =
  | { etat: "absente"; phrase: string }
  | {
      etat: "lue";
      termes: PointTerme[];
      /** Dans l'ordre du module : du plus cliqué au moins cliqué. */
      centres: CentreCluster[];
      /** Le 80e centile des isolements : au-delà, un cluster est « à l'écart ». */
      seuilIsolement: number;
      /** Les clusters affichés sans aucune position : nommés sous la carte. */
      horsCarte: ClusterLu[];
    };

export const PHRASE_PAS_CALCULEE = "La carte des termes n'est pas encore calculée pour cette campagne.";
const PHRASE_ILLISIBLE = "La carte des termes n'est pas encore calculée pour cette campagne, ou n'a pas pu être lue.";

/** Le quantile de d3 (interpolation linéaire, R-7), sur des valeurs triées. */
export function quantile(tries: number[], p: number): number {
  if (tries.length === 0) return Infinity;
  const i = (tries.length - 1) * p;
  const i0 = Math.floor(i);
  const v0 = tries[i0];
  return i0 + 1 < tries.length ? v0 + (tries[i0 + 1] - v0) * (i - i0) : v0;
}

export function carteDe(entree: { module: Lu; clusters: LigneClusterGoogle[] | null; positions: LignePosition[] | null; campagne: string }): Carte {
  const { module: m, positions, campagne } = entree;
  if (positions === null) return { etat: "absente", phrase: PHRASE_ILLISIBLE };
  const fin = m.fenetre?.fin ?? null;
  const affiches = new Set(m.clusters.map((c) => c.id));

  // Les chiffres que Google donne à chaque terme dans son cluster, au même
  // passage que les clusters affichés.
  const chiffres = new Map<string, { clics: number | null; impressions: number | null }>();
  for (const c of entree.clusters ? dernierPassage(entree.clusters, campagne).lignes : [])
    for (const t of c.termes) {
      const cle = `${c.clusterId}|${t.texte.toLowerCase()}`;
      if (!chiffres.has(cle)) chiffres.set(cle, { clics: t.clics, impressions: t.impressions });
    }

  const termes: PointTerme[] = [];
  const vus = new Set<string>();
  for (const p of positions) {
    if (p.campagneId !== campagne || p.fin !== fin || !affiches.has(p.clusterId)) continue;
    const terme = p.terme.toLowerCase();
    const cle = `${p.clusterId}|${terme}`;
    // Google liste parfois un terme deux fois (casse différente) : un point.
    if (vus.has(cle)) continue;
    vus.add(cle);
    const ch = chiffres.get(cle);
    termes.push({ cle, cluster: p.clusterId, terme, x: p.x, y: p.y, clics: ch?.clics ?? null, impressions: ch?.impressions ?? null });
  }
  if (termes.length === 0) return { etat: "absente", phrase: PHRASE_PAS_CALCULEE };

  const parCluster = new Map<string, PointTerme[]>();
  for (const t of termes) parCluster.set(t.cluster, [...(parCluster.get(t.cluster) ?? []), t]);
  const centres: CentreCluster[] = m.clusters.flatMap((c) => {
    const ts = parCluster.get(c.id);
    if (!ts) return [];
    return [{ id: c.id, x: ts.reduce((s, t) => s + t.x, 0) / ts.length, y: ts.reduce((s, t) => s + t.y, 0) / ts.length, isolement: Infinity, termes: ts.length }];
  });
  for (const p of centres)
    for (const q of centres) if (q !== p) p.isolement = Math.min(p.isolement, Math.sqrt((p.x - q.x) ** 2 + (p.y - q.y) ** 2));
  const seuilIsolement = quantile(centres.map((p) => p.isolement).sort((a, b) => a - b), 0.8);

  return { etat: "lue", termes, centres, seuilIsolement, horsCarte: m.clusters.filter((c) => !parCluster.has(c.id)) };
}

// ── Le placement des disques ─────────────────────────────────────────────────
//
// La simulation de la maquette v15 (`posProx`) : d3.forceX/forceY de force 0,3
// vers le milieu des termes, d3.forceCollide de rayon r + 2, 200 pas. Recopiée
// sans d3 et sans son hasard : d3 « secoue » au hasard deux disques exactement
// superposés (`jiggle`) ; ici la secousse dépend de leur rang. Les constantes
// sont celles de d3-force 3 (alpha de 1 à 0,001 en 300 pas, frottement 0,4).

export const MARGE_CARTE = 26;
const PAS = 200;
const ALPHA_DECROISSANCE = 0.02276277904418933; // 1 − 0,001^(1/300), écrit en clair : pas de Math.pow d'un moteur à l'autre.
const FROTTEMENT = 0.6;
const ATTRACTION = 0.3;
const ECART_COLLISION = 2;

export type Disque = { id: string; x: number; y: number; r: number; x0: number; y0: number };

/** Le rayon d'un disque : racine des impressions (la surface les suit), de
 *  5 px au rayon maximal de la maquette (60 px, ou 1/16 de la largeur). Un
 *  cluster dont Google n'a pas rendu les impressions prend le plus petit : sa
 *  taille ne prétend rien. */
export function rayonDisque(impressions: number | null, max: number, largeur: number): number {
  const rMax = Math.min(60, largeur / 16);
  if (impressions === null || max <= 0) return 5;
  return 5 + (rMax - 5) * Math.sqrt(Math.max(0, impressions) / max);
}

const secousse = (i: number) => ((i % 7) + 1) * 1e-6;

export function placerDisques(carte: Extract<Carte, { etat: "lue" }>, clusters: ClusterLu[], largeur: number, hauteur: number): Disque[] {
  const m = MARGE_CARTE;
  const max = Math.max(0, ...clusters.map((c) => c.impressions ?? 0));
  const parId = new Map(clusters.map((c) => [c.id, c]));
  const n = carte.centres.map((p) => {
    const x0 = m + p.x * (largeur - 2 * m);
    const y0 = hauteur - m - p.y * (hauteur - 2 * m);
    return { id: p.id, x0, y0, x: x0, y: y0, vx: 0, vy: 0, r: rayonDisque(parId.get(p.id)?.impressions ?? null, max, largeur) };
  });

  let alpha = 1;
  for (let pas = 0; pas < PAS; pas++) {
    alpha += -alpha * ALPHA_DECROISSANCE;
    for (const d of n) {
      d.vx += (d.x0 - d.x) * ATTRACTION * alpha;
      d.vy += (d.y0 - d.y) * ATTRACTION * alpha;
    }
    // d3.forceCollide, force 1, une itération : sur les positions prévues,
    // chaque paire qui se chevauche s'écarte, le plus petit disque bouge plus.
    for (let i = 0; i < n.length; i++) {
      const a = n[i];
      const ra = a.r + ECART_COLLISION;
      for (let j = i + 1; j < n.length; j++) {
        const b = n[j];
        const rb = b.r + ECART_COLLISION;
        const r = ra + rb;
        let dx = a.x + a.vx - b.x - b.vx;
        let dy = a.y + a.vy - b.y - b.vy;
        let l = dx * dx + dy * dy;
        if (l >= r * r) continue;
        if (dx === 0) (dx = secousse(i + j)), (l += dx * dx);
        if (dy === 0) (dy = secousse(i + 2 * j)), (l += dy * dy);
        const ll = Math.sqrt(l);
        const k = (r - ll) / ll;
        dx *= k;
        dy *= k;
        const part = (rb * rb) / (ra * ra + rb * rb);
        a.vx += dx * part;
        a.vy += dy * part;
        b.vx -= dx * (1 - part);
        b.vy -= dy * (1 - part);
      }
    }
    for (const d of n) {
      d.x += d.vx *= FROTTEMENT;
      d.y += d.vy *= FROTTEMENT;
    }
  }
  // Dans le cadre : un disque poussé dehors ne serait plus cliquable.
  const borne = (v: number, r: number, t: number) => Math.min(Math.max(v, r), t - r);
  const arrondi = (v: number) => Math.round(v * 10) / 10;
  return n.map((d) => ({ id: d.id, r: arrondi(d.r), x0: arrondi(d.x0), y0: arrondi(d.y0), x: arrondi(borne(d.x, d.r, largeur)), y: arrondi(borne(d.y, d.r, hauteur)) }));
}

/** Les clusters nommés sur la carte. Rien de choisi : les 8 premiers du
 *  module (par clics, comme `rang.slice(0, 8)` de la maquette v15) et ceux à
 *  l'écart ; un cluster choisi : lui seul (maquette v11, « moins de bruit »).
 *  Un mot-clé suivi nomme en plus les clusters où il a 10 termes ou plus. */
export function nommes(carte: Extract<Carte, { etat: "lue" }>, ordre: string[], choisi: string | null, termesDuMotCle?: Map<string, number>): Set<string> {
  if (choisi) return new Set([choisi]);
  const out = new Set(ordre.filter((id) => carte.centres.some((c) => c.id === id)).slice(0, 8));
  for (const c of carte.centres) if (c.isolement >= carte.seuilIsolement) out.add(c.id);
  for (const [id, n] of termesDuMotCle ?? []) if (n >= 10) out.add(id);
  return out;
}

// ── Ce que la carte allume ───────────────────────────────────────────────────
//
// `foyer()` de la maquette v15. Le mot-clé regardé est celui que la souris
// survole (aperçu), sinon celui que l'URL a fixé (`gk`) : « le survol
// prévisualise, le clic fixe » (maquette v10).

export type Foyer =
  | null
  | { mode: "cluster"; motCle: string | null; touche: Set<string> }
  | { mode: "mot-clé"; motCle: string; apercu: boolean; touche: Set<string>; parCluster: Map<string, number>; n: number };

export function foyerDe(m: Lu, choisi: string | null, survole: string | null, fixe: string | null): Foyer {
  const motCle = survole ?? fixe;
  if (choisi && m.clusters.some((c) => c.id === choisi)) {
    const ls = motCle !== null ? m.liens.filter((l) => l.cluster === choisi && l.motCle === motCle) : [];
    return { mode: "cluster", motCle, touche: new Set(ls.map((l) => `${l.cluster}|${l.terme}`)) };
  }
  if (motCle === null) return null;
  const ls = m.liens.filter((l) => l.motCle === motCle);
  const parCluster = new Map<string, number>();
  for (const l of ls) parCluster.set(l.cluster, (parCluster.get(l.cluster) ?? 0) + 1);
  return { mode: "mot-clé", motCle, apercu: survole !== null && survole !== fixe, touche: new Set(ls.map((l) => `${l.cluster}|${l.terme}`)), parCluster, n: ls.length };
}

export type EtatTerme = "efface" | "repos" | "pale" | "fort";

/** Au repos, chaque terme a la couleur claire de son cluster. Un cluster
 *  choisi : ses termes en couleur forte (pâles hors du mot-clé regardé), les
 *  autres s'effacent. Un mot-clé suivi : ses termes en couleur forte de leur
 *  cluster, le reste s'efface. */
export function etatTerme(t: PointTerme, foyer: Foyer, choisi: string | null): EtatTerme {
  if (!foyer) return "repos";
  if (foyer.mode === "cluster") return t.cluster !== choisi ? "efface" : foyer.motCle === null || foyer.touche.has(t.cle) ? "fort" : "pale";
  return foyer.touche.has(t.cle) ? "fort" : "efface";
}

// ── La mini-carte « Performance des clusters » ──────────────────────────────
//
// `miniPerf` de la maquette v15 : impressions en abscisse sur une échelle log
// (de la moitié du plus petit à 110 % du plus grand), clics en ordonnée sur
// une échelle symlog de constante 1 (zéro clic reste lisible, ce que le log
// ne permet pas). Deux lignes de CTR constant, 5 % et 20 %, en pointillés.

export const CTR_REPERES = [0.05, 0.2];
export type MargeMini = { gauche: number; droite: number; haut: number; bas: number };
export const MARGE_MINI: MargeMini = { gauche: 30, droite: 8, haut: 8, bas: 18 };

export type MiniCarte = {
  x: (impressions: number) => number;
  y: (clics: number) => number;
  r: (impressions: number) => number;
  domaineX: [number, number];
  domaineY: [number, number];
  graduationsX: number[];
  graduationsY: number[];
  /** Les lignes de CTR constant, chacune un chemin SVG et le point où l'écrire. */
  lignesCtr: { ctr: number; chemin: string; etiquette: { x: number; y: number } }[];
};

const symlog = (v: number) => Math.sign(v) * Math.log1p(Math.abs(v));

/** Les graduations log : les puissances de 10 du domaine ; s'il y en a moins
 *  de deux, les 1-2-5 de chaque décade. */
export function graduationsLog([a, b]: [number, number]): number[] {
  const candidats: number[] = [];
  for (let e = Math.floor(Math.log10(a)) - 1; e <= Math.ceil(Math.log10(b)) + 1; e++)
    for (const f of [1, 2, 5]) {
      const v = f * 10 ** e;
      if (v >= a && v <= b) candidats.push(v);
    }
  const puissances = candidats.filter((v) => Number.isInteger(Math.log10(v)));
  return puissances.length >= 2 ? puissances : candidats;
}

export function miniCarte(clusters: ClusterLu[], largeur: number, hauteur: number, marge: MargeMini = MARGE_MINI): MiniCarte | null {
  // Un cluster sans impressions ou sans clics rendus n'a pas de place ici.
  const places = clusters.filter((c) => c.impressions !== null && c.impressions > 0 && c.clics !== null);
  if (places.length === 0) return null;
  const impr = places.map((c) => c.impressions as number);
  const maxI = Math.max(...impr);
  const domaineX: [number, number] = [Math.max(1, Math.min(...impr) * 0.5), maxI * 1.1];
  // Aucun clic nulle part : un domaine de 0 à 1, pas une division par zéro.
  const domaineY: [number, number] = [0, Math.max(1, Math.max(...places.map((c) => c.clics as number)) * 1.1)];
  const [x0, x1] = [marge.gauche, largeur - marge.droite - 12];
  const [y0, y1] = [hauteur - marge.bas, marge.haut + 12];
  const lx0 = Math.log(domaineX[0]);
  const lx1 = Math.log(domaineX[1]);
  const x = (v: number) => {
    const t = lx1 === lx0 ? 0.5 : (Math.log(Math.max(v, 1e-9)) - lx0) / (lx1 - lx0);
    return x0 + Math.min(1, Math.max(0, t)) * (x1 - x0);
  };
  const sy1 = symlog(domaineY[1]);
  const y = (v: number) => y0 + (symlog(v) / sy1) * (y1 - y0);
  const r = (v: number) => 2.5 + (12 - 2.5) * Math.sqrt(Math.max(0, v) / maxI);

  const lignesCtr = CTR_REPERES.map((ctr) => {
    const pts = Array.from({ length: 41 }, (_, i) => {
      const im = domaineX[0] * (domaineX[1] / domaineX[0]) ** (i / 40);
      return [x(im), y(Math.min(im * ctr, domaineY[1]))] as const;
    });
    // L'étiquette au bout de la ligne, mais pas collée au titre de la mini-carte.
    const fin = pts.filter((p) => p[1] > marge.haut + 14).at(-1) ?? pts[0];
    return {
      ctr,
      chemin: pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(""),
      etiquette: { x: Math.round(fin[0] - 2), y: Math.round(fin[1] - 3) },
    };
  });

  return {
    x,
    y,
    r,
    domaineX,
    domaineY,
    graduationsX: graduationsLog(domaineX),
    graduationsY: [0, 10, 100, 1000, 10000, 100000].filter((v) => v <= domaineY[1]),
    lignesCtr,
  };
}

/** Une graduation courte : 1 200 → « 1,2 k », comme l'axe de la maquette. */
export function graduation(v: number): string {
  if (v >= 1000) return `${nombre(v / 1000, v % 1000 === 0 ? 0 : 1)} k`;
  return nombre(v);
}
