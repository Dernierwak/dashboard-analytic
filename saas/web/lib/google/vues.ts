// ── LES VUES ENREGISTRÉES DE LA PAGE GOOGLE ──────────────────────────────────
//
// David : « une fois qu'on a fait nos filtres, on peut les garder pour que ce
// soit tout le temps la même chose ». Une vue enregistrée = un nom + les
// paramètres d'URL de la page (`liens.ts`), table `vues_enregistrees`.
//
// Sans directive ni accès à la base : lu par le serveur (la redirection vers la
// vue par défaut, les server actions), par le client (les puces) et par le
// harnais `.scratch/google-ads/harnais/vues-enregistrees/`.

import type { Raccourci } from "./lecture";
import { lienGoogle, type Params } from "./liens";

export type ParamsVue = Record<string, string | string[]>;

/** Ce qui ne s'enregistre jamais : le Panneau latéral (`jour`, `annonce`) est
 *  un geste de lecture, pas un filtre — une vue qui rouvrirait chaque fois
 *  l'annonce d'il y a trois mois ne serait pas « la même chose ». `filtres`
 *  est l'échappatoire à la vue par défaut (`SANS_FILTRE`), pas un filtre. */
const HORS_VUE = { jour: null, annonce: null, filtres: null };

/** La clé qui porte une période glissante : le nombre de jours d'un raccourci.
 *  Elle n'existe que dans la vue enregistrée, jamais dans l'URL — la page lit
 *  des dates (`periodeDe`), et un raccourci s'écrit en dates pour qu'un lien
 *  partagé rouvre la période vue (`raccourcisDe`). */
export const CLE_GLISSANT = "glissant";

/** Le raccourci dont la période est exactement `from`→`to`, s'il y en a un. */
function raccourciDe(from: string | undefined, to: string | undefined, raccourcis: Raccourci[]): Raccourci | undefined {
  return raccourcis.find((r) => r.from === from && r.to === to);
}

/** La période par défaut de la page est la semaine mesurée, et le plus court
 *  raccourci (7 jours) finit là où elle finit (`raccourcisDe`) : c'est la
 *  même période, qui ne s'écrit donc pas. */
function estLaPeriodeParDefaut(r: Raccourci, raccourcis: Raccourci[]): boolean {
  return r.jours === Math.min(...raccourcis.map((x) => x.jours));
}

/** Les paramètres que garde une vue. On passe par `lienGoogle` plutôt que de
 *  recopier ses défauts : une vue qui écrirait `vue=notoriete` ne se
 *  reconnaîtrait plus dans l'URL `/google`, qui est la même page.
 *
 *  La période : un raccourci (« 4 dernières semaines ») s'enregistre GLISSANT.
 *  Enregistré en dates, il figerait la vue sur le mois où on l'a créée — le
 *  contraire de « tout le temps la même chose ». Des dates choisies au
 *  calendrier, elles, restent ces dates-là : c'est ce qu'on a choisi. */
export function paramsDeLaVue(params: Params, raccourcis: Raccourci[]): ParamsVue {
  const un = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const r = raccourciDe(un(params.from), un(params.to), raccourcis);
  const periode: Record<string, string | null> = r ? { from: null, to: null, [CLE_GLISSANT]: estLaPeriodeParDefaut(r, raccourcis) ? null : String(r.jours) } : {};
  const lien = lienGoogle(params, { ...HORS_VUE, ...periode });
  const q = new URLSearchParams(lien.split("?")[1] ?? "");
  const vue: ParamsVue = {};
  for (const k of new Set(q.keys())) {
    const v = q.getAll(k);
    vue[k] = v.length > 1 ? v : v[0];
  }
  return vue;
}

/**
 * Le lien qui applique une vue. Il part de RIEN, et c'est la seule exception à
 * « un lien énumère ce qu'il change » (`CLAUDE.md` §8) : une vue n'est pas un
 * réglage de plus, c'est l'état entier de la page. Un filtre posé avant le clic
 * et absent de la vue doit tomber, sinon la vue ne rendrait pas « tout le temps
 * la même chose ».
 *
 * Un glissant redevient les dates de son raccourci AUJOURD'HUI. Un nombre de
 * jours qu'aucun raccourci ne porte plus (liste `RACCOURCIS` changée depuis)
 * retombe sur la semaine mesurée plutôt que d'inventer une période.
 */
export function lienDeLaVue(p: ParamsVue, raccourcis: Raccourci[]): string {
  const { [CLE_GLISSANT]: glissant, ...filtres } = p;
  const r = raccourcis.find((x) => String(x.jours) === glissant);
  return lienGoogle({}, r ? { ...filtres, from: r.from, to: r.to } : filtres);
}

/** Deux jeux de filtres égaux, quel que soit l'ordre des clés ou des cases
 *  cochées : `comparer=a&comparer=b` et `comparer=b&comparer=a` montrent la
 *  même Comparaison. */
function signature(p: ParamsVue): string {
  return JSON.stringify(
    Object.keys(p)
      .sort()
      .map((k) => [k, [p[k]].flat().sort()])
  );
}

/** L'ID de la vue que montre la page, ou `null`. Comparée sur ce que la vue
 *  garde : un jour ouvert dans le panneau ne fait pas sortir de la vue. */
export function vueActive(vues: VueEnregistree[], params: Params, raccourcis: Raccourci[]): string | null {
  const ici = signature(paramsDeLaVue(params, raccourcis));
  return vues.find((v) => signature(v.params) === ici)?.id ?? null;
}

export type VueEnregistree = { id: string; nom: string; params: ParamsVue; parDefaut: boolean };

/** `?filtres=aucun` : la page sans aucun filtre alors qu'une vue par défaut
 *  existe. Sans cette échappatoire, `/google` nu redirigerait toujours, et la
 *  page brute deviendrait inaccessible. */
export const SANS_FILTRE_VALEUR = "aucun";
export const LIEN_SANS_FILTRE = `${lienGoogle({}, {})}?filtres=${SANS_FILTRE_VALEUR}`;

/**
 * Où envoyer qui ouvre `/google`. Seulement quand l'URL ne porte AUCUN
 * paramètre : le moindre paramètre est un choix (un lien partagé, un raccourci,
 * l'échappatoire), et une vue par défaut qui l'écraserait ferait mentir le lien.
 * Une vue par défaut sans filtre mène à `/google` lui-même : pas de boucle.
 */
export function redirectionParDefaut(brutes: Params, vues: VueEnregistree[], raccourcis: Raccourci[]): string | null {
  if (Object.keys(brutes).length > 0) return null;
  const defaut = vues.find((v) => v.parDefaut);
  if (!defaut) return null;
  const lien = lienDeLaVue(defaut.params, raccourcis);
  return lien === lienGoogle({}, {}) ? null : lien;
}

/** Assez pour « Search marque, 4 semaines, conversion », court assez pour
 *  tenir dans une puce. Le même plafond est posé par un CHECK en base. */
export const NOM_MAX = 60;

export function nomDeVue(brut: string): string | null {
  const nom = brut.trim();
  return nom && nom.length <= NOM_MAX ? nom : null;
}
