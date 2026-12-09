// Harnais du ticket 15 de la construction Google Ads — l'Objectif de campagne
// et le Rôle du mot-clé (`lib/google/choix.ts`, `choixCampagne` de
// `lib/google/liens.ts`, section 33 du SQL).
// Lancer : sh .scratch/google-ads/harnais/15-objectif-et-roles/lancer.sh
//
// Lignes inventées, jamais des données client : campagnes « 111 », « 222 »,
// mots-clés « vélo », « location vélo ». Le schéma n'est pas recopié : il est
// relu dans `000_run_me_all.sql`, pour que les lignes que la page écrit et lit
// collent aux colonnes, clés et valeurs permises qui y sont vraiment.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  CLE_OBJECTIF,
  CLE_ROLE,
  COLONNES_OBJECTIF,
  COLONNES_ROLE,
  motCleDe,
  nomRole,
  OBJECTIFS,
  objectifsParCampagne,
  phraseObjectif,
  ROLES,
  rolesDeLaCampagne,
  TABLE_OBJECTIFS,
  TABLE_ROLES,
  type LigneRole,
} from "@/lib/google/choix";
import { cleMotCle } from "@/lib/google/clusters";
import { ORDRE_VUES, vueDe } from "@/lib/google/lecture";
import { choixCampagne, lienGoogle, METRIQUES_DE_LA_VUE } from "@/lib/google/liens";
import type { LigneTermeGoogle } from "@/lib/google/termes";

// La vue que la page lit dans une URL produite par un lien.
const vueDuLien = (href: string) => vueDe(new URL(href, "http://x").searchParams.get("vue") ?? undefined);
const params = (href: string) => Object.fromEntries(new URL(href, "http://x").searchParams);

// ── L'objectif règle la vue de départ, et seulement elle ────────────────────

test("choisir une campagne qui a un objectif part de la vue de cet objectif", () => {
  const href = lienGoogle({ vue: "notoriete", from: "2026-09-01", to: "2026-09-30", m1: "cpm" }, choixCampagne("222", "trafic"));
  assert.equal(vueDuLien(href), "trafic");
  // Les métriques de la Comparaison repartent de la nouvelle vue ; la période reste.
  assert.deepEqual(params(href), { from: "2026-09-01", to: "2026-09-30", campagne: "222", vue: "trafic" });
});

test("un objectif Notoriété ramène à la vue par défaut, qui ne s'écrit pas", () => {
  const href = lienGoogle({ vue: "conversion" }, choixCampagne("222", "notoriete"));
  assert.equal(href, "/google?campagne=222");
  assert.equal(vueDuLien(href), "notoriete");
});

test("sans objectif posé, choisir une campagne ne touche pas la vue de l'URL", () => {
  assert.equal(vueDuLien(lienGoogle({ vue: "conversion", m1: "roas" }, choixCampagne("222"))), "conversion");
  assert.equal(lienGoogle({ vue: "conversion", m1: "roas" }, choixCampagne("222", null)), "/google?vue=conversion&m1=roas&campagne=222");
  // Pas de vue dans l'URL : la vue par défaut.
  assert.equal(lienGoogle({}, choixCampagne("222")), "/google?campagne=222");
});

test("revenir à « toutes les campagnes » ne touche pas la vue, même avec un objectif fourni", () => {
  assert.equal(lienGoogle({ vue: "trafic", campagne: "222" }, choixCampagne(null, "conversion")), "/google?vue=trafic");
});

test("le choix de campagne reste celui des tickets précédents (comparer et gc tombent)", () => {
  const href = lienGoogle({ vue: "trafic", gc: "111", comparer: ["a", "b"], gt: "cout" }, choixCampagne("222", "conversion"));
  assert.deepEqual(params(href), { gt: "cout", campagne: "222", vue: "conversion" });
});

test("changer de vue ensuite ne repasse pas par l'objectif : la vue choisie gagne", () => {
  // La campagne a l'objectif Trafic ; on passe en Notoriété puis en Conversion.
  const depart = lienGoogle({}, choixCampagne("222", "trafic"));
  const p = params(depart);
  const notoriete = lienGoogle(p, { vue: "notoriete", ...METRIQUES_DE_LA_VUE });
  assert.equal(vueDuLien(notoriete), "notoriete");
  assert.equal(params(notoriete).campagne, "222");
  assert.equal(vueDuLien(lienGoogle(params(notoriete), { vue: "conversion", ...METRIQUES_DE_LA_VUE })), "conversion");
});

// ── Ce que l'écran dit ───────────────────────────────────────────────────────

test("la vue de l'objectif : l'écran dit que la vue part de là", () => {
  assert.deepEqual(phraseObjectif("notoriete", "notoriete"), {
    cas: "depart",
    phrase: "Campagne de notoriété (objectif posé par toi) : la vue part de là.",
  });
  assert.equal(phraseObjectif("conversion", "conversion")?.phrase, "Campagne de conversion (objectif posé par toi) : la vue part de là.");
});

test("une autre vue : l'écran rappelle l'objectif et nomme la vue regardée", () => {
  assert.deepEqual(phraseObjectif("trafic", "notoriete"), {
    cas: "rappel",
    objectif: "trafic",
    phrase: "Campagne de trafic (objectif posé par toi). Tu regardes la vue Notoriété.",
  });
});

test("sans objectif, l'écran n'affirme rien", () => {
  for (const v of ORDRE_VUES) assert.equal(phraseObjectif(null, v), null);
});

test("les objectifs lus : une valeur hors des trois est ignorée, jamais rabattue sur une vue", () => {
  const lus = objectifsParCampagne([
    { campaign_id: "111", objectif: "trafic" },
    { campaign_id: "222", objectif: "ventes" },
    { campaign_id: "", objectif: "conversion" },
  ]);
  assert.deepEqual(lus, { "111": "trafic" });
});

// ── Le rôle du mot-clé : texte + type de correspondance ─────────────────────

function terme(motCle: string, type: string): LigneTermeGoogle {
  return { date: "2026-10-01", campagneId: "222", groupeId: "g1", terme: "x", motCle, motCleType: type, appariement: type, impressions: 1, clics: 0, cout: 0, conversions: 0 };
}

const ROLES_LUS: LigneRole[] = [
  { campaign_id: "222", keyword_text: "vélo", keyword_match_type: "EXACT", role: "conversion" },
  { campaign_id: "222", keyword_text: "vélo", keyword_match_type: "BROAD", role: "exploration" },
  { campaign_id: "222", keyword_text: "location vélo", keyword_match_type: "PHRASE", role: "inconnu" },
  { campaign_id: "111", keyword_text: "location vélo", keyword_match_type: "PHRASE", role: "marque" },
];

test("le rôle se lit par mot-clé : le même texte en EXACT et en BROAD a deux rôles", () => {
  const r = rolesDeLaCampagne(ROLES_LUS, "222");
  assert.equal(r[cleMotCle(terme("vélo", "EXACT"))], "conversion");
  assert.equal(r[cleMotCle(terme("vélo", "BROAD"))], "exploration");
  assert.equal(r[cleMotCle(terme("vélo", "PHRASE"))], undefined);
});

test("le rôle d'une autre campagne ne s'applique pas ; un rôle inconnu non plus", () => {
  const r = rolesDeLaCampagne(ROLES_LUS, "222");
  assert.equal(r[cleMotCle(terme("location vélo", "PHRASE"))], undefined);
  assert.equal(rolesDeLaCampagne(ROLES_LUS, "111")[cleMotCle(terme("location vélo", "PHRASE"))], "marque");
  assert.deepEqual(rolesDeLaCampagne(ROLES_LUS, null), {});
});

test("ce qui s'affiche : le nom du rôle, ou « sans rôle »", () => {
  assert.equal(nomRole("exploration"), "Exploration");
  assert.equal(nomRole(null), "sans rôle");
});

test("la clé du module Clusters se rend à ses deux colonnes, et revient à l'identique", () => {
  for (const [texte, type] of [
    ["vélo", "EXACT"],
    ["location vélo", "PHRASE"],
    ["vélo [électrique]", "BROAD"],
    ["vélo", ""],
  ]) {
    const cle = cleMotCle(terme(texte, type));
    assert.deepEqual(motCleDe(cle), { texte, type });
    const ligne: LigneRole = { campaign_id: "222", keyword_text: texte, keyword_match_type: type, role: "test" };
    assert.equal(rolesDeLaCampagne([ligne], "222")[cle], "test");
  }
  // « Sans mot-clé déclencheur » (clé vide) n'a pas de rôle.
  assert.equal(cleMotCle(terme("", "")), "");
  assert.equal(motCleDe(""), null);
});

test("la légende des rôles : les cinq rôles du vocabulaire, dans l'ordre", () => {
  assert.deepEqual(
    ROLES.map((r) => r.nom),
    ["Conversion", "Trafic", "Exploration", "Marque", "Test"]
  );
  for (const r of ROLES) assert.ok(r.sert.length > 0);
});

// ── Les lignes collent au schéma (lu dans le SQL) ───────────────────────────

const SQL = readFileSync(join(process.cwd(), "saas/data/supabase/migrations/000_run_me_all.sql"), "utf8");
const liste = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);

function tableDuSql(nom: string): { colonnes: Map<string, string>; corps: string } {
  const m = new RegExp(`CREATE TABLE IF NOT EXISTS public\\.${nom} \\(([\\s\\S]*?)\\n\\);`).exec(SQL);
  assert.ok(m, `table ${nom} absente du SQL`);
  const colonnes = new Map<string, string>();
  for (const ligne of m[1].split("\n")) {
    const c = /^\s{4}([a-z_]+)\s+(\S.*?),?$/.exec(ligne);
    if (c && c[1] !== "CONSTRAINT") colonnes.set(c[1], c[2]);
  }
  return { colonnes, corps: m[1] };
}

function valeursPermises(corps: string, colonne: string): string[] {
  const m = new RegExp(`CHECK \\(${colonne} IN \\(([^)]*)\\)\\)`).exec(corps);
  assert.ok(m, `CHECK sur ${colonne} absent`);
  return liste(m[1]).map((v) => v.replace(/'/g, ""));
}

function cleUnique(corps: string, contrainte: string): string[] {
  const m = new RegExp(`CONSTRAINT ${contrainte}\\s+UNIQUE \\(([^)]*)\\)`).exec(corps);
  assert.ok(m, `contrainte ${contrainte} absente`);
  return liste(m[1]);
}

test("google_campaign_objectives : les colonnes lues et écrites existent, la clé d'upsert est la clé unique", () => {
  const { colonnes, corps } = tableDuSql(TABLE_OBJECTIFS);
  for (const c of ["user_id", ...liste(COLONNES_OBJECTIF)]) assert.ok(colonnes.has(c), `colonne ${c}`);
  for (const c of ["user_id", "campaign_id", "objectif"]) assert.match(colonnes.get(c)!, /NOT NULL/);
  assert.deepEqual(cleUnique(corps, "google_campaign_objectives_uq"), liste(CLE_OBJECTIF));
  // L'objectif prend exactement les clés des vues : il règle la vue sans traduction.
  assert.deepEqual(valeursPermises(corps, "objectif"), OBJECTIFS);
  assert.deepEqual(OBJECTIFS, ORDRE_VUES);
});

test("google_keyword_roles : colonnes, clé d'upsert (texte + type de correspondance) et rôles permis", () => {
  const { colonnes, corps } = tableDuSql(TABLE_ROLES);
  for (const c of ["user_id", ...liste(COLONNES_ROLE)]) assert.ok(colonnes.has(c), `colonne ${c}`);
  for (const c of ["user_id", "campaign_id", "keyword_text", "keyword_match_type", "role"]) assert.match(colonnes.get(c)!, /NOT NULL/);
  assert.deepEqual(cleUnique(corps, "google_keyword_roles_uq"), liste(CLE_ROLE));
  assert.deepEqual(valeursPermises(corps, "role"), ROLES.map((r) => r.cle));
  // Aucune valeur par défaut : « sans rôle » est l'absence de ligne, jamais deviné.
  assert.doesNotMatch(colonnes.get("role")!, /DEFAULT/);
});

test("les deux tables sont dans la liste de partage 15.1 et dans le contrôle final", () => {
  const boucle = /-- ── 15\.1 La liste complète, appliquée[\s\S]*?tables text\[\] := ARRAY\[([\s\S]*?)\];/.exec(SQL);
  assert.ok(boucle, "liste 15.1 introuvable");
  const controle = SQL.slice(SQL.indexOf("WITH attendu(kind, obj, col)"));
  for (const t of [TABLE_OBJECTIFS, TABLE_ROLES]) {
    assert.match(boucle[1], new RegExp(`'${t}'`), `${t} dans 15.1`);
    assert.match(controle, new RegExp(`\\('t', '${t}',`), `${t} au contrôle`);
    // Créée AVANT la section 15, sinon la boucle passe son chemin en silence.
    assert.ok(SQL.indexOf(`CREATE TABLE IF NOT EXISTS public.${t}`) < SQL.indexOf("-- 15) PARTAGE"), `${t} avant la section 15`);
    assert.match(SQL, new RegExp(`ALTER TABLE public\\.${t} ENABLE ROW LEVEL SECURITY`));
  }
  // La règle de la boucle : lecture par a_acces, écriture par peut_editer.
  assert.match(SQL, /"partage_select" ON public\.%I FOR SELECT USING \(public\.a_acces\(%I\)\)/);
  assert.match(SQL, /"partage_update" ON public\.%I FOR UPDATE USING \(public\.peut_editer\(%I\)\) WITH CHECK \(public\.peut_editer\(%I\)\)/);
});

test("le garde-fou : un update ne change que l'objectif ou le rôle", () => {
  assert.match(SQL, /CREATE OR REPLACE FUNCTION public\.google_choix_garde\(\)/);
  for (const t of [TABLE_OBJECTIFS, TABLE_ROLES])
    assert.match(SQL, new RegExp(`BEFORE UPDATE ON public\\.${t}\\s+FOR EACH ROW EXECUTE FUNCTION public\\.google_choix_garde\\(\\)`));
});
