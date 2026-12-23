import { createClient } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';
import { isAdminSessionValid } from '@/lib/admin-auth';
import type { AnnouncementType } from '@/lib/announcements';

const validTypes: AnnouncementType[] = ['update', 'event', 'maintenance'];

function isAnnouncementType(value: unknown): value is AnnouncementType {
  return typeof value === 'string' && validTypes.some((type) => type === value);
}

function getDatabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) return null;

  return createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

async function isAuthorized(request: NextRequest) {
  return isAdminSessionValid(request.cookies.get('admin_session')?.value);
}

function parseAnnouncement(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;

  const input = value as Record<string, unknown>;
  const title = typeof input.title === 'string' ? input.title.trim() : '';
  const message = typeof input.message === 'string' ? input.message.trim() : '';
  const type = input.type;
  const startsAt = typeof input.starts_at === 'string' ? input.starts_at : '';
  const endsAt =
    input.ends_at === null || input.ends_at === ''
      ? null
      : typeof input.ends_at === 'string'
        ? input.ends_at
        : undefined;

  if (
    !title ||
    title.length > 120 ||
    !message ||
    message.length > 3000 ||
    !isAnnouncementType(type) ||
    !startsAt ||
    Number.isNaN(Date.parse(startsAt)) ||
    endsAt === undefined ||
    (endsAt !== null && Number.isNaN(Date.parse(endsAt))) ||
    (endsAt !== null && Date.parse(endsAt) <= Date.parse(startsAt)) ||
    typeof input.is_published !== 'boolean'
  ) {
    return null;
  }

  return {
    title,
    message,
    type,
    starts_at: new Date(startsAt).toISOString(),
    ends_at: endsAt === null ? null : new Date(endsAt).toISOString(),
    is_published: input.is_published,
  };
}

function hasValidId(id: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
}

function checkOrigin(request: NextRequest) {
  return request.headers.get('origin') === request.nextUrl.origin;
}

export async function GET(request: NextRequest) {
  if (!(await isAuthorized(request))) {
    return NextResponse.json({ error: 'Cần đăng nhập Admin.' }, { status: 401 });
  }

  const database = getDatabase();
  if (!database) {
    return NextResponse.json(
      { error: 'Thiếu SUPABASE_SERVICE_ROLE_KEY trong cấu hình server.' },
      { status: 503 }
    );
  }

  const { data, error } = await database
    .from('announcements')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Không thể tải danh sách thông báo:', error.message);
    return NextResponse.json(
      { error: 'Không thể tải danh sách thông báo từ Supabase.' },
      { status: 502 }
    );
  }

  return NextResponse.json(
    { announcements: data ?? [] },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function POST(request: NextRequest) {
  if (!(await isAuthorized(request))) {
    return NextResponse.json({ error: 'Cần đăng nhập Admin.' }, { status: 401 });
  }
  if (!checkOrigin(request)) {
    return NextResponse.json({ error: 'Yêu cầu không cùng nguồn.' }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Dữ liệu yêu cầu không hợp lệ.' }, { status: 400 });
  }

  const announcement = parseAnnouncement(body);
  if (!announcement) {
    return NextResponse.json({ error: 'Thông tin thông báo không hợp lệ.' }, { status: 400 });
  }

  const database = getDatabase();
  if (!database) {
    return NextResponse.json(
      { error: 'Thiếu SUPABASE_SERVICE_ROLE_KEY trong cấu hình server.' },
      { status: 503 }
    );
  }

  const { data, error } = await database
    .from('announcements')
    .insert(announcement)
    .select('*')
    .single();

  if (error) {
    console.error('Không thể tạo thông báo:', error.message);
    return NextResponse.json(
      { error: 'Không thể tạo thông báo trong Supabase.' },
      { status: 502 }
    );
  }

  return NextResponse.json({ announcement: data }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  if (!(await isAuthorized(request))) {
    return NextResponse.json({ error: 'Cần đăng nhập Admin.' }, { status: 401 });
  }
  if (!checkOrigin(request)) {
    return NextResponse.json({ error: 'Yêu cầu không cùng nguồn.' }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Dữ liệu yêu cầu không hợp lệ.' }, { status: 400 });
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json({ error: 'Thiếu dữ liệu thông báo.' }, { status: 400 });
  }

  const input = body as Record<string, unknown>;
  const id = typeof input.id === 'string' ? input.id : '';
  const announcement = parseAnnouncement(input);
  if (!hasValidId(id) || !announcement) {
    return NextResponse.json({ error: 'Thông tin thông báo không hợp lệ.' }, { status: 400 });
  }

  const database = getDatabase();
  if (!database) {
    return NextResponse.json(
      { error: 'Thiếu SUPABASE_SERVICE_ROLE_KEY trong cấu hình server.' },
      { status: 503 }
    );
  }

  const { data, error } = await database
    .from('announcements')
    .update(announcement)
    .eq('id', id)
    .select('*')
    .maybeSingle();

  if (error) {
    console.error('Không thể cập nhật thông báo:', error.message);
    return NextResponse.json(
      { error: 'Không thể cập nhật thông báo trong Supabase.' },
      { status: 502 }
    );
  }
  if (!data) {
    return NextResponse.json({ error: 'Không tìm thấy thông báo.' }, { status: 404 });
  }

  return NextResponse.json({ announcement: data });
}

export async function DELETE(request: NextRequest) {
  if (!(await isAuthorized(request))) {
    return NextResponse.json({ error: 'Cần đăng nhập Admin.' }, { status: 401 });
  }
  if (!checkOrigin(request)) {
    return NextResponse.json({ error: 'Yêu cầu không cùng nguồn.' }, { status: 403 });
  }

  const id = request.nextUrl.searchParams.get('id') || '';
  if (!hasValidId(id)) {
    return NextResponse.json({ error: 'Mã thông báo không hợp lệ.' }, { status: 400 });
  }

  const database = getDatabase();
  if (!database) {
    return NextResponse.json(
      { error: 'Thiếu SUPABASE_SERVICE_ROLE_KEY trong cấu hình server.' },
      { status: 503 }
    );
  }

  const { data, error } = await database
    .from('announcements')
    .delete()
    .eq('id', id)
    .select('id')
    .maybeSingle();

  if (error) {
    console.error('Không thể xóa thông báo:', error.message);
    return NextResponse.json(
      { error: 'Không thể xóa thông báo trong Supabase.' },
      { status: 502 }
    );
  }
  if (!data) {
    return NextResponse.json({ error: 'Không tìm thấy thông báo.' }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
