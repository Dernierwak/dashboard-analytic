// ── LE DASHBOARD GOOGLE ADS ──────────────────────────────────────────────────
//
// Spec `.scratch/google-ads/spec.md` ; ADR 0011 : la page Google est la page
// Meta avec les chiffres de Google — mêmes modules, même nom, même place,
// chacun son propre code. Cette page REMPLACE l'ancienne (héritée du
// Streamlit) : elle lit l'identité par ID, pagine au-delà de 1 000 lignes,
// recalcule ses taux total ÷ total et dit à quelle date Pulse a lu Google.
//
// L'état vit dans l'URL : `vue`, `campagne` (par ID), `from`/`to`, les
// réglages de la Comparaison (`type`, `niveau`, `m1`, `m2`, `comparer`),
// le jour ouvert dans le Panneau latéral (`jour`) ou l'annonce lue
// (`annonce`) (`lib/google/liens.ts`), et le mode, la campagne et la taille des Groupes
// de termes (`gm`, `gc`, `gt`, `gr`, `lib/google/termes.ts`). Le jour, la
// grappe choisie (`gg`), le mot-clé ouvert et le cluster déplié du module
// Clusters (`gk`, `gl`) sont tenus par le navigateur, qui les change sans
// relire la page (`components/google/journal-ouvert.tsx`, `groupes-liste.tsx`,
// `module-clusters.tsx`). Le calcul est dans
// `lib/google/lecture.ts`, `lib/google/changements.ts` et
// `lib/google/tableau.ts` (le Tableau détaillé), `lib/google/comparaison.ts`
// (la Comparaison), `lib/google/termes.ts` (les Groupes de termes),
// `lib/google/annonce.ts` (l'annonce lue), la lecture de la base dans
// `lib/google/donnees.ts`.
import { BandeauGoogle } from "@/components/google/bandeau";
import { Comparaison } from "@/components/google/comparaison";
import { GroupesDeTermes } from "@/components/google/groupes-de-termes";
import { JournalOuvert } from "@/components/google/journal-ouvert";
import { LectureAnnonce } from "@/components/google/lecture-annonce";
import { SelecteurVue } from "@/components/google/selecteur-vue";
import { TableauDetaille } from "@/components/google/tableau";
import { Tendance } from "@/components/google/tendance";
import { PanneauLateral } from "@/components/meta/panneau";
import { TrouDeRecolte } from "@/components/trou-recolte";
import { aideJournal, jourOuvertDe, joursMarques } from "@/lib/google/changements";
import { getDonneesGoogle } from "@/lib/google/donnees";
import { lienGoogle, SANS_PANNEAU, sansEtatNavigateur, type Params } from "@/lib/google/liens";
import { getVuesGoogle } from "@/lib/google/vues-donnees";
import { getChoixGoogle } from "@/lib/google/choix-donnees";
import { ObjectifCampagne } from "@/components/google/objectif-campagne";
import { VuesEnregistrees } from "@/components/google/vues-enregistrees";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

const un = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
// `comparer` est répété (une valeur par place cochée).
const tous = (v: string | string[] | undefined) => (v === undefined ? undefined : Array.isArray(v) ? v : [v]);

export default async function GooglePage({ searchParams: brutes }: { searchParams: Params }) {
  // Les composants reçoivent les paramètres sans le jour ni la grappe
  // choisie : c'est le navigateur qui les tient (`sansEtatNavigateur`).
  const searchParams = sansEtatNavigateur(brutes);
  // Lancées en même temps que la page ; attendues d'abord seulement sur
  // `/google` nu, le seul cas où la vue par défaut redirige — inutile de lire
  // des chiffres qu'on ne montrera pas.
  const vuesEnCours = getVuesGoogle(brutes);
  const choixEnCours = getChoixGoogle();
  if (Object.keys(brutes).length === 0) {
    const { redirection } = await vuesEnCours;
    if (redirection) redirect(redirection);
  }
  const google = await getDonneesGoogle(
    {
      vue: un(searchParams.vue),
      campagne: un(searchParams.campagne),
      from: un(searchParams.from),
      to: un(searchParams.to),
      type: un(searchParams.type),
      niveau: un(searchParams.niveau),
      m1: un(searchParams.m1),
      m2: un(searchParams.m2),
      comparer: tous(searchParams.comparer),
    },
    { gm: un(searchParams.gm), gc: un(searchParams.gc), gt: un(searchParams.gt), gr: un(searchParams.gr) },
    // Deux panneaux n'arrivent que par une URL tapée à la main (chaque lien
    // retire l'autre) : le jour l'emporte, comme sur Meta, et l'annonce qui ne
    // s'ouvrira pas n'est pas lue pour rien.
    { annonce: un(brutes.jour) ? undefined : un(searchParams.annonce) }
  );
  const choisie = google.campagneChoisie;
  const sujet = choisie ? (choisie.connue ? `« ${choisie.nom} »` : "la campagne demandée") : "toutes tes campagnes";
  // Le journal suit le filtre du Bandeau, par l'ID (`lib/google/changements.ts`).
  const campagne = choisie?.cle ?? null;
  const { journal } = google;
  const marques = journal && joursMarques(journal, campagne, google.dates);
  const fermeture = lienGoogle(searchParams, SANS_PANNEAU);
  const vues = await vuesEnCours;
  const choix = await choixEnCours;
  // L'objectif se pose sur une campagne lue avec son ID : une campagne sans ID
  // (lignes d'avant la récolte de l'ID) n'a rien à quoi l'attacher.
  const campagneAvecId = choisie?.connue && !google.campagnes.find((c) => c.cle === choisie.cle)?.sansId ? choisie.cle : null;

  return (
    // Pas de `max-w-*` : même raison que /meta, le conteneur prend toute la
    // largeur laissée par la colonne latérale.
    <main className="px-4 pb-16 sm:px-6 lg:px-8">
      {/* Jamais remonté par une `key` : la pilule se rattacherait en haut à
          chaque période choisie en plein défilement. */}
      <BandeauGoogle
        lecture={google.lecture}
        params={searchParams}
        vue={google.vue}
        campagnes={google.campagnes}
        campagneChoisie={choisie}
        periode={google.periode}
        raccourcis={google.raccourcis}
        hier={google.hier}
        objectifs={choix.objectifs}
      />
      <VuesEnregistrees vues={vues} params={searchParams} />

      {/* Ce qu'on n'a pas pu lire, AVANT les chiffres qu'il explique : sans
          lui, une récolte en échec se lirait comme une chute. */}
      {google.muet && (
        <div className="mt-2">
          <TrouDeRecolte muets={[google.muet]} taisent="La période affichée s'arrête au dernier jour lu, elle ne couvre pas les jours suivants" />
        </div>
      )}

      <div className="mt-6 space-y-12">
        <div className="min-w-0 space-y-3">
          {campagneAvecId && (
            <ObjectifCampagne
              campagne={campagneAvecId}
              objectif={choix.objectifs[campagneAvecId] ?? null}
              vue={google.vue}
              params={searchParams}
              peutEditer={choix.peutEditer}
              illisible={choix.illisible}
            />
          )}
          <SelecteurVue cartes={google.cartes} vue={google.vue} params={searchParams} />
        </div>
        <Tendance
          metriques={google.tendance}
          dates={google.dates}
          datesAvant={google.datesAvant}
          sujet={sujet}
          marques={marques}
          aideJournal={aideJournal(google.debutJournal)}
          params={searchParams}
        />
        <Comparaison comparaison={google.comparaison} dates={google.dates} params={searchParams} sujet={sujet} />
        {/* L'ordre du retour de David (2026-12-01) : on comprend d'abord les
            grosses métriques et la tendance, puis quelle campagne marche le
            mieux, puis ce que les gens ont cherché — et le détail campagne par
            campagne, annonce par annonce, tout en bas. */}
        <GroupesDeTermes groupes={google.groupes} clusters={google.clusters} carte={google.carte} vue={google.vue} params={searchParams} choix={choix} />
        <TableauDetaille tableau={google.tableau} />
      </div>

      {journal ? (
        <JournalOuvert
          journal={journal}
          campagnes={google.campagnes}
          campagne={campagne}
          periode={google.periode}
          sujet={sujet}
          fermeture={fermeture}
        />
      ) : (
        // Sans journal il n'y a pas de point à cliquer : seul un lien partagé
        // demande un jour. Il le dit au lieu d'ouvrir un panneau vide qui se
        // lirait « aucun changement ».
        jourOuvertDe(un(brutes.jour), google.periode) && (
          <PanneauLateral titre="Changements du jour" fermeture={fermeture}>
            <p className="mt-2 text-[14px] text-muted">
              Le journal des changements n&apos;a pas pu être lu. Les chiffres de la page, eux, ne sont pas touchés.
            </p>
          </PanneauLateral>
        )
      )}

      {/* Une annonce sans chiffres sur la période et la campagne choisies
          n'ouvre rien, comme un jour hors de la période. */}
      {google.annonce && <LectureAnnonce annonce={google.annonce} fermeture={fermeture} />}
    </main>
  );
}
