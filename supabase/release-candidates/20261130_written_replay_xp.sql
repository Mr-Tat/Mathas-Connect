-- Rejeu CE : seule une tranche historique est éligible au bonus.
BEGIN;
CREATE OR REPLACE FUNCTION public.connect_xp_sync_v2(p_student uuid, p_app text, p_force boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare s jsonb; i int; n int; score int; best int; k text; added int:=0; beforexp int:=0; afterxp int:=0; totalxp int:=0; levelnow int; priorlevel int:=1; rulesversion int:=3; replay int:=1; repeated boolean:=false; rec record; earned boolean; bonusxp int:=0; replay_started timestamptz; milestone_full text; milestone_half text; milestone_extra text;
begin
 if p_app NOT IN ('addition-ecrite-simple','multiplication-ecrite-simple','soustraction-ecrite-simple','addition-ecrite-multiple') then raise exception 'not_integrated';end if;
 perform 1 from public.connect_students where id=p_student and archived_at is null for update;
 if not found then raise exception 'inactive_student';end if;
 select coalesce(state_data,'{}'::jsonb) into s from public.connect_states where student_id=p_student and app_key=p_app;
 s:=coalesce(s,'{}'::jsonb);
 select coalesce(xp_credited,0) into beforexp from public.connect_xp_credits where student_id=p_student and app_key=p_app;
 beforexp:=coalesce(beforexp,0);
 select parcours_number,repeat_xp,started_at into replay,repeated,replay_started from public.connect_parcours_current where student_id=p_student and app_key=p_app;
 replay:=coalesce(replay,1);repeated:=coalesce(repeated,false);
 for i in 0..2 loop
  for n in select unnest(array[4,10,20]) loop
   score=coalesce((s#>>array['classic',i::text,n::text])::int,-1);
   if n=4 and score=4 then
    k='classic:'||(i+1)||':4:perfect';
    insert into public.connect_xp_milestones(student_id,app_key,milestone_key,evidence) values(p_student,p_app,k,jsonb_build_object('source','record','score',score)) on conflict do nothing;
   elsif n in (10,20) then
    if score*5>=n*4 then
     k='classic:'||(i+1)||':'||n||':pass';
     insert into public.connect_xp_milestones(student_id,app_key,milestone_key,evidence) values(p_student,p_app,k,jsonb_build_object('source','record','score',score)) on conflict do nothing;
    end if;
    if score=n then
     k='classic:'||(i+1)||':'||n||':bonus';
     insert into public.connect_xp_milestones(student_id,app_key,milestone_key,evidence) values(p_student,p_app,k,jsonb_build_object('source','record','score',score)) on conflict do nothing;
    end if;
   end if;
  end loop;
  if p_app in ('addition-ecrite-simple','addition-ecrite-multiple','multiplication-ecrite-simple','soustraction-ecrite-simple') then
  -- A 3-vies proof earns 5 XP for each survival tier; a genuine
  -- Mort subite proof can complete the same tier to 10 XP total.
  -- Historical full milestones remain untouched and fully credited.
  for rec in select mode_name, thresholds from
    (values ('sudden',array[5,10]),('hard',array[3,7])) AS modes(mode_name,thresholds)
  loop
   score:=coalesce((s#>>array[rec.mode_name,i::text])::int,0);
   best:=coalesce((s#>>array[case when rec.mode_name='sudden' then 'threeLives' when p_app='soustraction-ecrite-simple' then 'hardThreeLives' else 'hardThree' end,i::text])::int,0);
   for n in select unnest(rec.thresholds) loop
    milestone_full:=rec.mode_name||':'||(i+1)||':'||n;
    milestone_half:=milestone_full||':half';
    milestone_extra:=milestone_full||':complement';
    if score>=n then
     if not exists(select 1 from public.connect_xp_milestones
        where student_id=p_student and app_key=p_app and milestone_key=milestone_full) then
      k:=case when exists(select 1 from public.connect_xp_milestones
        where student_id=p_student and app_key=p_app and milestone_key=milestone_half)
        then milestone_extra else milestone_full end;
      insert into public.connect_xp_milestones(student_id,app_key,milestone_key,evidence)
        values(p_student,p_app,k,jsonb_build_object('source','record','mode',rec.mode_name,'score',score))
        on conflict do nothing;
     end if;
    elsif best>=n then
     if not exists(select 1 from public.connect_xp_milestones
        where student_id=p_student and app_key=p_app and milestone_key=milestone_full) then
      insert into public.connect_xp_milestones(student_id,app_key,milestone_key,evidence)
        values(p_student,p_app,milestone_half,jsonb_build_object('source','record','mode',rec.mode_name||'-three-lives','score',best))
        on conflict do nothing;
     end if;
    end if;
   end loop;
  end loop;
  else
   -- Other integrated games retain their existing survival XP rules.
   score=coalesce((s#>>array['sudden',i::text])::int,0);
   for n in select unnest(array[5,10]) loop
    if score>=n then
     k='sudden:'||(i+1)||':'||n;
     insert into public.connect_xp_milestones(student_id,app_key,milestone_key,evidence)
      values(p_student,p_app,k,jsonb_build_object('source','record','score',score)) on conflict do nothing;
    end if;
   end loop;
   score=coalesce((s#>>array['hard',i::text])::int,0);
   for n in select unnest(array[3,7]) loop
    if score>=n then
     k='hard:'||(i+1)||':'||n;
     insert into public.connect_xp_milestones(student_id,app_key,milestone_key,evidence)
      values(p_student,p_app,k,jsonb_build_object('source','record','score',score)) on conflict do nothing;
    end if;
   end loop;
  end if;
 end loop;
 select coalesce(sum(r.points),0) into afterxp
 from public.connect_xp_milestones m join public.connect_xp_award_rules r on r.app_key=m.app_key and (
 r.award_key = concat_ws(':',split_part(m.milestone_key,':',1),split_part(m.milestone_key,':',3),nullif(split_part(m.milestone_key,':',4),''))
 )
 where m.student_id=p_student and m.app_key=p_app;
 select greatest(0,afterxp-coalesce((select points from public.connect_xp_survival_legacy_offsets_v1 where student_id=p_student and app_key=p_app),0)) into afterxp; if afterxp>594 then raise exception 'xp_cap';end if;
 if repeated and replay>=2 then
  -- Only milestones acquired before the current parcours can generate
  -- replay XP. Fresh rights discovered in this parcours do not double-credit.
  for rec in select m.milestone_key,r.points from public.connect_xp_milestones m join public.connect_xp_award_rules r
    on r.app_key=m.app_key and r.award_key=concat_ws(':',split_part(m.milestone_key,':',1),split_part(m.milestone_key,':',3),nullif(split_part(m.milestone_key,':',4),''))
   where m.student_id=p_student and m.app_key=p_app and m.achieved_at<replay_started loop
   if p_app in ('addition-ecrite-simple','addition-ecrite-multiple','multiplication-ecrite-simple','soustraction-ecrite-simple')
    and split_part(rec.milestone_key,':',1) in ('sudden','hard') then continue; end if;
   earned:=false;i:=split_part(rec.milestone_key,':',2)::int-1;n:=split_part(rec.milestone_key,':',3)::int;
   if split_part(rec.milestone_key,':',1)='classic' then
     score:=coalesce((s#>>array['classic',i::text,n::text])::int,-1);
     if n=4 then earned:=score=4;
     elsif n in(10,20) then earned:=case when split_part(rec.milestone_key,':',4)='bonus' then score=n else score*5>=n*4 end;end if;
   elsif split_part(rec.milestone_key,':',1)='sudden' then
     earned:=coalesce((s#>>array['sudden',i::text])::int,0)>=n;
   elsif split_part(rec.milestone_key,':',1)='hard' then
     earned:=coalesce((s#>>array['hard',i::text])::int,0)>=n;
   end if;
   if earned then insert into public.connect_parcours_xp_bonus(student_id,app_key,parcours_number,milestone_key,points)
    values(p_student,p_app,replay,rec.milestone_key,rec.points) on conflict do nothing;end if;
  end loop;
  if p_app in ('addition-ecrite-simple','addition-ecrite-multiple','multiplication-ecrite-simple','soustraction-ecrite-simple') then
  -- For already known survival tiers, replay in 3-vies earns the first 5,
  -- and real sudden death the complementary 5, independent of the
  -- mode used during the original parcours.
  for i in 0..2 loop
   for rec in select mode_name, thresholds from
     (values ('sudden',array[5,10]),('hard',array[3,7])) AS modes(mode_name,thresholds)
   loop
    score:=coalesce((s#>>array[rec.mode_name,i::text])::int,0);
    best:=coalesce((s#>>array[case when rec.mode_name='sudden' then 'threeLives' when p_app='soustraction-ecrite-simple' then 'hardThreeLives' else 'hardThree' end,i::text])::int,0);
    for n in select unnest(rec.thresholds) loop
     milestone_full:=rec.mode_name||':'||(i+1)||':'||n;
     milestone_half:=milestone_full||':half';
     milestone_extra:=milestone_full||':complement';
     -- A first-time complement earns its permanent 10 XP, not a second replay bonus.
     if greatest(score,best)>=n and exists (select 1 from public.connect_xp_milestones m where
       m.student_id=p_student and m.app_key=p_app and m.achieved_at<replay_started
       and m.milestone_key in (milestone_full,milestone_half)) then
      insert into public.connect_parcours_xp_bonus(student_id,app_key,parcours_number,milestone_key,points)
       values(p_student,p_app,replay,milestone_half,10) on conflict do nothing;
     end if;
     if score>=n and exists (select 1 from public.connect_xp_milestones m where
       m.student_id=p_student and m.app_key=p_app and m.achieved_at<replay_started
       and m.milestone_key in (milestone_full,milestone_extra)) then
      insert into public.connect_parcours_xp_bonus(student_id,app_key,parcours_number,milestone_key,points)
       values(p_student,p_app,replay,milestone_extra,10) on conflict do nothing;
     end if;
    end loop;
   end loop;
  end loop;
  end if;
 end if;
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
 return jsonb_build_object('appXp',afterxp,'delta',afterxp-beforexp,'total',totalxp,'level',levelnow,'previousLevel',priorlevel,'next',case when levelnow<7 then levelnow*50 else 300+(levelnow-6)*100 end,'active',true,'rulesetVersion',2);
end $function$;
COMMIT;
