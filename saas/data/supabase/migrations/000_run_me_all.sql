-- ============================================================================
-- 000_run_me_all.sql  —  LE SCHÉMA COMPLET DE PULSE, EN UN SEUL FICHIER.
-- À coller dans Supabase → SQL editor, et à REJOUER à chaque fois qu'on doute.
--
-- ────────────────────────────────────────────────────────────────────────────
-- POURQUOI CE FICHIER A ÉTÉ REPRIS (août 2026)
--
-- Il s'annonçait comme « le fichier unique qui installe tout » et il s'arrêtait
-- à la section 12 — dont le contenu, d'ailleurs, n'était même pas là : un
-- commentaire renvoyait vers `equipe_partage.sql`. Neuf migrations écrites
-- depuis n'y étaient jamais entrées. Le résultat se lit dans l'usage : on
-- découvrait chaque colonne manquante par un message d'erreur, une
-- fonctionnalité à la fois (« Enregistrement impossible — rejoue le SQL
-- site_client.sql »), sans jamais savoir combien il en restait derrière.
--
-- Un document qui prétend être la source d'installation et qui ment coûte plus
-- cher que pas de document du tout : on lui fait confiance. Ce fichier porte
-- donc seul le schéma complet, dans l'ordre où les dépendances l'exigent.
--
-- ────────────────────────────────────────────────────────────────────────────
-- CE QU'IL INSTALLE
--
--   0)     Socle publicitaire : meta_ads_insights, meta_campaign_config,
--          google_ads_insights, google_campaign_config
--   0bis)  Les créas Meta : meta_ads_creatives, meta_ads_creative_assets
--   2)     GA4 : ga4_insights (+ campagne UTM) et ga4_events (funnel)
--   3)     profiles.objectif + fetch_schedule
--   3bis)  google_ads_ad_insights — le détail par annonce
--   3quater) google_ads_conversion_actions, google_ads_conversions_by_action —
--          la règle « sans valeur » de la page Google (google-ads, ticket 03)
--   3quinquies) google_ads_asset_group_insights — les Groupes d'éléments PMax
--          × jour, le détail d'une campagne Performance Max (google-ads, ticket 05)
--   3sexies) google_ads_search_terms — les termes de recherche × jour, sous leur
--          mot-clé déclencheur : le module Groupes de termes (google-ads, ticket 09)
--   3septies) google_ads_search_term_clusters — les Clusters de Google sur 90
--          jours, mode Clusters du même module (google-ads, ticket 10)
--   32)    google_ads_term_positions — la position de chaque terme sur la
--          carte des clusters (google-ads, ticket 16)
--   3octies) google_ads_ad_contents — le contenu des annonces, lu dans le
--          Panneau latéral (google-ads, ticket 08)
--   3nonies) vues_enregistrees — les filtres d'une page gardés sous un nom
--          (google-ads, vues enregistrées)
--   30)    google_ads_keywords — les mots-clés × jour, tels que Google les
--          compte (google-ads, ticket 14)
--   3ter)  channel_budgets — le budget saisi, par mois et par canal
--   4)     Tous les jetons Google dans connected_accounts (provider='google')
--   4bis)  connected_accounts.a_reconnecter_* — le jeton mort, la reconnexion demandée
--   6)     weekly_reports — le rapport hebdo précalculé
--   7)     Onboarding express (secteur, budget, temps, frustration)
--   12)    Partage d'accès : dashboard_members + a_acces() / peut_editer()
--   13)    platform_budgets — le budget PLANIFIÉ, relevé par relevé
--   14)    platform_changes — ce que les plateformes déclarent avoir changé
--   14bis) profiles.ga4_event_catalog — les événements que GA4 émet vraiment
--   14ter) fetch_progress — l'avancement RÉEL de la récolte, canal par canal.
--          AVANT la section 15 elle aussi, même raison.
--   14septies) couverture_recolte — jusqu'où chaque flux a été récolté sans trou
--   15)    Partage : la liste COMPLÈTE des tables, et le contrôle des jetons
--   16)    Dates déclarées des campagnes (start_date / end_date)
--   22)    instagram_organic_posts.permalink / media_product_type (hebdo, ticket 08)
--   23)    Instagram — instagram_post_releves, instagram_compte_jours, et les
--          colonnes du relevé sur la fiche du post (instagram-construction, 01),
--          instagram_compte_periodes (instagram-construction, 05),
--          connected_accounts.relecture_instagram_le (instagram-construction, 07),
--          connected_accounts.rattrapage_instagram_curseur / _fini_le
--          (instagram-construction, 08),
--          connected_accounts.premier_passage_instagram_le (instagram-construction, 06)
--   25)    google_ads_insights — le type de campagne et trois colonnes de
--          conversion (google-ads, ticket 02)
--   33)    google_campaign_objectives, google_keyword_roles — l'objectif de
--          campagne et le rôle du mot-clé, posés par l'utilisateur
--          (google-ads, ticket 15)
--   27)    Instagram — instagram_stories, instagram_compte_jours.reach_story /
--          interactions_story, bucket privé instagram-stories
--          (instagram-stories, ticket 01)
--   31)    budget_postes, budget_rangements — les Postes du plan de l'année et
--          le rangement des Campagnes (budget, ticket 01)
--   21)   (volontairement absent — voir la section, il faut ta décision)
--   14sexies) reco_news — DROP, retirée le 7 septembre 2026 (plus de recos
--          sur le compte entier — voir la section elle-même).
--
--   Les sections 1, 8, 14quater, 20 et 24 portaient le thème et le label.
--   Le thème a quitté le produit le 2026-09-30 : elles sont retirées d'ici, et
--   ce qu'elles avaient installé est détruit par `998_supprimer_le_theme.sql`,
--   joué une fois, à la main. Les laisser ici les ferait RENAÎTRE au prochain
--   passage de ce fichier.
--
--   La section 17 installait `landing_url`, la page d'arrivée saisie à la main
--   pour une campagne. Son seul écran était `/labels` ; David, le 2026-10-03 :
--   « on n'en a plus du tout besoin ». L'adresse vers laquelle une annonce
--   envoie se lit dans sa créa Meta (`object_story_spec.link_data.link`), pas
--   dans une déclaration. Même sort : la `998` détruit la colonne.
--
--   La section 18 installait `profiles.site_url`, le site du client. Il ne
--   servait qu'aux conseils ; David, le 2026-10-05 : « on fait et on close »
--   (`.scratch/meta-ads/tickets/34-…`). `996_supprimer_le_site_du_client.sql`
--   détruit la colonne, joué une fois, à la main.
--
-- ────────────────────────────────────────────────────────────────────────────
-- CE QU'IL SUPPOSE DÉJÀ LÀ
--
-- Quatre tables ne sont créées par aucune migration du dossier : elles datent
-- d'avant, posées à la main dans l'interface Supabase. Ce fichier les MODIFIE
-- sans jamais les créer, et s'arrêtera net si elles manquent :
--     profiles · connected_accounts · instagram_organic_posts · followers_history
--
-- ────────────────────────────────────────────────────────────────────────────
-- IL EST REJOUABLE, ET C'EST LA PROPRIÉTÉ QUI COMPTE
--
-- Une partie de ces fichiers a déjà été jouée à la main, dans le désordre, sur
-- une base qui porte de vraies données. Tout est donc écrit pour qu'un second
-- passage ne casse rien et n'efface rien : `IF NOT EXISTS` partout où PostgreSQL
-- le propose, et le motif `DO $$ … EXCEPTION WHEN duplicate_object THEN NULL`
-- pour ce qui n'en dispose pas (les CHECK). Le backfill des budgets
-- est gardé par une condition qui le rend muet au deuxième passage : il ne
-- réécrase jamais ce que tu auras saisi entre-temps.
--
-- Une seule instruction de ce fichier retire quelque chose : la section 4
-- supprime de `profiles` les trois colonnes Google APRÈS les avoir recopiées
-- dans `connected_accounts`. Elle est là depuis l'origine, elle a déjà tourné,
-- et elle est signalée sur place.
--
-- ────────────────────────────────────────────────────────────────────────────
-- COMMENT SAVOIR QUE ÇA A MARCHÉ
--
-- Une REQUÊTE DE CONTRÔLE, juste avant la toute fin du fichier, liste toutes
-- les tables, colonnes et fonctions attendues et met en HAUT du résultat ce
-- qui manque encore. Rien à interpréter — si la première ligne affiche « ✓ »,
-- il ne manque rien. Elle vérifie aussi, dans le même tableau, que les jetons
-- Meta/Google ne sont lisibles par aucun membre invité.
--
-- ATTENTION : ce n'est PLUS la dernière instruction du fichier — un
-- `NOTIFY pgrst, 'reload schema'` la suit, pour que PostgREST connaisse tout
-- de suite les tables tout juste créées (voir la note en toute fin de
-- fichier). Or le SQL editor de Supabase n'affiche que le résultat de la
-- TOUTE DERNIÈRE instruction jouée : rejouer le fichier en entier affichera
-- donc « Success. No rows returned », pas le tableau de contrôle. Pour lire
-- ce tableau, sélectionne uniquement le bloc CONTRÔLE ci-dessous (du `WITH
-- attendu` jusqu'au `ORDER BY` qui le termine) et exécute cette sélection
-- seule (Cmd/Ctrl+Entrée sur le texte sélectionné) — APRÈS avoir joué le
-- fichier complet, jamais avant : lue trop tôt, sur une base où tout n'est
-- pas encore installé, elle remonte des ✗ normaux (rien n'a de raison d'être
-- là) qui n'ont rien à voir avec un échec. C'est seulement une fois le
-- fichier entier rejoué que ces mêmes ✗ deviennent le signal utile.
-- ============================================================================

-- Fonction trigger updated_at (réutilisée par plusieurs tables) ---------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;


-- ============================================================================
-- 0) LE SOCLE PUBLICITAIRE — les quatre tables dont tout le reste dépend.
--    Voir meta_ads_insights.sql, meta_campaign_config.sql,
--    meta_campaign_status.sql et google_ads.sql (sources de vérité).
--
--    POURQUOI CETTE SECTION EXISTE, ALORS QU'ELLE EST LA PLUS ANCIENNE.
--    Elle manquait. Le fichier commençait à la section 1 en supposant ces
--    tables déjà là — ce qui est vrai sur la base de production, et faux
--    partout ailleurs. La section 3ter, en particulier, ne pardonnait pas :
--    elle lit `profiles.meta_budget_global` et `profiles.google_budget_global`
--    pour reprendre les budgets existants. Sans le socle, elle échoue — donc
--    tout ce qui suit aussi,
--    l'éditeur SQL de Supabase jouant le fichier d'un bloc.
-- ============================================================================

-- ── Meta Ads : une ligne par annonce × jour ─────────────────────────────────
CREATE TABLE IF NOT EXISTS public.meta_ads_insights (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id       uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    date_start    date NOT NULL,
    campaign_name text NOT NULL DEFAULT '',
    adset_name    text NOT NULL DEFAULT '',
    ad_name       text NOT NULL DEFAULT '',
    impressions   integer NOT NULL DEFAULT 0,
    clicks        integer NOT NULL DEFAULT 0,
    reach         integer,
    link_clicks   integer,
    spend         numeric(10, 4) NOT NULL DEFAULT 0,
    created_at    timestamptz NOT NULL DEFAULT now(),
    updated_at    timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT meta_ads_insights_uq UNIQUE (user_id, date_start, ad_name)
);

CREATE INDEX IF NOT EXISTS idx_meta_ads_insights_user_date
    ON public.meta_ads_insights (user_id, date_start DESC);

DROP TRIGGER IF EXISTS trg_meta_ads_insights_updated_at ON public.meta_ads_insights;
CREATE TRIGGER trg_meta_ads_insights_updated_at
    BEFORE UPDATE ON public.meta_ads_insights
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.meta_ads_insights ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "meta_ads_select_own" ON public.meta_ads_insights;
DROP POLICY IF EXISTS "meta_ads_insert_own" ON public.meta_ads_insights;
DROP POLICY IF EXISTS "meta_ads_update_own" ON public.meta_ads_insights;
DROP POLICY IF EXISTS "meta_ads_delete_own" ON public.meta_ads_insights;
CREATE POLICY "meta_ads_select_own" ON public.meta_ads_insights
    FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "meta_ads_insert_own" ON public.meta_ads_insights
    FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "meta_ads_update_own" ON public.meta_ads_insights
    FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "meta_ads_delete_own" ON public.meta_ads_insights
    FOR DELETE USING (auth.uid() = user_id);

-- ── Meta Ads : ad_id, l'identifiant vraiment unique (voir meta_ads_ad_id.sql) ─
--
-- POURQUOI. `ad_name` est le nom LISIBLE que l'annonceur choisit librement :
-- rien dans Meta Ads Manager n'interdit deux annonces « fr_awarness » côte à
-- côte, et c'est le cas courant dès qu'on réutilise « Video 1 » dans deux
-- Groupes. La clé d'unicité portait dessus — donc l'une des deux écrasait
-- l'autre en silence, et sa dépense ne disparaissait pas du dashboard : elle
-- n'entrait jamais en base. Mesuré sur le compte de test au 19-20/08/2026 :
-- ~17 € puis ~15 €, environ 40 % de la dépense Meta de ces jours-là.
-- `ad_id` est le numéro que Meta attribue à la création — jamais dupliqué.
-- C'est déjà le principe de `google_ads_ad_insights` côté Google (§3bis).
--
-- LA COLONNE EST NULLABLE ET SANS DEFAULT, exprès. Les lignes déjà en base
-- n'ont pas d'ad_id ; leur donner une valeur commune ('') les ferait toutes
-- entrer en collision sous la nouvelle contrainte, et l'ADD CONSTRAINT
-- échouerait. Postgres ne considère jamais deux NULL comme égaux dans une
-- contrainte UNIQUE, donc l'ALTER passe même avec des homonymes déjà stockés.
--
-- ⚠ CE FICHIER NE SUFFIT PAS SEUL. Une fois la contrainte déplacée, la récolte
-- suivante réécrit une date déjà connue (recouvrement de 7 jours) avec un
-- ad_id réel qui n'entre en conflit avec rien : la vieille ligne NULL et la
-- neuve cohabiteraient, et la dépense de cette date serait comptée DEUX FOIS.
-- Ce qui l'empêche vit dans `upsert_meta_ads` (`saas/data/storage/writer.py`),
-- qui efface les lignes `ad_id IS NULL` des dates qu'il s'apprête à réécrire,
-- bornées à l'utilisateur et au lot en cours. Jouer ce fichier sur une base
-- dont le code Python n'est PAS à cette révision laisse le double comptage
-- ouvert.
--
-- ⚠ OPÉRATION SENSIBLE, signalée comme l'exige CLAUDE.md §7 : le DROP
-- CONSTRAINT ci-dessous remplace une contrainte d'unicité existante. Aucune
-- ligne n'est effacée ici. Même patron que `ga4_insights_uq` en section 2.
ALTER TABLE public.meta_ads_insights
    ADD COLUMN IF NOT EXISTS ad_id text;
ALTER TABLE public.meta_ads_insights DROP CONSTRAINT IF EXISTS meta_ads_insights_uq;
ALTER TABLE public.meta_ads_insights DROP CONSTRAINT IF EXISTS meta_ads_insights_uq2;
ALTER TABLE public.meta_ads_insights
    ADD CONSTRAINT meta_ads_insights_uq2 UNIQUE (user_id, date_start, ad_id);

-- ── Meta Ads : l'identité par ID, la fenêtre d'attribution, les résultats ───
-- Carte meta-ads, spec § « L'identité par ID » (étape A) et § « Les colonnes
-- et tables nouvelles ». Tout est nullable, sans DEFAULT, pour la même raison
-- qu'ad_id ci-dessus : les lignes déjà en base n'ont rien de tout ça, et
-- un '' ou un 0 écrit à leur place serait un chiffre fabriqué.
--
-- campaign_id / adset_id : le nom d'une campagne se change dans Ads Manager,
-- son ID jamais ; deux campagnes peuvent porter le même nom. La récolte les
-- demande dans la même requête /insights (zéro appel de plus). Les lignes
-- anciennes se remplissent par un REJEU de la récolte (`weekly-fetch.yml`,
-- `meta_since`), jamais par une jointure sur le nom.
--
-- attribution_setting : la fenêtre que Meta a appliquée à la ligne (« 7d_click_1d_view »…).
-- NULL quand Meta ne la rend pas — ne se lit jamais comme une fenêtre par défaut.
--
-- results : la colonne « Résultats » d'Ads Manager, stockée BRUTE, telle que
-- Meta la rend — une liste. Sa forme d'élément n'est documentée nulle part
-- (recherche champs-api-meta.md, « Pas encore établi ») : elle se lira dans la
-- base après le premier passage du worker. D'où jsonb et pas des colonnes.
-- Champ absent → NULL, liste vide → '[]' : les deux ne veulent pas dire pareil.
--
-- NE SE CONSTRUISENT PAS, décision de la spec : `date_stop` et
-- `inline_link_clicks` (rien ne les lit), et la table `meta_ads_actions` (les
-- conversions viennent de `results`, pas de la liste `actions`).
ALTER TABLE public.meta_ads_insights
    ADD COLUMN IF NOT EXISTS campaign_id         text,
    ADD COLUMN IF NOT EXISTS adset_id            text,
    ADD COLUMN IF NOT EXISTS attribution_setting text,
    ADD COLUMN IF NOT EXISTS results             jsonb;

-- ── Meta : la config par campagne (budget, statut) ──────────────────────────
ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS meta_budget_global numeric(12, 2) NOT NULL DEFAULT 0;

-- Une base NEUVE naît avec la clé par ID. Une base existante garde la sienne
-- (`IF NOT EXISTS`) jusqu'à l'étape B, jouée à la main :
-- 997_la_cle_de_config_meta_passe_a_l_id.sql.
CREATE TABLE IF NOT EXISTS public.meta_campaign_config (
    user_id       uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    campaign_id   text NOT NULL,
    campaign_name text NOT NULL,
    budget_max    numeric(12, 2) NOT NULL DEFAULT 0,
    updated_at    timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, campaign_id)
);

CREATE INDEX IF NOT EXISTS idx_meta_campaign_config_user
    ON public.meta_campaign_config (user_id);

DROP TRIGGER IF EXISTS trg_meta_campaign_config_updated_at ON public.meta_campaign_config;
CREATE TRIGGER trg_meta_campaign_config_updated_at
    BEFORE UPDATE ON public.meta_campaign_config
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.meta_campaign_config ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "meta_campaign_config_select_own" ON public.meta_campaign_config;
DROP POLICY IF EXISTS "meta_campaign_config_insert_own" ON public.meta_campaign_config;
DROP POLICY IF EXISTS "meta_campaign_config_update_own" ON public.meta_campaign_config;
DROP POLICY IF EXISTS "meta_campaign_config_delete_own" ON public.meta_campaign_config;
CREATE POLICY "meta_campaign_config_select_own" ON public.meta_campaign_config
    FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "meta_campaign_config_insert_own" ON public.meta_campaign_config
    FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "meta_campaign_config_update_own" ON public.meta_campaign_config
    FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "meta_campaign_config_delete_own" ON public.meta_campaign_config
    FOR DELETE USING (auth.uid() = user_id);

-- Le statut Meta de la campagne (ACTIVE / PAUSED / WITH_ISSUES / …), remis à
-- jour à chaque récolte. Voir meta_campaign_status.sql.
ALTER TABLE public.meta_campaign_config
    ADD COLUMN IF NOT EXISTS effective_status text DEFAULT NULL;

-- L'ID Meta de la campagne — étape A de la spec meta-ads, § « L'identité par
-- ID ». Sur une base d'avant le ticket 13, la colonne arrive nullable : les
-- lignes en place n'en ont pas, et la clé reste (user_id, campaign_name) TANT
-- QUE l'étape B (997_la_cle_de_config_meta_passe_a_l_id.sql) n'est pas jouée —
-- celle-ci refuse de tourner tant qu'une ligne n'a pas d'ID. Une ligne sans ID
-- n'est jamais rattachée par son nom à une autre.
ALTER TABLE public.meta_campaign_config
    ADD COLUMN IF NOT EXISTS campaign_id text;

-- ── Google Ads : insights par campagne × jour, et config par campagne ───────
CREATE TABLE IF NOT EXISTS public.google_ads_insights (
    id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id        uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    date_start     date NOT NULL,
    campaign_id    text NOT NULL,
    campaign_name  text NOT NULL DEFAULT '',
    impressions    integer NOT NULL DEFAULT 0,
    clicks         integer NOT NULL DEFAULT 0,
    conversions    numeric(12, 2) NOT NULL DEFAULT 0,
    cost_micros    bigint NOT NULL DEFAULT 0,   -- Google compte en micros (1 CHF = 1 000 000)
    ctr            numeric(8, 4) NOT NULL DEFAULT 0,
    avg_cpc_micros bigint NOT NULL DEFAULT 0,
    created_at     timestamptz NOT NULL DEFAULT now(),
    updated_at     timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT google_ads_insights_uq UNIQUE (user_id, date_start, campaign_id)
);

CREATE INDEX IF NOT EXISTS idx_google_ads_insights_user_date
    ON public.google_ads_insights (user_id, date_start DESC);

DROP TRIGGER IF EXISTS trg_google_ads_insights_updated_at ON public.google_ads_insights;
CREATE TRIGGER trg_google_ads_insights_updated_at
    BEFORE UPDATE ON public.google_ads_insights
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.google_ads_insights ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "google_ads_select_own" ON public.google_ads_insights;
DROP POLICY IF EXISTS "google_ads_insert_own" ON public.google_ads_insights;
DROP POLICY IF EXISTS "google_ads_update_own" ON public.google_ads_insights;
DROP POLICY IF EXISTS "google_ads_delete_own" ON public.google_ads_insights;
CREATE POLICY "google_ads_select_own" ON public.google_ads_insights
    FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "google_ads_insert_own" ON public.google_ads_insights
    FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "google_ads_update_own" ON public.google_ads_insights
    FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "google_ads_delete_own" ON public.google_ads_insights
    FOR DELETE USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS public.google_campaign_config (
    user_id          uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    campaign_id      text NOT NULL,
    campaign_name    text NOT NULL DEFAULT '',
    budget_max       numeric(12, 2) NOT NULL DEFAULT 0,
    effective_status text,
    updated_at       timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, campaign_id)
);

CREATE INDEX IF NOT EXISTS idx_google_campaign_config_user
    ON public.google_campaign_config (user_id);

DROP TRIGGER IF EXISTS trg_google_campaign_config_updated_at ON public.google_campaign_config;
CREATE TRIGGER trg_google_campaign_config_updated_at
    BEFORE UPDATE ON public.google_campaign_config
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.google_campaign_config ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "google_campaign_config_select_own" ON public.google_campaign_config;
DROP POLICY IF EXISTS "google_campaign_config_insert_own" ON public.google_campaign_config;
DROP POLICY IF EXISTS "google_campaign_config_update_own" ON public.google_campaign_config;
DROP POLICY IF EXISTS "google_campaign_config_delete_own" ON public.google_campaign_config;
CREATE POLICY "google_campaign_config_select_own" ON public.google_campaign_config
    FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "google_campaign_config_insert_own" ON public.google_campaign_config
    FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "google_campaign_config_update_own" ON public.google_campaign_config
    FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "google_campaign_config_delete_own" ON public.google_campaign_config
    FOR DELETE USING (auth.uid() = user_id);

-- Colonnes au niveau du compte, en parallèle des colonnes Meta ci-dessus.
-- La migration d'origine (google_ads.sql) ajoutait ici deux colonnes de plus,
-- google_refresh_token et google_customer_id. Elles ne sont PAS reprises :
-- la section 4 les recrée elle-même juste avant de les recopier dans
-- connected_accounts, puis les retire de profiles. Les poser ici ne ferait que
-- les créer pour les supprimer trente lignes plus bas.
ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS google_budget_global numeric(12, 2) NOT NULL DEFAULT 0;


-- ============================================================================
-- 0bis) LES CRÉAS META — ce que dit une annonce, pas ce qu'elle a mesuré.
--     Carte meta-ads, spec § « Les colonnes et tables nouvelles » ; la forme
--     vient de `.scratch/meta-ads/recherche/champs-api-meta.md`, § « Le SQL
--     proposé » (c) et (d). Remplies par la récolte des créas (ticket 05).
--
--     POURQUOI PAS DANS meta_ads_insights : cette table est une ligne par
--     annonce × JOUR. Le texte d'une annonce ne change pas d'un jour à
--     l'autre ; l'y mettre le recopierait sur chaque journée et ferait d'un
--     changement de texte une réécriture de tout l'historique.
--
--     AUCUN CHIFFRE ICI, décision de la spec (§ « Les créas ») : pas de
--     mesure par asset. Le Panneau le dit en une phrase.
-- ============================================================================

-- ── Une ligne par annonce ───────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.meta_ads_creatives (
    user_id        uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    ad_id          text NOT NULL,
    creative_id    text,
    creative_name  text,
    -- Lequel des montages a répondu : 'flat' | 'object_story' |
    -- 'asset_feed' | 'publication' (un post existant boosté, `object_story_id`,
    -- dont le texte vit dans le post — ticket 05). Sans lui, un champ vide et un montage absent se confondent :
    -- une créa bâtie sur object_story_spec ne rend PAS title/body/image_url au
    -- niveau racine (« readable fields are the same as those specified when
    -- you created the object » —
    -- https://developers.facebook.com/docs/marketing-api/creative/).
    -- Pas de CHECK : le jour où Meta rend un
    -- quatrième montage, un CHECK ferait échouer l'écriture sur le fait même
    -- qu'on cherche à apprendre.
    montage        text,
    object_type    text,
    -- link_data.name / video_data.title / creative.title
    titre          text,
    -- link_data.message / video_data.message / creative.body
    texte          text,
    -- link_data.description / video_data.link_description / photo_data.caption
    description    text,
    -- L'adresse de destination — ce que la section 17 (`landing_url`, retirée)
    -- faisait saisir à la main.
    lien_url       text,
    call_to_action text,
    -- La SEULE clé stable d'une image chez Meta : AdImage.url est « a temporary
    -- URL » (https://developers.facebook.com/docs/marketing-api/reference/ad-image/).
    -- C'est elle qui évite de téléverser deux fois la même image.
    image_hash     text,
    -- L'URL de l'image dans Supabase Storage, pas celle de Meta : les URL de
    -- Meta expirent. Bucket public `ad-creatives`, créé plus bas.
    image_url      text,
    video_id       text,
    vignette_url   text,
    -- Quand la récolte a lu la créa : c'est elle qui l'écrit à chaque passage,
    -- le DEFAULT ne joue qu'à la première insertion.
    recolte_le    timestamptz NOT NULL DEFAULT now(),
    updated_at     timestamptz NOT NULL DEFAULT now(),
    -- Une clé primaire et pas un simple UNIQUE : sans elle, l'éditeur de
    -- tables de Supabase rend les lignes en lecture seule. Même forme que
    -- meta_campaign_config.
    CONSTRAINT meta_ads_creatives_uq PRIMARY KEY (user_id, ad_id)
);

DROP TRIGGER IF EXISTS trg_meta_ads_creatives_updated_at ON public.meta_ads_creatives;
CREATE TRIGGER trg_meta_ads_creatives_updated_at
    BEFORE UPDATE ON public.meta_ads_creatives
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.meta_ads_creatives ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "meta_ads_creatives_select_own" ON public.meta_ads_creatives;
DROP POLICY IF EXISTS "meta_ads_creatives_insert_own" ON public.meta_ads_creatives;
DROP POLICY IF EXISTS "meta_ads_creatives_update_own" ON public.meta_ads_creatives;
DROP POLICY IF EXISTS "meta_ads_creatives_delete_own" ON public.meta_ads_creatives;
CREATE POLICY "meta_ads_creatives_select_own" ON public.meta_ads_creatives
    FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "meta_ads_creatives_insert_own" ON public.meta_ads_creatives
    FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "meta_ads_creatives_update_own" ON public.meta_ads_creatives
    FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "meta_ads_creatives_delete_own" ON public.meta_ads_creatives
    FOR DELETE USING (auth.uid() = user_id);

-- ── Plusieurs assets sous une annonce ───────────────────────────────────────
-- Couvre les DEUX montages multi-assets :
--  · asset_feed_spec (Dynamic Creative) — plafonné à 10 images, 10 vidéos,
--    5 textes, 5 titres.
--    https://developers.facebook.com/docs/marketing-api/dynamic-creative/asset-feed-spec/
--  · object_story_spec.link_data.child_attachments — le carrousel, « a 2-5
--    element array of link objects ».
--    https://developers.facebook.com/docs/marketing-api/reference/ad-creative-link-data/
--
-- LA CLÉ EST LE RANG, PAS UN asset_id. Aucune page de référence des assets
-- (AdAssetFeedSpecImage/Video/Body/Title/Description) ne documente un champ
-- `id` : l'identifiant d'un asset n'apparaît que dans les ventilations
-- d'insights, qui sont de la mesure. Stocker un asset_id qu'on n'a pas serait
-- un chiffre fabriqué.
CREATE TABLE IF NOT EXISTS public.meta_ads_creative_assets (
    user_id      uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    ad_id        text NOT NULL,
    -- 'asset_feed' | 'child_attachment' : deux montages, deux sens du rang.
    -- Les confondre mélangerait une variante A/B et une carte de carrousel.
    provenance   text NOT NULL,
    -- 'image' | 'video' | 'body' | 'title' | 'description' | 'link_url'
    -- | 'call_to_action' | 'carousel_card'
    asset_kind   text NOT NULL,
    -- Position dans la liste rendue par Meta, à partir de 0. Le seul
    -- identifiant qu'on ait — voir plus haut.
    rang         integer NOT NULL,
    texte        text,
    image_hash   text,
    image_url    text,
    video_id     text,
    vignette_url text,
    lien_url     text,
    updated_at   timestamptz NOT NULL DEFAULT now(),
    -- ⚠ Une clé sur le rang ne retire rien : si une annonce passe de 5 textes
    -- à 3, un upsert laisse les rangs 3 et 4 en place. La récolte (ticket 05)
    -- remplace donc TOUS les assets d'une annonce à chaque passage.
    CONSTRAINT meta_ads_creative_assets_uq
        PRIMARY KEY (user_id, ad_id, provenance, asset_kind, rang)
);

DROP TRIGGER IF EXISTS trg_meta_ads_creative_assets_updated_at ON public.meta_ads_creative_assets;
CREATE TRIGGER trg_meta_ads_creative_assets_updated_at
    BEFORE UPDATE ON public.meta_ads_creative_assets
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.meta_ads_creative_assets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "meta_ads_creative_assets_select_own" ON public.meta_ads_creative_assets;
DROP POLICY IF EXISTS "meta_ads_creative_assets_insert_own" ON public.meta_ads_creative_assets;
DROP POLICY IF EXISTS "meta_ads_creative_assets_update_own" ON public.meta_ads_creative_assets;
DROP POLICY IF EXISTS "meta_ads_creative_assets_delete_own" ON public.meta_ads_creative_assets;
CREATE POLICY "meta_ads_creative_assets_select_own" ON public.meta_ads_creative_assets
    FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "meta_ads_creative_assets_insert_own" ON public.meta_ads_creative_assets
    FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "meta_ads_creative_assets_update_own" ON public.meta_ads_creative_assets
    FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "meta_ads_creative_assets_delete_own" ON public.meta_ads_creative_assets
    FOR DELETE USING (auth.uid() = user_id);

-- ── Le bucket des visuels d'annonces ────────────────────────────────────────
-- PUBLIC, comme `post-images` d'Instagram : décision de David au ticket 05
-- (2026-10-05). Ces visuels sont déjà diffusés publiquement par Meta ; le prix
-- accepté est qu'une annonce en pause ou jamais diffusée devient lisible par
-- qui connaît son URL (`<user_id>/<image_hash>`, pas devinable). Aucune
-- politique d'écriture : seule la récolte écrit, avec la clé de service, qui
-- passe outre la RLS de storage.objects.
-- DO NOTHING et pas DO UPDATE : rejouer ce fichier ne repasse jamais en public
-- un bucket qu'on aurait rendu privé à la main.
INSERT INTO storage.buckets (id, name, public)
VALUES ('ad-creatives', 'ad-creatives', true)
ON CONFLICT (id) DO NOTHING;


-- ============================================================================
-- 2) GA4  →  table ga4_insights  (1 ligne par date × source/medium)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.ga4_insights (
    id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id      uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    date         date NOT NULL,
    source       text NOT NULL DEFAULT '',
    medium       text NOT NULL DEFAULT '',
    sessions     integer NOT NULL DEFAULT 0,
    conversions  numeric(12, 2) NOT NULL DEFAULT 0,
    revenue      numeric(14, 2) NOT NULL DEFAULT 0,
    created_at   timestamptz NOT NULL DEFAULT now(),
    updated_at   timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT ga4_insights_uq UNIQUE (user_id, date, source, medium)
);

CREATE INDEX IF NOT EXISTS idx_ga4_insights_user_date
    ON public.ga4_insights (user_id, date DESC);

DROP TRIGGER IF EXISTS trg_ga4_insights_updated_at ON public.ga4_insights;
CREATE TRIGGER trg_ga4_insights_updated_at
    BEFORE UPDATE ON public.ga4_insights
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.ga4_insights ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "ga4_select_own" ON public.ga4_insights;
DROP POLICY IF EXISTS "ga4_insert_own" ON public.ga4_insights;
DROP POLICY IF EXISTS "ga4_update_own" ON public.ga4_insights;
DROP POLICY IF EXISTS "ga4_delete_own" ON public.ga4_insights;
CREATE POLICY "ga4_select_own" ON public.ga4_insights
    FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "ga4_insert_own" ON public.ga4_insights
    FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "ga4_update_own" ON public.ga4_insights
    FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "ga4_delete_own" ON public.ga4_insights
    FOR DELETE USING (auth.uid() = user_id);


-- ── GA4 v2 : campagne UTM + funnel par événement (voir ga4_events.sql) ───────
ALTER TABLE public.ga4_insights
    ADD COLUMN IF NOT EXISTS campaign text NOT NULL DEFAULT '';
ALTER TABLE public.ga4_insights DROP CONSTRAINT IF EXISTS ga4_insights_uq;
ALTER TABLE public.ga4_insights DROP CONSTRAINT IF EXISTS ga4_insights_uq2;
ALTER TABLE public.ga4_insights
    ADD CONSTRAINT ga4_insights_uq2 UNIQUE (user_id, date, source, medium, campaign);

CREATE TABLE IF NOT EXISTS public.ga4_events (
    id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id      uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    date         date NOT NULL,
    source       text NOT NULL DEFAULT '',
    medium       text NOT NULL DEFAULT '',
    campaign     text NOT NULL DEFAULT '',
    event_name   text NOT NULL,
    event_count  integer NOT NULL DEFAULT 0,
    event_value  numeric(14, 2) NOT NULL DEFAULT 0,
    created_at   timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT ga4_events_uq UNIQUE (user_id, date, source, medium, campaign, event_name)
);
CREATE INDEX IF NOT EXISTS idx_ga4_events_user_date
    ON public.ga4_events (user_id, date DESC);
ALTER TABLE public.ga4_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "ga4ev_select_own" ON public.ga4_events;
DROP POLICY IF EXISTS "ga4ev_insert_own" ON public.ga4_events;
DROP POLICY IF EXISTS "ga4ev_update_own" ON public.ga4_events;
DROP POLICY IF EXISTS "ga4ev_delete_own" ON public.ga4_events;
CREATE POLICY "ga4ev_select_own" ON public.ga4_events
    FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "ga4ev_insert_own" ON public.ga4_events
    FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "ga4ev_update_own" ON public.ga4_events
    FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "ga4ev_delete_own" ON public.ga4_events
    FOR DELETE USING (auth.uid() = user_id);


-- ============================================================================
-- 3) L'OBJECTIF DU COMPTE + le jour de récolte par défaut
-- ============================================================================

ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS objectif text DEFAULT NULL;

-- fetch_schedule : jour par défaut (lundi) + backfill des NULL, sinon le profil
-- n'est jamais fetché par le cron.
ALTER TABLE public.profiles
    ALTER COLUMN fetch_schedule SET DEFAULT 'Monday';
UPDATE public.profiles
    SET fetch_schedule = 'Monday'
    WHERE fetch_schedule IS NULL;


-- ============================================================================
-- 3bis) GOOGLE ADS — détail par annonce × jour (drill-down Campagne → Groupe
--       d'annonces → Annonce, mirror Meta). Voir google_ads_ad_insights.sql.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.google_ads_ad_insights (
    id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id        uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    date_start     date NOT NULL,
    campaign_id    text NOT NULL,
    campaign_name  text NOT NULL DEFAULT '',
    ad_group_id    text NOT NULL,
    ad_group_name  text NOT NULL DEFAULT '',
    ad_id          text NOT NULL,
    ad_name        text NOT NULL DEFAULT '',
    impressions    integer NOT NULL DEFAULT 0,
    clicks         integer NOT NULL DEFAULT 0,
    cost_micros    bigint  NOT NULL DEFAULT 0,
    conversions    numeric(12, 2) NOT NULL DEFAULT 0,
    created_at     timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT google_ads_ad_insights_uq UNIQUE (user_id, date_start, ad_id)
);

CREATE INDEX IF NOT EXISTS idx_gads_ad_insights_user_date
    ON public.google_ads_ad_insights (user_id, date_start DESC);

ALTER TABLE public.google_ads_ad_insights ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "gads_ad_select_own" ON public.google_ads_ad_insights;
DROP POLICY IF EXISTS "gads_ad_insert_own" ON public.google_ads_ad_insights;
DROP POLICY IF EXISTS "gads_ad_update_own" ON public.google_ads_ad_insights;
DROP POLICY IF EXISTS "gads_ad_delete_own" ON public.google_ads_ad_insights;
CREATE POLICY "gads_ad_select_own" ON public.google_ads_ad_insights
    FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "gads_ad_insert_own" ON public.google_ads_ad_insights
    FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "gads_ad_update_own" ON public.google_ads_ad_insights
    FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "gads_ad_delete_own" ON public.google_ads_ad_insights
    FOR DELETE USING (auth.uid() = user_id);


-- ============================================================================
-- 3quater) GOOGLE ADS — les actions de conversion, et les conversions par
--       action × campagne × jour (`.scratch/google-ads/spec.md` § « Les
--       conversions et leur valeur » ; ticket 03 de la construction Google Ads).
--
--       Elles servent une seule règle de la page : la valeur de conversion et
--       le ROAS s'affichent « — » quand TOUTES les actions qui ont converti sur
--       la période et la campagne choisies sont « sans valeur » — valeur
--       imposée (`always_use_default_value`) à 0 ou à 1 (carte, issue 13 :
--       chez A, 8 actions principales sur 13 à 1 imposé, leur « valeur » est
--       le nombre de conversions déguisé en francs).
--
--       `google_ads_conversion_actions` : les réglages ACTUELS, une ligne par
--       action, réécrits à chaque passage. Réglages nullables : NULL = non
--       rendu par Google, jamais deviné.
--       `google_ads_conversions_by_action` : `metrics.conversions` et
--       `conversions_value` segmentés par `segments.conversion_action`. Une
--       requête à part : l'API refuse impressions et coût avec ce segment
--       (carte, issue 18). `numeric` sans échelle : la somme par action doit
--       redonner `metrics.conversions` (issue 19), un arrondi par ligne l'en
--       écarterait.
--
--       Ici, AVANT la section 15, parce que la boucle 15.1 pose les politiques
--       `partage_*` sur les tables qui existent déjà : un invité voit la
--       même page Google que le propriétaire. Ajout seul.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.google_ads_conversion_actions (
    user_id                  uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    conversion_action_id     text NOT NULL,
    name                     text NOT NULL DEFAULT '',
    category                 text,
    status                   text,
    always_use_default_value boolean,
    default_value            numeric,
    currency_code            text,
    created_at               timestamptz NOT NULL DEFAULT now(),
    updated_at               timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, conversion_action_id)
);

DROP TRIGGER IF EXISTS trg_google_ads_conversion_actions_updated_at ON public.google_ads_conversion_actions;
CREATE TRIGGER trg_google_ads_conversion_actions_updated_at
    BEFORE UPDATE ON public.google_ads_conversion_actions
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.google_ads_conversion_actions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "gads_conv_actions_select_own" ON public.google_ads_conversion_actions;
DROP POLICY IF EXISTS "gads_conv_actions_insert_own" ON public.google_ads_conversion_actions;
DROP POLICY IF EXISTS "gads_conv_actions_update_own" ON public.google_ads_conversion_actions;
DROP POLICY IF EXISTS "gads_conv_actions_delete_own" ON public.google_ads_conversion_actions;
CREATE POLICY "gads_conv_actions_select_own" ON public.google_ads_conversion_actions
    FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "gads_conv_actions_insert_own" ON public.google_ads_conversion_actions
    FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "gads_conv_actions_update_own" ON public.google_ads_conversion_actions
    FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "gads_conv_actions_delete_own" ON public.google_ads_conversion_actions
    FOR DELETE USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS public.google_ads_conversions_by_action (
    id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id              uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    date_start           date NOT NULL,
    campaign_id          text NOT NULL,
    conversion_action_id text NOT NULL,
    conversions          numeric,
    conversions_value    numeric,
    created_at           timestamptz NOT NULL DEFAULT now(),
    updated_at           timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT google_ads_conversions_by_action_uq
        UNIQUE (user_id, date_start, campaign_id, conversion_action_id)
);

CREATE INDEX IF NOT EXISTS idx_gads_conv_by_action_user_date
    ON public.google_ads_conversions_by_action (user_id, date_start DESC);

DROP TRIGGER IF EXISTS trg_google_ads_conversions_by_action_updated_at ON public.google_ads_conversions_by_action;
CREATE TRIGGER trg_google_ads_conversions_by_action_updated_at
    BEFORE UPDATE ON public.google_ads_conversions_by_action
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.google_ads_conversions_by_action ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "gads_conv_by_action_select_own" ON public.google_ads_conversions_by_action;
DROP POLICY IF EXISTS "gads_conv_by_action_insert_own" ON public.google_ads_conversions_by_action;
DROP POLICY IF EXISTS "gads_conv_by_action_update_own" ON public.google_ads_conversions_by_action;
DROP POLICY IF EXISTS "gads_conv_by_action_delete_own" ON public.google_ads_conversions_by_action;
CREATE POLICY "gads_conv_by_action_select_own" ON public.google_ads_conversions_by_action
    FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "gads_conv_by_action_insert_own" ON public.google_ads_conversions_by_action
    FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "gads_conv_by_action_update_own" ON public.google_ads_conversions_by_action
    FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "gads_conv_by_action_delete_own" ON public.google_ads_conversions_by_action
    FOR DELETE USING (auth.uid() = user_id);


-- ============================================================================
-- 3quinquies) GOOGLE ADS — les Groupes d'éléments PMax × jour
--       (`.scratch/google-ads/spec.md` § « Les colonnes et tables nouvelles » ;
--       ticket 05 de la construction Google Ads).
--
--       Google ne rend AUCUNE ligne PMax dans `ad_group_ad`, et ne lève aucune
--       erreur (carte, issues 01 et 10) : sans cette table, une campagne
--       Performance Max n'a pas de détail au Tableau. ≈ 600 lignes sur 90 jours
--       chez le compte A (issue 10).
--
--       Le groupe se rattache à sa campagne par `campaign_id` (l'ID Google).
--       Mesures nullables, sans DEFAULT : NULL = non rendu par Google, jamais
--       un zéro par défaut. Un jour que Google omet n'a pas de ligne.
--       `numeric` sans échelle pour conversions et valeur : les conversions
--       data-driven sont fractionnaires, un arrondi par ligne fausserait la somme.
--
--       Ici, AVANT la section 15, pour la boucle 15.1 (politiques `partage_*`) :
--       un invité voit la même page Google que le propriétaire. Ajout seul.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.google_ads_asset_group_insights (
    id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id           uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    date_start        date NOT NULL,
    campaign_id       text NOT NULL,
    asset_group_id    text NOT NULL,
    asset_group_name  text NOT NULL DEFAULT '',
    impressions       bigint,
    clicks            bigint,
    cost_micros       bigint,
    conversions       numeric,
    conversions_value numeric,
    created_at        timestamptz NOT NULL DEFAULT now(),
    updated_at        timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT google_ads_asset_group_insights_uq
        UNIQUE (user_id, date_start, asset_group_id)
);

CREATE INDEX IF NOT EXISTS idx_gads_asset_group_user_date
    ON public.google_ads_asset_group_insights (user_id, date_start DESC);

DROP TRIGGER IF EXISTS trg_google_ads_asset_group_insights_updated_at ON public.google_ads_asset_group_insights;
CREATE TRIGGER trg_google_ads_asset_group_insights_updated_at
    BEFORE UPDATE ON public.google_ads_asset_group_insights
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.google_ads_asset_group_insights ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "gads_asset_group_select_own" ON public.google_ads_asset_group_insights;
DROP POLICY IF EXISTS "gads_asset_group_insert_own" ON public.google_ads_asset_group_insights;
DROP POLICY IF EXISTS "gads_asset_group_update_own" ON public.google_ads_asset_group_insights;
DROP POLICY IF EXISTS "gads_asset_group_delete_own" ON public.google_ads_asset_group_insights;
CREATE POLICY "gads_asset_group_select_own" ON public.google_ads_asset_group_insights
    FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "gads_asset_group_insert_own" ON public.google_ads_asset_group_insights
    FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "gads_asset_group_update_own" ON public.google_ads_asset_group_insights
    FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "gads_asset_group_delete_own" ON public.google_ads_asset_group_insights
    FOR DELETE USING (auth.uid() = user_id);


-- ============================================================================
-- 3sexies) GOOGLE ADS — les termes de recherche × jour
--       (`.scratch/google-ads/spec.md` § « Les colonnes et tables nouvelles » ;
--       ticket 09 de la construction Google Ads).
--
--       Ce que les gens ont tapé avant de voir une annonce Search, lu dans
--       `search_term_view` avec le mot-clé déclencheur (texte, type de
--       correspondance, critère) et le type d'appariement du terme (carte,
--       issues 17 et 19). ≈ 10 000 lignes sur 90 jours chez le compte A.
--
--       Une ligne par jour × groupe d'annonces × terme × mot-clé × appariement :
--       un même terme apparié par deux mots-clés fait deux lignes. Les clés
--       texte sont NOT NULL DEFAULT '' : un terme sans mot-clé déclencheur
--       s'écrit '' — un NULL dans une contrainte UNIQUE ne serait égal à rien,
--       et l'upsert doublerait la ligne à chaque passage.
--       Le terme est recopié tel que Google le rend (minuscules, accents
--       conservés), sans normalisation.
--       Mesures nullables, sans DEFAULT : NULL = non rendu par Google, jamais
--       un zéro par défaut. Un jour que Google omet n'a pas de ligne.
--       `numeric` sans échelle pour les conversions (fractionnaires).
--
--       Ici, AVANT la section 15, pour la boucle 15.1 (politiques `partage_*`) :
--       un invité voit la même page Google que le propriétaire. Ajout seul.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.google_ads_search_terms (
    id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id                uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    date_start             date NOT NULL,
    campaign_id            text NOT NULL,
    ad_group_id            text NOT NULL,
    ad_group_name          text NOT NULL DEFAULT '',
    search_term            text NOT NULL,
    keyword_criterion_id   text NOT NULL DEFAULT '',
    keyword_text           text NOT NULL DEFAULT '',
    keyword_match_type     text NOT NULL DEFAULT '',
    search_term_match_type text NOT NULL DEFAULT '',
    impressions            bigint,
    clicks                 bigint,
    cost_micros            bigint,
    conversions            numeric,
    created_at             timestamptz NOT NULL DEFAULT now(),
    updated_at             timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT google_ads_search_terms_uq
        UNIQUE (user_id, date_start, ad_group_id, search_term, keyword_criterion_id, search_term_match_type)
);

CREATE INDEX IF NOT EXISTS idx_gads_search_terms_user_date
    ON public.google_ads_search_terms (user_id, date_start DESC);

DROP TRIGGER IF EXISTS trg_google_ads_search_terms_updated_at ON public.google_ads_search_terms;
CREATE TRIGGER trg_google_ads_search_terms_updated_at
    BEFORE UPDATE ON public.google_ads_search_terms
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.google_ads_search_terms ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "gads_search_terms_select_own" ON public.google_ads_search_terms;
DROP POLICY IF EXISTS "gads_search_terms_insert_own" ON public.google_ads_search_terms;
DROP POLICY IF EXISTS "gads_search_terms_update_own" ON public.google_ads_search_terms;
DROP POLICY IF EXISTS "gads_search_terms_delete_own" ON public.google_ads_search_terms;
CREATE POLICY "gads_search_terms_select_own" ON public.google_ads_search_terms
    FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "gads_search_terms_insert_own" ON public.google_ads_search_terms
    FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "gads_search_terms_update_own" ON public.google_ads_search_terms
    FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "gads_search_terms_delete_own" ON public.google_ads_search_terms
    FOR DELETE USING (auth.uid() = user_id);


-- ============================================================================
-- 3septies) GOOGLE ADS — les Clusters de Google (fenêtre de 90 jours)
--       (`.scratch/google-ads/spec.md` § « Les colonnes et tables nouvelles » ;
--       ticket 10 de la construction Google Ads).
--
--       Les groupes que Google forme avec les termes de recherche, lus dans
--       `campaign_search_term_insight` (une campagne par requête) et
--       `customer_search_term_insight` (le compte, qui mêle Search et PMax) :
--       mode « Clusters Google » du module Groupes de termes.
--
--       Une ligne par niveau × cluster. `campaign_id = ''` = le niveau compte
--       (NOT NULL DEFAULT '' : un NULL dans la contrainte UNIQUE ne serait égal
--       à rien, et l'upsert doublerait la ligne à chaque passage).
--       PAS DE SÉRIE PAR JOUR : Google l'exige un cluster à la fois (≈ 960
--       requêtes par jour chez A, carte issue 19). La récolte lit la fenêtre
--       agrégée des 90 derniers jours pleins et la réécrit à chaque passage ;
--       `window_start`/`window_end` disent laquelle. Un cluster absent du
--       dernier passage garde sa ligne et son ancienne fenêtre : la page ne lit
--       que la fenêtre la plus récente de chaque niveau — rien n'est effacé.
--       PAS DE COÛT : Google le refuse (PROHIBITED_METRIC_IN_SELECT_OR_WHERE_CLAUSE).
--       `category_label = ''` = le fourre-tout de Google, gardé.
--       `terms` : les termes que Google liste pour le cluster, [{term,
--       impressions, clicks, conversions}] — jamais le tout (termes masqués).
--       Mesures nullables, sans DEFAULT : NULL = non rendu par Google.
--
--       Ici, AVANT la section 15, pour la boucle 15.1 (politiques `partage_*`) :
--       un invité voit la même page Google que le propriétaire. Ajout seul.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.google_ads_search_term_clusters (
    id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id        uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    campaign_id    text NOT NULL DEFAULT '',
    cluster_id     text NOT NULL,
    category_label text NOT NULL DEFAULT '',
    impressions    bigint,
    clicks         bigint,
    conversions    numeric,
    terms          jsonb NOT NULL DEFAULT '[]'::jsonb,
    window_start   date NOT NULL,
    window_end     date NOT NULL,
    created_at     timestamptz NOT NULL DEFAULT now(),
    updated_at     timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT google_ads_search_term_clusters_uq
        UNIQUE (user_id, campaign_id, cluster_id)
);

CREATE INDEX IF NOT EXISTS idx_gads_search_term_clusters_user_window
    ON public.google_ads_search_term_clusters (user_id, window_end DESC);

DROP TRIGGER IF EXISTS trg_google_ads_search_term_clusters_updated_at ON public.google_ads_search_term_clusters;
CREATE TRIGGER trg_google_ads_search_term_clusters_updated_at
    BEFORE UPDATE ON public.google_ads_search_term_clusters
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.google_ads_search_term_clusters ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "gads_search_term_clusters_select_own" ON public.google_ads_search_term_clusters;
DROP POLICY IF EXISTS "gads_search_term_clusters_insert_own" ON public.google_ads_search_term_clusters;
DROP POLICY IF EXISTS "gads_search_term_clusters_update_own" ON public.google_ads_search_term_clusters;
DROP POLICY IF EXISTS "gads_search_term_clusters_delete_own" ON public.google_ads_search_term_clusters;
CREATE POLICY "gads_search_term_clusters_select_own" ON public.google_ads_search_term_clusters
    FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "gads_search_term_clusters_insert_own" ON public.google_ads_search_term_clusters
    FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "gads_search_term_clusters_update_own" ON public.google_ads_search_term_clusters
    FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "gads_search_term_clusters_delete_own" ON public.google_ads_search_term_clusters
    FOR DELETE USING (auth.uid() = user_id);


-- ============================================================================
-- 32) GOOGLE ADS — les positions de la carte des clusters
--       (ticket 16 de la construction Google Ads).
--
--       Calculées à chaque passage, juste après la récolte des clusters
--       (section 3septies), par `processed_data/term_positions.py` : TF-IDF
--       sur les n-grammes de 3 à 4 lettres des termes, puis t-SNE en 2D,
--       graine fixe. Aucun modèle de langage. Ce n'est pas une mesure : c'est
--       une mise en page, qui rapproche les termes qui s'écrivent pareil.
--
--       Une ligne par campagne × cluster × terme listé par Google. `term` est
--       le texte tel que Google le liste dans `terms` du cluster ; un même
--       terme rangé dans deux clusters a la même position sur les deux lignes.
--       `x`, `y` dans [0, 1]. Un cluster sans terme détaillé n'a pas de ligne
--       (l'écran le dit « hors carte ») ; une campagne de moins de 5 termes
--       non plus (pas de carte, le journal du passage dit pourquoi). Le niveau
--       compte (`campaign_id = ''` des clusters) n'a pas de carte.
--       `window_end` = celle des clusters qui ont servi au calcul ; upsert
--       sans effacement, comme les clusters : une ligne qui n'a pas été
--       recalculée garde son ancienne `window_end`, et l'écran ne lit que les
--       positions dont la `window_end` est celle des clusters qu'il affiche.
--       `computed_at` = l'instant du calcul, le même pour tout un passage.
--
--       Ici, AVANT la section 15, pour la boucle 15.1 (politiques `partage_*`) :
--       un invité voit la même page Google que le propriétaire. Ajout seul.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.google_ads_term_positions (
    id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id      uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    campaign_id  text NOT NULL,
    cluster_id   text NOT NULL,
    term         text NOT NULL,
    x            double precision NOT NULL CHECK (x >= 0 AND x <= 1),
    y            double precision NOT NULL CHECK (y >= 0 AND y <= 1),
    window_end   date NOT NULL,
    computed_at  timestamptz NOT NULL,
    created_at   timestamptz NOT NULL DEFAULT now(),
    updated_at   timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT google_ads_term_positions_uq
        UNIQUE (user_id, campaign_id, cluster_id, term)
);

CREATE INDEX IF NOT EXISTS idx_gads_term_positions_user_campaign_window
    ON public.google_ads_term_positions (user_id, campaign_id, window_end DESC);

DROP TRIGGER IF EXISTS trg_google_ads_term_positions_updated_at ON public.google_ads_term_positions;
CREATE TRIGGER trg_google_ads_term_positions_updated_at
    BEFORE UPDATE ON public.google_ads_term_positions
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.google_ads_term_positions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "gads_term_positions_select_own" ON public.google_ads_term_positions;
DROP POLICY IF EXISTS "gads_term_positions_insert_own" ON public.google_ads_term_positions;
DROP POLICY IF EXISTS "gads_term_positions_update_own" ON public.google_ads_term_positions;
DROP POLICY IF EXISTS "gads_term_positions_delete_own" ON public.google_ads_term_positions;
CREATE POLICY "gads_term_positions_select_own" ON public.google_ads_term_positions
    FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "gads_term_positions_insert_own" ON public.google_ads_term_positions
    FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "gads_term_positions_update_own" ON public.google_ads_term_positions
    FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "gads_term_positions_delete_own" ON public.google_ads_term_positions
    FOR DELETE USING (auth.uid() = user_id);


-- ============================================================================
-- 3octies) GOOGLE ADS — le contenu des annonces (« Lire » dans la Comparaison)
--       (`.scratch/google-ads/spec.md` § « Les colonnes et tables nouvelles »
--       et § « Panneau latéral » ; ticket 08 de la construction Google Ads ;
--       décision : ticket 12 de la carte).
--
--       Une ligne par annonce : ce qu'elle contient tel que Google l'a reçu.
--       AUCUN CHIFFRE ICI : Pulse ne récolte aucune mesure par titre, par
--       description ni par image (hors périmètre, spec), et le panneau le dit.
--
--       `ad_type` : `ad_group_ad.ad.type` brut (RESPONSIVE_SEARCH_AD…).
--       `montage` : 'search' | 'display' | 'video' | 'video_responsive', ou
--       NULL = un montage que la récolte ne sait pas lire — la ligne existe
--       quand même, pour que le panneau le dise. Pas de CHECK : un CHECK ferait
--       échouer l'écriture sur le fait même qu'on cherche à apprendre (même
--       choix que `meta_ads_creatives.montage`).
--       `final_urls` : `ad.final_urls`, « the list of possible final URLs after
--       all cross-domain redirects for the ad » (…/reference/rpc/v26/Ad) ;
--       vide = l'annonce n'en porte pas, et aucun lien ne s'affiche.
--       `elements` : [{champ, rang, texte, epingle, asset, image_url, largeur,
--       hauteur, youtube_video_id, youtube_titre}], rang à partir de 1 dans
--       l'ordre rendu par Google. UNE COLONNE et pas une table d'éléments :
--       l'upsert remplace la liste entière, si bien qu'une annonce passée de 15
--       titres à 10 ne garde aucun rang périmé — sans DELETE.
--       `image_url` est l'URL que Google rend (`ImageDimension.url`), PAS une
--       copie dans Storage : bucket public ou privé, décision attendue de David.
--       `recolte_le` : quand la récolte l'a lue — le contenu est celui de ce
--       jour-là, et c'est aussi son point de reprise.
--
--       Ici, AVANT la section 15, pour la boucle 15.1 (politiques `partage_*`) :
--       un invité lit les mêmes annonces que le propriétaire. Ajout seul.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.google_ads_ad_contents (
    user_id             uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    ad_id               text NOT NULL,
    ad_type             text,
    montage             text,
    final_urls          jsonb NOT NULL DEFAULT '[]'::jsonb,
    path1               text,
    path2               text,
    business_name       text,
    call_to_action_text text,
    elements            jsonb NOT NULL DEFAULT '[]'::jsonb,
    recolte_le          timestamptz NOT NULL DEFAULT now(),
    updated_at          timestamptz NOT NULL DEFAULT now(),
    -- Une clé primaire et pas un simple UNIQUE : sans elle, l'éditeur de
    -- tables de Supabase rend les lignes en lecture seule (même forme que
    -- meta_ads_creatives).
    CONSTRAINT google_ads_ad_contents_pk PRIMARY KEY (user_id, ad_id)
);

-- Le point de reprise (`fetch_google_ad_contents_latest_date`) lit la plus
-- récente `recolte_le` d'un compte.
CREATE INDEX IF NOT EXISTS idx_gads_ad_contents_user_recolte
    ON public.google_ads_ad_contents (user_id, recolte_le DESC);

DROP TRIGGER IF EXISTS trg_google_ads_ad_contents_updated_at ON public.google_ads_ad_contents;
CREATE TRIGGER trg_google_ads_ad_contents_updated_at
    BEFORE UPDATE ON public.google_ads_ad_contents
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.google_ads_ad_contents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "gads_ad_contents_select_own" ON public.google_ads_ad_contents;
DROP POLICY IF EXISTS "gads_ad_contents_insert_own" ON public.google_ads_ad_contents;
DROP POLICY IF EXISTS "gads_ad_contents_update_own" ON public.google_ads_ad_contents;
DROP POLICY IF EXISTS "gads_ad_contents_delete_own" ON public.google_ads_ad_contents;
CREATE POLICY "gads_ad_contents_select_own" ON public.google_ads_ad_contents
    FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "gads_ad_contents_insert_own" ON public.google_ads_ad_contents
    FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "gads_ad_contents_update_own" ON public.google_ads_ad_contents
    FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "gads_ad_contents_delete_own" ON public.google_ads_ad_contents
    FOR DELETE USING (auth.uid() = user_id);


-- ============================================================================
-- 3nonies) LES VUES ENREGISTRÉES — les filtres d'une page, gardés sous un nom
--       (David : « une fois qu'on a fait nos filtres, on peut les garder pour
--       que ce soit tout le temps la même chose »).
--
--       `user_id` : le COMPTE regardé, pas la personne qui enregistre — une
--       vue appartient au dashboard, comme ses chiffres, et toute l'équipe la
--       voit. `page` : 'google' aujourd'hui ; la colonne existe pour que Meta
--       s'y range sans nouvelle table (BACKLOG). Pas de CHECK sur sa liste :
--       ouvrir Meta ne doit pas exiger un ALTER.
--       `params` : les paramètres d'URL de la page, sans le panneau ouvert
--       (`saas/web/lib/google/vues.ts`, `paramsDeLaVue`). Un objet JSON, que le
--       CHECK garantit — la page le lit clé par clé.
--       `nom` : 60 caractères au plus, le plafond de `NOM_MAX` côté page ; un
--       seul nom par page et par compte, sans quoi deux puces identiques ne se
--       distinguent plus.
--       `par_defaut` : au plus UNE par compte et par page (index unique
--       partiel) — c'est celle qu'ouvre `/google` sans paramètre.
--
--       Ici, AVANT la section 15, pour la boucle 15.1 (politiques `partage_*`) :
--       un invité LIT les vues (`a_acces`), seul un « Peut agir » en crée, en
--       renomme ou en supprime (`peut_editer`). Ajout seul, rejouable.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.vues_enregistrees (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    page        text NOT NULL,
    nom         text NOT NULL,
    params      jsonb NOT NULL DEFAULT '{}'::jsonb,
    par_defaut  boolean NOT NULL DEFAULT false,
    created_at  timestamptz NOT NULL DEFAULT now(),
    updated_at  timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT vues_enregistrees_nom_ck CHECK (btrim(nom) <> '' AND char_length(nom) <= 60),
    CONSTRAINT vues_enregistrees_params_ck CHECK (jsonb_typeof(params) = 'object'),
    CONSTRAINT vues_enregistrees_nom_uq UNIQUE (user_id, page, nom)
);

CREATE UNIQUE INDEX IF NOT EXISTS vues_enregistrees_un_defaut
    ON public.vues_enregistrees (user_id, page) WHERE par_defaut;

DROP TRIGGER IF EXISTS trg_vues_enregistrees_updated_at ON public.vues_enregistrees;
CREATE TRIGGER trg_vues_enregistrees_updated_at
    BEFORE UPDATE ON public.vues_enregistrees
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.vues_enregistrees ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "vues_select_own" ON public.vues_enregistrees;
DROP POLICY IF EXISTS "vues_insert_own" ON public.vues_enregistrees;
DROP POLICY IF EXISTS "vues_update_own" ON public.vues_enregistrees;
DROP POLICY IF EXISTS "vues_delete_own" ON public.vues_enregistrees;
CREATE POLICY "vues_select_own" ON public.vues_enregistrees
    FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "vues_insert_own" ON public.vues_enregistrees
    FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "vues_update_own" ON public.vues_enregistrees
    FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "vues_delete_own" ON public.vues_enregistrees
    FOR DELETE USING (auth.uid() = user_id);


-- ============================================================================
-- 30) GOOGLE ADS — les mots-clés × jour, chiffres du rapport Google
--       (ticket 14 de la construction Google Ads).
--
--       Lu dans `keyword_view` (`fetchers/mots_cles.py`). La somme des termes
--       de recherche (section 3sexies) ne remplace pas cette table : Google
--       n'y détaille pas les termes à faible volume. Mesuré sans le jour en
--       cours : sur une campagne Search à faible volume, les termes détaillés
--       ne font que 51 % de ses clics.
--
--       Une ligne par mot-clé × jour. `criterion_id` est le même identifiant
--       que `google_ads_search_terms.keyword_criterion_id`, unique dans son
--       groupe d'annonces (d'où `ad_group_id` dans la clé). `keyword_text` et
--       `keyword_match_type` sont NOT NULL DEFAULT '' : la récolte n'y écrit
--       jamais NULL, une valeur que Google omet s'écrit ''.
--       Mesures nullables, sans DEFAULT : NULL = non rendu par Google, jamais
--       un zéro par défaut. Un jour que Google omet n'a pas de ligne.
--       `numeric` sans échelle pour les conversions (fractionnaires).
--
--       Ici, AVANT la section 15, pour la boucle 15.1 (politiques `partage_*`) :
--       un invité voit la même page Google que le propriétaire. Ajout seul.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.google_ads_keywords (
    id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id            uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    date_start         date NOT NULL,
    campaign_id        text NOT NULL,
    ad_group_id        text NOT NULL,
    criterion_id       text NOT NULL,
    keyword_text       text NOT NULL DEFAULT '',
    keyword_match_type text NOT NULL DEFAULT '',
    impressions        bigint,
    clicks             bigint,
    cost_micros        bigint,
    conversions        numeric,
    created_at         timestamptz NOT NULL DEFAULT now(),
    updated_at         timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT google_ads_keywords_uq
        UNIQUE (user_id, campaign_id, ad_group_id, criterion_id, date_start)
);

CREATE INDEX IF NOT EXISTS idx_gads_keywords_user_date
    ON public.google_ads_keywords (user_id, date_start DESC);

DROP TRIGGER IF EXISTS trg_google_ads_keywords_updated_at ON public.google_ads_keywords;
CREATE TRIGGER trg_google_ads_keywords_updated_at
    BEFORE UPDATE ON public.google_ads_keywords
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.google_ads_keywords ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "gads_keywords_select_own" ON public.google_ads_keywords;
DROP POLICY IF EXISTS "gads_keywords_insert_own" ON public.google_ads_keywords;
DROP POLICY IF EXISTS "gads_keywords_update_own" ON public.google_ads_keywords;
DROP POLICY IF EXISTS "gads_keywords_delete_own" ON public.google_ads_keywords;
CREATE POLICY "gads_keywords_select_own" ON public.google_ads_keywords
    FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "gads_keywords_insert_own" ON public.google_ads_keywords
    FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "gads_keywords_update_own" ON public.google_ads_keywords
    FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "gads_keywords_delete_own" ON public.google_ads_keywords
    FOR DELETE USING (auth.uid() = user_id);


-- ============================================================================
-- 3ter) BUDGETS PAR MOIS — voir channel_budgets.sql (source de vérité).
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.channel_budgets (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    channel     text NOT NULL,
    month       date NOT NULL,
    amount      numeric(12, 2) NOT NULL DEFAULT 0,
    created_at  timestamptz NOT NULL DEFAULT now(),
    updated_at  timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT channel_budgets_uq UNIQUE (user_id, channel, month)
);
CREATE INDEX IF NOT EXISTS idx_channel_budgets_user
    ON public.channel_budgets (user_id, month DESC);
DROP TRIGGER IF EXISTS trg_channel_budgets_updated_at ON public.channel_budgets;
CREATE TRIGGER trg_channel_budgets_updated_at
    BEFORE UPDATE ON public.channel_budgets
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
ALTER TABLE public.channel_budgets ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "chbud_select_own" ON public.channel_budgets;
DROP POLICY IF EXISTS "chbud_insert_own" ON public.channel_budgets;
DROP POLICY IF EXISTS "chbud_update_own" ON public.channel_budgets;
DROP POLICY IF EXISTS "chbud_delete_own" ON public.channel_budgets;
CREATE POLICY "chbud_select_own" ON public.channel_budgets
    FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "chbud_insert_own" ON public.channel_budgets
    FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "chbud_update_own" ON public.channel_budgets
    FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "chbud_delete_own" ON public.channel_budgets
    FOR DELETE USING (auth.uid() = user_id);

INSERT INTO public.channel_budgets (user_id, channel, month, amount)
SELECT id, 'meta', date_trunc('month', now())::date, meta_budget_global
FROM public.profiles WHERE coalesce(meta_budget_global, 0) > 0
ON CONFLICT (user_id, channel, month) DO NOTHING;
INSERT INTO public.channel_budgets (user_id, channel, month, amount)
SELECT id, 'google', date_trunc('month', now())::date, google_budget_global
FROM public.profiles WHERE coalesce(google_budget_global, 0) > 0
ON CONFLICT (user_id, channel, month) DO NOTHING;


-- ============================================================================
-- 4) TOKENS UNIFIÉS  →  tout dans connected_accounts (provider='google')
--    On déplace google_refresh_token / google_customer_id / ga4_property_id
--    de profiles vers connected_accounts, puis on supprime les colonnes profiles.
-- ============================================================================

-- On garantit la présence des colonnes SOURCE sur profiles (no-op si déjà là)
-- pour que la copie ci-dessous ne casse jamais, même si les migrations GA4/Google
-- n'avaient pas été passées.
ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS google_refresh_token text,
    ADD COLUMN IF NOT EXISTS google_customer_id   text,
    ADD COLUMN IF NOT EXISTS ga4_property_id       text;

-- Nouvelles colonnes sur connected_accounts (le seul endroit pour les tokens).
ALTER TABLE public.connected_accounts
    ADD COLUMN IF NOT EXISTS provider             text NOT NULL DEFAULT 'meta',
    ADD COLUMN IF NOT EXISTS google_refresh_token text,
    ADD COLUMN IF NOT EXISTS google_customer_id   text,
    ADD COLUMN IF NOT EXISTS ga4_property_id       text;

-- Une ligne provider='meta' n'a pas de token Google, et une ligne
-- provider='google' n'a pas de meta_token / instagram_business_id : on relâche
-- les NOT NULL éventuels pour que la ligne google soit insérable.
ALTER TABLE public.connected_accounts ALTER COLUMN meta_token            DROP NOT NULL;
ALTER TABLE public.connected_accounts ALTER COLUMN instagram_business_id DROP NOT NULL;

-- Une seule ligne google par utilisateur.
CREATE UNIQUE INDEX IF NOT EXISTS connected_accounts_google_uniq
    ON public.connected_accounts (user_id) WHERE provider = 'google';

-- Copie de l'existant profiles.* -> ligne provider='google'.
INSERT INTO public.connected_accounts
    (user_id, provider, account_name, google_refresh_token, google_customer_id, ga4_property_id)
SELECT id, 'google', 'Google', google_refresh_token, google_customer_id, ga4_property_id
FROM public.profiles
WHERE google_refresh_token IS NOT NULL
ON CONFLICT (user_id) WHERE provider = 'google'
DO UPDATE SET
    google_refresh_token = EXCLUDED.google_refresh_token,
    google_customer_id   = EXCLUDED.google_customer_id,
    ga4_property_id      = EXCLUDED.ga4_property_id;

-- ⚠ LA SEULE INSTRUCTION DESTRUCTIVE DU FICHIER, ET ELLE EST D'ORIGINE.
-- Elle retire de `profiles` les trois colonnes que l'INSERT ci-dessus vient de
-- recopier dans `connected_accounts`. Elle a déjà tourné sur la base de
-- production : les colonnes n'y sont plus, et `IF EXISTS` la rend muette au
-- deuxième passage. Elle est laissée en place parce que la retirer ferait
-- réapparaître les jetons Google sur `profiles` — une table qui, elle, EST
-- partagée avec les membres invités (section 15). Le nettoyage est donc aussi
-- une mesure de cloisonnement, pas seulement du rangement.
ALTER TABLE public.profiles
    DROP COLUMN IF EXISTS google_refresh_token,
    DROP COLUMN IF EXISTS google_customer_id,
    DROP COLUMN IF EXISTS ga4_property_id;

-- ============================================================================
-- 4bis) UNE CONNEXION « À RECONNECTER » — le jeton est mort, la récolte s'arrête.
--
-- Meta et Google exigent un clic humain pour refaire une autorisation : le
-- worker ne peut que CONSTATER qu'un jeton est mort (`saas/data/fetch_data/sources/meta/auth/
-- jeton.py`, `saas/data/fetch_data/sources/google/auth/token.py`) et le DEMANDER. Ces deux
-- colonnes portent la demande jusqu'à la page Comptes, et la plateforme n'est
-- plus récoltée tant qu'elles sont remplies (`.scratch/recolte/tickets/03`).
--
--   a_reconnecter_depuis — le PREMIER passage qui a trouvé le jeton mort. Le
--                          worker ne l'écrase pas (coalesce) : c'est elle qui
--                          mesure la panne, et au-delà de 30 jours les
--                          changements Google d'avant sont perdus (change_event).
--   a_reconnecter_raison — ce que la plateforme a dit, montré au client.
--
-- Remises à NULL par la reconnexion (`saas/web/app/comptes/actions.ts`,
-- `saas/web/app/api/oauth/google/callback/route.ts`).
--
-- CLOISONNEMENT : rien à ajouter. `connected_accounts` n'a que des politiques
-- « chacun ses lignes » et AUCUNE de partage — la section 15.2 le vérifie à
-- chaque passage. Ces colonnes en héritent : un invité ne les lit pas.
-- Ajouts seulement, rien de détruit, rejouable.
-- ============================================================================
ALTER TABLE public.connected_accounts
    ADD COLUMN IF NOT EXISTS a_reconnecter_depuis timestamptz,
    ADD COLUMN IF NOT EXISTS a_reconnecter_raison text;

-- ============================================================================
-- 6) weekly_reports — rapport hebdo précalculé (payload JSON)
--    Lu par Pulse (Next.js, saas/web).
--    Écrit en headless par saas/data/supabase/prepare_data/report_builder.py, au fetch cron.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.weekly_reports (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id     uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    week_start  date NOT NULL,
    payload     jsonb NOT NULL,
    updated_at  timestamptz NOT NULL DEFAULT now(),
    UNIQUE (user_id, week_start)
);

ALTER TABLE public.weekly_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "weekly_reports_select_own" ON public.weekly_reports;
CREATE POLICY "weekly_reports_select_own" ON public.weekly_reports
    FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "weekly_reports_insert_own" ON public.weekly_reports;
CREATE POLICY "weekly_reports_insert_own" ON public.weekly_reports
    FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "weekly_reports_update_own" ON public.weekly_reports;
CREATE POLICY "weekly_reports_update_own" ON public.weekly_reports
    FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- (Ce n'est pas la fin du fichier : un « FIN » traînait ici alors que dix
--  sections suivaient. Le contrôle complet est tout en bas.)

-- ============================================================================
-- 7) Onboarding express Pulse — profil (business, budget, temps dispo)
-- ============================================================================

ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS business_type text,
    ADD COLUMN IF NOT EXISTS budget_range  text,
    ADD COLUMN IF NOT EXISTS time_budget   text,
    ADD COLUMN IF NOT EXISTS frustration   text;

-- ============================================================================
-- 12) PARTAGE D'ACCÈS — inviter quelqu'un sur son dashboard.
--     Voir equipe_partage.sql (source de vérité). Cette section ne renvoyait
--     autrefois QUE vers ce fichier : c'était le trou principal du bundle.
--     Le contenu est maintenant là.
--
--     Le principe : les données restent rangées sous le user_id de leur
--     PROPRIÉTAIRE. On n'en duplique aucune. On élargit seulement la règle de
--     lecture/écriture pour qu'un membre invité voie le compte de celui qui
--     l'a invité.
--
--     Deux rôles :
--       'viewer' — il regarde, il ne touche à rien
--       'editor' — il coche des actions, reclasse des campagnes, choisit des
--                  priorités. Il ne peut jamais inviter ni révoquer.
--
--     connected_accounts n'est PAS partagée, et ne le sera jamais : elle porte
--     les jetons Meta et Google. Un membre voit les données récoltées, jamais
--     de quoi les récolter lui-même. La section 15 le VÉRIFIE au lieu de le
--     supposer.
--
--     ORDRE : cette section doit passer AVANT les sections 13 et 14.
--     platform_budgets et platform_changes testent la présence de a_acces() /
--     peut_editer() pour choisir entre « partagé » et « chacun ses lignes ».
--     Jouées avant, elles retomberaient sur la règle restreinte et l'invité
--     verrait deux modules vides, sans la moindre erreur nulle part.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.dashboard_members (
    id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id     uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    member_email text NOT NULL,      -- on invite un e-mail, pas un compte : la
                                     -- personne n'a peut-être rien créé encore
    member_id    uuid REFERENCES auth.users(id) ON DELETE CASCADE,
    owner_email  text,               -- pour nommer le compte dans le sélecteur
                                     -- (auth.users n'est pas lisible côté client)
    role         text NOT NULL DEFAULT 'editor',   -- 'viewer' | 'editor'
    created_at   timestamptz NOT NULL DEFAULT now(),
    accepted_at  timestamptz,
    CONSTRAINT dashboard_members_role_chk CHECK (role IN ('viewer', 'editor')),
    CONSTRAINT dashboard_members_uq UNIQUE (owner_id, member_email)
);

CREATE INDEX IF NOT EXISTS idx_dashboard_members_member
    ON public.dashboard_members (member_id);
CREATE INDEX IF NOT EXISTS idx_dashboard_members_email
    ON public.dashboard_members (lower(member_email));

ALTER TABLE public.dashboard_members ENABLE ROW LEVEL SECURITY;

-- Le propriétaire gère ses invitations ; le membre voit seulement la sienne.
DROP POLICY IF EXISTS "dm_select" ON public.dashboard_members;
DROP POLICY IF EXISTS "dm_insert" ON public.dashboard_members;
DROP POLICY IF EXISTS "dm_update" ON public.dashboard_members;
DROP POLICY IF EXISTS "dm_delete" ON public.dashboard_members;
CREATE POLICY "dm_select" ON public.dashboard_members
    FOR SELECT USING (auth.uid() = owner_id OR auth.uid() = member_id
                      OR lower(member_email) = lower(auth.jwt() ->> 'email'));
CREATE POLICY "dm_insert" ON public.dashboard_members
    FOR INSERT WITH CHECK (auth.uid() = owner_id);
-- L'update sert à DEUX choses, et deux seulement : le propriétaire change un
-- rôle, et l'invité rattache son compte à l'invitation qui porte son e-mail
-- (il écrit member_id et accepted_at, rien d'autre).
--
-- POURQUOI IL Y A UN WITH CHECK, ET POURQUOI IL NE SUFFIT PAS.
--
-- Sans WITH CHECK, PostgreSQL réutilise l'expression du USING pour valider la
-- ligne APRÈS modification. Or cette expression reste vraie quand c'est
-- justement `owner_id` qu'on vient de changer : l'invité gardait son e-mail
-- dans `member_email`, donc la ligne restait « la sienne » et passait le
-- contrôle. Il pouvait repointer son invitation vers le compte de n'importe
-- qui. Reproduit sur PostgreSQL 17 : `UPDATE 1`, puis lecture et écriture
-- complètes chez le tiers.
--
-- Le WITH CHECK ci-dessous ferme ça. Mais il ne peut pas tout fermer, et c'est
-- une limite de fond du modèle : une policy ne voit que la ligne d'ARRIVÉE.
-- Elle sait dire « cette ligne doit t'appartenir » ; elle ne sait pas dire
-- « cette colonne-là n'avait pas le droit de bouger ». Un invité qui se
-- contente de passer son propre `role` à 'editor' produit une ligne qui lui
-- appartient toujours — donc conforme, donc acceptée.
--
-- D'où le USING resserré (l'invité ne vise qu'une invitation PAS ENCORE
-- rattachée, `member_id IS NULL` — c'est exactement ce que fait
-- saas/web/lib/account.ts) ET le trigger de garde juste en dessous, qui épingle
-- les colonnes que seul le propriétaire peut toucher. Les trois ensemble, pas
-- l'un des trois.
CREATE POLICY "dm_update" ON public.dashboard_members
    FOR UPDATE
    USING (auth.uid() = owner_id
           OR (lower(member_email) = lower(auth.jwt() ->> 'email')
               AND member_id IS NULL))
    WITH CHECK (auth.uid() = owner_id
                OR (lower(member_email) = lower(auth.jwt() ->> 'email')
                    AND member_id = auth.uid()));
CREATE POLICY "dm_delete" ON public.dashboard_members
    FOR DELETE USING (auth.uid() = owner_id);

-- ── Le garde-fou que la RLS ne peut pas exprimer ────────────────────────────
-- Ce qui reste ouvert sans lui, et qui a été reproduit : n'importe qui peut
-- s'INSCRIRE une invitation à son propre nom (dm_insert n'exige que
-- `auth.uid() = owner_id`), puis, EN UNE SEULE requête, la rattacher à lui
-- (`member_id`), la repointer vers le compte d'un tiers (`owner_id`) et se
-- donner le rôle 'editor'. La ligne d'arrivée lui appartient, donc les deux
-- policies la laissent passer — et `a_acces()` / `peut_editer()` répondent
-- « oui » sur un compte qui ne l'a jamais invité.
--
-- Le trigger compare l'AVANT et l'APRÈS, ce qu'une policy ne peut pas faire.
CREATE OR REPLACE FUNCTION public.dashboard_members_garde()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    -- Sans contexte utilisateur (service_role, worker cron, éditeur SQL de
    -- Supabase) la RLS est de toute façon contournée : ce n'est pas au trigger
    -- d'inventer une règle que les policies n'appliquent pas.
    IF auth.uid() IS NULL THEN
        RETURN NEW;
    END IF;

    -- `owner_id` NE BOUGE JAMAIS, POUR PERSONNE — pas même pour le
    -- propriétaire de la ligne. C'est LA ligne qui ferme l'auto-invitation
    -- détournée, et elle a coûté un test pour être trouvée : dispenser le
    -- propriétaire de ce contrôle rouvrait tout le trou. N'importe qui peut
    -- s'insérer une invitation à SON nom (dm_insert l'autorise, `owner_id =
    -- auth.uid()`) ; il en est alors le propriétaire, donc toute exemption
    -- « le propriétaire fait ce qu'il veut » le laissait ensuite déplacer la
    -- ligne vers le compte d'un tiers.
    --
    -- Aucun usage légitime n'en a besoin : `owner_id` fait partie de la clé
    -- unique (owner_id, member_email), il est posé à la création et aucun
    -- chemin de l'application ne le réécrit.
    IF NEW.owner_id IS DISTINCT FROM OLD.owner_id THEN
        RAISE EXCEPTION 'Le compte auquel une invitation donne accès ne se change pas.'
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    -- Le propriétaire, lui, dispose librement du reste : rôle, libellé.
    IF auth.uid() = OLD.owner_id THEN
        RETURN NEW;
    END IF;

    -- Tout le reste, c'est l'invité. Il ne touche à RIEN de ce qui définit
    -- l'invitation : ni à qui elle s'adresse, ni le niveau de droit qu'elle
    -- accorde.
    IF NEW.owner_email  IS DISTINCT FROM OLD.owner_email
    OR NEW.member_email IS DISTINCT FROM OLD.member_email
    OR NEW.role         IS DISTINCT FROM OLD.role THEN
        RAISE EXCEPTION
            'Seul le propriétaire d''une invitation peut en changer l''adresse ou le rôle.'
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    -- Et il ne rattache l'invitation qu'à LUI-MÊME.
    IF NEW.member_id IS DISTINCT FROM auth.uid() THEN
        RAISE EXCEPTION 'Une invitation ne se rattache qu''à son propre compte.'
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_dashboard_members_garde ON public.dashboard_members;
CREATE TRIGGER trg_dashboard_members_garde
    BEFORE UPDATE ON public.dashboard_members
    FOR EACH ROW EXECUTE FUNCTION public.dashboard_members_garde();

-- ── Les deux fonctions qui portent toute la règle d'accès ───────────────────
-- SECURITY DEFINER : sans ça, lire dashboard_members depuis la policy d'une
-- autre table repasserait par la RLS de dashboard_members — récursion.
-- SET search_path = public : sans ça, un search_path hostile ferait résoudre
-- `dashboard_members` vers une table maison. Les deux vont ensemble.

CREATE OR REPLACE FUNCTION public.a_acces(cible uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT cible = auth.uid()
      OR EXISTS (
           SELECT 1 FROM public.dashboard_members m
           WHERE m.owner_id = cible
             AND m.member_id = auth.uid()
         );
$$;

CREATE OR REPLACE FUNCTION public.peut_editer(cible uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT cible = auth.uid()
      OR EXISTS (
           SELECT 1 FROM public.dashboard_members m
           WHERE m.owner_id = cible
             AND m.member_id = auth.uid()
             AND m.role = 'editor'
         );
$$;

GRANT EXECUTE ON FUNCTION public.a_acces(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.peut_editer(uuid) TO authenticated;

-- L'ouverture des tables de données elle-même est faite en section 15, avec la
-- liste COMPLÈTE. La boucle d'origine de equipe_partage.sql est volontairement
-- omise ici : elle posait exactement les mêmes politiques sur un sous-ensemble
-- de tables, la rejouer ne ferait que doubler le travail de la section 15.


-- ============================================================================
-- 13) platform_budgets — le budget PLANIFIÉ, tel qu'il est posé dans les
--     campagnes. Voir platform_budgets.sql (source de vérité).
--
--     Pulse ne connaissait que le budget DÉPENSÉ. Ce qui a été PROMIS
--     n'existait nulle part : un compte réglé à 200 CHF/jour qui n'en consomme
--     que 60 se lisait comme un compte à 60 CHF/jour, sans qu'on puisse dire
--     s'il sous-dépense ou s'il est à sa cible.
--
--     UNE SUITE DE PHOTOS, PAS UN HISTORIQUE : aucune des deux plateformes ne
--     sait dire ce que valait un budget il y a trois mois. Chaque récolte écrit
--     une ligne datée du jour du relevé ; ce qui précède le premier relevé
--     restera à jamais inconnu.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.platform_budgets (
    user_id       uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    channel       text NOT NULL CHECK (channel IN ('meta', 'google')),
    campaign_id   text NOT NULL,
    campaign_name text,
    captured_on   date NOT NULL,          -- le jour du relevé, pas le jour du budget
    daily_budget  numeric,                -- CHF/jour   (exclusif avec total_budget)
    total_budget  numeric,                -- CHF pour toute la durée
    start_date    date,
    end_date      date,                   -- NULL = déclarée sans date de fin
    status        text,
    PRIMARY KEY (user_id, channel, campaign_id, captured_on)
);

CREATE INDEX IF NOT EXISTS idx_platform_budgets_user_date
    ON public.platform_budgets (user_id, captured_on DESC);

ALTER TABLE public.platform_budgets ENABLE ROW LEVEL SECURITY;

-- On teste la présence des fonctions de partage plutôt que de la supposer :
-- la migration d'origine doit pouvoir tourner seule, sur une base où le partage
-- n'est pas installé. Ici, jouée après la section 12, elle prend toujours la
-- branche « partagé ».
DO $$
DECLARE
    partage boolean := to_regprocedure('public.a_acces(uuid)') IS NOT NULL
                   AND to_regprocedure('public.peut_editer(uuid)') IS NOT NULL;
BEGIN
    DROP POLICY IF EXISTS "partage_select" ON public.platform_budgets;
    DROP POLICY IF EXISTS "partage_insert" ON public.platform_budgets;
    DROP POLICY IF EXISTS "partage_update" ON public.platform_budgets;
    DROP POLICY IF EXISTS "partage_delete" ON public.platform_budgets;

    IF partage THEN
        CREATE POLICY "partage_select" ON public.platform_budgets
            FOR SELECT USING (public.a_acces(user_id));
        CREATE POLICY "partage_insert" ON public.platform_budgets
            FOR INSERT WITH CHECK (public.peut_editer(user_id));
        CREATE POLICY "partage_update" ON public.platform_budgets
            FOR UPDATE USING (public.peut_editer(user_id))
            WITH CHECK (public.peut_editer(user_id));
        CREATE POLICY "partage_delete" ON public.platform_budgets
            FOR DELETE USING (public.peut_editer(user_id));
    ELSE
        CREATE POLICY "partage_select" ON public.platform_budgets
            FOR SELECT USING (auth.uid() = user_id);
        CREATE POLICY "partage_insert" ON public.platform_budgets
            FOR INSERT WITH CHECK (auth.uid() = user_id);
        CREATE POLICY "partage_update" ON public.platform_budgets
            FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
        CREATE POLICY "partage_delete" ON public.platform_budgets
            FOR DELETE USING (auth.uid() = user_id);
    END IF;
END $$;


-- ============================================================================
-- 14) platform_changes — ce que les plateformes DÉCLARENT avoir changé.
--     Voir platform_changes.sql (source de vérité).
--
--     Le fil sait déjà DÉDUIRE cinq faits de la dépense quotidienne, et c'est
--     aveugle : mettre un mot-clé en pause ou changer une audience ne fait pas
--     forcément bouger la dépense du jour. Ces gestes-là n'apparaissaient nulle
--     part, et une courbe qui bouge restait sans explication.
--
--     LA FENÊTRE DE GOOGLE EST LE FAIT DUR DE CETTE TABLE : `change_event` ne
--     remonte que 30 jours. Au-delà, l'information n'existe plus nulle part —
--     ce qui n'a pas été récolté à temps est perdu. D'où le stockage, et d'où
--     `change_id`, un hachage stable qui rend chaque récolte idempotente.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.platform_changes (
    user_id       uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    channel       text NOT NULL CHECK (channel IN ('meta', 'google')),
    change_id     text NOT NULL,          -- hachage stable (canal, horodatage, ressource, champ)
    occurred_at   timestamptz NOT NULL,
    categorie     text NOT NULL CHECK (categorie IN
                      ('budget', 'motcle', 'enchere', 'statut', 'audience', 'creatif', 'creation', 'autre')),
    campaign_id   text,
    campaign_name text,
    resume        text NOT NULL,          -- déjà rédigé en français à la récolte
    PRIMARY KEY (user_id, channel, change_id)
);

-- « creation » : Meta déclare la création d'une campagne, d'un ensemble ou
-- d'une annonce (`create_campaign_group`, `create_ad_set`, `create_ad`), que la
-- récolte garde depuis le ticket 04 de meta-ads. La ranger en « autre » la
-- ferait lire « réglage » à l'écran. Le CREATE TABLE ci-dessus ne touche pas
-- une table déjà là : la contrainte se remplace, sans toucher une ligne. Les
-- lignes existantes satisfont la nouvelle liste, qui ne fait qu'ajouter.
-- SANS ÇA, le premier passage du worker qui rencontre une création voit TOUT
-- son lot de changements Meta refusé.
ALTER TABLE public.platform_changes DROP CONSTRAINT IF EXISTS platform_changes_categorie_check;
ALTER TABLE public.platform_changes ADD CONSTRAINT platform_changes_categorie_check
    CHECK (categorie IN
        ('budget', 'motcle', 'enchere', 'statut', 'audience', 'creatif', 'creation',
         'objectif', 'calendrier', 'diffusion', 'autre'));
-- `objectif` et `calendrier` (journal-meta, ticket 11) : l'objectif
-- d'optimisation d'un groupe et ses dates de diffusion, que la récolte garde
-- depuis le ticket 12. Même remplacement que pour « creation » : la liste ne
-- fait qu'ajouter, aucune ligne n'est touchée.
-- `diffusion` (journal-meta, ticket 19) : le jour où Meta commence à
-- distribuer une annonce (`first_delivery_event`). Même remplacement, et la
-- même raison de l'appliquer AVANT le passage du worker qui la récolte.

-- `fuseau` (meta-ads, ticket 17) : le `timezone_name` du compte publicitaire,
-- récolté avec chaque changement. Meta écrit `event_time` en UTC, alors que
-- les jours des insights sont ceux du compte : sans lui, l'écran poserait la
-- veille un geste fait à Zurich entre minuit et deux heures. NULL = pas encore
-- récolté (lignes d'avant, Google) — l'écran découpe alors en UTC et le dit.
-- Ajout seul, rien n'est réécrit ; le prochain passage du worker remplit les
-- 180 jours qu'il relit.
ALTER TABLE public.platform_changes ADD COLUMN IF NOT EXISTS fuseau text;

-- L'élément touché et ce que Meta en dit (journal-meta, ticket 11). Le journal
-- disait « le ciblage du groupe X a été modifié » sans dire quoi, et ne savait
-- pas ranger un changement sous son groupe d'annonces.
--   `niveau`      : 'campagne', 'groupe' ou 'annonce', lu dans le préfixe de
--                   `event_type` (`object_type` de Meta ment sur le niveau).
--   `object_id`, `object_name` : l'élément lui-même.
--   `adset_id`    : son groupe d'annonces (lui-même pour un groupe) — le
--                   filtre « Groupe d'annonces » de `/meta`.
--   `extra_data`  : la copie EXACTE de ce que Meta envoie. L'écran y lit
--                   avant → après ; aucune colonne extraite qui pourrait
--                   s'écarter de la source.
-- NULL = pas encore récolté (lignes d'avant, Google). Ajout seul ; le prochain
-- passage du worker remplit les 180 jours qu'il relit.
ALTER TABLE public.platform_changes ADD COLUMN IF NOT EXISTS niveau      text;
ALTER TABLE public.platform_changes ADD COLUMN IF NOT EXISTS object_id   text;
ALTER TABLE public.platform_changes ADD COLUMN IF NOT EXISTS object_name text;
ALTER TABLE public.platform_changes ADD COLUMN IF NOT EXISTS adset_id    text;
ALTER TABLE public.platform_changes ADD COLUMN IF NOT EXISTS extra_data  jsonb;
ALTER TABLE public.platform_changes DROP CONSTRAINT IF EXISTS platform_changes_niveau_check;
ALTER TABLE public.platform_changes ADD CONSTRAINT platform_changes_niveau_check
    CHECK (niveau IS NULL OR niveau IN ('campagne', 'groupe', 'annonce'));

-- `acteur` (journal-meta, ticket 20) : qui a fait le changement, comme la
-- colonne « Modifié par » d'Ads Manager — 'personne' ou 'meta', lu dans
-- l'`actor_id` de Meta (« 0 » pour Meta, sur un vrai compte). Jamais le nom :
-- c'est celui d'un tiers, et l'écran n'en a pas besoin pour lire le
-- changement. NULL = pas encore récolté (lignes d'avant, Google). Ajout seul ;
-- le DROP ne vise que la contrainte qu'il recrée, pour rejouer le fichier,
-- comme pour `niveau` — aucune ligne touchée.
-- À APPLIQUER AVANT LA FUSION SUR `main` : Vercel déploie `/meta`, qui la lit
-- (sans elle, la page dit que le journal n'a pas pu être lu), et le worker
-- qui l'envoie se ferait refuser tout le lot de changements Meta du compte.
ALTER TABLE public.platform_changes ADD COLUMN IF NOT EXISTS acteur text;
ALTER TABLE public.platform_changes DROP CONSTRAINT IF EXISTS platform_changes_acteur_check;
ALTER TABLE public.platform_changes ADD CONSTRAINT platform_changes_acteur_check
    CHECK (acteur IS NULL OR acteur IN ('personne', 'meta'));

CREATE INDEX IF NOT EXISTS idx_platform_changes_user_date
    ON public.platform_changes (user_id, occurred_at DESC);

ALTER TABLE public.platform_changes ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
    partage boolean := to_regprocedure('public.a_acces(uuid)') IS NOT NULL
                   AND to_regprocedure('public.peut_editer(uuid)') IS NOT NULL;
BEGIN
    DROP POLICY IF EXISTS "partage_select" ON public.platform_changes;
    DROP POLICY IF EXISTS "partage_insert" ON public.platform_changes;
    DROP POLICY IF EXISTS "partage_update" ON public.platform_changes;
    DROP POLICY IF EXISTS "partage_delete" ON public.platform_changes;

    IF partage THEN
        CREATE POLICY "partage_select" ON public.platform_changes
            FOR SELECT USING (public.a_acces(user_id));
        CREATE POLICY "partage_insert" ON public.platform_changes
            FOR INSERT WITH CHECK (public.peut_editer(user_id));
        CREATE POLICY "partage_update" ON public.platform_changes
            FOR UPDATE USING (public.peut_editer(user_id))
            WITH CHECK (public.peut_editer(user_id));
        CREATE POLICY "partage_delete" ON public.platform_changes
            FOR DELETE USING (public.peut_editer(user_id));
    ELSE
        CREATE POLICY "partage_select" ON public.platform_changes
            FOR SELECT USING (auth.uid() = user_id);
        CREATE POLICY "partage_insert" ON public.platform_changes
            FOR INSERT WITH CHECK (auth.uid() = user_id);
        CREATE POLICY "partage_update" ON public.platform_changes
            FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
        CREATE POLICY "partage_delete" ON public.platform_changes
            FOR DELETE USING (auth.uid() = user_id);
    END IF;
END $$;


-- ============================================================================
-- 14bis) LE CATALOGUE DES ÉVÉNEMENTS GA4 — profiles.ga4_event_catalog.
--
--     Le funnel GA4 était une liste de six noms écrits en dur dans
--     `ingestion/ga4/fetch_ga4.py`, devinés pour un e-commerce standard. Un
--     site qui nomme ses conversions autrement ne remontait rien, en silence.
--     Ce catalogue est LA LISTE des événements que la propriété émet vraiment,
--     avec leur volume et la marque « événement clé » de GA4. /conversions la
--     lit. C'est un cache : lu en entier, pour un seul utilisateur, jamais
--     joint. D'où le jsonb plutôt qu'une table.
--
--     Il est né avec `theme_ga4_events`, qui disait quel événement comptait
--     pour quel thème. Le thème a quitté le produit le 2026-09-30 ; la table
--     est détruite par `998_supprimer_le_theme.sql`, le catalogue reste.
-- ============================================================================

-- `maj` vit DANS le jsonb et non dans une colonne à côté : une colonne nommée
-- `..._refreshed_at` déclencherait le contrôle de sécurité de fin de fichier,
-- qui refuse toute colonne de `profiles` dont le nom contient
-- token/secret/refresh — cette table étant partagée avec les invités.
-- Forme : {"maj": "2026-08-18", "evenements": [{"nom","volume","valeur","cle"}]}
ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS ga4_event_catalog jsonb NOT NULL DEFAULT '{}'::jsonb;


-- ============================================================================
-- 14ter) fetch_progress — l'avancement RÉEL de la récolte (voir
--        fetch_progress.sql, source de vérité).
--
--        AVANT LA SECTION 15, qui doit la partager : sans ça, un membre invité
--        verrait un panneau de récolte vide, sans erreur nulle part.
--
--        Elle existe parce que la barre de « ↻ Mes données » ne mesurait rien —
--        `avancement(sec)` est une exponentielle sur le temps écoulé, et la
--        liste des étapes est horodatée à la main. Depuis que les quatre
--        plateformes tournent en parallèle, ces étapes sont fausses par
--        construction. Le worker écrit désormais où il en est, canal par canal.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.fetch_progress (
    user_id    uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    canal      text NOT NULL CHECK (canal IN
                   ('meta', 'instagram', 'google', 'ga4', 'labels', 'rapport')),
    -- Le passage (horodatage ISO du départ). L'écran n'affiche que le run_id le
    -- plus grand : sur un ISO en UTC, le tri texte donne le plus récent.
    run_id     text NOT NULL,
    -- 'saute' n'est pas un échec : c'est « pas appelé, et voici pourquoi ».
    etat       text NOT NULL CHECK (etat IN
                   ('attente', 'en_cours', 'fini', 'echec', 'saute')),
    -- L'étape franchie DANS le canal, en clair. Jamais un pourcentage : le
    -- nombre d'appels API d'un canal n'est pas connu d'avance.
    etape      text,
    -- La ligne que le journal du worker imprime déjà. On la range, on ne la
    -- réécrit pas.
    mot_de_fin text,
    debut_a    timestamptz,
    fin_a      timestamptz,
    maj_a      timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, canal)
);

-- « Chacun ses lignes » n'est PAS posé ici : cette table est neuve et n'a
-- jamais eu d'autre règle. La section 15, juste en
-- dessous, lui pose ses politiques `partage_*` et c'est la seule source.
ALTER TABLE public.fetch_progress ENABLE ROW LEVEL SECURITY;


-- ============================================================================
-- 14septies) couverture_recolte — jusqu'où chaque flux a été récolté SANS TROU.
--
--        Ni les lignes d'insights (Meta n'écrit rien un jour sans diffusion) ni
--        fetch_progress (remis à zéro à chaque passage, `fini` même avec des
--        tranches refusées) ne séparent une semaine sans diffusion (vrai 0)
--        d'une semaine non récoltée (« — »). Le worker écrit ici une plage par
--        (compte, source, flux), seulement après un passage SANS tranche
--        refusée, et `sans_trou_jusqu_au` ne recule jamais : la règle vit dans
--        `source_data/couverture.py` (`etendre`), testée hors ligne par
--        `.scratch/hebdo/harnais/03-couverture/test_couverture.py`.
--
--        `sans_trou_jusqu_au` = veille du fetch : le jour du fetch est
--        incomplet. `sans_trou_depuis` existe parce qu'un trou entre deux
--        passages (panne plus longue qu'un recouvrement ; journal Google, dont
--        `change_event` ne remonte que 30 jours) ne doit pas être enjambé : la
--        plage repart alors du début du passage. `0001-01-01` = aucune borne
--        basse (inventaire Instagram complet, tout en base).
--
--        Ajout seul. Lecture par le PROPRIÉTAIRE uniquement, et aucune
--        politique d'écriture : seul le worker (clé service) écrit. Hors de la
--        liste 15.1 exprès — `partage_update` laisserait un éditeur invité
--        déclarer récolté ce qui ne l'est pas, et la page lit le payload figé,
--        pas cette table.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.couverture_recolte (
    user_id            uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    source             text NOT NULL CHECK (source IN ('meta', 'google', 'instagram')),
    flux               text NOT NULL CHECK (flux IN ('insights', 'journal', 'posts')),
    sans_trou_depuis   date NOT NULL,
    sans_trou_jusqu_au date NOT NULL,
    maj_a              timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, source, flux),
    CHECK (sans_trou_depuis <= sans_trou_jusqu_au)
);

ALTER TABLE public.couverture_recolte ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_policies
                   WHERE schemaname = 'public' AND tablename = 'couverture_recolte'
                     AND policyname = 'couverture_select_proprietaire') THEN
        CREATE POLICY "couverture_select_proprietaire" ON public.couverture_recolte
            FOR SELECT TO authenticated
            USING ((SELECT auth.uid()) = user_id);
    END IF;
END $$;


-- ============================================================================
-- 14quinquies) conversion_categories + ga4_event_categories — les catégories
--              de conversions (voir conversion_categories.sql, source de vérité).
--
--              AVANT LA SECTION 15, qui doit les partager, même raison que
--              14ter.
--
--              Ceci dit à quel GENRE de conversion appartient chaque
--              événement (Ventes, Contacts…) — PAR NOM D'ÉVÉNEMENT : un même
--              événement signifie la même chose partout, et c'est ce qui permet au camembert de
--              /conversions de compter « conversions par catégorie » sur tout
--              le compte. `category_source` rejoue la règle d'or de la
--              labellisation IA : un choix humain n'est jamais écrasé par la
--              classification automatique (`saas/recos_ia/categorizing.py`).
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.conversion_categories (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    name        text NOT NULL,
    created_at  timestamptz NOT NULL DEFAULT now(),
    updated_at  timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT conversion_categories_uq UNIQUE (user_id, name)
);

CREATE INDEX IF NOT EXISTS idx_conversion_categories_user
    ON public.conversion_categories (user_id);

DROP TRIGGER IF EXISTS trg_conversion_categories_updated_at ON public.conversion_categories;
CREATE TRIGGER trg_conversion_categories_updated_at
    BEFORE UPDATE ON public.conversion_categories
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.ga4_event_categories (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    event_name      text NOT NULL,
    category        text NOT NULL,
    category_source text NOT NULL DEFAULT 'user',
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT ga4_event_categories_uq UNIQUE (user_id, event_name)
);

DO $$
BEGIN
    ALTER TABLE public.ga4_event_categories
        ADD CONSTRAINT ga4_event_categories_source_ck
        CHECK (category_source IN ('user', 'ai'));
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS idx_ga4_event_categories_user
    ON public.ga4_event_categories (user_id);

DROP TRIGGER IF EXISTS trg_ga4_event_categories_updated_at ON public.ga4_event_categories;
CREATE TRIGGER trg_ga4_event_categories_updated_at
    BEFORE UPDATE ON public.ga4_event_categories
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- « Chacun ses lignes ». Le partage d'équipe est posé par la section 15, qui
-- suit immédiatement et qui porte ces deux tables dans sa liste.
ALTER TABLE public.conversion_categories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "cc_select_own" ON public.conversion_categories;
DROP POLICY IF EXISTS "cc_insert_own" ON public.conversion_categories;
DROP POLICY IF EXISTS "cc_update_own" ON public.conversion_categories;
DROP POLICY IF EXISTS "cc_delete_own" ON public.conversion_categories;
CREATE POLICY "cc_select_own" ON public.conversion_categories
    FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "cc_insert_own" ON public.conversion_categories
    FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "cc_update_own" ON public.conversion_categories
    FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "cc_delete_own" ON public.conversion_categories
    FOR DELETE USING (auth.uid() = user_id);

ALTER TABLE public.ga4_event_categories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "gec_select_own" ON public.ga4_event_categories;
DROP POLICY IF EXISTS "gec_insert_own" ON public.ga4_event_categories;
DROP POLICY IF EXISTS "gec_update_own" ON public.ga4_event_categories;
DROP POLICY IF EXISTS "gec_delete_own" ON public.ga4_event_categories;
CREATE POLICY "gec_select_own" ON public.ga4_event_categories
    FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "gec_insert_own" ON public.ga4_event_categories
    FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "gec_update_own" ON public.ga4_event_categories
    FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "gec_delete_own" ON public.ga4_event_categories
    FOR DELETE USING (auth.uid() = user_id);


-- ============================================================================
-- 14sexies) reco_news — RETIRÉE le 7 septembre 2026.
--
--     Portait la file du classificateur du Graphe A (recos sur le compte
--     entier), retiré en bloc le même jour sur décision de David : « on a
--     pas de recos sur le compte entier, je veux que ça soit supprimé de
--     partout » — voir `.scratch/recos-generales/map.md`, section « Out of
--     scope », pour l'historique complet (troisième retournement sur ce
--     sujet). Le code (`saas/data/supabase/prepare_data/report_builder.py`) ne l'alimente
--     plus depuis ce commit ; ce DROP est le geste explicitement validé par
--     David pour la donnée elle-même (CLAUDE.md §7 : rien de destructeur
--     sans le signaler et le faire valider — signalé, validé).
--
--     `IF EXISTS` : rejouable sans risque, que la table ait déjà été
--     supprimée ou n'ait jamais existé sur cette base (migration jamais
--     jouée avant le retrait).
-- ============================================================================

DROP TABLE IF EXISTS public.reco_news;


-- ============================================================================
-- 33) GOOGLE ADS — l'objectif de campagne et le rôle du mot-clé, posés par
--       l'utilisateur (ticket 15 de la construction Google Ads ; vocabulaire :
--       « Objectif de campagne » et « Rôle du mot-clé » dans `CONTEXT.md`).
--
--       Google ne donne ni l'un ni l'autre : ces deux tables ne portent QUE ce
--       que l'utilisateur a déclaré. Aucune ligne = rien de posé (« sans
--       objectif », « sans rôle ») — Pulse ne devine jamais, donc le worker
--       n'y écrit rien et aucune valeur par défaut ne remplit une ligne.
--
--       `google_campaign_objectives` : un objectif par campagne et par compte.
--       Les valeurs sont les clés des vues de la page (`Vue` de
--       `lib/google/lecture.ts`) : l'objectif règle la vue de départ sans
--       table de correspondance à tenir à jour.
--
--       `google_keyword_roles` : un rôle par mot-clé d'une campagne. Le
--       mot-clé est (texte, type de correspondance), la clé même du module
--       Clusters (`cleMotCle` de `lib/google/clusters.ts`) : Google rend le
--       même texte en EXACT, PHRASE et BROAD comme trois mots-clés distincts.
--
--       Droits — la règle des deux rôles de membre (`CONTEXT.md`, « Membre » :
--       il agit selon son rôle, *Peut agir* ou *Lecture seule* ; ADR 0004 : ces
--       rôles sont appliqués à l'écran ET dans la RLS) : tout membre LIT
--       (`a_acces`), seuls le propriétaire et un membre « Peut agir » ÉCRIVENT
--       (`peut_editer`). Posées par la boucle 15.1, comme les vues
--       enregistrées ; d'où cette section AVANT la 15.
--
--       Une politique ne voit que la ligne d'arrivée (`CLAUDE.md` §8) : elle
--       ne sait pas interdire de déplacer une ligne vers un autre compte que
--       l'on peut aussi éditer, ni de la repointer vers une autre campagne. Le
--       déclencheur `google_choix_garde` compare l'AVANT et l'APRÈS : un
--       `update` ne change que l'objectif ou le rôle, jamais la clé.
--
--       Ajout seul, rejouable, aucun DROP de donnée.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.google_campaign_objectives (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    campaign_id text NOT NULL,
    objectif    text NOT NULL,
    created_at  timestamptz NOT NULL DEFAULT now(),
    updated_at  timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT google_campaign_objectives_objectif_ck
        CHECK (objectif IN ('notoriete', 'trafic', 'conversion')),
    CONSTRAINT google_campaign_objectives_uq UNIQUE (user_id, campaign_id)
);

CREATE TABLE IF NOT EXISTS public.google_keyword_roles (
    id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id            uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    campaign_id        text NOT NULL,
    keyword_text       text NOT NULL,
    keyword_match_type text NOT NULL,
    role               text NOT NULL,
    created_at         timestamptz NOT NULL DEFAULT now(),
    updated_at         timestamptz NOT NULL DEFAULT now(),
    -- Un mot-clé sans texte est la ligne « Sans mot-clé déclencheur » du
    -- module Clusters : ce n'est pas un mot-clé, il n'a pas de rôle.
    CONSTRAINT google_keyword_roles_texte_ck CHECK (keyword_text <> ''),
    CONSTRAINT google_keyword_roles_role_ck
        CHECK (role IN ('conversion', 'trafic', 'exploration', 'marque', 'test')),
    CONSTRAINT google_keyword_roles_uq
        UNIQUE (user_id, campaign_id, keyword_text, keyword_match_type)
);

CREATE OR REPLACE FUNCTION public.google_choix_garde()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    IF (to_jsonb(NEW) - 'objectif' - 'role' - 'updated_at')
       IS DISTINCT FROM (to_jsonb(OLD) - 'objectif' - 'role' - 'updated_at') THEN
        RAISE EXCEPTION 'Seul l''objectif ou le rôle change ; le compte, la campagne et le mot-clé restent.'
            USING ERRCODE = 'insufficient_privilege';
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_google_campaign_objectives_garde ON public.google_campaign_objectives;
CREATE TRIGGER trg_google_campaign_objectives_garde
    BEFORE UPDATE ON public.google_campaign_objectives
    FOR EACH ROW EXECUTE FUNCTION public.google_choix_garde();
DROP TRIGGER IF EXISTS trg_google_campaign_objectives_updated_at ON public.google_campaign_objectives;
CREATE TRIGGER trg_google_campaign_objectives_updated_at
    BEFORE UPDATE ON public.google_campaign_objectives
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_google_keyword_roles_garde ON public.google_keyword_roles;
CREATE TRIGGER trg_google_keyword_roles_garde
    BEFORE UPDATE ON public.google_keyword_roles
    FOR EACH ROW EXECUTE FUNCTION public.google_choix_garde();
DROP TRIGGER IF EXISTS trg_google_keyword_roles_updated_at ON public.google_keyword_roles;
CREATE TRIGGER trg_google_keyword_roles_updated_at
    BEFORE UPDATE ON public.google_keyword_roles
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- RLS allumée ici aussi : si la section 15 n'était pas jouée, les tables
-- resteraient fermées à tous sauf au propriétaire (politiques `*_own`), jamais
-- ouvertes à tous.
ALTER TABLE public.google_campaign_objectives ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.google_keyword_roles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "gcobj_select_own" ON public.google_campaign_objectives;
DROP POLICY IF EXISTS "gcobj_insert_own" ON public.google_campaign_objectives;
DROP POLICY IF EXISTS "gcobj_update_own" ON public.google_campaign_objectives;
DROP POLICY IF EXISTS "gcobj_delete_own" ON public.google_campaign_objectives;
CREATE POLICY "gcobj_select_own" ON public.google_campaign_objectives
    FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "gcobj_insert_own" ON public.google_campaign_objectives
    FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "gcobj_update_own" ON public.google_campaign_objectives
    FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "gcobj_delete_own" ON public.google_campaign_objectives
    FOR DELETE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "gkrole_select_own" ON public.google_keyword_roles;
DROP POLICY IF EXISTS "gkrole_insert_own" ON public.google_keyword_roles;
DROP POLICY IF EXISTS "gkrole_update_own" ON public.google_keyword_roles;
DROP POLICY IF EXISTS "gkrole_delete_own" ON public.google_keyword_roles;
CREATE POLICY "gkrole_select_own" ON public.google_keyword_roles
    FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "gkrole_insert_own" ON public.google_keyword_roles
    FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "gkrole_update_own" ON public.google_keyword_roles
    FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "gkrole_delete_own" ON public.google_keyword_roles
    FOR DELETE USING (auth.uid() = user_id);


-- ============================================================================
-- 15) PARTAGE — toutes les tables au même niveau, et le contrôle des jetons.
--     Voir partage_tables_manquantes.sql (source de vérité).
--
--     POURQUOI CETTE SECTION VIENT APRÈS TOUTES LES CRÉATIONS DE TABLES.
--     La boucle d'origine (equipe_partage.sql) est une PHOTO : elle ne connaît
--     que les tables existant le jour où on l'a écrite, et elle passe son
--     chemin EN SILENCE sur les autres. Une table née ensuite sans sa règle de
--     partage reste invisible à l'invité — module par module, sans erreur nulle
--     part : le dashboard s'affiche, il est juste vide à cet endroit-là. C'est
--     le genre de trou qui ne se voit qu'en production, et seulement chez
--     l'invité. Ici la liste est complète, et une table absente est SIGNALÉE.
-- ============================================================================

-- ── 15.0 Les fonctions doivent être là ──────────────────────────────────────
DO $$
BEGIN
    IF to_regprocedure('public.a_acces(uuid)') IS NULL
       OR to_regprocedure('public.peut_editer(uuid)') IS NULL THEN
        RAISE EXCEPTION
            'a_acces() / peut_editer() manquent : la section 12 n''a pas été jouée.';
    END IF;
END $$;

-- ── 15.1 La liste complète, appliquée ───────────────────────────────────────
DO $$
DECLARE
    t   text;
    col text;
    tables text[] := ARRAY[
        -- régies publicitaires
        'meta_ads_insights', 'google_ads_insights', 'google_ads_ad_insights',
        'meta_campaign_config', 'google_campaign_config',
        -- la règle « sans valeur » de la page Google (section 3quater)
        'google_ads_conversion_actions', 'google_ads_conversions_by_action',
        -- les Groupes d'éléments PMax (section 3quinquies)
        'google_ads_asset_group_insights',
        -- les termes de recherche (section 3sexies)
        'google_ads_search_terms',
        -- les mots-clés tels que Google les compte (section 30)
        'google_ads_keywords',
        -- les Clusters de Google (section 3septies)
        'google_ads_search_term_clusters',
        -- les positions de la carte des clusters (section 32)
        'google_ads_term_positions',
        -- le contenu des annonces Google (section 3octies)
        'google_ads_ad_contents',
        -- les vues enregistrées des pages (section 3nonies)
        'vues_enregistrees',
        -- ce que disent les annonces Meta (section 0bis)
        'meta_ads_creatives', 'meta_ads_creative_assets',
        -- organique et analytics
        'instagram_organic_posts', 'followers_history',
        'ga4_insights', 'ga4_events',
        -- ce que Pulse produit et ce que l'utilisateur y répond
        'weekly_reports',
        -- les catégories de conversions
        'conversion_categories', 'ga4_event_categories',
        -- budgets et journal des plateformes
        'channel_budgets', 'platform_budgets', 'platform_changes',
        -- l'avancement de la récolte, lu par le panneau de « ↻ Mes données »
        'fetch_progress',
        -- l'objectif de campagne et le rôle du mot-clé (section 33)
        'google_campaign_objectives', 'google_keyword_roles',
        -- le profil : objectif, persona IA, site du client
        'profiles'
    ];
    -- NB : 'meta_campaign_status' figurait dans la liste d'origine. Ce n'est
    -- pas une table, c'est le nom d'une migration qui ajoute une colonne à
    -- meta_campaign_config. La boucle la sautait sans rien dire ; on l'a
    -- retirée plutôt que de laisser croire à une table oubliée.
    --
    -- 'dashboard_members' n'y est pas non plus, et c'est voulu : elle a ses
    -- propres règles (dm_*). L'ouvrir au partage laisserait un invité lire —
    -- et réécrire — la liste des invitations.
BEGIN
    FOREACH t IN ARRAY tables LOOP
        IF NOT EXISTS (SELECT 1 FROM information_schema.tables
                       WHERE table_schema = 'public' AND table_name = t) THEN
            RAISE WARNING 'table % absente — sa migration n''a pas été jouée', t;
            CONTINUE;
        END IF;

        -- profiles se repère par id, toutes les autres par user_id.
        col := CASE WHEN t = 'profiles' THEN 'id' ELSE 'user_id' END;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                       WHERE table_schema = 'public' AND table_name = t
                         AND column_name = col) THEN
            RAISE WARNING 'table % sans colonne % — partage impossible', t, col;
            CONTINUE;
        END IF;

        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
        EXECUTE format('DROP POLICY IF EXISTS "partage_select" ON public.%I', t);
        EXECUTE format('DROP POLICY IF EXISTS "partage_insert" ON public.%I', t);
        EXECUTE format('DROP POLICY IF EXISTS "partage_update" ON public.%I', t);
        EXECUTE format('DROP POLICY IF EXISTS "partage_delete" ON public.%I', t);

        EXECUTE format(
            'CREATE POLICY "partage_select" ON public.%I FOR SELECT USING (public.a_acces(%I))', t, col);
        EXECUTE format(
            'CREATE POLICY "partage_insert" ON public.%I FOR INSERT WITH CHECK (public.peut_editer(%I))', t, col);
        EXECUTE format(
            'CREATE POLICY "partage_update" ON public.%I FOR UPDATE USING (public.peut_editer(%I)) WITH CHECK (public.peut_editer(%I))', t, col, col);
        EXECUTE format(
            'CREATE POLICY "partage_delete" ON public.%I FOR DELETE USING (public.peut_editer(%I))', t, col);
    END LOOP;
END $$;

-- Les anciennes politiques « chacun ses lignes » restent en place : PostgreSQL
-- combine en OU les politiques d'une même commande, donc elles n'enlèvent aucun
-- droit et garantissent au propriétaire de garder le sien quoi qu'il arrive.

-- ── 15.2 connected_accounts : on vérifie qu'elle est restée fermée ──────────
-- Deux gestes, aucun risque :
--   · on retire toute politique de partage qui aurait atterri là par
--     inadvertance (une liste recopiée trop vite suffirait) — c'est le seul
--     DROP de cette section, et il ne peut qu'ENLEVER un accès, jamais en
--     donner un ;
--   · on refuse d'activer la RLS sur une table qui n'aurait aucune politique —
--     ce serait fermer la porte au propriétaire lui-même et casser toute la
--     page Connexions. Dans ce cas on avertit, on ne touche à rien.

DO $$
DECLARE
    r        record;
    nb_pol   integer;
    rls_on   boolean;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables
                   WHERE table_schema = 'public' AND table_name = 'connected_accounts') THEN
        RAISE WARNING 'connected_accounts absente — rien à vérifier';
        RETURN;
    END IF;

    FOR r IN
        SELECT policyname
        FROM pg_policies
        WHERE schemaname = 'public' AND tablename = 'connected_accounts'
          AND (coalesce(qual, '') || ' ' || coalesce(with_check, ''))
              ~ '(a_acces|peut_editer)'
    LOOP
        EXECUTE format('DROP POLICY %I ON public.connected_accounts', r.policyname);
        RAISE WARNING
            'politique de PARTAGE retirée de connected_accounts : % — les jetons Meta/Google ne se partagent pas',
            r.policyname;
    END LOOP;

    SELECT count(*) INTO nb_pol
    FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'connected_accounts';

    SELECT relrowsecurity INTO rls_on
    FROM pg_class WHERE oid = 'public.connected_accounts'::regclass;

    IF nb_pol = 0 THEN
        RAISE WARNING
            'connected_accounts n''a AUCUNE politique. On n''active pas la RLS (plus personne ne lirait ses propres connexions). À regarder à la main.';
    ELSIF NOT rls_on THEN
        ALTER TABLE public.connected_accounts ENABLE ROW LEVEL SECURITY;
        RAISE NOTICE 'RLS activée sur connected_accounts (% politique(s) déjà en place)', nb_pol;
    ELSE
        RAISE NOTICE 'connected_accounts : RLS active, % politique(s), aucune de partage. Conforme.', nb_pol;
    END IF;
END $$;


-- ============================================================================
-- 16) LES DATES DÉCLARÉES D'UNE CAMPAGNE — début et fin programmés.
--     Voir campagnes_dates_declarees.sql (source de vérité).
--
--     Elles ne se déduisent pas de ce qu'on a déjà : nos barres de frise
--     viennent des jours où une campagne a RÉELLEMENT dépensé. Une campagne
--     programmée jusqu'en décembre et une campagne arrêtée hier laissent
--     exactement la même trace. La seule façon de distinguer les deux, c'est de
--     demander à la plateforme ce qui y est écrit.
--
--     `end_date` NULL a DEUX sens qu'il faut savoir distinguer à la lecture :
--       · la ligne existe et end_date est NULL → pas de fin programmée ;
--       · aucune ligne → on n'a rien récolté, on ne sait pas.
--     L'affichage ne montre un prévisionnel que dans le premier cas.
-- ============================================================================

ALTER TABLE public.meta_campaign_config
    ADD COLUMN IF NOT EXISTS start_date date DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS end_date   date DEFAULT NULL;

ALTER TABLE public.google_campaign_config
    ADD COLUMN IF NOT EXISTS start_date date DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS end_date   date DEFAULT NULL;


-- ============================================================================
-- 21) instagram_posts_par_user.sql — VOLONTAIREMENT ABSENT DE CE FICHIER.
--
--     C'est la seule migration du dossier qui EFFACE des lignes. Elle corrige
--     un vrai bug (post_id était unique GLOBALEMENT : deux comptes Pulse
--     suivant la même page Instagram se volaient leurs posts à chaque récolte,
--     mesuré à 200/200 en production), et pour poser la bonne unicité
--     (user_id, post_id) elle doit d'abord dédoublonner :
--
--         DELETE FROM public.instagram_organic_posts a
--         USING public.instagram_organic_posts b
--         WHERE a.user_id = b.user_id AND a.post_id = b.post_id AND a.id < b.id;
--
--     …précédé de deux boucles qui suppriment la contrainte et l'index uniques
--     hérités. Ce fichier-ci se veut rejouable les yeux fermés : on n'y met
--     rien qui efface. Un DELETE se lance en le regardant, une fois, en sachant
--     ce qu'on fait.
--
--     Cette opération ponctuelle a été retirée du dépôt après nettoyage des
--     migrations historiques. Le schéma courant attend l'identité
--     (user_id, post_id).
--
--     Seul l'index de LECTURE en est repris ci-dessous : il ne supprime rien,
--     ne peut pas échouer sur des doublons, et toutes les requêtes de l'app
--     filtrent par user_id puis trient par date.
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_instagram_posts_user_date
    ON public.instagram_organic_posts (user_id, date DESC);


-- ============================================================================
-- 22) instagram_organic_posts.permalink / media_product_type — le lien public
--     d'un post et ce qu'il est vraiment (ticket 08 de `.scratch/hebdo/`).
--
--     Le panneau Organique du rapport hebdo montre chaque post avec son lien et
--     son format. Meta dit `VIDEO` pour une vidéo du fil comme pour un Reel :
--     seul `media_product_type` (`REELS` / `FEED`) les sépare — 122 posts
--     `VIDEO` en base au 2026-11-01. Le `permalink` porte un code court, pas
--     l'ID Graph : il ne se reconstruit pas, il se récolte.
--
--     Même permission `instagram_basic` que les autres champs du post : aucun
--     re-consentement. NULL = pas encore relu par la récolte (elle ne relit
--     qu'une partie des anciens posts) ; la page n'affiche alors ni lien ni
--     Reel, plutôt que d'en inventer. Tant que cette section n'est pas jouée,
--     la récolte écrit les posts sans ces deux colonnes (`source_data/meta.py`).
--
--     Ajout seul. RLS déjà posée (table de la liste 15.1).
-- ============================================================================

ALTER TABLE public.instagram_organic_posts
    ADD COLUMN IF NOT EXISTS permalink          text DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS media_product_type text DEFAULT NULL;


-- ============================================================================
-- 23) Instagram — le relevé d'un post et le compte jour par jour
--     (`.scratch/instagram/spec.md` § La base ; ticket 01 de
--     `.scratch/instagram-construction/`).
--
--     Un post Instagram cumule ses métriques à vie : sans relevé daté, deux
--     posts ne se comparent qu'à des âges différents (un post d'hier contre un
--     post d'il y a trois mois). Chaque lecture AJOUTE donc une ligne avec son
--     âge réel — un passage manqué donne un J+8, jamais un faux J+7 — et la
--     fiche garde le dernier relevé.
--
--     Toutes les métriques sont nullables : NULL = Meta ne l'a pas rendue
--     (`follows` d'un Reel répond par une erreur 100, essai réel du
--     2026-11-06, `.scratch/instagram/issues/17`). Un 0 est un 0 rendu.
--
--     · instagram_organic_posts, colonnes en plus :
--         shares, profile_visits — R1 de la spec (FEED seul pour la seconde) ;
--         avg_watch_time — `ig_reels_avg_watch_time`, Reels seuls, en
--           millisecondes d'après la doc Media Insights, jamais essayé avec
--           notre jeton : numeric pour ne rien tronquer si l'unité diffère ;
--         releve_a — NULL = lu avant l'existence du relevé ;
--         booste_vu_le — NULL = aucun boost vu ; ne se vide jamais (ticket 02).
--     · instagram_post_releves — clé (user_id, post_id, releve_a). Pas de clé
--       étrangère vers la fiche : son unicité (user_id, post_id) a été posée
--       à la main (section 21), et une référence qui la suppose ferait
--       échouer la section sur une base où elle manque.
--     · instagram_compte_jours — clé (user_id, jour) ; un jour sans ligne est
--       un trou, jamais un zéro.
--     · instagram_compte_periodes — clé (user_id, debut, fin) : la portée
--       dédoublonnée d'une période (`total_value`) telle qu'Instagram la rend.
--       Elle ne se reconstitue pas à partir des jours : la somme compte deux
--       fois un compte touché deux jours (101 990 pour 65 980 sur 30 jours,
--       essai réel, `issues/17`). Chaque passage léger y AJOUTE les 7 jours
--       finissant hier — la période par défaut de la page ; ajout seul, une
--       période déjà là garde sa valeur (ticket 05).
--
--     Ajout seul. RLS : lecture par `a_acces(user_id)` (section 12) — la page
--     /instagram lit ces tables directement et l'invité doit voir la même page
--     (user story 5, arbitrage du chantier) ; AUCUNE politique d'écriture :
--     seul le worker (clé service) écrit. Hors de la liste 15.1 exprès : elle
--     pose aussi `partage_insert/update/delete`, qui laisseraient un éditeur
--     invité écrire des relevés. Les politiques ne s'appellent pas `partage_*`
--     pour ne pas fausser le contrôle A en fin de fichier.
-- ============================================================================

ALTER TABLE public.instagram_organic_posts
    ADD COLUMN IF NOT EXISTS shares         bigint      DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS profile_visits bigint      DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS avg_watch_time numeric     DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS releve_a       timestamptz DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS booste_vu_le   date        DEFAULT NULL;

CREATE TABLE IF NOT EXISTS public.instagram_post_releves (
    user_id        uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    post_id        bigint      NOT NULL,
    releve_a       timestamptz NOT NULL,
    -- NULL seulement si la date de publication rendue par Meta est illisible :
    -- un âge inventé placerait le post au mauvais J+n.
    age_heures     numeric,
    reach          bigint,
    views          bigint,
    likes          bigint,
    comments       bigint,
    saved          bigint,
    shares         bigint,
    follows        bigint,
    profile_visits bigint,
    avg_watch_time numeric,
    booste         boolean,
    PRIMARY KEY (user_id, post_id, releve_a)
);

-- « L'âge égal » de la page lit les relevés d'un compte autour d'un J+n.
CREATE INDEX IF NOT EXISTS idx_instagram_post_releves_user_age
    ON public.instagram_post_releves (user_id, age_heures);

CREATE TABLE IF NOT EXISTS public.instagram_compte_jours (
    user_id            uuid   NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    jour               date   NOT NULL,
    reach              bigint,
    total_interactions bigint,
    abonnes            bigint,
    gagnes             bigint,
    perdus             bigint,
    reach_ad           bigint,
    interactions_ad    bigint,
    maj_a              timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, jour)
);

CREATE TABLE IF NOT EXISTS public.instagram_compte_periodes (
    user_id   uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    debut     date        NOT NULL,
    fin       date        NOT NULL,
    reach     bigint      NOT NULL,
    lu_a      timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, debut, fin)
);

ALTER TABLE public.instagram_post_releves ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.instagram_compte_jours ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.instagram_compte_periodes ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_policies
                   WHERE schemaname = 'public' AND tablename = 'instagram_post_releves'
                     AND policyname = 'ig_releves_select_acces') THEN
        CREATE POLICY "ig_releves_select_acces" ON public.instagram_post_releves
            FOR SELECT TO authenticated
            USING (public.a_acces(user_id));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies
                   WHERE schemaname = 'public' AND tablename = 'instagram_compte_jours'
                     AND policyname = 'ig_compte_jours_select_acces') THEN
        CREATE POLICY "ig_compte_jours_select_acces" ON public.instagram_compte_jours
            FOR SELECT TO authenticated
            USING (public.a_acces(user_id));
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_policies
                   WHERE schemaname = 'public' AND tablename = 'instagram_compte_periodes'
                     AND policyname = 'ig_compte_periodes_select_acces') THEN
        CREATE POLICY "ig_compte_periodes_select_acces" ON public.instagram_compte_periodes
            FOR SELECT TO authenticated
            USING (public.a_acces(user_id));
    END IF;
END $$;

-- connected_accounts.relecture_instagram_le — la date du dernier passage
-- complet (tous les posts en base relus), par connexion (ticket 07). Le cron
-- relance le passage quand elle a 3 mois (spec § La récolte, « La relecture ») :
-- une date MESURÉE, posée par le worker après un passage réussi, jamais
-- devinée. NULL = pas encore daté → PAS dû : la date est posée au premier
-- passage complet réussi (sinon toutes les connexions existantes, à NULL
-- après cette section, relisaient tout au premier cron). Ajout seul ; la RLS
-- de connected_accounts est déjà en place et reste fermée au partage (§15.2).
ALTER TABLE public.connected_accounts
    ADD COLUMN IF NOT EXISTS relecture_instagram_le timestamptz DEFAULT NULL;

-- connected_accounts.premier_passage_instagram_le — le premier passage d'un
-- compte (90 jours et la remontée des abonnés, ticket 06) a réussi. Posé par
-- le worker seulement quand la remontée a écrit au moins un jour plus ancien
-- qu'avant-hier ; tant qu'il est NULL, le premier passage est retenté chaque
-- jour. Ajout seul ; RLS de connected_accounts inchangée, fermée au partage
-- (§15.2).
ALTER TABLE public.connected_accounts
    ADD COLUMN IF NOT EXISTS premier_passage_instagram_le timestamptz DEFAULT NULL;

-- connected_accounts.rattrapage_instagram_curseur / rattrapage_instagram_fini_le
-- — où en est le Rattrapage d'un compte payant, par connexion (ticket 08). Le
-- passage léger importe un bloc de l'inventaire par jour, du plus récent au
-- plus ancien (spec § La récolte, « Le Rattrapage ») : le curseur de
-- pagination de Meta (`paging.cursors.after`, jamais l'URL `next`, qui porte
-- le jeton) dit où reprendre le lendemain, NULL = au haut de l'inventaire ; la
-- date de fin est posée quand Meta ne rend plus de page, et arrête le
-- Rattrapage. Ajout seul ; RLS de connected_accounts inchangée, fermée au
-- partage (§15.2).
ALTER TABLE public.connected_accounts
    ADD COLUMN IF NOT EXISTS rattrapage_instagram_curseur text DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS rattrapage_instagram_fini_le timestamptz DEFAULT NULL;


-- ============================================================================
-- 25) google_ads_insights — le type de campagne et trois colonnes de conversion
--     (`.scratch/google-ads/spec.md` § Les colonnes et tables nouvelles ;
--     ticket 02 de la construction Google Ads).
--
--     `advertising_channel_type` : le type de Google recopié BRUT (`SEARCH`,
--     `PERFORMANCE_MAX`, `SHOPPING`…). La page le nomme en six libellés ;
--     stocker le libellé perdrait le vrai type que le Tableau et l'export
--     doivent montrer sous « Autres types ».
--
--     `conversions_value`, `all_conversions`, `view_through_conversions` :
--     demandées dans la même requête que les métriques d'avant (avec
--     `segments.date`, Google omet les jours où toutes les métriques demandées
--     valent 0 — carte, issue 10). `numeric` sans échelle : une valeur de
--     conversion n'a pas de borne connue, et l'arrondir serait déjà un chiffre
--     retouché.
--
--     Toutes NULLABLES, sans DEFAULT : NULL = pas lu (lignes écrites avant ce
--     ticket, ou champ que Google n'a pas rendu), jamais 0 (`CLAUDE.md` §7).
--     Les colonnes d'avant restent NOT NULL DEFAULT 0 : d'autres lecteurs en
--     dépendent. Tant que cette section n'est pas jouée, la récolte Google qui
--     écrit ces colonnes échoue (PGRST204) et la page Google ne se lit pas :
--     la jouer AVANT le déploiement et avant le passage du worker.
--
--     Ajout seul. RLS déjà posée (table de la liste 15.1).
-- ============================================================================

ALTER TABLE public.google_ads_insights
    ADD COLUMN IF NOT EXISTS advertising_channel_type text DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS conversions_value        numeric DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS all_conversions          numeric DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS view_through_conversions numeric DEFAULT NULL;


-- ============================================================================
-- 27) Instagram — les stories (`.scratch/instagram-stories/spec.md` § La
--     base ; ticket 01 de `.scratch/instagram-stories/tickets/`). La section
--     26 vit sur la branche `meta/objectif-et-compte`.
--
--     Une story disparaît à 24 h : le job horaire
--     (`.github/workflows/instagram-stories.yml`) la garde à son arrivée,
--     copie sa vignette, et relève ses chiffres à chaque passage dès 20 h de
--     vie. Le relevé ÉCRASE le précédent — une story n'a qu'un relevé final,
--     pris entre 20 h et 24 h, daté par `releve_a` et `age_heures`.
--
--     · instagram_stories — clé (user_id, story_id) : deux connexions peuvent
--       porter le même compte Instagram (constaté le 2026-11-25), chaque
--       `user_id` a ses lignes, comme pour les posts. `story_id` en text : un
--       identifiant de Meta est une chaîne, rien n'oblige à le lire en
--       nombre. Chiffres en bigint, tous NULLABLES : NULL = non rendu (story
--       sous 5 spectateurs, jamais relue, métrique refusée), jamais 0. Pas de
--       colonne `replies` : 0 pour une story créée en Europe (essai réel du
--       2026-11-25, `.scratch/instagram-stories/issues/02`).
--     · instagram_compte_jours.reach_story / interactions_story — la part
--       `STORY` de la portée et des interactions du compte, que le relevé
--       quotidien lit déjà ventilées par `media_product_type` (comme
--       `reach_ad`). NULL = part absente de la ventilation ce jour-là.
--     · Bucket PRIVÉ `instagram-stories`, chemin `{user_id}/{story_id}.jpg` :
--       la page lit par URL signée. Privé, contrairement à `post-images` et
--       `ad-creatives` : une story est faite pour disparaître, la garder
--       lisible par quiconque connaît l'URL irait contre ce que le client a
--       publié.
--
--     Ajout seul, aucun DROP ni DELETE. RLS : lecture par `a_acces(user_id)`
--     sur la table, et sur `storage.objects` du bucket par le premier
--     segment du chemin ; AUCUNE politique d'écriture, seul le worker (clé
--     service) écrit. Hors de la liste 15.1 pour la même raison que la
--     section 23 (elle poserait `partage_insert/update/delete`), et les
--     politiques ne s'appellent pas `partage_*` (contrôle A inchangé).
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.instagram_stories (
    user_id            uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    story_id           text        NOT NULL,
    publiee_a          timestamptz NOT NULL,
    media_type         text,
    permalink          text,
    -- NULL = aucune vignette : ni `media_url` ni `thumbnail_url` rendus, ou
    -- téléchargement raté pendant toute la vie de la story.
    image_path         text,
    vue_le             timestamptz NOT NULL DEFAULT now(),
    -- NULL = jamais relue à 20 h de vie ou plus.
    releve_a           timestamptz,
    age_heures         numeric,
    reach              bigint,
    views              bigint,
    shares             bigint,
    total_interactions bigint,
    follows            bigint,
    profile_visits     bigint,
    link_clicks        bigint,
    nav_tap_forward    bigint,
    nav_tap_back       bigint,
    nav_tap_exit       bigint,
    nav_swipe_forward  bigint,
    PRIMARY KEY (user_id, story_id)
);

-- La page lit les stories d'un compte par jour de publication.
CREATE INDEX IF NOT EXISTS idx_instagram_stories_user_publiee
    ON public.instagram_stories (user_id, publiee_a);

ALTER TABLE public.instagram_compte_jours
    ADD COLUMN IF NOT EXISTS reach_story        bigint DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS interactions_story bigint DEFAULT NULL;

ALTER TABLE public.instagram_stories ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_policies
                   WHERE schemaname = 'public' AND tablename = 'instagram_stories'
                     AND policyname = 'ig_stories_select_acces') THEN
        CREATE POLICY "ig_stories_select_acces" ON public.instagram_stories
            FOR SELECT TO authenticated
            USING (public.a_acces(user_id));
    END IF;
END $$;

-- DO NOTHING et pas DO UPDATE : rejouer ce fichier ne change jamais un bucket
-- réglé à la main depuis.
INSERT INTO storage.buckets (id, name, public)
VALUES ('instagram-stories', 'instagram-stories', false)
ON CONFLICT (id) DO NOTHING;

-- Le premier segment du chemin est le `user_id` du propriétaire. Le CASE
-- garde le transtypage : un chemin dont le premier segment n'est pas un uuid
-- ferait lever `::uuid` — et faire échouer la lecture du bucket entier — au
-- lieu de refuser la ligne.
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_policies
                   WHERE schemaname = 'storage' AND tablename = 'objects'
                     AND policyname = 'ig_stories_images_select_acces') THEN
        CREATE POLICY "ig_stories_images_select_acces" ON storage.objects
            FOR SELECT TO authenticated
            USING (
                bucket_id = 'instagram-stories'
                AND CASE
                        WHEN (storage.foldername(name))[1]
                             ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
                        THEN public.a_acces(((storage.foldername(name))[1])::uuid)
                        ELSE false
                    END
            );
    END IF;
END $$;

-- ============================================================================
-- 31) LE PLAN BUDGET — budget_postes et budget_rangements. Voir
--     031_les_postes_du_plan_budget.sql (source de vérité, même contenu ; son
--     en-tête dit pourquoi chaque contrainte vit dans la base). Ticket 01 de
--     `.scratch/budget/tickets/`.
--
--     Un Poste (nom, Allocation, dates saisies) dans le plan d'une année, et
--     les Campagnes réelles qui y sont rangées — une Campagne dans un seul
--     Poste par année, refusé par la base. Aucune date de Campagne écrite ici.
--     L'Enveloppe reste dans channel_budgets (section 3ter).
--
--     Ajout seul, aucun DROP ni DELETE. RLS : lecture `a_acces`, écriture
--     `peut_editer`, politiques nommées `budget_*` et hors de la liste 15.1
--     (cette section passe après la 15, qui ne les trouverait pas au premier
--     passage ; le contrôle A compte les `partage_*`).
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

-- ============================================================================
-- 31 bis) LES CAMPAGNES MISES DE CÔTÉ — un rangement sans Poste.
--
--     David, 2026-12-09 : les vieilles campagnes (année passée, sans fin,
--     désactivées) encombrent les Non rangées. Il veut un module repliable
--     « anciennes campagnes / à trier plus tard » où les mettre, sans les
--     perdre. Ticket `.scratch/budget/tickets/05`.
--
--     POURQUOI DANS budget_rangements ET PAS UNE TABLE À PART : une campagne
--     est dans UN SEUL endroit — un Poste OU de côté. L'unicité
--     `budget_rangements_une_fois_uq` le garantit déjà ; deux tables
--     demanderaient un déclencheur pour l'interdire d'être aux deux.
--
--     `poste_id` NULL = mise de côté. La clé étrangère composite
--     (poste_id, user_id, annee) est en MATCH SIMPLE : une ligne dont
--     `poste_id` est NULL n'est pas vérifiée, et le CASCADE d'un Poste
--     supprimé ne la touche pas. RLS, politiques et garde-fou de la section 31
--     valent pour elle sans changement.
--
--     Ce bloc ne fait qu'ASSOUPLIR une contrainte : aucune ligne touchée,
--     rejouable (DROP NOT NULL sur une colonne déjà nullable ne fait rien).
-- ============================================================================

ALTER TABLE public.budget_rangements ALTER COLUMN poste_id DROP NOT NULL;

COMMENT ON COLUMN public.budget_rangements.poste_id IS
    'NULL = campagne mise de côté (hors des Postes, dépense toujours comptée dans l''Enveloppe).';

-- ============================================================================
-- CONTRÔLE — juste avant la toute fin du fichier. Un `NOTIFY pgrst, 'reload
-- schema'` la suit (voir la note en toute fin de fichier) : ce n'est donc PLUS
-- la dernière instruction, et le SQL editor de Supabase n'affiche que le
-- résultat de la toute dernière instruction jouée. Rejouer le fichier en
-- entier affichera « Success. No rows returned », pas ce tableau. Pour le
-- voir, sélectionne uniquement ce bloc (du `WITH attendu` ci-dessous jusqu'au
-- `ORDER BY` qui le termine) et exécute cette sélection seule
-- (Cmd/Ctrl+Entrée) — APRÈS avoir joué le fichier complet, jamais avant : lue
-- trop tôt, sur une base où tout n'est pas encore installé, elle remonte des
-- ✗ normaux (rien n'a de raison d'être là) qui n'ont rien à voir avec un
-- échec. C'est seulement une fois le fichier entier rejoué que ces mêmes ✗
-- deviennent le signal utile.
--
-- Ce qui manque remonte EN HAUT du tableau. Si la première ligne dit « ✓ »,
-- il ne manque rien. Rien à interpréter, rien à comparer à la main.
--
-- Trois familles dans le même tableau :
--   table / colonne / fonction — ce que ce fichier installe
--   sécurité                   — les jetons ne sont lisibles par aucun invité
--   réglage                    — les défauts qui, absents, échouent en silence
-- ============================================================================

WITH attendu(kind, obj, col) AS (VALUES
    -- ── Tables supposées déjà là (posées à la main avant les migrations) ────
    ('t', 'profiles',                 NULL::text),
    ('t', 'connected_accounts',       NULL),
    ('t', 'instagram_organic_posts',  NULL),
    ('t', 'followers_history',        NULL),
    -- ── Tables installées par ce fichier ───────────────────────────────────
    ('t', 'meta_ads_insights',        NULL),
    ('t', 'meta_campaign_config',     NULL),
    ('t', 'google_ads_insights',      NULL),
    ('t', 'google_campaign_config',   NULL),
    ('t', 'google_ads_ad_insights',   NULL),
    ('t', 'meta_ads_creatives',       NULL),   -- §0bis
    ('t', 'meta_ads_creative_assets', NULL),   -- §0bis
    ('t', 'ga4_insights',             NULL),
    ('t', 'ga4_events',               NULL),
    ('t', 'channel_budgets',          NULL),
    ('t', 'weekly_reports',           NULL),
    ('t', 'dashboard_members',        NULL),
    ('t', 'platform_budgets',         NULL),
    ('t', 'platform_changes',         NULL),
    ('t', 'fetch_progress',           NULL),   -- §14ter
    ('t', 'couverture_recolte',       NULL),   -- §14septies
    ('t', 'conversion_categories',    NULL),   -- §14quinquies
    ('t', 'ga4_event_categories',     NULL),   -- §14quinquies
    -- ── Colonnes : chacune est une fonctionnalité qui, sinon, refuse de ─────
    --    s'enregistrer avec un message d'erreur
    ('c', 'profiles',                 'objectif'),             -- §3
    ('c', 'profiles',                 'business_type'),        -- §7
    ('c', 'profiles',                 'budget_range'),         -- §7
    ('c', 'profiles',                 'time_budget'),          -- §7
    ('c', 'profiles',                 'frustration'),          -- §7
    ('c', 'profiles',                 'ga4_event_catalog'),    -- §14bis
    ('c', 'connected_accounts',       'provider'),             -- §4
    ('c', 'connected_accounts',       'google_refresh_token'), -- §4
    ('c', 'connected_accounts',       'google_customer_id'),   -- §4
    ('c', 'connected_accounts',       'ga4_property_id'),      -- §4
    ('c', 'connected_accounts',       'a_reconnecter_depuis'), -- §4bis
    ('c', 'connected_accounts',       'a_reconnecter_raison'), -- §4bis
    ('c', 'ga4_insights',             'campaign'),             -- §2
    ('c', 'meta_campaign_config',     'effective_status'),     -- §0
    ('c', 'meta_campaign_config',     'campaign_id'),          -- §0
    ('c', 'meta_ads_insights',        'campaign_id'),          -- §0
    ('c', 'meta_ads_insights',        'adset_id'),             -- §0
    ('c', 'meta_ads_insights',        'attribution_setting'),  -- §0
    ('c', 'meta_ads_insights',        'results'),              -- §0
    ('c', 'meta_campaign_config',     'start_date'),           -- §16
    ('c', 'meta_campaign_config',     'end_date'),             -- §16
    ('c', 'google_campaign_config',   'start_date'),           -- §16
    ('c', 'google_campaign_config',   'end_date'),             -- §16
    ('c', 'instagram_organic_posts',  'permalink'),            -- §22
    ('c', 'instagram_organic_posts',  'media_product_type'),   -- §22
    ('t', 'instagram_post_releves',   NULL),                   -- §23
    ('t', 'instagram_compte_jours',   NULL),                   -- §23
    ('t', 'instagram_compte_periodes', NULL),                  -- §23
    ('c', 'instagram_organic_posts',  'shares'),               -- §23
    ('c', 'instagram_organic_posts',  'profile_visits'),       -- §23
    ('c', 'instagram_organic_posts',  'avg_watch_time'),       -- §23
    ('c', 'instagram_organic_posts',  'releve_a'),             -- §23
    ('c', 'instagram_organic_posts',  'booste_vu_le'),         -- §23
    ('c', 'connected_accounts',       'relecture_instagram_le'), -- §23
    ('c', 'connected_accounts',       'rattrapage_instagram_curseur'), -- §23
    ('c', 'connected_accounts',       'rattrapage_instagram_fini_le'), -- §23
    ('c', 'connected_accounts',       'premier_passage_instagram_le'), -- §23
    ('c', 'google_ads_insights',      'advertising_channel_type'), -- §25
    ('c', 'google_ads_insights',      'conversions_value'),    -- §25
    ('c', 'google_ads_insights',      'all_conversions'),      -- §25
    ('c', 'google_ads_insights',      'view_through_conversions'), -- §25
    ('t', 'google_ads_conversion_actions',    NULL),           -- §3quater
    ('t', 'google_ads_conversions_by_action', NULL),           -- §3quater
    ('c', 'google_ads_conversion_actions',    'always_use_default_value'), -- §3quater
    ('c', 'google_ads_conversion_actions',    'default_value'),            -- §3quater
    ('t', 'google_ads_asset_group_insights',  NULL),           -- §3quinquies
    ('c', 'google_ads_asset_group_insights',  'asset_group_id'),    -- §3quinquies
    ('c', 'google_ads_asset_group_insights',  'conversions_value'), -- §3quinquies
    ('t', 'google_ads_search_terms',          NULL),                     -- §3sexies
    ('c', 'google_ads_search_terms',          'search_term'),            -- §3sexies
    ('c', 'google_ads_search_terms',          'keyword_text'),           -- §3sexies
    ('c', 'google_ads_search_terms',          'search_term_match_type'), -- §3sexies
    ('t', 'google_ads_keywords',              NULL),                     -- §30
    ('c', 'google_ads_keywords',              'criterion_id'),           -- §30
    ('c', 'google_ads_keywords',              'keyword_match_type'),     -- §30
    ('t', 'google_ads_search_term_clusters',  NULL),                     -- §3septies
    ('c', 'google_ads_search_term_clusters',  'category_label'),         -- §3septies
    ('c', 'google_ads_search_term_clusters',  'terms'),                  -- §3septies
    ('c', 'google_ads_search_term_clusters',  'window_end'),             -- §3septies
    ('t', 'google_ads_term_positions',        NULL),                     -- §32
    ('c', 'google_ads_term_positions',        'term'),                   -- §32
    ('c', 'google_ads_term_positions',        'window_end'),             -- §32
    ('t', 'google_ads_ad_contents',           NULL),                     -- §3octies
    ('c', 'google_ads_ad_contents',           'final_urls'),             -- §3octies
    ('c', 'google_ads_ad_contents',           'elements'),               -- §3octies
    ('t', 'vues_enregistrees',                NULL),                     -- §3nonies
    ('c', 'vues_enregistrees',                'params'),                 -- §3nonies
    ('c', 'vues_enregistrees',                'par_defaut'),             -- §3nonies
    ('t', 'instagram_stories',                NULL),                     -- §27
    ('c', 'instagram_stories',                'link_clicks'),            -- §27
    ('c', 'instagram_stories',                'nav_tap_forward'),        -- §27
    ('c', 'instagram_compte_jours',           'reach_story'),            -- §27
    ('c', 'instagram_compte_jours',           'interactions_story'),     -- §27
    ('b', 'instagram-stories',                NULL),                     -- §27, privé
    ('t', 'budget_postes',                    NULL),                     -- §31
    ('t', 'budget_rangements',                NULL),                     -- §31
    ('f', 'public.budget_plan_garde()',       NULL),                     -- §31

    ('t', 'google_campaign_objectives',       NULL),                     -- §33
    ('c', 'google_campaign_objectives',       'objectif'),               -- §33
    ('t', 'google_keyword_roles',             NULL),                     -- §33
    ('c', 'google_keyword_roles',             'keyword_match_type'),     -- §33
    ('c', 'google_keyword_roles',             'role'),                   -- §33
    -- ── Fonctions ──────────────────────────────────────────────────────────
    ('f', 'public.set_updated_at()',       NULL),
    ('f', 'public.google_choix_garde()',   NULL),   -- §33
    ('f', 'public.a_acces(uuid)',          NULL),   -- §12
    ('f', 'public.peut_editer(uuid)',      NULL)    -- §12
),
catalogue AS (
    SELECT
        CASE a.kind WHEN 't' THEN 'table'
                    WHEN 'c' THEN 'colonne'
                    WHEN 'b' THEN 'bucket'
                    ELSE          'fonction' END        AS famille,
        a.obj || coalesce('.' || a.col, '')             AS objet,
        CASE
            -- Un bucket n'est pas une table : testé AVANT `to_regclass`. Il
            -- doit exister ET rester privé (section 27).
            WHEN a.kind = 'b' THEN
                CASE WHEN NOT EXISTS (SELECT 1 FROM storage.buckets b WHERE b.id = a.obj)
                     THEN '✗ BUCKET ABSENT'
                     WHEN EXISTS (SELECT 1 FROM storage.buckets b WHERE b.id = a.obj AND b.public)
                     THEN '✗ BUCKET PUBLIC — il doit être privé'
                     ELSE '✓' END
            WHEN a.kind = 'f' THEN
                CASE WHEN to_regprocedure(a.obj) IS NOT NULL
                     THEN '✓' ELSE '✗ FONCTION ABSENTE' END
            WHEN to_regclass('public.' || a.obj) IS NULL THEN '✗ TABLE ABSENTE'
            WHEN a.kind = 't' THEN '✓'
            WHEN EXISTS (SELECT 1 FROM information_schema.columns c
                         WHERE c.table_schema = 'public'
                           AND c.table_name   = a.obj
                           AND c.column_name  = a.col) THEN '✓'
            ELSE '✗ COLONNE ABSENTE'
        END                                             AS etat
    FROM attendu a
),
securite AS (
    SELECT 'sécurité'::text,
           'connected_accounts — aucune politique de partage'::text,
           CASE WHEN EXISTS (
                    SELECT 1 FROM pg_policies
                    WHERE schemaname = 'public' AND tablename = 'connected_accounts'
                      AND (coalesce(qual, '') || ' ' || coalesce(with_check, ''))
                          ~ '(a_acces|peut_editer)')
                THEN '✗ FUITE DE JETONS — un invité lit connected_accounts'
                ELSE '✓' END
    UNION ALL
    SELECT 'sécurité',
           'connected_accounts — RLS active',
           CASE WHEN coalesce((SELECT c.relrowsecurity FROM pg_class c
                               WHERE c.oid = to_regclass('public.connected_accounts')), false)
                THEN '✓' ELSE '✗ RLS ÉTEINTE SUR LA TABLE DES JETONS' END
    UNION ALL
    SELECT 'sécurité',
           'profiles — aucun jeton (cette table EST partagée)',
           CASE WHEN EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_schema = 'public' AND table_name = 'profiles'
                      AND column_name ~ '(token|secret|refresh)')
                THEN '✗ UN JETON TRAÎNE SUR profiles, LU PAR LES INVITÉS'
                ELSE '✓' END
    UNION ALL
    SELECT 'réglage',
           'profiles.fetch_schedule — défaut ''Monday''',
           CASE WHEN coalesce((SELECT column_default FROM information_schema.columns
                               WHERE table_schema = 'public' AND table_name = 'profiles'
                                 AND column_name = 'fetch_schedule'), '') LIKE '%Monday%'
                THEN '✓' ELSE '✗ sans défaut, un profil n''est jamais récolté' END
)
SELECT famille, objet, etat
FROM (SELECT * FROM catalogue UNION ALL SELECT * FROM securite) r(famille, objet, etat)
ORDER BY (etat = '✓'), famille, objet;

-- ============================================================================
-- FIN — la dernière section de FOND du fichier (tables, policies, contrôle).
-- Ce qui suit n'installe plus rien : deux requêtes de contrôle annexes, à
-- lancer à part (A et B ci-dessous), puis un unique `NOTIFY pgrst, 'reload
-- schema'` exécutable, tout en bas du fichier — voir la note qui l'accompagne.
--
-- Deux contrôles qui ne tiennent pas dans le tableau ci-dessus, à lancer à part
-- le jour où le partage d'équipe pose question :
--
--   A) Ce que l'invité peut lire — doit lister les 27 tables de la section 15.
--      (Mesuré le 2026-10-03 sur un PostgreSQL local, après l'arrivée de
--      meta_ads_creatives et meta_ads_creative_assets : 19 tables distinctes
--      portent une politique `partage_*`. Le ticket 03 Google Ads en ajoute
--      deux — google_ads_conversion_actions, google_ads_conversions_by_action —
--      d'où 21 ; le ticket 05 ajoute google_ads_asset_group_insights, d'où
--      22 ; le ticket 09 ajoute google_ads_search_terms, d'où 23 ; le ticket
--      10 ajoute google_ads_search_term_clusters, d'où 24 ; le ticket 08
--      ajoute google_ads_ad_contents, d'où 25 ; les vues enregistrées
--      ajoutent vues_enregistrees, d'où 26 ; le ticket 14 ajoute
--      google_ads_keywords, d'où 27 — compté sur la liste, pas mesuré sur
--      une base.)
--      SELECT tablename, policyname FROM pg_policies
--      WHERE schemaname = 'public' AND policyname LIKE 'partage_%'
--      ORDER BY tablename, policyname;
--
--   B) Les tables qu'un invité NE voit PAS. Attendu : connected_accounts
--      (volontaire) et dashboard_members (règle propre dm_select). Les tables de l'ancien
--      Streamlit sont parties (`995_supprimer_les_tables_ia.sql`).
--      Toute AUTRE ligne est un module que l'invité verra vide :
--      SELECT c.relname
--      FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
--      WHERE n.nspname = 'public' AND c.relkind = 'r'
--        AND EXISTS (SELECT 1 FROM information_schema.columns
--                    WHERE table_schema = 'public' AND table_name = c.relname
--                      AND column_name IN ('user_id', 'id'))
--        AND NOT EXISTS (SELECT 1 FROM pg_policies p
--                        WHERE p.schemaname = 'public' AND p.tablename = c.relname
--                          AND p.cmd IN ('SELECT', 'ALL')
--                          AND coalesce(p.qual, '') ~ 'a_acces')
--      ORDER BY 1;
-- ============================================================================

-- Supabase recharge normalement le cache de schéma de PostgREST après un DDL
-- passé par le SQL editor — sans ça, aucune des tables de ce fichier ne
-- répondrait jamais en REST, alors qu'elles le font toutes aujourd'hui. Mais
-- ce rechargement automatique n'est pas garanti instantané ni infaillible :
-- s'il prend du retard ou ne se déclenche pas pour une table neuve (ex.
-- fetch_progress, créée section 14ter), elle peut répondre PGRST205 (« table
-- introuvable ») côté API alors qu'elle existe bien en base — et ça vaut pour
-- TOUTE requête REST vers cette table, écriture comme lecture, y compris avec
-- la clé service_role : cette clé fait sauter la RLS, pas ce cache. Voir le
-- commentaire détaillé en fin de `fetch_progress.sql` pour le symptôme que ça
-- produit côté écran. NOTIFY force ce rechargement explicitement, en secours —
-- commande standard, non destructive.
NOTIFY pgrst, 'reload schema';
