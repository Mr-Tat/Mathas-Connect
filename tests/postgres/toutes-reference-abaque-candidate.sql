-- The reference class uses the normal Abaque authorization path.
-- Preserve the enabled status, activity gates, records and historical allowlist.
UPDATE public.connect_abaque_classes
SET pilot_only=false
WHERE class_id='4bf3400d-a315-4ea4-a2f3-afaca24dc9b9'::uuid AND pilot_only=true;
