-- Disposable PostgreSQL, after historical regression checks.
BEGIN;
DO $test$
DECLARE p uuid:='77777777-7777-4777-8777-777777777777'; c uuid:='4bf3400d-a315-4ea4-a2f3-afaca24dc9b9'; q jsonb;
BEGIN
 INSERT INTO public.connect_students(id) VALUES(p);
 INSERT INTO public.connect_enrollments(student_id,class_id) VALUES(p,c);
 BEGIN
  PERFORM public.connect_objective_record_school_mul_issue_classic_v1(p,c,2,4,ARRAY[9]);
  RAISE EXCEPTION 'TEST_level_2_unlocked';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'school_mode_locked' THEN RAISE;END IF;END;
 BEGIN
  PERFORM public.connect_objective_record_school_mul_issue_extended_v1(p,c,'hard-sudden',1,ARRAY[2,3,4,5,6,7,8,9]);
  RAISE EXCEPTION 'TEST_hard_unlocked';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'school_mode_locked' THEN RAISE;END IF;END;
 q:=public.connect_objective_record_school_mul_issue_classic_v1(p,c,1,4,ARRAY[9]);
 IF q->>'sessionId' IS NULL THEN RAISE EXCEPTION 'reference_classic_denied';END IF;
 RAISE NOTICE 'Toutes: same initial multiplication locks and accessible level one PASS';
END $test$;
ROLLBACK;
