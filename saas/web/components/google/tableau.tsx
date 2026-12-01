"use client";

import { useState } from "react";
import { Icone } from "@/components/meta/elements";
import { PastilleEcart, ReperType } from "@/components/google/elements";
import { bornes, DEVISE, formaterValeur, METRIQUES, nombre, TIRET, VUES } from "@/lib/google/lecture";
import { csvDuTableau, nomDuFichier, sectionsParType, TYPE_NON_LU, type LigneTableau, type SectionType, type Tableau } from "@/lib/google/tableau";

// ── LE MODULE « CAMPAGNES ET ANNONCES » (LE TABLEAU DÉTAILLÉ) ────────────────
//
// Spec Google, § « Tableau détaillé » ; user stories 48 à 57. Le module Meta de
// même nom (`components/meta/tableau.tsx`) avec les chiffres de Google : une
// ligne Total en tête, un repère de type sur chaque campagne, et un dépliage
// que le type décide — une campagne Performance Max se déplie en Groupes
// d'éléments, et rien en dessous (ticket 05). L'arbre, ses chiffres et les
// raisons des « — » viennent de `lib/google/tableau.ts` (testé).
//
// Retour de David (2026-12-01) : ce module va tout en bas de la page, et les
// campagnes ne s'y déversent plus à plat — « ça n'a pas de sens ». Elles sont
// rangées par type, le plus coûteux en tête (`sectionsParType`, harnais
// `11-la-mise-en-page/`), et chaque type ne montre que ses premières campagnes
// avant « Voir les N autres ».
//
// Le dépliage n'est pas dans l'URL, comme sur Meta : la spec n'en fait pas un
// état de la page, et l'export sort toutes les lignes, dépliées ou non.

const RETRAIT = 28;
/** Ce qu'un type montre avant « Voir les N autres » : assez pour lire le haut
 *  de chaque type d'un coup d'œil, pas au point de noyer le type suivant. */
const CAMPAGNES_VISIBLES = 5;

const cout = (v: number | null) => (v === null ? TIRET : `${nombre(Math.round(v))} ${DEVISE}`);
const campagnes = (n: number) => (n > 1 ? `${n} campagnes` : "1 campagne");

export function TableauDetaille({ tableau }: { tableau: Tableau }) {
  const [ouverts, setOuverts] = useState<Set<string>>(new Set());
  /** Les types repliés par le client, et ceux dont on voit toutes les campagnes. */
  const [replies, setReplies] = useState<Set<string>>(new Set());
  const [complets, setComplets] = useState<Set<string>>(new Set());
  const basculerDans = (set: (f: (s: Set<string>) => Set<string>) => void) => (cle: string) =>
    set((o) => {
      const s = new Set(o);
      if (s.has(cle)) s.delete(cle);
      else s.add(cle);
      return s;
    });
  const basculer = basculerDans(setOuverts);
  const sections = sectionsParType(tableau);
  // Seules les lignes qui ont des enfants : un Groupe d'éléments n'en a pas.
  const parents = tableau.lignes.flatMap((c) =>
    c.enfants.length > 0 ? [c.cle, ...c.enfants.filter((g) => g.enfants.length > 0).map((g) => g.cle)] : []
  );
  const toutOuvert = parents.length > 0 && parents.every((c) => ouverts.has(c));
  const toutDeplier = () => {
    if (toutOuvert) return setOuverts(new Set());
    // « Tout déplier » montre vraiment tout : chaque type ouvert, chaque campagne visible.
    setOuverts(new Set(parents));
    setReplies(new Set());
    setComplets(new Set(sections.map((s) => s.libelle)));
  };

  const exporter = () => {
    // Le BOM fait lire l'UTF-8 à Excel : sans lui, « Été » arrive en « Ã‰tÃ© ».
    const blob = new Blob(["﻿", csvDuTableau(tableau)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = nomDuFichier(tableau);
    a.click();
    URL.revokeObjectURL(url);
  };

  const principale = METRIQUES[tableau.metriques[0]];
  const colonnes = tableau.metriques.length + 2;
  const lignesDe = (campagnesVues: LigneTableau[]) => {
    const lignes: { l: LigneTableau; rang: number }[] = [];
    const empiler = (l: LigneTableau, rang: number) => {
      lignes.push({ l, rang });
      if (ouverts.has(l.cle)) for (const e of l.enfants) empiler(e, rang + 1);
    };
    for (const l of campagnesVues) empiler(l, 0);
    return lignes;
  };

  return (
    <section id="campagnes" aria-labelledby="titre-tableau" className="min-w-0 scroll-mt-24">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 max-w-[72ch]">
          <h2 id="titre-tableau" className="text-[22px] font-semibold tracking-tight text-ink">Campagnes et annonces</h2>
          <p className="mt-1 text-[14px] text-muted">
            Ici, on analyse chaque campagne Google Ads une à une, sur {bornes(tableau.debut, tableau.fin)}. Elles sont rangées par type, de la
            plus coûteuse à la moins coûteuse ; déplie-en une pour descendre jusqu&apos;à ses annonces, ou jusqu&apos;à ses groupes
            d&apos;éléments pour Performance Max. Les colonnes suivent la vue {VUES[tableau.vue].titre}.
          </p>
        </div>
        {tableau.lignes.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {parents.length > 0 && (
              <button
                type="button"
                onClick={toutDeplier}
                className="rounded-full border border-line bg-white px-3.5 py-1.5 text-[13px] font-medium text-ink transition-colors hover:bg-[#f6f7ff] motion-reduce:transition-none"
              >
                {toutOuvert ? "Tout replier" : "Tout déplier"}
              </button>
            )}
            <button
              type="button"
              onClick={exporter}
              title="Le Total et toutes les lignes, dépliées ou non, avec le type de campagne, la vue et la période affichées"
              className="flex items-center gap-1.5 rounded-full bg-ink px-3.5 py-1.5 text-[13px] font-medium text-white transition-opacity hover:opacity-85 motion-reduce:transition-none"
            >
              Exporter en CSV <Icone nom="fleche" className="h-3.5 w-3.5 rotate-90" />
            </button>
          </div>
        )}
      </div>

      {tableau.lignes.length === 0 ? (
        <p className="rounded-2xl border border-line bg-white px-5 py-8 text-center text-[14px] text-muted">
          Aucune campagne n&apos;a tourné sur cette période{tableau.campagne ? ` dans « ${tableau.campagne} »` : ""}.
        </p>
      ) : (
        <div className="min-w-0 overflow-x-auto rounded-2xl border border-line bg-white">
          <table className="w-full min-w-[640px]">
            <thead>
              <tr className="text-right text-[12px] text-muted">
                <th scope="col" className="py-3.5 pl-5 text-left font-medium">Campagne › groupe › annonce</th>
                {tableau.metriques.map((m) => (
                  <th key={m} scope="col" className="whitespace-nowrap px-4 py-3.5 font-medium" title={METRIQUES[m].aide}>
                    {METRIQUES[m].nom}
                  </th>
                ))}
                <th scope="col" className="whitespace-nowrap py-3.5 pl-2 pr-5 font-medium">{principale.nom} vs avant</th>
              </tr>
            </thead>
            <tbody>{tableau.total && <Ligne t={tableau} l={tableau.total} rang={0} ouvert={false} basculer={basculer} />}</tbody>
            {sections.map((s) => {
              const replie = replies.has(s.libelle);
              const complet = complets.has(s.libelle);
              const vues = complet ? s.campagnes : s.campagnes.slice(0, CAMPAGNES_VISIBLES);
              const cachees = s.campagnes.length - CAMPAGNES_VISIBLES;
              return (
                <tbody key={s.libelle}>
                  <EnTeteType s={s} colonnes={colonnes} replie={replie} basculer={() => basculerDans(setReplies)(s.libelle)} />
                  {!replie && (
                    <>
                      {lignesDe(vues).map(({ l, rang }) => (
                        <Ligne key={l.cle} t={tableau} l={l} rang={rang} ouvert={ouverts.has(l.cle)} basculer={basculer} />
                      ))}
                      {cachees > 0 && (
                        <tr className="border-t border-line">
                          <td colSpan={colonnes} className="py-2 pl-5">
                            <button
                              type="button"
                              onClick={() => basculerDans(setComplets)(s.libelle)}
                              aria-expanded={complet}
                              className="rounded-full px-2.5 py-1 text-[13px] font-medium text-brand transition-colors hover:bg-[#f6f7ff] motion-reduce:transition-none"
                            >
                              {complet ? `Ne montrer que les ${CAMPAGNES_VISIBLES} premières` : `Voir les ${cachees} autres ${s.libelle === TYPE_NON_LU ? "campagnes" : `campagnes ${s.libelle}`}`}
                            </button>
                          </td>
                        </tr>
                      )}
                    </>
                  )}
                </tbody>
              );
            })}
          </table>
        </div>
      )}
      <p className="mt-2 text-[12.5px] text-muted">
        {/* Le mot « moyenne » ne s'écrit pas à l'écran (spec, § « Les vues et leurs métriques »). */}
        « — » : rien à calculer, ce n&apos;est pas un zéro — son survol dit pourquoi. Chaque ligne calcule ses taux sur ses propres totaux, jamais d&apos;après
        ses groupes. Google ne détaille que les annonces qui ont eu des impressions, et ne rend aucune annonce pour Performance Max : ses groupes
        d&apos;éléments sont le dernier niveau.
      </p>
    </section>
  );
}

/** La tête d'un type : son nom, combien de campagnes, ce qu'elles ont coûté.
 *  Elle replie le type entier — on lit Search sans faire défiler PMax. */
function EnTeteType({ s, colonnes, replie, basculer }: { s: SectionType; colonnes: number; replie: boolean; basculer: () => void }) {
  return (
    <tr className="border-t border-line bg-[#fbfbf9]">
      <th scope="rowgroup" colSpan={colonnes} className="py-0 pl-3 pr-5 text-left font-normal">
        <button type="button" onClick={basculer} aria-expanded={!replie} className="group flex w-full min-w-0 items-center gap-2.5 py-2.5 text-left">
          <span
            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-muted transition-transform group-hover:bg-[#f1f0ec] motion-reduce:transition-none ${replie ? "-rotate-90" : ""}`}
          >
            <Icone nom="chevron" className="h-3.5 w-3.5" />
          </span>
          <span className="text-[13px] font-semibold text-ink">{s.libelle}</span>
          <span className="min-w-0 truncate text-[12.5px] text-muted">
            {campagnes(s.campagnes.length)}, {cout(s.cout)} sur la période
          </span>
        </button>
      </th>
    </tr>
  );
}

function Ligne({
  t,
  l,
  rang,
  ouvert,
  basculer,
}: {
  t: Tableau;
  l: LigneTableau;
  rang: number;
  ouvert: boolean;
  basculer: (cle: string) => void;
}) {
  const total = l.niveau === "total";
  const depliable = l.enfants.length > 0;
  const nom = (
    <span className="flex min-w-0 flex-col">
      <span className="flex min-w-0 items-center gap-2">
        <span className={`min-w-0 truncate ${rang === 0 ? "text-[15px] font-semibold text-ink" : "text-[14px] text-ink"}`} title={l.nom}>
          {l.nom || "Sans nom"}
        </span>
        {/* La tête de section nomme déjà le type ; sous « Autres types », le
            vrai type de Google reste à dire campagne par campagne. */}
        {l.niveau === "campagne" && l.type?.libelle === "Autres types" && <ReperType type={l.type} vraiType />}
        {l.niveau === "groupe_elements" && <span className="shrink-0 text-[12px] text-faint">Groupe d&apos;éléments</span>}
      </span>
      {l.sansDetail && (
        <span className="truncate text-[12px] text-faint" title={l.sansDetail}>
          {l.sansDetail}
        </span>
      )}
    </span>
  );
  return (
    <tr className={`border-t border-line ${total ? "bg-[#f6f5f1]" : ouvert ? "bg-[#fafaf8]" : "bg-white"}`}>
      <td className="max-w-[420px] py-3 pr-4" style={{ paddingLeft: 20 + rang * RETRAIT }}>
        {depliable ? (
          <button
            type="button"
            onClick={() => basculer(l.cle)}
            aria-expanded={ouvert}
            className="group flex w-full min-w-0 items-center gap-2.5 text-left"
          >
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-muted transition-transform group-hover:bg-[#f1f0ec] motion-reduce:transition-none ${ouvert ? "" : "-rotate-90"}`}
            >
              <Icone nom="chevron" className="h-3.5 w-3.5" />
            </span>
            {l.couleur && <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: l.couleur }} aria-hidden />}
            {nom}
          </button>
        ) : (
          <span className="flex min-w-0 items-center gap-2.5">
            <span className="h-6 w-6 shrink-0" />
            {l.couleur && <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: l.couleur }} aria-hidden />}
            {nom}
          </span>
        )}
      </td>
      {t.metriques.map((m, i) => {
        const raison = l.raisons[i];
        const avertissement = l.avertissements[i];
        return (
          <td key={m} className="whitespace-nowrap px-4 py-3 text-right" title={raison ?? avertissement ?? undefined}>
            <span className={`tabular-nums ${i === 0 ? "text-[15px] font-semibold text-ink" : "text-[14px] text-ink/75"}`}>
              {formaterValeur(m, l.valeurs[i])}
            </span>
            {/* Ticket 03 : une partie de la valeur n'est qu'un comptage. */}
            {avertissement && <span className="ml-1 cursor-help text-[12px] text-neg" aria-label={avertissement}>ⓘ</span>}
            {raison && <span className="sr-only">{raison}</span>}
          </td>
        );
      })}
      <td className="py-3 pl-2 pr-5 text-right">
        <PastilleEcart m={t.metriques[0]} e={l.ecart} />
      </td>
    </tr>
  );
}
