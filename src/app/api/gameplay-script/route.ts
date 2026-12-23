import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import { parseCaseGameplayPublicScript } from '@/lib/case-gameplay';

function getDatabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;

  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export async function GET(request: Request) {
  const caseId = new URL(request.url).searchParams.get('caseId')?.trim() || '';
  if (!caseId || caseId.length > 50) {
    return NextResponse.json({ error: 'Mã vụ án không hợp lệ.' }, { status: 400 });
  }

  const database = getDatabase();
  if (!database) {
    return NextResponse.json(
      { error: 'Thiếu cấu hình kết nối Supabase trên server.' },
      { status: 503 }
    );
  }

  const { data, error } = await database
    .from('case_gameplay_scripts')
    .select('public_script')
    .eq('case_id', caseId)
    .maybeSingle();

  if (error) {
    console.error('Không thể tải kịch bản vụ án:', error.message);
    return NextResponse.json(
      { error: 'Không thể tải kịch bản từ Supabase.' },
      { status: 502 }
    );
  }
  if (!data) {
    return NextResponse.json(
      { error: 'Vụ án chưa có kịch bản tương tác.' },
      { status: 404 }
    );
  }

  const script = parseCaseGameplayPublicScript(data.public_script);
  if (!script) {
    return NextResponse.json(
      { error: 'Kịch bản vụ án chưa đúng định dạng.' },
      { status: 500 }
    );
  }

  return NextResponse.json({ script }, { headers: { 'Cache-Control': 'no-store' } });
}
