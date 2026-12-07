-- ============================================================================
-- 028_les_postes_du_plan_budget.sql
--
-- La page Budget devient un plan (`.scratch/budget/map.md`, ticket 01 de
-- `.scratch/budget/tickets/`). Ce fichier est reporté TEL QUEL en section 28
-- de `000_run_me_all.sql` : jouer l'un ou l'autre installe la même chose.
--
-- Ajout seul : aucun DROP, DELETE ni TRUNCATE. Rejouable — `IF NOT EXISTS`,
-- et les politiques ne se créent que si elles manquent.
--
-- ────────────────────────────────────────────────────────────────────────────
-- CE QU'IL INSTALLE
--
--   · budget_postes — un Poste (`CONTEXT.md`) : nom, Allocation, dates
--     SAISIES, ordre d'affichage, pour une année. Les dates d'arrivée du
--     Poste (étendues par ses Campagnes) ne sont PAS stockées : elles se
--     calculent à la lecture depuis `platform_budgets`, sinon un changement de
--     date chez Meta laisserait la base dire autre chose que la plateforme.
--   · budget_rangements — quelle Campagne réelle est rangée dans quel Poste.
--     Aucune colonne de date : les dates d'une Campagne ne s'écrivent pas dans
--     Pulse (« début retenu » écarté, carte § Décisions). Clé de campagne Meta
--     = l'id (migration 997), jamais le nom : une campagne renommée chez Meta
--     reste rangée.
--
-- L'Enveloppe n'est PAS ici : elle reste la ligne annuelle de
-- `channel_budgets` (section 3ter) — deux sources pour le même chiffre
-- finiraient par se contredire.
--
-- ────────────────────────────────────────────────────────────────────────────
-- CE QUE LA BASE REFUSE, ET POURQUOI C'EST ELLE QUI LE REFUSE
--
--   · Une Campagne dans deux Postes de la même année : UNIQUE (user_id,
--     annee, channel, campaign_id). L'écran ne la propose pas deux fois, mais
--     deux onglets ouverts le pourraient ; la somme des Postes compterait alors
--     sa dépense deux fois et ne réconcilierait plus avec la dépense réelle.
--   · Un rangement dont le Poste appartient à un autre compte ou à une autre
--     année : clé étrangère composite (poste_id, user_id, annee). Sans elle,
--     l'unicité « par année » se contournerait en déclarant une année fausse
--     sur le rangement.
--   · Un Poste dont les dates sortent de son année, ou finissent avant de
--     commencer.
--   · Changer le `user_id` ou l'`annee` d'une ligne existante : un
--     déclencheur, parce qu'une politique RLS ne voit que la ligne d'ARRIVÉE
--     (`CLAUDE.md` §8) — un membre « Peut agir » sur deux comptes pourrait,
--     sinon, déplacer un Poste de l'un à l'autre en une requête conforme.
--
-- Supprimer un Poste supprime ses rangements (ON DELETE CASCADE) : ses
-- Campagnes reviennent dans les Non rangées. Aucune Campagne n'est touchée —
-- elles vivent chez Meta et Google, pas ici.
--
-- RLS : lecture par `a_acces(user_id)`, écriture par `peut_editer(user_id)`,
-- comme chaque table partagée (section 12). Les politiques ne s'appellent PAS
-- `partage_*` et ces tables restent hors de la liste 15.1 : ce fichier passe
-- après la section 15, qui ne les trouverait pas au premier passage ; et le
-- contrôle A de fin de fichier compte les `partage_*`.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.budget_postes (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    annee       integer NOT NULL,
    nom         text NOT NULL,
    allocation  numeric(12, 2) NOT NULL DEFAULT 0,
    debut       date NOT NULL,
    fin         date NOT NULL,
    ordre       integer NOT NULL DEFAULT 0,
    created_at  timestamptz NOT NULL DEFAULT now(),
    updated_at  timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT budget_postes_nom_chk        CHECK (length(btrim(nom)) > 0),
    -- Une Allocation négative n'a pas de sens ; un RESTE négatif, si
    -- (`CONTEXT.md`, Allocation) — il se calcule, il ne se stocke pas.
    CONSTRAINT budget_postes_allocation_chk CHECK (allocation >= 0),
    CONSTRAINT budget_postes_dates_chk      CHECK (fin >= debut),
    CONSTRAINT budget_postes_annee_chk      CHECK (
        debut >= make_date(annee, 1, 1) AND fin <= make_date(annee, 12, 31)
    ),
    -- Cible de la clé étrangère composite des rangements : c'est elle qui
    -- garantit qu'un rangement porte le compte et l'année de son Poste.
    CONSTRAINT budget_postes_cle_rangement_uq UNIQUE (id, user_id, annee)
);

CREATE INDEX IF NOT EXISTS idx_budget_postes_user_annee
    ON public.budget_postes (user_id, annee, ordre);

CREATE OR REPLACE TRIGGER trg_budget_postes_updated_at
    BEFORE UPDATE ON public.budget_postes
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.budget_rangements (
    id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id      uuid NOT NULL,
    annee        integer NOT NULL,
    poste_id     uuid NOT NULL,
    channel      text NOT NULL,
    campaign_id  text NOT NULL,
    created_at   timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT budget_rangements_channel_chk CHECK (channel IN ('meta', 'google')),
    CONSTRAINT budget_rangements_campagne_chk CHECK (length(btrim(campaign_id)) > 0),
    CONSTRAINT budget_rangements_une_fois_uq UNIQUE (user_id, annee, channel, campaign_id),
    CONSTRAINT budget_rangements_poste_fk FOREIGN KEY (poste_id, user_id, annee)
        REFERENCES public.budget_postes (id, user_id, annee) ON DELETE CASCADE
);

-- La suppression d'un Poste cherche ses rangements par `poste_id` : sans
-- index, chaque suppression parcourt la table entière.
CREATE INDEX IF NOT EXISTS idx_budget_rangements_poste
    ON public.budget_rangements (poste_id);

-- ── Le garde-fou que la RLS ne peut pas exprimer ────────────────────────────
-- Compare l'AVANT et l'APRÈS, ce qu'une politique ne sait pas faire (même
-- raison que `dashboard_members_garde`, section 12).
CREATE OR REPLACE FUNCTION public.budget_plan_garde()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
    IF NEW.user_id IS DISTINCT FROM OLD.user_id THEN
        RAISE EXCEPTION 'Une ligne du plan ne change pas de compte.'
            USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF NEW.annee IS DISTINCT FROM OLD.annee THEN
        RAISE EXCEPTION 'Une ligne du plan ne change pas d''année.'
            USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER trg_budget_postes_garde
    BEFORE UPDATE ON public.budget_postes
    FOR EACH ROW EXECUTE FUNCTION public.budget_plan_garde();

CREATE OR REPLACE TRIGGER trg_budget_rangements_garde
    BEFORE UPDATE ON public.budget_rangements
    FOR EACH ROW EXECUTE FUNCTION public.budget_plan_garde();

-- ── RLS ─────────────────────────────────────────────────────────────────────
ALTER TABLE public.budget_postes     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.budget_rangements ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
    t text;
BEGIN
    IF to_regprocedure('public.a_acces(uuid)') IS NULL
       OR to_regprocedure('public.peut_editer(uuid)') IS NULL THEN
        RAISE EXCEPTION
            'a_acces() / peut_editer() manquent : la section 12 n''a pas été jouée.';
    END IF;

    FOREACH t IN ARRAY ARRAY['budget_postes', 'budget_rangements'] LOOP
        IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public'
                       AND tablename = t AND policyname = t || '_select') THEN
            EXECUTE format(
                'CREATE POLICY %I ON public.%I FOR SELECT TO authenticated
                 USING (public.a_acces(user_id))', t || '_select', t);
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public'
                       AND tablename = t AND policyname = t || '_insert') THEN
            EXECUTE format(
                'CREATE POLICY %I ON public.%I FOR INSERT TO authenticated
                 WITH CHECK (public.peut_editer(user_id))', t || '_insert', t);
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public'
                       AND tablename = t AND policyname = t || '_update') THEN
            EXECUTE format(
                'CREATE POLICY %I ON public.%I FOR UPDATE TO authenticated
                 USING (public.peut_editer(user_id))
                 WITH CHECK (public.peut_editer(user_id))', t || '_update', t);
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public'
                       AND tablename = t AND policyname = t || '_delete') THEN
            EXECUTE format(
                'CREATE POLICY %I ON public.%I FOR DELETE TO authenticated
                 USING (public.peut_editer(user_id))', t || '_delete', t);
        END IF;
    END LOOP;
END $$;
