import { createClient } from "@/lib/supabase/server";
import { getCompteActif } from "@/lib/account";
import { aveuglesSur, fetchCanauxMuets, type CanalMuetLive } from "@/lib/canaux-muets";
import { prochainJourDeTravailFr } from "@/lib/jour-compte";
import {
  campagneSansId,
  lirePlan,
  type CampagneRelevee,
  type DepenseJour,
  type EntreePlan,
  type LecturePlan,
  type Plateforme,
  type PosteSaisi,
  type Rangement,
} from "@/lib/budget/plan";

// LA BASE DU PLAN BUDGET — ce que `lirePlan` (`plan.ts`, pur) reçoit. Ici on
// lit, on ne calcule rien : un calcul posé ici échapperait au harnais du
// ticket 03.

type Client = ReturnType<typeof createClient>;

// Le jour du serveur, comme l'ancienne page Coûts (Vercel tourne en UTC) : la
// date du jour en cours, celle qu'on exclut de toute dépense (§7).
function aujourdhuiIso(): string {
  return new Date().toISOString().slice(0, 10);
}
function veilleDe(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10);
}

export type DonneesPlan =
  | {
      etat: "pret";
      lecture: LecturePlan;
      annees: number[];
      peutEditer: boolean;
      /** ISO, pour le trait « aujourd'hui » de la frise. */
      aujourdhui: string;
      prochainPassage: string;
      /** Les régies muettes sur la fenêtre de l'année : ce qui explique chaque « — ». */
      muets: CanalMuetLive[];
    }
  // Les tables du plan manquent : la section 31 n'a pas été jouée. La page
  // le dit au lieu d'afficher un plan vide qui se lirait « aucun Poste ».
  | { etat: "migration"; annee: number };

// PostgREST plafonne chaque requête à 1 000 lignes et tronque en silence
// (`CLAUDE.md` §8). L'erreur est LEVÉE : une table illisible ne doit pas passer
// pour une table vide — une dépense tronquée ferait mentir « dépensé à ce jour ».
async function toutesLesLignes<T>(
  build: () => { range: (a: number, b: number) => PromiseLike<{ data: T[] | null; error: unknown }> }
): Promise<T[]> {
  const page = 1000;
  const out: T[] = [];
  for (let from = 0; ; from += page) {
    const { data, error } = await build().range(from, from + page - 1);
    if (error) throw error;
    const chunk = (data ?? []) as T[];
    out.push(...chunk);
    if (chunk.length < page) return out;
  }
}

const nombre = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};
const jour = (v: unknown): string | null => (v ? String(v).slice(0, 10) : null);

// L'Enveloppe d'une année est SA ligne du 1er janvier (`channel_budgets`,
// `an:global`), sans report depuis l'année d'avant : une Enveloppe 2025 n'est
// pas une Enveloppe 2026 que le client aurait décidée (§7).
async function lireEnveloppe(supabase: Client, uid: string, annee: number): Promise<number | null> {
  const r = await supabase
    .from("channel_budgets")
    .select("amount")
    .eq("user_id", uid)
    .eq("channel", "an:global")
    .eq("month", `${annee}-01-01`)
    .limit(1);
  if (r.error) throw r.error;
  return nombre(r.data?.[0]?.amount);
}

// LE RELEVÉ EST CHOISI PAR CANAL, comme dans `lib/budgets.ts` : un jeton Google
// expiré le jour d'un relevé ne doit pas faire disparaître les Campagnes Google
// du plan. La date rendue est la plus ancienne des deux.
async function lireReleve(
  supabase: Client,
  uid: string,
  jusquau: string
): Promise<EntreePlan["releve"]> {
  const canaux: Plateforme[] = ["meta", "google"];
  const dates = await Promise.all(
    canaux.map(async (c) => {
      const r = await supabase
        .from("platform_budgets")
        .select("captured_on")
        .eq("user_id", uid)
        .eq("channel", c)
        .lte("captured_on", jusquau)
        .order("captured_on", { ascending: false })
        .limit(1);
      if (r.error) throw r.error;
      return jour(r.data?.[0]?.captured_on);
    })
  );
  const retenus = canaux.map((c, i) => ({ c, d: dates[i] })).filter((x): x is { c: Plateforme; d: string } => !!x.d);
  if (retenus.length === 0) return null;
  type Ligne = {
    channel: string; campaign_id: string; campaign_name: string | null; daily_budget: unknown;
    total_budget: unknown; start_date: string | null; end_date: string | null; status: string | null;
  };
  const lignes = (
    await Promise.all(
      retenus.map(({ c, d }) =>
        toutesLesLignes<Ligne>(() =>
          supabase
            .from("platform_budgets")
            .select("channel, campaign_id, campaign_name, daily_budget, total_budget, start_date, end_date, status")
            .eq("user_id", uid)
            .eq("channel", c)
            .eq("captured_on", d)
            .order("campaign_id", { ascending: true })
        )
      )
    )
  ).flat();
  const campagnes: CampagneRelevee[] = lignes.map((l) => ({
    channel: l.channel === "google" ? "google" : "meta",
    campaignId: String(l.campaign_id),
    nom: l.campaign_name,
    debut: jour(l.start_date),
    fin: jour(l.end_date),
    journalier: nombre(l.daily_budget),
    total: nombre(l.total_budget),
    statut: l.status,
  }));
  const paliers = await lirePaliersGoogle(supabase, uid, jusquau);
  for (const c of campagnes) if (c.channel === "google") c.paliers = paliers.get(c.campaignId);
  return { releveLe: retenus.map((x) => x.d).sort()[0], campagnes };
}

// LES PALIERS GOOGLE — chaque relevé de l'année est une photo du journalier ;
// on ne garde que les jours où il a CHANGÉ. C'est tout l'historique qu'on aura :
// l'API ne dit pas ce que valait un budget avant (`budgets.py`). Lu depuis le
// 1er janvier de l'année du relevé : un palier d'avant ne compte dans aucun
// jour de l'année.
async function lirePaliersGoogle(
  supabase: Client,
  uid: string,
  jusquau: string
): Promise<Map<string, { des: string; journalier: number }[]>> {
  type Photo = { campaign_id: string; captured_on: string; daily_budget: unknown };
  const photos = await toutesLesLignes<Photo>(() =>
    supabase
      .from("platform_budgets")
      .select("campaign_id, captured_on, daily_budget")
      .eq("user_id", uid)
      .eq("channel", "google")
      .gte("captured_on", `${jusquau.slice(0, 4)}-01-01`)
      .lte("captured_on", jusquau)
      .order("campaign_id", { ascending: true })
      .order("captured_on", { ascending: true })
  );
  const out = new Map<string, { des: string; journalier: number }[]>();
  for (const p of photos) {
    const j = nombre(p.daily_budget);
    if (j === null || j <= 0) continue;
    const liste = out.get(String(p.campaign_id)) ?? [];
    if (liste.length === 0 || liste[liste.length - 1].journalier !== j)
      liste.push({ des: String(p.captured_on).slice(0, 10), journalier: j });
    out.set(String(p.campaign_id), liste);
  }
  return out;
}

async function lireDepenses(
  supabase: Client,
  uid: string,
  annee: number,
  aujourdhui: string
): Promise<DepenseJour[]> {
  const debut = `${annee}-01-01`;
  const fin = `${annee}-12-31`;
  type Meta = { date_start: string; campaign_id: string | null; campaign_name: string | null; spend: unknown };
  type Goog = { date_start: string; campaign_id: string; campaign_name: string | null; cost_micros: unknown };
  // Le jour en cours ne se lit même pas : sa journée est incomplète (§7).
  const [meta, google] = await Promise.all([
    toutesLesLignes<Meta>(() =>
      supabase
        .from("meta_ads_insights")
        .select("date_start, campaign_id, campaign_name, spend")
        .eq("user_id", uid)
        .gte("date_start", debut)
        .lte("date_start", fin)
        .lt("date_start", aujourdhui)
        .order("date_start", { ascending: true })
        .order("id", { ascending: true })
    ),
    toutesLesLignes<Goog>(() =>
      supabase
        .from("google_ads_insights")
        .select("date_start, campaign_id, campaign_name, cost_micros")
        .eq("user_id", uid)
        .gte("date_start", debut)
        .lte("date_start", fin)
        .lt("date_start", aujourdhui)
        .order("date_start", { ascending: true })
        .order("id", { ascending: true })
    ),
  ]);
  return [
    ...meta.map((r) => ({
      date: String(r.date_start).slice(0, 10),
      channel: "meta" as const,
      campaignId: r.campaign_id || campagneSansId(r.campaign_name || "Sans nom"),
      nom: r.campaign_name,
      chf: nombre(r.spend) ?? 0,
    })),
    ...google.map((r) => ({
      date: String(r.date_start).slice(0, 10),
      channel: "google" as const,
      campaignId: String(r.campaign_id),
      nom: r.campaign_name || null,
      // Google compte en micros (1 CHF = 1 000 000), converti une seule fois ici.
      chf: (nombre(r.cost_micros) ?? 0) / 1_000_000,
    })),
  ];
}

/** Les années qui ont un plan, plus l'année en cours : le sélecteur n'apparaît
 *  que s'il y en a plusieurs. */
async function lireAnnees(supabase: Client, uid: string, courante: number): Promise<number[]> {
  const r = await supabase.from("budget_postes").select("annee").eq("user_id", uid);
  if (r.error) throw r.error;
  const s = new Set<number>([courante, ...(r.data ?? []).map((x) => Number(x.annee))]);
  return [...s].filter(Number.isFinite).sort((a, b) => b - a);
}

export async function getPlan(anneeDemandee?: number): Promise<DonneesPlan> {
  const supabase = createClient();
  const compte = await getCompteActif();
  const uid = compte.uid;
  const aujourdhui = aujourdhuiIso();
  const courante = Number(aujourdhui.slice(0, 4));
  const annee = anneeDemandee && anneeDemandee >= 2000 && anneeDemandee <= 2100 ? anneeDemandee : courante;

  const postesRes = await supabase
    .from("budget_postes")
    .select("id, nom, allocation, debut, fin")
    .eq("user_id", uid)
    .eq("annee", annee)
    .order("ordre", { ascending: true })
    .order("created_at", { ascending: true });
  // 42P01 (table absente) ou PGRST205 (inconnue du cache de PostgREST) : la
  // section 31 n'a pas été jouée sur ce projet.
  if (postesRes.error) {
    const code = (postesRes.error as { code?: string }).code;
    if (code === "42P01" || code === "PGRST205") return { etat: "migration", annee };
    throw postesRes.error;
  }

  const [rangements, enveloppe, releve, depenses, muets, prochainPassage, annees] = await Promise.all([
    toutesLesLignes<{ poste_id: string | null; channel: string; campaign_id: string }>(() =>
      supabase
        .from("budget_rangements")
        .select("poste_id, channel, campaign_id")
        .eq("user_id", uid)
        .eq("annee", annee)
        .order("id", { ascending: true })
    ),
    lireEnveloppe(supabase, uid, annee),
    // Pour une année close, le dernier relevé pris PENDANT cette année : celui
    // d'aujourd'hui décrit des Campagnes d'après.
    lireReleve(supabase, uid, annee < courante ? `${annee}-12-31` : aujourdhui),
    lireDepenses(supabase, uid, annee, aujourdhui),
    fetchCanauxMuets(supabase, uid),
    prochainJourDeTravailFr(),
    lireAnnees(supabase, uid, courante),
  ]);

  const postes: PosteSaisi[] = (postesRes.data ?? []).map((p) => ({
    id: String(p.id),
    nom: String(p.nom),
    allocation: nombre(p.allocation) ?? 0,
    debut: String(p.debut).slice(0, 10),
    fin: String(p.fin).slice(0, 10),
  }));
  const rang: Rangement[] = rangements.map((r) => ({
    // NULL : mise de côté (section 31 bis).
    posteId: r.poste_id === null ? null : String(r.poste_id),
    channel: r.channel === "google" ? "google" : "meta",
    campaignId: String(r.campaign_id),
  }));
  // Une plateforme muette tait la dépense de l'année dès qu'elle n'a pas
  // écrit jusqu'à la veille — la fenêtre de « dépensé à ce jour ».
  const finFenetre = annee < courante ? `${annee}-12-31` : veilleDe(aujourdhui);
  const lecture = lirePlan({
    annee,
    aujourdhui,
    prochainPassage,
    enveloppe,
    postes,
    rangements: rang,
    releve,
    depenses,
    muets: aveuglesSur(muets, finFenetre).map((m) => m.canal),
  });
  return {
    etat: "pret",
    lecture,
    annees,
    peutEditer: compte.peutEditer,
    aujourdhui,
    prochainPassage,
    muets: aveuglesSur(muets, finFenetre),
  };
}
