-- Additive, service-only; old record procedure and its receipt equality unchanged.
alter table public.connect_abaque_receipts add column if not exists pedagogical jsonb;
create or replace function public.connect_validate_pedagogical_v1(p jsonb,good bigint,total bigint)
returns boolean language sql immutable set search_path=pg_catalog,public as $$
 select case when good is null or total is null or good<0 or total<good
  or jsonb_typeof(p) is distinct from 'object'
  or jsonb_typeof(p->'success') is distinct from 'object'
  or jsonb_typeof(p->'failed') is distinct from 'object' then false
 else
  not exists(select 1 from jsonb_each(p->'success') x(k,v)
     where k not in ('none','unknown','assisted-unknown','abaque','virgule','abaque+virgule','manip','decomp','decomp+manip','table','ruler','hint','table+hint','ruler+hint')
       or jsonb_typeof(v) is distinct from 'number' or v::text !~ '^[0-9]{1,16}$')
  and not exists(select 1 from jsonb_each(p->'failed') x(k,v)
     where k not in ('none','unknown','assisted-unknown','abaque','virgule','abaque+virgule','manip','decomp','decomp+manip','table','ruler','hint','table+hint','ruler+hint')
       or jsonb_typeof(v) is distinct from 'number' or v::text !~ '^[0-9]{1,16}$')
  and (select coalesce(sum(case when v::text ~ '^[0-9]{1,16}$' then v::text::numeric else -1 end),0) from jsonb_each(p->'success') x(k,v))=good
  and (select coalesce(sum(case when v::text ~ '^[0-9]{1,16}$' then v::text::numeric else -1 end),0) from jsonb_each(p->'failed') x(k,v))=total-good
 end
$$;
revoke all on function public.connect_validate_pedagogical_v1(jsonb,bigint,bigint) from public,anon,authenticated;
grant execute on function public.connect_validate_pedagogical_v1(jsonb,bigint,bigint) to service_role;
create or replace function public.connect_abaque_record_pedagogical_v1(p_actor uuid,p_class uuid,p_teacher boolean,p_student uuid,p_event uuid,p_revision bigint,p_epoch bigint,p_result jsonb,p_pedagogical jsonb)
returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $$
declare ack jsonb;
begin
 if not coalesce(public.connect_validate_pedagogical_v1(p_pedagogical,(p_result->>'firstTry')::bigint,(p_result->>'total')::bigint),false) then raise exception 'invalid_result';end if;
 ack:=public.connect_abaque_record_v1(p_actor,p_class,p_teacher,p_student,p_event,p_revision,p_epoch,p_result);
 if ack->>'duplicate'='false' and ack->>'ok'='true' then
  update public.connect_abaque_receipts set pedagogical=p_pedagogical
  where student_id=p_student and class_id=p_class and event_id=p_event and pedagogical is null;
  if not found then raise exception 'invalid_result'; end if;
 end if;
 return ack;
end $$;
revoke all on function public.connect_abaque_record_pedagogical_v1(uuid,uuid,boolean,uuid,uuid,bigint,bigint,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.connect_abaque_record_pedagogical_v1(uuid,uuid,boolean,uuid,uuid,bigint,bigint,jsonb,jsonb) to service_role;
