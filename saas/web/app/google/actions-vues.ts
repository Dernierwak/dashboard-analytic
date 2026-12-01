"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCompteActif } from "@/lib/account";
import { CHEMIN_GOOGLE, type Params } from "@/lib/google/liens";
import { nomDeVue, NOM_MAX, paramsDeLaVue } from "@/lib/google/vues";
import { PAGE_GOOGLE, raccourcisDuJour } from "@/lib/google/vues-donnees";

// ── LES GESTES DES VUES ENREGISTRÉES ─────────────────────────────────────────
//
// Chaque geste écrit sur le COMPTE regardé, et c'est la RLS qui tranche
// (`partage_*`, section 3nonies du SQL) : `compte.peutEditer` ne fait que
// répondre vite et juste, il n'autorise rien.
//
// CHAQUE ÉCRITURE COMPTE SES LIGNES (`.select("id")`). Un refus RLS sur un
// `update` ou un `delete` ne lève aucune erreur — il touche zéro ligne
// (`CLAUDE.md` §8) : sans ce compte, un invité passé en lecture depuis
// l'ouverture de la page lirait « enregistré » pour une vue que la base n'a
// jamais acceptée.

export type ReponseVue = { ok: true; id?: string } | { ok: false; message: string };

const LECTURE_SEULE: ReponseVue = { ok: false, message: "Tu es en lecture seule sur ce compte." };
const RIEN_TOUCHE: ReponseVue = {
  ok: false,
  message: "Rien enregistré : cette vue n'existe plus, ou ce compte ne t'autorise plus à écrire. Recharge la page.",
};
const NOM_INVALIDE: ReponseVue = { ok: false, message: `Un nom de 1 à ${NOM_MAX} caractères.` };

/** 23505 = violation d'unicité Postgres : ici, `vues_enregistrees_nom_uq`. */
function messageErreur(code: string | undefined): ReponseVue {
  if (code === "23505") return { ok: false, message: "Une vue porte déjà ce nom." };
  return { ok: false, message: "Enregistrement impossible — réessaie." };
}

/** `params` : ceux de la page au moment du clic. Ce que la vue en garde se
 *  décide ICI, avec les raccourcis du jour (`paramsDeLaVue`), pas dans le
 *  navigateur. */
export async function enregistrerVue(nomBrut: string, params: Params): Promise<ReponseVue> {
  const nom = nomDeVue(nomBrut);
  if (!nom) return NOM_INVALIDE;
  const compte = await getCompteActif();
  if (!compte.peutEditer) return LECTURE_SEULE;
  const supabase = createClient();
  const raccourcis = await raccourcisDuJour(supabase, compte.uid);
  const r = await supabase
    .from("vues_enregistrees")
    .insert({ user_id: compte.uid, page: PAGE_GOOGLE, nom, params: paramsDeLaVue(params, raccourcis) })
    .select("id");
  if (r.error) return messageErreur(r.error.code);
  const id = r.data?.[0]?.id as string | undefined;
  if (!id) return RIEN_TOUCHE;
  revalidatePath(CHEMIN_GOOGLE);
  return { ok: true, id };
}

export async function renommerVue(id: string, nomBrut: string): Promise<ReponseVue> {
  const nom = nomDeVue(nomBrut);
  if (!nom) return NOM_INVALIDE;
  const compte = await getCompteActif();
  if (!compte.peutEditer) return LECTURE_SEULE;
  const r = await createClient()
    .from("vues_enregistrees")
    .update({ nom })
    .eq("id", id)
    .eq("user_id", compte.uid)
    .select("id");
  if (r.error) return messageErreur(r.error.code);
  if ((r.data ?? []).length === 0) return RIEN_TOUCHE;
  revalidatePath(CHEMIN_GOOGLE);
  return { ok: true };
}

export async function supprimerVue(id: string): Promise<ReponseVue> {
  const compte = await getCompteActif();
  if (!compte.peutEditer) return LECTURE_SEULE;
  const r = await createClient()
    .from("vues_enregistrees")
    .delete()
    .eq("id", id)
    .eq("user_id", compte.uid)
    .select("id");
  if (r.error) return messageErreur(r.error.code);
  if ((r.data ?? []).length === 0) return RIEN_TOUCHE;
  revalidatePath(CHEMIN_GOOGLE);
  return { ok: true };
}

/**
 * Fait de `id` la vue par défaut, ou retire le défaut (`id` null).
 *
 * D'abord retirer l'ancienne, ensuite poser la nouvelle : l'index unique
 * partiel (`vues_enregistrees_un_defaut`) refuserait deux défauts, même un
 * instant. Les deux écritures ne sont pas atomiques : si la seconde échoue, le
 * compte reste SANS défaut — `/google` s'ouvre alors nu, ce qui ne trompe
 * personne, et la réponse le dit.
 */
export async function definirVueParDefaut(id: string | null): Promise<ReponseVue> {
  const compte = await getCompteActif();
  if (!compte.peutEditer) return LECTURE_SEULE;
  const supabase = createClient();
  const retrait = await supabase
    .from("vues_enregistrees")
    .update({ par_defaut: false })
    .eq("user_id", compte.uid)
    .eq("page", PAGE_GOOGLE)
    .eq("par_defaut", true)
    .select("id");
  if (retrait.error) return messageErreur(retrait.error.code);
  if (id) {
    const pose = await supabase
      .from("vues_enregistrees")
      .update({ par_defaut: true })
      .eq("id", id)
      .eq("user_id", compte.uid)
      .select("id");
    revalidatePath(CHEMIN_GOOGLE);
    if (pose.error) return messageErreur(pose.error.code);
    if ((pose.data ?? []).length === 0) return RIEN_TOUCHE;
    return { ok: true };
  }
  revalidatePath(CHEMIN_GOOGLE);
  // L'écran n'offre « Retirer le défaut » que sur la vue qui l'est : zéro
  // ligne retirée est donc un refus, ou un défaut déjà retiré ailleurs.
  if ((retrait.data ?? []).length === 0) return RIEN_TOUCHE;
  return { ok: true };
}
