ALTER TABLE public.suspects
  ADD COLUMN IF NOT EXISTS alibi TEXT,
  ADD COLUMN IF NOT EXISTS avatar_url TEXT;

NOTIFY pgrst, 'reload schema';
