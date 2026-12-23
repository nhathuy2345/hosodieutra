import { supabase } from '@/lib/supabase';
import { loadProgress } from '@/lib/progress';
import type { PlayerProgress } from '@/lib/progress';

export interface InvestigationStep {
  key: 'scene' | 'lab' | 'board' | 'interrogate' | 'timeline' | 'verdict';
  label: string;
  description: string;
  href: string;
}

const STEPS: Omit<InvestigationStep, 'href'>[] = [
  {
    key: 'scene',
    label: 'Khám nghiệm hiện trường',
    description: 'Tìm và thu thập các vật chứng còn thiếu.',
  },
  {
    key: 'lab',
    label: 'Phân tích pháp y',
    description: 'Đối chiếu mẫu vật và chọn chứng cứ giải thích kết quả.',
  },
  {
    key: 'board',
    label: 'Xâu chuỗi manh mối',
    description: 'Nối các dữ kiện và xác định vật chứng hỗ trợ giả thuyết.',
  },
  {
    key: 'interrogate',
    label: 'Thẩm vấn nghi phạm',
    description: 'Đối chất lời khai bằng các vật chứng đã thu thập.',
  },
  {
    key: 'timeline',
    label: 'Tái hiện vụ án',
    description: 'Sắp xếp sự kiện và xác định vật chứng neo mốc thời gian.',
  },
  {
    key: 'verdict',
    label: 'Kết luận vụ án',
    description: 'Chọn nghi phạm và trình bày chuỗi chứng cứ.',
  },
];

function makeStep(
  caseId: string,
  key: InvestigationStep['key']
): InvestigationStep {
  const step = STEPS.find((item) => item.key === key);
  if (!step) throw new Error(`Không tìm thấy bước điều tra ${key}.`);
  return { ...step, href: `/case/${caseId}/${key}` };
}

function pairKey(from: string, to: string) {
  return [from, to].sort().join('|');
}

export async function loadNextInvestigationStep(
  caseId: string,
  savedProgress?: Partial<PlayerProgress>
): Promise<InvestigationStep> {
  const [progress, clueResult, linkResult, scriptResponse] = await Promise.all([
    savedProgress ? Promise.resolve(savedProgress) : loadProgress(caseId),
    supabase
      .from('clues')
      .select('id, forensic_match_target')
      .eq('case_id', caseId),
    supabase
      .from('clue_links')
      .select('from_clue_id, to_clue_id')
      .eq('case_id', caseId),
    fetch(`/api/gameplay-script?caseId=${encodeURIComponent(caseId)}`, {
      cache: 'no-store',
    }),
  ]);

  if (clueResult.error || linkResult.error) {
    throw new Error(
      `Không thể xác định bước điều tra tiếp theo: ${
        clueResult.error?.message || linkResult.error?.message
      }`
    );
  }

  let interrogations: { questions?: unknown[] }[] = [];
  if (scriptResponse.ok) {
    const payload: unknown = await scriptResponse.json();
    if (
      payload &&
      typeof payload === 'object' &&
      'script' in payload &&
      payload.script &&
      typeof payload.script === 'object' &&
      'interrogations' in payload.script &&
      Array.isArray(payload.script.interrogations)
    ) {
      interrogations = payload.script.interrogations as {
        questions?: unknown[];
      }[];
    }
  } else if (scriptResponse.status !== 404) {
    throw new Error('Không thể tải kịch bản để xác định tiến độ thẩm vấn.');
  }

  const clueIds =
    clueResult.data && clueResult.data.length > 0
      ? clueResult.data.map(({ id }) => id)
      : caseId === 'VA-001'
        ? ['clue_mud_print', 'clue_watch', 'clue_blood', 'clue_key']
        : [];
  const foundClues = new Set(progress.found_clues || []);
  if (clueIds.some((id) => !foundClues.has(id))) {
    return makeStep(caseId, 'scene');
  }

  const configuredForensicIds =
    clueResult.data && clueResult.data.length > 0
      ? clueResult.data
          .filter((clue) => clue.forensic_match_target)
          .map((clue) => clue.id)
      : [];
  const forensicIds =
    configuredForensicIds.length > 0
      ? configuredForensicIds
      : ['fingerprint', 'dna', 'chemical'];
  const scannedClues = new Set(progress.scanned_clues || []);
  if (forensicIds.some((id) => !scannedClues.has(id))) {
    return makeStep(caseId, 'lab');
  }

  const links =
    linkResult.data && linkResult.data.length > 0
      ? linkResult.data
      : caseId === 'VA-001'
        ? [
            { from_clue_id: 'clue_mud_print', to_clue_id: 'clue_shoes' },
            { from_clue_id: 'clue_watch', to_clue_id: 'suspect_tran_hung' },
            { from_clue_id: 'victim_le_minh', to_clue_id: 'clue_watch' },
          ]
        : [];
  const confirmedPairs = new Set(
    (progress.board_links || []).map(({ from, to }) => pairKey(from, to))
  );
  if (
    links.some(
      ({ from_clue_id, to_clue_id }) =>
        !confirmedPairs.has(pairKey(from_clue_id, to_clue_id))
    )
  ) {
    return makeStep(caseId, 'board');
  }

  const questionCount = interrogations.reduce(
    (count, interrogation) =>
      count + (Array.isArray(interrogation.questions) ? interrogation.questions.length : 0),
    0
  );
  if (questionCount > 0 && (progress.stress_level ?? 0) < 100) {
    return makeStep(caseId, 'interrogate');
  }

  if (!progress.timeline_done) return makeStep(caseId, 'timeline');
  return makeStep(caseId, 'verdict');
}
