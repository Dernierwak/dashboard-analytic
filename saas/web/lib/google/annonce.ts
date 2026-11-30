// ── LIRE UNE ANNONCE GOOGLE DANS LE PANNEAU LATÉRAL ──────────────────────────
//
// Spec `.scratch/google-ads/spec.md`, § « Panneau latéral » (l'annonce) ; user
// stories 58 à 68 ; décision : ticket 12 de la carte. Harnais :
// `.scratch/google-ads/harnais/08-lire-une-annonce/`.
//
// Le contenu vient d'une seule table, `google_ads_ad_contents` (section
// 3octies du `000`), que la récolte écrit telle que Google l'a reçue. Écrit en
// partant de `lib/meta/annonce.ts`, son propre code (ADR 0011) : Google n'a ni
// variantes Meta ni carrousel, il a des titres et descriptions épinglables et
// des montages par type d'annonce.
//
// RIEN NE SE RECOMPOSE. C'est Google qui assemble titres + descriptions et les
// formats Display à la diffusion ; en dessiner une combinaison serait la
// fabriquer (`CLAUDE.md` §7, carte issue 12). Le panneau liste donc chaque
// élément tel quel, numéroté, et aucun chiffre ne les accompagne.
//
// Sans directive, comme `lecture.ts` (`CLAUDE.md` §8).

import { adresseSure } from "../meta/annonce";
import { jourCompte } from "./lecture";
import type { LigneAnnonceGoogle } from "./tableau";

/** Un élément tel que la récolte l'écrit dans `elements` (jsonb). */
export type ElementBrut = {
  champ: string;
  rang: number;
  texte: string | null;
  /** `pinned_field` brut (`HEADLINE_1`…), `null` = non épinglé. */
  epingle: string | null;
  asset?: string | null;
  /** L'URL que Google rend pour l'image (`ImageDimension.url`) — pas une copie Pulse. */
  image_url: string | null;
  largeur?: number | null;
  hauteur?: number | null;
  youtube_video_id: string | null;
  youtube_titre: string | null;
};

/** Une ligne de `google_ads_ad_contents`, telle que PostgREST la rend. */
export type LigneContenuGoogle = {
  ad_type: string | null;
  /** 'search' | 'display' | 'video' | 'video_responsive' ; `null` = un montage
   *  que la récolte ne sait pas lire. */
  montage: string | null;
  final_urls: string[];
  path1: string | null;
  path2: string | null;
  business_name: string | null;
  call_to_action_text: string | null;
  elements: ElementBrut[];
};

export type Montage = "search" | "display" | "video" | "video_responsive";
const MONTAGES: Montage[] = ["search", "display", "video", "video_responsive"];

export type TexteNumerote = {
  rang: number;
  texte: string;
  /** La position où l'élément est épinglé (1, 2, 3), `null` = libre. */
  epingle: number | null;
};

export type ImageAnnonce = {
  rang: number;
  /** « Image », « Image carrée », « Logo », « Logo carré ». */
  nature: string;
  /** `null` = Google ne l'a pas rendue, ou son adresse n'est pas sûre : le
   *  panneau dit qu'elle n'est pas disponible, sans rien dessiner à sa place. */
  url: string | null;
};

export type VideoAnnonce = {
  rang: number;
  /** `null` = pas lue, ou pas un identifiant YouTube. */
  youtubeId: string | null;
  titre: string | null;
};

export type ContenuAnnonceGoogle = {
  montage: Montage | null;
  /** Le type que Google donne (`ad.type`), pour nommer un montage inconnu. */
  typeGoogle: string | null;
  /** Les textes, rubrique par rubrique, dans l'ordre de l'écran ; une
   *  rubrique sans texte n'apparaît pas. */
  rubriques: { nom: string; textes: TexteNumerote[] }[];
  images: ImageAnnonce[];
  videos: VideoAnnonce[];
  /** Le chemin d'affichage (« /soldes/hiver »), `null` = aucun. Seulement le
   *  chemin : le domaine qui le précède, c'est Google qui le compose. */
  chemin: string | null;
  entreprise: string | null;
  bouton: string | null;
  /** « L'annonce envoie vers… », lu dans `final_urls`, adresses sûres seules,
   *  sans doublon. Vide = aucun lien. */
  liens: string[];
};

// L'ordre de l'écran, et le mot de Pulse pour chaque champ récolté : au
// pluriel, ce sont les listes où Google pioche ; au singulier quand il n'y en a
// qu'un — Display n'a qu'UN titre long (`long_headline`,
// ResponsiveDisplayAdInfo v26). Titres et descriptions restent au pluriel même
// seuls : ce sont les réserves de l'annonce, pas un texte diffusé tel quel.
const RUBRIQUES: { champ: string; nom: string; seul: string | null }[] = [
  { champ: "headline", nom: "Titres", seul: null },
  { champ: "long_headline", nom: "Titres longs", seul: "Titre long" },
  { champ: "description", nom: "Descriptions", seul: null },
  { champ: "call_to_action", nom: "Boutons", seul: "Bouton" },
];

const NATURES: [string, string][] = [
  ["marketing_image", "Image"],
  ["square_marketing_image", "Image carrée"],
  ["logo_image", "Logo"],
  ["square_logo_image", "Logo carré"],
];

// « YouTube video id. This is the 11 character string value used in the
// YouTube video URL » (developers.google.com/google-ads/api/reference/rpc/v26/
// YoutubeVideoAsset). L'id finit dans l'adresse d'un lecteur intégré : tout ce
// qui n'a pas cette forme est refusé plutôt qu'échappé.
const ID_YOUTUBE = /^[A-Za-z0-9_-]{11}$/;

const propre = (x: unknown): string | null => (typeof x === "string" && x.trim() ? x.trim() : null);
const liste = <T,>(x: unknown): T[] => (Array.isArray(x) ? (x as T[]) : []);

/** `HEADLINE_2` → 2, `DESCRIPTION_1` → 1 ; tout autre épinglage (portrait,
 *  lien annexe) n'a pas de position à dire. */
function position(epingle: string | null): number | null {
  const m = /^(?:HEADLINE|DESCRIPTION)_(\d)$/.exec(epingle ?? "");
  return m ? Number(m[1]) : null;
}

export function annonceDe(l: LigneContenuGoogle): ContenuAnnonceGoogle {
  const elements = liste<ElementBrut>(l.elements)
    .filter((e) => e && typeof e === "object")
    .sort((a, b) => a.rang - b.rang);
  const du = (champ: string) => elements.filter((e) => e.champ === champ);

  const rubriques = RUBRIQUES.flatMap(({ champ, nom, seul }) => {
    const textes = du(champ).flatMap((e) => {
      const texte = propre(e.texte);
      return texte ? [{ rang: e.rang, texte, epingle: position(e.epingle) }] : [];
    });
    if (textes.length === 0) return [];
    return [{ nom: textes.length === 1 && seul ? seul : nom, textes }];
  });

  const images = NATURES.flatMap(([champ, nature]) => du(champ).map((e) => ({ rang: e.rang, nature, url: adresseSure(e.image_url) })));
  const videos = du("youtube_video").map((e) => {
    const id = propre(e.youtube_video_id);
    const sur = id && ID_YOUTUBE.test(id) ? id : null;
    return { rang: e.rang, youtubeId: sur, titre: sur ? propre(e.youtube_titre) : null };
  });

  const morceaux = [propre(l.path1), propre(l.path2)].filter((x): x is string => x !== null);
  const liens = [...new Set(liste<string>(l.final_urls).map((u) => adresseSure(u)).filter((u): u is string => u !== null))];
  const montage = MONTAGES.find((m) => m === l.montage) ?? null;

  return {
    montage,
    typeGoogle: propre(l.ad_type),
    rubriques,
    images,
    videos,
    chemin: morceaux.length ? `/${morceaux.join("/")}` : null,
    entreprise: propre(l.business_name),
    bouton: propre(l.call_to_action_text),
    liens,
  };
}

export type AnnonceOuverte = {
  id: string;
  /** Le nom le plus récent lu dans le détail par annonce. */
  nom: string;
  /** « Search marque › Groupe marque » — où elle vit. */
  sous: string;
};

/**
 * L'annonce demandée par l'URL (`annonce`, par ID Google), si elle a des
 * chiffres dans la période et la campagne du Bandeau. Une annonce inconnue ne
 * s'ouvre pas, comme un jour hors période (user story 68) : changer de filtre
 * ou de période la referme sans qu'aucun lien ait à le savoir. Seul un ID
 * d'ANNONCE est cherché : un groupe d'annonces ou un Groupe d'éléments n'ouvre
 * rien (carte, issue 12). Par l'ID, jamais par le nom.
 */
export function annonceOuverteDe(
  x: string | undefined,
  lignes: LigneAnnonceGoogle[],
  selection: { debut: string; fin: string; aujourdhui: string; campagne: string | null }
): AnnonceOuverte | null {
  const id = propre(x);
  if (!id) return null;
  let recente: LigneAnnonceGoogle | null = null;
  for (const l of lignes) {
    if (l.annonceId !== id || !jourCompte(l.date, selection, selection.aujourdhui)) continue;
    if (selection.campagne && l.campagneId !== selection.campagne) continue;
    if (!recente || l.date > recente.date) recente = l;
  }
  return recente && { id, nom: recente.annonceNom, sous: `${recente.campagneNom} › ${recente.groupeNom}` };
}
