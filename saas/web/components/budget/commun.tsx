"use client";

// Ce que les modules du plan Budget partagent côté client : aller sur une
// ligne (depuis « À régler » ou un « ? »), enregistrer en disant vrai, et les
// petites pièces (montant modifiable, pastille de plateforme, point d'alerte).

import { createContext, useContext, useEffect, useState, useTransition } from "react";
import { chf, type Alerte, type LectureCampagne } from "@/lib/budget/plan";
import { TEINTE_PLATEFORME } from "@/lib/budget/frise";

type Reponse = { ok: boolean; message?: string };

export type Cible = { posteId?: string; campagneCle?: string };

/** Aller sur une ligne : déplier son Poste, la faire défiler, la marquer. */
export function useFocus() {
  const [replies, setReplies] = useState<Set<string>>(new Set());
  const [marque, setMarque] = useState<string | null>(null);
  const aller = (a: Cible) => {
    const id = a.campagneCle ? `camp-${a.campagneCle}` : a.posteId ? `poste-${a.posteId}` : "annee";
    if (a.posteId)
      setReplies((s) => {
        const n = new Set(s);
        n.delete(a.posteId!);
        return n;
      });
    setMarque(id);
    // Le Poste vient peut-être de se déplier : on laisse React le rendre avant
    // de chercher la ligne.
    setTimeout(() => {
      const reduit = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      document.getElementById(id)?.scrollIntoView({ behavior: reduit ? "auto" : "smooth", block: "center" });
    }, 30);
  };
  useEffect(() => {
    if (!marque) return;
    const t = setTimeout(() => setMarque(null), 2200);
    return () => clearTimeout(t);
  }, [marque]);
  const basculer = (id: string) =>
    setReplies((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  return { replies, setReplies, marque, aller, basculer };
}
export type Focus = ReturnType<typeof useFocus>;

// « Enregistré » ne s'écrit que sur une écriture que l'action a relue
// (`app/actions-budget.ts`). Le rendu neuf arrive par `revalidatePath`.
export function useEnregistrer() {
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null);
  const lancer = (f: () => Promise<Reponse>, succes: string, apres?: (ok: boolean) => void) =>
    start(async () => {
      let r: Reponse;
      try {
        r = await f();
      } catch {
        r = { ok: false, message: "Rien enregistré — la connexion a échoué, réessaie." };
      }
      setMessage(r.ok ? { ok: true, texte: succes } : { ok: false, texte: r.message ?? "Rien enregistré — réessaie." });
      apres?.(r.ok);
    });
  useEffect(() => {
    if (!message?.ok) return;
    const t = setTimeout(() => setMessage(null), 2500);
    return () => clearTimeout(t);
  }, [message]);
  return { lancer, pending, message, effacer: () => setMessage(null) };
}
export type Enregistrer = ReturnType<typeof useEnregistrer>;

export type Contexte = {
  focus: Focus;
  enr: Enregistrer;
  peutEditer: boolean;
  annee: number;
  prochainPassage: string;
};
const Ctx = createContext<Contexte | null>(null);
export const FournisseurPlan = Ctx.Provider;
export function usePlanCtx(): Contexte {
  const c = useContext(Ctx);
  if (!c) throw new Error("usePlanCtx hors de FournisseurPlan");
  return c;
}

/** Un montant modifiable sur place ; enregistré à la sortie du champ ou sur Entrée. */
export function Montant({
  valeur,
  onValider,
  grand,
  libelle,
}: {
  valeur: number | null;
  onValider: (n: number) => void;
  grand?: boolean;
  libelle: string;
}) {
  const [texte, setTexte] = useState<string | null>(null);
  const affiche = texte ?? (valeur === null ? "" : chf(valeur));
  const valider = () => {
    if (texte === null) return;
    const n = Number(texte.replace(/[^\d]/g, ""));
    setTexte(null);
    if (texte.trim() !== "" && Number.isFinite(n) && n !== valeur) onValider(n);
  };
  return (
    <input
      inputMode="numeric"
      aria-label={libelle}
      value={affiche}
      placeholder="—"
      onFocus={() => setTexte(valeur === null ? "" : String(Math.round(valeur)))}
      onChange={(e) => setTexte(e.target.value)}
      onBlur={valider}
      onKeyDown={(e) => {
        if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        if (e.key === "Escape") {
          setTexte(null);
          (e.target as HTMLInputElement).blur();
        }
      }}
      style={grand ? { width: `${Math.max(2, affiche.length) * 0.62 + 0.4}em` } : undefined}
      className={`tabular-nums bg-transparent rounded-md outline-none transition-colors hover:bg-ink/[0.04] focus:bg-white focus:ring-1 focus:ring-ink/20 text-ink placeholder:text-faint ${
        grand ? "text-[40px] leading-none font-semibold tracking-tight px-1 -mx-1" : "text-[13px] w-[84px] text-right px-1.5 py-1"
      }`}
    />
  );
}

export function Pastille({ c }: { c: Pick<LectureCampagne, "channel"> }) {
  return (
    <span
      className="inline-grid place-items-center h-4 w-4 rounded-[4px] text-[8.5px] font-bold text-white shrink-0"
      style={{ background: TEINTE_PLATEFORME[c.channel] }}
      title={c.channel === "meta" ? "Meta" : "Google"}
    >
      {c.channel === "meta" ? "M" : "G"}
    </span>
  );
}

export function PointAlerte({ ton = "warn" }: { ton?: Alerte["ton"] }) {
  return <span aria-hidden className={`inline-block h-1.5 w-1.5 rounded-full shrink-0 ${ton === "neg" ? "bg-neg" : "bg-warn"}`} />;
}

const minuscule = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** Un point d'« À régler », lu toujours pareil : cible + problème, pourquoi, correction. */
export function TexteAlerte({ a, prochainPassage }: { a: Alerte; prochainPassage: string }) {
  return (
    <>
      <span className="block text-[13px] text-ink">
        <span className="font-semibold">{a.cible}</span>
        <span className="text-muted"> {minuscule(a.probleme)}</span>
      </span>
      <span className="block text-[12px] text-muted mt-1 leading-snug">{a.pourquoi}</span>
      <span className="mt-1.5 flex items-start gap-1.5 text-[12px] text-ink leading-snug">
        <span className="text-warn" aria-hidden>↳</span>
        <span>{a.correction}</span>
      </span>
      {a.chezPlateforme && (
        <span className="block text-[11px] text-faint mt-1">
          Visible ici au prochain passage, le {a.visibleLe ?? prochainPassage}.
        </span>
      )}
    </>
  );
}

/** Le pied d'enregistrement : ce qui vient de s'écrire, ou pourquoi rien ne l'a été. */
export function EtatEnregistrement() {
  const { enr } = usePlanCtx();
  if (!enr.message && !enr.pending) return null;
  return (
    <div role="status" className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50">
      <div
        className={`flex items-center gap-3 rounded-xl px-4 py-2.5 text-[12.5px] shadow-[0_12px_32px_-8px_rgba(14,15,18,0.25)] ${
          enr.pending ? "bg-ink text-white" : enr.message?.ok ? "bg-ink text-white" : "bg-white border border-neg/30 text-neg"
        }`}
      >
        <span>{enr.pending ? "Enregistrement…" : enr.message?.texte}</span>
        {!enr.pending && enr.message && !enr.message.ok && (
          <button onClick={enr.effacer} className="text-faint hover:text-ink" aria-label="Fermer">
            ✕
          </button>
        )}
      </div>
    </div>
  );
}
