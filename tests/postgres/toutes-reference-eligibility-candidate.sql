-- CANDIDAT : appliquer seulement après validation sur PostgreSQL jetable.
-- Pas de modification des profils, acquis, catégories ou autorisations.
CREATE OR REPLACE FUNCTION public.connect_objective_record_school_class_allowed_v1(p_class uuid)
 RETURNS boolean LANGUAGE sql STABLE SET search_path='' AS $check$
 SELECT p_class IS NOT NULL AND EXISTS(SELECT 1 FROM public.connect_classes WHERE id=p_class);
$check$;
REVOKE ALL ON FUNCTION public.connect_objective_record_school_class_allowed_v1(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.connect_objective_record_school_class_allowed_v1(uuid) TO service_role;
