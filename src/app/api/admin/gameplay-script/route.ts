import { createClient } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';
import { isAdminSessionValid } from '@/lib/admin-auth';
import {
  parseCaseGameplayPublicScript,
  parseCaseGameplaySolution,
  validateCaseGameplayReferences,
} from '@/lib/case-gameplay';

function getAdminDatabase() {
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

async function authorize(request: NextRequest) {
  return isAdminSessionValid(request.cookies.get('admin_session')?.value);
}

export async function GET(request: NextRequest) {
  if (!(await authorize(request))) {
    return NextResponse.json({ error: 'Cần đăng nhập Admin.' }, { status: 401 });
  }

  const caseId = request.nextUrl.searchParams.get('caseId')?.trim() || '';
  if (!caseId || caseId.length > 50) {
    return NextResponse.json({ error: 'Mã vụ án không hợp lệ.' }, { status: 400 });
  }

  const database = getAdminDatabase();
  if (!database) {
    return NextResponse.json(
      { error: 'Thiếu SUPABASE_SERVICE_ROLE_KEY trong cấu hình server.' },
      { status: 503 }
    );
  }

  const { data, error } = await database
    .from('case_gameplay_scripts')
    .select('public_script, solution')
    .eq('case_id', caseId)
    .maybeSingle();

  if (error) {
    console.error('Không thể tải script Admin:', error.message);
    return NextResponse.json(
      { error: 'Không thể tải kịch bản từ Supabase.' },
      { status: 502 }
    );
  }
  if (!data) {
    return NextResponse.json(
      { error: 'Chưa có kịch bản cho vụ án này. Hãy áp dụng migration case_gameplay_scripts.sql.' },
      { status: 404 }
    );
  }

  return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } });
}

export async function PUT(request: NextRequest) {
  if (!(await authorize(request))) {
    return NextResponse.json({ error: 'Cần đăng nhập Admin.' }, { status: 401 });
  }
  if (request.headers.get('origin') !== request.nextUrl.origin) {
    return NextResponse.json({ error: 'Yêu cầu không cùng nguồn.' }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Dữ liệu yêu cầu không hợp lệ.' }, { status: 400 });
  }
  if (
    !isRecord(body) ||
    typeof body.caseId !== 'string' ||
    body.caseId.length > 50 ||
    JSON.stringify(body).length > 100_000
  ) {
    return NextResponse.json({ error: 'Thiếu hoặc quá dài dữ liệu kịch bản.' }, { status: 400 });
  }

  const publicScript = parseCaseGameplayPublicScript(body.publicScript);
  const solution = parseCaseGameplaySolution(body.solution);
  if (!publicScript || !solution) {
    return NextResponse.json(
      { error: 'JSON kịch bản hoặc đáp án sai cấu trúc. Kiểm tra các trường bắt buộc.' },
      { status: 400 }
    );
  }

  const database = getAdminDatabase();
  if (!database) {
    return NextResponse.json(
      { error: 'Thiếu SUPABASE_SERVICE_ROLE_KEY trong cấu hình server.' },
      { status: 503 }
    );
  }

  const [
    { data: suspects, error: suspectsError },
    { data: clues, error: cluesError },
    { data: links, error: linksError },
  ] = await Promise.all([
    database.from('suspects').select('id').eq('case_id', body.caseId),
    database.from('clues').select('id').eq('case_id', body.caseId),
    database.from('clue_links').select('from_clue_id, to_clue_id').eq('case_id', body.caseId),
  ]);
  const queryError = suspectsError || cluesError || linksError;
  if (queryError) {
    console.error('Không thể kiểm tra tham chiếu script:', queryError.message);
    return NextResponse.json(
      { error: 'Không thể kiểm tra nghi phạm, manh mối và liên kết trong Supabase.' },
      { status: 502 }
    );
  }

  const linkPairs = new Set(
    (links || []).map((link) =>
      [link.from_clue_id, link.to_clue_id].sort().join('|')
    )
  );
  const referenceErrors = validateCaseGameplayReferences(
    publicScript,
    solution,
    new Set((suspects || []).map(({ id }) => id)),
    new Set((clues || []).map(({ id }) => id)),
    linkPairs
  );
  if (referenceErrors.length) {
    return NextResponse.json(
      { error: referenceErrors.join(' ') },
      { status: 400 }
    );
  }

  const { error } = await database.from('case_gameplay_scripts').upsert(
    {
      case_id: body.caseId,
      public_script: publicScript,
      solution,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'case_id' }
  );
  if (error) {
    console.error('Không thể lưu script:', error.message);
    return NextResponse.json(
      { error: 'Không thể lưu kịch bản vào Supabase.' },
      { status: 502 }
    );
  }

  return NextResponse.json({ ok: true });
}
