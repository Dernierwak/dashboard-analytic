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
