-- Fiche fidèle à la fonction de permission professeur-joueur présente en production.
-- Déployée uniquement dans le laboratoire PostgreSQL jetable de Calculs mélangés.
CREATE OR REPLACE FUNCTION public.connect_teacher_player_free_v1(p_student uuid, p_class uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 SELECT EXISTS(SELECT 1 FROM public.connect_teacher_players t
 JOIN public.connect_students s ON s.id=t.student_id AND s.archived_at IS NULL
 JOIN public.connect_class_permissions cp ON cp.teacher_id=t.teacher_id AND cp.can_manage
 WHERE t.student_id=p_student AND (p_class IS NULL OR cp.class_id=p_class))
$function$;
