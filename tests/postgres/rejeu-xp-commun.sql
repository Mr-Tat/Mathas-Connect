-- Test isolé après les recettes Abaque : aucun élève réel.
BEGIN;
CREATE TABLE IF NOT EXISTS public.connect_xp_survival_legacy_offsets_v1(student_id uuid,app_key text,points integer,PRIMARY KEY(student_id,app_key));
DO $test$
DECLARE p uuid:=gen_random_uuid(); t uuid:=gen_random_uuid(); cls uuid:='4bf3400d-a315-4ea4-a2f3-afaca24dc9b9'; k text; result jsonb;
BEGIN
 INSERT INTO public.connect_students(id,display_name) VALUES(p,'Fictif rejeu commun');
 INSERT INTO public.connect_enrollments(id,student_id,class_id) VALUES(gen_random_uuid(),p,cls);
 INSERT INTO public.connect_class_permissions(teacher_id,class_id,can_manage) VALUES(t,cls,true);
 FOREACH k IN ARRAY ARRAY['addition-ecrite-simple','addition-ecrite-multiple','multiplication-ecrite-simple','soustraction-ecrite-simple'] LOOP
  INSERT INTO public.connect_xp_award_rules(app_key,award_key,points) VALUES(k,'sudden:5',20),(k,'sudden:5:half',10),(k,'sudden:5:complement',10)
  ON CONFLICT(app_key,award_key) DO UPDATE SET points=excluded.points;
  INSERT INTO public.connect_states(student_id,app_key,schema_version,state_data) VALUES(p,k,1,'{"threeLives":[5,0,0],"sudden":[0,0,0]}');
  result:=public.connect_xp_sync_v2(p,k,false);IF (result->>'delta')::int<>10 THEN RAISE EXCEPTION 'CE initial % %',k,result;END IF;
  UPDATE public.connect_xp_milestones SET achieved_at=now()-interval '1 day' WHERE student_id=p AND app_key=k;
  INSERT INTO public.connect_parcours_current(student_id,app_key,parcours_number,repeat_xp,started_at) VALUES(p,k,2,true,now());
  UPDATE public.connect_states SET state_data='{"threeLives":[0,0,0],"sudden":[5,0,0]}' WHERE student_id=p AND app_key=k;
  result:=public.connect_xp_sync_v2(p,k,false);IF (result->>'delta')::int<>20 THEN RAISE EXCEPTION 'CE old half plus new complement % %',k,result;END IF;
  result:=public.connect_xp_sync_v2(p,k,false);IF (result->>'delta')::int<>0 THEN RAISE EXCEPTION 'CE duplicate % %',k,result;END IF;
 END LOOP;
 k:='melange-calculs-ecrits';
 INSERT INTO public.connect_xp_award_rules(app_key,award_key,points) VALUES(k,'sudden:5',20) ON CONFLICT(app_key,award_key) DO UPDATE SET points=excluded.points;
 INSERT INTO public.connect_states(student_id,app_key,schema_version,state_data) VALUES(p,k,1,'{"quarterEligible":{"thresholds":{"threeLives":{"0":{"5":true}}}}}');
 result:=public.connect_mixed_xp_sync_v1(p,k,false);IF (result->>'delta')::int<>3 THEN RAISE EXCEPTION 'mixed initial eighth %',result;END IF;
 PERFORM public.connect_mixed_restart_one_v1(t,cls,p,k,true);
 UPDATE public.connect_states SET state_data='{"eligible":{"thresholds":{"sudden":{"0":{"5":true}}}}}' WHERE student_id=p AND app_key=k;
 result:=public.connect_mixed_xp_sync_v1(p,k,false);IF (result->>'delta')::int<>20 THEN RAISE EXCEPTION 'mixed old eighth + complement %',result;END IF;
 result:=public.connect_mixed_xp_sync_v1(p,k,false);IF (result->>'delta')::int<>0 THEN RAISE EXCEPTION 'mixed duplicate %',result;END IF;
 PERFORM public.connect_mixed_restart_one_v1(t,cls,p,k,true);
 UPDATE public.connect_states SET state_data='{"eligible":{"thresholds":{"threeLives":{"0":{"5":true}}}}}' WHERE student_id=p AND app_key=k;
 result:=public.connect_mixed_xp_sync_v1(p,k,false);IF (result->>'delta')::int<>10 THEN RAISE EXCEPTION 'mixed replay half %',result;END IF;
 UPDATE public.connect_states SET state_data='{"eligible":{"thresholds":{"sudden":{"0":{"5":true}}}}}' WHERE student_id=p AND app_key=k;
 result:=public.connect_mixed_xp_sync_v1(p,k,false);IF (result->>'delta')::int<>10 THEN RAISE EXCEPTION 'mixed replay complement %',result;END IF;
 RAISE NOTICE 'OK: 4 CE + Mélange, tranches et rejeu';
END $test$;
ROLLBACK;
