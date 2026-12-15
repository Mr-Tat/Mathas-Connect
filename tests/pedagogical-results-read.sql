\set ON_ERROR_STOP on
create role anon;
create role authenticated;
create role service_role;
create table public.connect_objective_record_school_proof_sessions(session_id uuid,student_id uuid,class_id uuid,app_key text,level integer,total integer,consumed_at timestamptz,result jsonb);
create table public.connect_objective_record_school_extended_sessions(session_id uuid,student_id uuid,class_id uuid,app_key text,mode text,level integer,total integer,consumed_at timestamptz,result jsonb);
create table public.connect_projection_score_events(event_id uuid,student_id uuid,class_id uuid,app_key text,game_mode text,game_score integer,game_total integer,game_points integer,played_at timestamptz);
create table public.connect_school_start_tickets(event_id uuid,student_id uuid,class_id uuid,app_key text,game_config jsonb);
create table public.connect_mixed_receipts(event_id uuid,student_id uuid);
create table public.connect_abaque_receipts(event_id uuid,student_id uuid,class_id uuid,created_at timestamptz,judgement jsonb);
create table public.connect_milieu_receipts(event_id uuid,student_id uuid,class_id uuid,created_at timestamptz,judgement jsonb);
\ir ../supabase/pedagogical-results/read-v1.sql
insert into public.connect_objective_record_school_proof_sessions values
 ('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000010','00000000-0000-4000-8000-000000000020','addition-ecrite-simple',1,4,now(),'{"proofVerified":true,"verifiedScore":3}'),
 ('00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000010','00000000-0000-4000-8000-000000000020','addition-ecrite-simple',1,4,null,null);
insert into public.connect_objective_record_school_extended_sessions values
 ('00000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000010','00000000-0000-4000-8000-000000000020','multiplication-ecrite-simple','sudden',2,120,now(),'{"proofVerified":true,"verifiedScore":2,"attempted":3}');
insert into public.connect_abaque_receipts values
 ('00000000-0000-4000-8000-000000000004','00000000-0000-4000-8000-000000000010','00000000-0000-4000-8000-000000000020',now(),'{"kind":"one","firstTry":3,"total":4,"points":9,"resultDots":["green","blue","purple","red"]}');
insert into public.connect_milieu_receipts values
 ('00000000-0000-4000-8000-000000000005','00000000-0000-4000-8000-000000000010','00000000-0000-4000-8000-000000000020',now(),'{"activity":"mix","mode":null,"firstGood":2,"total":3,"points":7,"items":[{"firstGood":true,"helps":[]},{"firstGood":true,"helps":["manip","decomp"]},{"firstGood":false,"helps":["decomp"]}]}');
insert into public.connect_projection_score_events values
 ('00000000-0000-4000-8000-000000000006','00000000-0000-4000-8000-000000000010','00000000-0000-4000-8000-000000000020','melange-calculs-ecrits','three-lives',5,null,50,now());
insert into public.connect_school_start_tickets values
 ('00000000-0000-4000-8000-000000000006','00000000-0000-4000-8000-000000000010','00000000-0000-4000-8000-000000000020','melange-calculs-ecrits','{"level":2,"operationsSelectedAtStart":["mul","add"]}');
insert into public.connect_mixed_receipts values
 ('00000000-0000-4000-8000-000000000006','00000000-0000-4000-8000-000000000010');
do $$
begin
 if (select count(*) from public.connect_pedagogical_results_v1)<>5 then raise exception 'unexpected rows';end if;
 if not exists(select 1 from public.connect_pedagogical_results_v1 where app_key='addition-ecrite-simple' and attempted=4 and success='{"unknown":3}') then raise exception 'historical';end if;
 if not exists(select 1 from public.connect_pedagogical_results_v1 where app_key='multiplication-ecrite-simple' and attempted=3 and correct=2 and planned is null) then raise exception 'survival';end if;
 if not exists(select 1 from public.connect_pedagogical_results_v1 where app_key='abaque-longueurs' and success='{"none":1,"virgule":1,"assisted-unknown":1}') then raise exception 'dots';end if;
 if not exists(select 1 from public.connect_pedagogical_results_v1 where app_key='milieu-segment' and success='{"none":1,"decomp+manip":1}' and failed='{"decomp":1}') then raise exception 'combination';end if;
 if not exists(select 1 from public.connect_pedagogical_results_v1 where app_key='melange-calculs-ecrits' and attempted=8 and activity='add+mul') then raise exception 'mixed';end if;
 if has_table_privilege('anon','public.connect_pedagogical_results_v1','select') or has_table_privilege('authenticated','public.connect_pedagogical_results_v1','select') then raise exception 'privacy';end if;
end $$;
