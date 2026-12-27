'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock, RefreshCw, Trash2 } from 'lucide-react';

interface FeedbackItem {
  id: string;
  name: string;
  email: string;
  topic: string;
  message: string;
  status: 'pending' | 'resolved';
  created_at: string;
}

export default function AdminFeedbackPage() {
  const [items, setItems] = useState<FeedbackItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'pending' | 'resolved'>('all');

  async function loadFeedback() {
    setLoading(true);
    try {
      const res = await fetch('/api/feedback');
      const data = await res.json();
      setItems(Array.isArray(data.items) ? data.items : []);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadFeedback();
  }, []);

  async function toggleStatus(item: FeedbackItem) {
    const nextStatus = item.status === 'resolved' ? 'pending' : 'resolved';
    setItems((prev) =>
      prev.map((x) => (x.id === item.id ? { ...x, status: nextStatus } : x)),
    );
    await fetch('/api/feedback', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: item.id, status: nextStatus }),
    });
  }

  async function handleDelete(id: string) {
    setItems((prev) => prev.filter((x) => x.id !== id));
    await fetch(`/api/feedback?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  }

  const filtered = items.filter((item) =>
    filter === 'all' ? true : item.status === filter,
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-100">Góp ý &amp; Phản hồi</h1>
          <p className="mt-1 text-xs text-slate-400">
            Tiếp nhận báo lỗi, ý tưởng vụ án mới và góp ý từ người chơi.
          </p>
        </div>

        <button
          type="button"
          onClick={loadFeedback}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Làm mới
        </button>
      </div>

      <div className="flex gap-2">
        {[
          { key: 'all', label: `Tất cả (${items.length})` },
          {
            key: 'pending',
            label: `Chưa xử lý (${items.filter((i) => i.status === 'pending').length})`,
          },
          {
            key: 'resolved',
            label: `Đã xử lý (${items.filter((i) => i.status === 'resolved').length})`,
          },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key as 'all' | 'pending' | 'resolved')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              filter === tab.key
                ? 'bg-amber-500 text-slate-950'
                : 'border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-8 text-center text-sm text-slate-400">
          Đang tải danh sách phản hồi...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-8 text-center text-sm text-slate-400">
          Chưa có phản hồi nào trong mục này.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-slate-800 bg-slate-900/70 p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
                      {item.topic}
                    </span>
                    <span className="text-sm font-semibold text-slate-100">
                      {item.name}
                    </span>
                    {item.email && (
                      <span className="text-xs text-slate-400">({item.email})</span>
                    )}
                  </div>
                  <p className="mt-2.5 whitespace-pre-wrap text-sm leading-relaxed text-slate-300">
                    {item.message}
                  </p>
                  <p className="mt-2 text-[11px] text-slate-500">
                    {new Date(item.created_at).toLocaleString('vi-VN')}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleStatus(item)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                      item.status === 'resolved'
                        ? 'border border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                        : 'border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {item.status === 'resolved' ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Đã xử lý
                      </>
                    ) : (
                      <>
                        <Clock className="h-3.5 w-3.5" />
                        Đánh dấu đã xử lý
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    className="rounded-lg border border-rose-500/25 bg-rose-500/10 p-1.5 text-rose-300 transition hover:bg-rose-500/20"
                    title="Xóa phản hồi"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
