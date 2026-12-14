-- CANDIDAT : supprimer uniquement les exemptions de progression du groupe TEST.
-- Le corps courant, les contrôles d'identité, les fonctions et leurs ACL sont préservés.
DO $patch$
DECLARE f regprocedure; def text; patched text;
 test_guard constant text:='p_class <> ''4bf3400d-a315-4ea4-a2f3-afaca24dc9b9''::uuid';
BEGIN
 FOREACH f IN ARRAY ARRAY['public.connect_objective_record_school_mul_issue_classic_v1(uuid,uuid,integer,integer,integer[])'::regprocedure,
 'public.connect_objective_record_school_mul_issue_extended_v1(uuid,uuid,text,integer,integer[])'::regprocedure] LOOP
  SELECT pg_get_functiondef(f) INTO def;
  IF strpos(def,'IF NOT public.connect_teacher_player_free_v1(p_student,p_class) AND '||test_guard)>0 THEN
   patched:=replace(def,'IF NOT public.connect_teacher_player_free_v1(p_student,p_class) AND '||test_guard,'IF NOT public.connect_teacher_player_free_v1(p_student,p_class)');
  ELSIF strpos(def,'IF '||test_guard)>0 THEN
   -- Ancien corps des fixtures historiques sans teacherFree. Ne pas altérer les autres contrôles.
   patched:=replace(def,'IF '||test_guard,'IF true');
  ELSE RAISE EXCEPTION 'missing_expected_test_progression_guard: %',f;
  END IF;
  IF patched=def THEN RAISE EXCEPTION 'no_progression_change: %',f; END IF;
  EXECUTE patched;
 END LOOP;
END $patch$;
