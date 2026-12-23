-- Run once in the Supabase SQL Editor before using the verdict, timeline, and forensic hint features.
BEGIN;

ALTER TABLE public.player_progress
  ADD COLUMN IF NOT EXISTS verdict_stress INTEGER NOT NULL DEFAULT 0;

ALTER TABLE public.timeline_events
  ADD COLUMN IF NOT EXISTS supporting_clue_ids TEXT[] NOT NULL DEFAULT '{}';

ALTER TABLE public.clues
  ADD COLUMN IF NOT EXISTS forensic_method TEXT,
  ADD COLUMN IF NOT EXISTS forensic_hint TEXT;

UPDATE public.timeline_events
SET supporting_clue_ids = ARRAY['clue_watch']
WHERE case_id = 'VA-001'
  AND id = 'ev-va001-3'
  AND cardinality(supporting_clue_ids) = 0;

UPDATE public.clues
SET forensic_method = COALESCE(forensic_method, 'fingerprint'),
    forensic_hint = COALESCE(forensic_hint, 'Dấu vân tay còn lại trên mặt đồng hồ có thể được đối chiếu.')
WHERE case_id = 'VA-001' AND id = 'clue_watch'
  AND (forensic_method IS NULL OR forensic_hint IS NULL);

UPDATE public.clues
SET forensic_method = COALESCE(forensic_method, 'dna'),
    forensic_hint = COALESCE(forensic_hint, 'Có thể lấy mẫu sinh học từ vết máu để xét nghiệm ADN.')
WHERE case_id = 'VA-001' AND id = 'clue_blood'
  AND (forensic_method IS NULL OR forensic_hint IS NULL);

UPDATE public.clues
SET forensic_method = COALESCE(forensic_method, 'chemical'),
    forensic_hint = COALESCE(forensic_hint, 'Lấy mẫu bùn bám trên đế giày để phân tích thành phần đất.')
WHERE case_id = 'VA-001' AND id = 'clue_mud_print'
  AND (forensic_method IS NULL OR forensic_hint IS NULL);

COMMIT;
