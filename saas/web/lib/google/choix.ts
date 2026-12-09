// ── L'OBJECTIF DE CAMPAGNE ET LE RÔLE DU MOT-CLÉ ────────────────────────────
//
// Ticket 15 de `.scratch/google-ads/tickets/` ; vocabulaire : « Objectif de
// campagne » et « Rôle du mot-clé » dans `CONTEXT.md`. Deux déclarations de
// l'utilisateur, jamais devinées : Google ne donne ni l'une ni l'autre, et
// Pulse n'en déduit aucune (`CLAUDE.md` §1, §7). Pas de ligne = rien de posé.
//
// Tables `google_campaign_objectives` et `google_keyword_roles` (section 33 du
// SQL). Harnais : `.scratch/google-ads/harnais/15-objectif-et-roles/`, qui
// relit les colonnes et les valeurs permises dans le SQL lui-même.
//
// Sans directive, comme `lecture.ts` (`CLAUDE.md` §8) : lu par le serveur, par
// le navigateur (le Bandeau, le menu de rôle) et par le harnais sous Node seul.

import { ORDRE_VUES, VUES, type Vue } from "./lecture";

// ── L'objectif de campagne ───────────────────────────────────────────────────

/** Les valeurs de l'objectif SONT les clés des vues (CHECK de la section 33) :
 *  l'objectif règle la vue de départ sans table de correspondance. */
export type Objectif = Vue;
export const OBJECTIFS: Objectif[] = ORDRE_VUES;

export const TABLE_OBJECTIFS = "google_campaign_objectives";
export const COLONNES_OBJECTIF = "campaign_id, objectif";
/** La clé unique de la table (`google_campaign_objectives_uq`), pour l'upsert. */
export const CLE_OBJECTIF = "user_id,campaign_id";

export type LigneObjectif = { campaign_id: string; objectif: string };

/** Les objectifs posés, par ID de campagne. Une valeur hors des trois (une
 *  ligne d'avant un CHECK, écrite à la main) ne vaut rien : ignorée, jamais
 *  rabattue sur une vue. */
export function objectifsParCampagne(lignes: LigneObjectif[]): Record<string, Objectif> {
  const out: Record<string, Objectif> = {};
  for (const l of lignes) if ((OBJECTIFS as string[]).includes(l.objectif) && l.campaign_id) out[l.campaign_id] = l.objectif as Objectif;
  return out;
}

const ADJECTIF: Record<Objectif, string> = { notoriete: "notoriété", trafic: "trafic", conversion: "conversion" };

/** Ce que l'écran dit de l'objectif de la campagne choisie, selon la vue
 *  regardée. `null` sans campagne ou sans objectif posé : rien à dire, la vue
 *  est celle de l'URL ou celle par défaut. */
export type PhraseObjectif = { cas: "depart"; phrase: string } | { cas: "rappel"; phrase: string; objectif: Objectif };

export function phraseObjectif(objectif: Objectif | null, vue: Vue): PhraseObjectif | null {
  if (!objectif) return null;
  if (objectif === vue) return { cas: "depart", phrase: `Campagne de ${ADJECTIF[objectif]} (objectif posé par toi) : la vue part de là.` };
  return {
    cas: "rappel",
    objectif,
    phrase: `Campagne de ${ADJECTIF[objectif]} (objectif posé par toi). Tu regardes la vue ${VUES[vue].titre}.`,
  };
}

// ── Le rôle du mot-clé ───────────────────────────────────────────────────────

export type RoleMotCle = "conversion" | "trafic" | "exploration" | "marque" | "test";

/** Les rôles dans l'ordre du menu, avec ce à quoi chacun sert. Le texte est
 *  celui du module d'information de la maquette v15 (ticket 17), qui le lit
 *  d'ici : une seule légende. */
export const ROLES: { cle: RoleMotCle; nom: string; sert: string }[] = [
  { cle: "conversion", nom: "Conversion", sert: "Il doit amener des conversions. On le juge sur la conversion choisie." },
  { cle: "trafic", nom: "Trafic", sert: "Il doit amener des visites, pas forcément des conversions." },
  { cle: "exploration", nom: "Exploration", sert: "Il sert à découvrir de nouveaux clusters : qu'il soit dilué est voulu." },
  { cle: "marque", nom: "Marque", sert: "Il protège le nom de la marque." },
  { cle: "test", nom: "Test", sert: "Il vient d'être ajouté, il reste à évaluer." },
];
export const SANS_ROLE = "sans rôle";

export const TABLE_ROLES = "google_keyword_roles";
export const COLONNES_ROLE = "campaign_id, keyword_text, keyword_match_type, role";
/** La clé unique de la table (`google_keyword_roles_uq`), pour l'upsert. */
export const CLE_ROLE = "user_id,campaign_id,keyword_text,keyword_match_type";

export type LigneRole = { campaign_id: string; keyword_text: string; keyword_match_type: string; role: string };

export const estRole = (x: unknown): x is RoleMotCle => ROLES.some((r) => r.cle === x);
export const nomRole = (r: RoleMotCle | null) => (r ? ROLES.find((x) => x.cle === r)!.nom : SANS_ROLE);

/** Le mot-clé du module Clusters (`cleMotCle` de `clusters.ts` :
 *  `texte [TYPE]`) rendu à ses deux colonnes. `null` pour la ligne « Sans
 *  mot-clé déclencheur » (clé vide) : elle n'a pas de rôle. */
export function motCleDe(cle: string): { texte: string; type: string } | null {
  const m = /^(.+) \[([A-Z_]*)\]$/.exec(cle);
  return m ? { texte: m[1], type: m[2] } : null;
}

/** Les rôles posés sur UNE campagne, par clé de mot-clé du module Clusters.
 *  Le texte se compare tel quel : c'est celui que Google rend au mot-clé, et
 *  « vélo » en EXACT n'est pas « vélo » en BROAD. */
export function rolesDeLaCampagne(lignes: LigneRole[], campagne: string | null): Record<string, RoleMotCle> {
  const out: Record<string, RoleMotCle> = {};
  if (!campagne) return out;
  for (const l of lignes)
    if (l.campaign_id === campagne && l.keyword_text && estRole(l.role)) out[`${l.keyword_text} [${l.keyword_match_type}]`] = l.role;
  return out;
}
