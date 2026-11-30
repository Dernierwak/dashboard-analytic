// Harnais du ticket 08 de la construction Google Ads — lire une annonce
// (`lib/google/annonce.ts`, `lib/google/liens.ts`).
// Lancer : sh .scratch/google-ads/harnais/08-lire-une-annonce/lancer.sh
//
// Les lignes de base ont la forme que la récolte écrit
// (`google_ads_ad_contents`, harnais Python du même ticket). Contexte figé :
// semaine mesurée 28 sept.–4 oct. 2026, aujourd'hui le 5.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { LigneAnnonceGoogle } from "@/lib/google/tableau";
import { annonceDe, annonceOuverteDe, type LigneContenuGoogle } from "@/lib/google/annonce";
import { lienGoogle, SANS_PANNEAU } from "@/lib/google/liens";

const el = (champ: string, rang: number, sur: Record<string, unknown> = {}) => ({
  champ,
  rang,
  texte: null,
  epingle: null,
  asset: null,
  image_url: null,
  largeur: null,
  hauteur: null,
  youtube_video_id: null,
  youtube_titre: null,
  ...sur,
});

function contenu(sur: Partial<LigneContenuGoogle> = {}): LigneContenuGoogle {
  return {
    ad_type: "RESPONSIVE_SEARCH_AD",
    montage: "search",
    final_urls: ["https://maison.ch/soldes"],
    path1: "soldes",
    path2: "hiver",
    business_name: null,
    call_to_action_text: null,
    elements: [
      el("headline", 1, { texte: "Soldes d'hiver", epingle: "HEADLINE_1" }),
      el("headline", 2, { texte: "Livraison offerte" }),
      el("description", 1, { texte: "Tout à -30 %." }),
      el("description", 2, { texte: "Retour gratuit.", epingle: "DESCRIPTION_2" }),
    ],
    ...sur,
  };
}

test("Search : titres et descriptions numérotés, épinglage en position N, chemin d'affichage, lien", () => {
  const x = annonceDe(contenu());
  assert.equal(x.montage, "search");
  assert.deepEqual(
    x.rubriques.map((r) => [r.nom, r.textes.map((t) => [t.rang, t.texte, t.epingle])]),
    [
      ["Titres", [[1, "Soldes d'hiver", 1], [2, "Livraison offerte", null]]],
      ["Descriptions", [[1, "Tout à -30 %.", null], [2, "Retour gratuit.", 2]]],
    ]
  );
  assert.equal(x.chemin, "/soldes/hiver");
  assert.deepEqual(x.liens, ["https://maison.ch/soldes"]);
});

test("un champ absent reste vide : pas de chemin, pas de lien, pas de rubrique vide", () => {
  const x = annonceDe(contenu({ final_urls: [], path1: null, path2: null, elements: [el("headline", 1, { texte: "Seul" }), el("description", 1)] }));
  assert.equal(x.chemin, null);
  assert.deepEqual(x.liens, []);
  assert.deepEqual(x.rubriques.map((r) => r.nom), ["Titres"]);
});

test("une adresse qui n'est pas http(s) n'est jamais un lien", () => {
  assert.deepEqual(annonceDe(contenu({ final_urls: ["javascript:alert(1)", "https://a.ch/", "https://a.ch/"] })).liens, ["https://a.ch/"]);
});

test("Display : images numérotées par nature, URL refusée si non http(s), titres, titre long, entreprise, bouton", () => {
  const x = annonceDe(
    contenu({
      ad_type: "RESPONSIVE_DISPLAY_AD",
      montage: "display",
      path1: null,
      path2: null,
      business_name: "Maison SA",
      call_to_action_text: "Acheter",
      elements: [
        el("marketing_image", 1, { asset: "customers/1/assets/901", image_url: "https://tpc.googlesyndication.com/simgad/901" }),
        el("marketing_image", 2, { asset: "customers/1/assets/902" }),
        el("square_marketing_image", 1, { image_url: "data:image/png;base64,xx" }),
        el("logo_image", 1, { image_url: "https://tpc.googlesyndication.com/simgad/904" }),
        el("headline", 1, { texte: "Maison" }),
        el("long_headline", 1, { texte: "La maison qui vous ressemble" }),
        el("description", 1, { texte: "Meubles suisses." }),
      ],
    })
  );
  assert.deepEqual(
    x.images.map((i) => [i.nature, i.rang, i.url]),
    [
      ["Image", 1, "https://tpc.googlesyndication.com/simgad/901"],
      ["Image", 2, null],
      ["Image carrée", 1, null],
      ["Logo", 1, "https://tpc.googlesyndication.com/simgad/904"],
    ]
  );
  assert.deepEqual(x.rubriques.map((r) => r.nom), ["Titres", "Titre long", "Descriptions"]);
  assert.equal(x.entreprise, "Maison SA");
  assert.equal(x.bouton, "Acheter");
});

test("Vidéo : l'id YouTube seulement s'il a la forme de YouTube (11 caractères), sinon la vidéo est non disponible", () => {
  const x = annonceDe(
    contenu({
      ad_type: "VIDEO_AD",
      montage: "video",
      final_urls: [],
      path1: null,
      path2: null,
      elements: [
        el("youtube_video", 1, { youtube_video_id: "dQw4w9WgXcQ", youtube_titre: "Le film" }),
        el("youtube_video", 2, { youtube_video_id: "\"><script>" }),
        el("youtube_video", 3),
      ],
    })
  );
  assert.deepEqual(
    x.videos.map((v) => [v.rang, v.youtubeId, v.titre]),
    [
      [1, "dQw4w9WgXcQ", "Le film"],
      [2, null, null],
      [3, null, null],
    ]
  );
  assert.deepEqual(x.rubriques, []);
});

test("Vidéo responsive : titres, titre long, descriptions, bouton, dans cet ordre ; un seul titre long ou bouton au singulier", () => {
  const x = annonceDe(
    contenu({
      montage: "video_responsive",
      elements: [
        el("call_to_action", 1, { texte: "Voir" }),
        el("headline", 1, { texte: "Court" }),
        el("long_headline", 1, { texte: "Long" }),
        el("description", 1, { texte: "Desc" }),
      ],
    })
  );
  assert.deepEqual(x.rubriques.map((r) => r.nom), ["Titres", "Titre long", "Descriptions", "Bouton"]);
});

test("montage inconnu : signalé (montage null, type Google gardé), aucun élément inventé, adresse gardée", () => {
  const x = annonceDe(contenu({ ad_type: "DEMAND_GEN_MULTI_ASSET_AD", montage: null, elements: [], final_urls: ["https://a.ch/dg"], path1: null, path2: null }));
  assert.equal(x.montage, null);
  assert.equal(x.typeGoogle, "DEMAND_GEN_MULTI_ASSET_AD");
  assert.deepEqual([x.rubriques, x.images, x.videos], [[], [], []]);
  assert.deepEqual(x.liens, ["https://a.ch/dg"]);
});

test("des colonnes jsonb illisibles ne font pas tomber le panneau", () => {
  const x = annonceDe(contenu({ final_urls: null as unknown as string[], elements: "x" as unknown as [] }));
  assert.deepEqual([x.liens, x.rubriques], [[], []]);
});

function ligne(sur: Partial<LigneAnnonceGoogle> = {}): LigneAnnonceGoogle {
  return {
    date: "2026-09-30",
    campagneId: "111",
    campagneNom: "Search marque",
    typeCampagne: null,
    cout: 10,
    impressions: 100,
    clics: 5,
    conversions: 1,
    valeurConversion: null,
    groupeId: "g1",
    groupeNom: "Groupe marque",
    annonceId: "a1",
    annonceNom: "RSA marque",
    ...sur,
  };
}
const SEL = { debut: "2026-09-28", fin: "2026-10-04", aujourdhui: "2026-10-05", campagne: null };

test("une annonce de la période s'ouvre, sous son nom le plus récent, avec campagne › groupe", () => {
  const lignes = [ligne(), ligne({ date: "2026-10-02", annonceNom: "RSA marque (v2)", groupeNom: "Marque" })];
  assert.deepEqual(annonceOuverteDe("a1", lignes, SEL), { id: "a1", nom: "RSA marque (v2)", sous: "Search marque › Marque" });
});

test("une annonce inconnue, hors période, du jour en cours ou hors campagne choisie ne s'ouvre pas", () => {
  assert.equal(annonceOuverteDe("zz", [ligne()], SEL), null);
  assert.equal(annonceOuverteDe("a1", [ligne({ date: "2026-09-20" })], SEL), null);
  assert.equal(annonceOuverteDe("a1", [ligne({ date: "2026-10-05" })], { ...SEL, fin: "2026-10-05" }), null);
  assert.equal(annonceOuverteDe("a1", [ligne()], { ...SEL, campagne: "999" }), null);
  assert.equal(annonceOuverteDe(undefined, [ligne()], SEL), null);
});

test("un groupe n'ouvre rien : seul l'ID d'une annonce est cherché", () => {
  assert.equal(annonceOuverteDe("g1", [ligne()], SEL), null);
});

test("« Lire » met l'annonce dans l'URL et retire le jour ; fermer retire l'annonce, rien d'autre", () => {
  const params = { vue: "trafic", campagne: "111", jour: "2026-09-30", comparer: ["a:a1", "a:a2"] };
  const ouvrir = lienGoogle(params, { ...SANS_PANNEAU, annonce: "a1" });
  const q = new URL(ouvrir, "https://x").searchParams;
  assert.equal(q.get("annonce"), "a1");
  assert.equal(q.get("jour"), null);
  assert.deepEqual([q.get("vue"), q.get("campagne"), q.getAll("comparer")], ["trafic", "111", ["a:a1", "a:a2"]]);
  const fermer = new URL(lienGoogle({ ...params, jour: undefined, annonce: "a1" }, SANS_PANNEAU), "https://x").searchParams;
  assert.deepEqual([fermer.get("annonce"), fermer.getAll("comparer")], [null, ["a:a1", "a:a2"]]);
});
