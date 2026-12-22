import { supabase } from '@/lib/supabase';

export type ArchiveRecord = Record<string, unknown>;

export interface CaseArchiveData extends ArchiveRecord {
  id: string;
  title?: string | null;
  subtitle?: string | null;
  difficulty?: number | null;
  cover_image_url?: string | null;
  locations?: ArchiveRecord[];
  clues?: ArchiveRecord[];
  suspects?: ArchiveRecord[];
  clue_links?: ArchiveRecord[];
  timeline_events?: ArchiveRecord[];
}

export async function loadCaseArchiveData(caseId: string): Promise<CaseArchiveData> {
  const [
    { data: caseData, error: caseError },
    { data: locations, error: locationsError },
    { data: clues, error: cluesError },
    { data: suspects, error: suspectsError },
    { data: clueLinks, error: linksError },
    { data: timelineEvents, error: timelineError },
  ] = await Promise.all([
    supabase.from('cases').select('*').eq('id', caseId).maybeSingle(),
    supabase.from('locations').select('*').eq('case_id', caseId),
    supabase.from('clues').select('*').eq('case_id', caseId),
    supabase.from('suspects').select('*').eq('case_id', caseId),
    supabase.from('clue_links').select('*').eq('case_id', caseId),
    supabase.from('timeline_events').select('*').eq('case_id', caseId),
  ]);

  const error =
    caseError || locationsError || cluesError || suspectsError || linksError || timelineError;
  if (error) throw new Error(`Không thể tải sách lưu trữ: ${error.message}`);
  if (!caseData) throw new Error(`Không tìm thấy hồ sơ vụ án ${caseId}.`);

  return {
    ...(caseData as ArchiveRecord),
    id: caseId,
    locations: (locations ?? []) as ArchiveRecord[],
    clues: (clues ?? []) as ArchiveRecord[],
    suspects: (suspects ?? []) as ArchiveRecord[],
    clue_links: (clueLinks ?? []) as ArchiveRecord[],
    timeline_events: (timelineEvents ?? []) as ArchiveRecord[],
  };
}
