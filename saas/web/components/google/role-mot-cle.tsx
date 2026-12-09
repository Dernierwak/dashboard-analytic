"use client";

import { useState, useTransition } from "react";
import { poserRole } from "@/app/google/actions-choix";
import { nomRole, ROLES, type RoleMotCle } from "@/lib/google/choix";

// ── LE MENU DU RÔLE, SUR LA LIGNE D'UN MOT-CLÉ ───────────────────────────────
//
// Ticket 15 : un seul rôle par mot-clé, « sans rôle » tant que personne ne l'a
// posé, choisi sur la ligne du mot-clé dans le tableau du cluster et dans la
// vue d'ensemble. La ligne se déplie au clic : le menu arrête le clic (et la
// touche Entrée) pour que choisir un rôle ne la déplie pas. La légende est le
// module d'information (`guide-clusters.tsx`) ; chaque option porte aussi la
// sienne en infobulle.
//
// Un membre en lecture seule voit le rôle posé, pas le menu (ADR 0009).

const SANS = "";

export function RoleMotCleMenu({
  campagne,
  motCle,
  role,
  peutEditer,
  poser,
}: {
  campagne: string;
  /** La clé du module Clusters (`texte [TYPE]`). */
  motCle: string;
  role: RoleMotCle | null;
  peutEditer: boolean;
  /** Prévient le module du rôle enregistré : les deux tableaux le lisent. */
  poser: (motCle: string, role: RoleMotCle | null) => void;
}) {
  const [enCours, demarrer] = useTransition();
  const [erreur, setErreur] = useState<string | null>(null);
  const arreter = (e: React.SyntheticEvent) => e.stopPropagation();

  if (!peutEditer)
    return role ? <span className="ml-2 rounded-full border border-line px-1.5 text-[10.5px] font-normal text-muted">{nomRole(role)}</span> : null;

  const choisir = (valeur: string) => {
    const nouveau = valeur === SANS ? null : (valeur as RoleMotCle);
    demarrer(async () => {
      setErreur(null);
      const r = await poserRole(campagne, motCle, nouveau);
      if (r.ok) poser(motCle, nouveau);
      else setErreur(r.message);
    });
  };

  return (
    <span className="ml-2 inline-flex items-center gap-1" onClick={arreter} onKeyDown={arreter}>
      <select
        aria-label="Rôle du mot-clé"
        title={erreur ?? "Rôle du mot-clé, posé par toi"}
        value={role ?? SANS}
        disabled={enCours}
        onChange={(e) => choisir(e.target.value)}
        className={`rounded-md border bg-white px-1 py-0 text-[11px] font-normal ${erreur ? "border-warn text-warn" : "border-line"} ${role ? "text-ink" : "text-muted"}`}
      >
        <option value={SANS}>sans rôle</option>
        {ROLES.map((r) => (
          <option key={r.cle} value={r.cle} title={r.sert}>
            {r.nom}
          </option>
        ))}
      </select>
      {erreur && (
        <span role="alert" className="text-[10.5px] font-normal text-warn">
          non enregistré
        </span>
      )}
    </span>
  );
}
