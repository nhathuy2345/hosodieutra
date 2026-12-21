import { createClient } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';
import {
  createPlayerSessionToken,
  getPlayerSessionSecret,
  playerSessionCookieName,
  playerSessionMaxAgeSeconds,
  readPlayerSession,
} from '@/lib/player-session';

function getPublicDatabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;

  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

function hasSameOrigin(request: NextRequest) {
  const origin = request.headers.get('origin');
  return !origin || origin === request.nextUrl.origin;
}

function setSessionCookie(response: NextResponse, token: string) {
  response.cookies.set(playerSessionCookieName, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: playerSessionMaxAgeSeconds,
  });
}

export async function GET(request: NextRequest) {
  const session = readPlayerSession(request.cookies.get(playerSessionCookieName)?.value);
  return NextResponse.json(
    session
      ? { authenticated: true, playerId: session.playerId, username: session.username }
      : { authenticated: false },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function POST(request: NextRequest) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json({ error: 'Yêu cầu không cùng nguồn.' }, { status: 403 });
  }

  const secret = getPlayerSessionSecret();
  if (!secret) {
    return NextResponse.json(
      { error: 'Chưa cấu hình PLAYER_SESSION_SECRET trên server.' },
      { status: 503 }
    );
  }

  const database = getPublicDatabase();
  if (!database) {
    return NextResponse.json(
      { error: 'Chưa cấu hình kết nối Supabase trên server.' },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Dữ liệu gửi lên không hợp lệ.' }, { status: 400 });
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json({ error: 'Thiếu dữ liệu tài khoản.' }, { status: 400 });
  }

  const payload = body as Record<string, unknown>;
  const mode = payload.mode;
  const username =
    typeof payload.username === 'string' ? payload.username.trim().toLowerCase() : '';
  const password = typeof payload.password === 'string' ? payload.password : '';

  if (
    (mode !== 'login' && mode !== 'register') ||
    !/^[a-z0-9_]{3,20}$/.test(username) ||
    password.length < 8 ||
    Buffer.byteLength(password, 'utf8') > 72
  ) {
    return NextResponse.json({ error: 'Tên tài khoản hoặc mật khẩu không hợp lệ.' }, { status: 400 });
  }

  let result;
  if (mode === 'register') {
    const playerId = typeof payload.playerId === 'string' ? payload.playerId : '';

    if (
      !/^player_([0-9a-f]{8}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/.test(
        playerId
      )
    ) {
      return NextResponse.json({ error: 'Mã hồ sơ không hợp lệ.' }, { status: 400 });
    }

    result = await database.rpc('register_player', {
      p_username: username,
      p_password: password,
      p_player_id: playerId,
    });
  } else {
    result = await database.rpc('login_player', {
      p_username: username,
      p_password: password,
    });
  }

  if (result.error) {
    const message = result.error.message;
    if (message.includes('USERNAME_TAKEN')) {
      return NextResponse.json({ error: 'Tên tài khoản này đã được sử dụng.' }, { status: 409 });
    }
    if (message.includes('PLAYER_ALREADY_REGISTERED')) {
      return NextResponse.json(
        { error: 'Hồ sơ hiện tại đã được liên kết với một tài khoản.' },
        { status: 409 }
      );
    }
    if (message.includes('INVALID_USERNAME') || message.includes('INVALID_PASSWORD')) {
      return NextResponse.json({ error: 'Tên tài khoản hoặc mật khẩu không hợp lệ.' }, { status: 400 });
    }

    console.error('Lỗi RPC đăng nhập người chơi:', result.error.message);
    return NextResponse.json(
      { error: 'Không thể xử lý tài khoản lúc này.' },
      { status: 502 }
    );
  }

  if (typeof result.data !== 'string' || !result.data) {
    return NextResponse.json(
      { error: 'Tên tài khoản hoặc mật khẩu không đúng.' },
      { status: 401 }
    );
  }

  const token = createPlayerSessionToken(result.data, username);
  const response = NextResponse.json(
    { playerId: result.data, username },
    { headers: { 'Cache-Control': 'no-store' } }
  );
  setSessionCookie(response, token);
  return response;
}

export async function DELETE(request: NextRequest) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json({ error: 'Yêu cầu không cùng nguồn.' }, { status: 403 });
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set(playerSessionCookieName, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  return response;
}
