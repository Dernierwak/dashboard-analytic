"use client";

import { useState, useTransition } from "react";
import { poserObjectif } from "@/app/google/actions-choix";
import { LienGardeEtat } from "@/components/google/lien-garde-etat";
import { OBJECTIFS, phraseObjectif, type Objectif } from "@/lib/google/choix";
import { VUES, type Vue } from "@/lib/google/lecture";
import { lienGoogle, METRIQUES_DE_LA_VUE, type Params } from "@/lib/google/liens";

// ── LE BANDEAU D'OBJECTIF ────────────────────────────────────────────────────
//
// Ticket 15. Quand une campagne est choisie, il dit l'Objectif que
// l'utilisateur lui a posé et pourquoi la vue part de là (« Campagne de
// notoriété (objectif posé par toi) : la vue part de là ») ; si l'on a changé
// de vue depuis, il le rappelle et offre d'y revenir. Le choix de la campagne
// règle la vue (`choixCampagne`, `lib/google/liens.ts`) ; ce bandeau ne la
// change jamais de lui-même — poser un objectif ne déplace pas la page.
//
// Google ne donne pas l'objectif : sans objectif posé, le bandeau n'affirme
// rien, il offre seulement d'en poser un. Un membre en lecture seule ne voit
// pas le menu (ADR 0009 : « pas toi » s'absente), seulement l'objectif posé.

const SANS = "";

export function ObjectifCampagne({
  campagne,
  objectif,
  vue,
  params,
  peutEditer,
  illisible,
}: {
  /** L'ID de la campagne choisie au Bandeau. */
  campagne: string;
  objectif: Objectif | null;
  vue: Vue;
  params: Params;
  peutEditer: boolean;
  illisible: boolean;
}) {
  const [enCours, demarrer] = useTransition();
  const [erreur, setErreur] = useState<string | null>(null);

  if (illisible)
    return <p className="text-[12.5px] text-muted">L&apos;objectif de cette campagne n&apos;a pas pu être lu : la vue reste celle que tu as choisie.</p>;

  const phrase = phraseObjectif(objectif, vue);
  if (!phrase && !peutEditer) return null;

  const choisir = (valeur: string) =>
    demarrer(async () => {
      setErreur(null);
      const r = await poserObjectif(campagne, valeur === SANS ? null : (valeur as Objectif));
      if (!r.ok) setErreur(r.message);
    });

  return (
    <div className={`flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl border border-line bg-white px-4 py-2.5 text-[13px] ${enCours ? "opacity-70" : ""}`}>
      {phrase ? (
        <p className="min-w-0 text-ink">
          {phrase.phrase}
          {phrase.cas === "rappel" && (
            <>
              {" "}
              <LienGardeEtat href={lienGoogle(params, { vue: phrase.objectif, ...METRIQUES_DE_LA_VUE })} className="text-brand underline-offset-2 hover:underline">
                Revenir à la vue {VUES[phrase.objectif].titre}
              </LienGardeEtat>
            </>
          )}
        </p>
      ) : (
        <p className="min-w-0 text-muted">Aucun objectif posé pour cette campagne. Google ne le donne pas : si tu en poses un, il règlera la vue quand tu choisiras cette campagne.</p>
      )}
      {peutEditer && (
        <label className="ml-auto flex shrink-0 items-center gap-2 text-[12.5px] text-muted">
          Objectif
          <select
            value={objectif ?? SANS}
            disabled={enCours}
            onChange={(e) => choisir(e.target.value)}
            className="rounded-md border border-line bg-white px-2 py-1 text-[12.5px] text-ink"
          >
            <option value={SANS}>sans objectif</option>
            {OBJECTIFS.map((o) => (
              <option key={o} value={o}>
                {VUES[o].titre}
              </option>
            ))}
          </select>
        </label>
      )}
      {erreur && (
        <p role="alert" className="w-full text-[12.5px] text-warn">
          {erreur}
        </p>
      )}
    </div>
  );
}
