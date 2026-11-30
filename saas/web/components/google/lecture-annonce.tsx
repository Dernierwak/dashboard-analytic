import { ImageAnnonce } from "@/components/google/image-annonce";
import { Icone } from "@/components/meta/elements";
import { PanneauLateral } from "@/components/meta/panneau";
import { dateFr } from "@/lib/jour-de-travail";
import type { ContenuAnnonceGoogle, ImageAnnonce as Image, TexteNumerote, VideoAnnonce } from "@/lib/google/annonce";
import type { AnnonceLue } from "@/lib/google/donnees";

// ── L'ANNONCE GOOGLE LUE, DANS LE PANNEAU LATÉRAL ────────────────────────────
//
// Spec Google, § « Panneau latéral » (l'annonce) ; user stories 58 à 65 ;
// décision : ticket 12 de la carte. Écrit en partant de
// `components/meta/lecture-annonce.tsx`, son propre code (ADR 0011). Le calcul
// (quoi montrer, quelle adresse est sûre, quel id YouTube passe) est dans
// `lib/google/annonce.ts`, testé.
//
// PAS D'APERÇU DESSINÉ, à la différence de Meta : c'est Google qui assemble
// titres, descriptions et formats Display à la diffusion, et une annonce
// recomposée par Pulse se lirait comme diffusée telle quelle (user story 62).
// « À quoi ça ressemble », c'est la vraie vidéo et les vraies images.
//
// AUCUN CHIFFRE ICI, et une phrase qui dit pourquoi (user story 63).
//
// Sans directive : rendu côté serveur, glissé dans le panneau client.

export function LectureAnnonce({ annonce, fermeture }: { annonce: AnnonceLue; fermeture: string }) {
  const { ouverte, contenu, lueLe } = annonce;
  return (
    <PanneauLateral titre={ouverte.nom || "Annonce sans nom"} sousTitre={<span className="min-w-0 truncate">{ouverte.sous}</span>} fermeture={fermeture}>
      {contenu === "absente" ? (
        <Message>
          Pulse n&apos;a pas encore lu le contenu de cette annonce chez Google. Il arrivera avec le prochain passage de la récolte.
        </Message>
      ) : contenu === "illisible" ? (
        <Message>Le contenu de cette annonce n&apos;a pas pu être lu. Les chiffres de la page, eux, ne sont pas touchés.</Message>
      ) : (
        <Contenu x={contenu} lueLe={lueLe} />
      )}
    </PanneauLateral>
  );
}

function Message({ children }: { children: React.ReactNode }) {
  return <p className="mt-2 rounded-xl bg-canvas px-4 py-3 text-[14px] text-muted">{children}</p>;
}

function Contenu({ x, lueLe }: { x: ContenuAnnonceGoogle; lueLe: string | null }) {
  const date = lueLe ? new Date(lueLe) : null;
  return (
    <div className="mt-1 space-y-6">
      {x.montage === null && (
        <Message>
          Pulse ne sait pas encore lire ce montage d&apos;annonce
          {x.typeGoogle ? <> (type Google : <span className="font-mono text-[12.5px]">{x.typeGoogle}</span>)</> : null}. L&apos;annonce
          existe bien : ses chiffres sont dans la page.
        </Message>
      )}
      <Liens liens={x.liens} chemin={x.chemin} />
      <Videos videos={x.videos} />
      <Images images={x.images} />
      <div className="space-y-5">
        {x.rubriques.map((r) => (
          <Rubrique key={r.nom} nom={r.nom} textes={r.textes} />
        ))}
        <Simple nom="Nom de l'entreprise" valeur={x.entreprise} />
        <Simple nom="Bouton" valeur={x.bouton} />
      </div>
      <div className="space-y-2 border-t border-line pt-4 text-[12px] leading-relaxed text-faint">
        <p>
          Ce sont les éléments de l&apos;annonce, pas des mesures : Pulse ne récolte aucun chiffre par titre, par description ou
          par image, et n&apos;en affiche donc aucun ici.
        </p>
        {x.montage !== null && x.montage !== "video" && (
          <p>Google assemble ces éléments à la diffusion et ne dit pas quelle combinaison a été vue : Pulse n&apos;en dessine aucune.</p>
        )}
        {date && !isNaN(date.getTime()) && <p>Contenu lu chez Google le {dateFr(date)}.</p>}
      </div>
    </div>
  );
}

// « L'annonce envoie vers… » : les adresses finales lues dans l'annonce.
// Aucune adresse, aucun lien — jamais une adresse devinée (user story 61).
function Liens({ liens, chemin }: { liens: string[]; chemin: string | null }) {
  return (
    <div className="space-y-2">
      {liens.length === 0 ? (
        <p className="text-[13px] text-muted">Google ne donne aucune adresse finale pour cette annonce.</p>
      ) : (
        <div>
          <p className="mb-1.5 text-[12px] text-muted">L&apos;annonce envoie vers…</p>
          <ul className="space-y-1">
            {liens.map((l) => (
              <li key={l} className="min-w-0">
                <a
                  href={l}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex max-w-full items-center gap-1.5 text-[14px] font-medium text-brand hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
                >
                  <span className="truncate">{l}</span>
                  <Icone nom="fleche" className="h-3.5 w-3.5 shrink-0 -rotate-45" />
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
      {chemin && (
        <p className="text-[13px] text-muted">
          Chemin d&apos;affichage : <span className="break-all text-ink">{chemin}</span>
        </p>
      )}
    </div>
  );
}

// La vidéo elle-même, lisible sans quitter Pulse (user story 60). Le domaine
// « nocookie » de YouTube : rien ne se dépose chez la personne tant qu'elle ne
// lance pas la lecture.
function Videos({ videos }: { videos: VideoAnnonce[] }) {
  if (videos.length === 0) return null;
  return (
    <div>
      <p className="mb-1.5 text-[12px] text-muted">{videos.length > 1 ? `Vidéos · ${videos.length}` : "Vidéo"}</p>
      <ol className="space-y-3">
        {videos.map((v) => (
          <li key={v.rang} className="min-w-0">
            {v.youtubeId ? (
              <div className="overflow-hidden rounded-xl border border-line bg-black">
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${v.youtubeId}`}
                  title={v.titre ?? "Vidéo YouTube de l'annonce"}
                  className="aspect-video w-full"
                  allow="encrypted-media; picture-in-picture; fullscreen"
                  allowFullScreen
                  loading="lazy"
                  referrerPolicy="strict-origin-when-cross-origin"
                />
              </div>
            ) : (
              <p className="flex aspect-video items-center justify-center rounded-xl bg-[#efeee9] px-4 text-center text-[12px] text-faint">
                Vidéo non disponible : Google ne l&apos;a pas rendue à Pulse.
              </p>
            )}
            {v.titre && <p className="mt-1.5 break-words text-[13px] text-ink">{v.titre}</p>}
          </li>
        ))}
      </ol>
    </div>
  );
}

function Images({ images }: { images: Image[] }) {
  if (images.length === 0) return null;
  return (
    <div>
      <p className="mb-1.5 text-[12px] text-muted">Images · {images.length}</p>
      <ol className="grid grid-cols-2 gap-2">
        {images.map((i) => (
          <li key={`${i.nature}-${i.rang}`} className="min-w-0 overflow-hidden rounded-lg border border-line">
            <ImageAnnonce url={i.url} className="aspect-square" />
            <p className="truncate px-2 py-1.5 text-[11.5px] text-muted">
              {i.nature} {i.rang}
            </p>
          </li>
        ))}
      </ol>
    </div>
  );
}

// Tout ce qui a été écrit, numéroté dans l'ordre de Google, sans rien couper
// (user stories 58, 59).
function Rubrique({ nom, textes }: { nom: string; textes: TexteNumerote[] }) {
  return (
    <div>
      <p className="mb-1.5 text-[12px] text-muted">
        {nom}
        {textes.length > 1 ? ` · ${textes.length}` : ""}
      </p>
      <ol className="space-y-1.5">
        {textes.map((t) => (
          <li key={t.rang} className="flex gap-2.5 text-[14px] leading-relaxed text-ink">
            <span className="w-4 shrink-0 pt-0.5 text-right text-[11.5px] tabular-nums text-faint">{t.rang}</span>
            <span className="min-w-0 flex-1 break-words">
              {t.texte}
              {t.epingle !== null && (
                <span className="ml-2 whitespace-nowrap rounded bg-canvas px-1.5 py-0.5 text-[11px] text-muted">épinglé en position {t.epingle}</span>
              )}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Simple({ nom, valeur }: { nom: string; valeur: string | null }) {
  if (!valeur) return null;
  return (
    <div>
      <p className="mb-1 text-[12px] text-muted">{nom}</p>
      <p className="break-words text-[14px] text-ink">{valeur}</p>
    </div>
  );
}
