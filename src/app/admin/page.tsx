'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Plus,
  Search,
  Star,
  Trash2,
  Edit3,
  FolderOpen,
  Rocket,
  FileEdit,
  X,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { CaseItem, CaseStatus } from '@/lib/types';
import { getStatusBadge } from '@/lib/game-helpers';
import { GlassCard } from '@/components/ui/GlassCard';

export default function AdminDashboardPage() {
  const [cases, setCases] = useState<CaseItem[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [showModal, setShowModal] = useState(false);

  const [newId, setNewId] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newSubtitle, setNewSubtitle] = useState('');
  const [newDifficulty, setNewDifficulty] = useState(3);
  const [newChapters, setNewChapters] = useState(3);
  const [newStatus, setNewStatus] = useState<CaseStatus>('DRAFT');

  const fetchCases = async () => {
    setLoading(true);
    setLoadError('');
    const [casesResult, progressResult] = await Promise.all([
      supabase.from('cases').select('*').order('created_at', { ascending: false }),
      supabase.from('player_progress').select('case_id'),
    ]);

    const queryError = casesResult.error || progressResult.error;
    if (queryError) {
      setCases([]);
      setLoadError(`Không tải được dữ liệu từ Supabase: ${queryError.message}`);
      setLoading(false);
      return;
    }

    const playCounts = new Map<string, number>();
    for (const progress of progressResult.data || []) {
      playCounts.set(progress.case_id, (playCounts.get(progress.case_id) || 0) + 1);
    }

    setCases(
      (casesResult.data || []).map((item) => ({
        ...item,
        play_count: playCounts.get(item.id) || 0,
      }))
    );
    setLoading(false);
  };

  useEffect(() => {
    fetchCases();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newId.trim() || !newTitle.trim()) return;

    const payload = {
      id: newId.trim().toUpperCase(),
      title: newTitle.trim(),
      subtitle: newSubtitle.trim() || null,
      difficulty: newDifficulty,
      chapters: newChapters,
      status: newStatus,
      play_count: 0,
    };

    const { error } = await supabase.from('cases').insert([payload]);
    if (error) {
      alert(`Lỗi tạo vụ án: ${error.message}`);
      return;
    }

    setNewId('');
    setNewTitle('');
    setNewSubtitle('');
    setShowModal(false);
    fetchCases();
  };

  const handleDelete = async (id: string) => {
    if (!confirm(`Bạn có chắc muốn xóa vụ án ${id}?`)) return;
    const { error } = await supabase.from('cases').delete().eq('id', id);
    if (error) {
      alert(`Lỗi xóa: ${error.message}`);
      return;
    }
    setCases((prev) => prev.filter((c) => c.id !== id));
  };

  const filtered = cases.filter(
    (c) =>
      c.title.toLowerCase().includes(search.toLowerCase()) ||
      c.id.toLowerCase().includes(search.toLowerCase())
  );

  const publishedCount = cases.filter((c) => c.status === 'PUBLISHED').length;
  const draftCount = cases.filter(
    (c) => c.status === 'DRAFT' || c.status === 'TESTING'
  ).length;

  return (
    <div className="min-h-screen bg-[#0b111a] p-4 text-slate-100 md:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <h1 className="text-2xl font-black tracking-wide text-white">
              Quản lý vụ án
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              Tạo, chỉnh sửa, kiểm thử và phát hành các vụ án trên Supabase.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowModal(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 px-5 py-2.5 text-xs font-black uppercase tracking-wider text-slate-950 shadow-lg transition hover:brightness-110"
            >
              <Plus className="h-4 w-4" />
              <span>Tạo vụ án mới</span>
            </button>
          </div>
        </header>

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <GlassCard className="flex items-center justify-between p-5">
            <div>
              <div className="text-xs text-slate-400">Tổng số vụ án</div>
              <div className="mt-1 text-3xl font-black text-white">{cases.length}</div>
            </div>
            <FolderOpen className="h-8 w-8 text-sky-400" />
          </GlassCard>

          <GlassCard className="flex items-center justify-between p-5">
            <div>
              <div className="text-xs text-slate-400">Đang phát hành</div>
              <div className="mt-1 text-3xl font-black text-emerald-400">
                {publishedCount}
              </div>
            </div>
            <Rocket className="h-8 w-8 text-emerald-400" />
          </GlassCard>

          <GlassCard className="flex items-center justify-between p-5">
            <div>
              <div className="text-xs text-slate-400">Bản nháp / Kiểm thử</div>
              <div className="mt-1 text-3xl font-black text-amber-400">
                {draftCount}
              </div>
            </div>
            <FileEdit className="h-8 w-8 text-amber-400" />
          </GlassCard>
        </section>

        <GlassCard className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-700/60 p-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200">
              Bảng danh sách vụ án
            </h2>
            <div className="relative w-full max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm theo mã VA- hoặc tên vụ án..."
                className="w-full rounded-lg border border-slate-700 bg-slate-950/80 py-2 pl-9 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 bg-slate-950/60 uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-4 py-3">ID</th>
                  <th className="px-4 py-3">Tên vụ án</th>
                  <th className="px-4 py-3">Số chương</th>
                  <th className="px-4 py-3">Độ khó</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-4 py-3">Lượt chơi</th>
                  <th className="px-4 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                      Đang tải dữ liệu từ Supabase...
                    </td>
                  </tr>
                ) : loadError ? (
                  <tr>
                    <td colSpan={7} role="alert" className="px-4 py-8 text-center text-rose-300">
                      {loadError}
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                      Không tìm thấy vụ án nào.
                    </td>
                  </tr>
                ) : (
                  filtered.map((item) => {
                    const badge = getStatusBadge(item.status);
                    return (
                      <tr key={item.id} className="transition hover:bg-slate-800/40">
                        <td className="px-4 py-3 font-bold text-amber-400">
                          {item.id}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-bold text-slate-100">{item.title}</div>
                          {item.subtitle && (
                            <div className="text-[11px] text-slate-400">
                              {item.subtitle}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-slate-300">
                          {item.chapters} chương
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-0.5">
                            {Array.from({ length: item.difficulty }).map((_, i) => (
                              <Star
                                key={i}
                                className="h-3.5 w-3.5 fill-amber-400 text-amber-400"
                              />
                            ))}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-300">
                          {(item.play_count || 0).toLocaleString('en-US')}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            <Link
                              href={`/admin/cases/${item.id}`}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-600 bg-slate-800 px-3 py-1.5 font-semibold text-slate-200 transition hover:border-amber-400 hover:text-amber-300"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              <span>Sửa</span>
                            </Link>
                            <button
                              type="button"
                              onClick={() => handleDelete(item.id)}
                              className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-1.5 text-rose-400 transition hover:bg-rose-500/20"
                              title="Xóa vụ án"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </GlassCard>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <GlassCard className="w-full max-w-md p-6">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-black uppercase text-white">
                Tạo vụ án mới
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-bold text-slate-300">
                  Mã vụ án (VD: VA-002)
                </label>
                <input
                  required
                  value={newId}
                  onChange={(e) => setNewId(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus:border-amber-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-300">
                  Tên vụ án
                </label>
                <input
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus:border-amber-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-300">
                  Phụ đề / Bối cảnh ngắn
                </label>
                <input
                  value={newSubtitle}
                  onChange={(e) => setNewSubtitle(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus:border-amber-400 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block font-bold text-slate-300">
                    Độ khó tạm tính (1-5)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={newDifficulty}
                    onChange={(e) => setNewDifficulty(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-300">
                    Số chương
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={newChapters}
                    onChange={(e) => setNewChapters(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-300">
                    Trạng thái
                  </label>
                  <select
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value as CaseStatus)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-2 text-slate-100"
                  >
                    <option value="DRAFT">Bản nháp</option>
                    <option value="TESTING">Kiểm thử</option>
                    <option value="PUBLISHED">Phát hành</option>
                    <option value="SCHEDULED">Lên lịch</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                className="mt-2 w-full rounded-xl bg-amber-500 py-2.5 text-xs font-black uppercase tracking-wider text-slate-950 transition hover:bg-amber-400"
              >
                Lưu vào Supabase
              </button>
            </form>
          </GlassCard>
        </div>
      )}
    </div>
  );
}
