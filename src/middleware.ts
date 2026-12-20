import { NextRequest, NextResponse } from 'next/server';

async function sha256(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Bỏ qua trang đăng nhập
  if (pathname.startsWith('/admin/login')) {
    return NextResponse.next();
  }

  const cookieToken = req.cookies.get('admin_session')?.value;
  const validUser = process.env.ADMIN_USERNAME;
  const sessionSecret = process.env.ADMIN_SESSION_SECRET;

  if (!cookieToken || !validUser || !sessionSecret) {
    return NextResponse.redirect(new URL('/admin/login', req.url));
  }

  const expectedToken = await sha256(`${validUser}:${sessionSecret}`);
  if (cookieToken !== expectedToken) {
    return NextResponse.redirect(new URL('/admin/login', req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/admin/:path*'],
};
