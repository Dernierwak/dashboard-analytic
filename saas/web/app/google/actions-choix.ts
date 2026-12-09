"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCompteActif } from "@/lib/account";
import { CHEMIN_GOOGLE } from "@/lib/google/liens";
import { CLE_OBJECTIF, CLE_ROLE, estRole, motCleDe, OBJECTIFS, TABLE_OBJECTIFS, TABLE_ROLES, type Objectif, type RoleMotCle } from "@/lib/google/choix";

// ── POSER L'OBJECTIF D'UNE CAMPAGNE, LE RÔLE D'UN MOT-CLÉ ───────────────────
//
// Ticket 15. Chaque geste écrit sur le COMPTE regardé, et c'est la RLS qui
// tranche (`partage_*`, section 33 du SQL : le propriétaire et un membre
// « Peut agir » écrivent, un membre en lecture seule non) — `compte.peutEditer`
// ne fait que répondre vite et juste, il n'autorise rien.
//
// CHAQUE ÉCRITURE EST VÉRIFIÉE. Un refus RLS sur un `update` ou un `delete` ne
// lève aucune erreur — il touche zéro ligne (`CLAUDE.md` §8). L'upsert compte
// ses lignes (`.select`) ; le retrait, qui touche aussi zéro ligne quand il n'y
// avait rien à retirer, relit la ligne pour distinguer les deux cas.
//
// « Sans objectif » et « sans rôle » ne s'écrivent pas : ils sont l'absence de
// ligne (Pulse ne devine jamais, `CONTEXT.md`).

export type ReponseChoix = { ok: true } | { ok: false; message: string };

const LECTURE_SEULE: ReponseChoix = { ok: false, message: "Tu es en lecture seule sur ce compte." };
const RIEN_TOUCHE: ReponseChoix = {
  ok: false,
  message: "Rien enregistré : ce compte ne t'autorise plus à écrire. Recharge la page.",
};
const INVALIDE: ReponseChoix = { ok: false, message: "Choix inconnu — recharge la page." };
const ECHEC: ReponseChoix = { ok: false, message: "Enregistrement impossible — réessaie." };

type Client = ReturnType<typeof createClient>;
type Cle = Record<string, string>;

/** Pose (upsert) ou retire (delete) une ligne, et vérifie que la base l'a
 *  vraiment fait. */
async function ecrire(supabase: Client, table: string, cle: Cle, conflit: string, valeur: Record<string, string> | null): Promise<ReponseChoix> {
  if (valeur) {
    // Le client n'est pas typé par le schéma : sa vérification des colonnes
    // en trop refuse un objet à clés dynamiques. Les colonnes sont celles de
    // la section 33, relues par le harnais du ticket 15.
    const ligne = { ...cle, ...valeur } as never;
    const r = await supabase.from(table).upsert(ligne, { onConflict: conflit }).select("id");
    if (r.error) return r.error.code === "42501" ? LECTURE_SEULE : ECHEC;
    return (r.data ?? []).length === 0 ? RIEN_TOUCHE : { ok: true };
  }
  let retrait = supabase.from(table).delete();
  for (const [k, v] of Object.entries(cle)) retrait = retrait.eq(k, v);
  const r = await retrait.select("id");
  if (r.error) return ECHEC;
  if ((r.data ?? []).length > 0) return { ok: true };
  // Zéro ligne retirée : il n'y avait rien (déjà « sans »), ou la RLS a
  // refusé. Seule la relecture le dit.
  let relue = supabase.from(table).select("id");
  for (const [k, v] of Object.entries(cle)) relue = relue.eq(k, v);
  const l = await relue.limit(1);
  if (l.error) return ECHEC;
  return (l.data ?? []).length === 0 ? { ok: true } : RIEN_TOUCHE;
}

/** `objectif` null = retirer l'objectif (« sans objectif »). */
export async function poserObjectif(campagne: string, objectif: Objectif | null): Promise<ReponseChoix> {
  if (!campagne || (objectif !== null && !OBJECTIFS.includes(objectif))) return INVALIDE;
  const compte = await getCompteActif();
  if (!compte.peutEditer) return LECTURE_SEULE;
  const r = await ecrire(createClient(), TABLE_OBJECTIFS, { user_id: compte.uid, campaign_id: campagne }, CLE_OBJECTIF, objectif ? { objectif } : null);
  if (r.ok) revalidatePath(CHEMIN_GOOGLE);
  return r;
}

/** `motCle` : la clé du module Clusters (`texte [TYPE]`) ; `role` null =
 *  « sans rôle ». */
export async function poserRole(campagne: string, motCle: string, role: RoleMotCle | null): Promise<ReponseChoix> {
  const k = motCleDe(motCle);
  if (!campagne || !k || (role !== null && !estRole(role))) return INVALIDE;
  const compte = await getCompteActif();
  if (!compte.peutEditer) return LECTURE_SEULE;
  const cle = { user_id: compte.uid, campaign_id: campagne, keyword_text: k.texte, keyword_match_type: k.type };
  const r = await ecrire(createClient(), TABLE_ROLES, cle, CLE_ROLE, role ? { role } : null);
  if (r.ok) revalidatePath(CHEMIN_GOOGLE);
  return r;
}
