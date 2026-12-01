-- V5 : les aides gratuites ne retirent ni XP ni éligibilité à la coupe.
-- Seul le filtre de version change ; conserve le corps actif (rejeu XP inclus).
DO $v5$
DECLARE before_def text; next_def text;
BEGIN
 SELECT pg_get_functiondef('public.connect_abaque_record_v1(uuid,uuid,boolean,uuid,uuid,bigint,bigint,jsonb)'::regprocedure) INTO STRICT before_def;
 IF position($old$('1','2','3','4')$old$ in before_def)=0 AND position($new$('1','2','3','4','5')$new$ in before_def)>0 THEN RETURN; END IF;
 IF position($old$('1','2','3','4')$old$ in before_def)=0 OR position($old$('2','3','4')$old$ in before_def)=0 OR position($old$('3','4')$old$ in before_def)=0 THEN RAISE EXCEPTION 'abaque_ruleset_drift'; END IF;
 next_def:=replace(before_def,$old$('1','2','3','4')$old$,$new$('1','2','3','4','5')$new$);
 next_def:=replace(next_def,$old$('2','3','4')$old$,$new$('2','3','4','5')$new$);
 next_def:=replace(next_def,$old$('3','4')$old$,$new$('3','4','5')$new$);
 EXECUTE next_def;
END $v5$;
