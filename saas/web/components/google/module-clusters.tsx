"use client";

import { useSearchParams } from "next/navigation";
import { Fragment, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { CarteClusters } from "@/components/google/carte-clusters";
import { RoleMotCleMenu } from "@/components/google/role-mot-cle";
import type { Carte } from "@/lib/google/carte";
import type { RoleMotCle } from "@/lib/google/choix";
import { fermerSurPlace } from "@/lib/meta/sur-place";
import type { Vue } from "@/lib/google/lecture";
import { avecParams, PARAM_DEPLIE, PARAM_GRAPPE, PARAM_MOT_CLE } from "@/lib/google/termes";
import {
  analyseCluster,
  autresDe,
  COLONNES,
  constatDe,
  cpcDe,
  ctrDe,
  detailMotCle,
  ecartDe,
  entier,
  francs,
  motCiblage,
  nomMotCle,
  pourcent,
  pourcentRond,
  teinte,
  TERMES_VISIBLES,
  vueEnsemble,
  type AnalyseCluster,
  type ClusterLu,
  type Colonne,
  type Lien,
  type ModuleClusters as Module,
} from "@/lib/google/clusters";

// ── LE MODULE CLUSTERS ───────────────────────────────────────────────────────
//
// Ticket 17 : la maquette v15 validée par David le 2026-12-06 ; en tête, la
// carte de proximité du ticket 18 (`carte-clusters.tsx`), ou la phrase qui dit
// qu'elle n'est pas encore calculée. Le mot-clé survolé dans un tableau est
// tenu ici, pour que la carte allume ses termes. Un cluster choisi n'affiche que lui — en-tête, constat, tableau
// en trois groupes de colonnes ; sans choix, la vue d'ensemble « où vivent tes
// mots-clés ». Le calcul est dans `lib/google/clusters.ts` (testé, harnais
// `.scratch/google-ads/harnais/17-le-module-clusters/`) ; ce composant ne fait
// que lire l'URL et écrire les chiffres.
//
// L'état vit dans l'URL : le cluster choisi (`gg`), le mot-clé ouvert (`gk`),
// le cluster déplié sous lui dans la vue d'ensemble (`gl`). Le navigateur les
// change sans relire la page (`lib/meta/sur-place.ts` : 1,7 à 2,9 s par
// navigation mesurés) ; chaque geste n'écrit que ce qu'il change (`CLAUDE.md`
// §8). La vue est celle de la page.
//
// Pulse explique, il ne désigne rien : aucune ligne n'est mise en avant pour
// dire « fais ceci » ; le constat dit ce que mesure le ciblage.

type Lu = Extract<Module, { etat: "lu" }>;
type Patch = Partial<Record<typeof PARAM_GRAPPE | typeof PARAM_MOT_CLE | typeof PARAM_DEPLIE, string | null>>;

/** Remplacer, pas empiler : ouvrir un cluster ou un mot-clé est un réglage de
 *  lecture, et « retour » doit quitter la page, pas défaire dix clics. */
const changer = (patch: Patch) => fermerSurPlace(avecParams(`${window.location.pathname}${window.location.search}${window.location.hash}`, patch));

/** Le rôle des mots-clés (ticket 15) : la campagne du module, les rôles posés
 *  sur elle, et le droit de les changer. Les deux tableaux lisent le même état,
 *  mis à jour dès que la base a accepté un rôle. */
type Roles = { campagne: string; roles: Record<string, RoleMotCle>; peutEditer: boolean; poser: (motCle: string, role: RoleMotCle | null) => void };

function RoleDe({ r, motCle }: { r: Roles; motCle: string }) {
  // La ligne « Sans mot-clé déclencheur » (clé vide) n'est pas un mot-clé.
  if (!motCle) return null;
  return <RoleMotCleMenu campagne={r.campagne} motCle={motCle} role={r.roles[motCle] ?? null} peutEditer={r.peutEditer} poser={r.poser} />;
}

export function ModuleClusters({
  module,
  carte,
  vue,
  campagne,
  roles: rolesLus,
  peutEditer,
}: {
  module: Lu;
  /** La carte de proximité (ticket 18) ; absente, une phrase la remplace. */
  carte: Carte | null;
  vue: Vue;
  campagne: string;
  roles: Record<string, RoleMotCle>;
  peutEditer: boolean;
}) {
  const url = useSearchParams();
  const [roles, setRoles] = useState(rolesLus);
  // Une relecture du serveur (autre campagne, autre compte) fait foi.
  useEffect(() => setRoles(rolesLus), [rolesLus]);
  const poser = useCallback(
    (motCle: string, role: RoleMotCle | null) =>
      setRoles((avant) => {
        const { [motCle]: _ancien, ...reste } = avant;
        return role ? { ...reste, [motCle]: role } : reste;
      }),
    []
  );
  const r: Roles = { campagne, roles, peutEditer, poser };
  const gg = url.get(PARAM_GRAPPE);
  const gk = url.get(PARAM_MOT_CLE);
  const gl = url.get(PARAM_DEPLIE);
  const analyse = useMemo(() => (gg ? analyseCluster(module, gg) : null), [module, gg]);
  // Le mot-clé survolé dans un tableau ou sur un losange : la carte l'allume
  // sans rien écrire dans l'URL (« le survol prévisualise, le clic fixe »).
  const [survole, setSurvole] = useState<string | null>(null);
  const choisirSurCarte = useCallback(
    (id: string | null) => changer({ [PARAM_GRAPPE]: id === null || id === analyse?.cluster.id ? null : id, [PARAM_MOT_CLE]: null, [PARAM_DEPLIE]: null }),
    [analyse]
  );
  // Un autre cluster, un autre mot-clé : l'aperçu d'avant ne vaut plus.
  useEffect(() => setSurvole(null), [gg]);

  // Échap désélectionne, comme dans la maquette.
  useEffect(() => {
    if (!analyse) return;
    const touche = (e: KeyboardEvent) => e.key === "Escape" && changer({ [PARAM_GRAPPE]: null });
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  }, [analyse]);

  if (module.clusters.length === 0)
    return <p className="text-[14px] text-muted">Aucun cluster de Google lu pour cette campagne : ils arrivent au prochain passage de la récolte.</p>;

  return (
    <div className="min-w-0 space-y-5">
      {carte?.etat === "lue" ? (
        <CarteClusters
          carte={carte}
          module={module}
          analyse={analyse}
          choisi={analyse?.cluster.id ?? null}
          survole={survole}
          fixe={gk}
          choisir={choisirSurCarte}
          survolerMotCle={setSurvole}
        />
      ) : (
        carte && <p className="text-[12.5px] text-muted">{carte.phrase}</p>
      )}
      <ChoixCluster clusters={module.clusters} choisi={analyse?.cluster.id ?? null} />
      {analyse ? (
        <ClusterChoisi a={analyse} vue={vue} ctrMedian={module.ctrMedian} ouvert={gk} r={r} survoler={setSurvole} />
      ) : (
        <VueEnsemble module={module} ouvert={gk} deplie={gl} r={r} survoler={setSurvole} />
      )}
    </div>
  );
}

// ── Le choix du cluster ──────────────────────────────────────────────────────

/** Les clusters de la campagne, du plus cliqué au moins cliqué, chacun à sa
 *  couleur. Ils restent sous la carte (ticket 18) : ils se choisissent au
 *  clavier, et quand la carte n'est pas calculée, c'est ici qu'on en choisit
 *  un ; la vue d'ensemble en ouvre aussi par « ouvrir ↗ » et ses en-têtes. */
function ChoixCluster({ clusters, choisi }: { clusters: ClusterLu[]; choisi: string | null }) {
  return (
    <div className="min-w-0">
      <p className="mb-2 text-[12.5px] text-muted">
        {clusters.length} clusters dans cette campagne, du plus cliqué au moins cliqué. Clique un cluster pour l&apos;analyser ; un second clic ou Échap le désélectionne.
      </p>
      <div className="flex min-w-0 flex-wrap gap-1.5" role="group" aria-label="Choisir un cluster">
        {clusters.map((c) => {
          const actif = c.id === choisi;
          return (
            <button
              key={c.id}
              type="button"
              aria-pressed={actif}
              onClick={() => changer({ [PARAM_GRAPPE]: actif ? null : c.id, [PARAM_DEPLIE]: null })}
              className={`flex min-w-0 max-w-full items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12.5px] transition-colors motion-reduce:transition-none ${
                actif ? "border-ink bg-white font-semibold text-ink shadow-card" : "border-line bg-white text-ink hover:border-[#c9cbd3]"
              }`}
            >
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: actif || choisi === null ? c.couleur.fort : c.couleur.clair }} />
              <span className="min-w-0 truncate">{c.nom}</span>
              <span className="shrink-0 tabular-nums text-muted">{entier(c.clics)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ── Le cluster choisi ────────────────────────────────────────────────────────

function Chiffre({ valeur, nom, title }: { valeur: string; nom: ReactNode; title?: string }) {
  return (
    <div className="min-w-[110px] rounded-lg border border-line px-2.5 py-1.5" title={title}>
      <b className="block text-[17px] font-semibold tabular-nums text-ink">{valeur}</b>
      <span className="text-[11px] text-muted">{nom}</span>
    </div>
  );
}

/** Survoler un mot-clé allume ses termes sur la carte (ticket 18). */
type Survoler = (motCle: string | null) => void;

function ClusterChoisi({ a, vue, ctrMedian, ouvert, r, survoler }: { a: AnalyseCluster; vue: Vue; ctrMedian: number | null; ouvert: string | null; r: Roles; survoler: Survoler }) {
  const c = a.cluster;
  const constat = constatDe(a);
  const ecart = ecartDe(a);
  return (
    <div className="min-w-0 rounded-2xl border border-line bg-white p-4 sm:p-5" style={{ boxShadow: `inset 3px 0 0 ${c.couleur.fort}` }}>
      <div className="flex flex-wrap items-baseline gap-2">
        <span className="flex min-w-0 items-center gap-2 text-[17px] font-semibold text-ink">
          <span className="h-[11px] w-[11px] shrink-0 rounded-full" style={{ background: c.couleur.fort }} />
          <span className="min-w-0 break-words">{c.nom}</span>
        </span>
        {c.place && <span className="rounded-full border border-line px-2 text-[11px] text-muted">{c.place}</span>}
        <button
          type="button"
          onClick={() => changer({ [PARAM_GRAPPE]: null })}
          className="ml-auto rounded-md border border-line px-2.5 py-0.5 text-[12px] text-ink hover:bg-canvas"
        >
          ✕ désélectionner
        </button>
      </div>
      <p className="mt-1.5 text-[12.5px] text-muted">Le cluster selon Google, tous ses termes compris :</p>
      <div className="my-2 flex flex-wrap gap-2">
        <Chiffre valeur={entier(c.clics)} nom="clics" />
        <Chiffre valeur={entier(c.impressions)} nom="impressions" />
        <Chiffre valeur={pourcent(c.ctr)} nom={`CTR · médiane des clusters ${pourcent(ctrMedian)}`} />
        <Chiffre valeur={entier(a.nTermes)} nom="termes détaillés" />
        <Chiffre
          valeur={francs(a.cout)}
          nom="coût des termes détaillés ⓘ"
          title="Google ne donne pas le coût d'un cluster : c'est la somme des termes qu'il détaille."
        />
      </div>

      <p className="my-3 rounded-lg bg-canvas px-3 py-2 text-[13px] text-ink">
        {constat.cas === "visent" ? (
          <>
            {constat.motsCles.length > 1 ? "Ces mots-clés visent" : "Ce mot-clé vise"} ce cluster (ciblage ≥ 70 %) :{" "}
            {constat.motsCles.map((k, i) => (
              <Fragment key={k.nom}>
                {i > 0 && ", "}« <b className="font-semibold">{k.nom}</b> » ({k.n} sur {k.nRanges} termes)
              </Fragment>
            ))}
            .
          </>
        ) : constat.cas === "aucun" ? (
          <>
            <b className="font-semibold">Aucun mot-clé ne vise ce cluster</b> : le plus ciblé, « {constat.plusCible.nom} », n&apos;y envoie que{" "}
            {pourcent(constat.plusCible.ciblage)} de ses termes.
          </>
        ) : (
          <>Aucun des termes que Google détaille pour ce cluster ne se retrouve dans les termes de recherche de la campagne : on ne sait pas quel mot-clé les a amenés.</>
        )}
      </p>

      {a.motsCles.length > 0 && <TableauCluster a={a} vue={vue} ouvert={ouvert} r={r} survoler={survoler} />}

      {vue === "conversion" && (
        <p className="mt-2 text-[12.5px] text-muted">
          Les conversions attendent le choix de la conversion qu&apos;on regarde (ticket 13) : jusque-là, elles s&apos;affichent « — ».
        </p>
      )}
      {ecart && (
        <p className="mt-2 text-[12.5px] text-muted">
          Google compte <b className="font-semibold text-ink">{entier(ecart.google)} clics</b> à ce cluster ; les termes qu&apos;il détaille en font{" "}
          <b className="font-semibold text-ink">{entier(ecart.detailles)}</b>. Les {entier(ecart.caches)} autres viennent de termes qu&apos;il ne détaille pas : on ne
          sait ni par quel mot-clé ils sont arrivés, ni ce qu&apos;ils ont coûté.
        </p>
      )}
    </div>
  );
}

const TH = "px-1 pb-1 pt-1.5 text-[11.5px] font-medium text-muted";
const TD = "border-b border-line px-1 py-1.5 align-top";
const N = "text-right tabular-nums whitespace-nowrap";
/** Le trait qui sépare les groupes de colonnes. */
const SEP = "border-l-2 border-l-[#e6e4df]";

function cellules(cols: Colonne[], s: Parameters<Colonne["valeur"]>[0], classe: string, premier = false) {
  return cols.map((col, i) => (
    <td key={col.nom} className={`${TD} ${N} ${classe} ${premier && i === 0 ? SEP : ""}`}>
      {col.valeur(s)}
    </td>
  ));
}

function vides(n: number, classe: string, premier = false) {
  return Array.from({ length: n }, (_, i) => <td key={i} className={`${TD} ${classe} ${premier && i === 0 ? SEP : ""}`} />);
}

/** Une ligne par mot-clé, trois groupes de colonnes nommés, puis le Ciblage. */
function TableauCluster({ a, vue, ouvert, r, survoler }: { a: AnalyseCluster; vue: Vue; ouvert: string | null; r: Roles; survoler: Survoler }) {
  const [tout, setTout] = useState(false);
  const { ici, court } = COLONNES[vue];
  const fort = a.cluster.couleur.fort;
  const nCol = 1 + court.length + 1 + ici.length + 1 + court.length + 1;
  // Le groupe « Mot-clé · rapport Google » est en gris pâle, « Ses autres
  // termes » en gris : on compare à eux, on ne les lit pas d'abord.
  const G0 = "text-faint";
  const G2 = "text-muted";
  const ouvrir = (k: string) => {
    setTout(false);
    changer({ [PARAM_MOT_CLE]: ouvert === k ? null : k });
  };

  return (
    <div className="min-w-0 overflow-x-auto">
      <table className="w-full border-collapse text-[12.5px]">
        <thead>
          <tr>
            <th rowSpan={2} className={`${TH} text-left align-bottom`}>
              Mot-clé · clique pour ses termes
            </th>
            <th colSpan={court.length} className={`${TH} ${SEP} border-b-2 border-b-[#e6e4df] text-center ${G0}`}>
              Mot-clé · rapport Google
              <div className="text-[10px] font-normal opacity-75">{SOUS_TITRE_RAPPORT[a.etatRapport]}</div>
            </th>
            <th colSpan={ici.length + 1} className={`${TH} ${SEP} border-b-2 border-b-[#e6e4df] text-center`} style={{ color: fort }}>
              Dans ce cluster
              <div className="text-[10px] font-normal opacity-75">ses termes arrivés par ce mot-clé</div>
            </th>
            <th colSpan={court.length + 1} className={`${TH} ${SEP} border-b-2 border-b-[#e6e4df] text-center ${G2}`}>
              Ses autres termes
              <div className="text-[10px] font-normal opacity-75">hors ce cluster, pour comparer</div>
            </th>
            <th rowSpan={2} className={`${TH} ${N} align-bottom`} title="De ses termes rangés dans des clusters, la part qui est dans celui-ci.">
              Ciblage ⓘ
            </th>
          </tr>
          <tr>
            {court.map((col, i) => (
              <th key={col.nom} className={`${TH} ${N} ${G0} ${i === 0 ? SEP : ""}`}>
                {col.nom}
              </th>
            ))}
            <th className={`${TH} ${N} ${SEP}`}>Termes</th>
            {ici.map((col) => (
              <th key={col.nom} className={`${TH} ${N}`}>
                {col.nom}
              </th>
            ))}
            <th className={`${TH} ${N} ${SEP} ${G2}`}>Termes</th>
            {court.map((col) => (
              <th key={col.nom} className={`${TH} ${N} ${G2}`}>
                {col.nom}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {a.motsCles.map((k) => {
            const estOuvert = k.motCle === ouvert;
            const montres = tout ? k.termes : k.termes.slice(0, TERMES_VISIBLES);
            return (
              <Fragment key={k.motCle}>
                <tr
                  onClick={() => ouvrir(k.motCle)}
                  onMouseEnter={() => survoler(k.motCle)}
                  onMouseLeave={() => survoler(null)}
                  className={`cursor-pointer hover:bg-canvas ${estOuvert ? "bg-canvas font-semibold" : ""}`}
                >
                  <td className={`${TD} whitespace-nowrap`}>
                    <button
                      type="button"
                      aria-expanded={estOuvert}
                      onClick={(e) => {
                        e.stopPropagation();
                        ouvrir(k.motCle);
                      }}
                      className="text-left text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
                    >
                      <span className="text-[10px]" style={{ color: fort }}>
                        ◆
                      </span>{" "}
                      {estOuvert ? "▾" : "▸"} {nomMotCle(k.motCle)}
                    </button>
                    <RoleDe r={r} motCle={k.motCle} />
                  </td>
                  {k.rapport
                    ? cellules(court, k.rapport, G0, true)
                    : court.map((col, i) => (
                        <td key={col.nom} className={`${TD} ${N} ${G0} ${i === 0 ? SEP : ""}`} title={SANS_RAPPORT[a.etatRapport]}>
                          —
                        </td>
                      ))}
                  <td className={`${TD} ${N} ${SEP}`}>
                    <b className="font-semibold">{k.n}</b> <span className="text-[10px] text-muted">· {pourcentRond(k.part)}</span>
                  </td>
                  {cellules(ici, k, "")}
                  {k.autres ? (
                    <>
                      <td className={`${TD} ${N} ${SEP} ${G2}`}>{k.autres.termes}</td>
                      {cellules(court, k.autres, G2)}
                    </>
                  ) : (
                    <td colSpan={court.length + 1} className={`${TD} ${N} ${SEP} ${G2}`}>
                      —
                    </td>
                  )}
                  <td className={`${TD} ${N}`} title={`${k.n} de ses ${k.nRanges} termes rangés dans des clusters sont ici.`}>
                    <span className="mr-1.5 inline-block h-[7px] w-14 overflow-hidden rounded bg-[#e6e4df] align-[1px]">
                      <b className="block h-full" style={{ width: `${Math.min(1, k.ciblage) * 100}%`, background: fort }} />
                    </span>
                    <b className="font-semibold">{pourcentRond(k.ciblage)}</b>
                    <div className="text-[10px] font-normal text-muted">{motCiblage(k.ciblage)}</div>
                  </td>
                </tr>
                {estOuvert && k.ecart && (
                  <tr className="bg-canvas text-[12px]">
                    <td colSpan={nCol} className={`${TD} pl-7 text-muted`}>
                      Google compte <b className="font-semibold text-ink">{entier(k.ecart.google)} clics</b> à ce mot-clé ; tous ses termes détaillés en font{" "}
                      <b className="font-semibold text-ink">{entier(k.ecart.detailles)}</b>. <b className="font-semibold text-ink">{entier(k.ecart.caches)} clics</b> de ce
                      mot-clé viennent de termes que Google ne détaille pas.
                    </td>
                  </tr>
                )}
                {estOuvert &&
                  montres.map((t) => (
                    <tr key={t.terme} className="bg-canvas text-[12px]">
                      <td className={`${TD} pl-7`}>{t.terme}</td>
                      {vides(court.length, "", true)}
                      <td className={`${TD} ${SEP}`} />
                      {cellules(ici, t, "text-muted")}
                      {vides(court.length + 1, "", true)}
                      <td className={TD} />
                    </tr>
                  ))}
                {estOuvert && k.n > TERMES_VISIBLES && (
                  <tr className="bg-canvas">
                    <td colSpan={nCol} className={`${TD} pl-7`}>
                      <button type="button" onClick={() => setTout((x) => !x)} className="rounded-md border border-line bg-white px-2.5 py-0.5 text-[12px] text-ink">
                        {tout ? `Montrer les ${TERMES_VISIBLES} premiers` : `Voir ses ${k.n} termes de ce cluster`}
                      </button>
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
        <tfoot>
          <tr className="font-semibold">
            <td className="border-t-2 border-line px-1 py-1.5">
              Total des termes de ce cluster
              <div className="text-[10px] font-normal text-muted">ceux que Google détaille</div>
            </td>
            {vides(court.length, "border-t-2", true)}
            <td className={`${TD} ${N} ${SEP} border-t-2`}>{a.nTermes}</td>
            {cellules(ici, a, "border-t-2")}
            {vides(court.length + 1, "border-t-2", true)}
            <td className={`${TD} border-t-2`} />
          </tr>
        </tfoot>
      </table>
      <NoteRapport a={a} />
    </div>
  );
}

/** Sous le titre du groupe « Mot-clé · rapport Google », selon ce que la
 *  lecture du rapport de mots-clés a rendu (`etatRapport`). */
const SOUS_TITRE_RAPPORT: Record<AnalyseCluster["etatRapport"], string> = {
  lu: "tous ses termes, détaillés ou non",
  vide: "aucune ligne pour cette campagne",
  illisible: "pas pu être lu",
};

const SANS_RAPPORT: Record<AnalyseCluster["etatRapport"], string> = {
  lu: "Le rapport de mots-clés de Google n'a pas de ligne pour ce mot-clé sur la fenêtre des clusters.",
  vide: "Le rapport de mots-clés de Google n'a aucune ligne pour cette campagne sur la fenêtre des clusters.",
  illisible: "Le rapport de mots-clés de Google n'a pas pu être lu.",
};

/** Ce que le groupe « Mot-clé · rapport Google » ne montre pas d'emblée : la
 *  fenêtre qu'il couvre, qu'un écart avec les termes détaillés existe, ou
 *  pourquoi il reste « — ». */
function NoteRapport({ a }: { a: AnalyseCluster }) {
  if (a.etatRapport !== "lu")
    return (
      <p className="mt-2 text-[12.5px] text-muted">
        {a.etatRapport === "vide"
          ? "Le rapport de mots-clés de Google n'a aucune ligne pour cette campagne sur la fenêtre des clusters : il arrive au prochain passage de la récolte. Le groupe « Mot-clé · rapport Google » reste « — »."
          : "Le rapport de mots-clés de Google n'a pas pu être lu : le groupe « Mot-clé · rapport Google » reste « — ». Les autres chiffres du tableau ne sont pas touchés."}
      </p>
    );
  const avecEcart = a.motsCles.filter((k) => k.ecart).length;
  return (
    <p className="mt-2 text-[12.5px] text-muted">
      « Mot-clé · rapport Google » : le mot-clé tel que Google le compte sur la fenêtre des clusters, tous groupes d&apos;annonces confondus.
      {avecEcart > 0 &&
        (avecEcart === 1
          ? " Un mot-clé compte plus de clics que ses termes détaillés : ouvre-le pour voir l'écart."
          : ` ${avecEcart} mots-clés comptent plus de clics que leurs termes détaillés : ouvre-en un pour voir l'écart.`)}
    </p>
  );
}

// ── La vue d'ensemble : où vivent tes mots-clés ─────────────────────────────

function LigneTerme({ t, n }: { t: Lien; n: number }) {
  return (
    <tr className="bg-canvas text-[12px] text-muted">
      <td className={`${TD} pl-11 text-ink`}>{t.terme}</td>
      <td className={`${TD} ${N}`}>{entier(t.impressions)} impr.</td>
      <td className={`${TD} ${N}`}>{entier(t.clics)}</td>
      <td className={`${TD} ${N}`}>{pourcent(ctrDe(t))}</td>
      <td className={`${TD} ${N}`}>{francs(cpcDe(t))}</td>
      <td className={`${TD} ${N}`}>{francs(t.cout)}</td>
      <td colSpan={n} className={TD} />
    </tr>
  );
}

function VueEnsemble({ module, ouvert, deplie, r, survoler }: { module: Lu; ouvert: string | null; deplie: string | null; r: Roles; survoler: Survoler }) {
  const v = useMemo(() => vueEnsemble(module), [module]);
  const detail = useMemo(() => (ouvert ? detailMotCle(module, ouvert) : []), [module, ouvert]);
  // Après les 6 colonnes fixes (mot-clé, termes, clics, CTR, CPC, clusters) :
  // les clusters de la matrice et « autres ».
  const reste = v.colonnes.length + 1;
  const nCol = 6 + reste;
  const choisir = (id: string) => changer({ [PARAM_GRAPPE]: id, [PARAM_DEPLIE]: null });
  const ouvrir = (k: string) => changer({ [PARAM_MOT_CLE]: ouvert === k ? null : k, [PARAM_DEPLIE]: null });

  return (
    <div className="min-w-0">
      <h3 className="text-[12.5px] font-semibold uppercase tracking-[0.06em] text-muted">Vue d&apos;ensemble · où vivent tes mots-clés</h3>
      <p className="mb-2 mt-1 max-w-[90ch] text-[12.5px] text-muted">
        Chaque ligne : un mot-clé, ses chiffres (tous ses termes détaillés) et les clusters où Google a rangé ses termes (la ligne fait 100 %).{" "}
        <b className="font-semibold text-ink">Clique un mot-clé</b> pour ses chiffres cluster par cluster, puis un cluster pour ses termes.{" "}
        <b className="font-semibold text-ink">Clique une case</b> pour aller droit aux termes de ce mot-clé dans ce cluster.
      </p>
      <div className="min-w-0 overflow-x-auto">
        <table className="w-full border-collapse text-[12.5px]">
          <thead>
            <tr>
              <th className={`${TH} text-left align-bottom`}>Mot-clé</th>
              <th className={`${TH} ${N} align-bottom`}>
                Termes<div className="text-[10px] font-normal opacity-75">dans des clusters / en tout</div>
              </th>
              <th className={`${TH} ${N} align-bottom`}>Clics</th>
              <th className={`${TH} ${N} align-bottom`}>CTR</th>
              <th className={`${TH} ${N} align-bottom`}>CPC</th>
              <th className={`${TH} ${N} align-bottom`}>Clusters</th>
              {v.colonnes.map((c) => (
                <th key={c.id} className="h-[130px] max-w-[54px] px-0.5 pb-1 align-bottom">
                  <button
                    type="button"
                    onClick={() => choisir(c.id)}
                    title={`Ouvrir « ${c.nom} »`}
                    className="max-h-[126px] overflow-hidden text-left text-[11px] font-semibold hover:underline [writing-mode:vertical-rl] rotate-180"
                    style={{ color: c.couleur.fort }}
                  >
                    ● {c.nom}
                  </button>
                </th>
              ))}
              <th className="h-[130px] px-0.5 pb-1 align-bottom">
                <span className="text-[11px] font-normal text-muted [writing-mode:vertical-rl] rotate-180">autres</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {v.lignes.map((l) => {
              const estOuvert = l.motCle === ouvert;
              const autres = autresDe(l, v.colonnes);
              return (
                <Fragment key={l.motCle}>
                  <tr
                    onClick={() => ouvrir(l.motCle)}
                    onMouseEnter={() => survoler(l.motCle)}
                    onMouseLeave={() => survoler(null)}
                    className={`cursor-pointer hover:bg-canvas ${estOuvert ? "bg-canvas font-semibold" : ""}`}
                >
                    <td className={`${TD} whitespace-nowrap`}>
                      <button
                        type="button"
                        aria-expanded={estOuvert}
                        onClick={(e) => {
                          e.stopPropagation();
                          ouvrir(l.motCle);
                        }}
                        className="text-left text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
                      >
                        {estOuvert ? "▾" : "▸"} {nomMotCle(l.motCle)}
                      </button>
                      <RoleDe r={r} motCle={l.motCle} />
                    </td>
                    <td className={`${TD} ${N}`}>
                      {l.n} <span className="text-[10px] text-muted">/ {l.nTotal ?? "—"}</span>
                    </td>
                    <td className={`${TD} ${N}`}>{entier(l.chiffres.clics)}</td>
                    <td className={`${TD} ${N}`}>{pourcent(ctrDe(l.chiffres))}</td>
                    <td className={`${TD} ${N}`}>{francs(cpcDe(l.chiffres))}</td>
                    <td className={`${TD} ${N}`}>{l.nClusters}</td>
                    {v.colonnes.map((c) => {
                      const n = l.parCluster.get(c.id) ?? 0;
                      if (!n) return <td key={c.id} className="border border-white" />;
                      const part = n / l.n;
                      const sel = estOuvert && deplie === c.id;
                      return (
                        <td
                          key={c.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            changer(sel ? { [PARAM_MOT_CLE]: null, [PARAM_DEPLIE]: null } : { [PARAM_MOT_CLE]: l.motCle, [PARAM_DEPLIE]: c.id });
                          }}
                          title={`Voir ces ${n} termes`}
                          className={`min-w-[54px] cursor-pointer border border-white text-center text-[11px] tabular-nums ${sel ? "outline outline-[2.5px] -outline-offset-2 outline-[#e8590c]" : ""}`}
                          style={{ background: teinte(c.couleur.fort, part), color: part > 0.6 ? "#fff" : "#0e0f12" }}
                        >
                          {pourcentRond(part)}
                          <div className="text-[10px] opacity-75">{n} termes</div>
                        </td>
                      );
                    })}
                    <td className="border border-white text-center text-[11px] tabular-nums text-muted">
                      {autres > 0 && (
                        <>
                          {pourcentRond(autres / l.n)}
                          <div className="text-[10px] opacity-75">{autres} termes</div>
                        </>
                      )}
                    </td>
                  </tr>
                  {estOuvert && (
                    <>
                      <tr className="bg-canvas">
                        <td colSpan={nCol} className={`${TD} pl-6 text-[10px] text-muted`}>
                          {detail.length
                            ? "Cluster · termes · part de ses termes — puis impressions, clics, CTR, CPC et coût de ses termes dans ce cluster"
                            : "Aucun de ses termes n'est rangé dans un cluster de Google."}
                        </td>
                      </tr>
                      {detail.map((g) => {
                        const estDeplie = g.cluster.id === deplie;
                        return (
                          <Fragment key={g.cluster.id}>
                            <tr
                              onClick={() => changer({ [PARAM_DEPLIE]: estDeplie ? null : g.cluster.id })}
                              className={`cursor-pointer bg-canvas text-[12px] ${estDeplie ? "font-semibold" : ""}`}
                            >
                              <td className={`${TD} whitespace-nowrap pl-6`}>
                                {estDeplie ? "▾" : "▸"} <span style={{ color: g.cluster.couleur.fort }}>●</span> {g.cluster.nom}{" "}
                                <span className="text-[10px] font-normal text-muted">
                                  · {g.n} termes · {pourcentRond(g.part)}
                                </span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    choisir(g.cluster.id);
                                  }}
                                  title="Analyser ce cluster"
                                  className="ml-2 text-[11px] font-normal text-muted underline hover:text-ink"
                                >
                                  ouvrir ↗
                                </button>
                              </td>
                              <td className={`${TD} ${N} text-muted`}>{entier(g.impressions)} impr.</td>
                              <td className={`${TD} ${N} text-muted`}>{entier(g.clics)}</td>
                              <td className={`${TD} ${N} text-muted`}>{pourcent(ctrDe(g))}</td>
                              <td className={`${TD} ${N} text-muted`}>{francs(cpcDe(g))}</td>
                              <td className={`${TD} ${N} text-muted`}>{francs(g.cout)}</td>
                              <td colSpan={reste} className={TD} />
                            </tr>
                            {estDeplie && g.termes.map((t) => <LigneTerme key={t.terme} t={t} n={reste} />)}
                          </Fragment>
                        );
                      })}
                    </>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      {v.lignes.length === 0 && <p className="mt-2 text-[13px] text-muted">Aucun terme de recherche lu pour cette campagne sur la fenêtre des clusters.</p>}
    </div>
  );
}

