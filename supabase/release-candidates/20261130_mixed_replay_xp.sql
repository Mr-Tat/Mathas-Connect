-- Rejeu Mélange : figer les montants historiques exacts, y compris les huitièmes.
BEGIN;
CREATE TABLE IF NOT EXISTS public.connect_mixed_replay_baselines(
 student_id uuid NOT NULL REFERENCES public.connect_students(id) ON DELETE CASCADE,
 parcours_number integer NOT NULL CHECK(parcours_number>=2),
 rights jsonb NOT NULL CHECK(jsonb_typeof(rights)='object'),
 PRIMARY KEY(student_id,parcours_number)
);
ALTER TABLE public.connect_mixed_replay_baselines ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.connect_mixed_replay_baselines FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT ON public.connect_mixed_replay_baselines TO service_role;
CREATE OR REPLACE FUNCTION public.connect_mixed_xp_sync_v1(p_student uuid, p_app text, p_force boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare s jsonb; h jsonb; q jsonb; i int; n int; score int; half_score int; quarter_score int; k text;
 beforexp int:=0; afterxp int:=0; totalxp int:=0; levelnow int; priorlevel int:=1;
 rulesversion int:=4; replay int:=1; repeated boolean:=false; rec record;
 full_hit boolean; half_hit boolean; quarter_hit boolean; new_points int; bonus_points int; proof jsonb;
 first_parcours_num int; half_parcours_num int; full_parcours_num int; bonusxp int:=0; award_mode text; achievement_kind text;life_points int;life_key text; replay_baseline jsonb;
begin
 if p_app NOT IN ('melange-calculs-ecrits') then raise exception 'not_integrated';end if;
 perform 1 from public.connect_students where id=p_student and archived_at is null for update;
 if not found then raise exception 'inactive_student';end if;
 select coalesce(state_data->'eligible','{}'::jsonb) into s from public.connect_states where student_id=p_student and app_key=p_app;
 s:=coalesce(s,'{}'::jsonb);
 select coalesce(state_data->'halfEligible','{}'::jsonb) into h from public.connect_states where student_id=p_student and app_key=p_app;
 h:=coalesce(h,'{}'::jsonb);
 select coalesce(state_data->'quarterEligible','{}'::jsonb) into q from public.connect_states where student_id=p_student and app_key=p_app;
 q:=coalesce(q,'{}'::jsonb);
 select coalesce(xp_credited,0) into beforexp from public.connect_xp_credits where student_id=p_student and app_key=p_app;
 beforexp:=coalesce(beforexp,0);
 select parcours_number,repeat_xp into replay,repeated from public.connect_parcours_current where student_id=p_student and app_key=p_app;
 replay:=coalesce(replay,1);repeated:=coalesce(repeated,false);
 select rights into replay_baseline from public.connect_mixed_replay_baselines where student_id=p_student and parcours_number=replay;
 -- Nine rights per level. Rate is derived from completed proof trees, never
 -- from browser points. Full rights remain capped at 594 across all levels.
 for rec in
  select levels.lvl,r.award_key,r.points,
   case r.award_key when 'classic:20:pass' then 32 when 'classic:20:bonus' then 6 else r.points/2 end half_points,
   case r.award_key when 'classic:10:bonus' then 2 when 'classic:20:bonus' then 3 else round(r.points/4.0)::int end quarter_points
  from generate_series(1,3) levels(lvl) cross join public.connect_xp_award_rules r
  where r.app_key=p_app order by levels.lvl,r.award_key
 loop
  i:=rec.lvl-1;award_mode:=split_part(rec.award_key,':',1);
  n:=split_part(rec.award_key,':',2)::int;achievement_kind:=split_part(rec.award_key,':',3);
  k:=concat_ws(':',award_mode,rec.lvl,n,nullif(achievement_kind,''));
  full_hit:=false;half_hit:=false;quarter_hit:=false;
  if award_mode='classic' then
   score:=coalesce((s#>>array['classic',i::text,n::text])::int,-1);
   half_score:=coalesce((h#>>array['classic',i::text,n::text])::int,-1);
   quarter_score:=coalesce((q#>>array['classic',i::text,n::text])::int,-1);
   if achievement_kind='pass' then full_hit:=score*5>=n*4;half_hit:=half_score*5>=n*4;quarter_hit:=quarter_score*5>=n*4;
   else full_hit:=score=n;half_hit:=half_score=n;quarter_hit:=quarter_score=n;end if;
  else
   full_hit:=(s#>>array['thresholds',award_mode,i::text,n::text])::boolean IS TRUE;
   half_hit:=(h#>>array['thresholds',award_mode,i::text,n::text])::boolean IS TRUE;
   quarter_hit:=(q#>>array['thresholds',award_mode,i::text,n::text])::boolean IS TRUE;
  end if;
  life_points:=0;
  IF award_mode IN ('sudden','hard') THEN
   life_key:=CASE WHEN award_mode='sudden' THEN 'threeLives' ELSE 'hardThreeLives' END;
   IF (s#>>ARRAY['thresholds',life_key,i::text,n::text])::boolean IS TRUE
    THEN life_points:=greatest(life_points,rec.half_points);END IF;
   IF (h#>>ARRAY['thresholds',life_key,i::text,n::text])::boolean IS TRUE
    THEN life_points:=greatest(life_points,rec.quarter_points);END IF;
   IF (q#>>ARRAY['thresholds',life_key,i::text,n::text])::boolean IS TRUE
    THEN life_points:=greatest(life_points,round(rec.points/8.0)::int);END IF;
  END IF;
  if not full_hit and not half_hit and not quarter_hit and life_points=0 then continue;end if;
  new_points:=greatest(case when full_hit then rec.points when half_hit then rec.half_points
                        when quarter_hit then rec.quarter_points else 0 end,life_points);
  insert into public.connect_xp_milestones as m(student_id,app_key,milestone_key,evidence)
  values(p_student,p_app,k,jsonb_build_object('source','record','xpPoints',new_points,
    'firstParcours',replay,'halfParcours',case when full_hit or half_hit then replay else null end,
    'fullParcours',case when full_hit then replay else null end,'xpPolicy','mixed_selected_v3'))
  on conflict(student_id,app_key,milestone_key) do update
   set evidence=m.evidence||jsonb_build_object('xpPoints',new_points,
    'halfParcours',case when coalesce((m.evidence->>'xpPoints')::int,rec.points)>=rec.half_points
       then coalesce((m.evidence->>'halfParcours')::int,(m.evidence->>'firstParcours')::int,1)
       when new_points>=rec.half_points then replay else null end,
    'fullParcours',case when full_hit then replay else null end,'xpPolicy','mixed_selected_v3')
   where coalesce((m.evidence->>'xpPoints')::int,rec.points)<new_points;
  -- A later all-three run upgrades only the missing points. Preserve when each
  -- tranche was first earned so an authorized replay cannot double a NEW top-up.
  if repeated and replay>=2 then
   if replay_baseline IS NOT NULL then
    -- Exact historical fraction; first-time upgrades are paid once by the permanent right.
    bonus_points:=least(new_points,coalesce((replay_baseline->>k)::int,0));
   else
   select evidence into proof from public.connect_xp_milestones where student_id=p_student and app_key=p_app and milestone_key=k;
   first_parcours_num:=coalesce((proof->>'firstParcours')::int,1);
   half_parcours_num:=case when coalesce((proof->>'xpPoints')::int,rec.points)>=rec.half_points
    then coalesce((proof->>'halfParcours')::int,first_parcours_num) else null end;
   full_parcours_num:=case when coalesce((proof->>'xpPoints')::int,rec.points)>=rec.points
    then coalesce((proof->>'fullParcours')::int,first_parcours_num) else null end;
   bonus_points:=case when first_parcours_num<replay then rec.quarter_points else 0 end;
   if (full_hit or half_hit) and half_parcours_num<replay then bonus_points:=bonus_points+rec.half_points-rec.quarter_points;end if;
   if full_hit and full_parcours_num<replay then bonus_points:=bonus_points+rec.points-rec.half_points;end if;
   end if;
   if bonus_points>0 then
    insert into public.connect_parcours_xp_bonus as b(student_id,app_key,parcours_number,milestone_key,points)
    values(p_student,p_app,replay,k,bonus_points)
    on conflict(student_id,app_key,parcours_number,milestone_key) do update set points=excluded.points where excluded.points>b.points;
   end if;
  end if;
 end loop;
 select coalesce(sum(least(r.points,coalesce((m.evidence->>'xpPoints')::int,r.points))),0) into afterxp
 from public.connect_xp_milestones m join public.connect_xp_award_rules r on r.app_key=m.app_key and (
 r.award_key = concat_ws(':',split_part(m.milestone_key,':',1),split_part(m.milestone_key,':',3),nullif(split_part(m.milestone_key,':',4),''))
 )
 where m.student_id=p_student and m.app_key=p_app;
 if afterxp>690 then raise exception 'xp_cap';end if;
 select coalesce(sum(points),0) into bonusxp from public.connect_parcours_xp_bonus where student_id=p_student and app_key=p_app;
 afterxp:=afterxp+bonusxp;
 insert into public.connect_xp_credits(student_id,app_key,xp_credited,evidence,ruleset_version,updated_at)
 values(p_student,p_app,afterxp,jsonb_build_object('milestones',true,'count',(select count(*) from public.connect_xp_milestones where student_id=p_student and app_key=p_app)),rulesversion,now())
 on conflict(student_id,app_key) do update set xp_credited=excluded.xp_credited,evidence=excluded.evidence,ruleset_version=excluded.ruleset_version,updated_at=now();
 select coalesce(sum(xp_credited),0) into totalxp from public.connect_xp_credits where student_id=p_student;
 levelnow=case when totalxp<300 then 1+(totalxp/50) else 7+((totalxp-300)/100) end;
 select coalesce(highest_level_reached,1) into priorlevel from public.connect_level_profiles where student_id=p_student;
 priorlevel=coalesce(priorlevel,1);
 insert into public.connect_level_profiles(student_id,highest_level_reached,level_ruleset_version,updated_at)
 values(p_student,levelnow,2,now())
 on conflict(student_id) do update set highest_level_reached=excluded.highest_level_reached,level_ruleset_version=2,updated_at=now();
 return jsonb_build_object('appXp',afterxp,'delta',afterxp-beforexp,'total',totalxp,'level',levelnow,'previousLevel',priorlevel,'next',case when levelnow<7 then levelnow*50 else 300+(levelnow-6)*100 end,'active',true,'rulesetVersion',rulesversion);
end $function$;
CREATE OR REPLACE FUNCTION public.connect_mixed_restart_one_v1(p_teacher uuid, p_class uuid, p_student uuid, p_app text, p_repeat_xp boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare previous_number integer:=1; previous_repeat boolean:=false; state_old jsonb:='{}'::jsonb;
 prev_xp integer:=0; next_number integer; old_rec record;
begin
 if p_app NOT IN ('melange-calculs-ecrits') or p_teacher is null or p_student is null or p_class is null then raise exception 'invalid_params';end if;
 if not exists(select 1 from public.connect_class_permissions where teacher_id=p_teacher and class_id=p_class and can_manage=true) then raise exception 'forbidden';end if;
 perform 1 from public.connect_students s join public.connect_enrollments e on e.student_id=s.id
 where s.id=p_student and s.archived_at is null and e.class_id=p_class and e.left_at is null for update of s;
 if not found then raise exception 'student_not_enrolled';end if;
 select parcours_number,repeat_xp into old_rec from public.connect_parcours_current where student_id=p_student and app_key=p_app for update;
 if found then previous_number:=old_rec.parcours_number;previous_repeat:=old_rec.repeat_xp;end if;
 if previous_number>=10000 then raise exception 'too_many_parcours';end if;
 select state_data into state_old from public.connect_states where student_id=p_student and app_key=p_app for update;
 state_old:=coalesce(state_old,'{}'::jsonb);
 -- Créditer toute réussite enregistrée AVANT d'archiver et de recommencer.
 perform public.connect_mixed_xp_sync_v1(p_student,p_app,false);
 -- xp_credited inclut déjà les bonus de rejeu : ne surtout pas les additionner deux fois.
 select coalesce(sum(xp_credited),0) into prev_xp from public.connect_xp_credits where student_id=p_student and app_key=p_app;
 insert into public.connect_parcours_history(student_id,app_key,parcours_number,class_id,repeat_xp,state_data,archived_xp)
 values(p_student,p_app,previous_number,p_class,previous_repeat,state_old,coalesce(prev_xp,0));
 next_number:=previous_number+1;
 if coalesce(p_repeat_xp,false) then
  insert into public.connect_mixed_replay_baselines(student_id,parcours_number,rights)
  select p_student,next_number,coalesce(jsonb_object_agg(m.milestone_key,least(r.points,coalesce((m.evidence->>'xpPoints')::int,r.points))),'{}'::jsonb)
  from public.connect_xp_milestones m join public.connect_xp_award_rules r on r.app_key=m.app_key
    and r.award_key=concat_ws(':',split_part(m.milestone_key,':',1),split_part(m.milestone_key,':',3),nullif(split_part(m.milestone_key,':',4),''))
  where m.student_id=p_student and m.app_key=p_app;
 end if;
 insert into public.connect_parcours_current(student_id,app_key,parcours_number,repeat_xp,started_at)
 values(p_student,p_app,next_number,coalesce(p_repeat_xp,false),now())
 on conflict(student_id,app_key) do update set parcours_number=excluded.parcours_number,repeat_xp=excluded.repeat_xp,started_at=excluded.started_at;
 insert into public.connect_states(student_id,app_key,schema_version,revision,reset_epoch,state_data,updated_at)
 values(p_student,p_app,1,1,1,'{}'::jsonb,now())
 on conflict(student_id,app_key) do update
 set revision=connect_states.revision+1,reset_epoch=connect_states.reset_epoch+1,
 state_data='{}'::jsonb,updated_at=now();
 return jsonb_build_object('ok',true,'studentId',p_student,'parcours',next_number,'xpReplay',coalesce(p_repeat_xp,false),'archived',previous_number);
end $function$;
COMMIT;
