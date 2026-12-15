-- No new score path: original proof validators run first, with their original payload.
alter table public.connect_objective_record_school_proof_sessions add column if not exists pedagogical jsonb;
alter table public.connect_objective_record_school_extended_sessions add column if not exists pedagogical jsonb;
create or replace function public.connect_written_item_correct_v1(p_app text,q jsonb,a jsonb)
returns boolean language plpgsql immutable set search_path=pg_catalog,public as $$
declare terms jsonb; n numeric; product numeric; partial numeric; pow numeric; j integer; expected text; actual text;
begin
 if p_app='soustraction-ecrite-simple' then return (a->>'answer')::numeric=(q->>'a')::numeric-(q->>'b')::numeric;end if;
 if p_app='multiplication-ecrite-simple' then
  n:=(q->>'a')::numeric;product:=n*(q->>'m')::numeric;
 else
  terms:=coalesce(q->'addends',jsonb_build_array(q->>'a',q->>'b'));
  select sum(v::numeric) into product from jsonb_array_elements_text(terms) x(v);
 end if;
 for j in 0..jsonb_array_length(a->'digits')-1 loop
  expected:=mod(trunc(product/power(10::numeric,j)),10)::text;
  if a->'digits'->>j is distinct from expected then return false;end if;
 end loop;
 for j in 1..jsonb_array_length(a->'carries')-1 loop
  pow:=power(10::numeric,j);
  if p_app='multiplication-ecrite-simple' then
   expected:=trunc(mod(n,pow)*(q->>'m')::numeric/pow)::text;
  else
   select trunc(sum(mod(v::numeric,pow))/pow)::text into expected from jsonb_array_elements_text(terms) x(v);
  end if;
  if expected='0' then expected:='';end if;
  actual:=a->'carries'->>j;
  if expected='' and actual='0' then actual:='';end if;
  if p_app='multiplication-ecrite-simple' and actual='' then continue;end if;
  if actual is distinct from expected then return false;end if;
 end loop;
 return true;
end $$;
create or replace function public.connect_written_finish_pedagogical_v1(p_student uuid,p_class uuid,p_app text,p_session uuid,p_answers jsonb,p_extended boolean)
returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $$
declare cleaned jsonb; questions jsonb; ack jsonb; good jsonb; bad jsonb; verified integer; attempted integer; payload jsonb;
begin
 if jsonb_typeof(p_answers) is distinct from 'array' then raise exception 'invalid_proof_answers';end if;
 select jsonb_agg(a-'pedagogicalAid' order by i) into cleaned from jsonb_array_elements(p_answers) with ordinality x(a,i);
 if p_app='multiplication-ecrite-simple' then
  if p_extended then ack:=public.connect_objective_record_school_mul_finish_extended_v1(p_student,p_class,p_session,cleaned);
  else ack:=public.connect_objective_record_school_mul_finish_classic_v1(p_student,p_class,p_session,cleaned);end if;
 elsif p_app='soustraction-ecrite-simple' then
  if p_extended then ack:=public.connect_objective_record_school_sub_finish_extended_v1(p_student,p_class,p_session,cleaned);
  else ack:=public.connect_objective_record_school_sub_finish_classic_v1(p_student,p_class,p_session,cleaned);end if;
 elsif p_app in ('addition-ecrite-simple','addition-ecrite-multiple') then
  if p_extended then ack:=public.connect_objective_record_school_finish_extended_v1(p_student,p_class,p_app,p_session,cleaned);
  elsif p_app='addition-ecrite-simple' then ack:=public.connect_objective_record_school_finish_add_v1(p_student,p_class,p_session,cleaned);
  else ack:=public.connect_objective_record_school_finish_multi_v1(p_student,p_class,p_session,cleaned);end if;
 else raise exception 'invalid_proof_answers';end if;
 if ack->>'ok'<>'true' or ack->>'proofVerified'<>'true' or ack->>'duplicate'='true' then return ack;end if;
 verified:=(ack->>'verifiedScore')::integer;attempted:=jsonb_array_length(cleaned);
 -- If a new evidence parser ever disagrees with the official grade, preserve
 -- the official result and mark autonomy unknown, never change the grade.
 begin
  if p_extended then select s.questions into questions from public.connect_objective_record_school_extended_sessions s where s.session_id=p_session and s.student_id=p_student and s.class_id=p_class and s.app_key=p_app;
  else select s.questions into questions from public.connect_objective_record_school_proof_sessions s where s.session_id=p_session and s.student_id=p_student and s.class_id=p_class and s.app_key=p_app;end if;
  with items as (
   select public.connect_written_item_correct_v1(p_app,questions->(i::int-1),a-'pedagogicalAid') correct,
    case when a->>'pedagogicalAid' in ('none','hint') then a->>'pedagogicalAid'
     when p_app='multiplication-ecrite-simple' and a->>'pedagogicalAid' in ('table','table+hint') then a->>'pedagogicalAid'
     when p_app in ('addition-ecrite-simple','addition-ecrite-multiple') and a->>'pedagogicalAid' in ('ruler','ruler+hint') then a->>'pedagogicalAid'
     else 'unknown' end mask
   from jsonb_array_elements(p_answers) with ordinality x(a,i)
  ), grouped as(select correct,mask,count(*) n from items group by correct,mask)
  select coalesce(jsonb_object_agg(mask,n) filter(where correct),'{}'),coalesce(jsonb_object_agg(mask,n) filter(where not correct),'{}') into good,bad from grouped;
  payload:=jsonb_build_object('success',good,'failed',bad);
  if not public.connect_validate_pedagogical_v1(payload,verified,attempted) then payload:=null;end if;
 exception when others then payload:=null;
 end;
 if payload is null then payload:=jsonb_build_object('success',jsonb_build_object('unknown',verified),'failed',jsonb_build_object('unknown',attempted-verified));end if;
 if p_extended then update public.connect_objective_record_school_extended_sessions set pedagogical=payload where session_id=p_session and student_id=p_student and class_id=p_class and app_key=p_app and pedagogical is null;
 else update public.connect_objective_record_school_proof_sessions set pedagogical=payload where session_id=p_session and student_id=p_student and class_id=p_class and app_key=p_app and pedagogical is null;end if;
 return ack;
end $$;
revoke all on function public.connect_written_item_correct_v1(text,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.connect_written_item_correct_v1(text,jsonb,jsonb) to service_role;
revoke all on function public.connect_written_finish_pedagogical_v1(uuid,uuid,text,uuid,jsonb,boolean) from public,anon,authenticated;
grant execute on function public.connect_written_finish_pedagogical_v1(uuid,uuid,text,uuid,jsonb,boolean) to service_role;
