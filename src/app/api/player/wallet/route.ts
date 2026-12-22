import { createClient } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';
import {
  getPlayerSessionSecret,
  playerSessionCookieName,
  readPlayerSession,
} from '@/lib/player-session';

function getServiceDatabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) return null;

  return createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

function hasSameOrigin(request: NextRequest) {
  const origin = request.headers.get('origin');
  return !origin || origin === request.nextUrl.origin;
}

export async function POST(request: NextRequest) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json({ error: 'Yêu cầu không cùng nguồn.' }, { status: 403 });
  }

  if (!getPlayerSessionSecret()) {
    return NextResponse.json(
      { error: 'Chưa cấu hình PLAYER_SESSION_SECRET trên server.' },
      { status: 503 }
    );
  }

  const session = readPlayerSession(request.cookies.get(playerSessionCookieName)?.value);
  if (!session) {
    return NextResponse.json(
      { code: 'LOGIN_REQUIRED', error: 'Đăng nhập để lưu phần thưởng vào tài khoản.' },
      { status: 401 }
    );
  }

  const database = getServiceDatabase();
  if (!database) {
    return NextResponse.json(
      { error: 'Chưa cấu hình SUPABASE_SERVICE_ROLE_KEY trên server.' },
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
    return NextResponse.json({ error: 'Thiếu hành động phần thưởng.' }, { status: 400 });
  }

  const payload = body as Record<string, unknown>;
  const action = payload.action;
  if (
    action !== 'game_reward' &&
    action !== 'daily' &&
    action !== 'mail_gift' &&
    action !== 'buy_energy'
  ) {
    return NextResponse.json({ error: 'Hành động không hợp lệ.' }, { status: 400 });
  }

  let claimKey: string | null = null;
  if (action === 'game_reward') {
    if (typeof payload.claimKey !== 'string' || payload.claimKey.length > 200) {
      return NextResponse.json({ error: 'Mã nhận thưởng không hợp lệ.' }, { status: 400 });
    }
    claimKey = payload.claimKey;
  } else if (action === 'buy_energy') {
    if (
      typeof payload.requestId !== 'string' ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        payload.requestId
      )
    ) {
      return NextResponse.json({ error: 'Mã giao dịch không hợp lệ.' }, { status: 400 });
    }
    claimKey = payload.requestId;
  }

  const { data: account, error: accountError } = await database
    .from('player_accounts')
    .select('is_active')
    .eq('player_id', session.playerId)
    .maybeSingle();

  if (accountError) {
    console.error('Không thể xác minh tài khoản nhận thưởng:', accountError.message);
    return NextResponse.json({ error: 'Không thể xác minh tài khoản.' }, { status: 502 });
  }
  if (!account || !account.is_active) {
    return NextResponse.json(
      { code: 'ACCOUNT_INACTIVE', error: 'Tài khoản không hoạt động.' },
      { status: 403 }
    );
  }

  if (action === 'mail_gift') {
    const { data: profile, error: profileError } = await database
      .from('player_profiles')
      .select('stars')
      .eq('id', session.playerId)
      .maybeSingle();

    if (profileError) {
      console.error('Không thể xác minh cấp độ người chơi:', profileError.message);
      return NextResponse.json(
        { error: 'Không thể xác minh cấp độ người chơi.' },
        { status: 502 }
      );
    }

    if (profile && typeof profile.stars === 'number' && profile.stars >= 100) {
      return NextResponse.json(
        { code: 'MAIL_GIFT_EXPIRED', error: 'Quà tân thủ đã khóa sau khi vượt qua Lv. 1.' },
        { status: 409 }
      );
    }
  }

  const { data, error } = await database.rpc('apply_player_wallet_action', {
    p_player_id: session.playerId,
    p_action: action,
    p_claim_key: claimKey,
  });

  if (error) {
    const message = error.message;
    if (message.includes('CLAIM_NOT_EARNED')) {
      return NextResponse.json(
        { code: 'CLAIM_NOT_EARNED', error: 'Chưa đủ điều kiện nhận phần thưởng này.' },
        { status: 409 }
      );
    }
    if (message.includes('MAIL_GIFT_EXPIRED')) {
      return NextResponse.json(
        { code: 'MAIL_GIFT_EXPIRED', error: 'Quà tân thủ đã khóa sau khi vượt qua Lv. 1.' },
        { status: 409 }
      );
    }
    if (message.includes('INSUFFICIENT_COINS')) {
      return NextResponse.json(
        { code: 'INSUFFICIENT_COINS', error: 'Không đủ Xu để đổi năng lượng.' },
        { status: 409 }
      );
    }
    if (message.includes('ENERGY_FULL')) {
      return NextResponse.json(
        { code: 'ENERGY_FULL', error: 'Năng lượng đã đầy.' },
        { status: 409 }
      );
    }

    console.error('Không thể cập nhật ví người chơi:', message);
    return NextResponse.json({ error: 'Không thể cập nhật phần thưởng.' }, { status: 502 });
  }

  return NextResponse.json(
    { ...data, playerId: session.playerId },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
