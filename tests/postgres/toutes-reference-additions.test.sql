-- Disposable only, after baseline school additions tests and candidate eligibility.
BEGIN;
DO $test$
DECLARE p uuid:='77777777-7777-4777-8777-777777777777'; c uuid:='4bf3400d-a315-4ea4-a2f3-afaca24dc9b9'; other uuid:='8fe170fa-9e8f-4e80-885a-b0ba68026f64'; app text; proof jsonb; ans jsonb; ack jsonb; dupe jsonb; sid uuid;
BEGIN
 INSERT INTO public.connect_classes(id) VALUES(c) ON CONFLICT DO NOTHING;
 INSERT INTO public.connect_students(id) VALUES(p);
 IF NOT public.connect_objective_record_school_class_allowed_v1(c) THEN RAISE EXCEPTION 'reference_class_denied';END IF;
 BEGIN
  PERFORM public.connect_objective_record_school_issue_add_v1(p,c,1,4);
  RAISE EXCEPTION 'unenrolled_test_profile_accepted';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'not_school_subject' THEN RAISE;END IF;END;
 INSERT INTO public.connect_enrollments(student_id,class_id) VALUES(p,c);
 FOREACH app IN ARRAY ARRAY['addition-ecrite-simple','addition-ecrite-multiple'] LOOP
  IF app='addition-ecrite-simple' THEN proof:=public.connect_objective_record_school_issue_add_v1(p,c,1,10);
  ELSE proof:=public.connect_objective_record_school_issue_multi_v1(p,c,1,10);END IF;
  sid:=(proof->>'sessionId')::uuid;
  ans:=public.test_school_addition_answers(proof->'questions',1,app);
  IF app='addition-ecrite-simple' THEN
   ack:=public.connect_objective_record_school_finish_add_v1(p,c,sid,ans);
   dupe:=public.connect_objective_record_school_finish_add_v1(p,c,sid,ans);
  ELSE
   ack:=public.connect_objective_record_school_finish_multi_v1(p,c,sid,ans);
   dupe:=public.connect_objective_record_school_finish_multi_v1(p,c,sid,ans);
  END IF;
  IF ack->>'proofVerified' IS DISTINCT FROM 'true' OR (ack->>'verifiedScore')::int<>10 OR (dupe#>>'{xp,delta}')::int<>0 THEN RAISE EXCEPTION 'reference_grade_failed: %',app;END IF;
  proof:=public.connect_objective_record_school_issue_extended_v1(p,c,app,'sudden',1);
  ans:=public.test_school_extended_answers(proof->'questions',1,ARRAY[1]);
  ack:=public.connect_objective_record_school_finish_extended_v1(p,c,app,(proof->>'sessionId')::uuid,ans);
  IF ack->>'proofVerified' IS DISTINCT FROM 'true' THEN RAISE EXCEPTION 'reference_extended_failed: %',app;END IF;
 END LOOP;
 BEGIN
  PERFORM public.connect_objective_record_school_issue_add_v1(p,other,1,4);
  RAISE EXCEPTION 'cross_class_accepted';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'not_school_subject' THEN RAISE;END IF;END;
 IF has_function_privilege('authenticated','public.connect_objective_record_school_class_allowed_v1(uuid)','EXECUTE') THEN RAISE EXCEPTION 'web_role_has_privilege';END IF;
 RAISE NOTICE 'Toutes: two classic and two extended school proofs, enrollment, isolation and replay PASS';
END $test$;
ROLLBACK;
