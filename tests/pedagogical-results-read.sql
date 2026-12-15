\set ON_ERROR_STOP on
create role anon;
create role authenticated;
create role service_role;
create table public.connect_objective_record_school_proof_sessions(session_id uuid,student_id uuid,class_id uuid,app_key text,level integer,total integer,consumed_at timestamptz,result jsonb);
create table public.connect_objective_record_school_extended_sessions(session_id uuid,student_id uuid,class_id uuid,app_key text,mode text,level integer,total integer,consumed_at timestamptz,result jsonb);
create table public.connect_projection_score_events(event_id uuid,student_id uuid,class_id uuid,app_key text,game_mode text,game_score integer,game_total integer,game_points integer,played_at timestamptz);
create table public.connect_school_start_tickets(event_id uuid,student_id uuid,class_id uuid,app_key text,game_config jsonb);
create table public.connect_mixed_receipts(event_id uuid,student_id uuid,created_at timestamptz default now());
create table public.connect_abaque_receipts(event_id uuid,student_id uuid,class_id uuid,created_at timestamptz,judgement jsonb);
create table public.connect_milieu_receipts(event_id uuid,student_id uuid,class_id uuid,created_at timestamptz,judgement jsonb);
create function public.connect_abaque_record_v1(uuid,uuid,boolean,uuid,uuid,bigint,bigint,jsonb) returns jsonb language plpgsql as $$
begin
 if exists(select 1 from public.connect_abaque_receipts where event_id=$5) then return '{"ok":true,"duplicate":true}';end if;
 insert into public.connect_abaque_receipts(event_id,student_id,class_id,created_at,judgement) values($5,$4,$2,now(),$8);
 return '{"ok":true,"duplicate":false}';
end $$;
\ir ../supabase/pedagogical-results/abaque-capture-v1.sql
create function public.connect_mixed_record_v1(uuid,uuid,bigint,bigint,text,integer,integer,integer,jsonb,jsonb,jsonb,jsonb,boolean,boolean) returns jsonb language plpgsql as $$
begin
 if exists(select 1 from public.connect_mixed_receipts where event_id=$2) then return '{"ok":true,"duplicate":true}';end if;
 insert into public.connect_mixed_receipts(event_id,student_id) values($2,$1);
 return '{"ok":true,"duplicate":false}';
end $$;
\ir ../supabase/pedagogical-results/mixed-capture-v1.sql
\ir ../supabase/pedagogical-results/written-capture-v1.sql
\ir ../supabase/pedagogical-results/read-v1.sql
insert into public.connect_objective_record_school_proof_sessions values
 ('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000010','00000000-0000-4000-8000-000000000020','addition-ecrite-simple',1,4,now(),'{"proofVerified":true,"verifiedScore":3}'),
 ('00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000010','00000000-0000-4000-8000-000000000020','addition-ecrite-simple',1,4,null,null);
insert into public.connect_objective_record_school_extended_sessions values
 ('00000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000010','00000000-0000-4000-8000-000000000020','multiplication-ecrite-simple','sudden',2,120,now(),'{"proofVerified":true,"verifiedScore":2,"attempted":3}');
insert into public.connect_abaque_receipts values
 ('00000000-0000-4000-8000-000000000004','00000000-0000-4000-8000-000000000010','00000000-0000-4000-8000-000000000020',now(),'{"kind":"one","ruleset":7,"firstTry":3,"total":4,"points":9,"resultDots":["green","blue","purple","red"]}');
insert into public.connect_milieu_receipts values
 ('00000000-0000-4000-8000-000000000005','00000000-0000-4000-8000-000000000010','00000000-0000-4000-8000-000000000020',now(),'{"activity":"mix","mode":null,"firstGood":2,"total":3,"points":7,"items":[{"firstGood":true,"helps":[]},{"firstGood":true,"helps":["manip","decomp"]},{"firstGood":false,"helps":["decomp"]}]}');
insert into public.connect_projection_score_events values
 ('00000000-0000-4000-8000-000000000006','00000000-0000-4000-8000-000000000010','00000000-0000-4000-8000-000000000020','melange-calculs-ecrits','three-lives',5,null,50,now());
insert into public.connect_school_start_tickets values
 ('00000000-0000-4000-8000-000000000006','00000000-0000-4000-8000-000000000010','00000000-0000-4000-8000-000000000020','melange-calculs-ecrits','{"level":2,"mode":"three-lives","operationsSelectedAtStart":["mul","add"]}');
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

do $$
declare student uuid:='00000000-0000-4000-8000-000000000010'; cls uuid:='00000000-0000-4000-8000-000000000020'; evt uuid:='00000000-0000-4000-8000-000000000007';
begin
 if public.connect_validate_pedagogical_v1('{"success":{"none":18},"failed":{"none":3}}',17,20) then raise exception 'bad sum';end if;
 if not public.connect_validate_pedagogical_v1('{"success":{"none":7,"ruler":7,"ruler+hint":3},"failed":{"ruler":1,"ruler+hint":2}}',17,20) then raise exception 'written combined ruler';end if;
 if public.connect_validate_pedagogical_v1('{"success":{"none":7,"ruler":7,"ruler+hint":4},"failed":{"ruler":1,"ruler+hint":2}}',17,20) then raise exception 'written combined invalid sum';end if;
 perform public.connect_abaque_record_pedagogical_v1(student,cls,false,student,evt,0,0,'{"kind":"five","firstTry":17,"total":20,"points":38}', '{"success":{"none":7,"abaque":7,"abaque+virgule":3},"failed":{"virgule":3}}');
 perform public.connect_abaque_record_pedagogical_v1(student,cls,false,student,evt,0,0,'{"kind":"five","firstTry":17,"total":20,"points":38}', '{"success":{"none":17},"failed":{"none":3}}');
 if not exists(select 1 from public.connect_pedagogical_results_v1 where event_id=evt and success='{"none":7,"abaque":7,"abaque+virgule":3}' and failed='{"virgule":3}') then raise exception 'capture/duplicate';end if;
end $$;

do $$
declare student uuid:='00000000-0000-4000-8000-000000000010'; evt uuid:='00000000-0000-4000-8000-000000000008'; data jsonb;
begin
 perform public.connect_mixed_record_pedagogical_v1(student,evt,0,0,'sudden',2,2,null,null,'["add","mul"]','["add","mul"]','[true,true]',true,false,'{"aids":["ruler","table"],"terminal":{"op":"add","aid":"none"}}');
 select pedagogical into data from public.connect_mixed_receipts where event_id=evt;
 insert into public.connect_school_start_tickets values(evt,student,'00000000-0000-4000-8000-000000000020','melange-calculs-ecrits','{"level":2,"mode":"sudden","operationsSelectedAtStart":["add","mul"]}');
 if not exists(select 1 from public.connect_pedagogical_results_v1 where event_id=evt and attempted=3 and correct=2 and points is null) then raise exception 'private result without projection';end if;
 if data->'success'<>'{"ruler":1,"table":1}' or data->'failed'<>'{"none":1}' or data->'operations'->'add'<>'{"attempted":2,"correct":1}' then raise exception 'mixed capture';end if;
end $$;

do $$
begin
 if not public.connect_written_item_correct_v1('addition-ecrite-simple','{"a":"27","b":"18"}','{"digits":["5","4"],"carries":["","1"]}') then raise exception 'addition correct';end if;
 if public.connect_written_item_correct_v1('addition-ecrite-simple','{"a":"27","b":"18"}','{"digits":["5","4"],"carries":["",""]}') then raise exception 'missing carry';end if;
 if not public.connect_written_item_correct_v1('addition-ecrite-multiple','{"addends":["27","18","35"]}','{"digits":["0","8"],"carries":["","2"]}') then raise exception 'multiple correct';end if;
 if not public.connect_written_item_correct_v1('multiplication-ecrite-simple','{"a":"23","m":4}','{"digits":["2","9"],"carries":["",""]}') then raise exception 'mul optional carry';end if;
 if public.connect_written_item_correct_v1('multiplication-ecrite-simple','{"a":"23","m":4}','{"digits":["2","9"],"carries":["","2"]}') then raise exception 'mul incorrect carry';end if;
 if not public.connect_written_item_correct_v1('soustraction-ecrite-simple','{"a":"34","b":"12"}','{"answer":"22"}') then raise exception 'sub correct';end if;
end $$;
