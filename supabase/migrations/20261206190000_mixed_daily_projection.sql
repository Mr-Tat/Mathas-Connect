-- Restore the daily opt-in contract for Mixed only. No changes to points, XP, trophies or existing rows.
-- Shared capture: only the Mixed ticket lookup is added; other branches remain unchanged.
CREATE OR REPLACE FUNCTION public.connect_projection_mixed_share_improved_v1(p_student uuid, p_class uuid, p_app text, p_event uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE v_event public.connect_projection_score_events%ROWTYPE;
 v_since timestamptz;v_previous integer:=0;v_today integer:=0;v_points integer;
BEGIN
 IF p_student IS NULL OR p_class IS NULL OR p_event IS NULL
  OR p_app IS DISTINCT FROM 'melange-calculs-ecrits'
 THEN RETURN jsonb_build_object('ok',false,'error','invalid_score_event');END IF;
 -- Two concurrent proposals from the same player cannot both pass.
 PERFORM 1 FROM public.connect_students WHERE id=p_student AND archived_at IS NULL FOR UPDATE;
 IF NOT FOUND THEN RETURN jsonb_build_object('ok',false,'error','player_not_active');END IF;
 IF NOT EXISTS(SELECT 1 FROM public.connect_enrollments e WHERE
  e.student_id=p_student AND e.class_id=p_class AND e.left_at IS NULL)
 AND NOT EXISTS(SELECT 1 FROM public.connect_teacher_players tp
  JOIN public.connect_class_permissions cp ON cp.teacher_id=tp.teacher_id
  WHERE tp.student_id=p_student AND cp.class_id=p_class AND cp.can_manage=true)
 THEN RETURN jsonb_build_object('ok',false,'error','wrong_class');END IF;
 SELECT * INTO v_event FROM public.connect_projection_score_events
  WHERE student_id=p_student AND class_id=p_class AND app_key=p_app AND event_id=p_event;
 IF NOT FOUND OR EXISTS(SELECT 1 FROM public.connect_school_start_tickets t WHERE t.event_id=p_event AND t.student_id=p_student AND t.app_key=p_app AND t.class_id<>p_class) THEN RETURN jsonb_build_object('ok',false,'error','event_not_found');END IF;
 IF NOT EXISTS(SELECT 1 FROM public.connect_mixed_receipts mr
  WHERE mr.student_id=p_student AND mr.event_id=p_event)
 THEN RETURN jsonb_build_object('ok',false,'error','invalid_score_event');END IF;
 SELECT score_since INTO v_since FROM public.connect_projection_score_periods
  WHERE class_id=p_class AND app_key=p_app;
 IF v_event.played_at<coalesce(v_since,'1970-01-01Z'::timestamptz)
  OR v_event.captured_at<coalesce(v_since,'1970-01-01Z'::timestamptz)
 THEN RETURN jsonb_build_object('ok',false,'error','score_reset');END IF;
 SELECT coalesce(max(CASE WHEN e.game_points>0 THEN e.game_points ELSE e.game_score END),0)::integer
 ,coalesce(max(CASE WHEN e.game_points>0 THEN e.game_points ELSE e.game_score END)
   FILTER (WHERE (e.played_at AT TIME ZONE 'Europe/Brussels')::date=(now() AT TIME ZONE 'Europe/Brussels')::date),0)::integer
 INTO v_previous,v_today FROM public.connect_projection_score_events e
 JOIN public.connect_projection_score_consents c ON c.student_id=e.student_id
  AND c.class_id=e.class_id AND c.app_key=e.app_key AND c.event_id=e.event_id
 JOIN public.connect_mixed_receipts mr ON mr.student_id=e.student_id AND mr.event_id=e.event_id
 WHERE e.student_id=p_student AND e.class_id=p_class AND e.app_key=p_app
  AND NOT EXISTS(SELECT 1 FROM public.connect_school_start_tickets t WHERE t.event_id=e.event_id AND t.student_id=e.student_id AND t.app_key=e.app_key AND t.class_id<>e.class_id)
  AND e.played_at>=coalesce(v_since,'1970-01-01Z'::timestamptz)
  AND e.captured_at>=coalesce(v_since,'1970-01-01Z'::timestamptz);
 v_points:=CASE WHEN v_event.game_points>0 THEN v_event.game_points ELSE v_event.game_score END;
 IF v_points<=v_previous AND ((v_event.played_at AT TIME ZONE 'Europe/Brussels')::date<>(now() AT TIME ZONE 'Europe/Brussels')::date OR v_points<=v_today) THEN
  RETURN jsonb_build_object('ok',false,'error','not_improved','boardBest',v_previous,'boardTodayBest',v_today);
 END IF;
 INSERT INTO public.connect_projection_score_consents(student_id,class_id,app_key,event_id)
 VALUES(p_student,p_class,p_app,p_event)
 ON CONFLICT(student_id,app_key,event_id) DO NOTHING;
 RETURN jsonb_build_object('ok',true,'consentRecorded',true,'improved',v_points>v_previous,
  'boardBest',greatest(v_points,v_previous),'boardTodayBest',greatest(v_today,CASE WHEN (v_event.played_at AT TIME ZONE 'Europe/Brussels')::date=(now() AT TIME ZONE 'Europe/Brussels')::date THEN v_points ELSE 0 END));
END;$function$;
CREATE OR REPLACE FUNCTION public.connect_projection_mixed_verified_summary_v1(p_student uuid, p_class uuid, p_app text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 WITH events AS (
 SELECT e.event_id,e.game_mode,e.game_score,e.game_total,e.played_at,
  CASE WHEN e.game_points>0 THEN e.game_points ELSE e.game_score END AS points
 FROM public.connect_projection_score_events e
 JOIN public.connect_mixed_receipts mr ON mr.student_id=e.student_id AND mr.event_id=e.event_id
 WHERE e.student_id=p_student AND e.class_id=p_class AND e.app_key='melange-calculs-ecrits'
  AND NOT EXISTS(SELECT 1 FROM public.connect_school_start_tickets t WHERE t.event_id=e.event_id AND t.student_id=e.student_id AND t.app_key=e.app_key AND t.class_id<>e.class_id)
  AND p_app='melange-calculs-ecrits'
 ), latest AS (SELECT * FROM events ORDER BY played_at DESC,event_id DESC LIMIT 50),
 top AS (SELECT * FROM events ORDER BY points DESC,played_at DESC,event_id DESC LIMIT 3),
 today AS (SELECT * FROM events WHERE (played_at AT TIME ZONE 'Europe/Brussels')::date =
   (now() AT TIME ZONE 'Europe/Brussels')::date
   ORDER BY points DESC,played_at DESC,event_id DESC LIMIT 1),
 published AS (
 SELECT max(CASE WHEN e.game_points>0 THEN e.game_points ELSE e.game_score END)::integer AS points,
  max(CASE WHEN e.game_points>0 THEN e.game_points ELSE e.game_score END) FILTER (WHERE (e.played_at AT TIME ZONE 'Europe/Brussels')::date=(now() AT TIME ZONE 'Europe/Brussels')::date)::integer AS daily_points
 FROM public.connect_projection_score_events e
 JOIN public.connect_projection_score_consents c ON c.student_id=e.student_id AND c.class_id=e.class_id
   AND c.app_key=e.app_key AND c.event_id=e.event_id
 JOIN public.connect_mixed_receipts mr ON mr.student_id=e.student_id AND mr.event_id=e.event_id
 LEFT JOIN public.connect_projection_score_periods p ON p.class_id=e.class_id AND p.app_key=e.app_key
 WHERE e.student_id=p_student AND e.class_id=p_class AND e.app_key='melange-calculs-ecrits'
  AND NOT EXISTS(SELECT 1 FROM public.connect_school_start_tickets t WHERE t.event_id=e.event_id AND t.student_id=e.student_id AND t.app_key=e.app_key AND t.class_id<>e.class_id)
  AND e.played_at>=coalesce(p.score_since,'1970-01-01Z'::timestamptz)
  AND e.captured_at>=coalesce(p.score_since,'1970-01-01Z'::timestamptz))
 SELECT jsonb_build_object('ok',true,
  'events',coalesce((SELECT jsonb_agg(jsonb_build_object(
   'eventId',event_id,'mode',game_mode,'score',game_score,'total',game_total,
   'points',points,'at',played_at) ORDER BY played_at DESC,event_id DESC) FROM latest),'[]'::jsonb),
  'bestThree',coalesce((SELECT jsonb_agg(jsonb_build_object(
   'eventId',event_id,'mode',game_mode,'score',game_score,'total',game_total,
   'points',points,'at',played_at) ORDER BY points DESC,played_at DESC,event_id DESC) FROM top),'[]'::jsonb),
  'todayBest',(SELECT jsonb_build_object(
   'eventId',event_id,'mode',game_mode,'score',game_score,'total',game_total,
   'points',points,'at',played_at) FROM today),
  'boardBest',coalesce((SELECT points FROM published),0),
  'boardTodayBest',coalesce((SELECT daily_points FROM published),0));
$function$;
CREATE OR REPLACE FUNCTION public.connect_projection_capture_scores_v1()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  classes uuid[];
  class_value uuid;
  part jsonb;
  sid text;
  score_text text;
  points_text text;
  total_text text;
  at_text text;
  mode_text text;
  played timestamptz;
BEGIN
  BEGIN
    IF jsonb_typeof(NEW.state_data->'recent') IS DISTINCT FROM 'array' THEN RETURN NEW; END IF;

    FOR part IN SELECT value FROM jsonb_array_elements(NEW.state_data->'recent') LOOP
      sid:=part->>'eventId';
      score_text:=part->>'score';
      points_text:=part->>'points';
      total_text:=part->>'total';
      at_text:=part->>'at';
      mode_text:=part->>'mode';
      IF sid IS NULL OR sid !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
         OR score_text IS NULL OR score_text !~ '^[0-9]{1,8}$'
         OR at_text IS NULL OR at_text !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T'
         OR mode_text IS NULL OR length(mode_text)>40 THEN
        CONTINUE;
      END IF;
      BEGIN
        played:=at_text::timestamptz;
        IF played>now()+interval '5 minutes' THEN CONTINUE; END IF;
        -- A certified session binds the event to its own class, even during
        -- the finish transaction (consumed_at is set after this trigger).
        SELECT array_agg(DISTINCT x.class_id) INTO classes FROM (
          SELECT class_id FROM public.connect_objective_record_school_proof_sessions
            WHERE session_id=sid::uuid AND student_id=NEW.student_id AND app_key=NEW.app_key
          UNION
          SELECT class_id FROM public.connect_objective_record_school_extended_sessions
            WHERE session_id=sid::uuid AND student_id=NEW.student_id AND app_key=NEW.app_key
          UNION
          SELECT class_id FROM public.connect_objective_record_test_proof_sessions
            WHERE session_id=sid::uuid AND student_id=NEW.student_id AND app_key=NEW.app_key
        ) x;
        IF NEW.app_key='melange-calculs-ecrits' THEN
          -- Mixed uses its own certified start ticket; never infer a class for ticketed games.
          SELECT array_agg(DISTINCT class_id) INTO classes FROM public.connect_school_start_tickets
            WHERE event_id=sid::uuid AND student_id=NEW.student_id AND app_key=NEW.app_key;
        END IF;
        IF coalesce(cardinality(classes),0)=0 THEN
          -- Legacy results: use a class only if uniquely attributable at play time.
          SELECT array_agg(DISTINCT class_id) INTO classes FROM public.connect_enrollments
            WHERE student_id=NEW.student_id AND joined_at<=played
              AND (left_at IS NULL OR left_at>played);
        END IF;
        IF coalesce(cardinality(classes),0)<>1 THEN CONTINUE; END IF;
        class_value:=classes[1];
        INSERT INTO public.connect_projection_score_events(
          student_id,class_id,app_key,event_id,game_mode,game_score,
          game_total,game_points,played_at
        ) VALUES(
          NEW.student_id,class_value,NEW.app_key,sid::uuid,mode_text,score_text::integer,
          CASE WHEN total_text ~ '^[0-9]{1,8}$' THEN total_text::integer ELSE NULL END,
          CASE WHEN points_text ~ '^[0-9]{1,8}$' THEN points_text::integer ELSE NULL END,
          played
        ) ON CONFLICT(student_id,app_key,event_id) DO NOTHING;
      EXCEPTION WHEN OTHERS THEN
        -- Ne jamais faire échouer l'enregistrement d'un vrai élève pour l'affichage.
        CONTINUE;
      END;
    END LOOP;
  EXCEPTION WHEN OTHERS THEN
    RETURN NEW;
  END;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION public.connect_projection_mixed_share_improved_v1(uuid,uuid,text,uuid),public.connect_projection_mixed_verified_summary_v1(uuid,uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.connect_projection_mixed_share_improved_v1(uuid,uuid,text,uuid),public.connect_projection_mixed_verified_summary_v1(uuid,uuid,text) TO service_role;
