-- PROPOSAL ONLY: Hưng reviews and runs after backup. Not an automatic migration.
-- Inspect actual schema and constraints first. Do not remove official-ID uniqueness.
BEGIN;
ALTER TABLE public.races ALTER COLUMN ironman_event_id DROP NOT NULL;
ALTER TABLE public.races ADD COLUMN IF NOT EXISTS external_race_key text,
 ADD COLUMN IF NOT EXISTS external_source_url text;
ALTER TABLE public.results ADD COLUMN IF NOT EXISTS external_result_key text,
 ADD COLUMN IF NOT EXISTS external_source_url text;
CREATE UNIQUE INDEX IF NOT EXISTS races_external_race_key_unique ON public.races (external_race_key);
CREATE UNIQUE INDEX IF NOT EXISTS results_external_result_key_unique ON public.results (external_result_key);
COMMIT;
