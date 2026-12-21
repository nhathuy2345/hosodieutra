import { createClient } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';
import { isAdminSessionValid } from '@/lib/admin-auth';

function getAdminDatabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) return null;

  return createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

async function authorize(request: NextRequest) {
  return isAdminSessionValid(request.cookies.get('admin_session')?.value);
}

export async function GET(request: NextRequest) {
  if (!(await authorize(request))) {
    return NextResponse.json({ error: 'Cần đăng nhập Admin.' }, { status: 401 });
  }

  const database = getAdminDatabase();
  if (!database) {
    return NextResponse.json(
      { error: 'Thiếu SUPABASE_SERVICE_ROLE_KEY trong cấu hình server.' },
      { status: 503 }
    );
  }

  const { data, error } = await database
    .from('player_accounts')
    .select('username, created_at, is_active')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Không thể tải danh sách tài khoản:', error.message);
    return NextResponse.json(
      { error: 'Không thể tải danh sách tài khoản từ Supabase.' },
      { status: 502 }
    );
  }

  return NextResponse.json(
    { accounts: data ?? [] },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function PATCH(request: NextRequest) {
  if (!(await authorize(request))) {
    return NextResponse.json({ error: 'Cần đăng nhập Admin.' }, { status: 401 });
  }

  if (request.headers.get('origin') !== request.nextUrl.origin) {
    return NextResponse.json({ error: 'Yêu cầu không cùng nguồn.' }, { status: 403 });
  }

  const database = getAdminDatabase();
  if (!database) {
    return NextResponse.json(
      { error: 'Thiếu SUPABASE_SERVICE_ROLE_KEY trong cấu hình server.' },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Dữ liệu yêu cầu không hợp lệ.' }, { status: 400 });
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json({ error: 'Thiếu dữ liệu tài khoản.' }, { status: 400 });
  }

  const account = body as Record<string, unknown>;
  const username =
    typeof account.username === 'string' ? account.username.trim().toLowerCase() : '';
  if (
    !/^[a-z0-9_]{3,20}$/.test(username) ||
    typeof account.is_active !== 'boolean'
  ) {
    return NextResponse.json({ error: 'Dữ liệu tài khoản không hợp lệ.' }, { status: 400 });
  }

  const { data, error } = await database
    .from('player_accounts')
    .update({ is_active: account.is_active })
    .eq('username', username)
    .select('username, created_at, is_active')
    .maybeSingle();

  if (error) {
    console.error('Không thể cập nhật trạng thái tài khoản:', error.message);
    return NextResponse.json(
      { error: 'Không thể cập nhật tài khoản trong Supabase.' },
      { status: 502 }
    );
  }
  if (!data) {
    return NextResponse.json({ error: 'Không tìm thấy tài khoản.' }, { status: 404 });
  }

  return NextResponse.json({ account: data }, { headers: { 'Cache-Control': 'no-store' } });
}
