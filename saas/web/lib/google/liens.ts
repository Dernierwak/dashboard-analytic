// ── LES LIENS DE LA PAGE GOOGLE ──────────────────────────────────────────────
//
// L'état de la page vit dans l'URL (spec, § « L'état de la page vit dans
// l'URL ») : vue, campagne (par ID), période. Un lien ÉNUMÈRE CE QU'IL CHANGE,
// JAMAIS CE QU'IL GARDE (`CLAUDE.md` §8) : il repart de tous les paramètres
// présents, y compris ceux qu'il ne connaît pas, et n'en touche que le patch —
// c'est ce qui laisse les tickets suivants (Comparaison, jour, annonce, Groupes
// de termes) ajouter leurs paramètres sans repasser sur chaque lien.
//
// Sans directive, comme `lecture.ts` (son seul import) : lu par le serveur (les
// cartes de vue sont des liens), par le client (le Bandeau) et par le harnais.

import { VUE_PAR_DEFAUT, type Vue } from "./lecture";
import { PARAMS_NAVIGATEUR } from "./termes";

export const CHEMIN_GOOGLE = "/google";

/** Une valeur qui EST le défaut ne s'écrit pas : `/google` et
 *  `/google?vue=notoriete` sont la même page, la première se partage. */
const DEFAUTS: Record<string, string> = { vue: VUE_PAR_DEFAUT };

/** Changer de vue repart des métriques de la nouvelle vue : la Comparaison
 *  ne prend ses deux métriques que dans la vue (`lib/google/comparaison.ts`). */
export const METRIQUES_DE_LA_VUE = { m1: null, m2: null };

export type Params = Record<string, string | string[] | undefined>;

/** Le patch qui ferme le Panneau latéral, quoi qu'il montre : le jour ouvert
 *  (`jour`) ou l'annonce lue (`annonce`, ticket 08). Un lien qui en ouvre un
 *  l'étend avec ce qu'il ouvre — ouvrir un jour retire l'annonce, rien
 *  d'autre : il ne peut jamais y avoir deux panneaux. */
export const SANS_PANNEAU = { jour: null, annonce: null };

/** Le patch d'un choix de campagne au Bandeau. Il « resserre toute la page »
 *  (spec, récit 9) : la campagne propre aux Groupes de termes (`gc`) tombe pour
 *  que le module suive le Bandeau, et les cases de la Comparaison (`comparer`)
 *  ne désigneraient plus rien — elle repart du pré-cochage.
 *
 *  `objectif` : l'Objectif de campagne posé par l'utilisateur (ticket 15). Il
 *  règle la vue de DÉPART, au choix de la campagne et à ce moment seulement :
 *  la vue s'écrit dans l'URL, et en changer ensuite ne touche plus l'objectif.
 *  Sans objectif, le patch ne nomme pas la vue — elle reste celle de l'URL. */
export function choixCampagne(cle: string | null, objectif: Vue | null = null) {
  const patch: Record<string, string | null> = { campagne: cle, comparer: null, gc: null };
  if (cle && objectif) Object.assign(patch, { vue: objectif, ...METRIQUES_DE_LA_VUE });
  return patch;
}

/** Les paramètres d'un rendu serveur, SANS le jour ouvert. Le navigateur ouvre
 *  et ferme le jour sans relire la page (`lib/meta/sur-place.ts`) : le `jour`
 *  que le serveur a vu est donc périmé, et un lien construit dessus rouvrirait
 *  un jour déjà refermé (même piège que Meta, `sansJournal`). Seule l'URL du
 *  navigateur dit quel jour est ouvert. */
export function sansJour(params: Params): Params {
  const { jour: _jour, ...reste } = params;
  return reste;
}

/** Les paramètres d'un rendu serveur sans RIEN de ce que le navigateur tient
 *  seul : le jour ouvert, la grappe choisie des Groupes de termes (`gg`) et,
 *  dans le module Clusters, le mot-clé ouvert et le cluster déplié (`gk`,
 *  `gl`, `PARAMS_NAVIGATEUR` de `lib/google/termes.ts`), changés sans relire la page — même
 *  piège que `sansJour`. Ce que la page donne à ses liens. */
export function sansEtatNavigateur(params: Params): Params {
  const reste = sansJour(params);
  return Object.fromEntries(Object.entries(reste).filter(([k]) => !PARAMS_NAVIGATEUR.includes(k)));
}

/** `null` dans le patch retire le paramètre ; une liste l'écrit répété. */
export function lienGoogle(params: Params, patch: Record<string, string | string[] | null>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (k in patch) continue;
    // Un paramètre répété survit au lien : `String(["a","b"])` l'aplatirait.
    for (const x of Array.isArray(v) ? v : [v]) if (x) q.append(k, x);
  }
  for (const [k, v] of Object.entries(patch)) for (const x of Array.isArray(v) ? v : [v]) if (x) q.append(k, x);
  for (const [k, d] of Object.entries(DEFAUTS)) if (q.get(k) === d) q.delete(k);
  const s = q.toString();
  return s ? `${CHEMIN_GOOGLE}?${s}` : CHEMIN_GOOGLE;
}
