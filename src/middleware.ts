import { NextRequest, NextResponse } from 'next/server';
import { isAdminSessionValid } from '@/lib/admin-auth';

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Bỏ qua trang đăng nhập
  if (pathname.startsWith('/admin/login')) {
    return NextResponse.next();
  }

  const cookieToken = req.cookies.get('admin_session')?.value;
  if (!(await isAdminSessionValid(cookieToken))) {
    return NextResponse.redirect(new URL('/admin/login', req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/admin/:path*'],
};
