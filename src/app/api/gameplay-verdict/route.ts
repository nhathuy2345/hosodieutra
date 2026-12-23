import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import {
  parseCaseGameplayPublicScript,
  parseCaseGameplaySolution,
} from '@/lib/case-gameplay';

function getDatabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;

  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function pairKey(from: string, to: string) {
  return [from, to].sort().join('|');
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Dữ liệu gửi lên không hợp lệ.' }, { status: 400 });
  }

  if (
    !isRecord(body) ||
    typeof body.caseId !== 'string' ||
    body.caseId.length > 50 ||
    typeof body.playerId !== 'string' ||
    !/^player_([0-9a-f]{8}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/.test(
      body.playerId
    ) ||
    typeof body.suspectId !== 'string' ||
    !isStringArray(body.selectedClueIds) ||
    !isStringArray(body.askedQuestionIds) ||
    body.selectedClueIds.length > 100 ||
    body.askedQuestionIds.length > 100
  ) {
    return NextResponse.json({ error: 'Thông tin kết luận không hợp lệ.' }, { status: 400 });
  }

  const database = getDatabase();
  if (!database) {
    return NextResponse.json(
      { error: 'Thiếu cấu hình kết nối Supabase trên server.' },
      { status: 503 }
    );
  }

  const [{ data: scriptRow, error: scriptError }, { data: progress, error: progressError }] =
    await Promise.all([
      database
        .from('case_gameplay_scripts')
        .select('public_script, solution')
        .eq('case_id', body.caseId)
        .maybeSingle(),
      database
        .from('player_progress')
        .select('found_clues, board_links, timeline_done, verdict_stress')
        .eq('player_id', body.playerId)
        .eq('case_id', body.caseId)
        .maybeSingle(),
    ]);

  const queryError = scriptError?.message || progressError?.message;
  if (queryError) {
    console.error('Không thể tải dữ liệu kết luận:', queryError);
    return NextResponse.json(
      { error: 'Không thể tải dữ liệu vụ án để kiểm tra kết luận.' },
      { status: 502 }
    );
  }
  if (!scriptRow || !progress) {
    return NextResponse.json(
      { error: 'Chưa có tiến trình lưu trên máy chủ cho vụ án này.' },
      { status: 409 }
    );
  }

  const script = parseCaseGameplayPublicScript(scriptRow.public_script);
  const solution = parseCaseGameplaySolution(scriptRow.solution);
  if (!script || !solution) {
    return NextResponse.json(
      { error: 'Kịch bản hoặc đáp án của vụ án chưa hợp lệ.' },
      { status: 500 }
    );
  }

  const suspectIds = new Set(script.interrogations.map(({ suspect_id }) => suspect_id));
  const questionIds = new Set(
    script.interrogations.flatMap(({ questions }) => questions.map(({ id }) => id))
  );
  if (
    !suspectIds.has(body.suspectId) ||
    body.askedQuestionIds.some((id) => !questionIds.has(id))
  ) {
    return NextResponse.json(
      { error: 'Nghi phạm hoặc lời khai được chọn không thuộc hồ sơ này.' },
      { status: 400 }
    );
  }

  const foundClues = new Set(
    Array.isArray(progress.found_clues)
      ? progress.found_clues.filter((id: unknown): id is string => typeof id === 'string')
      : []
  );
  if (body.selectedClueIds.some((id) => !foundClues.has(id))) {
    return NextResponse.json(
      { error: 'Chỉ có thể dùng manh mối đã thu thập và lưu trên máy chủ.' },
      { status: 400 }
    );
  }

  const selectedClues = new Set(body.selectedClueIds);
  const askedQuestions = new Set(body.askedQuestionIds);
  const linkedPairs = new Set<string>();
  const savedLinks = Array.isArray(progress.board_links) ? progress.board_links : [];
  for (const link of savedLinks) {
    if (
      isRecord(link) &&
      typeof link.from === 'string' &&
      typeof link.to === 'string'
    ) {
      linkedPairs.add(pairKey(link.from, link.to));
    }
  }

  const clueScore = solution.key_clue_ids.length
    ? solution.key_clue_ids.filter((id) => selectedClues.has(id)).length /
      solution.key_clue_ids.length
    : 1;
  const linkScore = solution.required_links.length
    ? solution.required_links.filter((link) =>
        linkedPairs.has(pairKey(link.from_clue_id, link.to_clue_id))
      ).length / solution.required_links.length
    : 1;
  const interviewScore = solution.required_interrogation_ids.length
    ? solution.required_interrogation_ids.filter((id) => askedQuestions.has(id)).length /
      solution.required_interrogation_ids.length
    : 1;
  const culpritCorrect = body.suspectId === solution.culprit_suspect_id;
  const verdictStress =
    typeof progress.verdict_stress === 'number' ? progress.verdict_stress : 0;
  const score = Math.round(
    (culpritCorrect ? 40 : 0) +
      clueScore * 30 +
      linkScore * 15 +
      interviewScore * 10 +
      (progress.timeline_done ? 5 : 0) -
      Math.min(10, Math.floor(verdictStress / 10))
  );
  const outcome = !culpritCorrect
    ? 'wrong'
    : score >= 90
      ? 'proven'
      : 'incomplete';
  const nextVerdictStress =
    outcome === 'proven' ? verdictStress : Math.min(100, verdictStress + 15);
  if (nextVerdictStress !== verdictStress) {
    const { error: stressError } = await database
      .from('player_progress')
      .update({ verdict_stress: nextVerdictStress })
      .eq('player_id', body.playerId)
      .eq('case_id', body.caseId);
    if (stressError) {
      console.error('Không thể cập nhật áp lực kết luận:', stressError.message);
      return NextResponse.json(
        { error: 'Không thể lưu áp lực kết luận. Vui lòng thử lại.' },
        { status: 502 }
      );
    }
  }
  const ending = solution.endings[outcome];

  return NextResponse.json(
    {
      outcome,
      score,
      title: ending.title,
      body: ending.body,
      verdictStress: nextVerdictStress,
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
