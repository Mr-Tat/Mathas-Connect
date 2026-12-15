-- Candidat additif : aucune réécriture des résultats ni des récompenses.
-- Source exclusivement issue de preuves/accusés certifiés. Ne pas exposer les journaux bruts.
-- Installer avant l'Edge de lecture ; retour arrière UI sans suppression de données.
create or replace view public.connect_pedagogical_results_v1
with (security_invoker=true) as
with written as (
 select s.session_id event_id,s.student_id,s.class_id,s.app_key,'classic'::text mode,
  s.level::text level,s.consumed_at at,s.total::bigint planned,s.total::bigint attempted,
  (s.result->>'verifiedScore')::bigint correct,s.pedagogical
 from public.connect_objective_record_school_proof_sessions s
 where s.consumed_at is not null and s.result->>'proofVerified'='true'
  and s.result->>'verifiedScore' ~ '^[0-9]{1,8}$'
 union all
 select s.session_id,s.student_id,s.class_id,s.app_key,s.mode,s.level::text,s.consumed_at,
  null::bigint,(s.result->>'attempted')::bigint,(s.result->>'verifiedScore')::bigint,s.pedagogical
 from public.connect_objective_record_school_extended_sessions s
 where s.consumed_at is not null and s.result->>'proofVerified'='true'
  and s.result->>'verifiedScore' ~ '^[0-9]{1,8}$' and s.result->>'attempted' ~ '^[0-9]{1,8}$'
),
mixed as (
 select m.event_id,m.student_id,t.class_id,t.app_key,t.game_config->>'mode' mode,
  t.game_config->>'level' level,m.created_at at,
  case when t.game_config->>'mode'='classic' then (t.game_config->>'total')::bigint end planned,
  coalesce((m.pedagogical->>'attempted')::bigint,
   case when e.game_mode='classic' then e.game_total::bigint
        when e.game_mode in ('three-lives','hard-three-lives') then e.game_score::bigint+3
        when e.game_mode in ('sudden','hard') then e.game_score::bigint+1 end) attempted,
  coalesce((m.pedagogical->>'correct')::bigint,e.game_score::bigint) correct,
  e.game_points::bigint points,m.pedagogical,
  (select string_agg(op,'+' order by op) from jsonb_array_elements_text(t.game_config->'operationsSelectedAtStart') a(op)) activity
 from public.connect_mixed_receipts m
 join public.connect_school_start_tickets t on t.event_id=m.event_id and t.student_id=m.student_id
 left join public.connect_projection_score_events e on e.event_id=m.event_id and e.student_id=m.student_id
  and e.class_id=t.class_id and e.app_key=t.app_key
 where t.app_key='melange-calculs-ecrits'
  and t.game_config->>'mode' in ('classic','three-lives','hard-three-lives','sudden','hard')
  and (m.pedagogical is not null or e.event_id is not null)
),
abaque as (
 select a.event_id,a.student_id,a.class_id,'abaque-longueurs'::text app_key,
  case a.judgement->>'kind' when 'build' then 'construction' when 'moves' then 'deplacements' else 'conversions' end activity,
  coalesce(a.judgement->>'route','classic') level,a.judgement->>'kind' mode,a.created_at at,
  case when a.judgement->>'kind' not in ('lives','sudden') then (a.judgement->>'total')::bigint end planned,
  (a.judgement->>'total')::bigint attempted,(a.judgement->>'firstTry')::bigint correct,
  (a.judgement->>'points')::bigint points,
  a.judgement,a.pedagogical
 from public.connect_abaque_receipts a
 where a.class_id is not null and a.judgement->>'total' ~ '^[0-9]{1,16}$'
  and a.judgement->>'firstTry' ~ '^[0-9]{1,16}$' and a.judgement->>'points' ~ '^[0-9]{1,16}$'
),
milieu as (
 select m.event_id,m.student_id,m.class_id,'milieu-segment'::text app_key,
  m.judgement->>'activity' activity,'native'::text level,
  coalesce(m.judgement->>'mode','classic') mode,m.created_at at,
  case when m.judgement->>'mode' is null then (m.judgement->>'total')::bigint end planned,
  (m.judgement->>'total')::bigint attempted,(m.judgement->>'firstGood')::bigint correct,
  (m.judgement->>'points')::bigint points,
  m.judgement
 from public.connect_milieu_receipts m
 where m.judgement->>'total' ~ '^[0-9]{1,16}$' and m.judgement->>'firstGood' ~ '^[0-9]{1,16}$'
  and m.judgement->>'points' ~ '^[0-9]{1,16}$'
)
select w.event_id,w.student_id,w.class_id,w.app_key,'calcul-pose'::text activity,w.level,w.mode,w.at,
 w.planned,w.attempted,w.correct,w.correct score,e.game_points::bigint points,
 coalesce(w.pedagogical->'success',jsonb_build_object('unknown',w.correct)) success,coalesce(w.pedagogical->'failed',jsonb_build_object('unknown',w.attempted-w.correct)) failed
from written w
left join public.connect_projection_score_events e on e.event_id=w.event_id and e.student_id=w.student_id
 and e.app_key=w.app_key and e.class_id=w.class_id
where w.app_key in ('addition-ecrite-simple','addition-ecrite-multiple','multiplication-ecrite-simple','soustraction-ecrite-simple')
 and w.attempted>0 and w.correct between 0 and w.attempted
union all
select m.event_id,m.student_id,m.class_id,m.app_key,m.activity,m.level,m.mode,m.at,
 m.planned,m.attempted,m.correct,m.correct,m.points,
 coalesce(m.pedagogical->'success',jsonb_build_object('unknown',m.correct)),coalesce(m.pedagogical->'failed',jsonb_build_object('unknown',m.attempted-m.correct))
from mixed m where m.attempted>0 and m.correct between 0 and m.attempted
union all
select a.event_id,a.student_id,a.class_id,a.app_key,a.activity,a.level,a.mode,a.at,
 a.planned,a.attempted,a.correct,
 case when a.mode in ('lives','sudden') then a.points else a.correct end,a.points,
 coalesce(a.pedagogical->'success',case when a.judgement->>'ruleset' in ('7','8') and d.good=a.correct and d.total=a.attempted then
   jsonb_build_object('none',d.green,'virgule',d.blue,'assisted-unknown',d.purple)
 else jsonb_build_object('unknown',a.correct) end),
 coalesce(a.pedagogical->'failed',jsonb_build_object('unknown',a.attempted-a.correct))
from abaque a
cross join lateral (
 select count(*) total,count(*) filter(where dot in ('green','blue','purple')) good,
  count(*) filter(where dot='green') green,count(*) filter(where dot='blue') blue,count(*) filter(where dot='purple') purple
 from jsonb_array_elements_text(case when jsonb_typeof(a.judgement->'resultDots')='array'
   then a.judgement->'resultDots' else '[]'::jsonb end) q(dot)
) d
where a.attempted>0 and a.correct between 0 and a.attempted
union all
select m.event_id,m.student_id,m.class_id,m.app_key,m.activity,m.level,m.mode,m.at,
 m.planned,m.attempted,m.correct,case when m.mode in ('lives','sudden') then m.points else m.correct end,m.points,
 coalesce(d.success,jsonb_build_object('unknown',m.correct)),
 coalesce(d.failed,jsonb_build_object('unknown',m.attempted-m.correct))
from milieu m
cross join lateral (
 select jsonb_object_agg(mask,n) filter(where good) success,
        jsonb_object_agg(mask,n) filter(where not good) failed
 from (
  select case when item->'helps' @> '["manip","decomp"]'::jsonb then 'decomp+manip'
              when item->'helps' @> '["manip"]'::jsonb then 'manip'
              when item->'helps' @> '["decomp"]'::jsonb then 'decomp'
              when item->'helps'='[]'::jsonb then 'none' else 'unknown' end mask,
    item->>'firstGood'='true' good,count(*) n
  from jsonb_array_elements(case when jsonb_typeof(m.judgement->'items')='array'
       then m.judgement->'items' else '[]'::jsonb end) q(item)
  group by 1,2
 ) grouped
) d
where m.attempted>0 and m.correct between 0 and m.attempted;

revoke all on public.connect_pedagogical_results_v1 from public,anon,authenticated;
grant select on public.connect_pedagogical_results_v1 to service_role;
