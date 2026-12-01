"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { useFermeture } from "@/components/meta/bandeau";
import { definirVueParDefaut, enregistrerVue, renommerVue, supprimerVue, type ReponseVue } from "@/app/google/actions-vues";
import { CHEMIN_GOOGLE, type Params } from "@/lib/google/liens";
import { LIEN_SANS_FILTRE, NOM_MAX } from "@/lib/google/vues";
import type { VuesGoogle } from "@/lib/google/vues-donnees";

// ── LES VUES ENREGISTRÉES ────────────────────────────────────────────────────
//
// Sous le Bandeau : les filtres de la page gardés sous un nom (`lib/google/
// vues.ts`). Une puce = une vue ; cliquer l'applique, la puce active est
// pleine. La vue par défaut s'ouvre seule sur `/google` nu ; « Sans filtre »
// est l'échappatoire.
//
// Renommer, supprimer, « par défaut » se font sur la vue ACTIVE, par son menu :
// on gère ce qu'on a sous les yeux, jamais une puce qu'on n'a pas ouverte.
// Un invité en lecture voit et applique les vues, sans aucun bouton d'écriture
// — la base le refuserait de toute façon (`partage_*`, section 3nonies).

const PUCE = "inline-flex h-8 max-w-[240px] min-w-0 items-center gap-1.5 rounded-full border px-3 text-[13px] transition-colors";
const PUCE_ACTIVE = "border-ink bg-ink text-white";
const PUCE_REPOS = "border-line bg-white text-ink hover:border-ink/40";
const BOUTON = "h-8 rounded-full px-3 text-[13px] text-muted hover:text-ink disabled:cursor-not-allowed disabled:opacity-50";

export function VuesEnregistrees({ vues, params }: { vues: VuesGoogle; params: Params }) {
  const [saisie, setSaisie] = useState<{ mode: "nouvelle" } | { mode: "renommer"; id: string } | null>(null);
  const [nom, setNom] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  const [enCours, demarrer] = useTransition();
  const zoneMenu = useRef<HTMLDivElement>(null);
  useFermeture(menu, () => setMenu(false), [zoneMenu]);

  const active = vues.vues.find((v) => v.id === vues.active) ?? null;
  const aUnDefaut = vues.vues.some((v) => v.parDefaut);

  function lancer(geste: () => Promise<ReponseVue>, apres?: () => void) {
    setMessage(null);
    setMenu(false);
    demarrer(async () => {
      const r = await geste();
      if (!r.ok) return setMessage(r.message);
      setSaisie(null);
      setNom("");
      apres?.();
    });
  }

  function valider(e: React.FormEvent) {
    e.preventDefault();
    if (!saisie) return;
    lancer(() => (saisie.mode === "nouvelle" ? enregistrerVue(nom, params) : renommerVue(saisie.id, nom)));
  }

  if (vues.illisible)
    return <p className="mt-3 text-[13px] text-muted">Les vues enregistrées n&apos;ont pas pu être lues. Les chiffres de la page, eux, ne sont pas touchés.</p>;

  // Pourquoi le bouton est éteint, dit plutôt que deviné.
  const raisonEteint = vues.sansFiltre
    ? "Aucun filtre posé : rien à enregistrer."
    : active
      ? `Ces filtres sont déjà la vue « ${active.nom} ».`
      : null;

  return (
    <section aria-label="Vues enregistrées" className="mt-3 flex min-w-0 flex-wrap items-center gap-2">
      <span className="text-[12px] text-faint">Vues</span>
      {/* Sans vue par défaut, `/google` nu EST la page sans filtre. */}
      <Link
        href={aUnDefaut ? LIEN_SANS_FILTRE : CHEMIN_GOOGLE}
        aria-current={vues.sansFiltre ? "page" : undefined}
        className={`${PUCE} ${vues.sansFiltre ? PUCE_ACTIVE : PUCE_REPOS}`}
      >
        Sans filtre
      </Link>

      {vues.vues.map((v) => (
        <Link
          key={v.id}
          href={v.lien}
          aria-current={v.id === vues.active ? "page" : undefined}
          title={v.parDefaut ? `${v.nom} — s'ouvre par défaut` : v.nom}
          className={`${PUCE} ${v.id === vues.active ? PUCE_ACTIVE : PUCE_REPOS}`}
        >
          <span className="min-w-0 truncate">{v.nom}</span>
          {v.parDefaut && (
            <span aria-label="par défaut" className={v.id === vues.active ? "text-white/70" : "text-faint"}>
              · défaut
            </span>
          )}
        </Link>
      ))}

      {vues.vues.length === 0 && !vues.peutEditer && <span className="text-[13px] text-muted">Aucune vue enregistrée sur ce compte.</span>}

      {vues.peutEditer && active && !saisie && (
        <div ref={zoneMenu} className="relative">
          <button
            type="button"
            aria-haspopup="menu"
            aria-expanded={menu}
            aria-label={`Gérer la vue « ${active.nom} »`}
            onClick={() => setMenu((o) => !o)}
            className={BOUTON}
          >
            •••
          </button>
          <div
            role="menu"
            hidden={!menu}
            className="absolute left-0 top-[calc(100%+6px)] z-40 w-56 rounded-2xl border border-line bg-white p-1.5 shadow-[0_20px_50px_rgba(14,15,18,0.16)]"
          >
            <ElementMenu
              onClick={() => {
                setMenu(false);
                setNom(active.nom);
                setSaisie({ mode: "renommer", id: active.id });
              }}
            >
              Renommer
            </ElementMenu>
            <ElementMenu onClick={() => lancer(() => definirVueParDefaut(active.parDefaut ? null : active.id))}>
              {active.parDefaut ? "Ne plus ouvrir par défaut" : "Ouvrir par défaut"}
            </ElementMenu>
            <ElementMenu
              danger
              onClick={() => {
                if (window.confirm(`Supprimer la vue « ${active.nom} » ? Les chiffres ne sont pas touchés.`)) lancer(() => supprimerVue(active.id));
              }}
            >
              Supprimer
            </ElementMenu>
          </div>
        </div>
      )}

      {vues.peutEditer && !saisie && (
        <button
          type="button"
          disabled={raisonEteint !== null || enCours}
          title={raisonEteint ?? undefined}
          onClick={() => {
            setMessage(null);
            setNom("");
            setSaisie({ mode: "nouvelle" });
          }}
          className={BOUTON}
        >
          + Enregistrer cette vue
        </button>
      )}

      {saisie && (
        <form onSubmit={valider} className="flex min-w-0 items-center gap-2">
          <input
            autoFocus
            value={nom}
            maxLength={NOM_MAX}
            onChange={(e) => setNom(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && setSaisie(null)}
            placeholder="Nom de la vue"
            aria-label={saisie.mode === "nouvelle" ? "Nom de la nouvelle vue" : "Nouveau nom de la vue"}
            className="h-8 w-56 min-w-0 rounded-full border border-line bg-white px-3 text-[13px] text-ink outline-none placeholder:text-faint focus:border-ink/50"
          />
          <button type="submit" disabled={enCours || !nom.trim()} className="h-8 rounded-full bg-ink px-3 text-[13px] text-white disabled:opacity-50">
            {enCours ? "…" : saisie.mode === "nouvelle" ? "Enregistrer" : "Renommer"}
          </button>
          <button type="button" onClick={() => setSaisie(null)} className={BOUTON}>
            Annuler
          </button>
        </form>
      )}

      {message && (
        <p role="status" className="w-full text-[13px] text-warn">
          {message}
        </p>
      )}
    </section>
  );
}

function ElementMenu({ children, onClick, danger = false }: { children: React.ReactNode; onClick: () => void; danger?: boolean }) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className={`block w-full rounded-xl px-3 py-2 text-left text-[13.5px] hover:bg-canvas ${danger ? "text-warn" : "text-ink"}`}
    >
      {children}
    </button>
  );
}
