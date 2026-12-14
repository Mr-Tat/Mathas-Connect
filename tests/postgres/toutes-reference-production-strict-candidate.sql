-- Candidate for production ONLY: reviewed against LIVE function definitions on 2026-12-14.
-- NOT a migration yet. Do not apply before approval and coordinated release.
-- No fixture fallback. Entire patch is one atomic statement. No student, score, XP,
-- visibility, category, enrollment or teacher permission changes. Existing ACLs preserved.
DO $patch$
DECLARE
  original text;
  revised text;
  f regprocedure;
  changed_rows integer;
BEGIN

  f := 'public.connect_objective_record_school_class_allowed_v1(uuid)'::regprocedure;
  original := pg_get_functiondef(f);
  IF md5(original) IS DISTINCT FROM '91c582083e5fc2303f471e74db793019' THEN
    RAISE EXCEPTION 'Unexpected LIVE function definition: %', f;
  END IF;
  IF (SELECT proacl::text FROM pg_proc WHERE oid=f) IS DISTINCT FROM '{postgres=X/postgres,service_role=X/postgres}' THEN
    RAISE EXCEPTION 'Unexpected LIVE ACL: %', f;
  END IF;
  revised := original;
  IF (length(revised)-length(replace(revised,'AND p_class <> ''4bf3400d-a315-4ea4-a2f3-afaca24dc9b9''::uuid','')))/length('AND p_class <> ''4bf3400d-a315-4ea4-a2f3-afaca24dc9b9''::uuid') <> 1 THEN
    RAISE EXCEPTION 'Unexpected guard count: %', f;
  END IF;
  revised := replace(revised,'AND p_class <> ''4bf3400d-a315-4ea4-a2f3-afaca24dc9b9''::uuid','');
  EXECUTE revised;
  IF (SELECT proacl::text FROM pg_proc WHERE oid=f) IS DISTINCT FROM '{postgres=X/postgres,service_role=X/postgres}' THEN
    RAISE EXCEPTION 'Unexpected ACL after patch: %', f;
  END IF;

  f := 'public.connect_objective_record_school_mul_issue_classic_v1(uuid,uuid,integer,integer,integer[])'::regprocedure;
  original := pg_get_functiondef(f);
  IF md5(original) IS DISTINCT FROM '2e8ebf5abaa4245a3f287d8d72ed4161' THEN
    RAISE EXCEPTION 'Unexpected LIVE function definition: %', f;
  END IF;
  IF (SELECT proacl::text FROM pg_proc WHERE oid=f) IS DISTINCT FROM '{postgres=X/postgres,service_role=X/postgres}' THEN
    RAISE EXCEPTION 'Unexpected LIVE ACL: %', f;
  END IF;
  revised := original;
  IF (length(revised)-length(replace(revised,'IF NOT public.connect_teacher_player_free_v1(p_student,p_class) AND p_class <> ''4bf3400d-a315-4ea4-a2f3-afaca24dc9b9''::uuid','')))/length('IF NOT public.connect_teacher_player_free_v1(p_student,p_class) AND p_class <> ''4bf3400d-a315-4ea4-a2f3-afaca24dc9b9''::uuid') <> 1 THEN
    RAISE EXCEPTION 'Unexpected guard count: %', f;
  END IF;
  revised := replace(revised,'IF NOT public.connect_teacher_player_free_v1(p_student,p_class) AND p_class <> ''4bf3400d-a315-4ea4-a2f3-afaca24dc9b9''::uuid','IF NOT public.connect_teacher_player_free_v1(p_student,p_class)');
  EXECUTE revised;
  IF (SELECT proacl::text FROM pg_proc WHERE oid=f) IS DISTINCT FROM '{postgres=X/postgres,service_role=X/postgres}' THEN
    RAISE EXCEPTION 'Unexpected ACL after patch: %', f;
  END IF;

  f := 'public.connect_objective_record_school_mul_issue_extended_v1(uuid,uuid,text,integer,integer[])'::regprocedure;
  original := pg_get_functiondef(f);
  IF md5(original) IS DISTINCT FROM '126135fb4bc8e9dcc39f658516b00bf2' THEN
    RAISE EXCEPTION 'Unexpected LIVE function definition: %', f;
  END IF;
  IF (SELECT proacl::text FROM pg_proc WHERE oid=f) IS DISTINCT FROM '{postgres=X/postgres,service_role=X/postgres}' THEN
    RAISE EXCEPTION 'Unexpected LIVE ACL: %', f;
  END IF;
  revised := original;
  IF (length(revised)-length(replace(revised,'IF NOT public.connect_teacher_player_free_v1(p_student,p_class) AND p_class <> ''4bf3400d-a315-4ea4-a2f3-afaca24dc9b9''::uuid','')))/length('IF NOT public.connect_teacher_player_free_v1(p_student,p_class) AND p_class <> ''4bf3400d-a315-4ea4-a2f3-afaca24dc9b9''::uuid') <> 1 THEN
    RAISE EXCEPTION 'Unexpected guard count: %', f;
  END IF;
  revised := replace(revised,'IF NOT public.connect_teacher_player_free_v1(p_student,p_class) AND p_class <> ''4bf3400d-a315-4ea4-a2f3-afaca24dc9b9''::uuid','IF NOT public.connect_teacher_player_free_v1(p_student,p_class)');
  EXECUTE revised;
  IF (SELECT proacl::text FROM pg_proc WHERE oid=f) IS DISTINCT FROM '{postgres=X/postgres,service_role=X/postgres}' THEN
    RAISE EXCEPTION 'Unexpected ACL after patch: %', f;
  END IF;

  f := 'public.connect_objective_record_school_sub_issue_extended_v1(uuid,uuid,text,integer,text)'::regprocedure;
  original := pg_get_functiondef(f);
  IF md5(original) IS DISTINCT FROM '5b29f2d383f70df0f5bebb976e1812c4' THEN
    RAISE EXCEPTION 'Unexpected LIVE function definition: %', f;
  END IF;
  IF (SELECT proacl::text FROM pg_proc WHERE oid=f) IS DISTINCT FROM '{postgres=X/postgres,service_role=X/postgres}' THEN
    RAISE EXCEPTION 'Unexpected LIVE ACL: %', f;
  END IF;
  revised := original;
  IF (length(revised)-length(replace(revised,'IF NOT public.connect_teacher_player_free_v1(p_student,p_class) AND p_class <> ''4bf3400d-a315-4ea4-a2f3-afaca24dc9b9''::uuid','')))/length('IF NOT public.connect_teacher_player_free_v1(p_student,p_class) AND p_class <> ''4bf3400d-a315-4ea4-a2f3-afaca24dc9b9''::uuid') <> 1 THEN
    RAISE EXCEPTION 'Unexpected guard count: %', f;
  END IF;
  revised := replace(revised,'IF NOT public.connect_teacher_player_free_v1(p_student,p_class) AND p_class <> ''4bf3400d-a315-4ea4-a2f3-afaca24dc9b9''::uuid','IF NOT public.connect_teacher_player_free_v1(p_student,p_class)');
  EXECUTE revised;
  IF (SELECT proacl::text FROM pg_proc WHERE oid=f) IS DISTINCT FROM '{postgres=X/postgres,service_role=X/postgres}' THEN
    RAISE EXCEPTION 'Unexpected ACL after patch: %', f;
  END IF;

  f := 'public.connect_milieu_subject_v2(uuid,uuid,boolean)'::regprocedure;
  original := pg_get_functiondef(f);
  IF md5(original) IS DISTINCT FROM '404c9948dea05a66be5846f223b4f24f' THEN
    RAISE EXCEPTION 'Unexpected LIVE function definition: %', f;
  END IF;
  IF (SELECT proacl::text FROM pg_proc WHERE oid=f) IS DISTINCT FROM '{postgres=X/postgres,service_role=X/postgres}' THEN
    RAISE EXCEPTION 'Unexpected LIVE ACL: %', f;
  END IF;
  revised := original;
  IF (length(revised)-length(replace(revised,'IF preset IS NULL THEN','')))/length('IF preset IS NULL THEN') <> 1 THEN
    RAISE EXCEPTION 'Unexpected guard count: %', f;
  END IF;
  revised := replace(revised,'IF preset IS NULL THEN','IF preset IS NULL AND p_class IS DISTINCT FROM ''4bf3400d-a315-4ea4-a2f3-afaca24dc9b9''::uuid THEN');
  EXECUTE revised;
  IF (SELECT proacl::text FROM pg_proc WHERE oid=f) IS DISTINCT FROM '{postgres=X/postgres,service_role=X/postgres}' THEN
    RAISE EXCEPTION 'Unexpected ACL after patch: %', f;
  END IF;

  f := 'public.connect_milieu_teacher_summary_v2(uuid,uuid)'::regprocedure;
  original := pg_get_functiondef(f);
  IF md5(original) IS DISTINCT FROM '5883d15465700e24eb7d5fcd6305e50c' THEN
    RAISE EXCEPTION 'Unexpected LIVE function definition: %', f;
  END IF;
  IF (SELECT proacl::text FROM pg_proc WHERE oid=f) IS DISTINCT FROM '{postgres=X/postgres,service_role=X/postgres}' THEN
    RAISE EXCEPTION 'Unexpected LIVE ACL: %', f;
  END IF;
  revised := original;
  IF (length(revised)-length(replace(revised,'(preset IS NOT NULL OR EXISTS(SELECT 1 FROM public.connect_milieu_approved','')))/length('(preset IS NOT NULL OR EXISTS(SELECT 1 FROM public.connect_milieu_approved') <> 1 THEN
    RAISE EXCEPTION 'Unexpected guard count: %', f;
  END IF;
  revised := replace(revised,'(preset IS NOT NULL OR EXISTS(SELECT 1 FROM public.connect_milieu_approved','(p_class = ''4bf3400d-a315-4ea4-a2f3-afaca24dc9b9''::uuid OR preset IS NOT NULL OR EXISTS(SELECT 1 FROM public.connect_milieu_approved');
  EXECUTE revised;
  IF (SELECT proacl::text FROM pg_proc WHERE oid=f) IS DISTINCT FROM '{postgres=X/postgres,service_role=X/postgres}' THEN
    RAISE EXCEPTION 'Unexpected ACL after patch: %', f;
  END IF;

  f := 'public.connect_milieu_restart_v2(uuid,uuid,text,text,boolean,jsonb)'::regprocedure;
  original := pg_get_functiondef(f);
  IF md5(original) IS DISTINCT FROM '1572c05952cdba74a4529ee521a00869' THEN
    RAISE EXCEPTION 'Unexpected LIVE function definition: %', f;
  END IF;
  IF (SELECT proacl::text FROM pg_proc WHERE oid=f) IS DISTINCT FROM '{postgres=X/postgres,service_role=X/postgres}' THEN
    RAISE EXCEPTION 'Unexpected LIVE ACL: %', f;
  END IF;
  revised := original;
  IF (length(revised)-length(replace(revised,'IF preset IS NULL THEN','')))/length('IF preset IS NULL THEN') <> 1 THEN
    RAISE EXCEPTION 'Unexpected guard count: %', f;
  END IF;
  revised := replace(revised,'IF preset IS NULL THEN','IF preset IS NULL AND p_class IS DISTINCT FROM ''4bf3400d-a315-4ea4-a2f3-afaca24dc9b9''::uuid THEN');
  IF (length(revised)-length(replace(revised,'(preset IS NOT NULL OR EXISTS(SELECT 1 FROM public.connect_milieu_approved','')))/length('(preset IS NOT NULL OR EXISTS(SELECT 1 FROM public.connect_milieu_approved') <> 1 THEN
    RAISE EXCEPTION 'Unexpected guard count: %', f;
  END IF;
  revised := replace(revised,'(preset IS NOT NULL OR EXISTS(SELECT 1 FROM public.connect_milieu_approved','(p_class = ''4bf3400d-a315-4ea4-a2f3-afaca24dc9b9''::uuid OR preset IS NOT NULL OR EXISTS(SELECT 1 FROM public.connect_milieu_approved');
  EXECUTE revised;
  IF (SELECT proacl::text FROM pg_proc WHERE oid=f) IS DISTINCT FROM '{postgres=X/postgres,service_role=X/postgres}' THEN
    RAISE EXCEPTION 'Unexpected ACL after patch: %', f;
  END IF;

  UPDATE public.connect_abaque_classes SET pilot_only=false
  WHERE class_id='4bf3400d-a315-4ea4-a2f3-afaca24dc9b9'::uuid AND pilot_only=true;
  GET DIAGNOSTICS changed_rows=ROW_COUNT;
  IF changed_rows <> 1 THEN RAISE EXCEPTION 'Unexpected TEST Abaque row count: %', changed_rows; END IF;
END $patch$;
