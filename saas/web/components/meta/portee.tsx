import { SANS_ECART } from "@/components/meta/elements";
import { ESPACE_FINE, formaterEcart, nombre } from "@/lib/meta/lecture";
import { MAX_RONDS, rondsDe, type Portee } from "@/lib/meta/portee";

// ── MODULE · QUI A VU TES ANNONCES ───────────────────────────────────────────
//
// `.scratch/meta-ads/tickets/23-…`. Vue Notoriété seulement : les impressions
// disent combien de fois, ce module dit COMBIEN DE PERSONNES et COMBIEN DE FOIS
// CHACUNE. Le calcul est dans `lib/meta/portee.ts` ; ce composant dessine.
//
// Grammaire (`saas/web/CLAUDE.md`) : le chiffre avant toute forme. Les ronds de
// la fréquence viennent APRÈS le « 3,2 » qu'ils illustrent, jamais à sa place.
//
// PAS DE COURBE, ET C'EST VOULU. La portée d'une période n'est pas la somme de
// ses jours : une courbe par jour montrerait des chiffres qui ne s'additionnent
// pas vers celui d'en haut. Un seul chiffre par période, et sa période d'avant.
//
// LA FRÉQUENCE N'A PAS DE COULEUR. Une portée qui monte est une hausse ; une
// fréquence qui monte n'est ni bonne ni mauvaise — trop basse on n'est pas
// retenu, trop haute on lasse, et le seuil dépend de la campagne. Son écart
// reste gris : Pulse ne conseille rien (`CLAUDE.md` §1).

function Ecart({ e, ton }: { e: number | null; ton: "sens" | "neutre" }) {
  const c =
    ton === "neutre" || e === null || Math.round(e * 10) === 0
      ? "bg-[#f1f0ec] text-muted"
      : e > 0
        ? "bg-[#e6f3ec] text-pos"
        : "bg-[#fbe9e7] text-neg";
  return (
    <span className={`inline-flex rounded-full px-2 py-0.5 text-[12px] font-semibold tabular-nums whitespace-nowrap ${c}`} title={e === null ? SANS_ECART : undefined}>
      {formaterEcart(e)}
    </span>
  );
}

/** Un rond par fois : pleins, puis le dernier rempli à hauteur du reste. */
function Ronds({ frequence }: { frequence: number }) {
  const { pleins, part, deborde } = rondsDe(frequence);
  return (
    <div className="mt-3 flex items-center gap-1.5" aria-hidden="true">
      {Array.from({ length: pleins }, (_, i) => (
        <span key={i} className="h-3.5 w-3.5 rounded-full bg-ink" />
      ))}
      {part > 0 && (
        <span className="relative h-3.5 w-3.5 overflow-hidden rounded-full bg-ink/10">
          <span className="absolute inset-y-0 left-0 bg-ink" style={{ width: `${part * 100}%` }} />
        </span>
      )}
      {deborde && <span className="text-[12px] text-muted">et plus (au-delà de {MAX_RONDS}, la rangée s&apos;arrête)</span>}
    </div>
  );
}

export function PorteeEtFrequence({ portee, sujet, bornes }: { portee: Portee; sujet: string; bornes: string }) {
  return (
    <section aria-labelledby="titre-portee" className="min-w-0">
      <h2 id="titre-portee" className="text-[22px] font-semibold tracking-tight text-ink">Qui a vu tes annonces</h2>
      <p className="mt-1 text-[13px] text-muted">
        Sur {sujet} · {bornes}
      </p>

      {!portee.lue ? (
        <div className="mt-4 rounded-2xl border border-line bg-white p-5">
          <p className="text-[28px] font-semibold leading-none tracking-tight text-ink">—</p>
          <p className="mt-3 max-w-[72ch] text-[13.5px] leading-relaxed text-muted">{portee.raison}</p>
        </div>
      ) : (
        <div className="mt-4 rounded-2xl border border-line bg-white">
          <div className="grid divide-y divide-line md:grid-cols-2 md:divide-x md:divide-y-0">
            <div className="min-w-0 p-5">
              <p className="text-[13px] font-medium text-muted">Portée</p>
              <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                <span className="text-[34px] font-semibold leading-none tracking-tight tabular-nums text-ink">{nombre(portee.portee)}</span>
                <span className="text-[13px] text-muted">personnes ont vu au moins une annonce</span>
                <span className="ml-auto"><Ecart e={portee.ecartPortee} ton="sens" /></span>
              </div>
            </div>
            <div className="min-w-0 p-5">
              <p className="text-[13px] font-medium text-muted">Fréquence</p>
              {portee.frequence === null ? (
                <p className="mt-2 text-[13.5px] text-muted">
                  <span className="text-[34px] font-semibold leading-none text-ink">—</span> Meta a rendu la portée sans la fréquence.
                </p>
              ) : (
                <>
                  <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                    <span className="text-[34px] font-semibold leading-none tracking-tight tabular-nums text-ink">
                      {nombre(portee.frequence, 1)}
                      <span className="text-[20px]">{ESPACE_FINE}×</span>
                    </span>
                    <span className="text-[13px] text-muted">fois par personne, en moyenne</span>
                    <span className="ml-auto"><Ecart e={portee.ecartFrequence} ton="neutre" /></span>
                  </div>
                  <Ronds frequence={portee.frequence} />
                </>
              )}
            </div>
          </div>
          {/* Le lien entre les trois chiffres, en toutes lettres : c'est lui qui
              explique pourquoi les impressions de la carte du haut sont plus
              grandes que la portée. */}
          {portee.impressions !== null && portee.frequence !== null && (
            <p className="border-t border-line px-5 py-3 text-[13px] text-muted tabular-nums">
              <b className="font-semibold text-ink">{nombre(portee.impressions)}</b> impressions ={" "}
              <b className="font-semibold text-ink">{nombre(portee.portee)}</b> personnes ×{" "}
              <b className="font-semibold text-ink">{nombre(portee.frequence, 1)}</b> fois
            </p>
          )}
          <p className="border-t border-line px-5 py-3 text-[12.5px] leading-relaxed text-muted">
            Chiffres estimés par Meta. Chaque personne est comptée une seule fois sur toute la période : c&apos;est pourquoi la portée n&apos;a pas de courbe par jour, et qu&apos;elle n&apos;existe pas pour une période choisie à la main.
          </p>
        </div>
      )}
    </section>
  );
}
