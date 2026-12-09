"use client";

import { useMemo, useRef, useState, type MouseEvent, type ReactNode } from "react";
import {
  etatTerme,
  foyerDe,
  graduation,
  MARGE_MINI,
  miniCarte,
  nommes,
  placerDisques,
  type Carte,
  type EtatTerme,
  type PointTerme,
} from "@/lib/google/carte";
import { entier, nomMotCle, pourcent, pourcentRond, type AnalyseCluster, type ClusterLu, type ModuleClusters } from "@/lib/google/clusters";

// ── LA CARTE DE PROXIMITÉ ET LA MINI-CARTE ──────────────────────────────────
//
// Ticket 18 : la carte de la maquette v15 (ticket 12, maquettes v10 à v15),
// au-dessus du module Clusters. Le calcul — positions filtrées, disques placés,
// étiquettes, échelles de la mini-carte — est dans `lib/google/carte.ts`
// (testé, harnais `.scratch/google-ads/harnais/18-la-carte/`) ; ce composant
// dessine et relaie les gestes.
//
// Du SVG écrit à la main : le site n'a aucune bibliothèque de graphes, et la
// carte n'a besoin que de cercles, de chemins et de deux échelles. Le dessin
// se fait dans un repère fixe (`viewBox` de 1 000 de large) : le placement ne
// dépend pas de la largeur de l'écran, donc le serveur et le navigateur
// rendent la même carte, sans mesure.
//
// Les gestes : un clic sur un disque ou un terme choisit son cluster (`gg`) ;
// un nouveau clic, un clic dans le vide ou Échap (tenu par le module)
// désélectionnent. Survoler un disque allume son point sur la mini-carte, et
// inversement ; survoler un losange allume les termes de son mot-clé.

type Lu = Extract<ModuleClusters, { etat: "lu" }>;
type CarteLue = Extract<Carte, { etat: "lue" }>;

const LARGEUR = 1000;
const HAUTEUR = 540;
const HAUTEUR_AGRANDIE = 820;
const MINI_L = 250;
const MINI_H = 170;

const RAYON: Record<EtatTerme, number> = { efface: 1.5, repos: 2.2, pale: 3, fort: 3.8 };
const OPACITE: Record<EtatTerme, number> = { efface: 0.14, repos: 0.75, pale: 0.4, fort: 1 };
const ORDRE: Record<EtatTerme, number> = { efface: 0, repos: 1, pale: 2, fort: 3 };

const ENCRE = "#0e0f12";
const MUET = "#5a5d66";
const TRAIT = "rgba(14,15,18,0.12)";

/** Un losange d'aire `aire`, comme `d3.symbolDiamond`. */
function losange(aire: number): string {
  const y = Math.sqrt(aire / (2 * 0.5773502691896257));
  const x = y * 0.5773502691896257;
  return `M0,${-y.toFixed(2)}L${x.toFixed(2)},0L0,${y.toFixed(2)}L${-x.toFixed(2)},0Z`;
}

const court = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

type Bulle = { x: number; y: number; contenu: ReactNode } | null;

export function CarteClusters({
  carte,
  module: m,
  analyse,
  choisi,
  survole,
  fixe,
  choisir,
  survolerMotCle,
}: {
  carte: CarteLue;
  module: Lu;
  /** Le cluster choisi, analysé ; `null` sans choix. */
  analyse: AnalyseCluster | null;
  choisi: string | null;
  /** Le mot-clé que la souris survole dans un tableau ou sur un losange. */
  survole: string | null;
  /** Le mot-clé fixé par un clic (`gk`). */
  fixe: string | null;
  /** Choisir un cluster, ou le désélectionner s'il l'est déjà ; `null` = désélectionner. */
  choisir: (id: string | null) => void;
  survolerMotCle: (motCle: string | null) => void;
}) {
  const [grande, setGrande] = useState(false);
  const [survolCluster, setSurvolCluster] = useState<string | null>(null);
  const [bulle, setBulle] = useState<Bulle>(null);
  const cadre = useRef<HTMLDivElement>(null);
  const H = grande ? HAUTEUR_AGRANDIE : HAUTEUR;

  const parId = useMemo(() => new Map(m.clusters.map((c) => [c.id, c])), [m.clusters]);
  const disques = useMemo(() => placerDisques(carte, m.clusters, LARGEUR, H), [carte, m.clusters, H]);
  const mini = useMemo(() => miniCarte(m.clusters, MINI_L, MINI_H), [m.clusters]);
  const foyer = foyerDe(m, choisi, survole, fixe);
  const nDuMotCle = (id: string) => (foyer?.mode === "mot-clé" ? foyer.parCluster.get(id) ?? 0 : 0);
  const enJeu = (id: string) => !foyer || id === choisi || nDuMotCle(id) > 0;
  const aNommer = nommes(
    carte,
    m.clusters.map((c) => c.id),
    choisi,
    foyer?.mode === "mot-clé" ? foyer.parCluster : undefined
  );

  const sx = (t: PointTerme) => 26 + t.x * (LARGEUR - 52);
  const sy = (t: PointTerme) => H - 26 - t.y * (H - 52);
  const termes = [...carte.termes]
    .map((t) => ({ t, e: etatTerme(t, foyer, choisi) }))
    .sort((a, b) => ORDRE[a.e] - ORDRE[b.e]);

  const montrer = (e: MouseEvent, contenu: ReactNode) => {
    const r = cadre.current?.getBoundingClientRect();
    if (r) setBulle({ x: e.clientX - r.left, y: e.clientY - r.top, contenu });
  };
  const cacher = () => {
    setBulle(null);
    setSurvolCluster(null);
  };

  // Les losanges : les mots-clés du cluster choisi, à leur place DANS ce
  // cluster (maquette v13 : un seul losange par mot-clé) ; dans la vue
  // d'ensemble, le mot-clé suivi en entier (maquette v11).
  const losanges: { motCle: string; impressions: number; clics: number; couleur: string }[] = !foyer
    ? []
    : foyer.mode === "cluster"
      ? (analyse?.motsCles ?? []).flatMap((k) =>
          k.impressions === null || k.clics === null ? [] : [{ motCle: k.motCle, impressions: k.impressions, clics: k.clics, couleur: analyse!.cluster.couleur.fort }]
        )
      : m.totaux
          .filter((t) => t.motCle === foyer.motCle && t.impressions !== null && t.clics !== null)
          .map((t) => ({ motCle: t.motCle, impressions: t.impressions as number, clics: t.clics as number, couleur: ENCRE }));
  const actif = (k: string) => foyer !== null && k === foyer.motCle;
  const losangeNomme = losanges.find((k) => actif(k.motCle));

  return (
    <div className="min-w-0">
      <div className="mb-2 flex flex-wrap items-baseline gap-2">
        <h3 className="text-[12.5px] font-semibold uppercase tracking-[0.06em] text-muted">Carte des termes · proximité</h3>
        <button
          type="button"
          onClick={() => setGrande((g) => !g)}
          className="ml-auto rounded-md border border-line bg-white px-2.5 py-0.5 text-[12px] text-ink hover:bg-canvas"
        >
          {grande ? "Réduire la carte" : "Agrandir la carte"}
        </button>
      </div>

      <div ref={cadre} className="relative min-w-0 overflow-hidden rounded-2xl border border-line bg-white">
        <svg viewBox={`0 0 ${LARGEUR} ${H}`} className="block h-auto w-full" role="img" aria-label="Carte des termes : chaque cluster au milieu de ses termes">
          <rect width={LARGEUR} height={H} fill="transparent" onClick={() => choisi && choisir(null)} />
          <g>
            {termes.map(({ t, e }) => {
              const c = parId.get(t.cluster);
              if (!c) return null;
              return (
                <circle
                  key={t.cle}
                  cx={sx(t).toFixed(1)}
                  cy={sy(t).toFixed(1)}
                  r={RAYON[e]}
                  opacity={OPACITE[e]}
                  fill={e === "efface" || e === "repos" ? c.couleur.clair : c.couleur.fort}
                  stroke={e === "fort" ? "#fff" : "none"}
                  strokeWidth={0.8}
                  className="cursor-pointer"
                  onMouseMove={(ev) => {
                    setSurvolCluster(c.id);
                    montrer(
                      ev,
                      <>
                        <b>{t.terme}</b>
                        <br />
                        <span style={{ color: c.couleur.fort }}>●</span> {c.nom}
                        <br />
                        {entier(t.clics)} clics · {entier(t.impressions)} impr.
                      </>
                    );
                  }}
                  onMouseLeave={cacher}
                  onClick={(ev) => {
                    ev.stopPropagation();
                    choisir(c.id);
                  }}
                />
              );
            })}
          </g>
          <g>
            {[...disques]
              .sort((a, b) => b.r - a.r)
              .map((d) => {
                const c = parId.get(d.id) as ClusterLu;
                const n = nDuMotCle(d.id);
                const estChoisi = d.id === choisi;
                const survol = d.id === survolCluster;
                return (
                  <g
                    key={d.id}
                    transform={`translate(${d.x},${d.y})`}
                    className="cursor-pointer"
                    onMouseMove={(ev) => {
                      setSurvolCluster(d.id);
                      montrer(
                        ev,
                        <>
                          <b>{c.nom}</b>
                          <br />
                          {entier(c.impressions)} impr. · {entier(c.clics)} clics · CTR {pourcent(c.ctr)}
                          <br />
                          {carte.centres.find((p) => p.id === d.id)?.termes ?? 0} termes placés
                          {n > 0 && (
                            <>
                              <br />
                              {n} termes de ce mot-clé
                            </>
                          )}
                        </>
                      );
                    }}
                    onMouseLeave={cacher}
                    onClick={(ev) => {
                      ev.stopPropagation();
                      choisir(d.id);
                    }}
                  >
                    <circle
                      r={d.r}
                      fill={c.couleur.clair}
                      opacity={estChoisi ? 0.35 : enJeu(d.id) ? (foyer ? 0.5 : 0.6) : 0.1}
                      stroke={survol ? ENCRE : estChoisi || n ? c.couleur.fort : "none"}
                      strokeWidth={estChoisi ? 3 : 2}
                    />
                  </g>
                );
              })}
          </g>
          {/* Les étiquettes par-dessus tous les disques, pour qu'un gros
              voisin ne les recouvre pas. */}
          <g pointerEvents="none">
            {disques
              .filter((d) => aNommer.has(d.id))
              .map((d) => {
                const c = parId.get(d.id) as ClusterLu;
                const n = nDuMotCle(d.id);
                const fortEtiquette = !foyer || d.id === choisi || n >= 10;
                const dy = d.r > 26 ? 0 : d.r + 12;
                return (
                  <g key={d.id} transform={`translate(${d.x},${d.y + dy})`} opacity={fortEtiquette ? 1 : 0.45} style={{ paintOrder: "stroke" }}>
                    <text textAnchor="middle" dy="-0.1em" fontSize={12} fontWeight={600} fill={ENCRE} stroke="#fff" strokeWidth={3}>
                      {court(c.nom, 30)}
                    </text>
                    <text textAnchor="middle" dy="1.15em" fontSize={10.5} fontWeight={n ? 700 : 400} fill={n ? c.couleur.fort : MUET} stroke="#fff" strokeWidth={3}>
                      {n && foyer?.mode === "mot-clé"
                        ? `${n} termes du mot-clé (${pourcentRond(n / foyer.n)})`
                        : `${entier(c.impressions)} impr. · ${entier(c.clics)} clics`}
                    </text>
                  </g>
                );
              })}
          </g>
        </svg>

        {/* La mini-carte : en surimpression sur un écran large, sous la carte
            sur un téléphone, où elle cacherait la moitié des termes. */}
        <div className="border-t border-line bg-white px-2 py-1.5 sm:absolute sm:right-2.5 sm:top-2.5 sm:rounded-[10px] sm:border sm:shadow-card">
          <div className="text-[10.5px] uppercase tracking-[0.05em] text-muted">Performance des clusters · ● cluster · ◆ mot-clé</div>
          {mini ? (
            <svg viewBox={`0 0 ${MINI_L} ${MINI_H}`} className="block h-auto w-full sm:w-[250px]" role="img" aria-label="Chaque cluster en impressions et en clics">
              <g transform={`translate(0,${MINI_H - MARGE_MINI.bas})`}>
                <line x1={MARGE_MINI.gauche} x2={MINI_L - MARGE_MINI.droite - 12} stroke={TRAIT} />
                {mini.graduationsX.map((v) => (
                  <text key={v} x={mini.x(v).toFixed(1)} y={12} textAnchor="middle" fontSize={9} fill={MUET}>
                    {graduation(v)}
                  </text>
                ))}
              </g>
              {mini.graduationsY.map((v) => (
                <g key={v} transform={`translate(0,${mini.y(v).toFixed(1)})`}>
                  <line x1={MARGE_MINI.gauche - 3} x2={MARGE_MINI.gauche} stroke={TRAIT} />
                  <text x={MARGE_MINI.gauche - 5} dy="0.32em" textAnchor="end" fontSize={9} fill={MUET}>
                    {graduation(v)}
                  </text>
                </g>
              ))}
              <text x={MINI_L - MARGE_MINI.droite} y={MINI_H - 2} textAnchor="end" fontSize={8.5} fill={MUET}>
                impressions →
              </text>
              <text x={2} y={MARGE_MINI.haut + 4} fontSize={8.5} fill={MUET}>
                clics
              </text>
              {mini.lignesCtr.map((l) => (
                <g key={l.ctr}>
                  <path d={l.chemin} fill="none" stroke={MUET} strokeDasharray="2 3" opacity={0.6} />
                  <text x={l.etiquette.x} y={l.etiquette.y} textAnchor="end" fontSize={8.5} fill={MUET}>
                    CTR {pourcentRond(l.ctr)}
                  </text>
                </g>
              ))}
              {[...m.clusters]
                .filter((c) => c.impressions !== null && c.impressions > 0 && c.clics !== null)
                .sort((a, b) => Number(enJeu(a.id)) - Number(enJeu(b.id)))
                .map((c) => (
                  <circle
                    key={c.id}
                    cx={mini.x(c.impressions as number).toFixed(1)}
                    cy={mini.y(c.clics as number).toFixed(1)}
                    r={mini.r(c.impressions as number).toFixed(1)}
                    fill={enJeu(c.id) && foyer ? c.couleur.fort : c.couleur.clair}
                    opacity={enJeu(c.id) ? 0.95 : 0.25}
                    stroke={c.id === survolCluster || c.id === choisi ? ENCRE : "none"}
                    strokeWidth={2}
                    className="cursor-pointer"
                    onClick={() => choisir(c.id)}
                    onMouseMove={(ev) => {
                      setSurvolCluster(c.id);
                      montrer(
                        ev,
                        <>
                          <b>{c.nom}</b> (cluster)
                          <br />
                          {entier(c.impressions)} impr. · {entier(c.clics)} clics · CTR {pourcent(c.ctr)}
                        </>
                      );
                    }}
                    onMouseLeave={cacher}
                  />
                ))}
              {[...losanges]
                .sort((a, b) => Number(actif(a.motCle)) - Number(actif(b.motCle)))
                .map((k) => (
                  <path
                    key={k.motCle}
                    d={losange(actif(k.motCle) ? 110 : 42)}
                    transform={`translate(${mini.x(Math.max(1, k.impressions)).toFixed(1)},${mini.y(k.clics).toFixed(1)})`}
                    fill={k.couleur}
                    stroke="#fff"
                    strokeWidth={1.2}
                    opacity={foyer?.motCle === null || actif(k.motCle) ? 1 : 0.55}
                    className="cursor-pointer"
                    onMouseMove={(ev) => {
                      montrer(
                        ev,
                        <>
                          ◆ <b>{nomMotCle(k.motCle)}</b> (mot-clé{foyer?.mode === "cluster" ? ", dans ce cluster" : ""})
                          <br />
                          {entier(k.impressions)} impr. · {entier(k.clics)} clics · CTR {pourcent(k.clics / k.impressions)}
                        </>
                      );
                      if (foyer?.mode === "cluster") survolerMotCle(k.motCle);
                    }}
                    onMouseLeave={() => {
                      cacher();
                      if (foyer?.mode === "cluster") survolerMotCle(null);
                    }}
                  />
                ))}
              {losangeNomme && (
                <text
                  x={Math.min(mini.x(Math.max(1, losangeNomme.impressions)) + 7, MINI_L - 70).toFixed(1)}
                  y={(mini.y(losangeNomme.clics) - 6).toFixed(1)}
                  fontSize={9}
                  fontWeight={600}
                  fill={ENCRE}
                  stroke="#fff"
                  strokeWidth={3}
                  style={{ paintOrder: "stroke" }}
                >
                  {court(nomMotCle(losangeNomme.motCle), 26)}
                </text>
              )}
            </svg>
          ) : (
            <p className="max-w-[250px] py-2 text-[11.5px] text-muted">Aucun cluster n&apos;a à la fois des impressions et des clics rendus par Google.</p>
          )}
        </div>

        {bulle && (
          <div
            className="pointer-events-none absolute z-10 max-w-[260px] rounded-md border border-line bg-white px-2 py-1 text-[11.5px] leading-snug text-ink shadow-card"
            style={{ left: Math.min(bulle.x + 12, (cadre.current?.clientWidth ?? 0) - 270), top: bulle.y + 12 }}
          >
            {bulle.contenu}
          </div>
        )}
      </div>

      <p className="mt-2 text-[11.5px] text-muted">
        Taille du disque = impressions · Couleur = le cluster (ses termes en plus clair) · Proches = termes qui s&apos;écrivent de la même façon · Mini-carte : ● cluster, ◆
        mot-clé ; pointillés = CTR 5 % et 20 %
      </p>
      {carte.horsCarte.length > 0 && (
        <p className="mt-1 text-[11.5px] text-muted">
          <b className="font-semibold text-ink">Hors carte</b> (aucun terme placé) :{" "}
          {carte.horsCarte.map((c, i) => (
            <span key={c.id}>
              {i > 0 && " ; "}
              <span style={{ color: c.couleur.fort }}>●</span> {c.nom} · {entier(c.impressions)} impr. · {entier(c.clics)} clics
            </span>
          ))}
        </p>
      )}
      <p className="mt-1 text-[12.5px] text-muted">
        {!foyer ? (
          "Survole un disque, un terme ou un point de la mini-carte ; clique pour ouvrir un cluster."
        ) : foyer.mode === "cluster" ? (
          foyer.motCle !== null ? (
            <>
              <span style={{ color: analyse?.cluster.couleur.fort }}>◆</span> « <b className="font-semibold text-ink">{nomMotCle(foyer.motCle)}</b> » : ses termes dans ce
              cluster, en plein.
            </>
          ) : (
            <>
              <span style={{ color: analyse?.cluster.couleur.fort }}>●</span> Les termes de « <b className="font-semibold text-ink">{analyse?.cluster.nom}</b> ». Survole un
              mot-clé du tableau pour voir les siens.
            </>
          )
        ) : (
          <>
            {foyer.apercu ? "Aperçu" : "Suivi"} : « <b className="font-semibold text-ink">{nomMotCle(foyer.motCle)}</b> », {foyer.n} termes dans {foyer.parCluster.size}{" "}
            clusters.
          </>
        )}
      </p>
    </div>
  );
}
