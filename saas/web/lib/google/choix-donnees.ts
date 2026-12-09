import { createClient } from "@/lib/supabase/server";
import { getCompteActif } from "@/lib/account";
import {
  COLONNES_OBJECTIF,
  COLONNES_ROLE,
  objectifsParCampagne,
  TABLE_OBJECTIFS,
  TABLE_ROLES,
  type LigneObjectif,
  type LigneRole,
  type Objectif,
} from "@/lib/google/choix";
import { lireToutesLesPages } from "@/lib/google/lecture";

// ── CE QUE L'OBJECTIF ET LES RÔLES LISENT DANS SUPABASE ─────────────────────
//
// Le compte REGARDÉ (`compte.uid`), comme toute la page : un objectif ou un
// rôle appartient au dashboard, et la règle de partage ouvre ses lignes aux
// membres (section 33 du SQL, boucle 15.1). Le calcul est dans `choix.ts`,
// testé hors ligne.

export type ChoixGoogle = {
  objectifs: Record<string, Objectif>;
  roles: LigneRole[];
  peutEditer: boolean;
  /** Une table n'a pas pu être lue (section 33 pas jouée, réseau) : l'écran
   *  le dit au lieu d'afficher « sans objectif » ou « sans rôle », qui
   *  seraient faux — et il n'offre pas d'en poser un. */
  illisible: boolean;
};

export async function getChoixGoogle(): Promise<ChoixGoogle> {
  const supabase = createClient();
  const compte = await getCompteActif();
  try {
    const [objectifs, roles] = await Promise.all([
      // Une ligne par campagne : très loin des 1 000 lignes de PostgREST, mais
      // paginé quand même — au-delà, il tronque sans rien dire (`CLAUDE.md` §8).
      lireToutesLesPages<LigneObjectif>((de, a) =>
        supabase.from(TABLE_OBJECTIFS).select(COLONNES_OBJECTIF).eq("user_id", compte.uid).order("campaign_id").range(de, a)
      ),
      lireToutesLesPages<LigneRole>((de, a) =>
        supabase
          .from(TABLE_ROLES)
          .select(COLONNES_ROLE)
          .eq("user_id", compte.uid)
          .order("campaign_id")
          .order("keyword_text")
          .order("keyword_match_type")
          .range(de, a)
      ),
    ]);
    return { objectifs: objectifsParCampagne(objectifs), roles, peutEditer: compte.peutEditer, illisible: false };
  } catch {
    return { objectifs: {}, roles: [], peutEditer: compte.peutEditer, illisible: true };
  }
}
