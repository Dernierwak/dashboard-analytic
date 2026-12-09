// ── LE DASHBOARD META ADS ────────────────────────────────────────────────────
//
// Spec `.scratch/meta-ads/spec.md` ; ADR 0011 (les cinq modules nommés, dans
// l'ordre du brief). Cette page REMPLACE l'ancienne (héritée du Streamlit) :
// elle lit l'identité par ID, pagine au-delà de 1 000 lignes, recalcule ses
// ratios total ÷ total et dit à quelle date Pulse a lu Meta.
//
// L'état vit dans l'URL : `vue`, `campagne` et `groupe` (par ID), `from`/`to`,
// et pour la Comparaison `niveau`, `m1`/`m2` et `comparer` (répété). Le
// Panneau latéral montre UNE chose (`lib/meta/liens.ts`, `SANS_PANNEAU`) : le
// jour ouvert (`jour`, et `element` depuis un point de la Comparaison), un
// onglet du bord droit (`panneau=changements` ou `apercus`) ou l'annonce lue
// (`annonce`). Le journal (jour et onglet « Changements ») est tenu par le
// navigateur, qui l'ouvre sans relire la page (`journal-ouvert.tsx`) ; les
// autres panneaux sont rendus ici. Le calcul est dans `lib/meta/lecture.ts` et
// `lib/meta/changements.ts`, la lecture de la base dans `lib/meta/donnees.ts`.
import { ApercusAnnonces } from "@/components/meta/apercus";
import { BandeauMeta } from "@/components/meta/bandeau";
import { Comparaison } from "@/components/meta/comparaison";
import { JournalOuvert } from "@/components/meta/journal-ouvert";
import { LectureAnnonce } from "@/components/meta/lecture-annonce";
import { Onglets } from "@/components/meta/onglets";
import { PanneauLateral } from "@/components/meta/panneau";
import { PorteeEtFrequence } from "@/components/meta/portee";
import { SelecteurVue } from "@/components/meta/selecteur-vue";
import { TableauDetaille } from "@/components/meta/tableau";
import { Tendance } from "@/components/meta/tendance";
import { TrouDeRecolte } from "@/components/trou-recolte";
import { getDonneesMeta } from "@/lib/meta/donnees";
import { joursMarques, marquesElement, ongletDemandeDe, panneauDe, type Portee } from "@/lib/meta/changements";
import { lienMeta, SANS_PANNEAU, sansJournal, type Params } from "@/lib/meta/liens";
import { bornes } from "@/lib/meta/lecture";

export const dynamic = "force-dynamic";

const un = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
/** `comparer` se répète : une valeur par place cochée. */
const tous = (v: string | string[] | undefined) => (v === undefined ? undefined : Array.isArray(v) ? v : [v]);

export default async function MetaPage({ searchParams }: { searchParams: Params }) {
  // Plusieurs panneaux à la fois n'arrivent que par une URL tapée à la main
  // (chaque lien retire les autres) : le jour l'emporte, puis l'onglet, et ce
  // qui ne s'ouvrira pas n'est pas lu pour rien.
  const { jourDemande, onglet } = ongletDemandeDe((cle) => un(searchParams[cle]));
  // Les composants reçoivent les paramètres sans l'état du journal : c'est
  // le navigateur qui le tient (`sansJournal`, `lib/meta/liens.ts`).
  const params = sansJournal(searchParams);
  const meta = await getDonneesMeta(
    {
      vue: un(searchParams.vue),
      campagne: un(searchParams.campagne),
      groupe: un(searchParams.groupe),
      from: un(searchParams.from),
      to: un(searchParams.to),
      niveau: un(searchParams.niveau),
      m1: un(searchParams.m1),
      m2: un(searchParams.m2),
      comparer: tous(searchParams.comparer),
    },
    { annonce: jourDemande || onglet ? undefined : un(searchParams.annonce), apercus: onglet === "apercus" }
  );
  const choisie = meta.campagneChoisie;
  const groupe = meta.groupeChoisi;
  const sujet = groupe
    ? groupe.connue ? `« ${groupe.nom} »` : "le groupe d'annonces demandé"
    : choisie ? (choisie.connue ? `« ${choisie.nom} »` : "la campagne demandée") : "toutes tes campagnes";

  // Le journal suit les filtres du Bandeau, par l'ID (`lib/meta/changements.ts`).
  // Un lien qui ne porte que le groupe : sa campagne vient du Bandeau, pour
  // que les changements posés sur elle restent visibles.
  const campagneDuGroupe = groupe ? meta.groupes.find((g) => g.cle === groupe.cle)?.campagneCle ?? null : null;
  const portee: Portee = { campagne: choisie?.cle ?? campagneDuGroupe, groupe: groupe?.cle ?? null };
  const { journal, comparaison, dates, periode } = meta;
  const marques = journal && joursMarques(journal, portee, dates);
  const marquesComparaison =
    journal &&
    Object.fromEntries(comparaison.coches.map((s) => [s.cle, marquesElement(journal, { niveau: comparaison.niveau, cle: s.cle }, dates)]));
  const contexte = { campagnes: meta.campagnes, noms: meta.noms };
  const periodeEntiere = journal && panneauDe(journal, { debut: periode.debut, fin: periode.fin }, portee, contexte);
  // Ce qu'il faut de la Comparaison pour nommer l'élément d'un point et
  // reprendre la couleur de sa ligne — pas toutes ses lignes chiffrées.
  const nomsComparaison = {
    niveau: comparaison.niveau,
    noms: Object.fromEntries(comparaison.elements.map((e) => [e.cle, e.nom])),
    couleurs: Object.fromEntries(comparaison.coches.map((s) => [s.cle, s.couleur])),
  };
  const fermeture = lienMeta(params, SANS_PANNEAU);

  return (
    // Pas de `max-w-*` : le conteneur prend toute la largeur laissée par la
    // colonne latérale ; un plafond fixe finit toujours par redevenir trop
    // étroit dès que l'écran ou la colonne change.
    <main className="px-4 pb-16 sm:px-6 lg:px-8">
      {/* Jamais remonté par une `key` : la pilule se rattacherait en haut à
          chaque période choisie en plein défilement. */}
      <BandeauMeta
        lecture={meta.lecture}
        params={params}
        vue={meta.vue}
        campagnes={meta.campagnes}
        campagneChoisie={choisie}
        groupes={meta.groupes}
        groupeChoisi={groupe}
        periode={periode}
        raccourcis={meta.raccourcis}
        hier={meta.hier}
      />

      {/* Ce qu'on n'a pas pu lire, AVANT les chiffres qu'il explique (ticket
          48) : sans lui, une récolte en échec se lirait comme une chute. */}
      {meta.muet && (
        <div className="mt-2">
          <TrouDeRecolte muets={[meta.muet]} taisent="La période affichée s'arrête au dernier jour lu, elle ne couvre pas les jours suivants" />
        </div>
      )}

      <div className="mt-6 space-y-12">
        <SelecteurVue cartes={meta.cartes} vue={meta.vue} params={params} />
        <Tendance
          metriques={meta.tendance}
          dates={dates}
          datesAvant={meta.datesAvant}
          sujet={sujet}
          marques={marques}
          params={params}
        />
        {/* Vue Notoriété seulement (`meta.portee` est `null` ailleurs). Sous la
            Tendance : elle montre les impressions jour par jour, ce module dit
            à combien de personnes elles correspondent sur la période entière. */}
        {meta.portee && (
          <PorteeEtFrequence portee={meta.portee} sujet={sujet} bornes={bornes(periode.debut, periode.fin)} />
        )}
        <Comparaison
          comparaison={comparaison}
          dates={dates}
          params={params}
          sujet={sujet}
          vignettes={meta.vignettes}
          marques={marquesComparaison}
        />
        <TableauDetaille tableau={meta.tableau} />
      </div>

      <Onglets
        params={params}
        periode={periode}
        panneauServeur={onglet === "apercus" || !!meta.annonce}
        changements={periodeEntiere ? periodeEntiere.total : null}
        annonces={meta.annonces.length}
      />

      {journal ? (
        <JournalOuvert
          journal={journal}
          contexte={contexte}
          portee={portee}
          periode={periode}
          sujet={sujet}
          comparaison={nomsComparaison}
          fermeture={fermeture}
        />
      ) : (
        onglet === "changements" && (
          <PanneauLateral titre="Tous les changements" fermeture={fermeture}>
            <p className="mt-2 rounded-xl bg-canvas px-4 py-3 text-[14px] text-muted">
              Le journal des changements n&apos;a pas pu être lu. Les chiffres de la page, eux, ne sont pas touchés.
            </p>
          </PanneauLateral>
        )
      )}

      {onglet === "apercus" && (
        <ApercusAnnonces annonces={meta.annonces} apercus={meta.apercus} params={params} fermeture={fermeture} />
      )}

      {/* Une annonce sans chiffres sur la période et la sélection choisies
          n'ouvre rien, comme un jour hors de la période. */}
      {meta.annonce && <LectureAnnonce annonce={meta.annonce} fermeture={fermeture} />}
    </main>
  );
}
