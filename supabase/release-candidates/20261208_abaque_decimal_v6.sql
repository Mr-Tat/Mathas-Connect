-- CANDIDAT NON DÉPLOYÉ — 08/12/2026. A valider sur PostgreSQL isole avant migration.
-- Reference: definitions LIVE lues le 08/12, V5 + rejeu XP. Ne touche aucune donnee eleve/classe.
-- Ancienne API: xp.max=204, nouveau plafond explicite xp.baseMax=368 et remainingDecimal.
-- La permission decimale est fermee par defaut. Les quatre anciens modes restent valides.
BEGIN;
ALTER TABLE public.connect_abaque_classes ADD COLUMN IF NOT EXISTS decimal_allowed boolean NOT NULL DEFAULT false;
ALTER TABLE public.connect_abaque_classes DROP CONSTRAINT connect_abaque_classes_unlock_mode_check;
ALTER TABLE public.connect_abaque_classes ADD CONSTRAINT connect_abaque_classes_unlock_mode_check
 CHECK (unlock_mode IN ('stage1_only','through_2','all_open','mastery_80','all_open_decimal'));
ALTER TABLE public.connect_abaque_rights DROP CONSTRAINT connect_abaque_rights_milestone_check;
ALTER TABLE public.connect_abaque_rights ADD CONSTRAINT connect_abaque_rights_milestone_check CHECK
 (milestone IN ('build:1','build:2','build:perfect','moves:1','moves:2','moves:perfect','one:pass','one:perfect','three:pass','three:perfect','five:pass','five:perfect','record:5','record:10','record:15','record:30','record:50',
 'decimal:one:pass','decimal:one:perfect','decimal:three:pass','decimal:three:perfect','decimal:five:pass','decimal:five:perfect','decimal:record:15','decimal:record:30','decimal:record:50'));


CREATE OR REPLACE FUNCTION public.connect_abaque_access_v1(p_class uuid, p_teacher boolean)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
 SELECT jsonb_build_object(
  'activity2',coalesce(a.activity_2_allowed,false) OR p_teacher,
  'activity3',coalesce(a.activity_3_allowed,false) OR p_teacher,
  'teacherFree',p_teacher,
  'unlockMode',a.unlock_mode,
  'decimalAllowed',p_teacher OR a.unlock_mode='all_open_decimal' OR (a.decimal_allowed AND a.unlock_mode IN ('all_open','mastery_80')))
 FROM public.connect_abaque_classes a WHERE a.class_id=p_class AND a.enabled;
$function$;

CREATE OR REPLACE FUNCTION public.connect_abaque_class_mode_get_v1(p_actor uuid, p_class uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE selected_mode text; selected_decimal boolean;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.connect_class_permissions
 WHERE class_id=p_class AND teacher_id=p_actor AND can_manage)
 THEN RAISE EXCEPTION 'professor_required'; END IF;
 SELECT unlock_mode,decimal_allowed INTO selected_mode,selected_decimal
 FROM public.connect_abaque_classes WHERE class_id=p_class AND enabled FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'app_class_not_open'; END IF;
 RETURN jsonb_build_object('ok',true,'mode',selected_mode,'decimalAllowed',selected_mode='all_open_decimal' OR (selected_decimal AND selected_mode IN ('all_open','mastery_80')));
END $function$;

CREATE OR REPLACE FUNCTION public.connect_abaque_class_mode_set_v2(p_actor uuid, p_class uuid, p_mode text, p_decimal boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE selected_mode text;
BEGIN
 IF p_mode IS NULL OR p_decimal IS NULL OR p_mode NOT IN ('stage1_only','through_2','all_open','mastery_80','all_open_decimal') OR (p_decimal AND p_mode NOT IN ('all_open','mastery_80','all_open_decimal'))
 THEN RAISE EXCEPTION 'invalid_request'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.connect_class_permissions
 WHERE class_id=p_class AND teacher_id=p_actor AND can_manage)
 THEN RAISE EXCEPTION 'professor_required'; END IF;
 UPDATE public.connect_abaque_classes SET unlock_mode=p_mode,
  decimal_allowed=p_decimal AND p_mode IN ('all_open','mastery_80'),
  activity_2_allowed=p_mode IN ('through_2','all_open','mastery_80','all_open_decimal'),
  activity_3_allowed=p_mode IN ('all_open','mastery_80','all_open_decimal')
 WHERE class_id=p_class AND enabled RETURNING unlock_mode INTO selected_mode;
 IF NOT FOUND THEN RAISE EXCEPTION 'app_class_not_open'; END IF;
 RETURN jsonb_build_object('ok',true,'mode',selected_mode,'decimalAllowed',selected_mode='all_open_decimal' OR p_decimal);
END $function$;

REVOKE ALL ON FUNCTION public.connect_abaque_class_mode_set_v2(uuid,uuid,text,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.connect_abaque_class_mode_set_v2(uuid,uuid,text,boolean) TO service_role;

CREATE OR REPLACE FUNCTION public.connect_abaque_award_v1(p_student uuid, p_key text, p_amount integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE maximum integer; cycle integer; scope public.connect_abaque_replay_scopes%ROWTYPE; bonus integer;
BEGIN
 maximum:=CASE WHEN p_key LIKE 'decimal:%' AND substring(p_key from 9) IN ('one:pass','one:perfect','three:pass','three:perfect','five:pass','five:perfect','record:15','record:30','record:50') THEN
  CASE substring(p_key from 9) WHEN 'one:pass' THEN 12 WHEN 'one:perfect' THEN 8 WHEN 'three:pass' THEN 18 WHEN 'three:perfect' THEN 14 WHEN 'five:pass' THEN 28 WHEN 'five:perfect' THEN 12 ELSE 24 END
 ELSE CASE p_key WHEN 'build:1' THEN 8 WHEN 'build:2' THEN 6 WHEN 'build:perfect' THEN 6
 WHEN 'moves:1' THEN 8 WHEN 'moves:2' THEN 6 WHEN 'moves:perfect' THEN 6
 WHEN 'one:pass' THEN 12 WHEN 'one:perfect' THEN 8 WHEN 'three:pass' THEN 18 WHEN 'three:perfect' THEN 14
 WHEN 'five:pass' THEN 28 WHEN 'five:perfect' THEN 12 WHEN 'record:15' THEN 24 WHEN 'record:30' THEN 24 WHEN 'record:50' THEN 24 END END;
 IF maximum IS NULL OR p_amount IS NULL OR p_amount<=0 OR p_amount>maximum THEN RAISE EXCEPTION 'invalid_award'; END IF;
 INSERT INTO public.connect_abaque_rights AS r(student_id,milestone,amount) VALUES(p_student,p_key,p_amount)
 ON CONFLICT(student_id,milestone) DO UPDATE SET amount=greatest(r.amount,excluded.amount);
 SELECT parcours_number INTO cycle FROM public.connect_parcours_current WHERE student_id=p_student AND app_key='abaque-longueurs' AND repeat_xp;
 SELECT * INTO scope FROM public.connect_abaque_replay_scopes WHERE student_id=p_student AND parcours_number=cycle;
 IF FOUND AND (scope.part='all' OR split_part(p_key,':',1) NOT IN ('build','moves')) THEN
  bonus:=greatest(0,least(p_amount,coalesce((scope.baseline->>p_key)::integer,0))-coalesce((scope.waived->>p_key)::integer,0));
  IF bonus>0 THEN
   INSERT INTO public.connect_parcours_xp_bonus AS b(student_id,app_key,parcours_number,milestone_key,points)
   VALUES(p_student,'abaque-longueurs',cycle,p_key,bonus)
   ON CONFLICT(student_id,app_key,parcours_number,milestone_key) DO UPDATE SET points=greatest(b.points,excluded.points);
  END IF;
 END IF;
END $function$;

CREATE OR REPLACE FUNCTION public.connect_abaque_record_v1(p_actor uuid, p_class uuid, p_teacher boolean, p_student uuid, p_event uuid, p_revision bigint, p_epoch bigint, p_result jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE pupil uuid; current_state public.connect_states%ROWTYPE; native jsonb; segment jsonb; grades jsonb; scores jsonb;
 kind text; grade text; eligible boolean;level_limit integer; first_good bigint; total bigint; points bigint; count_passes integer; limit_total integer;
 earned_before integer; earned_after integer; total_xp integer; level_now integer; previous_level integer; perfect_count integer;
 reply jsonb; record_before jsonb; decimal_route boolean; classic_native jsonb; route_prefix text; selected_mode text; allow_decimal boolean; day_key text:=to_char(now() AT TIME ZONE 'Europe/Brussels','YYYY-MM-DD');threshold integer;trophy text;assisted boolean;
BEGIN
 pupil:=public.connect_abaque_subject_v1(p_actor,p_class,p_teacher);
 IF pupil IS DISTINCT FROM p_student THEN RAISE EXCEPTION 'identity_binding_conflict'; END IF;
 PERFORM 1 FROM public.connect_students WHERE id=pupil AND archived_at IS NULL FOR UPDATE;
 IF NOT EXISTS(SELECT 1 FROM public.connect_apps WHERE app_key='abaque-longueurs' AND enabled) THEN RAISE EXCEPTION 'app_disabled'; END IF;
 IF p_event IS NULL OR p_revision IS NULL OR p_revision<0 OR p_epoch IS NULL OR p_epoch<0
 OR p_result->>'eventId' IS DISTINCT FROM p_event::text OR (p_result->>'ruleset' IS NULL OR p_result->>'ruleset' NOT IN ('1','2','3','4','5','6'))
 THEN RAISE EXCEPTION 'invalid_result'; END IF;
 IF p_result->>'eligible' IS NULL OR p_result->>'eligible' NOT IN ('true','false') THEN RAISE EXCEPTION 'invalid_result'; END IF;
 eligible:=(p_result->>'eligible')::boolean;
 IF p_result->>'ruleset' IN ('2','3','4','5','6') AND (p_result->>'assisted' IS NULL OR p_result->>'assisted' NOT IN ('true','false')) THEN
  RAISE EXCEPTION 'invalid_result';
 END IF;
 assisted:=p_result->>'ruleset' IN ('2','3','4','5','6') AND coalesce((p_result->>'assisted')::boolean,false);
 decimal_route:=p_result->>'ruleset'='6';
 route_prefix:=CASE WHEN decimal_route THEN 'decimal:' ELSE '' END;
 IF (decimal_route AND (p_result->>'route' IS DISTINCT FROM 'decimal' OR coalesce(p_result->>'kind','') NOT IN ('one','three','five','lives','sudden')))
 OR (NOT decimal_route AND p_result ? 'route' AND p_result->>'route' IS DISTINCT FROM 'classic')
 THEN RAISE EXCEPTION 'invalid_result'; END IF;
 kind:=p_result->>'kind';first_good:=(p_result->>'firstTry')::bigint;total:=(p_result->>'total')::bigint;points:=(p_result->>'points')::bigint;
 limit_total:=CASE kind WHEN 'build' THEN 12 WHEN 'moves' THEN 8 WHEN 'one' THEN 4 WHEN 'three' THEN 12 WHEN 'five' THEN 20 ELSE NULL END;
 IF kind IS NULL OR kind NOT IN ('build','moves','one','three','five','lives','sudden') OR first_good IS NULL OR first_good<0
 OR total IS NULL OR total<1 OR total>9007199254740991 OR first_good>total OR points IS NULL OR points<0 OR points>9007199254740991
 OR (limit_total IS NOT NULL AND total<>limit_total) OR (kind IN ('build','moves') AND points<>0)
 OR (NOT eligible AND kind NOT IN ('lives','sudden'))
 OR (kind IN ('lives','sudden') AND (total-first_good IS DISTINCT FROM (p_result->>'errors')::int
  OR (eligible AND (p_result->>'errors')::int<>CASE kind WHEN 'lives' THEN 3 ELSE 1 END)
  OR (NOT eligible AND (p_result->>'errors')::int>=CASE kind WHEN 'lives' THEN 3 ELSE 1 END)))
 THEN RAISE EXCEPTION 'invalid_result'; END IF;
 -- Une ancienne preuve hors ligne (V1 ou V2) peut ne pas porter ce nouveau détail.
 -- Si présent, il doit être issu de la preuve arithmétique validée par Edge.
 -- Les deux attestations d'autonomie V3 sont certifiées par l'Edge et
 -- ne peuvent pas être déduites des anciens XP ou des meilleurs scores.
 IF p_result->>'ruleset' IN ('3','4','5','6') THEN
  IF p_result->>'cleanPerfect' NOT IN ('true','false')
   OR p_result->>'cleanRecord' NOT IN ('true','false')
   OR (p_result->>'cleanPerfect')::boolean IS DISTINCT FROM
     (kind IN ('one','three','five') AND first_good=total AND NOT assisted)
   OR (p_result->>'cleanRecord')::boolean IS DISTINCT FROM
     (kind='sudden' AND NOT assisted)
  THEN RAISE EXCEPTION 'invalid_result'; END IF;
 END IF;
 IF p_result ? 'resultDots' THEN
  IF p_result->>'ruleset' NOT IN ('2','3','4','5','6') OR kind NOT IN ('one','three','five')
   OR jsonb_typeof(p_result->'resultDots') IS DISTINCT FROM 'array'
  THEN RAISE EXCEPTION 'invalid_result'; END IF;
  IF jsonb_array_length(p_result->'resultDots')<>total
   OR EXISTS(SELECT 1 FROM jsonb_array_elements_text(p_result->'resultDots') AS d(v)
    WHERE d.v NOT IN ('green','red','blue','purple'))
   OR (SELECT count(*) FROM jsonb_array_elements_text(p_result->'resultDots') AS d(v)
    WHERE d.v<>'red')<>first_good
  THEN RAISE EXCEPTION 'invalid_result'; END IF;
 END IF;
 IF NOT decimal_route AND NOT p_teacher AND (
   (kind='moves' AND NOT (SELECT a.activity_2_allowed FROM public.connect_abaque_classes a WHERE a.class_id=p_class AND a.enabled))
   OR (kind IN ('one','three','five','lives','sudden') AND NOT (SELECT a.activity_3_allowed FROM public.connect_abaque_classes a WHERE a.class_id=p_class AND a.enabled))
 ) THEN RAISE EXCEPTION 'teacher_authorization_required'; END IF;
 INSERT INTO public.connect_states(student_id,app_key,schema_version,revision,reset_epoch,state_data)
 VALUES(pupil,'abaque-longueurs',1,0,0,'{}') ON CONFLICT DO NOTHING;
 SELECT * INTO STRICT current_state FROM public.connect_states WHERE student_id=pupil AND app_key='abaque-longueurs' FOR UPDATE;
 IF current_state.reset_epoch<>p_epoch THEN RAISE EXCEPTION 'stale_reset_epoch'; END IF;
 IF EXISTS(SELECT 1 FROM public.connect_abaque_receipts WHERE student_id=pupil AND event_id=p_event) THEN
  IF EXISTS(SELECT 1 FROM public.connect_abaque_receipts WHERE student_id=pupil AND event_id=p_event AND (judgement IS DISTINCT FROM p_result OR (class_id IS NOT NULL AND class_id IS DISTINCT FROM p_class))) THEN RAISE EXCEPTION 'event_id_reused'; END IF;
  reply:=public.connect_abaque_snapshot_v1(pupil)||jsonb_build_object('activityAccess',public.connect_abaque_access_v1(p_class,p_teacher));
  RETURN reply||jsonb_build_object('eventId',p_event,'duplicate',true,'xp',(reply->'xp')||jsonb_build_object('delta',0));
 END IF;
 IF current_state.revision<>p_revision THEN RAISE EXCEPTION 'revision_conflict'; END IF;
 native:=current_state.state_data;
 classic_native:=native;
 IF decimal_route THEN
  SELECT unlock_mode,decimal_allowed INTO selected_mode,allow_decimal
   FROM public.connect_abaque_classes WHERE class_id=p_class AND enabled FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'app_class_not_open'; END IF;
  IF NOT p_teacher AND NOT (selected_mode='all_open_decimal' OR (allow_decimal AND selected_mode IN ('mastery_80','all_open'))) THEN
   RAISE EXCEPTION 'teacher_authorization_required';
  END IF;
  IF NOT p_teacher AND selected_mode='mastery_80' AND (
    jsonb_array_length(coalesce(classic_native#>'{stage1,passes}','[]'))<2 OR
    jsonb_array_length(coalesce(classic_native#>'{stage2,passes}','[]'))<2 OR
    coalesce((classic_native#>>'{modeScores,one}')::int,CASE WHEN classic_native#>>'{modes,one}' IN ('orange','green') THEN 3 ELSE 0 END)<3 OR
    coalesce((classic_native#>>'{modeScores,three}')::int,CASE WHEN classic_native#>>'{modes,three}' IN ('orange','green') THEN 9 ELSE 0 END)<9 OR
    coalesce((classic_native#>>'{modeScores,five}')::int,CASE WHEN classic_native#>>'{modes,five}' IN ('orange','green') THEN 15 ELSE 0 END)<15
  ) THEN RAISE EXCEPTION 'activity_locked'; END IF;
  native:=coalesce(classic_native->'decimal','{}'::jsonb);
  IF NOT p_teacher AND selected_mode<>'all_open_decimal' AND (
   (kind IN ('three','five','lives','sudden') AND coalesce((native#>>'{modeScores,one}')::int,0)<3) OR
   (kind IN ('five','lives','sudden') AND coalesce((native#>>'{modeScores,three}')::int,0)<9) OR
   (kind IN ('lives','sudden') AND coalesce((native#>>'{modeScores,five}')::int,0)<15)
  ) THEN RAISE EXCEPTION 'activity_locked'; END IF;
 END IF;
 -- Une ancienne preuve hors ligne (V1 ou V2) peut ne pas porter ce nouveau détail.
 -- Si présent, il doit être issu de la preuve arithmétique validée par Edge.
 -- Les deux attestations d'autonomie V3 sont certifiées par l'Edge et
 -- ne peuvent pas être déduites des anciens XP ou des meilleurs scores.
 IF p_result->>'ruleset' IN ('3','4','5','6') THEN
  IF p_result->>'cleanPerfect' NOT IN ('true','false')
   OR p_result->>'cleanRecord' NOT IN ('true','false')
   OR (p_result->>'cleanPerfect')::boolean IS DISTINCT FROM
     (kind IN ('one','three','five') AND first_good=total AND NOT assisted)
   OR (p_result->>'cleanRecord')::boolean IS DISTINCT FROM
     (kind='sudden' AND NOT assisted)
  THEN RAISE EXCEPTION 'invalid_result'; END IF;
 END IF;
 IF p_result ? 'resultDots' THEN
  IF p_result->>'ruleset' NOT IN ('2','3','4','5','6') OR kind NOT IN ('one','three','five')
   OR jsonb_typeof(p_result->'resultDots') IS DISTINCT FROM 'array'
  THEN RAISE EXCEPTION 'invalid_result'; END IF;
  IF jsonb_array_length(p_result->'resultDots')<>total
   OR EXISTS(SELECT 1 FROM jsonb_array_elements_text(p_result->'resultDots') AS d(v)
    WHERE d.v NOT IN ('green','red','blue','purple'))
   OR (SELECT count(*) FROM jsonb_array_elements_text(p_result->'resultDots') AS d(v)
    WHERE d.v<>'red')<>first_good
  THEN RAISE EXCEPTION 'invalid_result'; END IF;
 END IF;
 IF NOT decimal_route AND NOT p_teacher AND (
  ((SELECT a.unlock_mode FROM public.connect_abaque_classes a WHERE a.class_id=p_class AND a.enabled) IN ('through_2','mastery_80')
   AND kind='moves' AND jsonb_array_length(coalesce(native#>'{stage1,passes}','[]'))<2)
  OR ((SELECT a.unlock_mode FROM public.connect_abaque_classes a WHERE a.class_id=p_class AND a.enabled)='mastery_80'
   AND kind IN ('one','three','five','lives','sudden')
   AND (jsonb_array_length(coalesce(native#>'{stage1,passes}','[]'))<2 OR jsonb_array_length(coalesce(native#>'{stage2,passes}','[]'))<2))
  OR ((SELECT a.unlock_mode FROM public.connect_abaque_classes a WHERE a.class_id=p_class AND a.enabled)='mastery_80'
   AND ((kind='three' AND NOT (coalesce((native#>>'{modeScores,one}')::int, CASE WHEN native#>>'{modes,one}' IN ('orange','green') THEN 3 ELSE 0 END)>=3))
     OR (kind='five' AND NOT (coalesce((native#>>'{modeScores,one}')::int, CASE WHEN native#>>'{modes,one}' IN ('orange','green') THEN 3 ELSE 0 END)>=3 AND coalesce((native#>>'{modeScores,three}')::int, CASE WHEN native#>>'{modes,three}' IN ('orange','green') THEN 9 ELSE 0 END)>=9))
     OR (kind IN ('lives','sudden') AND NOT (coalesce((native#>>'{modeScores,one}')::int, CASE WHEN native#>>'{modes,one}' IN ('orange','green') THEN 3 ELSE 0 END)>=3 AND coalesce((native#>>'{modeScores,three}')::int, CASE WHEN native#>>'{modes,three}' IN ('orange','green') THEN 9 ELSE 0 END)>=9 AND coalesce((native#>>'{modeScores,five}')::int, CASE WHEN native#>>'{modes,five}' IN ('orange','green') THEN 15 ELSE 0 END)>=15))))
 ) THEN RAISE EXCEPTION 'activity_locked'; END IF;

 earned_before:=public.connect_abaque_lifetime_xp_v1(pupil);
 IF kind IN ('build','moves') THEN
  kind:=CASE kind WHEN 'build' THEN 'stage1' ELSE 'stage2' END;
  segment:=coalesce(native->kind,'{"passes":[],"passScores":[],"failed":false}'::jsonb);
  count_passes:=jsonb_array_length(coalesce(segment->'passes','[]'::jsonb));
  grade:=CASE WHEN first_good=total THEN 'green' WHEN first_good*5>=total*4 THEN 'orange' ELSE 'red' END;
  segment:=segment||jsonb_build_object('best',greatest(coalesce((segment->>'best')::int,0),first_good));
  -- Two highest scores from independent validated games; progression passes remain separate.
  SELECT coalesce(jsonb_agg(top_score ORDER BY top_score DESC),'[]'::jsonb) INTO grades
  FROM (SELECT value AS top_score FROM (
   SELECT item::integer AS value FROM jsonb_array_elements_text(coalesce(segment->'topScores',segment->'passScores','[]'::jsonb)) item
   UNION ALL SELECT first_good::integer
  ) ranked ORDER BY value DESC LIMIT 2) top_two;
  segment:=segment||jsonb_build_object('topScores',grades);
  IF grade<>'red' AND count_passes<2 THEN
   count_passes:=count_passes+1;
   segment:=segment||jsonb_build_object('passes',coalesce(segment->'passes','[]'::jsonb)||to_jsonb(grade),
    'passScores',coalesce(segment->'passScores','[]'::jsonb)||to_jsonb(first_good),'failed',false,'failedScore',NULL);
   PERFORM public.connect_abaque_award_v1(pupil,(CASE kind WHEN 'stage1' THEN 'build' ELSE 'moves' END)||':'||count_passes,CASE count_passes WHEN 1 THEN 8 ELSE 6 END);
  ELSIF grade='red' AND count_passes<2 THEN segment:=segment||jsonb_build_object('failed',true,'failedScore',first_good); END IF;
  IF first_good=total THEN
   PERFORM public.connect_abaque_award_v1(pupil,(CASE kind WHEN 'stage1' THEN 'build' ELSE 'moves' END)||':perfect',6);
  END IF;
  -- Les trophées bronze et argent exigent deux séries distinctes à 100 %.
  -- Les deux réussites >=80 % restent suffisantes pour débloquer la suite.
  -- On compte les preuves serveur déjà enregistrées dans ce cycle de remise à zéro,
  -- plus la série courante qui sera enregistrée en reçu juste après cette RPC.
  SELECT least(2,count(*)::integer+CASE WHEN first_good=total THEN 1 ELSE 0 END)
  INTO perfect_count
  FROM public.connect_abaque_receipts AS receipt
  WHERE receipt.student_id=pupil
    AND receipt.reset_epoch BETWEEN coalesce((native->>'stage12ProofEpoch')::bigint,p_epoch) AND p_epoch
    AND receipt.judgement->>'kind'=CASE kind WHEN 'stage1' THEN 'build' ELSE 'moves' END
    AND (receipt.judgement->>'firstTry')::bigint=total
    AND (receipt.judgement->>'total')::bigint=total;
  segment:=segment||jsonb_build_object('perfectRuns',perfect_count);
  IF perfect_count>=2 THEN
   INSERT INTO public.connect_trophy_achievements(student_id,app_key,trophy_key)
   VALUES(pupil,'abaque-longueurs',CASE kind WHEN 'stage1' THEN 'abaque:bronze' ELSE 'abaque:silver' END) ON CONFLICT DO NOTHING;
  END IF;
  native:=native||jsonb_build_object(kind,segment);
 ELSE
  IF kind IN ('one','three','five') THEN
   scores:=coalesce(native->'modeScores','{}'::jsonb);
   -- Conserver les détails uniquement pour la meilleure série (ou une égalité).
   -- Un ancien record sans preuve unitaire reste sans pastilles colorées.
   IF p_result->>'ruleset' IN ('2','3','4','5','6')
    AND jsonb_typeof(p_result->'resultDots')='array'
    AND first_good>=coalesce((scores->>kind)::bigint,-1)
   THEN
    native:=native||jsonb_build_object('modeDots',
      coalesce(native->'modeDots','{}'::jsonb)||
      jsonb_build_object(kind,p_result->'resultDots'));
   END IF;
   scores:=scores||jsonb_build_object(kind,greatest(coalesce((scores->>kind)::int,0),first_good));
   grade:=CASE WHEN (scores->>kind)::int=total THEN 'green' WHEN (scores->>kind)::int*4>=total*3 THEN 'orange' ELSE 'red' END;
   native:=native||jsonb_build_object('modeScores',scores,'modes',coalesce(native->'modes','{}'::jsonb)||jsonb_build_object(kind,grade));
   IF p_result->>'cleanPerfect'='true' THEN
    native:=native||jsonb_build_object('cleanPerfect',coalesce(native->'cleanPerfect','{}'::jsonb)||jsonb_build_object(kind,true));
   END IF;
   IF kind='one' AND first_good>=3 THEN PERFORM public.connect_abaque_award_v1(pupil,route_prefix||'one:pass',CASE WHEN assisted THEN 9 ELSE 12 END); END IF;
    IF kind='one' AND first_good=4 THEN PERFORM public.connect_abaque_award_v1(pupil,route_prefix||'one:perfect',CASE WHEN assisted THEN 6 ELSE 8 END); END IF;
   IF kind='three' AND first_good>=10 THEN PERFORM public.connect_abaque_award_v1(pupil,route_prefix||'three:pass',CASE WHEN assisted THEN 14 ELSE 18 END); END IF;
   IF kind='three' AND first_good=12 THEN PERFORM public.connect_abaque_award_v1(pupil,route_prefix||'three:perfect',CASE WHEN assisted THEN 10 ELSE 14 END); END IF;
   IF kind='five' AND first_good>=16 THEN PERFORM public.connect_abaque_award_v1(pupil,route_prefix||'five:pass',CASE WHEN assisted THEN 21 ELSE 28 END); END IF;
   IF kind='five' AND first_good=20 THEN PERFORM public.connect_abaque_award_v1(pupil,route_prefix||'five:perfect',CASE WHEN assisted THEN 9 ELSE 12 END); END IF;
   IF coalesce(native#>>'{cleanPerfect,one}','false')='true'
      AND coalesce(native#>>'{cleanPerfect,three}','false')='true'
      AND coalesce(native#>>'{cleanPerfect,five}','false')='true' THEN
    INSERT INTO public.connect_trophy_achievements(student_id,app_key,trophy_key) VALUES(pupil,'abaque-longueurs','abaque:'||route_prefix||'gold') ON CONFLICT DO NOTHING;
   END IF;
  ELSE
   -- Trois paliers XP partagés entre 3 vies et Mort subite : 3, 6, 10 pages de 5 conversions.
   -- La fin de partie est obligatoirement confirmée par la preuve du serveur.
   IF eligible AND first_good>=15 THEN PERFORM public.connect_abaque_award_v1(pupil,route_prefix||'record:15',CASE WHEN assisted THEN 18 ELSE 24 END); END IF;
   IF eligible AND first_good>=30 THEN PERFORM public.connect_abaque_award_v1(pupil,route_prefix||'record:30',CASE WHEN assisted THEN 18 ELSE 24 END); END IF;
   IF eligible AND first_good>=50 THEN PERFORM public.connect_abaque_award_v1(pupil,route_prefix||'record:50',CASE WHEN assisted THEN 18 ELSE 24 END); END IF;
   IF kind='sudden' THEN
    native:=native||jsonb_build_object('suddenBest',greatest(coalesce((native->>'suddenBest')::int,0),first_good),
     'modes',coalesce(native->'modes','{}'::jsonb)||jsonb_build_object('sudden',CASE WHEN first_good>0 THEN 'green' ELSE 'red' END));
    -- Each record page contains five conversions. One proof represents one run;
    -- separate runs and the three-lives variant never combine for these cups.
    FOR threshold,trophy IN SELECT * FROM (VALUES (15,'abaque:sudden-bronze'),(25,'abaque:sudden-silver'),(40,'abaque:sudden-gold')) AS cups(conversions,trophy_key) LOOP
     IF first_good>=threshold AND p_result->>'cleanRecord'='true' THEN
      INSERT INTO public.connect_trophy_achievements(student_id,app_key,trophy_key)
      VALUES(pupil,'abaque-longueurs','abaque:'||route_prefix||substring(trophy from 8)) ON CONFLICT DO NOTHING;
     END IF;
    END LOOP;
   END IF;
  END IF;
  scores:=coalesce(native->'recordsByMode','{}'::jsonb);
  native:=native||jsonb_build_object('recordsByMode',scores||jsonb_build_object(kind,greatest(coalesce((scores->>kind)::bigint,0),points)));
  record_before:=coalesce(native->'scoreRecords','{"dayBest":0,"allBest":0,"medals":[]}'::jsonb);
  IF record_before->>'dayDate' IS DISTINCT FROM day_key THEN record_before:=record_before||jsonb_build_object('dayDate',day_key,'dayBest',0,'dayMode',''); END IF;
  IF points>coalesce((record_before->>'dayBest')::bigint,0) THEN record_before:=record_before||jsonb_build_object('dayBest',points,'dayMode',kind); END IF;
  IF points>coalesce((record_before->>'allBest')::bigint,0) THEN record_before:=record_before||jsonb_build_object('allBest',points,'allMode',kind); END IF;
  native:=native||jsonb_build_object('scoreRecords',record_before||jsonb_build_object('medals','[]'::jsonb));
 END IF;
 SELECT coalesce(sum(amount),0)::int INTO earned_after FROM public.connect_abaque_rights WHERE student_id=pupil;
 IF earned_after>368
 OR (SELECT coalesce(sum(amount),0) FROM public.connect_abaque_rights WHERE student_id=pupil AND milestone NOT LIKE 'decimal:%')>204
 OR (SELECT coalesce(sum(amount),0) FROM public.connect_abaque_rights WHERE student_id=pupil AND milestone LIKE 'decimal:%')>164
 THEN RAISE EXCEPTION 'xp_cap'; END IF;
 IF decimal_route THEN native:=classic_native||jsonb_build_object('decimal',native); END IF;
 earned_after:=public.connect_abaque_lifetime_xp_v1(pupil);
 INSERT INTO public.connect_xp_credits(student_id,app_key,xp_credited,evidence,ruleset_version,updated_at)
 VALUES(pupil,'abaque-longueurs',earned_after,'{"source":"abaque-rights-v1"}',1,now())
 ON CONFLICT(student_id,app_key) DO UPDATE SET xp_credited=excluded.xp_credited,evidence=excluded.evidence,ruleset_version=1,updated_at=now();
 SELECT coalesce(sum(xp_credited),0)::int INTO total_xp FROM public.connect_xp_credits WHERE student_id=pupil;
 level_now:=least(999,CASE WHEN total_xp<300 THEN 1+total_xp/50 ELSE 7+(total_xp-300)/100 END);
 SELECT coalesce(highest_level_reached,1) INTO previous_level FROM public.connect_level_profiles WHERE student_id=pupil;
 INSERT INTO public.connect_level_profiles(student_id,highest_level_reached,level_ruleset_version,updated_at)
 VALUES(pupil,greatest(coalesce(previous_level,1),level_now),2,now())
 ON CONFLICT(student_id) DO UPDATE SET highest_level_reached=greatest(connect_level_profiles.highest_level_reached,excluded.highest_level_reached),level_ruleset_version=2,updated_at=now();
 UPDATE public.connect_states SET state_data=native,revision=revision+1,updated_at=now() WHERE student_id=pupil AND app_key='abaque-longueurs';
 INSERT INTO public.connect_abaque_receipts(student_id,event_id,reset_epoch,judgement,class_id) VALUES(pupil,p_event,p_epoch,p_result,p_class);
 reply:=public.connect_abaque_snapshot_v1(pupil)||jsonb_build_object('activityAccess',public.connect_abaque_access_v1(p_class,p_teacher));
 RETURN reply||jsonb_build_object('eventId',p_event,'duplicate',false,'xp',(reply->'xp')||jsonb_build_object('delta',earned_after-earned_before));
END $function$;

CREATE OR REPLACE FUNCTION public.connect_abaque_snapshot_v1(p_student uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE decimal_remaining jsonb; current_state public.connect_states%ROWTYPE; earned jsonb; remaining jsonb; rights jsonb; xp integer; total_xp integer; cycle integer; scope public.connect_abaque_replay_scopes%ROWTYPE;
BEGIN
 SELECT * INTO current_state FROM public.connect_states WHERE student_id=p_student AND app_key='abaque-longueurs';
 SELECT coalesce(jsonb_object_agg(milestone,amount),'{}'::jsonb),coalesce(sum(amount),0)::int INTO rights,xp
 FROM public.connect_abaque_rights WHERE student_id=p_student;
 xp:=public.connect_abaque_lifetime_xp_v1(p_student);
 SELECT parcours_number INTO cycle FROM public.connect_parcours_current WHERE student_id=p_student AND app_key='abaque-longueurs' AND repeat_xp;
 SELECT * INTO scope FROM public.connect_abaque_replay_scopes WHERE student_id=p_student AND parcours_number=cycle;
 IF FOUND THEN
  SELECT coalesce(jsonb_object_agg(k,CASE WHEN scope.part='all' OR split_part(k,':',1) NOT IN ('build','moves') THEN
   greatest(0,coalesce((rights->>k)::integer,0)-coalesce((scope.baseline->>k)::integer,0))
   +coalesce((scope.waived->>k)::integer,0)
   +coalesce((SELECT points FROM public.connect_parcours_xp_bonus WHERE student_id=p_student AND app_key='abaque-longueurs' AND parcours_number=cycle AND milestone_key=k),0)
   ELSE (rights->>k)::integer END),'{}'::jsonb) INTO rights
  FROM jsonb_object_keys(rights) keys(k);
 END IF;
 SELECT coalesce(jsonb_agg(trophy_key ORDER BY trophy_key),'[]'::jsonb) INTO earned
 FROM public.connect_trophy_achievements WHERE student_id=p_student AND app_key='abaque-longueurs';
 SELECT coalesce(sum(xp_credited),0)::int INTO total_xp FROM public.connect_xp_credits WHERE student_id=p_student;
 remaining:=jsonb_build_object(
 'build',20-coalesce((rights->>'build:1')::int,0)-coalesce((rights->>'build:2')::int,0)-coalesce((rights->>'build:perfect')::int,0),
 'moves',20-coalesce((rights->>'moves:1')::int,0)-coalesce((rights->>'moves:2')::int,0)-coalesce((rights->>'moves:perfect')::int,0),
 'one',20-coalesce((rights->>'one:pass')::int,0)-coalesce((rights->>'one:perfect')::int,0),
 'three',32-coalesce((rights->>'three:pass')::int,0)-coalesce((rights->>'three:perfect')::int,0),
 'five',40-coalesce((rights->>'five:pass')::int,0)-coalesce((rights->>'five:perfect')::int,0),
 'lives',72-coalesce((rights->>'record:15')::int,0)-coalesce((rights->>'record:30')::int,0)-coalesce((rights->>'record:50')::int,0),
 'sudden',72-coalesce((rights->>'record:15')::int,0)-coalesce((rights->>'record:30')::int,0)-coalesce((rights->>'record:50')::int,0));
 decimal_remaining:=jsonb_build_object(
 'one',20-coalesce((rights->>'decimal:one:pass')::int,0)-coalesce((rights->>'decimal:one:perfect')::int,0),
 'three',32-coalesce((rights->>'decimal:three:pass')::int,0)-coalesce((rights->>'decimal:three:perfect')::int,0),
 'five',40-coalesce((rights->>'decimal:five:pass')::int,0)-coalesce((rights->>'decimal:five:perfect')::int,0),
 'lives',72-coalesce((rights->>'decimal:record:15')::int,0)-coalesce((rights->>'decimal:record:30')::int,0)-coalesce((rights->>'decimal:record:50')::int,0),
 'sudden',72-coalesce((rights->>'decimal:record:15')::int,0)-coalesce((rights->>'decimal:record:30')::int,0)-coalesce((rights->>'decimal:record:50')::int,0));
 RETURN jsonb_build_object('ok',true,'appKey','abaque-longueurs','studentId',p_student,
 'revision',coalesce(current_state.revision,0),'resetEpoch',coalesce(current_state.reset_epoch,0),
 'displayName',(SELECT display_name FROM public.connect_students WHERE id=p_student),'state',coalesce(current_state.state_data,'{}'::jsonb),'xp',jsonb_build_object('appXp',xp,'max',204,'baseMax',368,'decimalMax',164,'total',total_xp,'remaining',remaining,'remainingDecimal',decimal_remaining),
 'trophies',earned,'ruleset',1);
END $function$;

CREATE OR REPLACE FUNCTION public.connect_abaque_profile_progress_v1(p_student uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE previous jsonb; item jsonb; snapshot jsonb; archived integer;
BEGIN
 previous:=public.connect_profile_progress_v1(p_student);
 snapshot:=public.connect_abaque_snapshot_v1(p_student);
 SELECT archived_xp INTO archived FROM public.connect_parcours_history WHERE student_id=p_student AND app_key='abaque-longueurs' ORDER BY parcours_number DESC LIMIT 1;
 item:=jsonb_build_object('appKey','abaque-longueurs','xpEarned',greatest((snapshot#>>'{xp,appXp}')::int-coalesce(archived,0),0),
  'xpMax',368,'trophiesEarned',jsonb_array_length(snapshot->'trophies'),'trophiesMax',10);
 RETURN previous||jsonb_build_object('apps',coalesce(previous->'apps','[]'::jsonb)||jsonb_build_array(item));
END $function$;

CREATE OR REPLACE FUNCTION public.connect_abaque_current_waivers_v1(p_student uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
 WITH st AS (
  SELECT state_data AS s,reset_epoch FROM public.connect_states WHERE student_id=p_student AND app_key='abaque-longueurs'
 ), receipts AS (
  SELECT r.judgement AS j FROM public.connect_abaque_receipts r JOIN st ON r.reset_epoch=st.reset_epoch WHERE r.student_id=p_student
 ), stage_awards AS (
  SELECT k||':1' AS milestone,8 AS amount FROM st CROSS JOIN (VALUES ('build','stage1'),('moves','stage2')) v(k,stage) WHERE jsonb_array_length(coalesce(s#>ARRAY[stage,'passes'],'[]'::jsonb))>=1
  UNION ALL SELECT k||':2',6 FROM st CROSS JOIN (VALUES ('build','stage1'),('moves','stage2')) v(k,stage) WHERE jsonb_array_length(coalesce(s#>ARRAY[stage,'passes'],'[]'::jsonb))>=2
  UNION ALL SELECT k||':perfect',6 FROM st CROSS JOIN (VALUES ('build','stage1',12),('moves','stage2',8)) v(k,stage,max_score) WHERE coalesce((s#>>ARRAY[stage,'best'])::int,0)>=max_score
 ), conversions AS (
  SELECT (CASE WHEN j->>'route'='decimal' THEN 'decimal:' ELSE '' END)||k||':'||milestone AS milestone,CASE WHEN coalesce((j->>'assisted')::boolean,false) THEN aided ELSE full_points END AS amount
  FROM receipts CROSS JOIN (VALUES ('one','pass',3,9,12),('one','perfect',4,6,8),('three','pass',10,14,18),('three','perfect',12,10,14),('five','pass',16,21,28),('five','perfect',20,9,12)) v(k,milestone,threshold,aided,full_points)
  WHERE j->>'kind'=k AND (j->>'firstTry')::bigint>=threshold
  UNION ALL SELECT (CASE WHEN j->>'route'='decimal' THEN 'decimal:' ELSE '' END)||'record:'||threshold,CASE WHEN coalesce((j->>'assisted')::boolean,false) THEN 18 ELSE 24 END
  FROM receipts CROSS JOIN (VALUES (15),(30),(50)) v(threshold)
  WHERE j->>'kind' IN ('lives','sudden') AND (j->>'eligible')::boolean AND (j->>'firstTry')::bigint>=threshold
 ), earned AS (SELECT * FROM stage_awards UNION ALL SELECT * FROM conversions),
 capped AS (SELECT e.milestone,least(max(e.amount),r.amount) AS amount FROM earned e JOIN public.connect_abaque_rights r ON r.student_id=p_student AND r.milestone=e.milestone GROUP BY e.milestone,r.amount)
 SELECT coalesce(jsonb_object_agg(milestone,amount),'{}'::jsonb) FROM capped
$function$;

COMMIT;
