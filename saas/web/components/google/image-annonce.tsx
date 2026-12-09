"use client";

import { useState } from "react";

// ── UNE IMAGE D'ANNONCE, À L'ADRESSE QUE GOOGLE REND ─────────────────────────
//
// Pulse ne copie pas encore les images Google dans son Storage : le choix du
// bucket public ou privé attend David (ticket 08 de la construction). L'image
// se lit donc à l'adresse que Google rend (`ImageDimension.url`), dont la doc
// ne dit ni qu'elle dure ni qu'elle expire. Si elle ne répond plus, une phrase
// le dit à sa place — jamais une image cassée, jamais une image de
// remplacement qui se lirait comme la vraie.
//
// Client pour le seul `onError` : le reste du panneau est rendu par le serveur.

export function ImageAnnonce({ url, className }: { url: string | null; className: string }) {
  const [perdue, setPerdue] = useState(false);
  if (!url || perdue) {
    return (
      <div className={`flex items-center justify-center bg-[#efeee9] px-3 text-center text-[12px] leading-snug text-faint ${className}`}>
        {url ? "Google ne fournit plus cette image" : "Image non disponible"}
      </div>
    );
  }
  return (
    <div className={`bg-[#efeee9] ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- l'optimiseur d'images demanderait d'autoriser le domaine de Google sans rien apporter ici. */}
      <img src={url} alt="" className="h-full w-full object-contain" loading="lazy" referrerPolicy="no-referrer" onError={() => setPerdue(true)} />
    </div>
  );
}
