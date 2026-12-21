'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  LockKeyhole,
  RefreshCw,
  Search,
  ShieldCheck,
  ShieldOff,
  Users,
} from 'lucide-react';
import { GlassCard } from '@/components/ui/GlassCard';

interface PlayerAccount {
  username: string;
  created_at: string;
  is_active: boolean;
}

export default function AdminAccountsPage() {
  const [accounts, setAccounts] = useState<PlayerAccount[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [updatingUsername, setUpdatingUsername] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/admin/accounts', { cache: 'no-store' });
      const result = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(result?.error || 'Không thể tải danh sách tài khoản.');
      }
      setAccounts(Array.isArray(result?.accounts) ? result.accounts : []);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : 'Không thể tải danh sách tài khoản.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAccounts();
  }, [loadAccounts]);

  const filteredAccounts = useMemo(() => {
    const query = search.trim().toLowerCase();
    return query
      ? accounts.filter((account) => account.username.toLowerCase().includes(query))
      : accounts;
  }, [accounts, search]);

  const activeCount = accounts.filter((account) => account.is_active).length;
  const lockedCount = accounts.length - activeCount;

  const toggleAccount = async (account: PlayerAccount) => {
    const isActive = !account.is_active;
    if (
      !isActive &&
      !window.confirm(`Khóa tài khoản "${account.username}"? Người này sẽ không đăng nhập được.`)
    ) {
      return;
    }

    setUpdatingUsername(account.username);
    setError(null);
    try {
      const response = await fetch('/api/admin/accounts', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: account.username, is_active: isActive }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(result?.error || 'Không thể cập nhật tài khoản.');
      }
      setAccounts((current) =>
        current.map((item) =>
          item.username === account.username ? result.account : item
        )
      );
    } catch (updateError) {
      setError(
        updateError instanceof Error
          ? updateError.message
          : 'Không thể cập nhật tài khoản.'
      );
    } finally {
      setUpdatingUsername(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#0b111a] p-4 text-slate-100 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-300">
              Quản trị người chơi
            </p>
            <h1 className="mt-1 text-2xl font-black text-white sm:text-3xl">
              Tài khoản
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-400">
              Xem danh sách và khóa hoặc mở khóa đăng nhập. Mật khẩu và dữ liệu bí mật không được hiển thị.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadAccounts()}
            disabled={loading}
            className="inline-flex items-center gap-2 border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-300 transition hover:border-amber-300/50 hover:text-amber-200 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </button>
        </header>

        <section aria-label="Tổng quan tài khoản" className="grid gap-3 sm:grid-cols-3">
          <GlassCard className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs text-slate-400">Tổng tài khoản</p>
              <p className="mt-2 text-2xl font-black text-white">
                {loading ? '...' : accounts.length}
              </p>
            </div>
            <Users className="h-5 w-5 text-amber-300" />
          </GlassCard>
          <GlassCard className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs text-slate-400">Đang hoạt động</p>
              <p className="mt-2 text-2xl font-black text-emerald-300">
                {loading ? '...' : activeCount}
              </p>
            </div>
            <ShieldCheck className="h-5 w-5 text-emerald-300" />
          </GlassCard>
          <GlassCard className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs text-slate-400">Đã khóa</p>
              <p className="mt-2 text-2xl font-black text-rose-300">
                {loading ? '...' : lockedCount}
              </p>
            </div>
            <LockKeyhole className="h-5 w-5 text-rose-300" />
          </GlassCard>
        </section>

        <GlassCard className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 p-4 sm:px-5">
            <div>
              <h2 className="text-sm font-bold text-white">Danh sách người chơi</h2>
              <p className="mt-1 text-xs text-slate-500">
                {loading ? 'Đang tải...' : `${filteredAccounts.length} tài khoản`}
              </p>
            </div>
            <label className="relative w-full sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Tìm tên tài khoản..."
                aria-label="Tìm tài khoản"
                className="w-full border border-slate-700 bg-slate-950 py-2 pl-9 pr-3 text-sm text-slate-100 outline-none transition focus:border-amber-300/60"
              />
            </label>
          </div>

          {error && (
            <div role="alert" className="m-4 border border-rose-500/30 bg-rose-950/30 p-3 text-sm text-rose-200">
              {error}
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-slate-950/60 text-xs uppercase tracking-wider text-slate-500">
                <tr>
                  <th scope="col" className="px-5 py-3 font-semibold">Tài khoản</th>
                  <th scope="col" className="px-5 py-3 font-semibold">Ngày tạo</th>
                  <th scope="col" className="px-5 py-3 font-semibold">Trạng thái</th>
                  <th scope="col" className="px-5 py-3 text-right font-semibold">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {filteredAccounts.map((account) => (
                  <tr key={account.username} className="transition hover:bg-slate-900/60">
                    <td className="px-5 py-4 font-semibold text-slate-100">
                      {account.username}
                    </td>
                    <td className="px-5 py-4 text-slate-400">
                      {new Date(account.created_at).toLocaleString('vi-VN')}
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex items-center gap-2 border px-2.5 py-1 text-xs font-medium ${
                          account.is_active
                            ? 'border-emerald-400/20 bg-emerald-400/5 text-emerald-300'
                            : 'border-rose-400/20 bg-rose-400/5 text-rose-300'
                        }`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${account.is_active ? 'bg-emerald-400' : 'bg-rose-400'}`} />
                        {account.is_active ? 'Hoạt động' : 'Đã khóa'}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <button
                        type="button"
                        onClick={() => void toggleAccount(account)}
                        disabled={updatingUsername === account.username}
                        className={`inline-flex items-center gap-2 border px-3 py-2 text-xs font-semibold transition disabled:cursor-wait disabled:opacity-50 ${
                          account.is_active
                            ? 'border-rose-400/30 text-rose-200 hover:bg-rose-950/40'
                            : 'border-emerald-400/30 text-emerald-200 hover:bg-emerald-950/40'
                        }`}
                      >
                        {account.is_active ? (
                          <LockKeyhole className="h-3.5 w-3.5" />
                        ) : (
                          <ShieldOff className="h-3.5 w-3.5" />
                        )}
                        {updatingUsername === account.username
                          ? 'Đang lưu...'
                          : account.is_active
                            ? 'Khóa tài khoản'
                            : 'Mở khóa'}
                      </button>
                    </td>
                  </tr>
                ))}
                {!loading && !error && filteredAccounts.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-5 py-12 text-center text-sm text-slate-500">
                      {search
                        ? 'Không tìm thấy tài khoản phù hợp.'
                        : 'Chưa có tài khoản người chơi nào.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
