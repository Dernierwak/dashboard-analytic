// ── LA PORTÉE ET LA FRÉQUENCE : UN CHIFFRE PAR PÉRIODE ENTIÈRE ──────────────
//
// `.scratch/meta-ads/tickets/23-…` ; `BACKLOG.md`, « La portée et la fréquence
// du dashboard Meta ». Harnais : `.scratch/meta-ads/harnais/23-la-portee/`.
//
// La portée compte des personnes uniques, dédupliquées par Meta sur la période
// demandée. Elle ne se reconstitue donc pas depuis les lignes par jour, et la
// page ne peut pas la demander à Meta (le client ne déclenche rien, `CLAUDE.md`
// §9) : la récolte lit d'avance les périodes fixes du Bandeau
// (`saas/data/fetch_data/sources/meta/ads/fetchers/reach.py`), et ce module
// retrouve la ligne qui porte EXACTEMENT les deux dates affichées.
//
// Sans directive ni import hors de `./lecture` : le harnais tourne sous Node.
//
// Les règles tenues, chacune testée :
//   · une période sans ligne n'a pas de portée, et dit pourquoi — jamais une
//     somme de jours, jamais un zéro (`CLAUDE.md` §7) ;
//   · la sélection se lit à SON niveau (compte, campagne, groupe d'annonces) :
//     la portée de deux campagnes ne s'additionne pas ;
//   · la fréquence est celle de Meta, pas un quotient refait ici.
import { ecart, PREFIXE_SANS_ID, RACCOURCIS, type Commandes, type Periode } from "./lecture";

export type NiveauPortee = "account" | "campaign" | "adset";

/** Une ligne de `meta_reach_periods` (section 28 du `000`). */
export type LignePortee = {
  niveau: NiveauPortee;
  /** L'ID Meta de la campagne ou du groupe ; `""` au niveau compte. */
  objet: string;
  debut: string;
  fin: string;
  portee: number | null;
  frequence: number | null;
  impressions: number | null;
};

export type Portee =
  | {
      lue: true;
      portee: number;
      /** `null` : Meta a rendu la portée sans la fréquence. */
      frequence: number | null;
      impressions: number | null;
      /** Contre la période d'avant, quand elle a été lue elle aussi. */
      ecartPortee: number | null;
      ecartFrequence: number | null;
    }
  | { lue: false; raison: string };

/** Ce que le Bandeau filtre → le niveau et l'objet à lire. `null` : la
 *  sélection n'a pas d'ID Meta (ligne d'avant le rejeu), rien à demander. */
export function cibleDe(c: Pick<Commandes, "campagne" | "groupe">): { niveau: NiveauPortee; objet: string } | null {
  // Le groupe d'abord : le choisir choisit aussi sa campagne, et c'est lui le
  // plus étroit des deux.
  const cle = c.groupe || c.campagne;
  if (!cle) return { niveau: "account", objet: "" };
  if (cle.startsWith(PREFIXE_SANS_ID)) return null;
  return { niveau: c.groupe ? "adset" : "campaign", objet: cle };
}

const DUREES = RACCOURCIS.map((r) => r.nom.toLowerCase()).join(", ");

export const RAISON_NON_LUE =
  "La portée n'a pas encore été lue sur ce compte. Elle arrive au prochain passage de la récolte.";
export const RAISON_SANS_ID =
  "Cette sélection n'a pas d'identifiant Meta : sa portée ne peut pas être demandée à Meta.";
export const RAISON_PERIODE =
  "Meta compte des personnes uniques sur une période entière : la portée ne s'additionne pas d'un jour à l'autre. " +
  `Pulse la lit pour les périodes du Bandeau (${DUREES}), au passage de la récolte. Cette période-ci n'en fait pas partie.`;
export const RAISON_SANS_DIFFUSION =
  "Meta ne rend aucune portée pour cette sélection sur la période : elle n'a pas diffusé.";
export const RAISON_NON_RENDUE = "Meta n'a pas rendu la portée de cette période.";

/**
 * La portée et la fréquence de la sélection sur la période affichée.
 *
 * `lignes` à `null` : la table n'a pas pu être lue (section 28 pas jouée, ou
 * lecture ratée) — une raison, pas un module vide.
 */
export function porteeDe(
  lignes: LignePortee[] | null,
  p: Pick<Periode, "debut" | "fin" | "avantDebut" | "avantFin">,
  c: Pick<Commandes, "campagne" | "groupe">
): Portee {
  if (lignes === null) return { lue: false, raison: RAISON_NON_LUE };
  const cible = cibleDe(c);
  if (!cible) return { lue: false, raison: RAISON_SANS_ID };
  const sur = (debut: string, fin: string) => lignes.filter((l) => l.debut === debut && l.fin === fin);
  const courantes = sur(p.debut, p.fin);
  // Aucune ligne à aucun niveau : cette période n'a jamais été demandée à
  // Meta. Des lignes, mais pas la sienne : Meta n'écrit pas de ligne à zéro.
  if (courantes.length === 0) return { lue: false, raison: RAISON_PERIODE };
  const de = (ls: LignePortee[]) => ls.find((l) => l.niveau === cible.niveau && l.objet === cible.objet) ?? null;
  const ligne = de(courantes);
  if (!ligne) return { lue: false, raison: RAISON_SANS_DIFFUSION };
  if (ligne.portee === null) return { lue: false, raison: RAISON_NON_RENDUE };
  const avant = de(sur(p.avantDebut, p.avantFin));
  return {
    lue: true,
    portee: ligne.portee,
    frequence: ligne.frequence,
    impressions: ligne.impressions,
    ecartPortee: ecart(ligne.portee, avant?.portee ?? null),
    ecartFrequence: ecart(ligne.frequence, avant?.frequence ?? null),
  };
}

/** Les ronds de la fréquence : `pleins` entiers, puis la part du suivant
 *  (0 à 1). Au-delà de `MAX_RONDS`, la rangée s'arrête et le dit. */
export const MAX_RONDS = 8;
export function rondsDe(frequence: number): { pleins: number; part: number; deborde: boolean } {
  const f = Math.max(0, frequence);
  if (f >= MAX_RONDS) return { pleins: MAX_RONDS, part: 0, deborde: f > MAX_RONDS };
  const pleins = Math.floor(f);
  // Sous un dixième de rond, le reste ne se verrait pas : on ne dessine pas
  // un rond vide de plus pour 3,04.
  const part = Math.round((f - pleins) * 10) / 10;
  return { pleins, part, deborde: false };
}
