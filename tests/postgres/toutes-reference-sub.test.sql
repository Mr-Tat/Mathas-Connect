BEGIN;
DO $test$
DECLARE p uuid:='a1000000-0000-4000-8000-000000000001'; c uuid:='4bf3400d-a315-4ea4-a2f3-afaca24dc9b9'; proof jsonb;
BEGIN
 INSERT INTO public.connect_classes(id) VALUES(c) ON CONFLICT DO NOTHING;
 INSERT INTO public.connect_students(id,display_name) VALUES(p,'Fictif Toutes');
 INSERT INTO public.connect_enrollments(student_id,class_id) VALUES(p,c);
 BEGIN
  PERFORM public.connect_objective_record_school_sub_issue_extended_v1(p,c,'hard-sudden',1,'addBottom');
  RAISE EXCEPTION 'TEST hard unexpectedly unlocked';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE '%school_mode_locked%' THEN RAISE; END IF; END;
 proof:=public.connect_objective_record_school_sub_issue_classic_v1(p,c,1,4,'addBottom');
 IF proof->>'sessionId' IS NULL THEN RAISE EXCEPTION 'missing school proof %',proof;END IF;
END $test$;
ROLLBACK;
