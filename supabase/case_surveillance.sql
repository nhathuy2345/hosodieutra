ALTER TABLE public.cases
  ADD COLUMN IF NOT EXISTS surveillance_config JSONB;

NOTIFY pgrst, 'reload schema';
