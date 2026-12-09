"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCompteActif } from "@/lib/account";

// Les écritures du plan Budget : les Postes et le rangement des Campagnes
// (`.scratch/budget/tickets/01`, tables de la section 31 du SQL).
//
// CHAQUE ACTION RELIT CE QU'ELLE A ÉCRIT AVANT DE DIRE « ENREGISTRÉ ». Un refus
// RLS sur un UPDATE ou un DELETE ne lève rien : il touche zéro ligne
// (`CLAUDE.md` §8). `.select()` après l'écriture rend les lignes réellement
// touchées ; zéro ligne est un refus ou une ligne disparue, jamais un succès.
// `compte.peutEditer` lit l'écran, pas la base — la base reste seule juge.

export type Reponse = { ok: true; id?: string } | { ok: false; message: string };

type Client = ReturnType<typeof createClient>;
type Plateforme = "meta" | "google";

const LECTURE_SEULE: Reponse = { ok: false, message: "Tu es en lecture seule sur ce compte." };
const ISO = /^\d{4}-\d{2}-\d{2}$/;

// Le contrôle côté serveur double les CHECK de la base pour une seule raison :
// dire en mots ce qu'un message de contrainte Postgres dirait en anglais.
function datesInvalides(annee: number, debut: string, fin: string): string | null {
  if (!ISO.test(debut) || !ISO.test(fin)) return "Dates illisibles.";
  if (fin < debut) return "La fin du Poste précède son début.";
  if (debut < `${annee}-01-01` || fin > `${annee}-12-31`)
    return `Un Poste de ${annee} commence et finit en ${annee}.`;
  return null;
}

function allocationInvalide(allocation: number): string | null {
  if (!Number.isFinite(allocation) || allocation < 0) return "L'Allocation est un montant positif.";
  return null;
}

// Zéro ligne touchée : on RELIT pour dire laquelle des deux causes, sans la
// deviner (§7) — même patron que `profilMuet` dans `actions.ts`.
async function posteMuet(supabase: Client, uid: string, id: string): Promise<string> {
  const r = await supabase.from("budget_postes").select("id").eq("user_id", uid).eq("id", id).limit(1);
  if (r.error || (r.data ?? []).length === 0) return "Ce Poste n'existe plus — recharge la page.";
  return "Rien enregistré : ce compte ne t'autorise pas à modifier son plan.";
}

export async function creerPoste(p: {
  annee: number;
  nom: string;
  allocation: number;
  debut: string;
  fin: string;
}): Promise<Reponse> {
  const compte = await getCompteActif();
  if (!compte.peutEditer) return LECTURE_SEULE;
  const nom = p.nom.trim();
  if (!nom) return { ok: false, message: "Donne un nom au Poste." };
  const refus = allocationInvalide(p.allocation) ?? datesInvalides(p.annee, p.debut, p.fin);
  if (refus) return { ok: false, message: refus };
  const supabase = createClient();
  // L'ordre d'affichage : le nouveau Poste se range après les autres.
  const dernier = await supabase
    .from("budget_postes")
    .select("ordre")
    .eq("user_id", compte.uid)
    .eq("annee", p.annee)
    .order("ordre", { ascending: false })
    .limit(1);
  if (dernier.error) return { ok: false, message: "Plan illisible — réessaie." };
  const ordre = ((dernier.data ?? [])[0]?.ordre ?? -1) + 1;
  // Un refus RLS sur un INSERT, lui, lève : l'erreur suffit à le voir.
  const r = await supabase
    .from("budget_postes")
    .insert({
      user_id: compte.uid,
      annee: p.annee,
      nom,
      allocation: p.allocation,
      debut: p.debut,
      fin: p.fin,
      ordre,
    })
    .select("id");
  const id = (r.data ?? [])[0]?.id as string | undefined;
  if (r.error || !id) return { ok: false, message: "Poste non créé — réessaie." };
  revalidatePath("/couts");
  return { ok: true, id };
}

export async function modifierPoste(
  id: string,
  champs: { nom?: string; allocation?: number; debut?: string; fin?: string }
): Promise<Reponse> {
  const compte = await getCompteActif();
  if (!compte.peutEditer) return LECTURE_SEULE;
  const supabase = createClient();
  const actuel = await supabase
    .from("budget_postes")
    .select("annee, debut, fin")
    .eq("user_id", compte.uid)
    .eq("id", id)
    .limit(1);
  const ligne = (actuel.data ?? [])[0];
  if (actuel.error || !ligne) return { ok: false, message: "Ce Poste n'existe plus — recharge la page." };

  const maj: Record<string, string | number> = {};
  if (champs.nom !== undefined) {
    const nom = champs.nom.trim();
    if (!nom) return { ok: false, message: "Donne un nom au Poste." };
    maj.nom = nom;
  }
  if (champs.allocation !== undefined) {
    const refus = allocationInvalide(champs.allocation);
    if (refus) return { ok: false, message: refus };
    maj.allocation = champs.allocation;
  }
  if (champs.debut !== undefined || champs.fin !== undefined) {
    const debut = champs.debut ?? String(ligne.debut);
    const fin = champs.fin ?? String(ligne.fin);
    const refus = datesInvalides(Number(ligne.annee), debut, fin);
    if (refus) return { ok: false, message: refus };
    maj.debut = debut;
    maj.fin = fin;
  }
  if (Object.keys(maj).length === 0) return { ok: true, id };

  const r = await supabase
    .from("budget_postes")
    .update(maj)
    .eq("user_id", compte.uid)
    .eq("id", id)
    .select("id");
  if (r.error) return { ok: false, message: "Poste non enregistré — réessaie." };
  if ((r.data ?? []).length === 0) return { ok: false, message: await posteMuet(supabase, compte.uid, id) };
  revalidatePath("/couts");
  return { ok: true, id };
}

// Le rangement part en cascade (clé étrangère, section 31) : les Campagnes du
// Poste reviennent dans les Non rangées. Aucune Campagne n'est touchée.
export async function supprimerPoste(id: string): Promise<Reponse> {
  const compte = await getCompteActif();
  if (!compte.peutEditer) return LECTURE_SEULE;
  const supabase = createClient();
  const r = await supabase
    .from("budget_postes")
    .delete()
    .eq("user_id", compte.uid)
    .eq("id", id)
    .select("id");
  if (r.error) return { ok: false, message: "Poste non supprimé — réessaie." };
  if ((r.data ?? []).length === 0) return { ok: false, message: await posteMuet(supabase, compte.uid, id) };
  revalidatePath("/couts");
  return { ok: true, id };
}

export async function rangerCampagne(p: {
  posteId: string;
  channel: Plateforme;
  campaignId: string;
}): Promise<Reponse> {
  const compte = await getCompteActif();
  if (!compte.peutEditer) return LECTURE_SEULE;
  if (p.channel !== "meta" && p.channel !== "google")
    return { ok: false, message: "Plateforme inconnue." };
  const campaignId = p.campaignId.trim();
  if (!campaignId) return { ok: false, message: "Campagne sans identifiant." };
  const supabase = createClient();
  // L'année du rangement est celle du Poste, lue en base et pas reçue du
  // client : c'est elle qui porte l'unicité « une Campagne dans un seul Poste
  // par année », et la clé étrangère composite refuserait de toute façon un
  // écart.
  const poste = await supabase
    .from("budget_postes")
    .select("annee")
    .eq("user_id", compte.uid)
    .eq("id", p.posteId)
    .limit(1);
  const annee = (poste.data ?? [])[0]?.annee as number | undefined;
  if (poste.error || annee === undefined)
    return { ok: false, message: "Ce Poste n'existe plus — recharge la page." };
  // Une Campagne mise de côté a déjà sa ligne (poste_id NULL) : la ranger,
  // c'est lui donner un Poste. Seule une ligne SANS Poste se met à jour ici —
  // une Campagne rangée ailleurs ne change pas de Poste en douce.
  const deCote = await supabase
    .from("budget_rangements")
    .update({ poste_id: p.posteId })
    .eq("user_id", compte.uid)
    .eq("annee", annee)
    .eq("channel", p.channel)
    .eq("campaign_id", campaignId)
    .is("poste_id", null)
    .select("id");
  if (deCote.error) return { ok: false, message: "Campagne non rangée — réessaie." };
  const repris = (deCote.data ?? [])[0]?.id as string | undefined;
  if (repris) {
    revalidatePath("/couts");
    return { ok: true, id: repris };
  }
  const r = await supabase
    .from("budget_rangements")
    .insert({ user_id: compte.uid, annee, poste_id: p.posteId, channel: p.channel, campaign_id: campaignId })
    .select("id");
  // 23505 : la contrainte d'unicité — un autre onglet l'a rangée entre-temps.
  if (r.error?.code === "23505")
    return { ok: false, message: "Cette campagne est déjà rangée dans un Poste — recharge la page." };
  const id = (r.data ?? [])[0]?.id as string | undefined;
  if (r.error || !id) return { ok: false, message: "Campagne non rangée — réessaie." };
  revalidatePath("/couts");
  return { ok: true, id };
}

// Mettre de côté : un rangement sans Poste (section 31 bis). La Campagne sort
// des Non rangées et d'« À régler » ; sa dépense compte toujours dans l'année.
export async function mettreDeCote(p: {
  annee: number;
  channel: Plateforme;
  campaignId: string;
}): Promise<Reponse> {
  const compte = await getCompteActif();
  if (!compte.peutEditer) return LECTURE_SEULE;
  if (p.channel !== "meta" && p.channel !== "google")
    return { ok: false, message: "Plateforme inconnue." };
  if (!Number.isInteger(p.annee) || p.annee < 2000 || p.annee > 2100)
    return { ok: false, message: "Année illisible." };
  const campaignId = p.campaignId.trim();
  if (!campaignId) return { ok: false, message: "Campagne sans identifiant." };
  const supabase = createClient();
  const r = await supabase
    .from("budget_rangements")
    .insert({ user_id: compte.uid, annee: p.annee, poste_id: null, channel: p.channel, campaign_id: campaignId })
    .select("id");
  if (r.error?.code === "23505")
    return { ok: false, message: "Cette campagne est déjà rangée — recharge la page." };
  const id = (r.data ?? [])[0]?.id as string | undefined;
  if (r.error || !id) return { ok: false, message: "Campagne non mise de côté — réessaie." };
  revalidatePath("/couts");
  return { ok: true, id };
}

// Retirer d'un Poste OU remettre une Campagne mise de côté : dans les deux
// cas sa ligne part, et elle revient dans les Non rangées.
export async function retirerCampagne(p: {
  annee: number;
  channel: Plateforme;
  campaignId: string;
}): Promise<Reponse> {
  const compte = await getCompteActif();
  if (!compte.peutEditer) return LECTURE_SEULE;
  const supabase = createClient();
  const r = await supabase
    .from("budget_rangements")
    .delete()
    .eq("user_id", compte.uid)
    .eq("annee", p.annee)
    .eq("channel", p.channel)
    .eq("campaign_id", p.campaignId)
    .select("id");
  if (r.error) return { ok: false, message: "Campagne non retirée — réessaie." };
  if ((r.data ?? []).length === 0) {
    const encore = await supabase
      .from("budget_rangements")
      .select("id")
      .eq("user_id", compte.uid)
      .eq("annee", p.annee)
      .eq("channel", p.channel)
      .eq("campaign_id", p.campaignId)
      .limit(1);
    return {
      ok: false,
      message:
        encore.error || (encore.data ?? []).length === 0
          ? "Cette campagne n'était plus rangée — recharge la page."
          : "Rien enregistré : ce compte ne t'autorise pas à modifier son plan.",
    };
  }
  revalidatePath("/couts");
  return { ok: true };
}
