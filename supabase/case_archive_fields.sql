ALTER TABLE public.cases
  ADD COLUMN IF NOT EXISTS archive_victim_name TEXT,
  ADD COLUMN IF NOT EXISTS archive_victim_description TEXT,
  ADD COLUMN IF NOT EXISTS archive_mystery TEXT,
  ADD COLUMN IF NOT EXISTS archive_solution TEXT;

ALTER TABLE public.suspects
  ADD COLUMN IF NOT EXISTS archive_conclusion TEXT,
  ADD COLUMN IF NOT EXISTS is_culprit BOOLEAN NOT NULL DEFAULT FALSE;

NOTIFY pgrst, 'reload schema';
