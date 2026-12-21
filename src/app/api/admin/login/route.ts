import { NextResponse } from 'next/server';
import { createAdminSessionToken } from '@/lib/admin-auth';

async function sha256(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function POST(req: Request) {
  const { username, password } = await req.json();

  const validUser = process.env.ADMIN_USERNAME;
  const validPassHash = process.env.ADMIN_PASSWORD_HASH;
  const sessionSecret = process.env.ADMIN_SESSION_SECRET;

  if (!validUser || !validPassHash || !sessionSecret) {
    return NextResponse.json(
      { error: 'Chưa cấu hình biến môi trường Admin trên server.' },
      { status: 500 }
    );
  }

  const inputHash = await sha256(password || '');

  if (username !== validUser || inputHash !== validPassHash) {
    return NextResponse.json(
      { error: 'Tài khoản hoặc mật khẩu không chính xác.' },
      { status: 401 }
    );
  }

  const token = await createAdminSessionToken(validUser, sessionSecret);
  const res = NextResponse.json({ ok: true });

  res.cookies.set('admin_session', token, {
    httpOnly: true, // Chặn JS đọc cookie
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 8, // Hết hạn sau 8 tiếng
  });

  return res;
}
