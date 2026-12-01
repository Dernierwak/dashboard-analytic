"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState, type KeyboardEvent, type ReactNode } from "react";
import { DEVISE, nombre } from "@/lib/google/lecture";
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

// ── LE GRAPHE EN GRAPPES, LA LISTE, LES TERMES ──────────────────────────────
//
// Carte, issue 21 : le graphe « comme un Obsidian » validé par David — un rond
// par grappe, ses termes reliés autour ; un terme rangé dans deux grappes relie
// les deux. La disposition sort d'une petite simulation de forces, calculée une
// fois et déterministe (aucun hasard : même rendu au serveur et au navigateur).
//
// Retour de David (2026-12-01) — ce qui a changé :
//   · la liste des grappes est EN HAUT, à côté du graphe, parce que c'est elle
//     qui filtre les termes de recherche, rangés EN DESSOUS ;
//   · cliquer une grappe, dans la liste comme dans le graphe, la choisit (un
//     second clic la libère) : elle reste marquée aux deux endroits, et seuls
//     ses termes restent en dessous. Le choix vit dans l'URL (`gg`,
//     `lib/google/termes.ts`) et change sans relire la page ;
//   · le survol d'une bulle dit sa part, avec son dénominateur en toutes
//     lettres, et ses quatre chiffres lus — « — » quand Google ne les donne pas ;
//   · les bulles éclosent et grossissent en douceur (`app/globals.css`,
//     `.grappe-*`), rien pour qui a réduit les animations.

const L = 920;
const H = 580;

// Ce que le graphe dessine — la liste et les termes, eux, montrent TOUT.
// Un compte réel a des milliers de termes (10 106 lignes sur 90 jours chez A,
// carte issue 19) : la simulation est quadratique en nœuds, et au-delà de
// quelques centaines le graphe n'est plus lisible ni calculable au rendu.
const MAX_GRAPPES_DESSINEES = 40;
const MAX_TERMES_PAR_GRAPPE = 8;
/** Les 8 grappes colorées portent leur nom ; les grises seulement au survol. */
const GRAPPES_NOMMEES = 8;
const HACHURE = "#c3c2bb";
/** Même raison que le plafond du graphe : 10 106 lignes ne se rendent pas
 *  d'un coup. La liste s'allonge à la demande. */
const TERMES_PAR_PAGE = 100;
/** L'éclosion des bulles s'étale sur au plus ce délai : au-delà, la dernière
 *  arriverait quand l'œil est déjà parti. */
const ECLOSION_MAX_MS = 480;

type Noeud = {
  cle: string;
  grappe: number;
  texte: string;
  chiffres: Chiffres;
  r: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  centre: boolean;
};
type Lien = { a: number; b: number; long: number };

function disposer(grappes: Grappe[], t: Taille) {
  const val = (v: number | null) => v ?? 0;
  const dessinees = grappes.slice(0, MAX_GRAPPES_DESSINEES);
  const max = Math.max(1, ...dessinees.map((g) => val(g.chiffres[t])));
  // L'AIRE suit la mesure (rayon en racine), avec un plancher pour rester visible.
  const rayon = (v: number, plancher: number) => Math.max(plancher, 44 * Math.sqrt(v / max));
  const noeuds: Noeud[] = [];
  const liens: Lien[] = [];
  const parTexte = new Map<string, number>();
  dessinees.forEach((g, i) => {
    // Spirale à l'angle d'or : les plus grosses au centre, les couleurs réparties.
    const angle = i * 2.39996;
    const dist = 40 + 34 * Math.sqrt(i);
    const centre =
      noeuds.push({
        cle: g.id,
        grappe: i,
        texte: g.libelle,
        chiffres: g.chiffres,
        r: rayon(val(g.chiffres[t]), 7),
        x: L / 2 + Math.cos(angle) * dist * 1.5,
        y: H / 2 + Math.sin(angle) * dist,
        vx: 0,
        vy: 0,
        centre: true,
      }) - 1;
    g.termes.slice(0, MAX_TERMES_PAR_GRAPPE).forEach((terme, j) => {
      let k = parTexte.get(terme.texte);
      if (k === undefined) {
        const a2 = angle + j * 1.3;
        k =
          noeuds.push({
            cle: `${g.id}:${terme.texte}`,
            grappe: i,
            texte: terme.texte,
            chiffres: terme.chiffres,
            r: rayon(val(terme.chiffres[t]), 2.5),
            x: noeuds[centre].x + Math.cos(a2) * 50,
            y: noeuds[centre].y + Math.sin(a2) * 50,
            vx: 0,
            vy: 0,
            centre: false,
          }) - 1;
        parTexte.set(terme.texte, k);
      }
      liens.push({ a: centre, b: k, long: noeuds[centre].r + noeuds[k].r + 34 });
    });
  });
  for (let it = 0, alpha = 1; it < 300; it++, alpha *= 0.985) {
    for (let i = 0; i < noeuds.length; i++)
      for (let j = i + 1; j < noeuds.length; j++) {
        const p = noeuds[i];
        const q = noeuds[j];
        let dx = q.x - p.x;
        let dy = q.y - p.y;
        const d2 = Math.max(dx * dx + dy * dy, 1);
        const d = Math.sqrt(d2);
        const charge = ((p.centre ? p.r + 10 : 4) * (q.centre ? q.r + 10 : 4) * 5) / d2;
        const chevauche = p.r + q.r + 4 - d;
        const f = (charge + (chevauche > 0 ? chevauche * 0.5 : 0)) * alpha;
        dx /= d;
        dy /= d;
        p.vx -= dx * f;
        p.vy -= dy * f;
        q.vx += dx * f;
        q.vy += dy * f;
      }
    for (const l of liens) {
      const p = noeuds[l.a];
      const q = noeuds[l.b];
      const dx = q.x - p.x;
      const dy = q.y - p.y;
      const d = Math.max(Math.hypot(dx, dy), 1);
      const f = ((d - l.long) / d) * 0.08 * alpha;
      p.vx += dx * f * 0.3;
      p.vy += dy * f * 0.3;
      q.vx -= dx * f;
      q.vy -= dy * f;
    }
    for (const n of noeuds) {
      n.vx += (L / 2 - n.x) * 0.0015 * alpha;
      n.vy += (H / 2 - n.y) * 0.004 * alpha;
      n.x = Math.min(L - n.r - 4, Math.max(n.r + 4, n.x + n.vx));
      n.y = Math.min(H - n.r - 4, Math.max(n.r + 4, n.y + n.vy));
      n.vx *= 0.6;
      n.vy *= 0.6;
    }
  }
  // Dernière passe : plus aucun rond n'en recouvre un autre.
  for (let it = 0; it < 80; it++)
    for (let i = 0; i < noeuds.length; i++)
      for (let j = i + 1; j < noeuds.length; j++) {
        const p = noeuds[i];
        const q = noeuds[j];
        const dx = q.x - p.x;
        const dy = q.y - p.y;
        const d = Math.max(Math.hypot(dx, dy), 0.1);
        const min = p.r + q.r + (p.centre && q.centre ? 18 : 5);
        if (d >= min) continue;
        const k = (min - d) / d / 2;
        p.x -= dx * k;
        p.y -= dy * k;
        q.x += dx * k;
        q.y += dy * k;
      }
  for (const n of noeuds) {
    n.x = Math.min(L - n.r - 4, Math.max(n.r + 4, n.x));
    n.y = Math.min(H - n.r - 4, Math.max(n.r + 4, n.y));
  }
  return { noeuds, liens, dessinees: dessinees.length };
}

const COLONNES: { t: Taille; nom: string }[] = [
  { t: "clics", nom: "Clics" },
  { t: "impressions", nom: "Impr." },
  { t: "conversions", nom: "Conv." },
  { t: "cout", nom: "Coût CHF" },
];
/** L'ordre de l'info-bulle : du plus large (vu) au plus étroit (converti). */
const BULLE: { t: Taille; nom: string }[] = [
  { t: "impressions", nom: "Impressions" },
  { t: "clics", nom: "Clics" },
  { t: "cout", nom: "Coût" },
  { t: "conversions", nom: "Conversions" },
];
const RAISON_SANS_COUT = "Google ne donne pas ce coût";
const nomTaille = (t: Taille) => TAILLES.find((x) => x.cle === t)!.nom.toLowerCase();
const pourcent = (p: number) => `${nombre(p * 100, p < 0.1 ? 1 : 0)} %`;

/** Une commande de tri de la liste, son lien écrit par le serveur (qui tient
 *  les paramètres de la page) ; `href: null` = barrée (Coût en mode Clusters). */
export type CommandeTri = { cle: Taille; nom: string; href: string | null; active: boolean };

/** Un lien du module écrit par le serveur, qui garde la grappe choisie : le
 *  serveur ne la connaît pas (`sansEtatNavigateur`, `lib/google/liens.ts`). */
export function LienGardeGrappe({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  const url = useSearchParams();
  return (
    <Link href={avecGrappe(href, url.get(PARAM_GRAPPE))} scroll={false} className={className}>
      {children}
    </Link>
  );
}

export function GrapheGroupes({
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
  const { noeuds, liens, dessinees } = useMemo(() => disposer(grappes, taille), [grappes, taille]);
  const url = useSearchParams();
  const gg = url.get(PARAM_GRAPPE);
  const choisie = grappeChoisie(grappes, gg);
  const [survol, setSurvol] = useState<number | null>(null);
  // La bulle survolée : un nœud (centre ou terme), pas seulement une grappe.
  const [bulle, setBulle] = useState<number | null>(null);
  /** Ce que le graphe éclaire : la grappe survolée, sinon la choisie. Sans
   *  l'une ni l'autre, tout est également visible. */
  const active = survol ?? choisie;

  // Remplacer, pas empiler : choisir une grappe est un réglage de lecture, et
  // « retour » doit quitter la page, pas défaire dix clics dans la liste.
  const choisir = (i: number) =>
    fermerSurPlace(avecGrappe(`${window.location.pathname}${window.location.search}${window.location.hash}`, basculerGrappe(gg, grappes[i].id)));
  const liberer = () => choisie !== null && choisir(choisie);

  // Un terme partagé appartient à chaque grappe qui le relie.
  const grappesDe = useMemo(() => {
    const m = new Map<number, Set<number>>();
    for (const l of liens) {
      const s = m.get(l.b) ?? new Set<number>();
      s.add(noeuds[l.a].grappe);
      m.set(l.b, s);
    }
    return m;
  }, [liens, noeuds]);
  const dans = (i: number, g: number) => (noeuds[i].centre ? noeuds[i].grappe === g : grappesDe.get(i)?.has(g) ?? false);
  const allume = (i: number) => active === null || dans(i, active);
  const unite = mode === "mots-cles" ? "un mot-clé" : "un cluster de Google";
  const parts = useMemo(() => grappes.map((_, i) => partDeGrappe(grappes, i, taille)), [grappes, taille]);
  const denominateur = denominateurPart(mode, taille, campagne);

  return (
    <div className="space-y-4">
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="relative min-w-0 rounded-2xl border border-line bg-white p-2">
          <svg
            viewBox={`0 0 ${L} ${H}`}
            className="h-auto w-full"
            role="group"
            aria-label={`Graphe : ${unite} par rond, ses termes de recherche reliés autour`}
            onMouseLeave={() => {
              setSurvol(null);
              setBulle(null);
            }}
          >
            <defs>
              <pattern id="hachure-groupes" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <rect width="6" height="6" fill="#efeee9" />
                <line x1="0" y1="0" x2="0" y2="6" stroke={HACHURE} strokeWidth="2.5" />
              </pattern>
            </defs>
            {liens.map((l, i) => {
              const g = grappes[noeuds[l.a].grappe];
              const on = active !== null && noeuds[l.a].grappe === active;
              return (
                <line
                  key={i}
                  className="grappe-trait"
                  x1={noeuds[l.a].x}
                  y1={noeuds[l.a].y}
                  x2={noeuds[l.b].x}
                  y2={noeuds[l.b].y}
                  stroke={on ? g.couleur ?? HACHURE : "#dcdbd5"}
                  strokeOpacity={on ? 0.85 : active === null ? 0.6 : 0.3}
                  strokeWidth={on ? 1.8 : 0.8}
                />
              );
            })}
            {noeuds.map((n, i) => {
              const g = grappes[n.grappe];
              const on = allume(i);
              const hachuree = n.centre && g.couleur === null;
              const estChoisie = n.centre && n.grappe === choisie;
              // Le survol grossit franchement : un terme est petit, il double.
              const echelle = bulle === i ? (n.centre ? 1.16 : 1.9) : estChoisie ? 1.08 : 1;
              const couleur = g.couleur ?? HACHURE;
              return (
                <g
                  key={n.cle}
                  transform={`translate(${n.x} ${n.y})`}
                  onMouseEnter={() => {
                    setSurvol(n.grappe);
                    setBulle(i);
                  }}
                  onClick={() => choisir(n.grappe)}
                  className="cursor-pointer outline-none"
                  {...(n.centre && {
                    role: "button",
                    tabIndex: 0,
                    "aria-pressed": estChoisie,
                    "aria-label": g.libelle,
                    onFocus: () => {
                      setSurvol(n.grappe);
                      setBulle(i);
                    },
                    onBlur: () => {
                      setSurvol(null);
                      setBulle(null);
                    },
                    onKeyDown: (e: KeyboardEvent) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        choisir(n.grappe);
                      }
                    },
                  })}
                >
                  <g className="grappe-eclot" style={{ animationDelay: `${Math.min(n.grappe * 18, ECLOSION_MAX_MS)}ms` }}>
                    {estChoisie && (
                      <>
                        {/* Le battement de la Comparaison (`.halo-pulse`) : la même
                            façon, sur tout le site, de dire « c'est celle-ci ». */}
                        <circle r={n.r + 3} fill={couleur} className="halo-pulse" style={{ transformBox: "fill-box", transformOrigin: "center" }} />
                        <circle r={n.r + 6} fill="none" stroke={couleur} strokeOpacity={0.45} strokeWidth={2} />
                      </>
                    )}
                    <circle
                      className="grappe-noeud"
                      r={n.r}
                      style={{ transform: `scale(${echelle})` }}
                      fill={hachuree ? "url(#hachure-groupes)" : couleur}
                      fillOpacity={n.centre ? (on ? 0.95 : 0.22) : on ? 0.8 : 0.18}
                      stroke={estChoisie ? "#0e0f12" : hachuree ? "#a9a8a1" : "white"}
                      strokeDasharray={hachuree && !estChoisie ? "3 2" : undefined}
                      strokeWidth={estChoisie ? 2.5 : n.centre ? 2 : 1}
                    />
                  </g>
                </g>
              );
            })}
            {noeuds.map((n, i) => {
              const on = active !== null && dans(i, active);
              const montre = n.centre ? n.grappe < GRAPPES_NOMMEES || grappes[n.grappe].couleur === null || on : on;
              if (!montre) return null;
              // Le nom d'un terme part vers l'extérieur de sa grappe, pour ne pas
              // s'empiler sous les autres.
              let x = n.x;
              let y = n.y + n.r + 13;
              let ancre: "start" | "middle" | "end" = "middle";
              if (!n.centre) {
                const c = noeuds.find((m) => m.centre && m.grappe === n.grappe)!;
                const dx = n.x - c.x;
                const dy = n.y - c.y;
                const d = Math.max(Math.hypot(dx, dy), 1);
                x = n.x + (dx / d) * (n.r + 4);
                y = n.y + (dy / d) * (n.r + 4) + 3.5;
                ancre = dx / d > 0.3 ? "start" : dx / d < -0.3 ? "end" : "middle";
                if (ancre === "middle") y += dy > 0 ? 6 : -2;
              }
              const eteint = n.centre && active !== null && !on;
              return (
                <text
                  key={`t${n.cle}`}
                  className="grappe-trait"
                  x={x}
                  y={y}
                  textAnchor={ancre}
                  fontSize={n.centre ? 12 : 10.5}
                  fontWeight={n.centre ? 600 : 400}
                  fill={n.centre ? "#0e0f12" : "#5a5d66"}
                  opacity={eteint ? 0.35 : 1}
                  style={{ paintOrder: "stroke", stroke: "white", strokeWidth: 3, pointerEvents: "none" }}
                >
                  {n.texte}
                </text>
              );
            })}
          </svg>
          {bulle !== null && noeuds[bulle] && (
            <InfoBulle
              n={noeuds[bulle]}
              grappe={grappes[noeuds[bulle].grappe]}
              part={noeuds[bulle].centre ? parts[noeuds[bulle].grappe] : undefined}
              denominateur={denominateur}
              mode={mode}
            />
          )}
          <p className="px-3 pb-2 text-[12px] text-muted">
            Un rond = {unite}, ses termes de recherche reliés autour ; l&apos;aire suit les {nomTaille(taille)}. Survole une bulle pour ses chiffres,
            clique-la pour ne garder que ses termes.
            {grappes.length > dessinees && ` Le graphe montre les ${dessinees} plus grosses ; toutes sont dans la liste.`}
            {` Au plus ${MAX_TERMES_PAR_GRAPPE} termes dessinés par grappe ; la liste en dessous les donne tous.`}
          </p>
        </div>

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

/** Les quatre chiffres d'une bulle, tels que lus : « — » pour un chiffre que
 *  Google n'a pas rendu, jamais 0 ; le coût d'un cluster dit pourquoi il manque. */
function Valeur({ t, v, mode }: { t: Taille; v: number | null; mode: ModeGroupes }) {
  if (t === "cout" && v === null && mode === "clusters") return <span className="text-[12px] font-normal text-white/60">Google ne le donne pas</span>;
  return (
    <>
      {chiffre(t, v)}
      {t === "cout" && v !== null && <span className="ml-0.5 text-[11px] font-normal text-white/60">{DEVISE}</span>}
    </>
  );
}

function InfoBulle({ n, grappe, part, denominateur, mode }: { n: Noeud; grappe: Grappe; part: number | null | undefined; denominateur: string; mode: ModeGroupes }) {
  // Placée en pourcentages du viewBox : elle suit le SVG quelle que soit sa
  // largeur rendue, sans mesurer le DOM. Sous la bulle quand celle-ci touche le haut.
  const dessous = n.y - n.r < 170;
  return (
    <div
      role="tooltip"
      className="grappe-bulle pointer-events-none absolute z-10 w-[260px] rounded-xl bg-ink px-3.5 py-3 text-white shadow-[0_8px_24px_rgba(14,15,18,0.18)]"
      style={{
        left: `clamp(8px, calc(${(n.x / L) * 100}% - 130px), calc(100% - 268px))`,
        top: `${((dessous ? n.y + n.r : n.y - n.r) / H) * 100}%`,
        transform: dessous ? "translateY(14px)" : "translateY(calc(-100% - 14px))",
      }}
    >
      <p className="flex min-w-0 items-center gap-2 text-[13px] font-semibold">
        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: grappe.couleur ?? HACHURE }} />
        <span className="min-w-0 truncate">{n.texte}</span>
      </p>
      {n.centre ? (
        <p className="mt-1 text-[12px] leading-snug text-white/75">
          {part != null ? (
            <>
              <b className="font-semibold text-white">{pourcent(part)}</b> {denominateur}.
            </>
          ) : (
            <>Part : —. Une grappe sans ce chiffre empêche de calculer les parts.</>
          )}
        </p>
      ) : (
        <p className="mt-1 truncate text-[12px] text-white/75">Terme de recherche, sous « {grappe.libelle} »</p>
      )}
      <dl className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1.5">
        {BULLE.map(({ t, nom }) => (
          <div key={t} className="min-w-0">
            <dt className="text-[11px] text-white/60">{nom}</dt>
            <dd className="text-[14px] font-semibold tabular-nums">
              <Valeur t={t} v={n.chiffres[t]} mode={mode} />
            </dd>
          </div>
        ))}
      </dl>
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
        dans la liste ou le graphe pour ne garder que les siens. Un terme rangé sous deux {unite}s garde ses deux lignes.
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
        <LienGardeGrappe href={t.href} className={`hover:text-ink ${t.active ? "font-semibold text-ink" : ""}`}>
          {t.nom}
          {t.active && " ↓"}
        </LienGardeGrappe>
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
