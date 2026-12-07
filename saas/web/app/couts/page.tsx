// Budget — LE PLAN DE L'ANNÉE CONFRONTÉ À LA RÉALITÉ.
//
// La page a été « où part ton budget » : une enveloppe, son mois (÷ 12), une
// moyenne quotidienne, l'anneau Meta/Google et la courbe par plateforme. Elle
// devient le plan du client (`.scratch/budget/map.md`, grill du 2026-12-01 au
// 06, prototype « Tiroir » validé le 07) : son Enveloppe découpée en Postes
// datés, ses vraies Campagnes rangées dedans, et pour chaque Poste ce qu'il a
// alloué, ce que les Campagnes ont planifié, l'écart, et ce qui est dépensé.
// David : « ça m'intéresse pas tant que ça », pour la répartition par
// plateforme — elle part, avec le mensuel, la moyenne et le bandeau de période.
// La page est entièrement sur l'année.
//
// Pulse ne conseille toujours rien : il montre le plan et ce qui l'empêche
// d'être lu juste (« À régler »).
//
// Tout se calcule dans `lib/budget/plan.ts` (pur, harnais
// `.scratch/budget/harnais/03-la-lecture-du-plan/`) ; la base se lit dans
// `lib/budget/donnees.ts` ; les écritures sont `app/actions-budget.ts`.

import { getPlan } from "@/lib/budget/donnees";
import { BandeauCommandes } from "@/components/bandeau-commandes";
import { TrouDeRecolte } from "@/components/trou-recolte";
import { ChoixAnnee, PlanBudget } from "@/components/budget/plan-budget";

export const dynamic = "force-dynamic";

function unSeul(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

function veilleDe(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10);
}

export default async function CoutsPage({
  searchParams,
}: {
  searchParams?: { [k: string]: string | string[] | undefined };
}) {
  const a = unSeul(searchParams?.annee);
  const donnees = await getPlan(a && /^\d{4}$/.test(a) ? Number(a) : undefined);

  if (donnees.etat === "migration") {
    return (
      <main className="px-4 sm:px-6 lg:px-8 py-6 lg:py-9">
        <BandeauCommandes titre={`Ton plan ${donnees.annee}.`} />
        <p className="mt-6 text-[13px] text-muted max-w-[68ch] leading-relaxed">
          Le plan Budget n&apos;est pas encore installé sur cette base : la section 28 du SQL
          (000_run_me_all.sql, ou 028_les_postes_du_plan_budget.sql) n&apos;a pas été jouée.
          Rien n&apos;est perdu — la page s&apos;ouvre dès qu&apos;elle l&apos;est.
        </p>
      </main>
    );
  }

  const { lecture, annees, peutEditer, aujourdhui, prochainPassage, muets } = donnees;
  const veille = veilleDe(aujourdhui);
  const finAn = `${lecture.annee}-12-31`;
  const finDepense = veille < `${lecture.annee}-01-01` ? null : veille < finAn ? veille : finAn;
  const anneeEnCours = aujourdhui.slice(0, 4) === String(lecture.annee);

  return (
    // Pas de `max-w-*` : la frise gagne à prendre toute la largeur (voir la
    // note dans `app/page.tsx`).
    <main className="px-4 sm:px-6 lg:px-8 py-6 lg:py-9 pb-24">
      <BandeauCommandes titre={`Ton plan ${lecture.annee}.`} />
      <div className="mb-7 mt-3 flex items-start justify-between gap-4 flex-wrap">
        <p className="text-[13px] text-muted leading-relaxed max-w-[68ch]">
          Ton Enveloppe découpée en Postes, et les campagnes Meta et Google que tu y ranges.
          {!peutEditer && " Tu le lis ; seul le propriétaire du compte, ou un membre « Peut agir », le modifie."}
        </p>
        <ChoixAnnee annees={annees} courante={lecture.annee} />
      </div>

      <TrouDeRecolte
        muets={muets}
        taisent="La dépense de l'année et celle des Postes restent inconnues tant qu'elle n'a pas répondu"
      />

      <PlanBudget
        lecture={lecture}
        peutEditer={peutEditer}
        prochainPassage={prochainPassage}
        aujourdhui={anneeEnCours ? aujourdhui : null}
        finDepense={finDepense}
      />
    </main>
  );
}
