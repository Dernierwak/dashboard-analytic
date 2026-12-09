// Harnais du ticket 01 : la migration 028 jouée sur un vrai PostgreSQL (PGlite,
// Postgres compilé en WASM — aucune base distante touchée). `auth.uid()`, le
// rôle `authenticated` et les deux fonctions de partage de la section 12 sont
// recréés à l'identique de leur logique ; tout le reste vient du fichier.
//
// Chaque refus d'écriture se vérifie en RELISANT la base, jamais à la réponse :
// un refus RLS sur un UPDATE/DELETE touche zéro ligne sans lever (CLAUDE.md §8).
const { PGlite } = await import(process.env.PGLITE);
import fs from "fs";

const mig = fs.readFileSync(process.argv[2], "utf8");
const db = new PGlite();
const A = "00000000-0000-0000-0000-00000000000a"; // propriétaire
const B = "00000000-0000-0000-0000-00000000000b"; // invité
const C = "00000000-0000-0000-0000-00000000000c"; // tiers

await db.exec(`
CREATE SCHEMA auth;
CREATE TABLE auth.users (id uuid primary key);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE
  AS $$ SELECT nullif(current_setting('t.uid', true), '')::uuid $$;
CREATE ROLE authenticated;
GRANT USAGE ON SCHEMA public, auth TO authenticated;
CREATE FUNCTION public.set_updated_at() RETURNS trigger LANGUAGE plpgsql
  AS $$ BEGIN NEW.updated_at = now(); RETURN NEW; END $$;
CREATE TABLE public.dashboard_members (owner_id uuid, member_id uuid, role text);
CREATE FUNCTION public.a_acces(cible uuid) RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT cible = auth.uid() OR EXISTS (SELECT 1 FROM public.dashboard_members m
    WHERE m.owner_id = cible AND m.member_id = auth.uid()) $$;
CREATE FUNCTION public.peut_editer(cible uuid) RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT cible = auth.uid() OR EXISTS (SELECT 1 FROM public.dashboard_members m
    WHERE m.owner_id = cible AND m.member_id = auth.uid() AND m.role = 'editor') $$;
INSERT INTO auth.users VALUES ('${A}'), ('${B}'), ('${C}');
INSERT INTO public.dashboard_members VALUES ('${A}', '${B}', 'viewer');
`);
await db.exec(mig);
await db.exec(mig); // rejouable : le second passage ne doit rien lever
// Supabase accorde ces droits par défaut au rôle `authenticated`.
await db.exec(`GRANT SELECT, INSERT, UPDATE, DELETE
  ON public.budget_postes, public.budget_rangements TO authenticated;`);

let ok = 0, ko = 0;
async function comme(uid, sql) {
  await db.exec(`RESET ROLE; SELECT set_config('t.uid', '${uid}', false); SET ROLE authenticated;`);
  return db.query(sql);
}
async function compte(sql) {
  await db.exec(`RESET ROLE;`);
  return (await db.query(sql)).rows[0].n;
}
async function attend(nom, f, refuse = false) {
  try {
    await f();
    if (refuse) { ko++; console.log("KO  (accepté)", nom); }
    else { ok++; console.log("ok ", nom); }
  } catch (e) {
    if (refuse) { ok++; console.log("ok  refusé :", nom, "—", e.message); }
    else { ko++; console.log("KO ", nom, "—", e.message); }
  }
}
const poste = (uid, nom, a, d, f) => comme(uid,
  `INSERT INTO budget_postes (user_id, annee, nom, allocation, debut, fin)
   VALUES ('${uid}', 2026, '${nom}', ${a}, '${d}', '${f}') RETURNING id`);
const ranger = (uid, annee, p, ch, c) => comme(uid,
  `INSERT INTO budget_rangements (user_id, annee, poste_id, channel, campaign_id)
   VALUES ('${uid}', ${annee}, '${p}', '${ch}', '${c}')`);
const doit = (v, attendu, quoi) => { if (v !== attendu) throw new Error(`${quoi} : ${v}, attendu ${attendu}`); };

const P = (await poste(A, "Winter", 5000, "2026-11-01", "2026-12-31")).rows[0].id;
const P2 = (await poste(A, "Notoriété", 6000, "2026-01-01", "2026-12-31")).rows[0].id;

await attend("ranger une Campagne", () => ranger(A, 2026, P, "meta", "c1"));
await attend("la même Campagne dans un 2e Poste de l'année", () => ranger(A, 2026, P2, "meta", "c1"), true);
await attend("année fausse sur le rangement (contourner l'unicité)", () => ranger(A, 2027, P2, "meta", "c1"), true);
await attend("même id sur l'autre plateforme", () => ranger(A, 2026, P2, "google", "c1"));
await attend("fin avant début", () => poste(A, "x", 0, "2026-05-01", "2026-04-01"), true);
await attend("date hors de l'année", () => poste(A, "x", 0, "2025-12-01", "2026-04-01"), true);
await attend("Allocation négative", () => poste(A, "x", -1, "2026-01-01", "2026-04-01"), true);
await attend("nom vide", () => poste(A, "  ", 0, "2026-01-01", "2026-04-01"), true);
await attend("plateforme inconnue", () => ranger(A, 2026, P, "tiktok", "z"), true);
await attend("ranger dans le Poste d'un autre compte", () => ranger(C, 2026, P, "meta", "c9"), true);

await attend("l'invité lit le plan", async () => {
  const r = await comme(B, `SELECT count(*)::int n FROM budget_postes`);
  doit(r.rows[0].n, 2, "Postes lus");
});
await attend("l'invité modifie : rien ne change en base", async () => {
  await comme(B, `UPDATE budget_postes SET allocation = 1 WHERE id = '${P}'`);
  doit(await compte(`SELECT allocation::int n FROM budget_postes WHERE id = '${P}'`), 5000, "Allocation");
});
await attend("l'invité crée un Poste sur le compte", () => (
  comme(B, `INSERT INTO budget_postes (user_id, annee, nom, debut, fin)
            VALUES ('${A}', 2026, 'x', '2026-01-01', '2026-04-01')`)), true);
await attend("l'invité range une Campagne", () => (
  comme(B, `INSERT INTO budget_rangements (user_id, annee, poste_id, channel, campaign_id)
            VALUES ('${A}', 2026, '${P}', 'meta', 'c5')`)), true);
await attend("l'invité supprime : rien ne part", async () => {
  await comme(B, `DELETE FROM budget_postes WHERE id = '${P}'`);
  await comme(B, `DELETE FROM budget_rangements`);
  doit(await compte(`SELECT count(*)::int n FROM budget_postes`), 2, "Postes");
  doit(await compte(`SELECT count(*)::int n FROM budget_rangements`), 2, "rangements");
});
await attend("un tiers ne lit rien", async () => {
  const r = await comme(C, `SELECT count(*)::int n FROM budget_postes`);
  doit(r.rows[0].n, 0, "Postes lus");
});
await attend("un Poste ne change pas d'année", () => comme(A,
  `UPDATE budget_postes SET annee = 2027, debut = '2027-01-01', fin = '2027-02-01' WHERE id = '${P2}'`), true);
await attend("un Poste ne change pas de compte", () => comme(A,
  `UPDATE budget_postes SET user_id = '${C}' WHERE id = '${P2}'`), true);
await attend("déplacer ses dates", async () => {
  const r = await comme(A, `UPDATE budget_postes SET debut = '2026-10-15' WHERE id = '${P}' RETURNING debut`);
  doit(r.rows.length, 1, "lignes écrites");
});
await attend("supprimer un Poste remet ses Campagnes dans les Non rangées", async () => {
  await comme(A, `DELETE FROM budget_postes WHERE id = '${P}'`);
  doit(await compte(`SELECT count(*)::int n FROM budget_rangements WHERE campaign_id = 'c1' AND channel = 'meta'`), 0, "rangement de c1");
});
await attend("la Campagne se range ailleurs ensuite", () => ranger(A, 2026, P2, "meta", "c1"));
await db.exec(`RESET ROLE; UPDATE dashboard_members SET role = 'editor';`);
await attend("un membre « Peut agir » écrit", async () => {
  const r = await comme(B, `UPDATE budget_postes SET allocation = 7000 WHERE id = '${P2}' RETURNING id`);
  doit(r.rows.length, 1, "lignes écrites");
});

console.log(`\n${ok} ok, ${ko} KO`);
process.exit(ko ? 1 : 0);
