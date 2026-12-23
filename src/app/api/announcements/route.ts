import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';

function getDatabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) return null;

  return createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export async function GET() {
  const database = getDatabase();
  if (!database) {
    return NextResponse.json(
      { error: 'Dịch vụ thông báo chưa được cấu hình.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const now = new Date();
  const { data, error } = await database
    .from('announcements')
    .select('id, title, message, type, starts_at, ends_at, created_at')
    .eq('is_published', true)
    .lte('starts_at', now.toISOString())
    .order('starts_at', { ascending: false })
    .limit(50);

  if (error) {
    console.error('Không thể tải thông báo công khai:', error.message);
    return NextResponse.json(
      { error: 'Không thể tải thông báo lúc này.' },
      { status: 502, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const announcements = (data ?? []).filter(
    (announcement) =>
      !announcement.ends_at || new Date(announcement.ends_at) > now
  );

  return NextResponse.json(
    { announcements },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
