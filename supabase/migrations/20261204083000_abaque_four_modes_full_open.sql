-- Four modes per teacher decision 2026-12-04. No classroom, result or XP row is rewritten.
DO $migration$
DECLARE definition text; old_fragment text; new_fragment text;
BEGIN
 SELECT pg_get_functiondef('public.connect_abaque_record_v1(uuid,uuid,boolean,uuid,uuid,bigint,bigint,jsonb)'::regprocedure) INTO definition;
 old_fragment:='IF NOT p_teacher AND (
  -- Les deux premieres activites gardent les deux series a 80 % quand la classe
  -- utilise le parcours pedagogique complet.
  ((SELECT a.unlock_mode FROM public.connect_abaque_classes a WHERE a.class_id=p_class AND a.enabled)=''mastery_80''
   AND ((kind=''moves'' AND jsonb_array_length(coalesce(native#>''{stage1,passes}'',''[]''))<2)
    OR (kind=''one'' AND jsonb_array_length(coalesce(native#>''{stage2,passes}'',''[]''))<2)))
  -- Quel que soit le deblocage PROF (all_open ou mastery_80), les 3 sous-niveaux
  -- exigent toujours 75 % dans les series precedentes.
  OR ((SELECT a.unlock_mode FROM public.connect_abaque_classes a WHERE a.class_id=p_class AND a.enabled)
      IN (''all_open'',''mastery_80'')
   AND ((kind=''three'' AND NOT (coalesce((native#>>''{modeScores,one}'')::int, CASE WHEN native#>>''{modes,one}'' IN (''orange'',''green'') THEN 3 ELSE 0 END)>=3))
     OR (kind=''five'' AND NOT (coalesce((native#>>''{modeScores,one}'')::int, CASE WHEN native#>>''{modes,one}'' IN (''orange'',''green'') THEN 3 ELSE 0 END)>=3 AND coalesce((native#>>''{modeScores,three}'')::int, CASE WHEN native#>>''{modes,three}'' IN (''orange'',''green'') THEN 9 ELSE 0 END)>=9))
     OR (kind IN (''lives'',''sudden'') AND NOT (coalesce((native#>>''{modeScores,one}'')::int, CASE WHEN native#>>''{modes,one}'' IN (''orange'',''green'') THEN 3 ELSE 0 END)>=3 AND coalesce((native#>>''{modeScores,three}'')::int, CASE WHEN native#>>''{modes,three}'' IN (''orange'',''green'') THEN 9 ELSE 0 END)>=9 AND coalesce((native#>>''{modeScores,five}'')::int, CASE WHEN native#>>''{modes,five}'' IN (''orange'',''green'') THEN 15 ELSE 0 END)>=15))))
 ) THEN RAISE EXCEPTION ''activity_locked''; END IF;';
 new_fragment:='IF NOT p_teacher AND (
  ((SELECT a.unlock_mode FROM public.connect_abaque_classes a WHERE a.class_id=p_class AND a.enabled) IN (''through_2'',''mastery_80'')
   AND kind=''moves'' AND jsonb_array_length(coalesce(native#>''{stage1,passes}'',''[]''))<2)
  OR ((SELECT a.unlock_mode FROM public.connect_abaque_classes a WHERE a.class_id=p_class AND a.enabled)=''mastery_80''
   AND kind IN (''one'',''three'',''five'',''lives'',''sudden'')
   AND (jsonb_array_length(coalesce(native#>''{stage1,passes}'',''[]''))<2 OR jsonb_array_length(coalesce(native#>''{stage2,passes}'',''[]''))<2))
  OR ((SELECT a.unlock_mode FROM public.connect_abaque_classes a WHERE a.class_id=p_class AND a.enabled)=''mastery_80''
   AND ((kind=''three'' AND NOT (coalesce((native#>>''{modeScores,one}'')::int, CASE WHEN native#>>''{modes,one}'' IN (''orange'',''green'') THEN 3 ELSE 0 END)>=3))
     OR (kind=''five'' AND NOT (coalesce((native#>>''{modeScores,one}'')::int, CASE WHEN native#>>''{modes,one}'' IN (''orange'',''green'') THEN 3 ELSE 0 END)>=3 AND coalesce((native#>>''{modeScores,three}'')::int, CASE WHEN native#>>''{modes,three}'' IN (''orange'',''green'') THEN 9 ELSE 0 END)>=9))
     OR (kind IN (''lives'',''sudden'') AND NOT (coalesce((native#>>''{modeScores,one}'')::int, CASE WHEN native#>>''{modes,one}'' IN (''orange'',''green'') THEN 3 ELSE 0 END)>=3 AND coalesce((native#>>''{modeScores,three}'')::int, CASE WHEN native#>>''{modes,three}'' IN (''orange'',''green'') THEN 9 ELSE 0 END)>=9 AND coalesce((native#>>''{modeScores,five}'')::int, CASE WHEN native#>>''{modes,five}'' IN (''orange'',''green'') THEN 15 ELSE 0 END)>=15))))
 ) THEN RAISE EXCEPTION ''activity_locked''; END IF;';
 IF position(new_fragment IN definition)>0 THEN RETURN; END IF;
 IF length(definition)-length(replace(definition,old_fragment,''))<>length(old_fragment) THEN RAISE EXCEPTION 'abaque_four_modes_20261204_drift'; END IF;
 EXECUTE replace(definition,old_fragment,new_fragment);
END
$migration$;
