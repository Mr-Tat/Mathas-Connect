-- Reference class: retain enrollment, approved device, teacher identity, caps and visibility.
-- Only the historical extra per-app allowlist for TEST is retired.
DO $patch$
DECLARE f regprocedure; original text; revised text;
  test_id constant text := '4bf3400d-a315-4ea4-a2f3-afaca24dc9b9';
  old_filter constant text := '(preset IS NOT NULL OR EXISTS(SELECT 1 FROM public.connect_milieu_approved';
BEGIN
  FOREACH f IN ARRAY ARRAY[
    'public.connect_milieu_subject_v2(uuid,uuid,boolean)'::regprocedure,
    'public.connect_milieu_teacher_summary_v2(uuid,uuid)'::regprocedure,
    'public.connect_milieu_restart_v2(uuid,uuid,text,text,boolean,jsonb)'::regprocedure
  ] LOOP
    original := pg_get_functiondef(f);
    revised := original;
    IF f::text LIKE '%connect_milieu_subject_v2%' OR f::text LIKE '%connect_milieu_restart_v2%' THEN
      IF strpos(revised,'IF preset IS NULL THEN') = 0 THEN RAISE EXCEPTION 'Unexpected allowlist guard: %',f; END IF;
      revised := replace(revised,'IF preset IS NULL THEN',format('IF preset IS NULL AND p_class IS DISTINCT FROM %L::uuid THEN',test_id));
    END IF;
    IF f::text LIKE '%connect_milieu_teacher_summary_v2%' OR f::text LIKE '%connect_milieu_restart_v2%' THEN
      IF strpos(revised,old_filter) = 0 THEN RAISE EXCEPTION 'Unexpected roster guard: %',f; END IF;
      revised := replace(revised,old_filter,format('(p_class = %L::uuid OR preset IS NOT NULL OR EXISTS(SELECT 1 FROM public.connect_milieu_approved',test_id));
    END IF;
    IF revised = original THEN RAISE EXCEPTION 'No patch for %',f; END IF;
    EXECUTE revised;
  END LOOP;
END $patch$;
