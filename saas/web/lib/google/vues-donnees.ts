import { createClient } from "@/lib/supabase/server";
import { getCompteActif } from "@/lib/account";
import { contexteGoogle } from "@/lib/google/donnees";
import { periodeDe, raccourcisDe, type Raccourci } from "@/lib/google/lecture";
import type { Params } from "@/lib/google/liens";
import { lienDeLaVue, paramsDeLaVue, redirectionParDefaut, vueActive, type ParamsVue, type VueEnregistree } from "@/lib/google/vues";

// ── CE QUE LES VUES ENREGISTRÉES LISENT DANS SUPABASE ────────────────────────
//
// Le compte REGARDÉ (`compte.uid`), comme toute la page : une vue appartient au
// dashboard, et la règle de partage ouvre ses lignes aux invités (section
// 3nonies du SQL). Le calcul est dans `vues.ts`, testé hors ligne.

export const PAGE_GOOGLE = "google";

export type PuceVue = VueEnregistree & { lien: string };

export type VuesGoogle = {
  vues: PuceVue[];
  active: string | null;
  /** La page ne porte aucun filtre : rien à enregistrer. */
  sansFiltre: boolean;
  peutEditer: boolean;
  /** Où envoyer qui ouvre `/google` nu, quand une vue par défaut existe. */
  redirection: string | null;
  /** La table n'a pas pu être lue (SQL pas joué, réseau) : le module le dit
   *  au lieu d'afficher « aucune vue », qui serait faux. */
  illisible: boolean;
};

/** Une ligne écrite à la main dans l'éditeur Supabase peut porter n'importe
 *  quel JSON : on ne garde que des chaînes et des listes de chaînes, les seules
 *  valeurs qu'une URL connaît. */
function versParams(brut: unknown): ParamsVue {
  if (!brut || typeof brut !== "object" || Array.isArray(brut)) return {};
  const p: ParamsVue = {};
  for (const [k, v] of Object.entries(brut as Record<string, unknown>)) {
    if (typeof v === "string") p[k] = v;
    else if (Array.isArray(v) && v.every((x) => typeof x === "string")) p[k] = v as string[];
  }
  return p;
}

/** Les raccourcis du jour, ceux du Bandeau : c'est en eux qu'un glissant se
 *  traduit (`lienDeLaVue`). */
export async function raccourcisDuJour(supabase: ReturnType<typeof createClient>, uid: string): Promise<Raccourci[]> {
  const { ctx } = await contexteGoogle(supabase, uid);
  return raccourcisDe(periodeDe({}, ctx), ctx);
}

/** `brutes` : les paramètres TELS QUE REÇUS (avec `jour`) — la redirection ne
 *  se décide que sur une URL vraiment nue. */
export async function getVuesGoogle(brutes: Params): Promise<VuesGoogle> {
  const supabase = createClient();
  const compte = await getCompteActif();
  const [r, raccourcis] = await Promise.all([
    supabase
      .from("vues_enregistrees")
      .select("id, nom, params, par_defaut")
      .eq("user_id", compte.uid)
      .eq("page", PAGE_GOOGLE)
      .order("created_at", { ascending: true }),
    raccourcisDuJour(supabase, compte.uid),
  ]);
  const sansFiltre = Object.keys(paramsDeLaVue(brutes, raccourcis)).length === 0;
  if (r.error) return { vues: [], active: null, sansFiltre, peutEditer: compte.peutEditer, redirection: null, illisible: true };
  const vues: VueEnregistree[] = (r.data ?? []).map((l) => ({
    id: l.id as string,
    nom: l.nom as string,
    params: versParams(l.params),
    parDefaut: Boolean(l.par_defaut),
  }));
  return {
    vues: vues.map((v) => ({ ...v, lien: lienDeLaVue(v.params, raccourcis) })),
    active: vueActive(vues, brutes, raccourcis),
    sansFiltre,
    peutEditer: compte.peutEditer,
    redirection: redirectionParDefaut(brutes, vues, raccourcis),
    illisible: false,
  };
}
