-- Action professeur autorisée le 30/11/2026 : activer le rejeu des parcours
-- démarrés à 06:24 UTC, sans remettre à zéro ni recréditer les résultats antérieurs.
-- Ne pas appliquer à une autre base ni relancer un parcours plus récent.
BEGIN;
DO $activation$
DECLARE pupil uuid; n integer:=0; waived jsonb; before_xp bigint;
BEGIN
 FOR pupil IN
  SELECT s.id FROM public.connect_students s
  JOIN public.connect_parcours_current p ON p.student_id=s.id AND p.app_key='abaque-longueurs'
  JOIN public.connect_states st ON st.student_id=s.id AND st.app_key=p.app_key
  WHERE s.archived_at IS NULL AND p.parcours_number=2 AND NOT p.repeat_xp
    AND p.started_at=timestamptz '2026-11-30 06:24:21.134368+00' AND st.reset_epoch=1
  ORDER BY s.id FOR UPDATE OF s
 LOOP
  -- Relecture après verrou, au cas où le professeur aurait relancé un parcours.
  IF NOT EXISTS(SELECT 1 FROM public.connect_parcours_current p JOIN public.connect_states st USING(student_id,app_key)
   WHERE p.student_id=pupil AND p.app_key='abaque-longueurs' AND p.parcours_number=2
    AND NOT p.repeat_xp AND p.started_at=timestamptz '2026-11-30 06:24:21.134368+00' AND st.reset_epoch=1) THEN CONTINUE; END IF;
  before_xp:=public.connect_abaque_lifetime_xp_v1(pupil);
  waived:=public.connect_abaque_current_waivers_v1(pupil);
  PERFORM public.connect_abaque_enable_replay_v1(pupil,'all',waived);
  IF public.connect_abaque_lifetime_xp_v1(pupil)<>before_xp THEN RAISE EXCEPTION 'unexpected_credit'; END IF;
  n:=n+1;
 END LOOP;
 IF n>45 THEN RAISE EXCEPTION 'unexpected_cohort'; END IF;
 RAISE NOTICE 'Activation du rejeu, sans reset ni XP rétroactifs : % parcours',n;
END $activation$;
COMMIT;
