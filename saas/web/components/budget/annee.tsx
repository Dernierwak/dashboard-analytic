"use client";

// L'ANNÉE — l'Enveloppe (seule saisie de l'année) et sa pastille « N à
// régler », puis la dépense cumulée par Poste. Carte `.scratch/budget/map.md`
// § La page, rangs 1 et 2 ; variante « Tiroir » du prototype : « À régler »
// vit dans le module de l'Enveloppe (David, 2026-12-07 : « l'Enveloppe, c'est
// souvent ce qu'on regarde »).

import { useEffect, useState } from "react";
import { saveBudget } from "@/app/actions";
import { chf, jourLong, ID_DE_COTE, ID_NON_RANGEES, type Alerte, type LecturePlan } from "@/lib/budget/plan";
import { COULEUR_NON_RANGEES, couleurPoste, debutsDeMois, joursDansAnnee, MOIS_FRISE } from "@/lib/budget/frise";
import { Montant, PointAlerte, TexteAlerte, usePlanCtx } from "@/components/budget/commun";

export function Annee({ lecture, finDepense }: { lecture: LecturePlan; finDepense: string | null }) {
  const { peutEditer, annee, enr } = usePlanCtx();
  const [tiroir, setTiroir] = useState(false);
  const n = lecture.alertes.length;
  const depense = lecture.depense;
  const base = Math.max(1, lecture.enveloppe ?? 0, lecture.alloue, depense ?? 0);
  const depenseW = depense === null ? 0 : (depense / base) * 100;
  const alloueW = Math.max(0, (lecture.alloue - (depense ?? 0)) / base) * 100;

  return (
    <section id="annee" className="bg-white border border-line rounded-2xl grid lg:grid-cols-[minmax(0,5fr)_minmax(0,8fr)] mb-10">
      <div className="p-6 lg:border-r border-line min-w-0">
        <div className="flex items-center justify-between gap-3 mb-2">
          <h2 className="text-[12.5px] text-muted">Enveloppe {annee}</h2>
          {n > 0 && (
            <button
              onClick={() => setTiroir(true)}
              className="flex items-center gap-2 rounded-full bg-warn/10 hover:bg-warn/20 pl-1 pr-3 py-1 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-warn"
            >
              <span className="h-5 min-w-5 px-1.5 rounded-full bg-warn text-white text-[11px] font-semibold grid place-items-center tabular-nums">{n}</span>
              <span className="text-[12.5px] font-medium text-warn">à régler</span>
            </button>
          )}
        </div>
        <div className="flex items-baseline gap-2">
          {peutEditer ? (
            <Montant
              grand
              libelle={`Enveloppe ${annee}, en CHF`}
              valeur={lecture.enveloppe}
              onValider={(v) =>
                enr.lancer(() => saveBudget("an:global", v, `${annee}-01-01`), `Enveloppe ${annee} enregistrée.`)
              }
            />
          ) : (
            <span className={`text-[40px] leading-none font-semibold tracking-tight tabular-nums ${lecture.enveloppe === null ? "text-faint" : "text-ink"}`}>
              {lecture.enveloppe === null ? "—" : chf(lecture.enveloppe)}
            </span>
          )}
          <span className="text-[14px] text-faint">CHF</span>
        </div>
        {lecture.enveloppe === null && (
          <p className="text-[12px] text-muted mt-2">
            {peutEditer
              ? `Tape le montant que tu t'autorises à dépenser en publicité sur ${annee}.`
              : `Aucune Enveloppe n'est fixée pour ${annee}.`}
          </p>
        )}
        <div className="mt-6 h-2.5 rounded-full bg-canvas overflow-hidden flex" aria-hidden>
          <div className="h-full bg-ink" style={{ width: `${depenseW}%` }} />
          <div className="h-full bg-ink/20" style={{ width: `${alloueW}%` }} />
        </div>
        <dl className="mt-4 space-y-2 text-[13px]">
          <div className="flex items-center gap-2.5">
            <span className="h-2.5 w-2.5 rounded-[3px] bg-ink" />
            <dt className="text-muted flex-1">Dépensé à ce jour</dt>
            <dd className="tabular-nums text-ink font-medium">{depense === null ? "—" : chf(depense)}</dd>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="h-2.5 w-2.5 rounded-[3px] bg-ink/20" />
            <dt className="text-muted flex-1">Alloué aux Postes</dt>
            <dd className="tabular-nums text-ink font-medium">{chf(lecture.alloue)}</dd>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="h-2.5 w-2.5 rounded-[3px] border border-line bg-canvas" />
            <dt className="text-muted flex-1">Reste à allouer</dt>
            <dd className={`tabular-nums font-medium ${lecture.reste !== null && lecture.reste < 0 ? "text-neg" : "text-ink"}`}>
              {lecture.reste === null ? "—" : chf(lecture.reste)}
            </dd>
          </div>
        </dl>
        <p className="text-[11.5px] text-faint mt-4">
          {depense === null
            ? "Dépense inconnue : une régie n'a pas répondu au dernier passage."
            : finDepense
              ? `Dépense arrêtée au ${jourLong(finDepense)}, le jour en cours exclu.`
              : `Aucun jour de ${annee} n'est encore complet.`}
        </p>
      </div>
      <div className="p-6 min-w-0">
        <h2 className="text-[12.5px] text-muted mb-3">Dépense cumulée par Poste</h2>
        <Courbe lecture={lecture} />
      </div>
      <Tiroir ouvert={tiroir} fermer={() => setTiroir(false)} lecture={lecture} />
    </section>
  );
}

function groupes(lecture: LecturePlan) {
  const out: { titre: string; alertes: Alerte[] }[] = [];
  const an = lecture.alertes.filter((a) => !a.posteId && !a.campagneCle);
  if (an.length) out.push({ titre: "Enveloppe", alertes: an });
  for (const p of lecture.postes) {
    const al = lecture.alertes.filter((a) => a.posteId === p.id);
    if (al.length) out.push({ titre: p.nom, alertes: al });
  }
  const nr = lecture.alertes.filter((a) => a.campagneCle && !a.posteId);
  if (nr.length) out.push({ titre: "Non rangées", alertes: nr });
  return out;
}

function Tiroir({ ouvert, fermer, lecture }: { ouvert: boolean; fermer: () => void; lecture: LecturePlan }) {
  const { focus, prochainPassage } = usePlanCtx();
  useEffect(() => {
    if (!ouvert) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && fermer();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [ouvert, fermer]);
  return (
    <div className={`fixed inset-0 z-40 ${ouvert ? "pointer-events-auto" : "pointer-events-none"}`} aria-hidden={!ouvert}>
      <div onClick={fermer} className={`absolute inset-0 bg-ink/10 transition-opacity motion-reduce:transition-none ${ouvert ? "opacity-100" : "opacity-0"}`} />
      <aside
        role="dialog"
        aria-label="À régler"
        className={`absolute right-0 top-0 bottom-0 w-[420px] max-w-full bg-white shadow-[-12px_0_40px_-12px_rgba(14,15,18,0.2)] flex flex-col transition-transform duration-300 motion-reduce:transition-none ${
          ouvert ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="px-6 pt-6 pb-4 flex items-start justify-between">
          <div>
            <h2 className="font-serif text-[22px] text-ink">À régler</h2>
            <p className="text-[12.5px] text-muted mt-1">Clique un point pour aller sur sa ligne.</p>
          </div>
          <button onClick={fermer} className="h-8 w-8 rounded-lg hover:bg-canvas text-muted" aria-label="Fermer" tabIndex={ouvert ? 0 : -1}>
            ✕
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-3 pb-4">
          {groupes(lecture).map((g) => (
            <div key={g.titre} className="mb-3">
              <h3 className="px-3 pt-2 pb-1 text-[11.5px] font-medium text-faint">{g.titre}</h3>
              {g.alertes.map((a) => (
                <button
                  key={a.id}
                  tabIndex={ouvert ? 0 : -1}
                  onClick={() => {
                    fermer();
                    focus.aller(a);
                  }}
                  className="w-full text-left flex items-start gap-3 px-3 py-2.5 rounded-xl hover:bg-canvas group"
                >
                  <span className="mt-[7px]">
                    <PointAlerte ton={a.ton} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <TexteAlerte a={a} prochainPassage={prochainPassage} />
                  </span>
                </button>
              ))}
            </div>
          ))}
        </div>
      </aside>
    </div>
  );
}

function Courbe({ lecture }: { lecture: LecturePlan }) {
  const { annee } = usePlanCtx();
  const couleurs = new Map(lecture.postes.map((p, i) => [p.id, couleurPoste(i)]));
  const toutes = lecture.cumul.lignes.map((l) => ({
    ...l,
    couleur: l.id === ID_NON_RANGEES ? COULEUR_NON_RANGEES : couleurs.get(l.id) ?? COULEUR_NON_RANGEES,
  }));
  const inconnues = toutes.filter((l) => l.valeurs === null);
  const series = toutes
    .filter((l): l is typeof l & { valeurs: number[] } => l.valeurs !== null && l.valeurs.some((v) => v > 0));
  const W = 640;
  const H = 210;
  const G = 170; // marge droite pour les étiquettes
  const nAn = joursDansAnnee(annee);
  const max = Math.max(1, ...series.flatMap((s) => s.valeurs));
  const x = (i: number) => (i / (nAn - 1)) * (W - G - 8) + 4;
  const y = (v: number) => H - 22 - (v / max) * (H - 36);
  const dernier = lecture.cumul.jours.length - 1;
  // Étiquettes au bout des courbes, écartées pour ne pas se chevaucher.
  const fins = series
    .map((s) => ({ ...s, fin: s.valeurs[dernier], ty: y(s.valeurs[dernier]) }))
    .sort((a, b) => a.ty - b.ty);
  for (let i = 1; i < fins.length; i++) if (fins[i].ty - fins[i - 1].ty < 15) fins[i].ty = fins[i - 1].ty + 15;
  const mois = debutsDeMois(annee);

  if (series.length === 0)
    return (
      <p className="text-[12.5px] text-muted leading-relaxed max-w-[52ch]">
        {inconnues.length
          ? "La dépense de l'année est inconnue tant qu'une régie n'a pas répondu."
          : `Aucune dépense en ${annee} pour l'instant : les courbes apparaissent au premier jour dépensé.`}
      </p>
    );
  return (
    <>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="Dépense cumulée par Poste depuis le 1er janvier">
        {[0.25, 0.5, 0.75, 1].map((t) => (
          <line key={t} x1={4} x2={W - G} y1={y(max * t)} y2={y(max * t)} stroke="rgba(14,15,18,0.05)" />
        ))}
        <line x1={4} x2={W - G} y1={y(0)} y2={y(0)} stroke="rgba(14,15,18,0.12)" />
        {series.map((s) => (
          <polyline
            key={s.id}
            fill="none"
            stroke={s.couleur}
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
            strokeDasharray={s.id === ID_NON_RANGEES ? "3 4" : s.id === ID_DE_COTE ? "1 3" : undefined}
            points={s.valeurs.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ")}
          />
        ))}
        {fins.map((s) => (
          <g key={s.id}>
            <circle cx={x(dernier)} cy={y(s.fin)} r={2.5} fill={s.couleur} />
            <text x={x(dernier) + 10} y={s.ty + 4} fontSize={11} fill="#0e0f12">
              <tspan fontWeight={600}>{chf(s.fin)}</tspan>
              <tspan fill="#8b8e98"> {s.nom.length > 18 ? `${s.nom.slice(0, 17)}…` : s.nom}</tspan>
            </text>
          </g>
        ))}
        {[0, 3, 6, 9].map((m) => (
          <text key={m} x={x(mois[m])} y={H - 4} fontSize={10.5} fill="#8b8e98">
            {MOIS_FRISE[m]}
          </text>
        ))}
      </svg>
      {inconnues.length > 0 && (
        <p className="text-[11.5px] text-faint mt-2">
          Non tracées, dépense inconnue tant qu&apos;une régie n&apos;a pas répondu : {inconnues.map((l) => l.nom).join(", ")}.
        </p>
      )}
    </>
  );
}
