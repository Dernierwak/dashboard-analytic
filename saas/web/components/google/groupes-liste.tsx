"use client";

import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { LienGardeEtat } from "@/components/google/lien-garde-etat";
import { nombre } from "@/lib/google/lecture";
import { fermerSurPlace } from "@/lib/meta/sur-place";
import {
  avecGrappe,
  basculerGrappe,
  chiffre,
  denominateurPart,
  grappeChoisie,
  PARAM_GRAPPE,
  partDeGrappe,
  TAILLES,
  tousLesTermes,
  type Chiffres,
  type Grappe,
  type ModeGroupes,
  type Taille,
} from "@/lib/google/termes";

// ── LA LISTE DES GRAPPES ET LEURS TERMES (MODE MOTS-CLÉS) ───────────────────
//
// Retour de David (2026-12-01) : la liste des grappes EN HAUT, parce que c'est
// elle qui filtre les termes de recherche, rangés EN DESSOUS ; cliquer une
// grappe la choisit (un second clic la libère), et seuls ses termes restent.
// Le choix vit dans l'URL (`gg`, `lib/google/termes.ts`) et change sans
// relire la page.
//
// Le graphe « comme un Obsidian » qui flanquait cette liste est parti au
// ticket 17 : le mode Clusters a son propre module (`module-clusters.tsx`),
// et la carte de proximité arrive au ticket 18.

const HACHURE = "#c3c2bb";
/** 10 106 lignes sur 90 jours chez A (carte, issue 19) ne se rendent pas
 *  d'un coup. La liste s'allonge à la demande. */
const TERMES_PAR_PAGE = 100;
const COLONNES: { t: Taille; nom: string }[] = [
  { t: "clics", nom: "Clics" },
  { t: "impressions", nom: "Impr." },
  { t: "conversions", nom: "Conv." },
  { t: "cout", nom: "Coût CHF" },
];

const RAISON_SANS_COUT = "Google ne donne pas ce coût";
const nomTaille = (t: Taille) => TAILLES.find((x) => x.cle === t)!.nom.toLowerCase();
const pourcent = (p: number) => `${nombre(p * 100, p < 0.1 ? 1 : 0)} %`;

/** Une commande de tri de la liste, son lien écrit par le serveur (qui tient
 *  les paramètres de la page) ; `href: null` = barrée (Coût en mode Clusters). */
export type CommandeTri = { cle: Taille; nom: string; href: string | null; active: boolean };

export function ListeGroupes({
  grappes,
  taille,
  mode,
  campagne,
  classement,
  tris,
}: {
  grappes: Grappe[];
  taille: Taille;
  mode: ModeGroupes;
  /** Le nom de la campagne Search du module, `null` = toutes : le dénominateur des parts. */
  campagne: string | null;
  classement: number[];
  tris: CommandeTri[];
}) {
  const url = useSearchParams();
  const gg = url.get(PARAM_GRAPPE);
  const choisie = grappeChoisie(grappes, gg);
  const [survol, setSurvol] = useState<number | null>(null);

  // Remplacer, pas empiler : choisir une grappe est un réglage de lecture, et
  // « retour » doit quitter la page, pas défaire dix clics dans la liste.
  const choisir = (i: number) =>
    fermerSurPlace(avecGrappe(`${window.location.pathname}${window.location.search}${window.location.hash}`, basculerGrappe(gg, grappes[i].id)));
  const liberer = () => choisie !== null && choisir(choisie);
  const parts = useMemo(() => grappes.map((_, i) => partDeGrappe(grappes, i, taille)), [grappes, taille]);
  const denominateur = denominateurPart(mode, taille, campagne);

  return (
    <div className="space-y-4">
      <div className="max-w-[640px]">
        <Liste
          grappes={grappes}
          ordre={classement}
          tris={tris}
          survol={survol}
          choisie={choisie}
          parts={parts}
          taille={taille}
          choisir={choisir}
          liberer={liberer}
          survoler={setSurvol}
          mode={mode}
        />
      </div>
      {choisie !== null ? (
        <Fiche grappe={grappes[choisie]} part={parts[choisie]} taille={taille} denominateur={denominateur} mode={mode} liberer={liberer} />
      ) : (
        <TousLesTermes key={`${mode}-${taille}-${grappes.length}`} grappes={grappes} taille={taille} mode={mode} />
      )}
    </div>
  );
}

function Pastille({ g, petite }: { g: Grappe; petite?: boolean }) {
  const taille = petite ? "h-2.5 w-2.5" : "h-3 w-3";
  return (
    <span
      className={`${taille} shrink-0 rounded-full`}
      style={{ background: g.couleur ?? `repeating-linear-gradient(135deg, ${HACHURE} 0 2px, #efeee9 2px 4px)` }}
    />
  );
}

function TableTermes({ lignes, mode, avecGrappe: grappeDe }: { lignes: { texte: string; chiffres: Chiffres; appariement: string | null; cle: string }[]; mode: ModeGroupes; avecGrappe?: (i: number) => Grappe | null }) {
  return (
    <table className="w-full table-fixed text-[12.5px]">
      <thead>
        <tr className="text-left text-muted">
          <th className="w-[38%] pb-1.5 font-normal">Terme de recherche</th>
          {grappeDe && <th className="w-[22%] pb-1.5 font-normal">{mode === "mots-cles" ? "Mot-clé" : "Cluster"}</th>}
          {COLONNES.map((c) => (
            <th key={c.t} className="pb-1.5 text-right font-normal">
              {c.nom}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {lignes.map((t, k) => {
          const g = grappeDe?.(k) ?? null;
          return (
            <tr key={t.cle} className="border-t border-line align-top">
              <td className="py-1.5 pr-2">
                <span className="block truncate text-ink" title={t.texte}>
                  {t.texte}
                </span>
                {t.appariement && <span className="block truncate text-[11px] text-muted">{t.appariement}</span>}
              </td>
              {grappeDe && (
                <td className="py-1.5 pr-2">
                  {g && (
                    <span className="flex min-w-0 items-center gap-1.5">
                      <Pastille g={g} petite />
                      <span className="min-w-0 truncate text-muted" title={g.libelle}>
                        {g.libelle}
                      </span>
                    </span>
                  )}
                </td>
              )}
              {COLONNES.map((c) => (
                <td key={c.t} className="py-1.5 text-right tabular-nums text-ink" title={t.chiffres[c.t] === null && c.t === "cout" && mode === "clusters" ? RAISON_SANS_COUT : undefined}>
                  {chiffre(c.t, t.chiffres[c.t])}
                </td>
              ))}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** Les termes d'UNE grappe : ce qu'on obtient en la cliquant. */
function Fiche({
  grappe,
  part,
  taille,
  denominateur,
  mode,
  liberer,
}: {
  grappe: Grappe;
  part: number | null;
  taille: Taille;
  denominateur: string;
  mode: ModeGroupes;
  liberer: () => void;
}) {
  return (
    <div className="rounded-2xl border border-line bg-white p-4 sm:p-5" style={{ boxShadow: `inset 3px 0 0 ${grappe.couleur ?? HACHURE}` }}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex min-w-0 items-center gap-2 text-[16px] font-semibold text-ink">
            <Pastille g={grappe} />
            <span className="min-w-0 truncate" title={grappe.libelle}>
              {grappe.libelle}
            </span>
            {grappe.correspondance && <span className="shrink-0 rounded bg-canvas px-1.5 py-0.5 text-[11px] font-normal text-muted">{grappe.correspondance}</span>}
          </p>
          <p className="mt-1 text-[13px] text-muted">
            {part !== null ? (
              <>
                <b className="font-semibold text-ink">{pourcent(part)}</b> {denominateur}.
              </>
            ) : (
              `Part ${nomTaille(taille)} : — (une grappe sans ce chiffre ne permet pas de calculer les parts).`
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={liberer}
          className="shrink-0 rounded-full border border-line bg-white px-3 py-1 text-[12.5px] font-medium text-ink transition-colors hover:bg-[#f6f7ff] motion-reduce:transition-none"
        >
          Voir tous les termes
        </button>
      </div>
      <div className="mt-3 grid max-w-[520px] grid-cols-4 gap-2">
        {COLONNES.map(({ t, nom }) => (
          <div key={t} className="min-w-0" title={grappe.chiffres[t] === null && t === "cout" && mode === "clusters" ? RAISON_SANS_COUT : undefined}>
            <p className="text-[11px] text-muted">{nom}</p>
            <p className="text-[18px] font-semibold tabular-nums text-ink">{chiffre(t, grappe.chiffres[t])}</p>
          </div>
        ))}
      </div>
      {grappe.special && <p className="mt-3 text-[12.5px] text-muted">{grappe.special.raison}</p>}
      {grappe.termes.length > 0 && (
        <div className="mt-4 max-h-[480px] overflow-y-auto">
          <TableTermes lignes={grappe.termes.map((t) => ({ ...t, cle: t.texte }))} mode={mode} />
          <table className="w-full table-fixed text-[12.5px]">
            <tbody>
              <tr className="border-t border-line italic text-muted" title={grappe.raisonMasques ?? undefined}>
                <td className="w-[38%] py-1.5 pr-2">Masqués par Google</td>
                {COLONNES.map((c) => (
                  <td key={c.t} className="py-1.5 text-right tabular-nums">
                    {chiffre(c.t, grappe.masques ? grappe.masques[c.t] : null)}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
          {!grappe.masques && grappe.raisonMasques && <p className="mt-2 text-[11.5px] text-muted">{grappe.raisonMasques}</p>}
        </div>
      )}
    </div>
  );
}

/** Rien de choisi : tous les termes, chacun sous sa grappe. */
function TousLesTermes({ grappes, taille, mode }: { grappes: Grappe[]; taille: Taille; mode: ModeGroupes }) {
  const termes = useMemo(() => tousLesTermes(grappes, taille), [grappes, taille]);
  const [montres, setMontres] = useState(TERMES_PAR_PAGE);
  const vus = termes.slice(0, montres);
  const unite = mode === "mots-cles" ? "mot-clé" : "cluster";
  return (
    <div className="rounded-2xl border border-line bg-white p-4 sm:p-5">
      <p className="text-[16px] font-semibold text-ink">Tous les termes de recherche</p>
      <p className="mt-1 text-[13px] text-muted">
        {nombre(termes.length)} {termes.length > 1 ? "lignes" : "ligne"}, des plus nombreuses en {nomTaille(taille)} aux moins nombreuses. Choisis un {unite}{" "}
        dans la liste pour ne garder que les siens. Un terme rangé sous deux {unite}s garde ses deux lignes.
      </p>
      {termes.length > 0 && (
        <div className="mt-4">
          <TableTermes lignes={vus.map((t) => ({ ...t, cle: `${t.grappe}:${t.texte}` }))} mode={mode} avecGrappe={(k) => grappes[vus[k].grappe] ?? null} />
          {termes.length > montres && (
            <button
              type="button"
              onClick={() => setMontres((m) => m + TERMES_PAR_PAGE)}
              className="mt-3 rounded-full px-2.5 py-1 text-[13px] font-medium text-brand transition-colors hover:bg-[#f6f7ff] motion-reduce:transition-none"
            >
              Afficher {Math.min(TERMES_PAR_PAGE, termes.length - montres)} de plus ({nombre(termes.length - montres)} restants)
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** L'en-tête d'une colonne EST sa commande de tri (user story 76). Le Coût
 *  barré en mode Clusters, comme la taille Coût : barré, pas caché. */
function EnTeteTri({ t }: { t: CommandeTri }) {
  return (
    <th className="pb-1.5 text-right font-normal" aria-sort={t.active ? "descending" : undefined}>
      {t.href === null ? (
        <span aria-disabled="true" title={RAISON_SANS_COUT} className="cursor-not-allowed line-through">
          {t.nom}
        </span>
      ) : (
        <LienGardeEtat href={t.href} className={`hover:text-ink ${t.active ? "font-semibold text-ink" : ""}`}>
          {t.nom}
          {t.active && " ↓"}
        </LienGardeEtat>
      )}
    </th>
  );
}

/** La liste des grappes : c'est elle qui filtre les termes en dessous. */
function Liste({
  grappes,
  ordre,
  tris,
  survol,
  choisie,
  parts,
  taille,
  choisir,
  liberer,
  survoler,
  mode,
}: {
  grappes: Grappe[];
  ordre: number[];
  tris: CommandeTri[];
  survol: number | null;
  choisie: number | null;
  parts: (number | null)[];
  taille: Taille;
  choisir: (i: number) => void;
  liberer: () => void;
  survoler: (i: number | null) => void;
  mode: ModeGroupes;
}) {
  const unite = mode === "mots-cles" ? "mot-clé" : "cluster";
  return (
    <div className="flex min-w-0 flex-col rounded-2xl border border-line bg-white">
      <div className="flex min-h-[44px] items-center justify-between gap-2 border-b border-line px-3.5 py-2">
        <p className="min-w-0 text-[12.5px] text-muted">
          {choisie === null ? (
            `Clique un ${unite} pour ne voir que ses termes.`
          ) : (
            <>
              Seuls les termes de <b className="font-semibold text-ink">« {grappes[choisie].libelle} »</b> sont montrés.
            </>
          )}
        </p>
        {choisie !== null && (
          <button type="button" onClick={liberer} className="shrink-0 rounded-full px-2 py-0.5 text-[12.5px] font-medium text-brand hover:bg-[#f6f7ff]">
            Tout voir
          </button>
        )}
      </div>
      <div className="max-h-[520px] min-h-0 flex-1 overflow-y-auto px-2 pb-2 pt-1.5">
        <table className="w-full table-fixed text-[12.5px]">
          <thead>
            <tr className="text-left text-muted">
              <th className="w-[46%] pb-1.5 pl-2 font-normal">{mode === "mots-cles" ? "Mot-clé" : "Cluster"}</th>
              {tris.map((t) => (
                <EnTeteTri key={t.cle} t={t} />
              ))}
            </tr>
          </thead>
          <tbody>
            {ordre.map((i) => {
              const g = grappes[i];
              const estChoisie = i === choisie;
              const part = parts[i];
              const couleur = g.couleur ?? HACHURE;
              return (
                <tr
                  key={g.id}
                  onMouseEnter={() => survoler(i)}
                  onMouseLeave={() => survoler(null)}
                  onClick={() => choisir(i)}
                  className={`cursor-pointer transition-colors motion-reduce:transition-none ${estChoisie ? "" : i === survol ? "bg-canvas" : ""}`}
                  style={estChoisie ? { background: `${couleur}1f`, boxShadow: `inset 3px 0 0 ${couleur}` } : undefined}
                >
                  <td className="rounded-l-lg py-1 pl-2 pr-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        // La ligne entière choisit déjà : un seul basculement par clic.
                        e.stopPropagation();
                        choisir(i);
                      }}
                      onFocus={() => survoler(i)}
                      onBlur={() => survoler(null)}
                      aria-pressed={estChoisie}
                      className="block w-full min-w-0 rounded text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
                    >
                      <span className="flex min-w-0 items-center gap-1.5">
                        <Pastille g={g} petite />
                        <span className={`min-w-0 truncate ${g.special ? "italic text-muted" : "text-ink"} ${estChoisie ? "font-semibold" : ""}`} title={g.libelle}>
                          {g.libelle}
                        </span>
                      </span>
                      {/* La part en un trait, du même dénominateur que l'info-bulle. */}
                      <span
                        className="mt-1 block h-[3px] rounded-full bg-[#efeee9]"
                        title={part !== null ? `${pourcent(part)} des ${nomTaille(taille)}` : `Part des ${nomTaille(taille)} : —`}
                      >
                        {part !== null && <span className="block h-full rounded-full" style={{ width: `${Math.max(part * 100, 1.5)}%`, background: couleur }} />}
                      </span>
                    </button>
                  </td>
                  <td className="text-right tabular-nums text-ink">{chiffre("clics", g.chiffres.clics)}</td>
                  <td className="text-right tabular-nums text-ink">{chiffre("conversions", g.chiffres.conversions)}</td>
                  <td className="rounded-r-lg pr-2 text-right tabular-nums text-ink" title={g.chiffres.cout === null ? RAISON_SANS_COUT : undefined}>
                    {chiffre("cout", g.chiffres.cout)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
