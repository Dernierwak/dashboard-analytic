"use client";

// LE PLAN — la frise de l'année (carte `.scratch/budget/map.md` § La page,
// rang 3) et les Non rangées (rang 4). Chaque Poste est une barre qu'on tire et
// déplace ; ses Campagnes dessous, barres FIXES aux dates déclarées chez la
// plateforme (aucune date de Campagne ne s'écrit dans Pulse). Mise en page et
// gestes : variante « Tiroir » du prototype validé le 2026-12-07.
//
// Un invité lit tout et ne touche à rien : ni champ, ni poignée, ni bouton —
// pas seulement désactivés, absents. La base refuserait de toute façon
// (`peut_editer`), mais un bouton qui répond « refusé » fait croire à une panne.

import { useEffect, useRef, useState } from "react";
import {
  creerPoste,
  modifierPoste,
  rangerCampagne,
  retirerCampagne,
  supprimerPoste,
} from "@/app/actions-budget";
import {
  chf,
  fmtEcart,
  jourCourt,
  rangeable,
  type Alerte,
  type LectureCampagne,
  type LecturePlan,
  type LecturePoste,
} from "@/lib/budget/plan";
import {
  COULEUR_NON_RANGEES,
  couleurPoste,
  debutsDeMois,
  jourDuRang,
  joursDansAnnee,
  MOIS_FRISE,
  rangDuJour,
} from "@/lib/budget/frise";
import { Montant, Pastille, PointAlerte, TexteAlerte, usePlanCtx } from "@/components/budget/commun";

const COL_GAUCHE = "grid-cols-[minmax(0,1fr)_84px_84px_84px]";
const LIGNE = "grid grid-cols-[500px_minmax(380px,1fr)]";

function useEchelle() {
  const { annee } = usePlanCtx();
  const n = joursDansAnnee(annee);
  return {
    n,
    rang: (iso: string) => rangDuJour(annee, iso),
    iso: (r: number) => jourDuRang(annee, r),
    pct: (r: number) => `${(r / n) * 100}%`,
  };
}

export function LePlan({ lecture, aujourdhui }: { lecture: LecturePlan; aujourdhui: string | null }) {
  const { focus, peutEditer, annee, prochainPassage } = usePlanCtx();
  const toutReplie = lecture.postes.length > 0 && lecture.postes.every((p) => focus.replies.has(p.id));
  return (
    <section className="mb-12">
      <div className="flex items-end justify-between mb-4 gap-4 flex-wrap">
        <div>
          <h2 className="font-serif text-[22px] text-ink leading-none">Le plan</h2>
          <p className="text-[12px] text-faint mt-1.5">
            Écart entre Allocation et planifié : neutre jusqu&apos;à ±10 % (tolérance 10 %).
          </p>
        </div>
        <div className="flex items-center gap-2">
          {lecture.postes.length > 0 && (
            <button
              onClick={() => focus.setReplies(toutReplie ? new Set() : new Set(lecture.postes.map((p) => p.id)))}
              className="text-[12.5px] text-muted hover:text-ink px-2.5 py-1.5 rounded-lg hover:bg-ink/[0.04]"
            >
              {toutReplie ? "Tout déplier" : "Tout replier"}
            </button>
          )}
          {peutEditer && <NouveauPoste />}
        </div>
      </div>
      {lecture.releveLe === null && (
        <p className="text-[12.5px] text-muted bg-canvas border border-line rounded-xl px-4 py-3 mb-4 max-w-[80ch]">
          Pulse n&apos;a encore relevé aucun budget posé chez Meta ou Google : le planifié de chaque
          campagne reste inconnu — pas zéro — jusqu&apos;au prochain passage, le {prochainPassage}.
        </p>
      )}
      <div className="bg-white border border-line rounded-2xl overflow-x-auto">
        <div className="min-w-[880px]">
          <div className={`${LIGNE} h-10 border-b border-line`}>
            <div className={`grid ${COL_GAUCHE} items-end pb-2 px-4 text-[11.5px] text-faint`}>
              <span>Poste</span>
              <span className="text-right pr-1.5">Alloué</span>
              <span className="text-right">Planifié</span>
              <span className="text-right">Dépensé</span>
            </div>
            <div className="relative mr-4">
              <EnteteFrise aujourdhui={aujourdhui} />
            </div>
          </div>
          {lecture.postes.length === 0 && (
            <div className="px-6 py-8 text-[13px] text-muted max-w-[62ch]">
              {peutEditer
                ? `Ton plan ${annee} n'a pas encore de Poste. Crée le premier avec « Nouveau Poste » : un nom, une Allocation, des dates — les campagnes s'y rangent ensuite.`
                : `Le plan ${annee} n'a pas encore de Poste.`}
            </div>
          )}
          {lecture.postes.map((p, i) => (
            <BlocPoste key={p.id} p={p} couleur={couleurPoste(i)} lecture={lecture} aujourdhui={aujourdhui} />
          ))}
          <BlocNonRangees lecture={lecture} aujourdhui={aujourdhui} />
        </div>
      </div>
    </section>
  );
}

function Grille({ aujourdhui }: { aujourdhui: string | null }) {
  const { annee } = usePlanCtx();
  const e = useEchelle();
  return (
    <div className="absolute inset-0 pointer-events-none">
      {debutsDeMois(annee).map((d, m) => (
        <div key={m} className={`absolute top-0 bottom-0 border-l ${m % 3 === 0 ? "border-ink/[0.07]" : "border-ink/[0.03]"}`} style={{ left: e.pct(d) }} />
      ))}
      {aujourdhui && <div className="absolute top-0 bottom-0 w-px bg-ink/25" style={{ left: e.pct(e.rang(aujourdhui)) }} />}
    </div>
  );
}

function EnteteFrise({ aujourdhui }: { aujourdhui: string | null }) {
  const { annee } = usePlanCtx();
  const e = useEchelle();
  return (
    <div className="relative h-full">
      {debutsDeMois(annee).map((d, m) => (
        <span key={m} className="absolute bottom-2 text-[11px] text-faint pl-1.5" style={{ left: e.pct(d) }}>
          {MOIS_FRISE[m]}
        </span>
      ))}
      {aujourdhui && (
        <span
          className="absolute top-1.5 -translate-x-1/2 text-[10px] font-medium text-white bg-ink/70 rounded px-1.5 py-[1px]"
          style={{ left: e.pct(e.rang(aujourdhui)) }}
        >
          Aujourd&apos;hui
        </span>
      )}
    </div>
  );
}

type Geste = "deplacer" | "debut" | "fin";

function BarrePoste({ p, couleur }: { p: LecturePoste; couleur: string }) {
  const { peutEditer, enr, annee } = usePlanCtx();
  const e = useEchelle();
  const ref = useRef<HTMLDivElement>(null);
  const glisse = useRef<{ x: number; geste: Geste; d0: number; f0: number; w: number } | null>(null);
  const [apercu, setApercu] = useState<{ d: number; f: number } | null>(null);
  const d0 = e.rang(p.debut);
  const f0 = e.rang(p.fin);
  // Les nouvelles dates arrivent du serveur : l'aperçu du geste n'a plus lieu d'être.
  useEffect(() => setApercu(null), [p.debut, p.fin]);
  const d = apercu?.d ?? d0;
  const f = apercu?.f ?? f0;
  // Le Poste couvre toujours ses Campagnes : il ne se resserre pas en deçà
  // (`CONTEXT.md`, Poste). Le plancher vient de la lecture, pas de l'écran.
  const plD = p.plancher.debut ? e.rang(p.plancher.debut) : null;
  const plF = p.plancher.fin ? e.rang(p.plancher.fin) : null;

  const presser = (geste: Geste) => (ev: React.PointerEvent) => {
    if (!peutEditer) return;
    ev.preventDefault();
    ev.stopPropagation();
    glisse.current = { x: ev.clientX, geste, d0: d, f0: f, w: ref.current!.parentElement!.getBoundingClientRect().width };
    ref.current!.setPointerCapture(ev.pointerId);
    setApercu({ d, f });
  };
  const bouger = (ev: React.PointerEvent) => {
    const g = glisse.current;
    if (!g) return;
    let dd = Math.round(((ev.clientX - g.x) / g.w) * e.n);
    if (g.geste === "deplacer") {
      dd = Math.max(dd, -g.d0, plF !== null ? plF - g.f0 : -Infinity);
      dd = Math.min(dd, e.n - 1 - g.f0, plD !== null ? plD - g.d0 : Infinity);
      setApercu({ d: g.d0 + dd, f: g.f0 + dd });
    } else if (g.geste === "debut") {
      setApercu({ d: Math.max(0, Math.min(g.d0 + dd, Math.min(g.f0, plD ?? g.f0))), f: g.f0 });
    } else {
      setApercu({ d: g.d0, f: Math.min(e.n - 1, Math.max(g.f0 + dd, Math.max(g.d0, plF ?? g.d0))) });
    }
  };
  const lacher = () => {
    const g = glisse.current;
    glisse.current = null;
    if (!g || !apercu) return;
    if (apercu.d === g.d0 && apercu.f === g.f0) {
      setApercu(null);
      return;
    }
    const debut = e.iso(apercu.d);
    const fin = e.iso(apercu.f);
    enr.lancer(
      () => modifierPoste(p.id, { debut, fin }),
      `${p.nom} : du ${jourCourt(debut, annee)} au ${jourCourt(fin, annee)}.`,
      (ok) => !ok && setApercu(null)
    );
  };
  const enGeste = glisse.current !== null;
  const largeur = ((f - d + 1) / e.n) * 100;
  return (
    <div
      ref={ref}
      onPointerMove={bouger}
      onPointerUp={lacher}
      onPointerCancel={lacher}
      onPointerDown={presser("deplacer")}
      className={`absolute top-1/2 -translate-y-1/2 h-[22px] rounded-[6px] select-none touch-none flex items-center group transition-shadow ${
        peutEditer ? "cursor-grab active:cursor-grabbing" : ""
      } ${enGeste ? "shadow-[0_0_0_3px_rgba(14,15,18,0.12)]" : peutEditer ? "hover:shadow-[0_0_0_3px_rgba(14,15,18,0.06)]" : ""}`}
      style={{ left: e.pct(d), width: e.pct(f - d + 1), background: couleur }}
      title={`${jourCourt(e.iso(d), annee)} – ${jourCourt(e.iso(f), annee)}${p.etendu ? " (étendu par une campagne)" : ""}`}
    >
      {peutEditer && (
        <span onPointerDown={presser("debut")} className="absolute -left-0.5 top-0 bottom-0 w-2.5 cursor-ew-resize flex items-center justify-center">
          <span className="h-2.5 w-[2px] rounded bg-white/0 group-hover:bg-white/80" />
        </span>
      )}
      {largeur > 9 && (
        <span className="px-2.5 text-[11px] font-medium text-white/95 truncate pointer-events-none">
          {jourCourt(e.iso(d), annee)} – {jourCourt(e.iso(f), annee)}
        </span>
      )}
      {peutEditer && (
        <span onPointerDown={presser("fin")} className="absolute -right-0.5 top-0 bottom-0 w-2.5 cursor-ew-resize flex items-center justify-center">
          <span className="h-2.5 w-[2px] rounded bg-white/0 group-hover:bg-white/80" />
        </span>
      )}
      {enGeste && (
        <span className="absolute -top-7 left-0 whitespace-nowrap text-[11px] tabular-nums bg-ink text-white px-2 py-0.5 rounded-md shadow">
          {jourCourt(e.iso(d), annee)} → {jourCourt(e.iso(f), annee)}
        </span>
      )}
    </div>
  );
}

function BarreCampagne({ c, couleur }: { c: LectureCampagne; couleur: string }) {
  const { annee } = usePlanCtx();
  const e = useEchelle();
  // Aucune date déclarée connue (pas de relevé) : rien à dessiner plutôt
  // qu'une barre inventée.
  if (!c.debut) return null;
  const avant = c.debut < `${annee}-01-01`;
  const apres = c.fin !== null && c.fin > `${annee}-12-31`;
  const debut = avant ? 0 : e.rang(c.debut);
  const fin = c.fin === null || apres ? e.n - 1 : e.rang(c.fin);
  if (fin < 0 || debut > e.n - 1) return null;
  // Sans fin : la barre s'estompe vers la droite ; lancée avant l'année : elle
  // arrive estompée par la gauche.
  const fond =
    c.fin === null
      ? `linear-gradient(to right, ${couleur}, ${couleur}00)`
      : avant
        ? `linear-gradient(to left, ${couleur}, ${couleur}22)`
        : couleur;
  return (
    <div
      className="absolute top-1/2 -translate-y-1/2 h-[5px] rounded-full opacity-70"
      style={{ left: e.pct(debut), width: e.pct(fin - debut + 1), background: fond }}
      title={`${avant ? "Depuis le " : ""}${jourCourt(c.debut, annee)} – ${c.fin === null ? "sans date de fin" : jourCourt(c.fin, annee)}`}
    />
  );
}

function CellulePlanifie({ p, onInconnue }: { p: LecturePoste; onInconnue: () => void }) {
  if (!p.campagnes.length) return <span className="text-faint">—</span>;
  const hors = p.horsTolerance && p.ecart !== null;
  const ton = hors ? (p.ecart! > 0 ? "text-neg" : "text-warn") : "text-ink";
  const titre =
    p.ecart === null
      ? "Planifié incomplet : une campagne ne se compte pas"
      : `${fmtEcart(p.ecart)} face à l'Allocation, tolérance 10 %`;
  return (
    <span className={`tabular-nums ${ton}`} title={titre}>
      {p.inconnues === p.campagnes.length ? <span className="text-faint">—</span> : chf(p.planifie)}
      {p.inconnues > 0 && (
        <button
          onClick={onInconnue}
          aria-label="Voir la campagne qui ne se compte pas"
          title="Voir la campagne qui ne se compte pas"
          className="ml-1 inline-grid place-items-center h-4 w-4 rounded-full bg-warn/15 text-warn text-[10px] font-bold align-[1px] hover:bg-warn hover:text-white transition-colors"
        >
          ?
        </button>
      )}
    </span>
  );
}

function BlocPoste({ p, couleur, lecture, aujourdhui }: { p: LecturePoste; couleur: string; lecture: LecturePlan; aujourdhui: string | null }) {
  const { focus, peutEditer, enr } = usePlanCtx();
  const ouvert = !focus.replies.has(p.id);
  const alertes = lecture.alertes.filter((a) => a.posteId === p.id);
  const marque = focus.marque === `poste-${p.id}`;
  return (
    <div className="border-b border-line last:border-b-0">
      <div id={`poste-${p.id}`} className={`${LIGNE} h-[60px] group/poste transition-colors duration-700 ${marque ? "bg-warn/10" : "hover:bg-ink/[0.015]"}`}>
        <div className={`grid ${COL_GAUCHE} items-center px-4`}>
          <span className="relative flex items-center gap-2 min-w-0">
            <button onClick={() => focus.basculer(p.id)} aria-expanded={ouvert} className="flex items-center gap-2.5 min-w-0 text-left">
              <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden className={`shrink-0 text-faint transition-transform ${ouvert ? "rotate-90" : ""}`}>
                <path d="M3 1.5 6.5 5 3 8.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
              <span className="h-3 w-3 rounded-[3px] shrink-0" style={{ background: couleur }} />
              <span className="min-w-0">
                <span className="flex items-center gap-2">
                  <span className="text-[14px] font-semibold text-ink truncate">{p.nom}</span>
                  {alertes.length > 0 && <PointAlerte ton={alertes.some((a) => a.ton === "neg") ? "neg" : "warn"} />}
                </span>
                <span className="block text-[11.5px] text-faint">
                  {p.campagnes.length === 0 ? "Aucune campagne" : `${p.campagnes.length} campagne${p.campagnes.length > 1 ? "s" : ""}`}
                </span>
              </span>
            </button>
            {peutEditer && (
              <button
                onClick={() => {
                  if (!window.confirm(`Supprimer le Poste « ${p.nom} » ? Ses campagnes reviennent dans les Non rangées.`)) return;
                  enr.lancer(() => supprimerPoste(p.id), `Poste « ${p.nom} » supprimé.`);
                }}
                className="absolute right-1 top-1/2 -translate-y-1/2 bg-white rounded px-1.5 py-0.5 text-[11px] text-faint hover:text-neg opacity-0 group-hover/poste:opacity-100 focus:opacity-100"
              >
                Supprimer
              </button>
            )}
          </span>
          <span className="text-right">
            {peutEditer ? (
              <Montant
                libelle={`Allocation de ${p.nom}, en CHF`}
                valeur={p.allocation}
                onValider={(n) => enr.lancer(() => modifierPoste(p.id, { allocation: n }), `Allocation de ${p.nom} : ${chf(n)} CHF.`)}
              />
            ) : (
              <span className="text-[13px] tabular-nums text-ink pr-1.5">{chf(p.allocation)}</span>
            )}
          </span>
          <span className="text-right text-[13px]">
            <CellulePlanifie
              p={p}
              onInconnue={() => {
                const c = p.campagnes.find((x) => x.planifie.valeur === null);
                if (c) focus.aller({ posteId: p.id, campagneCle: c.cle });
              }}
            />
          </span>
          <span className="text-right text-[13px] tabular-nums text-ink">
            {p.depense === null ? <span className="text-faint" title="Une régie n'a pas répondu">—</span> : p.campagnes.length === 0 ? <span className="text-faint">—</span> : chf(p.depense)}
          </span>
        </div>
        <div className="relative mr-4">
          <Grille aujourdhui={aujourdhui} />
          <BarrePoste p={p} couleur={couleur} />
        </div>
      </div>
      {ouvert && (
        <div className="pb-2">
          {p.campagnes.map((c) => (
            <LigneCampagne key={c.cle} c={c} couleur={couleur} lecture={lecture} aujourdhui={aujourdhui} retirable />
          ))}
          {peutEditer && (
            <div className="pl-[62px] h-8 flex items-center">
              <AjouterCampagne posteId={p.id} lecture={lecture} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function LigneCampagne({
  c,
  couleur,
  lecture,
  aujourdhui,
  retirable,
  enPied,
}: {
  c: LectureCampagne;
  couleur: string;
  lecture: LecturePlan;
  aujourdhui: string | null;
  retirable?: boolean;
  enPied?: React.ReactNode;
}) {
  const { focus, peutEditer, enr, annee } = usePlanCtx();
  const alerte = lecture.alertes.find((a) => a.campagneCle === c.cle && !a.id.startsWith("etendu-"));
  const marque = focus.marque === `camp-${c.cle}`;
  return (
    <div id={`camp-${c.cle}`} className={`${LIGNE} h-9 group transition-colors duration-700 ${marque ? "bg-warn/10" : "hover:bg-ink/[0.015]"}`}>
      <div className={`grid ${COL_GAUCHE} items-center px-4`}>
        {/* Les gestes au survol se posent PAR-DESSUS la fin du nom : en flux,
            même invisibles, ils prenaient sa largeur et un nom tronqué tombait
            à zéro caractère (vu sur la page de contrôle, Non rangées). */}
        <span className="relative flex items-center gap-2 pl-[38px] min-w-0">
          <Pastille c={c} />
          <span className="text-[12.5px] text-muted truncate" title={c.nom}>{c.nom}</span>
          {alerte && <PointAlerte ton={alerte.ton} />}
          {retirable && peutEditer && (
            <button
              onClick={() =>
                enr.lancer(
                  () => retirerCampagne({ annee, channel: c.channel, campaignId: c.campaignId }),
                  `${c.nom} est revenue dans les Non rangées.`
                )
              }
              className="absolute right-1 top-1/2 -translate-y-1/2 bg-white rounded px-1.5 py-0.5 text-[11px] text-faint hover:text-ink opacity-0 group-hover:opacity-100 focus:opacity-100"
            >
              Retirer
            </button>
          )}
          {enPied}
        </span>
        <span />
        <span className="text-right text-[12.5px] tabular-nums text-muted">
          {c.planifie.valeur !== null ? chf(c.planifie.valeur) : <BulleInconnue c={c} alerte={alerte} />}
        </span>
        <span className="text-right text-[12.5px] tabular-nums text-muted">
          {c.depense === null ? <span className="text-faint" title="Une régie n'a pas répondu">—</span> : chf(c.depense)}
        </span>
      </div>
      <div className="relative mr-4">
        <Grille aujourdhui={aujourdhui} />
        <BarreCampagne c={c} couleur={couleur} />
      </div>
    </div>
  );
}

function BulleInconnue({ c, alerte }: { c: LectureCampagne; alerte?: Alerte }) {
  const { prochainPassage } = usePlanCtx();
  const [ouvert, setOuvert] = useState(false);
  return (
    <span className="relative">
      <button
        onClick={() => setOuvert((o) => !o)}
        aria-label={`Pourquoi le planifié de ${c.nom} est inconnu`}
        aria-expanded={ouvert}
        className="inline-grid place-items-center h-4 w-4 rounded-full bg-warn/15 text-warn text-[10px] font-bold hover:bg-warn hover:text-white transition-colors"
      >
        ?
      </button>
      {ouvert && (
        <>
          <span className="fixed inset-0 z-30" onClick={() => setOuvert(false)} />
          <span className="absolute right-0 top-6 z-40 w-[290px] text-left bg-white border border-line rounded-xl shadow-[0_12px_32px_-8px_rgba(14,15,18,0.2)] p-3.5 block whitespace-normal">
            {alerte ? (
              <TexteAlerte a={alerte} prochainPassage={prochainPassage} />
            ) : (
              // Aucun budget relevé pour elle : rien que le client puisse
              // régler, donc pas de point dans « À régler » — mais une raison.
              <>
                <span className="block text-[13px] text-ink">
                  <span className="font-semibold">{c.nom}</span>
                  <span className="text-muted"> n&apos;a pas de budget relevé</span>
                </span>
                <span className="block text-[12px] text-muted mt-1 leading-snug">
                  Pulse lit le budget posé chez {c.channel === "meta" ? "Meta" : "Google"} à chaque passage : le
                  dernier relevé ne contient pas cette campagne, son planifié reste inconnu.
                </span>
                <span className="block text-[11px] text-faint mt-1">Prochain passage le {prochainPassage}.</span>
              </>
            )}
          </span>
        </>
      )}
    </span>
  );
}

function BlocNonRangees({ lecture, aujourdhui }: { lecture: LecturePlan; aujourdhui: string | null }) {
  const { annee, peutEditer } = usePlanCtx();
  const nr = lecture.nonRangees;
  const aucune = nr.campagnes.length === 0 && lecture.postes.every((p) => p.campagnes.length === 0);
  return (
    <div className="bg-canvas/70 border-t border-line">
      <div className={`${LIGNE} h-[52px]`}>
        <div className={`grid ${COL_GAUCHE} items-center px-4`}>
          <span className="flex items-center gap-2.5 pl-[20px]">
            <span className="h-3 w-3 rounded-[3px] border border-dashed border-faint" />
            <span>
              <span className="block text-[14px] font-semibold text-muted">Non rangées</span>
              <span className="block text-[11.5px] text-faint">Comptent dans l&apos;Enveloppe</span>
            </span>
          </span>
          <span />
          <span />
          <span className="text-right text-[13px] tabular-nums text-ink">
            {nr.depense === null ? <span className="text-faint">—</span> : chf(nr.depense)}
          </span>
        </div>
        <div />
      </div>
      {nr.campagnes.map((c) => (
        <LigneCampagne
          key={c.cle}
          c={c}
          couleur={COULEUR_NON_RANGEES}
          lecture={lecture}
          aujourdhui={aujourdhui}
          enPied={peutEditer && rangeable(c) && lecture.postes.length > 0 ? <RangerDans c={c} lecture={lecture} /> : undefined}
        />
      ))}
      {nr.campagnes.length === 0 && (
        <p className="text-[12px] text-faint pl-[62px] pb-3">
          {aucune ? `Aucune campagne Meta ou Google en ${annee} pour l'instant.` : `Toutes les campagnes de ${annee} sont rangées.`}
        </p>
      )}
    </div>
  );
}

// ── Les gestes ──────────────────────────────────────────────────────────────

function AjouterCampagne({ posteId, lecture }: { posteId: string; lecture: LecturePlan }) {
  const { enr, annee } = usePlanCtx();
  const [ouvert, setOuvert] = useState(false);
  // Seules les Non rangées sont proposées : une Campagne déjà rangée ne l'est
  // jamais deux fois (et la base le refuserait, ticket 01).
  const libres = lecture.nonRangees.campagnes.filter(rangeable);
  return (
    <div className="relative">
      <button onClick={() => setOuvert((o) => !o)} aria-expanded={ouvert} className="text-[12px] text-faint hover:text-ink flex items-center gap-1.5">
        <span className="text-[14px] leading-none" aria-hidden>+</span> Ajouter une campagne
      </button>
      {ouvert && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOuvert(false)} />
          <div className="absolute z-40 mt-1.5 left-0 w-[360px] max-h-[320px] overflow-y-auto bg-white border border-line rounded-xl shadow-[0_12px_32px_-8px_rgba(14,15,18,0.18)] p-1.5">
            {libres.length === 0 ? (
              <p className="text-[12.5px] text-faint p-2.5">Toutes les campagnes sont déjà rangées.</p>
            ) : (
              libres.map((c) => (
                <button
                  key={c.cle}
                  onClick={() => {
                    setOuvert(false);
                    enr.lancer(() => rangerCampagne({ posteId, channel: c.channel, campaignId: c.campaignId }), `${c.nom} rangée.`);
                  }}
                  className="w-full text-left flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-canvas"
                >
                  <Pastille c={c} />
                  <span className="text-[13px] text-ink truncate flex-1">{c.nom}</span>
                  <span className="text-[11px] text-faint whitespace-nowrap tabular-nums">
                    {c.debut ? jourCourt(c.debut, annee) : "?"} – {c.fin === null ? "…" : jourCourt(c.fin, annee)}
                  </span>
                </button>
              ))
            )}
          </div>
        </>
      )}
    </div>
  );
}

function RangerDans({ c, lecture }: { c: LectureCampagne; lecture: LecturePlan }) {
  const { enr } = usePlanCtx();
  return (
    <select
      value=""
      aria-label={`Ranger ${c.nom} dans un Poste`}
      onChange={(e) => {
        const posteId = e.target.value;
        const nom = lecture.postes.find((p) => p.id === posteId)?.nom;
        if (posteId) enr.lancer(() => rangerCampagne({ posteId, channel: c.channel, campaignId: c.campaignId }), `${c.nom} rangée dans ${nom}.`);
      }}
      className="absolute right-1 top-1/2 -translate-y-1/2 text-[11.5px] text-muted bg-white border border-line rounded-md px-1.5 py-0.5 hover:border-ink/30 opacity-0 group-hover:opacity-100 focus:opacity-100"
    >
      <option value="">Ranger…</option>
      {lecture.postes.map((p) => (
        <option key={p.id} value={p.id}>
          {p.nom}
        </option>
      ))}
    </select>
  );
}

function NouveauPoste() {
  const { enr, annee } = usePlanCtx();
  const [ouvert, setOuvert] = useState(false);
  const [nom, setNom] = useState("");
  const [alloc, setAlloc] = useState("");
  const [du, setDu] = useState("");
  const [au, setAu] = useState("");
  const pret = nom.trim() && du && au && du <= au && du >= `${annee}-01-01` && au <= `${annee}-12-31`;
  const champ = "text-[13px] text-ink border border-line rounded-lg px-2.5 py-1.5 bg-white outline-none focus:ring-1 focus:ring-ink/20";
  return (
    <div className="relative">
      <button onClick={() => setOuvert((o) => !o)} aria-expanded={ouvert} className="text-[12.5px] font-medium text-white bg-ink hover:bg-ink/85 rounded-lg px-3 py-1.5">
        Nouveau Poste
      </button>
      {ouvert && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOuvert(false)} />
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!pret) return;
              const n = nom.trim();
              enr.lancer(
                () => creerPoste({ annee, nom: n, allocation: Number(alloc.replace(/[^\d]/g, "")) || 0, debut: du, fin: au }),
                `Poste « ${n} » créé.`,
                (ok) => {
                  if (!ok) return;
                  setOuvert(false);
                  setNom("");
                  setAlloc("");
                  setDu("");
                  setAu("");
                }
              );
            }}
            className="absolute right-0 z-40 mt-2 w-[320px] bg-white border border-line rounded-xl shadow-[0_12px_32px_-8px_rgba(14,15,18,0.18)] p-4 space-y-3"
          >
            <input autoFocus aria-label="Nom du Poste" value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Nom du Poste, par ex. Winter" className={`${champ} w-full`} />
            <div className="flex items-center gap-2">
              <input inputMode="numeric" aria-label="Allocation, en CHF" value={alloc} onChange={(e) => setAlloc(e.target.value)} placeholder="Allocation" className={`${champ} flex-1 tabular-nums`} />
              <span className="text-[12px] text-faint">CHF</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input type="date" aria-label="Début" min={`${annee}-01-01`} max={`${annee}-12-31`} value={du} onChange={(e) => setDu(e.target.value)} className={champ} />
              <input type="date" aria-label="Fin" min={`${annee}-01-01`} max={`${annee}-12-31`} value={au} onChange={(e) => setAu(e.target.value)} className={champ} />
            </div>
            <button type="submit" disabled={!pret || enr.pending} className="w-full text-[13px] font-medium bg-ink text-white rounded-lg py-2 disabled:opacity-25">
              Créer le Poste
            </button>
          </form>
        </>
      )}
    </div>
  );
}
