export type CaseStatus = 'DRAFT' | 'TESTING' | 'PUBLISHED' | 'SCHEDULED';

export interface CaseItem {
  id: string;
  title: string;
  subtitle: string | null;
  briefing_summary?: string | null;
  briefing_guide?: string | null;
  difficulty_reason?: string | null;
  summary?: string | null;
  description?: string | null;
  difficulty: number;
  chapters: number;
  status: CaseStatus;
  cover_image_url: string | null;
  play_count: number;
  created_at?: string;
  updated_at?: string;
}

export interface LocationItem {
  id: string;
  case_id: string;
  name: string;
  description: string | null;
  map_x: number; // Tọa độ X (%) trên bản đồ
  map_y: number; // Tọa độ Y (%) trên bản đồ
  energy_cost: number;
  unlock_clue_id: string | null;
  scene_bg_url: string | null;
}

export interface ClueItem {
  id: string;
  case_id: string;
  location_id: string | null;
  name: string;
  description: string | null;
  hotspot_x: number; // Tọa độ X (%) trên ảnh hiện trường
  hotspot_y: number; // Tọa độ Y (%) trên ảnh hiện trường
  requires_uv: boolean;
  forensic_match_target: string | null;
  forensic_match_percent: number | null;
  forensic_method?: 'fingerprint' | 'dna' | 'chemical' | null;
  forensic_hint?: string | null;
}

export const FORENSIC_METHOD_LABELS = {
  fingerprint: 'Đối chiếu dấu vân tay',
  dna: 'Xét nghiệm ADN',
  chemical: 'Phân tích thành phần hóa học',
} as const;

export function getForensicMethodLabel(method?: string | null) {
  if (method === 'fingerprint' || method === 'dna' || method === 'chemical') {
    return FORENSIC_METHOD_LABELS[method];
  }
  return null;
}

export interface ClueLinkItem {
  id: string;
  case_id: string;
  from_clue_id: string;
  to_clue_id: string;
  link_label: string | null;
}

export interface PlayerProgress {
  id?: string;
  user_id?: string;
  case_id: string;
  found_clues: string[];
  linked_pairs: [string, string][];
  forensic_done: boolean;
  suspect_stress: number;
  timeline_order: string[];
  is_solved: boolean;
  updated_at?: string;
}
