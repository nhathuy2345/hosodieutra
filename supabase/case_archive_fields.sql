ALTER TABLE public.cases
  ADD COLUMN IF NOT EXISTS archive_victim_name TEXT,
  ADD COLUMN IF NOT EXISTS archive_victim_description TEXT,
  ADD COLUMN IF NOT EXISTS archive_mystery TEXT,
  ADD COLUMN IF NOT EXISTS archive_solution TEXT;

ALTER TABLE public.cases
  ADD COLUMN IF NOT EXISTS briefing_summary TEXT,
  ADD COLUMN IF NOT EXISTS briefing_guide TEXT,
  ADD COLUMN IF NOT EXISTS cover_image_url TEXT;

UPDATE public.cases
SET
  difficulty = 1,
  briefing_summary = COALESCE(
    briefing_summary,
    'Thi thể Lê Minh, quản lý Kho số 4 ở Bến Cảng, được phát hiện sau một cuộc giằng co. Hãy đối chiếu vật chứng, lời khai và trình tự thời gian.'
  ),
  briefing_guide = COALESCE(
    briefing_guide,
    'Khám nghiệm hiện trường theo thứ tự số đánh trên mỗi manh mối. Dùng UV cho dấu vết ẩn, phân tích pháp y theo từng mẫu, rồi nối dữ kiện trên bảng manh mối.'
  ),
  cover_image_url = COALESCE(cover_image_url, '/images/case-harbor.jpg')
WHERE id = 'VA-001';

ALTER TABLE public.suspects
  ADD COLUMN IF NOT EXISTS archive_conclusion TEXT,
  ADD COLUMN IF NOT EXISTS is_culprit BOOLEAN NOT NULL DEFAULT FALSE;

NOTIFY pgrst, 'reload schema';
