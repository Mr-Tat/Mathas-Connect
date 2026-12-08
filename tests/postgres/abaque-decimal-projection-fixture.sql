-- Only the isolated PostgreSQL test fixture: same receipt class matcher as LIVE.
CREATE OR REPLACE FUNCTION public.connect_abaque_receipt_class_matches_v1(p_student uuid, p_event uuid, p_origin uuid, p_at timestamp with time zone, p_class uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 SELECT CASE WHEN p_origin IS NOT NULL THEN p_origin=p_class
 WHEN EXISTS(SELECT 1 FROM public.connect_projection_score_events e WHERE e.student_id=p_student AND e.app_key='abaque-longueurs' AND e.event_id=p_event)
 THEN EXISTS(SELECT 1 FROM public.connect_projection_score_events e WHERE e.student_id=p_student AND e.app_key='abaque-longueurs' AND e.event_id=p_event AND e.class_id=p_class)
 WHEN EXISTS(SELECT 1 FROM public.connect_teacher_players t WHERE t.student_id=p_student)
 THEN true
 ELSE (SELECT count(DISTINCT e.class_id)=1 AND coalesce(bool_or(e.class_id=p_class),false)
   FROM public.connect_enrollments e WHERE e.student_id=p_student AND e.joined_at<=p_at
    AND (e.left_at IS NULL OR e.left_at>p_at)) END;
$function$;
