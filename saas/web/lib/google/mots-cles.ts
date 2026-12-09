// ── LE RAPPORT DE MOTS-CLÉS DE GOOGLE : SA LECTURE ──────────────────────────
//
// Ticket 21 de `.scratch/google-ads/tickets/` : `google_ads_keywords` (récoltée
// au ticket 14) a une ligne par jour × groupe d'annonces × mot-clé. Le module
// Clusters la somme par texte + type de correspondance (`lib/google/clusters.ts`).
// Harnais : `.scratch/google-ads/harnais/21-les-chiffres-du-mot-cle/`.
//
// Hors de `donnees.ts`, qui importe le client Supabase du serveur (et donc
// Next) : ici, la requête ne dépend que d'une source à la forme du client
// PostgREST, et le harnais l'exécute sous Node seul avec une source inventée —
// filtres, jour en cours exclu et pagination compris. Sans directive
// (`CLAUDE.md` §8).

import type { LigneMotCleGoogle } from "./clusters";
import { lireToutesLesPages, MICROS, nombreOuNull } from "./lecture";

const COLONNES_MOTS_CLES = "date_start, campaign_id, ad_group_id, keyword_text, keyword_match_type, impressions, clicks, cost_micros";

type LigneBaseMotCle = {
  date_start: string;
  campaign_id: string;
  ad_group_id: string;
  keyword_text: string | null;
  keyword_match_type: string | null;
  impressions: number | string | null;
  clicks: number | string | null;
  cost_micros: number | string | null;
};

/** Ce dont la lecture a besoin du client PostgREST — rien d'autre. */
type Requete = {
  eq(colonne: string, valeur: string): Requete;
  gte(colonne: string, valeur: string): Requete;
  lte(colonne: string, valeur: string): Requete;
  lt(colonne: string, valeur: string): Requete;
  order(colonne: string, options: { ascending: boolean }): Requete;
  range(de: number, a: number): PromiseLike<{ data: unknown[] | null; error: unknown }>;
};
export type SourceMotsCles = { from(table: string): { select(colonnes: string): Requete } };

function versLigneMotCle(r: LigneBaseMotCle): LigneMotCleGoogle {
  const micros = nombreOuNull(r.cost_micros);
  return {
    date: String(r.date_start).slice(0, 10),
    campagneId: r.campaign_id,
    groupeId: r.ad_group_id,
    motCle: r.keyword_text ?? "",
    motCleType: r.keyword_match_type ?? "",
    // Nullables en base : NULL reste `null`, jamais 0 (`CLAUDE.md` §7).
    impressions: nombreOuNull(r.impressions),
    clics: nombreOuNull(r.clicks),
    cout: micros === null ? null : micros / MICROS,
  };
}

/** Le rapport de mots-clés d'UNE campagne sur la fenêtre de ses clusters, sans
 *  le jour en cours (`CLAUDE.md` §7). Une ligne par jour et par groupe
 *  d'annonces : 90 jours dépassent vite 1 000 lignes, d'où la pagination
 *  (`CLAUDE.md` §8). En cas d'échec : `null`, le module le dit et la page ne
 *  lève pas. */
export async function lireMotsClesFenetre(
  source: SourceMotsCles,
  uid: string,
  campagne: string,
  fenetre: { debut: string; fin: string },
  aujourdhui: string
): Promise<LigneMotCleGoogle[] | null> {
  try {
    const lignes = await lireToutesLesPages<LigneBaseMotCle>(
      (de, a) =>
        source
          .from("google_ads_keywords")
          .select(COLONNES_MOTS_CLES)
          .eq("user_id", uid)
          .eq("campaign_id", campagne)
          .gte("date_start", fenetre.debut)
          .lte("date_start", fenetre.fin)
          .lt("date_start", aujourdhui)
          // Un ordre TOTAL, sinon deux pages se recouvrent sur une même date.
          .order("date_start", { ascending: true })
          .order("id", { ascending: true })
          .range(de, a) as PromiseLike<{ data: LigneBaseMotCle[] | null; error: unknown }>
    );
    return lignes.map(versLigneMotCle);
  } catch {
    return null;
  }
}
