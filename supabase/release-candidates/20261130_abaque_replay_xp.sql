-- Rejeu XP : droits historiques + bonus par parcours, sans double crédit.
BEGIN;
CREATE TABLE IF NOT EXISTS public.connect_abaque_replay_scopes (
 student_id uuid NOT NULL REFERENCES public.connect_students(id) ON DELETE CASCADE,
 parcours_number integer NOT NULL CHECK(parcours_number>=2),
 part text NOT NULL CHECK(part IN ('all','activity3')),
 baseline jsonb NOT NULL CHECK(jsonb_typeof(baseline)='object'),
 waived jsonb NOT NULL DEFAULT '{}'::jsonb CHECK(jsonb_typeof(waived)='object'),
 PRIMARY KEY(student_id,parcours_number)
);
ALTER TABLE public.connect_abaque_replay_scopes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.connect_abaque_replay_scopes FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON public.connect_abaque_replay_scopes TO service_role;
CREATE OR REPLACE FUNCTION public.connect_abaque_lifetime_xp_v1(p_student uuid)
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
 SELECT (coalesce((SELECT sum(amount) FROM public.connect_abaque_rights WHERE student_id=p_student),0)
 +coalesce((SELECT sum(points) FROM public.connect_parcours_xp_bonus WHERE student_id=p_student AND app_key='abaque-longueurs'),0))::integer
$$;
CREATE OR REPLACE FUNCTION public.connect_abaque_enable_replay_v1(p_student uuid,p_part text,p_waived jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE n integer; b jsonb;
BEGIN
 IF p_part NOT IN ('all','activity3') OR jsonb_typeof(p_waived) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'invalid_result'; END IF;
 SELECT parcours_number INTO STRICT n FROM public.connect_parcours_current WHERE student_id=p_student AND app_key='abaque-longueurs' FOR UPDATE;
 SELECT coalesce(jsonb_object_agg(milestone,amount),'{}'::jsonb) INTO b FROM public.connect_abaque_rights WHERE student_id=p_student;
 INSERT INTO public.connect_abaque_replay_scopes(student_id,parcours_number,part,baseline,waived) VALUES(p_student,n,p_part,b,p_waived);
 UPDATE public.connect_parcours_current SET repeat_xp=true WHERE student_id=p_student AND app_key='abaque-longueurs';
END $$;
CREATE OR REPLACE FUNCTION public.connect_abaque_award_v1(p_student uuid, p_key text, p_amount integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE maximum integer; cycle integer; scope public.connect_abaque_replay_scopes%ROWTYPE; bonus integer;
BEGIN
 maximum:=CASE p_key WHEN 'build:1' THEN 8 WHEN 'build:2' THEN 6 WHEN 'build:perfect' THEN 6
 WHEN 'moves:1' THEN 8 WHEN 'moves:2' THEN 6 WHEN 'moves:perfect' THEN 6
 WHEN 'one:pass' THEN 12 WHEN 'one:perfect' THEN 8 WHEN 'three:pass' THEN 18 WHEN 'three:perfect' THEN 14
 WHEN 'five:pass' THEN 28 WHEN 'five:perfect' THEN 12 WHEN 'record:15' THEN 24 WHEN 'record:30' THEN 24 WHEN 'record:50' THEN 24 END;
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

CREATE OR REPLACE FUNCTION public.connect_abaque_snapshot_v1(p_student uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE current_state public.connect_states%ROWTYPE; earned jsonb; remaining jsonb; rights jsonb; xp integer; total_xp integer; cycle integer; scope public.connect_abaque_replay_scopes%ROWTYPE;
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
 RETURN jsonb_build_object('ok',true,'appKey','abaque-longueurs','studentId',p_student,
 'revision',coalesce(current_state.revision,0),'resetEpoch',coalesce(current_state.reset_epoch,0),
 'displayName',(SELECT display_name FROM public.connect_students WHERE id=p_student),'state',coalesce(current_state.state_data,'{}'::jsonb),'xp',jsonb_build_object('appXp',xp,'max',204,'total',total_xp,'remaining',remaining),
 'trophies',earned,'ruleset',1);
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
 reply jsonb; record_before jsonb; day_key text:=to_char(now() AT TIME ZONE 'Europe/Brussels','YYYY-MM-DD');threshold integer;trophy text;assisted boolean;
BEGIN
 pupil:=public.connect_abaque_subject_v1(p_actor,p_class,p_teacher);
 IF pupil IS DISTINCT FROM p_student THEN RAISE EXCEPTION 'identity_binding_conflict'; END IF;
 PERFORM 1 FROM public.connect_students WHERE id=pupil AND archived_at IS NULL FOR UPDATE;
 IF NOT EXISTS(SELECT 1 FROM public.connect_apps WHERE app_key='abaque-longueurs' AND enabled) THEN RAISE EXCEPTION 'app_disabled'; END IF;
 IF p_event IS NULL OR p_revision IS NULL OR p_revision<0 OR p_epoch IS NULL OR p_epoch<0
 OR p_result->>'eventId' IS DISTINCT FROM p_event::text OR (p_result->>'ruleset' IS NULL OR p_result->>'ruleset' NOT IN ('1','2','3','4'))
 THEN RAISE EXCEPTION 'invalid_result'; END IF;
 IF p_result->>'eligible' IS NULL OR p_result->>'eligible' NOT IN ('true','false') THEN RAISE EXCEPTION 'invalid_result'; END IF;
 eligible:=(p_result->>'eligible')::boolean;
 IF p_result->>'ruleset' IN ('2','3','4') AND (p_result->>'assisted' IS NULL OR p_result->>'assisted' NOT IN ('true','false')) THEN
  RAISE EXCEPTION 'invalid_result';
 END IF;
 assisted:=p_result->>'ruleset' IN ('2','3','4') AND coalesce((p_result->>'assisted')::boolean,false);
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
 IF p_result->>'ruleset' IN ('3','4') THEN
  IF p_result->>'cleanPerfect' NOT IN ('true','false')
   OR p_result->>'cleanRecord' NOT IN ('true','false')
   OR (p_result->>'cleanPerfect')::boolean IS DISTINCT FROM
     (kind IN ('one','three','five') AND first_good=total AND NOT assisted)
   OR (p_result->>'cleanRecord')::boolean IS DISTINCT FROM
     (kind='sudden' AND NOT assisted)
  THEN RAISE EXCEPTION 'invalid_result'; END IF;
 END IF;
 IF p_result ? 'resultDots' THEN
  IF p_result->>'ruleset' NOT IN ('2','3','4') OR kind NOT IN ('one','three','five')
   OR jsonb_typeof(p_result->'resultDots') IS DISTINCT FROM 'array'
  THEN RAISE EXCEPTION 'invalid_result'; END IF;
  IF jsonb_array_length(p_result->'resultDots')<>total
   OR EXISTS(SELECT 1 FROM jsonb_array_elements_text(p_result->'resultDots') AS d(v)
    WHERE d.v NOT IN ('green','red','blue','purple'))
   OR (SELECT count(*) FROM jsonb_array_elements_text(p_result->'resultDots') AS d(v)
    WHERE d.v<>'red')<>first_good
  THEN RAISE EXCEPTION 'invalid_result'; END IF;
 END IF;
 IF NOT p_teacher AND (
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
 -- Une ancienne preuve hors ligne (V1 ou V2) peut ne pas porter ce nouveau détail.
 -- Si présent, il doit être issu de la preuve arithmétique validée par Edge.
 -- Les deux attestations d'autonomie V3 sont certifiées par l'Edge et
 -- ne peuvent pas être déduites des anciens XP ou des meilleurs scores.
 IF p_result->>'ruleset' IN ('3','4') THEN
  IF p_result->>'cleanPerfect' NOT IN ('true','false')
   OR p_result->>'cleanRecord' NOT IN ('true','false')
   OR (p_result->>'cleanPerfect')::boolean IS DISTINCT FROM
     (kind IN ('one','three','five') AND first_good=total AND NOT assisted)
   OR (p_result->>'cleanRecord')::boolean IS DISTINCT FROM
     (kind='sudden' AND NOT assisted)
  THEN RAISE EXCEPTION 'invalid_result'; END IF;
 END IF;
 IF p_result ? 'resultDots' THEN
  IF p_result->>'ruleset' NOT IN ('2','3','4') OR kind NOT IN ('one','three','five')
   OR jsonb_typeof(p_result->'resultDots') IS DISTINCT FROM 'array'
  THEN RAISE EXCEPTION 'invalid_result'; END IF;
  IF jsonb_array_length(p_result->'resultDots')<>total
   OR EXISTS(SELECT 1 FROM jsonb_array_elements_text(p_result->'resultDots') AS d(v)
    WHERE d.v NOT IN ('green','red','blue','purple'))
   OR (SELECT count(*) FROM jsonb_array_elements_text(p_result->'resultDots') AS d(v)
    WHERE d.v<>'red')<>first_good
  THEN RAISE EXCEPTION 'invalid_result'; END IF;
 END IF;
 IF NOT p_teacher AND (
  -- Les deux premieres activites gardent les deux series a 80 % quand la classe
  -- utilise le parcours pedagogique complet.
  ((SELECT a.unlock_mode FROM public.connect_abaque_classes a WHERE a.class_id=p_class AND a.enabled)='mastery_80'
   AND ((kind='moves' AND jsonb_array_length(coalesce(native#>'{stage1,passes}','[]'))<2)
    OR (kind='one' AND jsonb_array_length(coalesce(native#>'{stage2,passes}','[]'))<2)))
  -- Quel que soit le deblocage PROF (all_open ou mastery_80), les 3 sous-niveaux
  -- exigent toujours 75 % dans les series precedentes.
  OR ((SELECT a.unlock_mode FROM public.connect_abaque_classes a WHERE a.class_id=p_class AND a.enabled)
      IN ('all_open','mastery_80')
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
   IF p_result->>'ruleset' IN ('2','3','4')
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
   IF kind='one' AND first_good>=3 THEN PERFORM public.connect_abaque_award_v1(pupil,'one:pass',CASE WHEN assisted THEN 9 ELSE 12 END); END IF;
    IF kind='one' AND first_good=4 THEN PERFORM public.connect_abaque_award_v1(pupil,'one:perfect',CASE WHEN assisted THEN 6 ELSE 8 END); END IF;
   IF kind='three' AND first_good>=10 THEN PERFORM public.connect_abaque_award_v1(pupil,'three:pass',CASE WHEN assisted THEN 14 ELSE 18 END); END IF;
   IF kind='three' AND first_good=12 THEN PERFORM public.connect_abaque_award_v1(pupil,'three:perfect',CASE WHEN assisted THEN 10 ELSE 14 END); END IF;
   IF kind='five' AND first_good>=16 THEN PERFORM public.connect_abaque_award_v1(pupil,'five:pass',CASE WHEN assisted THEN 21 ELSE 28 END); END IF;
   IF kind='five' AND first_good=20 THEN PERFORM public.connect_abaque_award_v1(pupil,'five:perfect',CASE WHEN assisted THEN 9 ELSE 12 END); END IF;
   IF coalesce(native#>>'{cleanPerfect,one}','false')='true'
      AND coalesce(native#>>'{cleanPerfect,three}','false')='true'
      AND coalesce(native#>>'{cleanPerfect,five}','false')='true' THEN
    INSERT INTO public.connect_trophy_achievements(student_id,app_key,trophy_key) VALUES(pupil,'abaque-longueurs','abaque:gold') ON CONFLICT DO NOTHING;
   END IF;
  ELSE
   -- Trois paliers XP partagés entre 3 vies et Mort subite : 3, 6, 10 pages de 5 conversions.
   -- La fin de partie est obligatoirement confirmée par la preuve du serveur.
   IF eligible AND first_good>=15 THEN PERFORM public.connect_abaque_award_v1(pupil,'record:15',CASE WHEN assisted THEN 18 ELSE 24 END); END IF;
   IF eligible AND first_good>=30 THEN PERFORM public.connect_abaque_award_v1(pupil,'record:30',CASE WHEN assisted THEN 18 ELSE 24 END); END IF;
   IF eligible AND first_good>=50 THEN PERFORM public.connect_abaque_award_v1(pupil,'record:50',CASE WHEN assisted THEN 18 ELSE 24 END); END IF;
   IF kind='sudden' THEN
    native:=native||jsonb_build_object('suddenBest',greatest(coalesce((native->>'suddenBest')::int,0),first_good),
     'modes',coalesce(native->'modes','{}'::jsonb)||jsonb_build_object('sudden',CASE WHEN first_good>0 THEN 'green' ELSE 'red' END));
    -- Each record page contains five conversions. One proof represents one run;
    -- separate runs and the three-lives variant never combine for these cups.
    FOR threshold,trophy IN SELECT * FROM (VALUES (15,'abaque:sudden-bronze'),(25,'abaque:sudden-silver'),(40,'abaque:sudden-gold')) AS cups(conversions,trophy_key) LOOP
     IF first_good>=threshold AND p_result->>'cleanRecord'='true' THEN
      INSERT INTO public.connect_trophy_achievements(student_id,app_key,trophy_key)
      VALUES(pupil,'abaque-longueurs',trophy) ON CONFLICT DO NOTHING;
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
 IF earned_after>204 THEN RAISE EXCEPTION 'xp_cap'; END IF;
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

CREATE OR REPLACE FUNCTION public.connect_abaque_restart_v1(p_actor uuid, p_class uuid, p_student uuid, p_epoch bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE current_state public.connect_states%ROWTYPE; old_number integer; require_fictive boolean;
BEGIN
 SELECT pilot_only INTO require_fictive FROM public.connect_abaque_classes WHERE class_id=p_class AND enabled FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'app_class_not_open'; END IF;
 PERFORM 1 FROM public.connect_class_permissions WHERE teacher_id=p_actor AND class_id=p_class AND can_manage FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'professor_required'; END IF;
 PERFORM 1 FROM public.connect_students s JOIN public.connect_enrollments e ON e.student_id=s.id AND e.class_id=p_class AND e.left_at IS NULL
 WHERE s.id=p_student AND s.archived_at IS NULL FOR UPDATE OF s;
 IF NOT FOUND THEN RAISE EXCEPTION 'not_enrolled'; END IF;
 IF require_fictive THEN
  PERFORM 1 FROM public.connect_abaque_pilot_students WHERE student_id=p_student FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'fictive_profile_required'; END IF;
 END IF;
 INSERT INTO public.connect_states(student_id,app_key,schema_version,revision,reset_epoch,state_data)
 VALUES(p_student,'abaque-longueurs',1,0,0,'{}') ON CONFLICT DO NOTHING;
 SELECT * INTO STRICT current_state FROM public.connect_states WHERE student_id=p_student AND app_key='abaque-longueurs' FOR UPDATE;
 IF p_epoch IS NULL OR current_state.reset_epoch<>p_epoch THEN RAISE EXCEPTION 'stale_reset_epoch'; END IF;
 SELECT parcours_number INTO old_number FROM public.connect_parcours_current WHERE student_id=p_student AND app_key='abaque-longueurs';
 old_number:=coalesce(old_number,1);
 INSERT INTO public.connect_parcours_history(student_id,app_key,parcours_number,class_id,repeat_xp,state_data,archived_xp)
 VALUES(p_student,'abaque-longueurs',old_number,p_class,coalesce((SELECT repeat_xp FROM public.connect_parcours_current WHERE student_id=p_student AND app_key='abaque-longueurs'),false),current_state.state_data,
 public.connect_abaque_lifetime_xp_v1(p_student));
 INSERT INTO public.connect_parcours_current(student_id,app_key,parcours_number,repeat_xp)
 VALUES(p_student,'abaque-longueurs',old_number+1,false)
 ON CONFLICT(student_id,app_key) DO UPDATE SET parcours_number=excluded.parcours_number,repeat_xp=false,started_at=now();
 UPDATE public.connect_states SET state_data='{}',revision=revision+1,reset_epoch=reset_epoch+1,updated_at=now()
 WHERE student_id=p_student AND app_key='abaque-longueurs';
 RETURN public.connect_abaque_snapshot_v1(p_student);
END $function$;
CREATE OR REPLACE FUNCTION public.connect_abaque_restart_scope_v2(p_actor uuid,p_class uuid,p_scope text,p_part text,p_students jsonb,p_repeat boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE ack jsonb; member uuid;
BEGIN
 IF p_repeat IS NULL THEN RAISE EXCEPTION 'invalid_result'; END IF;
 ack:=public.connect_abaque_restart_scope_v1(p_actor,p_class,p_scope,p_part,p_students);
 IF p_repeat THEN
  FOR member IN SELECT (value->>'studentId')::uuid FROM jsonb_array_elements(p_students) ORDER BY 1 LOOP
   PERFORM public.connect_abaque_enable_replay_v1(member,p_part,'{}'::jsonb);
  END LOOP;
 END IF;
 RETURN ack||jsonb_build_object('repeatXp',p_repeat);
END $$;
REVOKE ALL ON FUNCTION public.connect_abaque_lifetime_xp_v1(uuid),public.connect_abaque_enable_replay_v1(uuid,text,jsonb),public.connect_abaque_restart_scope_v2(uuid,uuid,text,text,jsonb,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.connect_abaque_lifetime_xp_v1(uuid),public.connect_abaque_enable_replay_v1(uuid,text,jsonb),public.connect_abaque_restart_scope_v2(uuid,uuid,text,text,jsonb,boolean) TO service_role;
CREATE OR REPLACE FUNCTION public.connect_abaque_current_waivers_v1(p_student uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
 WITH st AS (
  SELECT state_data AS s,reset_epoch FROM public.connect_states WHERE student_id=p_student AND app_key='abaque-longueurs'
 ), receipts AS (
  SELECT r.judgement AS j FROM public.connect_abaque_receipts r JOIN st ON r.reset_epoch=st.reset_epoch WHERE r.student_id=p_student
 ), stage_awards AS (
  SELECT k||':1' AS milestone,8 AS amount FROM st CROSS JOIN (VALUES ('build','stage1'),('moves','stage2')) v(k,stage) WHERE jsonb_array_length(coalesce(s#>ARRAY[stage,'passes'],'[]'::jsonb))>=1
  UNION ALL SELECT k||':2',6 FROM st CROSS JOIN (VALUES ('build','stage1'),('moves','stage2')) v(k,stage) WHERE jsonb_array_length(coalesce(s#>ARRAY[stage,'passes'],'[]'::jsonb))>=2
  UNION ALL SELECT k||':perfect',6 FROM st CROSS JOIN (VALUES ('build','stage1',12),('moves','stage2',8)) v(k,stage,max_score) WHERE coalesce((s#>>ARRAY[stage,'best'])::int,0)>=max_score
 ), conversions AS (
  SELECT k||':'||milestone AS milestone,CASE WHEN coalesce((j->>'assisted')::boolean,false) THEN aided ELSE full_points END AS amount
  FROM receipts CROSS JOIN (VALUES ('one','pass',3,9,12),('one','perfect',4,6,8),('three','pass',10,14,18),('three','perfect',12,10,14),('five','pass',16,21,28),('five','perfect',20,9,12)) v(k,milestone,threshold,aided,full_points)
  WHERE j->>'kind'=k AND (j->>'firstTry')::bigint>=threshold
  UNION ALL SELECT 'record:'||threshold,CASE WHEN coalesce((j->>'assisted')::boolean,false) THEN 18 ELSE 24 END
  FROM receipts CROSS JOIN (VALUES (15),(30),(50)) v(threshold)
  WHERE j->>'kind' IN ('lives','sudden') AND (j->>'eligible')::boolean AND (j->>'firstTry')::bigint>=threshold
 ), earned AS (SELECT * FROM stage_awards UNION ALL SELECT * FROM conversions),
 capped AS (SELECT e.milestone,least(max(e.amount),r.amount) AS amount FROM earned e JOIN public.connect_abaque_rights r ON r.student_id=p_student AND r.milestone=e.milestone GROUP BY e.milestone,r.amount)
 SELECT coalesce(jsonb_object_agg(milestone,amount),'{}'::jsonb) FROM capped
$$;
REVOKE ALL ON FUNCTION public.connect_abaque_current_waivers_v1(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.connect_abaque_current_waivers_v1(uuid) TO service_role;
COMMIT;
