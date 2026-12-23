'use client';

import React, { useEffect, useState } from 'react';
import { Bell, CalendarClock, Megaphone, Pencil, Plus, Trash2, X } from 'lucide-react';
import { GlassCard } from '@/components/ui/GlassCard';
import {
  ANNOUNCEMENT_TYPE_LABELS,
  Announcement,
  AnnouncementType,
} from '@/lib/announcements';

interface AnnouncementForm {
  title: string;
  message: string;
  type: AnnouncementType;
  is_published: boolean;
  starts_at: string;
  ends_at: string;
}

const emptyForm: AnnouncementForm = {
  title: '',
  message: '',
  type: 'update',
  is_published: false,
  starts_at: '',
  ends_at: '',
};

function toLocalDateTime(value: string | Date) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
}

function getStatus(announcement: Announcement) {
  if (!announcement.is_published) return 'Bản nháp';
  const now = Date.now();
  if (new Date(announcement.starts_at).getTime() > now) return 'Đã lên lịch';
  if (announcement.ends_at && new Date(announcement.ends_at).getTime() <= now) {
    return 'Đã hết hạn';
  }
  return 'Đang hiển thị';
}

export default function AdminAnnouncementsPage() {
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [form, setForm] = useState<AnnouncementForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadAnnouncements = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/admin/announcements', {
        cache: 'no-store',
        credentials: 'same-origin',
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error || 'Không thể tải danh sách thông báo.');
        setAnnouncements([]);
        return;
      }
      setAnnouncements(result.announcements || []);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? `Không thể tải thông báo: ${loadError.message}`
          : 'Không thể kết nối để tải thông báo.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setForm((current) => ({
      ...current,
      starts_at: current.starts_at || toLocalDateTime(new Date()),
    }));
    void loadAnnouncements();
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setForm({
      ...emptyForm,
      starts_at: toLocalDateTime(new Date()),
    });
    setError('');
    setSuccess('');
  };

  const handleEdit = (announcement: Announcement) => {
    setEditingId(announcement.id);
    setForm({
      title: announcement.title,
      message: announcement.message,
      type: announcement.type,
      is_published: announcement.is_published,
      starts_at: toLocalDateTime(announcement.starts_at),
      ends_at: announcement.ends_at ? toLocalDateTime(announcement.ends_at) : '',
    });
    setError('');
    setSuccess('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');

    try {
      const payload = {
        ...form,
        starts_at: new Date(form.starts_at).toISOString(),
        ends_at: form.ends_at ? new Date(form.ends_at).toISOString() : null,
      };
      const response = await fetch('/api/admin/announcements', {
        method: editingId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify(editingId ? { ...payload, id: editingId } : payload),
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error || 'Không thể lưu thông báo.');
        return;
      }

      setSuccess(editingId ? 'Đã cập nhật thông báo.' : 'Đã tạo thông báo.');
      setEditingId(null);
      setForm({ ...emptyForm, starts_at: toLocalDateTime(new Date()) });
      await loadAnnouncements();
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? `Không thể lưu thông báo: ${saveError.message}`
          : 'Không thể kết nối để lưu thông báo.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (announcement: Announcement) => {
    if (!window.confirm(`Xóa thông báo "${announcement.title}"?`)) return;
    setError('');
    setSuccess('');
    try {
      const response = await fetch(
        `/api/admin/announcements?id=${encodeURIComponent(announcement.id)}`,
        { method: 'DELETE', credentials: 'same-origin' }
      );
      const result = await response.json();
      if (!response.ok) {
        setError(result.error || 'Không thể xóa thông báo.');
        return;
      }
      setAnnouncements((items) => items.filter((item) => item.id !== announcement.id));
      if (editingId === announcement.id) resetForm();
      setSuccess('Đã xóa thông báo.');
    } catch (deleteError) {
      setError(
        deleteError instanceof Error
          ? `Không thể xóa thông báo: ${deleteError.message}`
          : 'Không thể kết nối để xóa thông báo.'
      );
    }
  };

  return (
    <div className="min-h-screen bg-[#0b111a] p-4 text-slate-100 md:p-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex items-start gap-3 border-b border-slate-800 pb-4">
          <div className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-2.5 text-amber-300">
            <Bell className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-white">Thông báo & sự kiện</h1>
            <p className="mt-1 text-xs text-slate-400">
              Soạn cập nhật, sự kiện hoặc lịch bảo trì và chọn thời điểm hiển thị trong game.
            </p>
          </div>
        </header>

        <GlassCard className="space-y-4 p-5">
          <div className="flex items-center gap-2 text-sm font-black uppercase text-amber-300">
            {editingId ? <Pencil className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {editingId ? 'Chỉnh sửa thông báo' : 'Tạo thông báo'}
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-3 md:grid-cols-2">
              <label className="space-y-1.5 text-xs font-bold text-slate-300">
                Tiêu đề
                <input
                  value={form.title}
                  onChange={(event) =>
                    setForm({ ...form, title: event.target.value })
                  }
                  maxLength={120}
                  required
                  placeholder="Ví dụ: Vụ án mới đã mở"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
                />
              </label>
              <label className="space-y-1.5 text-xs font-bold text-slate-300">
                Loại thông báo
                <select
                  value={form.type}
                  onChange={(event) =>
                    setForm({ ...form, type: event.target.value as AnnouncementType })
                  }
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
                >
                  {Object.entries(ANNOUNCEMENT_TYPE_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block space-y-1.5 text-xs font-bold text-slate-300">
              Nội dung
              <textarea
                value={form.message}
                onChange={(event) =>
                  setForm({ ...form, message: event.target.value })
                }
                maxLength={3000}
                rows={4}
                required
                placeholder="Mô tả nội dung cập nhật hoặc thể lệ/thời gian sự kiện."
                className="w-full resize-y rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm leading-relaxed text-white focus:border-amber-400 focus:outline-none"
              />
            </label>

            <div className="grid gap-3 md:grid-cols-2">
              <label className="space-y-1.5 text-xs font-bold text-slate-300">
                Bắt đầu hiển thị
                <input
                  type="datetime-local"
                  value={form.starts_at}
                  onChange={(event) =>
                    setForm({ ...form, starts_at: event.target.value })
                  }
                  required
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
                />
              </label>
              <label className="space-y-1.5 text-xs font-bold text-slate-300">
                Kết thúc hiển thị (không bắt buộc)
                <input
                  type="datetime-local"
                  value={form.ends_at}
                  min={form.starts_at}
                  onChange={(event) =>
                    setForm({ ...form, ends_at: event.target.value })
                  }
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
                />
              </label>
            </div>

            <label className="flex items-center gap-2 text-xs font-semibold text-slate-300">
              <input
                type="checkbox"
                checked={form.is_published}
                onChange={(event) =>
                  setForm({ ...form, is_published: event.target.checked })
                }
                className="h-4 w-4 accent-amber-400"
              />
              Phát hành thông báo (có thể lên lịch hiển thị)
            </label>

            {error && <p role="alert" className="text-xs font-semibold text-rose-300">{error}</p>}
            {success && <p role="status" className="text-xs font-semibold text-emerald-300">{success}</p>}

            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-xs font-black uppercase text-slate-950 transition hover:bg-amber-400 disabled:opacity-50"
              >
                <Megaphone className="h-4 w-4" />
                {saving ? 'Đang lưu...' : editingId ? 'Lưu thay đổi' : 'Tạo thông báo'}
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-700 px-4 py-2.5 text-xs font-bold text-slate-300 hover:bg-slate-800"
                >
                  <X className="h-4 w-4" /> Hủy sửa
                </button>
              )}
            </div>
          </form>
        </GlassCard>

        <GlassCard className="space-y-3 p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-black uppercase text-slate-200">
              Danh sách ({announcements.length})
            </h2>
            <button
              type="button"
              onClick={() => void loadAnnouncements()}
              className="text-xs font-bold text-cyan-300 hover:text-cyan-200"
            >
              Tải lại
            </button>
          </div>

          {loading ? (
            <p className="py-6 text-center text-xs text-slate-400">Đang tải thông báo...</p>
          ) : announcements.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">Chưa có thông báo nào.</p>
          ) : (
            announcements.map((announcement) => (
              <article
                key={announcement.id}
                className="flex flex-col gap-3 rounded-xl border border-slate-700 bg-slate-950/60 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-white">{announcement.title}</span>
                    <span className="rounded border border-cyan-400/20 bg-cyan-400/10 px-2 py-0.5 text-[10px] font-bold text-cyan-200">
                      {ANNOUNCEMENT_TYPE_LABELS[announcement.type]}
                    </span>
                    <span className={`text-[10px] font-bold ${
                      getStatus(announcement) === 'Đang hiển thị'
                        ? 'text-emerald-300'
                        : 'text-amber-300'
                    }`}>
                      {getStatus(announcement)}
                    </span>
                  </div>
                  <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-slate-400">
                    {announcement.message}
                  </p>
                  <p className="mt-2 flex items-center gap-1 text-[10px] text-slate-500">
                    <CalendarClock className="h-3 w-3" />
                    Bắt đầu: {new Date(announcement.starts_at).toLocaleString('vi-VN')}
                    {announcement.ends_at
                      ? ` · Kết thúc: ${new Date(announcement.ends_at).toLocaleString('vi-VN')}`
                      : ''}
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <button
                    type="button"
                    onClick={() => handleEdit(announcement)}
                    aria-label={`Sửa ${announcement.title}`}
                    className="rounded-lg border border-slate-700 p-2 text-amber-300 hover:bg-slate-800"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(announcement)}
                    aria-label={`Xóa ${announcement.title}`}
                    className="rounded-lg border border-slate-700 p-2 text-rose-300 hover:bg-rose-950/40"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </article>
            ))
          )}
        </GlassCard>
      </div>
    </div>
  );
}
