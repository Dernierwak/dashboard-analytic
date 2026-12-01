// ── LE TABLEAU DÉTAILLÉ GOOGLE, ET SON EXPORT ───────────────────────────────
//
// Spec `.scratch/google-ads/spec.md`, § « Tableau détaillé » ; user stories 48
// à 57 ; décision : ticket 09 de la carte. Harnais :
// `.scratch/google-ads/harnais/04-le-tableau-detaille/`.
//
// Écrit en partant de `lib/meta/tableau.ts`, mais son propre code (ADR 0011).
// Ce qui change chez Google :
//   · une ligne Total en tête, et un repère de type sur chaque campagne ;
//   · c'est le TYPE de la campagne qui décide jusqu'où elle se déplie ;
//   · trois sources : la campagne et le Total se lisent dans
//     `google_ads_insights` (toutes les campagnes, PMax compris — les mêmes
//     chiffres que les cartes au-dessus) ; groupes et annonces dans
//     `google_ads_ad_insights`, que Google ne remplit que pour les annonces qui
//     ont eu des impressions et jamais pour PMax ; les Groupes d'éléments PMax
//     dans `google_ads_asset_group_insights` (ticket 05), sans rien en dessous.
//
// Sans directive, comme `lecture.ts` : le serveur construit l'arbre, le client
// le déplie et en tire le CSV (`CLAUDE.md` §8). L'import de `./lecture` est
// sans extension pour Next ; le harnais le résout par son propre crochet.
//
// Les règles que ce module tient, chacune testée :
//   · chaque ligne recalcule ses ratios sur SES totaux, jamais la moyenne de
//     ses enfants ;
//   · un « — » porte toujours sa raison, jamais 0 ni une cellule vide ;
//   · campagne, groupe et annonce sont leur ID Google, sous leur nom le plus
//     récent ; une ligne d'annonce sans ID n'est rattachée à rien par son nom ;
//   · le CSV écrit ce que l'écran écrit, « — » compris, avec le type de
//     campagne (le vrai type Google sous « Autres types »).
import {
  appliquer,
  campagnesDe,
  cleCampagne,
  DEVISE,
  ecart,
  jourCompte,
  lectureValeur,
  METRIQUES,
  periodeDe,
  TIRET,
  totaux,
  valeurDe,
  verdictDe,
  vueDe,
  VUES,
  type CleMetrique,
  type Commandes,
  type Contexte,
  type LigneGoogle,
  type Totaux,
  type TypeCampagne,
  type Vue,
} from "./lecture";
import type { ConversionsParAction, Repartition, Verdict } from "./valeur";

/** Une ligne de `google_ads_ad_insights` : une annonce, un jour. Les champs de
 *  campagne sont ceux de `LigneGoogle` ; `typeCampagne` n'y est pas récolté
 *  (`null`) — le type se lit sur la campagne. */
export type LigneAnnonceGoogle = LigneGoogle & {
  groupeId: string | null;
  groupeNom: string;
  annonceId: string | null;
  annonceNom: string;
};

/** Une ligne de `google_ads_asset_group_insights` : un Groupe d'éléments PMax,
 *  un jour. Les compteurs sont nullables en base (ticket 05) : `null` = Google
 *  ne l'a pas rendu, ce qui n'est jamais compté pour zéro. */
export type LigneGroupeElementsGoogle = {
  date: string;
  campagneId: string | null;
  groupeId: string | null;
  groupeNom: string;
  cout: number | null;
  impressions: number | null;
  clics: number | null;
  conversions: number | null;
  valeurConversion: number | null;
};

export type NiveauTableau = "total" | "campagne" | "groupe" | "groupe_elements" | "annonce";

export type LigneTableau = {
  /** Unique dans tout l'arbre : la clé de dépliage. */
  cle: string;
  niveau: NiveauTableau;
  nom: string;
  /** L'ID Google ; `null` pour le Total et une campagne sans ID. */
  id: string | null;
  /** La pastille de la campagne — la même que dans le Bandeau. */
  couleur: string | null;
  /** Le type de la campagne, porté aussi par ses groupes et annonces (export). */
  type: TypeCampagne | null;
  /** Une valeur par métrique de la vue, dans l'ordre de `Tableau.metriques`. */
  valeurs: (number | null)[];
  /** Pourquoi la valeur de même rang s'écrit « — » ; `null` quand elle existe. */
  raisons: (string | null)[];
  /** La « ⓘ » de la valeur de même rang : ce que vaut le nombre (ticket 03 —
   *  une partie de la valeur n'est qu'un comptage) ; `null` sinon. */
  avertissements: (string | null)[];
  /** L'écart du chiffre principal contre la période d'avant. */
  ecart: number | null;
  /** Le coût de la période, quelle que soit la vue : le module range ses
   *  campagnes par coût (retour de David, 2026-12-01). `null` sans ligne. */
  cout: number | null;
  /** Pourquoi une campagne ne se déplie pas, quand c'est son type qui le veut. */
  sansDetail: string | null;
  enfants: LigneTableau[];
};

export type Tableau = {
  vue: Vue;
  metriques: CleMetrique[];
  debut: string;
  fin: string;
  /** Le nom de la campagne choisie, `null` = toutes. */
  campagne: string | null;
  /** `null` = aucune campagne n'a tourné sur la période. */
  total: LigneTableau | null;
  lignes: LigneTableau[];
};

// ── La profondeur, par type ──────────────────────────────────────────────────

/** Décision 09 de la carte : Search, Display, Vidéo, Demand Gen et Autres
 *  types descendent jusqu'où `ad_group_ad` a des lignes. PMax n'a ni groupe
 *  d'annonces ni annonce (Google n'en rend aucune, issue 01) : il se déplie en
 *  Groupes d'éléments, et pas plus bas. Sans groupe à montrer, la campagne
 *  dit pourquoi. */
const PMAX_NON_LUS = "Les groupes d'éléments de cette campagne Performance Max n'ont pas pu être lus.";
const PMAX_AUCUN = "Pulse n'a lu aucun groupe d'éléments de cette campagne Performance Max sur la période.";
const PMAX_INCOMPLET = "Google n'a pas rendu tous les chiffres des groupes d'éléments de cette campagne : Pulse ne les montre pas plutôt que de compter un manque pour zéro.";

const estPmax = (type: TypeCampagne | null) => type?.libelle === "PMax";

/** Une ligne de Groupe d'éléments dont tous les compteurs ont été rendus,
 *  dans la forme des autres lignes. `null` si l'un manque. La Comparaison
 *  (`./comparaison`) la lit aussi : la même règle aux deux endroits. */
export function ligneComplete(l: LigneGroupeElementsGoogle): LigneGoogle | null {
  if (l.cout === null || l.impressions === null || l.clics === null || l.conversions === null) return null;
  return {
    date: l.date,
    campagneId: l.campagneId,
    campagneNom: "",
    typeCampagne: null,
    cout: l.cout,
    impressions: l.impressions,
    clics: l.clics,
    conversions: l.conversions,
    valeurConversion: l.valeurConversion,
  };
}

// ── Les raisons d'un « — » ───────────────────────────────────────────────────

/** Un ratio sans diviseur. Une métrique ajoutée à `METRIQUES` sans raison
 *  ici retombe sur la phrase générale : jamais une cellule muette. */
const RAISON_DIVISEUR: Partial<Record<CleMetrique, string>> = {
  cpm: "Aucune impression sur la période : le CPM ne se calcule pas.",
  ctr: "Aucune impression sur la période : le CTR ne se calcule pas.",
  cpc: "Aucun clic sur la période : le CPC ne se calcule pas.",
  cout_conversion: "Aucune conversion sur la période : le coût par conversion ne se calcule pas.",
  taux_conversion: "Aucun clic sur la période : le taux de conversion ne se calcule pas.",
};
const RAISON_GENERALE = "Ce ratio n'a pas de diviseur sur la période : il ne se calcule pas.";
const RIEN_MESURE = "Rien de mesuré sur la période.";
/** `google_ads_ad_insights` ne récolte pas la valeur de conversion : Google la
 *  donne par campagne, pas par annonce dans cette récolte. */
const RAISON_VALEUR_ANNONCE = "La valeur de conversion n'est lue qu'au niveau campagne : Pulse ne la récolte pas par groupe d'annonces ni par annonce.";
const METRIQUES_VALEUR: CleMetrique[] = ["valeur_conversion", "roas"];

function raisonDe(m: CleMetrique, t: Totaux | null, v: number | null): string | null {
  if (v !== null) return null;
  if (t === null) return RIEN_MESURE;
  return RAISON_DIVISEUR[m] ?? RAISON_GENERALE;
}

// ── L'arbre ──────────────────────────────────────────────────────────────────

type Noeud = {
  cle: string;
  id: string | null;
  nom: string;
  dateNom: string;
  courant: LigneGoogle[];
  avant: LigneGoogle[];
  enfants: Map<string, Noeud>;
  parent?: Noeud;
};

function noeudSous(parent: Map<string, Noeud>, cle: string, id: string | null, nom: string, date: string): Noeud {
  let n = parent.get(cle);
  if (!n) {
    n = { cle, id, nom, dateNom: date, courant: [], avant: [], enfants: new Map() };
    parent.set(cle, n);
  }
  // Le nom porté par la ligne la plus récente : un élément renommé reste une
  // seule ligne, sous son nom d'aujourd'hui (user story 57).
  if (date > n.dateNom) {
    n.nom = nom;
    n.dateNom = date;
  }
  return n;
}

/** `repartition` : la règle « sans valeur » (`./valeur`), recalculée sur
 *  chaque campagne et sur le Total — une campagne à vraie valeur n'est pas
 *  effacée par le reste du compte (spec, user story 24). */
export function tableauDe(
  lignesCampagnes: LigneGoogle[],
  lignesAnnonces: LigneAnnonceGoogle[],
  c: Commandes,
  ctx: Contexte,
  repartition?: Repartition,
  /** `null` = la table n'a pas pu être lue (section 3quinquies pas jouée…). */
  groupesElements: LigneGroupeElementsGoogle[] | null = null
): Tableau {
  const vue = vueDe(c.vue);
  const metriques = VUES[vue].metriques;
  const p = periodeDe(c, ctx);
  // Le même tri que `contenuPage` : le jour en cours n'entre dans rien.
  const dans = (l: { date: string }, de: string, a: string) => jourCompte(l.date, { debut: de, fin: a }, ctx.aujourdhui);
  const quand = (l: { date: string }): "courant" | "avant" | null =>
    dans(l, p.debut, p.fin) ? "courant" : dans(l, p.avantDebut, p.avantFin) ? "avant" : null;
  const choisie = (l: LigneGoogle) => !c.campagne || cleCampagne(l) === c.campagne;

  const lues = lignesCampagnes.filter((l) => quand(l) !== null);
  const campagnes = campagnesDe(lues, p);
  const infos = new Map(campagnes.map((x) => [x.cle, x]));

  const racine = new Map<string, Noeud>();
  const total: Noeud = { cle: "total", id: null, nom: "Total", dateNom: "", courant: [], avant: [], enfants: new Map() };
  for (const l of lues) {
    if (!choisie(l)) continue;
    const periode = quand(l)!;
    noeudSous(racine, cleCampagne(l), l.campagneId, l.campagneNom, l.date)[periode].push(l);
    total[periode].push(l);
  }

  for (const l of lignesAnnonces) {
    const periode = quand(l);
    // Sans les trois ID, l'annonce ne se rattache à rien : le nom n'est
    // jamais une identité (spec, § « L'identité par ID »).
    if (!periode || !l.campagneId || !l.groupeId || !l.annonceId || !choisie(l)) continue;
    const camp = racine.get(l.campagneId);
    // Une campagne absente du niveau campagne n'a pas de ligne où se déplier ;
    // le Total, lu au niveau campagne, ne dépend pas de ces lignes-ci.
    if (!camp || estPmax(infos.get(camp.cle)?.type ?? null)) continue;
    const groupe = noeudSous(camp.enfants, `${camp.cle}›${l.groupeId}`, l.groupeId, l.groupeNom, l.date);
    const ann = noeudSous(groupe.enfants, `${groupe.cle}›${l.annonceId}`, l.annonceId, l.annonceNom, l.date);
    groupe[periode].push(l);
    ann[periode].push(l);
  }

  // Les Groupes d'éléments, rattachés à leur campagne par l'ID (spec, §
  // « L'identité par ID »). Une campagne dont un groupe a un compteur manquant
  // ne montre aucun groupe : une somme qui en compterait le manque pour zéro
  // serait un chiffre fabriqué (`CLAUDE.md` §7).
  const incompletes = new Set<string>();
  const groupesElementsDe = new Map<string, Noeud>();
  for (const l of groupesElements ?? []) {
    const periode = quand(l);
    if (!periode || !l.campagneId || !l.groupeId || (c.campagne && l.campagneId !== c.campagne)) continue;
    const camp = racine.get(l.campagneId);
    if (!camp) continue;
    const complete = ligneComplete(l);
    if (!complete) {
      incompletes.add(camp.cle);
      continue;
    }
    const g = noeudSous(camp.enfants, `${camp.cle}›ge›${l.groupeId}`, l.groupeId, l.groupeNom, l.date);
    g.parent = camp;
    groupesElementsDe.set(g.cle, g);
    g[periode].push(complete);
  }

  const principale = metriques[0];
  const sens = METRIQUES[principale].hausseBonne === false ? 1 : -1;

  // La répartition par action des mêmes jours, et de la campagne du nœud (le
  // Total : de la campagne choisie, ou de toutes).
  const repartie = (campagne: string | null, de: string, a: string) => (r: ConversionsParAction) =>
    jourCompte(r.date, { debut: de, fin: a }, ctx.aujourdhui) && (campagne === null ? !c.campagne || r.campagneId === c.campagne : r.campagneId === campagne);
  const verdictsDe = (n: Noeud, niveau: NiveauTableau): [Verdict, Verdict] => {
    // Groupes et annonces n'ont pas de valeur lue : rien à décider, leur
    // « — » a sa propre raison.
    if (niveau === "groupe" || niveau === "annonce") return [{ affichee: true, avertissement: null }, { affichee: true, avertissement: null }];
    // Un Groupe d'éléments porte sa valeur, mais la répartition par action
    // n'est lue que par campagne : il prend la règle de SA campagne. Ses
    // conversions sont une part de celles de la campagne, donc des mêmes
    // actions — si toutes sont « sans valeur », les siennes aussi.
    if (niveau === "groupe_elements") return verdictsDe(n.parent!, "campagne");
    const campagne = niveau === "total" ? null : n.id;
    return [
      verdictDe(n.courant, repartition, repartie(campagne, p.debut, p.fin)),
      verdictDe(n.avant, repartition, repartie(campagne, p.avantDebut, p.avantFin)),
    ];
  };

  const versLigne = (n: Noeud, niveau: NiveauTableau, type: TypeCampagne | null, enfants: LigneTableau[]): LigneTableau => {
    const [verdict, verdictAvant] = verdictsDe(n, niveau);
    const t = appliquer(totaux(n.courant), verdict);
    const valeurs = metriques.map((m) => valeurDe(m, t));
    // Un Groupe d'éléments a sa valeur récoltée ; groupe d'annonces et annonce non.
    const detailParAnnonce = niveau === "groupe" || niveau === "annonce";
    const lus = metriques.map((m) =>
      detailParAnnonce && METRIQUES_VALEUR.includes(m) && t !== null
        ? { raison: RAISON_VALEUR_ANNONCE, avertissement: null }
        : lectureValeur(m, t, verdict)
    );
    return {
      cle: n.cle,
      niveau,
      nom: n.nom,
      id: n.id,
      couleur: niveau === "campagne" ? infos.get(n.cle)?.couleur ?? null : null,
      type,
      valeurs,
      raisons: metriques.map((m, i) => (valeurs[i] === null ? lus[i].raison ?? raisonDe(m, t, valeurs[i]) : null)),
      avertissements: lus.map((x, i) => (valeurs[i] === null ? null : x.avertissement)),
      ecart: ecart(valeurs[0], valeurDe(principale, appliquer(totaux(n.avant), verdictAvant))),
      cout: t ? t.cout : null,
      sansDetail: niveau === "campagne" ? sansDetailDe(n, type, enfants) : null,
      enfants,
    };
  };
  const sansDetailDe = (camp: Noeud, type: TypeCampagne | null, enfants: LigneTableau[]): string | null => {
    if (!estPmax(type) || enfants.length > 0) return null;
    if (incompletes.has(camp.cle)) return PMAX_INCOMPLET;
    return groupesElements === null ? PMAX_NON_LUS : PMAX_AUCUN;
  };
  // Classé par le chiffre principal (un coût croissant), « — » en bas.
  const classer = (a: LigneTableau, b: LigneTableau) => {
    const [va, vb] = [a.valeurs[0], b.valeurs[0]];
    if (va === null || vb === null) return va === vb ? a.nom.localeCompare(b.nom, "fr") : va === null ? 1 : -1;
    return sens * (va - vb) || a.nom.localeCompare(b.nom, "fr");
  };
  // Seul ce qui a tourné sur la période est une ligne : un élément vu
  // seulement la période d'avant n'aurait que des « — ».
  const actifs = (m: Map<string, Noeud>) => [...m.values()].filter((n) => n.courant.length > 0);
  const lignes = actifs(racine)
    .map((camp) => {
      const type = infos.get(camp.cle)?.type ?? null;
      const groupes = incompletes.has(camp.cle)
        ? []
        : actifs(camp.enfants)
            .map((g) =>
              groupesElementsDe.has(g.cle)
                ? versLigne(g, "groupe_elements", type, [])
                : versLigne(g, "groupe", type, actifs(g.enfants).map((a) => versLigne(a, "annonce", type, [])).sort(classer))
            )
            .sort(classer);
      return versLigne(camp, "campagne", type, groupes);
    })
    .sort(classer);

  return {
    vue,
    metriques,
    debut: p.debut,
    fin: p.fin,
    campagne: c.campagne ? infos.get(c.campagne)?.nom ?? c.campagne : null,
    total: total.courant.length > 0 ? versLigne(total, "total", typeCommun(lignes), []) : null,
    lignes,
  };
}

// ── Les campagnes rangées par type ───────────────────────────────────────────
//
// Retour de David (2026-12-01) : « pas mettre toutes les campagnes comme tu les
// as mises là, ça n'a pas de sens ». Le module les range par type (Search,
// PMax…), le type le plus coûteux en tête, et dans chaque type de la campagne
// la plus coûteuse à la moins coûteuse — quelle que soit la vue, pour qu'une
// campagne ne change pas de place quand on change de vue. Harnais :
// `.scratch/google-ads/harnais/11-la-mise-en-page/`.

/** Une campagne au type jamais lu n'est rangée sous aucun type : elle n'est
 *  pas devinée (`Campagne.type`, `./lecture`). */
export const TYPE_NON_LU = "Type non lu";

export type SectionType = {
  libelle: string;
  type: TypeCampagne | null;
  /** La somme des coûts de ses campagnes ; `null` dès qu'un coût manque. */
  cout: number | null;
  campagnes: LigneTableau[];
};

/** `null` passe derrière tout : on ne range pas ce qu'on n'a pas mesuré. */
const parCout = (a: { cout: number | null; nom?: string; libelle?: string }, b: typeof a) =>
  (b.cout ?? -1) - (a.cout ?? -1) || (a.nom ?? a.libelle ?? "").localeCompare(b.nom ?? b.libelle ?? "", "fr");

export function sectionsParType(t: Tableau): SectionType[] {
  const parType = new Map<string, SectionType>();
  for (const l of t.lignes) {
    const libelle = l.type?.libelle ?? TYPE_NON_LU;
    let s = parType.get(libelle);
    if (!s) parType.set(libelle, (s = { libelle, type: l.type, cout: 0, campagnes: [] }));
    s.campagnes.push(l);
    s.cout = s.cout === null || l.cout === null ? null : s.cout + l.cout;
  }
  const sections = [...parType.values()];
  for (const s of sections) s.campagnes.sort(parCout);
  return sections.sort(parCout);
}

/** Le type du Total : celui de toutes ses campagnes s'il n'y en a qu'un. */
function typeCommun(lignes: LigneTableau[]): TypeCampagne | null {
  const premier = lignes[0]?.type ?? null;
  return premier && lignes.every((l) => l.type?.brut === premier.brut) ? premier : null;
}

// ── L'export CSV ─────────────────────────────────────────────────────────────
//
// Pour un tableur réglé en français (Excel, Numbers, LibreOffice) : point-
// virgule entre les colonnes, virgule décimale, aucun séparateur de milliers
// et l'unité dans l'en-tête — sans quoi « 1 234,50 CHF » arrive en texte et ne
// se somme pas. Les décimales sont celles de l'écran. Un « — » reste « — ».

const SEP = ";";
/** Le nom de chaque niveau, une fois : l'export et la Comparaison le lisent ici. */
export const NOM_NIVEAU: Record<NiveauTableau, string> = {
  total: "Total",
  campagne: "Campagne",
  groupe: "Groupe d'annonces",
  groupe_elements: "Groupe d'éléments",
  annonce: "Annonce",
};
/** La colonne de nom de chaque niveau : un Groupe d'éléments a la sienne, pour
 *  qu'un tableur ne le range jamais parmi les groupes d'annonces. */
const COLONNE_NOM: Record<Exclude<NiveauTableau, "total">, number> = { campagne: 0, groupe: 1, groupe_elements: 2, annonce: 3 };
type Format = (typeof METRIQUES)[CleMetrique]["format"];
// « decimal » : les conversions fractionnaires de Google (data-driven), deux
// décimales comme à l'écran.
// « ratio » : le ROAS, valeur ÷ coût, sans unité comme chez Google.
const DECIMALES: Record<Format, number> = { entier: 0, decimal: 2, argent: 2, pourcent: 2, ratio: 2 };
const UNITE: Record<Format, string> = { entier: "", decimal: "", argent: ` (${DEVISE})`, pourcent: " (%)", ratio: "" };

/** Le libellé de l'écran, ou le vrai type Google sous « Autres types »
 *  (spec, § « Le Type de campagne »). */
export function typeExporte(type: TypeCampagne | null): string | null {
  if (!type) return null;
  return type.libelle === "Autres types" ? type.brut : type.libelle;
}
const TOUS_LES_TYPES = "Tous les types";

function nombreTableur(v: number | null, decimales: number): string {
  return v === null ? TIRET : v.toFixed(decimales).replace(".", ",");
}

/** Échappe une cellule pour le CSV : guillemets autour de ce qui contient le
 *  séparateur, un guillemet ou un saut de ligne. */
function cellule(x: string): string {
  return /[";\r\n]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x;
}

/** Un nom vient du compte Google du client : commençant par `=`, `+`, `-` ou
 *  `@`, le tableur l'exécuterait comme une formule (injection CSV, OWASP).
 *  L'apostrophe le garde en texte. Les NOMS seulement : un écart « -12,5 »
 *  protégé ainsi arriverait en texte et ne se trierait plus. */
function texte(x: string): string {
  return /^[=+\-@\t\r]/.test(x) ? `'${x}` : x;
}

/** Le Total, puis toutes les lignes, dépliées ou non : le tableur filtre par
 *  la colonne « Niveau », et une somme sur un seul niveau ne compte rien deux fois. */
export function csvDuTableau(t: Tableau): string {
  const principale = METRIQUES[t.metriques[0]];
  const entete = [
    "Niveau",
    "Type de campagne",
    "Campagne",
    "Groupe d'annonces",
    "Groupe d'éléments",
    "Annonce",
    "ID Google",
    ...t.metriques.map((m) => `${METRIQUES[m].nom}${UNITE[METRIQUES[m].format]}`),
    `${principale.nom}, écart contre la période d'avant (%)`,
  ];
  const ligneCsv = (l: LigneTableau, noms: string[], type: string) => [
    NOM_NIVEAU[l.niveau],
    type,
    ...[0, 1, 2, 3].map((i) => texte(noms[i] ?? "")),
    l.id ?? TIRET,
    ...t.metriques.map((m, i) => nombreTableur(l.valeurs[i], DECIMALES[METRIQUES[m].format])),
    nombreTableur(l.ecart, 1),
  ];
  const lignes: string[][] = [];
  if (t.total) lignes.push(ligneCsv(t.total, [], typeExporte(t.total.type) ?? TOUS_LES_TYPES));
  const parcourir = (l: LigneTableau, chemin: string[]) => {
    const noms = [...chemin];
    if (l.niveau !== "total") noms[COLONNE_NOM[l.niveau]] = l.nom;
    lignes.push(ligneCsv(l, noms, typeExporte(l.type) ?? TIRET));
    for (const e of l.enfants) parcourir(e, noms);
  };
  for (const l of t.lignes) parcourir(l, []);
  return [entete, ...lignes].map((r) => r.map(cellule).join(SEP)).join("\r\n") + "\r\n";
}

/** « pulse-google-trafic-2026-09-28-2026-10-04.csv » : la vue et la période
 *  voyagent avec le fichier, puisqu'elles ne sont pas dans ses colonnes. */
export function nomDuFichier(t: Tableau): string {
  const campagne = t.campagne
    ? `-${t.campagne.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase().slice(0, 40)}`
    : "";
  return `pulse-google-${t.vue}${campagne}-${t.debut}-${t.fin}.csv`;
}
