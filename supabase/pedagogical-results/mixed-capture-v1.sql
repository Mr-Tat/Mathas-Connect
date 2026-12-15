-- Existing native recorder remains the authority for scores, XP, tickets and ACK.
alter table public.connect_mixed_receipts add column if not exists pedagogical jsonb;
create or replace function public.connect_mixed_record_pedagogical_v1(p_student uuid,p_event uuid,p_expected_revision bigint,p_reset_epoch bigint,p_mode text,p_level integer,p_score integer,p_total integer,p_rewards jsonb,p_selected jsonb,p_completed jsonb,p_first jsonb,p_aid boolean,p_master boolean,p_pedagogical jsonb)
returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $$
declare ack jsonb; attempted integer; good jsonb; bad jsonb; masks jsonb; terminal jsonb; detailed boolean; counts jsonb;
begin
 ack:=public.connect_mixed_record_v1(p_student,p_event,p_expected_revision,p_reset_epoch,p_mode,p_level,p_score,p_total,p_rewards,p_selected,p_completed,p_first,p_aid,p_master);
 if ack->>'ok'<>'true' or ack->>'duplicate'<>'false' or p_master then return ack;end if;
 attempted:=jsonb_array_length(p_first)+case when p_mode in ('sudden','hard') then 1 else 0 end;
 masks:=p_pedagogical->'aids'; terminal:=p_pedagogical->'terminal';
 detailed:=false;
 if jsonb_typeof(masks)='array' and jsonb_array_length(masks)=jsonb_array_length(p_first) then
  detailed:=not exists(select 1 from jsonb_array_elements_text(masks) with ordinality a(mask,i)
   where mask is null or not (mask='none' or mask=case when p_completed->>(i::int-1)='mul' then 'table' else 'ruler' end));
  if p_mode in ('sudden','hard') then
   detailed:=detailed and coalesce(p_selected ? (terminal->>'op'),false) and coalesce(terminal->>'aid' in ('none',case when terminal->>'op'='mul' then 'table' else 'ruler' end),false);
  else detailed:=detailed and terminal='null'::jsonb;end if;
 end if;
 if detailed then
  with items as (
   select p_completed->>(i::int-1) op,(v='true'::jsonb) correct,masks->>(i::int-1) mask from jsonb_array_elements(p_first) with ordinality x(v,i)
   union all select terminal->>'op',false,terminal->>'aid' where p_mode in ('sudden','hard')
  ), grouped as(select correct,mask,count(*) n from items group by correct,mask)
  select coalesce(jsonb_object_agg(mask,n) filter(where correct),'{}'),coalesce(jsonb_object_agg(mask,n) filter(where not correct),'{}') into good,bad from grouped;
 else
  good:=jsonb_build_object('unknown',p_score);
  bad:=jsonb_build_object('unknown',attempted-p_score);
 end if;
 -- The actual operation distribution comes from the already validated journal.
 with items as (
  select p_completed->>(i::int-1) op,(v='true'::jsonb) correct from jsonb_array_elements(p_first) with ordinality x(v,i)
  union all select case when detailed then terminal->>'op' else 'unknown' end,false where p_mode in ('sudden','hard')
 ), grouped as(select op,count(*) n,count(*) filter(where correct) correct_n from items group by op)
 select coalesce(jsonb_object_agg(op,jsonb_build_object('attempted',n,'correct',correct_n)),'{}') into counts from grouped;
 update public.connect_mixed_receipts set pedagogical=jsonb_build_object('success',good,'failed',bad,'attempted',attempted,'correct',p_score,'operations',counts)
 where student_id=p_student and event_id=p_event and pedagogical is null;
 if not found then raise exception 'invalid_result';end if;
 return ack;
end $$;
revoke all on function public.connect_mixed_record_pedagogical_v1(uuid,uuid,bigint,bigint,text,integer,integer,integer,jsonb,jsonb,jsonb,jsonb,boolean,boolean,jsonb) from public,anon,authenticated;
grant execute on function public.connect_mixed_record_pedagogical_v1(uuid,uuid,bigint,bigint,text,integer,integer,integer,jsonb,jsonb,jsonb,jsonb,boolean,boolean,jsonb) to service_role;
