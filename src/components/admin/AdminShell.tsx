'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  Bell,
  Database,
  ExternalLink,
  FolderKanban,
  LogOut,
  MessageSquare,
  Music2,
  Sparkles,
  Users,
} from 'lucide-react';

const navigation = [
  { href: '/admin', label: 'Hồ sơ vụ án', icon: FolderKanban },
  { href: '/admin/accounts', label: 'Tài khoản', icon: Users },
  { href: '/admin/announcements', label: 'Thông báo & sự kiện', icon: Bell },
  { href: '/admin/feedback', label: 'Góp ý & Phản hồi', icon: MessageSquare },
  { href: '/admin/music', label: 'Âm thanh', icon: Music2 },
  { href: '/admin/system', label: 'Dữ liệu hệ thống', icon: Database },
  { href: '/admin/ai-import', label: 'Nhập vụ án bằng AI', icon: Sparkles },
  { href: '/admin/stats', label: 'Thống kê', icon: BarChart3 },
];

function isActiveRoute(pathname: string, href: string) {
  if (href === '/admin') {
    return pathname === '/admin' || pathname.startsWith('/admin/cases/');
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  if (pathname === '/admin/login') return children;

  const activeItem = navigation.find((item) => isActiveRoute(pathname, item.href));

  const handleLogout = async () => {
    setLogoutError(null);
    setLoggingOut(true);
    try {
      const response = await fetch('/api/admin/logout', { method: 'POST' });
      if (!response.ok) {
        setLogoutError('Không thể đăng xuất. Hãy thử lại.');
        return;
      }
      window.location.assign('/admin/login');
    } catch {
      setLogoutError('Không thể kết nối để đăng xuất.');
    } finally {
      setLoggingOut(false);
    }
  };

  const links = navigation.map((item) => {
    const Icon = item.icon;
    const active = isActiveRoute(pathname, item.href);
    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={active ? 'page' : undefined}
        className={`flex shrink-0 items-center gap-3 border px-3 py-2.5 text-sm font-medium transition ${
          active
            ? 'border-amber-300/30 bg-amber-300/10 text-amber-200'
            : 'border-transparent text-slate-400 hover:border-slate-700 hover:bg-slate-900 hover:text-slate-100'
        }`}
      >
        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{item.label}</span>
      </Link>
    );
  });

  return (
    <div className="min-h-screen bg-[#0b111a] text-slate-100">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-800 bg-[#0e141d] lg:flex">
        <Link
          href="/admin"
          className="flex h-20 items-center gap-3 border-b border-slate-800 px-6"
        >
          <div className="flex h-10 w-10 items-center justify-center border border-amber-300/40 bg-amber-300/10 text-amber-200">
            <FolderKanban className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="text-xs font-black uppercase tracking-[0.12em] text-white">
              Casedesk
            </div>
            <div className="mt-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
              Admin console
            </div>
          </div>
        </Link>

        <div className="px-5 pb-2 pt-6 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">
          Quản trị
        </div>
        <nav aria-label="Điều hướng Admin" className="flex-1 space-y-1 px-3">
          {links}
        </nav>

        <div className="space-y-2 border-t border-slate-800 p-3">
          {logoutError && (
            <p role="alert" className="px-2 text-xs text-rose-300">
              {logoutError}
            </p>
          )}
          <Link
            href="/"
            className="flex items-center gap-3 px-3 py-2 text-sm text-slate-400 transition hover:bg-slate-900 hover:text-white"
          >
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
            Về trang game
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="flex w-full items-center gap-3 px-3 py-2 text-left text-sm text-slate-400 transition hover:bg-rose-950/40 hover:text-rose-200 disabled:opacity-50"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            {loggingOut ? 'Đang đăng xuất...' : 'Đăng xuất'}
          </button>
        </div>
      </aside>

      <div className="min-h-screen lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-4 border-b border-slate-800 bg-[#0b111a]/95 px-4 backdrop-blur sm:px-6 lg:px-8">
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">
              Khu vực quản trị
            </div>
            <div className="truncate text-sm font-semibold text-slate-100">
              {activeItem?.label ?? 'Admin CMS'}
            </div>
          </div>
          <div className="ml-auto flex items-center gap-3">
            <span className="hidden border border-amber-300/25 bg-amber-300/5 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-amber-200 sm:inline-flex">
              Admin
            </span>
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              aria-label="Đăng xuất Admin"
              className="inline-flex items-center gap-2 border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-300 transition hover:border-rose-400/40 hover:text-rose-200 disabled:opacity-50 lg:hidden"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>{loggingOut ? 'Đang thoát...' : 'Thoát'}</span>
            </button>
          </div>
        </header>

        <nav
          aria-label="Điều hướng Admin trên thiết bị nhỏ"
          className="flex gap-1 overflow-x-auto border-b border-slate-800 bg-[#0e141d] px-3 py-2 lg:hidden"
        >
          {links}
        </nav>

        <main className="min-w-0">{children}</main>
      </div>
    </div>
  );
}
