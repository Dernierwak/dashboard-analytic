"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import type { LecturePlan } from "@/lib/budget/plan";
import { Annee } from "@/components/budget/annee";
import { LePlan } from "@/components/budget/frise";
import { EtatEnregistrement, FournisseurPlan, useEnregistrer, useFocus } from "@/components/budget/commun";

// La page Budget côté client : l'état d'interface (Postes repliés, ligne
// marquée, dernier enregistrement) partagé par l'année et le plan. Les
// chiffres, eux, arrivent tout calculés du serveur (`lib/budget/plan.ts`).
export function PlanBudget({
  lecture,
  peutEditer,
  prochainPassage,
  aujourdhui,
  finDepense,
}: {
  lecture: LecturePlan;
  peutEditer: boolean;
  prochainPassage: string;
  /** `null` hors de l'année en cours : pas de trait « aujourd'hui ». */
  aujourdhui: string | null;
  finDepense: string | null;
}) {
  const focus = useFocus();
  const enr = useEnregistrer();
  return (
    <FournisseurPlan value={{ focus, enr, peutEditer, annee: lecture.annee, prochainPassage }}>
      <Annee lecture={lecture} finDepense={finDepense} />
      <LePlan lecture={lecture} aujourdhui={aujourdhui} />
      <EtatEnregistrement />
    </FournisseurPlan>
  );
}

/** Le choix de l'année, seulement quand plusieurs années ont un plan. Le lien
 *  énumère ce qu'il change (`annee`), jamais ce qu'il garde. */
export function ChoixAnnee({ annees, courante }: { annees: number[]; courante: number }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  if (annees.length < 2) return null;
  return (
    <select
      aria-label="Année du plan"
      value={courante}
      onChange={(e) => {
        const q = new URLSearchParams(sp.toString());
        q.set("annee", e.target.value);
        router.push(`${pathname}?${q.toString()}`);
      }}
      className="text-[13px] text-ink bg-white border border-line rounded-lg px-2.5 py-1.5"
    >
      {annees.map((a) => (
        <option key={a} value={a}>
          {a}
        </option>
      ))}
    </select>
  );
}
